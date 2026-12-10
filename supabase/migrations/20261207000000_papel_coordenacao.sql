-- Papel "Coordenação geral" (pessoa exibida no centro da mandala).
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.pessoas'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%papel%' loop
    execute format('alter table public.pessoas drop constraint %I', c);
  end loop;
end $$;
alter table public.pessoas add constraint pessoas_papel_check check (papel in ('referencia', 'equipe', 'coordenacao'));
