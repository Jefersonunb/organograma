-- =====================================================================
-- Fase 3 · Equipes e competências. Depende das Fases 1 e 2.
--   * Cartão da linha (ideia do "Team API"): missão, o que oferece,
--     como pedir apoio e contato.
--   * Modo de interação em cada conexão: colaboração, facilitação ou serviço.
--   * Vocabulário comum de competências (cuidado pela coordenação) e
--     o nível de cada pessoa em cada competência.
-- =====================================================================

-- 1) Cartão da linha ---------------------------------------------------------
alter table public.eixos
  add column if not exists missao text not null default '',
  add column if not exists oferece text not null default '',     -- um serviço por linha
  add column if not exists como_pedir text not null default '',
  add column if not exists contato text not null default '';

-- 2) Modo de interação nas conexões ----------------------------------------
alter table public.conexoes add column if not exists modo text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conexoes_modo_check') then
    alter table public.conexoes add constraint conexoes_modo_check
      check (modo in ('', 'colaboracao', 'facilitacao', 'servico'));
  end if;
end $$;

-- 3) Nível de cada pessoa nas suas competências ------------------------------
--    {"geoprocessamento": 3, "Python": 1}  ·  1 aprendendo · 2 pratica · 3 referência (ensina)
alter table public.pessoas add column if not exists competencias_nivel jsonb not null default '{}'::jsonb;

-- 4) Vocabulário de competências --------------------------------------------
create table if not exists public.competencias (
  id text primary key,
  nome text not null,
  area text not null default '',
  descricao text not null default '',
  atualizado_em timestamptz not null default now()
);
create unique index if not exists competencias_nome on public.competencias (lower(nome));

alter table public.competencias enable row level security;
revoke all on public.competencias from anon;
grant select, insert, update, delete on public.competencias to authenticated;
drop policy if exists "autorizados leem" on public.competencias;
drop policy if exists "gestor cuida do vocabulario" on public.competencias;
create policy "autorizados leem" on public.competencias for select to authenticated using (public.e_autorizado());
create policy "gestor cuida do vocabulario" on public.competencias for all to authenticated
  using (public.e_gestor()) with check (public.e_gestor());

drop trigger if exists auditar on public.competencias;
create trigger auditar after insert or update or delete on public.competencias
  for each row execute function public.auditar();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'competencias') then
    alter publication supabase_realtime add table public.competencias;
  end if;
end $$;

-- O vocabulário começa com os termos que as pessoas já usam
insert into public.competencias (id, nome)
select 'comp-' || substr(md5(lower(t.nome)), 1, 12), min(t.nome)
  from (select trim(unnest(competencias)) as nome from public.pessoas) t
 where t.nome <> ''
 group by lower(t.nome)
on conflict do nothing;

-- 5) Unificar (ou renomear) uma competência em todas as fichas -----------------
--    Ex.: "geo processamento" → "Geoprocessamento". Só coordenação/administração.
create or replace function public.unificar_competencia(de text, para text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
  v_de text := trim(de);
  v_para text := trim(para);
begin
  if not public.e_gestor() then
    raise exception 'Só a coordenação ou a administração cuida do vocabulário de competências.';
  end if;
  if v_de = '' or v_para = '' then raise exception 'Informe os dois nomes.'; end if;

  with alvo as (
    select p.id,
           (select coalesce(array_agg(x order by ord), '{}') from (
              select distinct on (lower(x)) x, ord from (
                select case when lower(trim(c)) = lower(v_de) then v_para else trim(c) end as x, o as ord
                  from unnest(p.competencias) with ordinality as u(c, o)) s
               order by lower(x), ord) d) as novas,
           (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from (
              select case when lower(key) = lower(v_de) then v_para else key end as k,
                     max(value::int) as v
                from jsonb_each_text(p.competencias_nivel)
               group by 1) n) as niveis
      from public.pessoas p
     where exists (select 1 from unnest(p.competencias) c where lower(trim(c)) = lower(v_de))
        or exists (select 1 from jsonb_object_keys(p.competencias_nivel) k where lower(k) = lower(v_de)))
  update public.pessoas p set competencias = alvo.novas, competencias_nivel = alvo.niveis
    from alvo where p.id = alvo.id;
  get diagnostics n = row_count;

  if exists (select 1 from public.competencias where lower(nome) = lower(v_para)) then
    delete from public.competencias where lower(nome) = lower(v_de) and lower(nome) <> lower(v_para);
  else
    update public.competencias set nome = v_para, atualizado_em = now() where lower(nome) = lower(v_de);
    if not found then
      insert into public.competencias (id, nome) values ('comp-' || substr(md5(lower(v_para)), 1, 12), v_para)
      on conflict do nothing;
    end if;
  end if;
  return n;
end $$;
revoke all on function public.unificar_competencia(text, text) from public, anon;
grant execute on function public.unificar_competencia(text, text) to authenticated;

notify pgrst, 'reload schema';
