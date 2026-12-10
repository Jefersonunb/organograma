-- =====================================================================
-- Fase 2 · Projetos, prazos (marcos), produtos com maturidade (TRL) e arquivos
-- por linha de atuação. Depende da Fase 1 (funções e_autorizado, pode_linha).
-- Quem edita: gestores e a referência da linha (pode_linha). Quem vê: autorizados.
-- =====================================================================

-- 1) Tabelas --------------------------------------------------------------
create table if not exists public.projetos (
  id text primary key,
  eixo_id text references public.eixos(id) on delete cascade,
  titulo text not null,
  descricao text not null default '',
  situacao text not null default 'planejado'
    check (situacao in ('planejado', 'em_andamento', 'pausado', 'concluido', 'cancelado')),
  responsavel_id text references public.pessoas(id) on delete set null,
  participantes text[] not null default '{}',
  linhas text[] not null default '{}',          -- outras linhas envolvidas
  inicio date,
  fim date,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.marcos (
  id text primary key,
  eixo_id text references public.eixos(id) on delete cascade,
  projeto_id text references public.projetos(id) on delete cascade,
  titulo text not null,
  data date not null,
  responsavel_id text references public.pessoas(id) on delete set null,
  concluido boolean not null default false,
  concluido_em timestamptz,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.produtos (
  id text primary key,
  eixo_id text references public.eixos(id) on delete cascade,
  projeto_id text references public.projetos(id) on delete set null,
  nome text not null,
  tipo text not null default 'outro'
    check (tipo in ('software', 'metodologia', 'tecnologia_social', 'processo', 'publicacao', 'curso', 'dados', 'evento', 'outro')),
  descricao text not null default '',
  trl int check (trl between 1 and 9),
  situacao text not null default 'em_desenvolvimento'
    check (situacao in ('ideia', 'em_desenvolvimento', 'em_validacao', 'entregue', 'descontinuado')),
  responsavel_id text references public.pessoas(id) on delete set null,
  link text not null default '',
  ordem int not null default 0,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.arquivos (
  id text primary key,
  eixo_id text references public.eixos(id) on delete cascade,
  projeto_id text references public.projetos(id) on delete set null,
  nome text not null,
  descricao text not null default '',
  caminho text,                 -- arquivo no Storage (bucket "arquivos")
  link text not null default '',-- ou um link (SEI, Drive, site…)
  tamanho bigint,
  tipo_mime text,
  enviado_por text not null default '',
  enviado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (caminho is not null or link <> '')
);

create index if not exists projetos_eixo on public.projetos (eixo_id);
create index if not exists marcos_eixo_data on public.marcos (eixo_id, data);
create index if not exists produtos_eixo on public.produtos (eixo_id, ordem);
create index if not exists arquivos_eixo on public.arquivos (eixo_id, enviado_em desc);

-- o marco herda a linha do projeto, se não vier preenchida
create or replace function public.marco_linha() returns trigger
language plpgsql as $$
begin
  if new.eixo_id is null and new.projeto_id is not null then
    select eixo_id into new.eixo_id from public.projetos where id = new.projeto_id;
  end if;
  if new.concluido and not coalesce(old.concluido, false) then new.concluido_em := now(); end if;
  if not new.concluido then new.concluido_em := null; end if;
  return new;
end $$;
drop trigger if exists marco_linha on public.marcos;
create trigger marco_linha before insert or update on public.marcos
  for each row execute function public.marco_linha();

create or replace function public.arquivo_autor() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.enviado_por := coalesce(nullif(public.meu_email(), ''), new.enviado_por, ''); end if;
  return new;
end $$;
drop trigger if exists arquivo_autor on public.arquivos;
create trigger arquivo_autor before insert on public.arquivos
  for each row execute function public.arquivo_autor();

-- 2) Produtos que estavam como texto na linha (um por linha) viram registros
insert into public.produtos (id, eixo_id, nome, ordem)
select 'prod-' || substr(md5(e.id || '|' || trim(l.txt)), 1, 12), e.id, trim(l.txt), l.n
  from public.eixos e,
       lateral unnest(string_to_array(e.projetos, E'\n')) with ordinality as l(txt, n)
 where trim(l.txt) <> ''
on conflict (id) do nothing;

-- 3) Regras de acesso ------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['projetos', 'marcos', 'produtos', 'arquivos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "autorizados leem" on public.%I', t);
    execute format('drop policy if exists "linha edita" on public.%I', t);
    execute format('create policy "autorizados leem" on public.%I for select to authenticated using (public.e_autorizado())', t);
    execute format('create policy "linha edita" on public.%I for all to authenticated using (public.pode_linha(eixo_id) or (eixo_id is null and public.e_gestor())) with check (public.pode_linha(eixo_id) or (eixo_id is null and public.e_gestor()))', t);
    execute format('drop trigger if exists auditar on public.%I', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.auditar()', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- a auditoria passa a reconhecer a linha de qualquer tabela que tenha eixo_id
create or replace function public.auditar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_depois jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_eixo text;
  k text;
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(v_depois) loop
      if v_antes -> k = v_depois -> k or k = 'atualizado_em' then
        v_antes := v_antes - k; v_depois := v_depois - k;
      end if;
    end loop;
    if v_depois = '{}'::jsonb then return null; end if;
  end if;
  v_eixo := case tg_table_name
    when 'eixos' then coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id')
    else coalesce(to_jsonb(new) ->> 'eixo_id', to_jsonb(old) ->> 'eixo_id') end;
  insert into public.auditoria (quem, tabela, operacao, registro_id, eixo_id, antes, depois)
  values (coalesce(nullif(public.meu_email(), ''), 'sistema'), tg_table_name, lower(tg_op),
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'email', to_jsonb(old) ->> 'email'),
          v_eixo, v_antes, v_depois);
  return null;
end $$;

-- 4) Arquivos no Storage: bucket privado, pasta = linha de atuação ------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('arquivos', 'arquivos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "arquivos: autorizados leem" on storage.objects;
drop policy if exists "arquivos: linha envia" on storage.objects;
drop policy if exists "arquivos: linha remove" on storage.objects;
create policy "arquivos: autorizados leem" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and public.e_autorizado());
create policy "arquivos: linha envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and public.pode_linha(split_part(name, '/', 1)));
create policy "arquivos: linha remove" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and public.pode_linha(split_part(name, '/', 1)));

notify pgrst, 'reload schema';
