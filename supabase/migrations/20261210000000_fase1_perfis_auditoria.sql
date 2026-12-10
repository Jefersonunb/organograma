-- =====================================================================
-- Fase 1 · Login obrigatório, perfis de acesso por linha de atuação,
-- trilha de auditoria, ciência do aviso de privacidade e perfil estruturado.
--
-- Perfis (tabela autorizados):
--   admin        tudo, inclusive gerir quem acessa
--   coordenacao  edita tudo (linhas, pessoas, conexões, fluxo); vê toda a auditoria
--   referencia   edita as linhas listadas em "linhas" e as pessoas delas
--   membro       vê tudo e edita a própria ficha (pessoa vinculada em pessoa_id)
--   leitor       só vê
--
-- ATENÇÃO: ao aplicar na nuvem, o site deixa de ser aberto e passa a exigir login.
-- =====================================================================

-- 1) Perfis --------------------------------------------------------------
alter table public.autorizados
  add column if not exists nome text not null default '',
  add column if not exists perfil text not null default 'leitor',
  add column if not exists linhas text[] not null default '{}',
  add column if not exists pessoa_id text references public.pessoas(id) on delete set null,
  add column if not exists privacidade_ciente_em timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'autorizados_perfil_check') then
    alter table public.autorizados add constraint autorizados_perfil_check
      check (perfil in ('admin', 'coordenacao', 'referencia', 'membro', 'leitor'));
  end if;
end $$;

update public.autorizados set perfil = 'admin' where admin and perfil <> 'admin';

-- "admin" (coluna antiga) acompanha o perfil
create or replace function public.sincronizar_admin() returns trigger
language plpgsql as $$
begin
  new.email := lower(trim(new.email));
  new.admin := (new.perfil = 'admin');
  if new.perfil <> 'referencia' then new.linhas := '{}'; end if;
  return new;
end $$;
drop trigger if exists sincronizar_admin on public.autorizados;
create trigger sincronizar_admin before insert or update on public.autorizados
  for each row execute function public.sincronizar_admin();

-- 2) Funções de permissão --------------------------------------------------
create or replace function public.meu_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.e_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.autorizados where email = public.meu_email() and perfil = 'admin');
$$;

create or replace function public.e_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.autorizados where email = public.meu_email() and perfil in ('admin', 'coordenacao'));
$$;

create or replace function public.pode_linha(eixo text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.e_gestor() or exists (
    select 1 from public.autorizados
     where email = public.meu_email() and perfil = 'referencia' and eixo is not null and eixo = any(linhas));
$$;

create or replace function public.minha_pessoa() returns text
language sql stable security definer set search_path = public as $$
  select pessoa_id from public.autorizados where email = public.meu_email();
$$;

-- a ponta de uma conexão pertence a uma linha que posso editar?
create or replace function public.ponta_minha(tipo text, id text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when tipo = 'eixo' then public.pode_linha(id)
    when tipo = 'pessoa' then public.pode_linha((select eixo_id from public.pessoas where pessoas.id = ponta_minha.id))
    else false end;
$$;

create or replace function public.meu_perfil() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object(
      'autorizado', true, 'email', a.email, 'nome', a.nome, 'perfil', a.perfil,
      'admin', a.perfil = 'admin', 'gestor', a.perfil in ('admin', 'coordenacao'),
      'linhas', to_jsonb(a.linhas), 'pessoa_id', a.pessoa_id,
      'privacidade_ciente_em', a.privacidade_ciente_em)
    from public.autorizados a where a.email = public.meu_email()),
    jsonb_build_object('autorizado', false, 'email', public.meu_email()));
$$;

create or replace function public.registrar_ciencia_privacidade() returns void
language sql security definer set search_path = public as $$
  update public.autorizados set privacidade_ciente_em = now()
   where email = public.meu_email() and privacidade_ciente_em is null;
$$;

-- O app pergunta isto para saber se precisa de login (sem esta função = acesso livre)
create or replace function public.modo_acesso() returns text
language sql immutable as $$ select 'perfis'::text $$;

revoke all on function public.meu_perfil(), public.registrar_ciencia_privacidade() from public, anon;
grant execute on function public.meu_perfil(), public.registrar_ciencia_privacidade() to authenticated;
grant execute on function public.modo_acesso() to anon, authenticated;

-- 3) Regras de acesso (substituem o "acesso livre") --------------------------
revoke all on public.eixos, public.pessoas, public.conexoes, public.fluxo_etapas, public.autorizados from anon;
grant select, insert, update, delete on public.eixos, public.pessoas, public.conexoes, public.fluxo_etapas, public.autorizados to authenticated;

do $$
declare t text; p record;
begin
  foreach t in array array['eixos', 'pessoas', 'conexoes', 'fluxo_etapas', 'autorizados'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('create policy "autorizados leem" on public.%I for select to authenticated using (public.e_autorizado())', t);
  end loop;
end $$;

-- autorizados: cada um vê a si; gestores veem todos; só admin altera
drop policy "autorizados leem" on public.autorizados;
create policy "ver a si ou gestor" on public.autorizados for select to authenticated
  using (email = public.meu_email() or public.e_gestor());
create policy "admin gerencia" on public.autorizados for all to authenticated
  using (public.e_admin()) with check (public.e_admin());

-- linhas de atuação
create policy "gestor cria linha" on public.eixos for insert to authenticated with check (public.e_gestor());
create policy "gestor exclui linha" on public.eixos for delete to authenticated using (public.e_gestor());
create policy "referencia edita linha" on public.eixos for update to authenticated
  using (public.pode_linha(id)) with check (public.pode_linha(id));

-- pessoas
create policy "referencia inclui pessoa" on public.pessoas for insert to authenticated
  with check (public.pode_linha(eixo_id) or (eixo_id is null and public.e_gestor()));
create policy "referencia exclui pessoa" on public.pessoas for delete to authenticated
  using (public.pode_linha(eixo_id) or (eixo_id is null and public.e_gestor()));
create policy "referencia ou a propria pessoa edita" on public.pessoas for update to authenticated
  using (public.pode_linha(eixo_id) or (eixo_id is null and public.e_gestor()) or id = public.minha_pessoa())
  with check (public.pode_linha(eixo_id) or (eixo_id is null and public.e_gestor()) or id = public.minha_pessoa());

-- quem só edita a própria ficha não muda posição no organograma; só gestor define a coordenação geral
create or replace function public.proteger_pessoa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- scripts e painel do Supabase
  if new.papel = 'coordenacao' and (tg_op = 'INSERT' or old.papel is distinct from 'coordenacao') and not public.e_gestor() then
    raise exception 'Só a coordenação ou a administração define a coordenação geral.';
  end if;
  if tg_op = 'UPDATE' and not public.pode_linha(old.eixo_id) and not (old.eixo_id is null and public.e_gestor()) then
    if new.nome is distinct from old.nome or new.eixo_id is distinct from old.eixo_id
       or new.superior_id is distinct from old.superior_id or new.papel is distinct from old.papel then
      raise exception 'Você pode editar a sua ficha, mas a posição no organograma é definida pela referência da linha.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists proteger_pessoa on public.pessoas;
create trigger proteger_pessoa before insert or update on public.pessoas
  for each row execute function public.proteger_pessoa();

-- conexões: gestor, ou quando uma das pontas é da sua linha
create policy "conexoes das minhas linhas" on public.conexoes for all to authenticated
  using (public.e_gestor() or public.ponta_minha(origem_tipo, origem_id) or public.ponta_minha(destino_tipo, destino_id))
  with check (public.e_gestor() or public.ponta_minha(origem_tipo, origem_id) or public.ponta_minha(destino_tipo, destino_id));

-- fluxo metodológico: só gestores
create policy "gestor edita fluxo" on public.fluxo_etapas for all to authenticated
  using (public.e_gestor()) with check (public.e_gestor());

-- 4) Trilha de auditoria ------------------------------------------------------
create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  quem text not null default '',
  tabela text not null,
  operacao text not null,
  registro_id text,
  eixo_id text,
  antes jsonb,
  depois jsonb
);
create index if not exists auditoria_quando on public.auditoria (quando desc);
create index if not exists auditoria_eixo on public.auditoria (eixo_id, quando desc);

create or replace function public.auditar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_depois jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_eixo text;
  k text;
begin
  if tg_op = 'UPDATE' then -- guarda só o que mudou
    for k in select jsonb_object_keys(v_depois) loop
      if v_antes -> k = v_depois -> k or k = 'atualizado_em' then
        v_antes := v_antes - k; v_depois := v_depois - k;
      end if;
    end loop;
    if v_depois = '{}'::jsonb then return null; end if;
  end if;
  v_eixo := case tg_table_name
    when 'eixos' then coalesce(v_depois ->> 'id', v_antes ->> 'id', to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id')
    when 'pessoas' then coalesce(to_jsonb(new) ->> 'eixo_id', to_jsonb(old) ->> 'eixo_id')
    else null end;
  insert into public.auditoria (quem, tabela, operacao, registro_id, eixo_id, antes, depois)
  values (coalesce(nullif(public.meu_email(), ''), 'sistema'), tg_table_name, lower(tg_op),
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'email', to_jsonb(old) ->> 'email'),
          v_eixo, v_antes, v_depois);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['eixos', 'pessoas', 'conexoes', 'fluxo_etapas', 'autorizados'] loop
    execute format('drop trigger if exists auditar on public.%I', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.auditar()', t);
  end loop;
end $$;

alter table public.auditoria enable row level security;
revoke all on public.auditoria from anon, authenticated;
grant select on public.auditoria to authenticated;
drop policy if exists "gestor ou referencia le auditoria" on public.auditoria;
create policy "gestor ou referencia le auditoria" on public.auditoria for select to authenticated
  using (public.e_gestor() or (eixo_id is not null and public.pode_linha(eixo_id)));

-- 5) Perfil estruturado das pessoas ------------------------------------------
alter table public.pessoas
  add column if not exists competencias text[] not null default '{}',
  add column if not exists lattes text not null default '',
  add column if not exists orcid text not null default '';

notify pgrst, 'reload schema';
