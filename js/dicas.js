/* =====================================================================
   Dicas: ao passar o mouse (ou focar pelo teclado) numa seção, subseção
   ou funcionalidade, abre uma janelinha com um breve descritivo.
   A janela fica aberta enquanto o cursor estiver sobre o elemento ou
   sobre a própria janela, e some ao sair (ou com Esc).
   ===================================================================== */

// Seções (abas do topo)
const SECOES = {
  inicio: ['Início', 'Painel geral da PICAPS: números da equipe, prazos de todas as linhas, situação de cada linha, maturidade dos produtos e competências mais citadas.'],
  mapa: ['Organograma', 'A equipe organizada por linha de atuação, com pessoas, coordenações e conexões. Escolha entre mandala, mosaico proporcional ou quadro do fluxo.'],
  competencias: ['Competências', 'Mapa de “quem sabe o quê”: procure uma competência, tema ou ferramenta e veja quem sabe, em que nível e em que linha atua.'],
  guia: ['Guia de navegação', 'Cada seção, subseção e função explicada, com imagens das telas e um tour interativo de um minuto.'],
};

// Cartões (seções de cada página). A chave é o título sem a contagem entre parênteses.
const CARTOES = {
  'inicio:Visão geral': 'Números gerais da PICAPS: pessoas, linhas de atuação, projetos em andamento, produtos e quanto da equipe já declarou competências.',
  'linha:Visão geral': 'Resumo da linha: tamanho da equipe, peso no total, subequipes, linhas conectadas, referência e etapas do fluxo em que atua.',
  'Prazos dos próximos 30 dias': 'Marcos de todas as linhas que vencem nos próximos 30 dias, com os atrasados em destaque. Clique num prazo para abrir.',
  'Linhas de atuação': 'Situação de cada linha: pessoas, projetos ativos, produtos, prazos próximos e se o cartão da linha está preenchido. A sua linha aparece primeiro.',
  'Sua ficha': 'O que falta preencher na sua ficha para a equipe saber quem procurar.',
  'Competências mais citadas': 'As competências declaradas por mais pessoas. A estrela indica que há alguém de referência, que pode ensinar.',
  'Maturidade dos produtos (TRL)': 'Quantos produtos estão em cada nível de maturidade tecnológica: 1–3 pesquisa, 4–6 desenvolvimento e validação, 7–9 uso real.',
  'Atividade recente': 'Últimas alterações feitas na aplicação: quem mudou o quê e quando.',
  'Cartão da linha': 'Missão, o que a linha oferece, como pedir apoio e contato: o que outras linhas e parceiros precisam saber para trabalhar com esta equipe.',
  'Sobre a linha': 'Descritivo da linha de atuação: objetivos e forma de atuação.',
  'Projetos': 'Projetos da linha ou em que ela participa, com situação, período e avanço pelos marcos concluídos.',
  'Prazos': 'Marcos e entregas com data. Atrasados em vermelho, próximos 7 dias em amarelo. Marque a caixa para concluir.',
  'Produtos': 'Produtos e tecnologias da linha, com tipo, situação e maturidade (TRL).',
  'Arquivos': 'Documentos enviados e links (SEI, Drive, sites) da linha. Os arquivos abrem por link temporário.',
  'Equipe': 'Pessoas da linha em árvore: quem responde a quem. Filtre, edite fichas e inclua pessoas.',
  'Competências da equipe': 'Competências declaradas pelas pessoas desta linha. Clique numa para ver quem sabe no mapa de competências.',
  'Conexões': 'Com quais linhas esta trabalha e de que forma: colaboração, facilitação ou serviço.',
  'Competências': 'Lista das competências declaradas e do vocabulário, por área. Busque um termo ou clique numa competência para ver quem sabe.',
  'Mapa de competências': 'Visão geral: quantas competências existem, quem é referência, o conhecimento concentrado numa só pessoa e as fichas a completar.',
  'Quem sabe': 'Resultado da busca: primeiro quem declarou a competência, depois quem só menciona o termo na formação ou nas habilidades.',
};

// Subseções (títulos dentro dos cartões e das janelas)
const SUBSECOES = {
  'O que oferecemos': 'Serviços, apoios e entregas que outras linhas podem pedir a esta.',
  'Atrasados': 'Prazos que já passaram e ainda não foram concluídos.',
  'Declararam a competência': 'Pessoas que informaram esta competência na ficha, com o nível de cada uma.',
  'Mencionam na ficha': 'Pessoas que não declararam a competência, mas citam o termo na formação, nas habilidades ou na atuação CTIS.',
  'Também mencionam na ficha': 'Pessoas que citam o termo na formação, nas habilidades ou na atuação CTIS, sem declarar a competência.',
  'Mais citadas': 'As competências declaradas por mais pessoas.',
  'Conhecimento concentrado': 'Competências que só uma pessoa declarou: vale combinar quem aprende junto.',
  'Fichas sem competências': 'Quantas pessoas de cada linha ainda não declararam competências.',
  'Incluir competência': 'Acrescenta um nome ao vocabulário comum, com área e descrição.',
  'Escritos nas fichas, fora do vocabulário': 'Termos que as pessoas escreveram e ainda não estão no vocabulário. Inclua ou unifique com um termo existente.',
  'Vocabulário': 'Nomes comuns das competências. Mudar um nome aqui atualiza todas as fichas.',
  'Cartão da linha': 'Missão, o que a linha oferece, como pedir apoio e contato.',
  'Informações': 'Nome, descritivo e projetos da linha de atuação.',
  'Minha ficha': 'Seus dados de trabalho: formação, habilidades, competências com nível, atuação CTIS, Lattes e ORCID.',
  'Ficha': 'Dados de trabalho da pessoa: formação, habilidades, competências, atuação CTIS, Lattes e ORCID.',
  'Posição no organograma': 'Linha de atuação, papel e a quem a pessoa responde.',
  'Conexões': 'Ligações desta pessoa ou linha com outras.',
  'Nova conexão': 'Ligue duas linhas, duas pessoas ou uma pessoa a uma linha.',
  'Entre linhas de atuação': 'Conexões entre linhas de atuação.',
  'Envolvendo pessoas': 'Conexões que envolvem pessoas.',
  'Equipe': 'Pessoas desta linha de atuação.',
  'No fluxo metodológico': 'Etapas do fluxo de trabalho em que esta linha atua.',
  'Também atuam nesta linha': 'Pessoas de outras linhas que também trabalham nesta.',
  'Participantes': 'Pessoas envolvidas no projeto, de qualquer linha.',
  'Marcos e prazos': 'Entregas do projeto com data.',
  'Produtos do projeto': 'Produtos e tecnologias ligados a este projeto.',
  'Dar acesso a uma pessoa': 'Cadastre o e-mail, o perfil e as linhas de quem pode entrar.',
  'Pessoas com acesso': 'Quem pode entrar, com perfil e linhas. Mude o perfil ou retire o acesso.',
  'Quais dados': 'Que informações a aplicação guarda sobre cada pessoa.',
  'Para quê e quem vê': 'Para que os dados servem e quem tem acesso a eles.',
  'Seus direitos': 'Como ver, corrigir ou pedir a exclusão dos seus dados.',
  'Concluídos': 'Prazos já concluídos.',
  'Concluídos e cancelados': 'Projetos encerrados.',
  'Descritivo': 'Texto descritivo da linha: objetivos e forma de atuação.',
  'Outras linhas de atuação envolvidas': 'Linhas que participam do projeto além da principal.',
  'Renomear linha': 'Muda o nome da linha de atuação em toda a aplicação.',
};

// Funcionalidades (botões, links e controles), pelo texto ou rótulo acessível
const ACOES = {
  'Fazer o tour': 'Destaca cada parte da tela e explica para que serve, em cerca de um minuto. Setas avançam, Esc sai.',
  'Abrir o guia': 'Abre o guia de navegação, com cada seção e subseção explicada.',
  'Agora não': 'Fecha este aviso. O tour continua disponível na seção Guia.',
  'Sair do tour': 'Encerra o tour (Esc).',
  'Anterior': 'Volta ao passo anterior (seta para a esquerda).',
  'Próximo': 'Avança para o próximo passo (seta para a direita).',
  'Pessoa': 'Inclui uma pessoa no organograma, em qualquer linha de atuação.',
  '+ Pessoa': 'Inclui uma pessoa nesta linha de atuação.',
  'Pessoa nesta linha': 'Inclui uma pessoa já ligada a esta linha de atuação.',
  '+ Pessoa nesta linha': 'Inclui uma pessoa já ligada a esta linha de atuação.',
  'Conexões': 'Abre a lista de conexões entre linhas e pessoas para criar, editar o tipo de interação ou apagar.',
  'Fluxo': 'Edita as etapas do fluxo metodológico, a ordem e quais linhas atuam em cada etapa.',
  'Histórico': 'Mostra todas as alterações feitas na aplicação: quem, o quê e quando.',
  'Acessos': 'Gerencia quem pode entrar e com qual perfil: administração, coordenação, referência, membro ou leitura.',
  'Minha ficha': 'Abre a sua ficha para atualizar formação, habilidades e competências.',
  'Minhas competências': 'Abre a sua ficha para declarar competências e o nível em cada uma.',
  'Sair': 'Encerra a sessão neste navegador.',
  'Legenda': 'Mostra o significado de cores, linhas e símbolos do organograma.',
  'Tela cheia': 'Amplia o organograma para ocupar a tela inteira (tecla F).',
  'Sair da tela cheia': 'Volta ao tamanho normal (Esc).',
  'Editar informações': 'Edita o cartão da linha, o descritivo, os projetos e o nome da linha.',
  'Ver no mapa': 'Volta ao organograma com esta linha em destaque.',
  'Vocabulário': 'Organiza os nomes comuns das competências: inclui termos, define áreas e unifica grafias diferentes em todas as fichas.',
  'Editar': 'Abre para editar.',
  '+ Projeto': 'Cria um projeto nesta linha, com período, responsável, participantes e marcos.',
  '+ Prazo': 'Cria um marco com data, ligado à linha ou a um projeto.',
  '+ Produto': 'Registra um produto ou tecnologia, com tipo, situação e maturidade (TRL).',
  '+ Arquivo': 'Envia um documento (até 50 MB) ou guarda um link do SEI, Drive ou site.',
  '+ abaixo': 'Inclui uma pessoa que responde a esta.',
  '+ Conectar': 'Cria a conexão com a linha ou pessoa escolhida.',
  '+ Criar conexão': 'Cria a conexão entre os dois itens escolhidos.',
  '+ Incluir': 'Inclui a competência no vocabulário.',
  '+ Adicionar etapa': 'Acrescenta uma etapa ao fluxo metodológico.',
  'Incluir no vocabulário': 'Passa este termo para o vocabulário comum.',
  'Ver mapa': 'Abre o mapa de competências.',
  'Limpar': 'Limpa a busca e volta à visão geral.',
  'Adicionar': 'Acrescenta a competência digitada à lista.',
  'Instalar': 'Instala a PICAPS como aplicativo no computador.',
  'Instalar no computador': 'Instala a PICAPS como aplicativo, com janela própria e ícone na área de trabalho.',
  'Privacidade e uso dos dados': 'Que dados a aplicação guarda, para quê, quem vê e seus direitos.',
  'Receber link de acesso': 'Envia para o seu e-mail um link de entrada, sem senha.',
  'Visualização': 'Escolha a forma de ver o organograma: mandala, mosaico proporcional ou quadro do fluxo.',
  'Organograma': 'Volta ao organograma.',
  'mapa de competências': 'Abre o mapa de competências.',
  'Completar minha ficha': 'Abre a sua ficha para preencher o que falta.',
  'Salvar': 'Grava as alterações.',
  'Cancelar': 'Fecha sem gravar.',
  'Excluir': 'Apaga este registro. A exclusão fica no histórico.',
  'Fechar': 'Fecha a janela.',
};

// Controles reconhecidos pela classe
const POR_CLASSE = [
  ['busca-comp', 'Procure uma competência, tema ou ferramenta. Mostra quem declarou e quem menciona o termo na ficha.'],
  ['busca', 'Procura em nomes, formação, habilidades e atuação das pessoas e no nome, descritivo e produtos das linhas, sem diferenciar acentos.'],
  ['chip-filtro', 'Destaca esta linha de atuação no organograma. Clique de novo para tirar o destaque.'],
  ['chip-linha', 'Abre a página desta linha de atuação.'],
  ['chip-comp', 'Abre o mapa de competências nesta competência.'],
  ['chip-mini', 'Mostra quem mais tem esta competência.'],
  ['termo', 'Mostra quem declarou esta competência, em que nível e em que linha.'],
  ['sel-modo-con', 'Tipo de interação: colaboração (trabalham juntas), facilitação (uma ajuda a outra a aprender) ou serviço (uma usa o que a outra entrega).'],
  ['projeto-cab', 'Abre o projeto: situação, período, participantes, marcos e produtos.'],
  ['produto', 'Abre o produto: tipo, situação, maturidade (TRL) e projeto ligado.'],
  ['arquivo', 'Abre o arquivo ou o link.'],
  ['vis-cartao', 'Abre a página desta linha de atuação.'],
  ['gu-no', 'Vai para a explicação desta subseção, mais abaixo nesta página.'],
  ['gu-col-h', 'Vai para a explicação desta seção, mais abaixo nesta página.'],
  ['perfil-selo', 'Seu perfil de acesso, que define o que você pode alterar.'],
];

const SELETOR = [
  '[data-dica]', '[title]', '.nav-item', '.cartao-cab h2', '.bloco-cartao > h3', '.secao > h3', '.grupo-area > h3',
  'summary', '.kpi', 'button', 'a', 'select', 'input.busca', '.caixa-modo', '.perfil-selo', '.vis-cartao',
].join(',');

const semContagem = (t) => t.replace(/\s*\(\d[^)]*\)\s*$/, '').replace(/[“”"]/g, '').trim();

let contexto = () => ({ pagina: 'mapa' });
let janela = null;
let alvo = null;
let tAbrir = null;
let tFechar = null;

function texto(el) {
  if (el.dataset.dica) return { titulo: el.dataset.dicaTitulo || '', corpo: el.dataset.dica };
  if (el.classList.contains('setor')) {
    const fn = contexto().dicaLinha;
    return fn ? fn(el.getAttribute('data-k').slice(2)) : null;
  }
  const pg = contexto().pagina;

  if (el.classList.contains('nav-item')) {
    const href = el.getAttribute('href') || '';
    const id = href.includes('inicio') ? 'inicio' : href.includes('compet') ? 'competencias' : href.includes('guia') ? 'guia' : 'mapa';
    return { titulo: SECOES[id][0], corpo: SECOES[id][1] };
  }
  if (el.matches('.cartao-cab h2')) {
    const nome = semContagem(el.textContent);
    const base = nome.startsWith('Quem sabe') ? 'Quem sabe' : nome;
    const corpo = CARTOES[`${pg}:${base}`] || CARTOES[base]
      || (el.closest('.cartao-pessoas-comp') ? 'Quem declarou esta competência, em que nível e em que linha atua, e quem a menciona na ficha.' : '');
    return corpo ? { titulo: nome, corpo } : null;
  }
  if (el.matches('.bloco-cartao > h3, .secao > h3, .grupo-area > h3, summary')) {
    const nome = semContagem(el.textContent);
    const corpo = SUBSECOES[nome] || (el.matches('.grupo-area > h3') ? 'Competências desta área do vocabulário.' : '');
    return corpo ? { titulo: nome, corpo } : null;
  }
  if (el.classList.contains('kpi')) {
    const rot = el.querySelector('span');
    return rot ? { titulo: '', corpo: `${el.querySelector('strong').textContent} ${rot.textContent}.` + (el.tagName === 'A' ? ' Clique para ver.' : '') } : null;
  }
  for (const [cls, corpo] of POR_CLASSE) {
    if (el.classList.contains(cls)) {
      const t = el.dataset.dicaTitulo || '';
      return { titulo: cls === 'busca' || cls === 'busca-comp' ? 'Busca' : '', corpo: t ? `${t}. ${corpo}` : corpo };
    }
  }
  if (el.closest('.caixa-modo')) return { titulo: 'Visualização', corpo: ACOES['Visualização'] };

  const rotulo = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
  if (/^Abrir /.test(rotulo) && el.closest('.gu-s')) return { titulo: rotulo, corpo: 'Leva direto à tela explicada aqui.' };
  if (ACOES[rotulo]) return { titulo: rotulo.replace(/^\+\s*/, ''), corpo: ACOES[rotulo] };
  if (el.dataset.dicaTitulo) return { titulo: '', corpo: el.dataset.dicaTitulo };
  return null;
}

function criarJanela() {
  janela = document.createElement('div');
  janela.id = 'dica-flutuante';
  janela.className = 'dica-flutuante';
  janela.setAttribute('role', 'tooltip');
  janela.hidden = true;
  janela.addEventListener('pointerenter', () => clearTimeout(tFechar));
  janela.addEventListener('pointerleave', () => agendarFechar());
  document.body.append(janela);
}

const cursor = { x: 0, y: 0 };

function posicionar(el) {
  let r = el.getBoundingClientRect();
  // áreas grandes (setores do mapa): a janela aparece junto do cursor
  if (r.width > 260 || r.height > 160) r = { left: cursor.x - 1, right: cursor.x + 1, width: 2, top: cursor.y - 10, bottom: cursor.y + 10 };
  janela.style.left = '0px';
  janela.style.top = '0px';
  janela.hidden = false;
  const w = janela.offsetWidth;
  const hgt = janela.offsetHeight;
  const m = 8;
  let x = r.left + r.width / 2 - w / 2;
  x = Math.max(m, Math.min(x, window.innerWidth - w - m));
  let y = r.bottom + 10;
  let acima = false;
  if (y + hgt > window.innerHeight - m && r.top - hgt - 10 > m) { y = r.top - hgt - 10; acima = true; }
  janela.style.left = `${Math.round(x)}px`;
  janela.style.top = `${Math.round(y)}px`;
  janela.classList.toggle('acima', acima);
  janela.style.setProperty('--seta', `${Math.round(Math.max(14, Math.min(w - 14, r.left + r.width / 2 - x)))}px`);
}

function abrir(el) {
  const t = texto(el);
  if (!t || !t.corpo) return;
  if (!janela) criarJanela();
  janela.replaceChildren();
  if (t.titulo) { const b = document.createElement('strong'); b.textContent = t.titulo; janela.append(b); }
  const p = document.createElement('span');
  p.textContent = t.corpo;
  janela.append(p);
  alvo = el;
  el.setAttribute('aria-describedby', 'dica-flutuante');
  posicionar(el);
}

function fechar() {
  clearTimeout(tAbrir);
  if (janela) janela.hidden = true;
  if (alvo) alvo.removeAttribute('aria-describedby');
  alvo = null;
}

function agendarFechar() {
  clearTimeout(tFechar);
  tFechar = setTimeout(fechar, 140);
}

// O "title" nativo abriria uma segunda dica por cima: guardamos o texto e usamos a nossa janela.
function absorverTitulo(el) {
  const t = el.getAttribute('title');
  if (t) { el.dataset.dicaTitulo = t; el.removeAttribute('title'); }
}

function candidato(origem) {
  if (!(origem instanceof Element)) return null;
  if (document.querySelector('.tour')) return null; // durante o tour, o próprio cartão explica
  if (janela && janela.contains(origem)) return null;
  if (origem.closest('svg')) {
    // no mapa, só os setores das linhas ganham dica (pessoas e linhas já têm a ficha rápida)
    const setor = origem.closest('.setor[data-k^="e:"]');
    return setor || null;
  }
  const el = origem.closest(SELETOR);
  if (!el || el.closest('.ficha-rapida')) return null;
  absorverTitulo(el);
  return el;
}

export function iniciarDicas(obterContexto) {
  if (obterContexto) contexto = obterContexto;
  document.addEventListener('pointermove', (ev) => { cursor.x = ev.clientX; cursor.y = ev.clientY; }, { passive: true });
  document.addEventListener('pointerover', (ev) => {
    if (ev.pointerType === 'touch') return;
    cursor.x = ev.clientX; cursor.y = ev.clientY;
    const el = candidato(ev.target);
    if (janela && janela.contains(ev.target)) { clearTimeout(tFechar); return; }
    if (!el) { if (alvo) agendarFechar(); return; }
    clearTimeout(tFechar);
    if (el === alvo) return;
    clearTimeout(tAbrir);
    const jaAberta = alvo && janela && !janela.hidden;
    tAbrir = setTimeout(() => { if (el.isConnected) abrir(el); }, jaAberta ? 60 : 350);
  });
  document.addEventListener('pointerout', (ev) => {
    if (!alvo && !tAbrir) return;
    const para = ev.relatedTarget;
    if (para && ((alvo && alvo.contains(para)) || (janela && janela.contains(para)))) return;
    clearTimeout(tAbrir);
    if (alvo) agendarFechar();
  });
  document.addEventListener('focusin', (ev) => {
    const el = candidato(ev.target);
    if (!el || !el.matches(':focus-visible')) return;
    clearTimeout(tAbrir);
    tAbrir = setTimeout(() => abrir(el), 250);
  });
  document.addEventListener('focusout', () => fechar());
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechar(); });
  document.addEventListener('pointerdown', () => fechar(), true);
  // Ao rolar, a janela acompanha o elemento (ou fecha, se ele saiu da tela)
  window.addEventListener('scroll', () => {
    if (!alvo || !janela || janela.hidden) return;
    const r = alvo.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) fechar(); else posicionar(alvo);
  }, { passive: true, capture: true });
  // Quando a tela é redesenhada e o elemento some, a janela vai junto
  setInterval(() => { if (alvo && !alvo.isConnected) fechar(); }, 400);
}
