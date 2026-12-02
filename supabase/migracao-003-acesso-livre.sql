-- =====================================================================
-- Migração 003 · Acesso livre: qualquer pessoa com o link vê e edita, sem login.
-- O campo Bolsa continua cifrado com a senha das chefias.
-- Para voltar a restringir: rode de novo a parte "3) Quem pode o quê" e a parte
-- "5) Cofre" de schema.sql, e ponha ACESSO_LIVRE: false em config.js.
-- =====================================================================

do $$
declare t text;
begin
  foreach t in array array['eixos', 'pessoas', 'conexoes', 'fluxo_etapas'] loop
    execute format('drop policy if exists "autorizados leem" on public.%I', t);
    execute format('drop policy if exists "autorizados editam" on public.%I', t);
    execute format('drop policy if exists "acesso livre" on public.%I', t);
    execute format('create policy "acesso livre" on public.%I for all to anon, authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on public.%I to anon', t);
  end loop;
end $$;

drop policy if exists "autorizados leem cofre" on public.cofre;
drop policy if exists "autorizados criam cofre" on public.cofre;
drop policy if exists "autorizados atualizam cofre" on public.cofre;
drop policy if exists "cofre livre leitura" on public.cofre;
drop policy if exists "cofre livre criacao" on public.cofre;
drop policy if exists "cofre livre atualizacao" on public.cofre;
create policy "cofre livre leitura" on public.cofre for select to anon, authenticated using (true);
create policy "cofre livre criacao" on public.cofre for insert to anon, authenticated with check (true);
create policy "cofre livre atualizacao" on public.cofre for update to anon, authenticated using (true) with check (true);
grant select, insert, update on public.cofre to anon;

-- conferência
select tablename, policyname, roles::text from pg_policies
 where schemaname = 'public' and tablename in ('eixos','pessoas','conexoes','fluxo_etapas','cofre') order by 1, 2;
