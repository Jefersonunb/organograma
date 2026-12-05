// Dados iniciais, transcritos do quadro da equipe (30/11/2026).
// Usados no modo demonstração e para gerar supabase/seed.sql.
// Itens marcados "(a confirmar)" vieram de uma leitura incerta do quadro.

export const SEED = {
  eixos: [
    { id: 'int', nome: 'Inteligência', sigla: 'Inteligência', cor: '#3B5BA9', icone: 'int', ordem: 1, descritivo: '', projetos: 'Sala Lab Social (a confirmar)\nPlano (a confirmar)' },
    { id: 'ter', nome: 'Território', sigla: 'Território', cor: '#2E7D5B', icone: 'ter', ordem: 2, descritivo: '', projetos: 'Ágora\nMosaico' },
    { id: 'td', nome: 'Transformação Digital', sigla: 'Transf. Digital', cor: '#6B4FA0', icone: 'td', ordem: 3, descritivo: '', projetos: '' },
    { id: 'bio', nome: 'Bioeconomia', sigla: 'Bioeconomia', cor: '#5E7A1F', icone: 'bio', ordem: 4, descritivo: '', projetos: '' },
    { id: 'ts', nome: 'Tecnologia Social', sigla: 'Tec. Social', cor: '#1F7A8C', icone: 'ts', ordem: 5, descritivo: '', projetos: '' },
    { id: 'es', nome: 'Economia Solidária', sigla: 'Econ. Solidária', cor: '#4A5568', icone: 'es', ordem: 6, descritivo: '', projetos: '' },
    { id: 'sbn', nome: 'Soluções baseadas na Natureza', sigla: 'Soluções Natureza', cor: '#8A6414', icone: 'sbn', ordem: 7, descritivo: '', projetos: '' },
    { id: 'com', nome: 'Comunicação', sigla: 'Comunicação', cor: '#A33B6B', icone: 'com', ordem: 8, descritivo: '', projetos: '' },
    { id: 'edu', nome: 'Educação', sigla: 'Educação', cor: '#B5452F', icone: 'edu', ordem: 9, descritivo: '', projetos: '' },
  ],

  pessoas: [
    p('p-fernanda', 'Fernanda', 'int', null, 'referencia'),
    p('p-jeferson', 'Jeferson', 'int', 'p-fernanda'),
    p('p-duda', 'Duda', 'int', 'p-fernanda'),

    p('p-agnes', 'Agnes', 'ter', null, 'referencia'),
    p('p-iago', 'Iago', 'ter', 'p-agnes'),
    p('p-amanda', 'Amanda', 'ter', 'p-agnes'),
    p('p-joana', 'Joana', 'ter', 'p-agnes'),

    p('p-anna', 'Anna', 'td', null, 'referencia'),
    p('p-fabricio', 'Fabrício', 'td', 'p-anna'),
    p('p-marcelo', 'Marcelo', 'td', 'p-anna'),
    p('p-flavio', 'Flávio', 'td', 'p-anna'),
    p('p-henrique', 'Henrique', 'td', 'p-anna'),
    p('p-liliana', 'Liliana', 'td', 'p-anna'),
    p('p-gustavo', 'Gustavo', 'td', 'p-liliana'),
    p('p-alex', 'Alex', 'td', 'p-liliana'),

    p('p-laureane', 'Laureane', 'edu', null, 'referencia'),
    p('p-monica-b', 'Monica B', 'edu', 'p-laureane'),
    p('p-marleide', 'Marleide', 'edu', 'p-laureane'),
    p('p-katia', 'Katia', 'edu', 'p-marleide'),
    p('p-bel', 'Bel', 'edu', 'p-marleide'),
    p('p-luana', 'Luana', 'edu', 'p-marleide'),

    p('p-monica-f', 'Monica F', 'bio', null, 'referencia'),
    p('p-charlote', 'Charlote', 'bio', 'p-monica-f'),
    p('p-lacerda', 'Lacerda', 'bio', 'p-monica-f'),
    p('p-cassia', 'Cassia', 'bio', 'p-monica-f'),

    p('p-alba', 'Alba', 'ts', null, 'referencia'),
    p('p-bethania', 'Bethania', 'ts', 'p-alba'),
    p('p-valmor', 'Valmor', 'ts', 'p-alba'),

    p('p-monica-p', 'Monica P', 'com', null, 'referencia'),
    p('p-cecilia-c', 'Cecília', 'com', 'p-monica-p'),
    p('p-bea', 'Bea', 'com', 'p-monica-p'),
    p('p-florenza', 'Florenza', 'com', 'p-monica-p'),
    p('p-ian', 'Ian', 'com', 'p-monica-p'),

    p('p-cecilia-n', 'Cecília', 'sbn', null, 'referencia'),
    p('p-natasha', 'Natasha', 'sbn', 'p-cecilia-n'),

    p('p-kaka', 'Kaká', 'es', null, 'referencia'),
    p('p-raissa', 'Raissa', 'es', 'p-kaka'),
    p('p-rita', 'Rita', 'es', 'p-kaka'),
  ],

  conexoes: [
    c('c-01', 'eixo', 'int', 'eixo', 'ter'),
    c('c-02', 'eixo', 'int', 'eixo', 'edu'),
    c('c-03', 'eixo', 'ter', 'eixo', 'td', 'Ágora, Mosaico'),
    c('c-04', 'eixo', 'ter', 'eixo', 'edu'),
    c('c-05', 'eixo', 'edu', 'eixo', 'bio'),
    c('c-06', 'eixo', 'edu', 'eixo', 'ts'),
    c('c-07', 'eixo', 'edu', 'eixo', 'es'),
    c('c-08', 'eixo', 'bio', 'eixo', 'ts'),
    c('c-09', 'eixo', 'bio', 'eixo', 'es'),
    c('c-10', 'eixo', 'ts', 'eixo', 'es'),
    c('c-11', 'eixo', 'ts', 'eixo', 'sbn'),
    c('c-12', 'eixo', 'com', 'eixo', 'sbn'),
    c('c-13', 'pessoa', 'p-agnes', 'eixo', 'int', 'Também atua nesta linha de atuação'),
    c('c-14', 'pessoa', 'p-amanda', 'eixo', 'td', 'Também atua nesta linha de atuação'),
    c('c-15', 'pessoa', 'p-joana', 'eixo', 'bio', 'Também atua nesta linha de atuação'),
    c('c-16', 'pessoa', 'p-laureane', 'eixo', 'bio', 'Também atua nesta linha de atuação'),
    c('c-17', 'pessoa', 'p-charlote', 'eixo', 'ts', 'Também atua nesta linha de atuação'),
    c('c-18', 'pessoa', 'p-monica-p', 'eixo', 'edu', 'Também atua nesta linha de atuação'),
    c('c-19', 'pessoa', 'p-bel', 'eixo', 'es', 'Também atua nesta linha de atuação'),
    c('c-20', 'pessoa', 'p-luana', 'eixo', 'es', 'Também atua nesta linha de atuação'),
  ],

  cofre: [],

  // Proposta inicial de fluxo metodológico (editável na aplicação).
  fluxo_etapas: [
    f('f-1', 1, 'Diagnóstico e inteligência', 'Levantar e analisar dados que orientam as ações.', ['int']),
    f('f-2', 2, 'Imersão no território', 'Escuta, mapeamento e articulação com atores locais.', ['ter']),
    f('f-3', 3, 'Formação', 'Qualificar equipes e comunidades para a ação.', ['edu']),
    f('f-4', 4, 'Soluções digitais', 'Desenvolver ferramentas e plataformas de apoio.', ['td']),
    f('f-5', 5, 'Implementação', 'Aplicar tecnologias sociais e soluções no território.', ['ts', 'bio', 'sbn', 'es']),
    f('f-6', 6, 'Comunicação e devolutiva', 'Difundir resultados e devolver ao território; o monitoramento realimenta a etapa 1.', ['com']),
  ],
};

function p(id, nome, eixo_id, superior_id, papel = 'equipe') {
  return { id, nome, eixo_id, superior_id, papel, formacao: '', experiencia: '', bolsa: '' };
}
function c(id, origem_tipo, origem_id, destino_tipo, destino_id, descricao = '') {
  return { id, origem_tipo, origem_id, destino_tipo, destino_id, descricao };
}
function f(id, ordem, titulo, descricao, eixo_ids) {
  return { id, ordem, titulo, descricao, eixo_ids };
}
