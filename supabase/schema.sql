-- =====================================================================
-- PICAPS · Eixos e Conexões — estrutura do banco no Supabase
-- Rode este arquivo inteiro no Supabase: SQL Editor → New query → Run.
-- Depois rode supabase/seed.sql para carregar os dados iniciais.
-- =====================================================================

-- 1) Pessoas autorizadas a entrar ------------------------------------
create table if not exists public.autorizados (
  email text primary key check (email = lower(email)),
  admin boolean not null default false,
  criado_em timestamptz not null default now()
);

-- E-mail de quem administra (troque se precisar e rode de novo)
insert into public.autorizados (email, admin)
values ('jefersonunb@gmail.com', true)
on conflict (email) do update set admin = excluded.admin;

-- 2) Dados da aplicação -----------------------------------------------
create table if not exists public.eixos (
  id text primary key,
  nome text not null,
  sigla text,
  cor text not null default '#3B5BA9',
  icone text,
  ordem int not null default 0,
  descritivo text not null default '',
  projetos text not null default '',
  atualizado_em timestamptz not null default now()
);

create table if not exists public.pessoas (
  id text primary key,
  nome text not null,
  eixo_id text references public.eixos(id) on delete set null,
  superior_id text references public.pessoas(id) on delete set null,
  papel text not null default 'equipe' check (papel in ('referencia', 'equipe', 'coordenacao')),
  formacao text not null default '',
  experiencia text not null default '',
  bolsa text not null default '',
  atualizado_em timestamptz not null default now()
);

create table if not exists public.conexoes (
  id text primary key,
  origem_tipo text not null check (origem_tipo in ('eixo', 'pessoa')),
  origem_id text not null,
  destino_tipo text not null check (destino_tipo in ('eixo', 'pessoa')),
  destino_id text not null,
  descricao text not null default '',
  atualizado_em timestamptz not null default now()
);

create table if not exists public.fluxo_etapas (
  id text primary key,
  ordem int not null default 0,
  titulo text not null default '',
  descricao text not null default '',
  eixo_ids text[] not null default '{}',
  atualizado_em timestamptz not null default now()
);

-- Remove conexões que apontavam para uma pessoa ou eixo excluído
create or replace function public.limpar_conexoes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.conexoes
   where (origem_tipo = tg_argv[0] and origem_id = old.id)
      or (destino_tipo = tg_argv[0] and destino_id = old.id);
  return old;
end $$;

drop trigger if exists limpar_conexoes_pessoa on public.pessoas;
create trigger limpar_conexoes_pessoa after delete on public.pessoas
  for each row execute function public.limpar_conexoes('pessoa');
drop trigger if exists limpar_conexoes_eixo on public.eixos;
create trigger limpar_conexoes_eixo after delete on public.eixos
  for each row execute function public.limpar_conexoes('eixo');

-- 3) Quem pode o quê ---------------------------------------------------
create or replace function public.e_autorizado() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.autorizados
     where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.e_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.autorizados
     where email = lower(coalesce(auth.jwt() ->> 'email', '')) and admin
  );
$$;

create or replace function public.meu_acesso()
returns table (autorizado boolean, admin boolean)
language sql stable security definer set search_path = public as $$
  select public.e_autorizado(), public.e_admin();
$$;

revoke all on function public.meu_acesso() from public, anon;
grant execute on function public.meu_acesso() to authenticated;

-- Acesso pela API só para quem fez login; as políticas abaixo decidem o resto
revoke all on public.autorizados, public.eixos, public.pessoas, public.conexoes, public.fluxo_etapas from anon;
grant select, insert, update, delete on public.autorizados, public.eixos, public.pessoas, public.conexoes, public.fluxo_etapas to authenticated;

alter table public.autorizados enable row level security;
alter table public.eixos enable row level security;
alter table public.pessoas enable row level security;
alter table public.conexoes enable row level security;
alter table public.fluxo_etapas enable row level security;

-- Nada é público: o papel "anon" não recebe nenhuma política.
do $$
declare t text;
begin
  foreach t in array array['eixos', 'pessoas', 'conexoes', 'fluxo_etapas'] loop
    execute format('drop policy if exists "autorizados leem" on public.%I', t);
    execute format('drop policy if exists "autorizados editam" on public.%I', t);
    execute format('create policy "autorizados leem" on public.%I for select to authenticated using (public.e_autorizado())', t);
    execute format('create policy "autorizados editam" on public.%I for all to authenticated using (public.e_autorizado()) with check (public.e_autorizado())', t);
  end loop;
end $$;

drop policy if exists "ver a si ou admin" on public.autorizados;
drop policy if exists "admin gerencia" on public.autorizados;
create policy "ver a si ou admin" on public.autorizados for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) or public.e_admin());
create policy "admin gerencia" on public.autorizados for all to authenticated
  using (public.e_admin()) with check (public.e_admin());

-- 4) Atualização em tempo real entre usuários ------------------------
do $$
declare t text;
begin
  foreach t in array array['eixos', 'pessoas', 'conexoes', 'fluxo_etapas'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- 5) Cofre das chefias (campo Bolsa cifrado) -------------------------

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
