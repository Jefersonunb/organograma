-- =====================================================================
-- Migração 003 · Acesso livre: qualquer pessoa com o link vê e edita, sem login.
-- (Situação atual da nuvem. A Fase 1 troca isto por login e perfis por linha.)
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
