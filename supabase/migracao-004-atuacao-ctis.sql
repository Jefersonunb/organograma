-- Campo "Atuação CTIS" na ficha da pessoa.
alter table public.pessoas add column if not exists atuacao_ctis text not null default '';
notify pgrst, 'reload schema';
