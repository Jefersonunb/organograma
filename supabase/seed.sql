-- Dados iniciais (transcritos do quadro de 30/11/2026). Rode depois de schema.sql.
-- Não sobrescreve registros que já existam (on conflict do nothing).

insert into public.eixos (id, nome, sigla, cor, icone, ordem, descritivo, projetos) values
  ('int', 'Inteligência', 'Inteligência', '#3B5BA9', 'int', 1, '', 'Sala Lab Social (a confirmar)
Plano (a confirmar)'),
  ('ter', 'Território', 'Território', '#2E7D5B', 'ter', 2, '', 'Ágora
Mosaico'),
  ('td', 'Transformação Digital', 'Transf. Digital', '#6B4FA0', 'td', 3, '', ''),
  ('bio', 'Bioeconomia', 'Bioeconomia', '#5E7A1F', 'bio', 4, '', ''),
  ('ts', 'Tecnologia Social', 'Tec. Social', '#1F7A8C', 'ts', 5, '', ''),
  ('es', 'Economia Solidária', 'Econ. Solidária', '#4A5568', 'es', 6, '', ''),
  ('sbn', 'Soluções baseadas na Natureza', 'Soluções Natureza', '#8A6414', 'sbn', 7, '', ''),
  ('com', 'Comunicação', 'Comunicação', '#A33B6B', 'com', 8, '', ''),
  ('edu', 'Educação', 'Educação', '#B5452F', 'edu', 9, '', '')
on conflict (id) do nothing;

insert into public.pessoas (id, nome, eixo_id, superior_id, papel, formacao, experiencia, bolsa) values
  ('p-fernanda', 'Fernanda', 'int', null, 'referencia', '', '', ''),
  ('p-jeferson', 'Jeferson', 'int', null, 'equipe', '', '', ''),
  ('p-duda', 'Duda', 'int', null, 'equipe', '', '', ''),
  ('p-agnes', 'Agnes', 'ter', null, 'referencia', '', '', ''),
  ('p-iago', 'Iago', 'ter', null, 'equipe', '', '', ''),
  ('p-amanda', 'Amanda', 'ter', null, 'equipe', '', '', ''),
  ('p-joana', 'Joana', 'ter', null, 'equipe', '', '', ''),
  ('p-anna', 'Anna', 'td', null, 'referencia', '', '', ''),
  ('p-fabricio', 'Fabrício', 'td', null, 'equipe', '', '', ''),
  ('p-marcelo', 'Marcelo', 'td', null, 'equipe', '', '', ''),
  ('p-flavio', 'Flávio', 'td', null, 'equipe', '', '', ''),
  ('p-henrique', 'Henrique', 'td', null, 'equipe', '', '', ''),
  ('p-liliana', 'Liliana', 'td', null, 'equipe', '', '', ''),
  ('p-gustavo', 'Gustavo', 'td', null, 'equipe', '', '', ''),
  ('p-alex', 'Alex', 'td', null, 'equipe', '', '', ''),
  ('p-laureane', 'Laureane', 'edu', null, 'referencia', '', '', ''),
  ('p-monica-b', 'Monica B', 'edu', null, 'equipe', '', '', ''),
  ('p-marleide', 'Marleide', 'edu', null, 'equipe', '', '', ''),
  ('p-katia', 'Katia', 'edu', null, 'equipe', '', '', ''),
  ('p-bel', 'Bel', 'edu', null, 'equipe', '', '', ''),
  ('p-luana', 'Luana', 'edu', null, 'equipe', '', '', ''),
  ('p-monica-f', 'Monica F', 'bio', null, 'referencia', '', '', ''),
  ('p-charlote', 'Charlote', 'bio', null, 'equipe', '', '', ''),
  ('p-lacerda', 'Lacerda', 'bio', null, 'equipe', '', '', ''),
  ('p-cassia', 'Cassia', 'bio', null, 'equipe', '', '', ''),
  ('p-alba', 'Alba', 'ts', null, 'referencia', '', '', ''),
  ('p-bethania', 'Bethania', 'ts', null, 'equipe', '', '', ''),
  ('p-valmor', 'Valmor', 'ts', null, 'equipe', '', '', ''),
  ('p-monica-p', 'Monica P', 'com', null, 'referencia', '', '', ''),
  ('p-cecilia-c', 'Cecília', 'com', null, 'equipe', '', '', ''),
  ('p-bea', 'Bea', 'com', null, 'equipe', '', '', ''),
  ('p-florenza', 'Florenza', 'com', null, 'equipe', '', '', ''),
  ('p-ian', 'Ian', 'com', null, 'equipe', '', '', ''),
  ('p-cecilia-n', 'Cecília', 'sbn', null, 'referencia', '', '', ''),
  ('p-natasha', 'Natasha', 'sbn', null, 'equipe', '', '', ''),
  ('p-kaka', 'Kaká', 'es', null, 'referencia', '', '', ''),
  ('p-raissa', 'Raissa', 'es', null, 'equipe', '', '', ''),
  ('p-rita', 'Rita', 'es', null, 'equipe', '', '', '')
on conflict (id) do nothing;

-- vínculos de subnível
update public.pessoas set superior_id = 'p-fernanda' where id = 'p-jeferson' and superior_id is null;
update public.pessoas set superior_id = 'p-fernanda' where id = 'p-duda' and superior_id is null;
update public.pessoas set superior_id = 'p-agnes' where id = 'p-iago' and superior_id is null;
update public.pessoas set superior_id = 'p-agnes' where id = 'p-amanda' and superior_id is null;
update public.pessoas set superior_id = 'p-agnes' where id = 'p-joana' and superior_id is null;
update public.pessoas set superior_id = 'p-anna' where id = 'p-fabricio' and superior_id is null;
update public.pessoas set superior_id = 'p-anna' where id = 'p-marcelo' and superior_id is null;
update public.pessoas set superior_id = 'p-anna' where id = 'p-flavio' and superior_id is null;
update public.pessoas set superior_id = 'p-anna' where id = 'p-henrique' and superior_id is null;
update public.pessoas set superior_id = 'p-anna' where id = 'p-liliana' and superior_id is null;
update public.pessoas set superior_id = 'p-liliana' where id = 'p-gustavo' and superior_id is null;
update public.pessoas set superior_id = 'p-liliana' where id = 'p-alex' and superior_id is null;
update public.pessoas set superior_id = 'p-laureane' where id = 'p-monica-b' and superior_id is null;
update public.pessoas set superior_id = 'p-laureane' where id = 'p-marleide' and superior_id is null;
update public.pessoas set superior_id = 'p-marleide' where id = 'p-katia' and superior_id is null;
update public.pessoas set superior_id = 'p-marleide' where id = 'p-bel' and superior_id is null;
update public.pessoas set superior_id = 'p-marleide' where id = 'p-luana' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-f' where id = 'p-charlote' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-f' where id = 'p-lacerda' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-f' where id = 'p-cassia' and superior_id is null;
update public.pessoas set superior_id = 'p-alba' where id = 'p-bethania' and superior_id is null;
update public.pessoas set superior_id = 'p-alba' where id = 'p-valmor' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-p' where id = 'p-cecilia-c' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-p' where id = 'p-bea' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-p' where id = 'p-florenza' and superior_id is null;
update public.pessoas set superior_id = 'p-monica-p' where id = 'p-ian' and superior_id is null;
update public.pessoas set superior_id = 'p-cecilia-n' where id = 'p-natasha' and superior_id is null;
update public.pessoas set superior_id = 'p-kaka' where id = 'p-raissa' and superior_id is null;
update public.pessoas set superior_id = 'p-kaka' where id = 'p-rita' and superior_id is null;

insert into public.conexoes (id, origem_tipo, origem_id, destino_tipo, destino_id, descricao) values
  ('c-01', 'eixo', 'int', 'eixo', 'ter', ''),
  ('c-02', 'eixo', 'int', 'eixo', 'edu', ''),
  ('c-03', 'eixo', 'ter', 'eixo', 'td', 'Ágora, Mosaico'),
  ('c-04', 'eixo', 'ter', 'eixo', 'edu', ''),
  ('c-05', 'eixo', 'edu', 'eixo', 'bio', ''),
  ('c-06', 'eixo', 'edu', 'eixo', 'ts', ''),
  ('c-07', 'eixo', 'edu', 'eixo', 'es', ''),
  ('c-08', 'eixo', 'bio', 'eixo', 'ts', ''),
  ('c-09', 'eixo', 'bio', 'eixo', 'es', ''),
  ('c-10', 'eixo', 'ts', 'eixo', 'es', ''),
  ('c-11', 'eixo', 'ts', 'eixo', 'sbn', ''),
  ('c-12', 'eixo', 'com', 'eixo', 'sbn', ''),
  ('c-13', 'pessoa', 'p-agnes', 'eixo', 'int', 'Também atua neste eixo'),
  ('c-14', 'pessoa', 'p-amanda', 'eixo', 'td', 'Também atua neste eixo'),
  ('c-15', 'pessoa', 'p-joana', 'eixo', 'bio', 'Também atua neste eixo'),
  ('c-16', 'pessoa', 'p-laureane', 'eixo', 'bio', 'Também atua neste eixo'),
  ('c-17', 'pessoa', 'p-charlote', 'eixo', 'ts', 'Também atua neste eixo'),
  ('c-18', 'pessoa', 'p-monica-p', 'eixo', 'edu', 'Também atua neste eixo'),
  ('c-19', 'pessoa', 'p-bel', 'eixo', 'es', 'Também atua neste eixo'),
  ('c-20', 'pessoa', 'p-luana', 'eixo', 'es', 'Também atua neste eixo')
on conflict (id) do nothing;

insert into public.fluxo_etapas (id, ordem, titulo, descricao, eixo_ids) values
  ('f-1', 1, 'Diagnóstico e inteligência', 'Levantar e analisar dados que orientam as ações.', array['int']::text[]),
  ('f-2', 2, 'Imersão no território', 'Escuta, mapeamento e articulação com atores locais.', array['ter']::text[]),
  ('f-3', 3, 'Formação', 'Qualificar equipes e comunidades para a ação.', array['edu']::text[]),
  ('f-4', 4, 'Soluções digitais', 'Desenvolver ferramentas e plataformas de apoio.', array['td']::text[]),
  ('f-5', 5, 'Implementação', 'Aplicar tecnologias sociais e soluções no território.', array['ts', 'bio', 'sbn', 'es']::text[]),
  ('f-6', 6, 'Comunicação e devolutiva', 'Difundir resultados e devolver ao território; o monitoramento realimenta a etapa 1.', array['com']::text[])
on conflict (id) do nothing;
