-- =====================================================================
-- Migração 002 · Cofre das chefias (campo Bolsa cifrado)
-- Rode uma vez no Supabase: SQL Editor → New query → Run.
-- A tabela guarda só o "sal" e um verificador cifrado. A senha das chefias
-- nunca chega ao banco; os valores de bolsa ficam em pessoas.bolsa, cifrados.
-- =====================================================================

create table if not exists public.cofre (
  id text primary key check (id = 'chefias'),
  salt text not null,
  iteracoes int not null default 600000,
  verificador text not null,
  atualizado_em timestamptz not null default now()
);

revoke all on public.cofre from anon;
grant select, insert, update on public.cofre to authenticated;

alter table public.cofre enable row level security;
drop policy if exists "autorizados leem cofre" on public.cofre;
drop policy if exists "autorizados criam cofre" on public.cofre;
drop policy if exists "autorizados atualizam cofre" on public.cofre;
create policy "autorizados leem cofre" on public.cofre for select to authenticated using (public.e_autorizado());
create policy "autorizados criam cofre" on public.cofre for insert to authenticated with check (public.e_autorizado());
create policy "autorizados atualizam cofre" on public.cofre for update to authenticated using (public.e_autorizado()) with check (public.e_autorizado());

do $$
begin
  begin
    execute 'alter publication supabase_realtime add table public.cofre';
  exception when duplicate_object then null;
  end;
end $$;
