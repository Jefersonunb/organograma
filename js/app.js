import { SEED } from '../data/seed.js';
import { criarStore } from './store.js?v=4';
import { icone, ICONES } from './icones.js?v=4';

const $app = document.getElementById('app');
const $modais = document.getElementById('modais');
const $avisos = document.getElementById('avisos');
const SVGNS = 'http://www.w3.org/2000/svg';

let store;
let usuario = null;
let acesso = { autorizado: false, admin: false };
let dados = { eixos: [], pessoas: [], conexoes: [], fluxo_etapas: [] };
let layout = new Map();
let geo = { setor: 40, R: 215, rMax: 430, rSetor: 490 };
const MODOS = [['mandala', 'Mandala'], ['mosaico', 'Mosaico proporcional'], ['quadro', 'Quadro do fluxo']];
function modoSalvo() {
  try { const m = localStorage.getItem('picaps-modo'); if (MODOS.some(([id]) => id === m)) return m; } catch (e) { /* sem armazenamento */ }
  return 'mandala';
}
const ui = {
  modo: modoSalvo(),
  camadas: { hier: true, eixos: true, pessoas: true },
  vista: { x: 0, y: 0, k: 1 },
  etapaAtiva: null,
  filtroEixo: null,
  busca: '',
};
let refs = {}; // elementos da tela principal

/* ---------- utilidades ---------- */

function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v; // só para ícones internos
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat()) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}
function s(tag, attrs = {}) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v);
  }
  return el;
}
function uid(prefixo) {
  const r = (window.crypto && crypto.randomUUID) ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefixo}-${r}`;
}
const chave = (tipo, id) => (tipo === 'eixo' ? 'e:' : 'p:') + id;
const eixoDe = (id) => dados.eixos.find((e) => e.id === id);
const pessoaDe = (id) => dados.pessoas.find((p) => p.id === id);
// Referência da linha ou coordenação geral: mesmo destaque visual e vêm primeiro na equipe.
const ehLider = (p) => p && (p.papel === 'referencia' || p.papel === 'coordenacao');
const rotuloPapel = (p) => (p.papel === 'coordenacao' ? 'Coordenação geral' : p.papel === 'referencia' ? 'Referência' : 'Equipe');
const coordenacaoGeral = () => dados.pessoas.filter((p) => p.papel === 'coordenacao').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const normalizar = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function iniciais(nome) {
  const partes = (nome || '?').trim().split(/\s+/);
  return ((partes[0] || '?')[0] + (partes[1] ? partes[1][0] : (partes[0][1] || ''))).toUpperCase();
}
function itemDaChave(k) {
  return k.startsWith('e:') ? eixoDe(k.slice(2)) : pessoaDe(k.slice(2));
}
function rotulo(k) {
  if (k.startsWith('e:')) {
    const e = eixoDe(k.slice(2));
    return e ? `${e.nome}` : 'Linha de atuação removida';
  }
  const p = pessoaDe(k.slice(2));
  if (!p) return 'Pessoa removida';
  const e = eixoDe(p.eixo_id);
  return e ? `${p.nome} (${e.sigla || e.nome})` : p.nome;
}
function corDaChave(k) {
  if (k.startsWith('e:')) return (eixoDe(k.slice(2)) || {}).cor || '#888';
  const p = pessoaDe(k.slice(2));
  return (p && eixoDe(p.eixo_id) || {}).cor || '#888';
}
function tint(hex, alfa) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return `rgba(120,120,120,${alfa})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alfa})`;
}
function quebrar(texto, max) {
  const palavras = (texto || '').split(/\s+/);
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length > max && atual) { linhas.push(atual); atual = p; }
    else atual = (atual + ' ' + p).trim();
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 3);
}
function aviso(msg, tipo = 'ok') {
  const el = h('div', { class: `aviso aviso-${tipo}` }, msg);
  $avisos.append(el);
  setTimeout(() => el.classList.add('saindo'), 3200);
  setTimeout(() => el.remove(), 3700);
}
function erro(e) {
  console.error(e);
  aviso(e && e.message ? `Erro: ${e.message}` : 'Algo deu errado.', 'erro');
}

/* ---------- início e login ---------- */

async function iniciar() {
  try {
    store = await criarStore(window.APP_CONFIG || {}, SEED);
  } catch (e) {
    $app.replaceChildren(telaCartao('Não foi possível iniciar', 'Verifique a conexão com a internet e a configuração em config.js.'));
    console.error(e);
    return;
  }
  const modo = store.demo ? null : await store.modoAcesso();
  if (!store.demo && modo !== 'perfis' && (window.APP_CONFIG || {}).ACESSO_LIVRE) {
    ui.livre = true;
    usuario = { email: 'acesso livre' };
    acesso = { autorizado: true, admin: false, gestor: true, perfil: 'livre', linhas: [], privacidade_ciente_em: 'livre' };
    await abrirApp();
    return;
  }
  if (store.demo) {
    usuario = { email: 'modo demonstração' };
    acesso = { autorizado: true, admin: true, gestor: true, perfil: 'admin', linhas: [], privacidade_ciente_em: 'demo' };
    await abrirApp();
    return;
  }
  usuario = await store.usuario();
  await rotear();
  store.aoMudarLogin(async (u) => {
    if ((u && u.id) !== (usuario && usuario.id)) {
      usuario = u;
      await rotear();
    }
  });
}

async function rotear() {
  if (!usuario) return telaLogin();
  try { acesso = await store.acesso(); } catch (e) { acesso = { autorizado: false, admin: false, gestor: false, linhas: [] }; console.error(e); }
  if (!acesso.autorizado) return telaNaoAutorizado();
  if (!acesso.privacidade_ciente_em) return telaPrivacidade();
  await abrirApp();
}

function telaCartao(titulo, texto, ...extra) {
  return h('div', { class: 'tela-login' },
    h('div', { class: 'cartao-login' },
      h('img', { src: 'assets/logo-picaps.png', alt: 'PICAPS — Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde', class: 'logo-login' }),
      h('h1', { text: titulo }),
      texto ? h('p', { class: 'sutil', text: texto }) : null,
      ...extra));
}

function telaLogin() {
  const email = h('input', { type: 'email', id: 'email-login', required: true, autocomplete: 'email', placeholder: 'seu.email@exemplo.org' });
  const msg = h('p', { class: 'msg-login', role: 'status' });
  const botao = h('button', { type: 'submit', class: 'btn btn-primario btn-largo' }, 'Receber link de acesso');
  const form = h('form', { class: 'form-login', onsubmit: async (ev) => {
    ev.preventDefault();
    botao.disabled = true;
    msg.textContent = 'Enviando…';
    try {
      await store.entrar(email.value.trim());
      msg.textContent = `Enviamos um link de acesso para ${email.value.trim()}. Abra o e-mail e clique no link.`;
    } catch (e) {
      msg.textContent = `Não foi possível enviar: ${e.message}`;
    } finally { botao.disabled = false; }
  } },
  h('label', { for: 'email-login' }, 'E-mail'), email, botao, msg);
  $app.replaceChildren(telaCartao('Organograma', 'Acesso restrito a pessoas autorizadas. Informe seu e-mail para receber um link de entrada.', form));
  email.focus();
}

function telaNaoAutorizado() {
  $app.replaceChildren(telaCartao('Acesso não autorizado',
    `O e-mail ${usuario && usuario.email ? usuario.email : ''} ainda não está na lista de pessoas autorizadas. Peça acesso a quem administra a plataforma.`,
    h('button', { class: 'btn btn-largo', onclick: async () => { await store.sair(); usuario = null; telaLogin(); } }, 'Sair e usar outro e-mail')));
}

function telaPrivacidade() {
  const ciente = h('input', { type: 'checkbox', id: 'ciente-priv' });
  const botao = h('button', { type: 'button', class: 'btn btn-primario btn-largo', disabled: true, onclick: async () => {
    botao.disabled = true;
    try { await store.registrarCiencia(); acesso.privacidade_ciente_em = new Date().toISOString(); await abrirApp(); } catch (e) { erro(e); botao.disabled = false; }
  } }, 'Continuar');
  ciente.addEventListener('change', () => { botao.disabled = !ciente.checked; });
  $app.replaceChildren(telaCartao('Antes de começar', null,
    h('div', { class: 'aviso-priv' }, ...textoPrivacidade()),
    h('label', { class: 'check ciente' }, ciente, h('span', { text: 'Li o aviso e estou ciente de como os dados são usados nesta plataforma.' })),
    botao,
    h('button', { type: 'button', class: 'btn btn-fantasma btn-largo', onclick: async () => { await store.sair(); usuario = null; telaLogin(); } }, 'Sair')));
}

function textoPrivacidade() {
  return [
    h('p', { text: 'Esta plataforma organiza as linhas de atuação, equipes, produtos e conexões do PICAPS (Fiocruz Brasília) para planejamento e gestão do trabalho.' }),
    h('h3', { text: 'Quais dados' }),
    h('p', { text: 'Nome, linha de atuação, posição na equipe, formação, habilidades e competências, atuação CTIS e, se informados, Currículo Lattes e ORCID. Para entrar, o e-mail de acesso. Não pedimos CPF, endereço, dados de saúde ou outros dados sensíveis: não os escreva nos campos livres.' }),
    h('h3', { text: 'Para quê e quem vê' }),
    h('p', { text: ui.livre
      ? 'Para mapear competências e organizar equipes e entregas. Atenção: no momento a plataforma está em acesso livre, e qualquer pessoa com o link pode ver e editar os dados. Com o login ativado, só pessoas autorizadas veem os dados e cada alteração fica registrada.'
      : 'Para mapear competências e organizar equipes e entregas. Só pessoas autorizadas, com login, veem os dados. Cada alteração fica registrada (quem, quando e o que mudou) para garantir a integridade das informações.' }),
    h('h3', { text: 'Seus direitos' }),
    h('p', {}, 'Você pode pedir para ver, corrigir ou excluir os seus dados à referência da sua linha ou à coordenação. Dúvidas sobre proteção de dados na Fiocruz: ',
      h('a', { href: 'mailto:lgpd@fiocruz.br' }, 'lgpd@fiocruz.br'), ' · ',
      h('a', { href: 'https://portal.fiocruz.br/lei-geral-de-protecao-de-dados-pessoais-lgpd', target: '_blank', rel: 'noopener' }, 'LGPD na Fiocruz'), '.'),
  ];
}

function abrirPrivacidade() {
  modal({ titulo: 'Privacidade e uso dos dados', nomeIcone: 'escudo', corpo: h('div', { class: 'ficha aviso-priv' }, ...textoPrivacidade()) });
}

/* ---------- permissões (Fase 1) ----------
   Com acesso livre ou em demonstração, tudo é permitido; com perfis, o banco é quem
   decide (RLS) e a tela só esconde o que a pessoa não pode fazer. */
const PERFIS = [
  ['admin', 'Administração', 'Tudo, inclusive quem acessa'],
  ['coordenacao', 'Coordenação', 'Edita todas as linhas, pessoas, conexões e o fluxo'],
  ['referencia', 'Referência de linha', 'Edita as linhas escolhidas e as pessoas delas'],
  ['membro', 'Membro', 'Vê tudo e edita a própria ficha'],
  ['leitor', 'Leitura', 'Só vê'],
];
const nomePerfil = (id) => (PERFIS.find(([k]) => k === id) || [null, ''])[1];
const comPerfis = () => !store.demo && !ui.livre;
const ehGestor = () => !comPerfis() || !!acesso.gestor;
const podeLinha = (eixoId) => ehGestor() || (acesso.perfil === 'referencia' && !!eixoId && (acesso.linhas || []).includes(eixoId));
const podePosicao = (p) => (p && p.eixo_id ? podeLinha(p.eixo_id) : ehGestor());
const podeEditarPessoa = (p) => podePosicao(p) || (!!p && !!acesso.pessoa_id && p.id === acesso.pessoa_id);
const podeIncluirPessoa = () => ehGestor() || (acesso.linhas || []).length > 0;
const podeConexoes = () => ehGestor() || acesso.perfil === 'referencia';
const linhasEditaveis = () => dados.eixos.filter((e) => podeLinha(e.id));
const minhaFicha = () => (acesso.pessoa_id ? pessoaDe(acesso.pessoa_id) : null);
const temCampo = (col) => store.demo || dados.pessoas.some((p) => Object.prototype.hasOwnProperty.call(p, col));

/* ---------- Fase 2: projetos, prazos, produtos e arquivos ---------- */
const temFase2 = () => Array.isArray(dados.projetos) && Array.isArray(dados.produtos);
const SITUACOES_PROJETO = [['planejado', 'Planejado'], ['em_andamento', 'Em andamento'], ['pausado', 'Pausado'], ['concluido', 'Concluído'], ['cancelado', 'Cancelado']];
const TIPOS_PRODUTO = [['software', 'Software ou sistema'], ['metodologia', 'Metodologia'], ['tecnologia_social', 'Tecnologia social'], ['processo', 'Processo'],
  ['publicacao', 'Publicação'], ['curso', 'Curso ou material formativo'], ['dados', 'Base de dados ou painel'], ['evento', 'Evento'], ['outro', 'Outro']];
const SITUACOES_PRODUTO = [['ideia', 'Ideia'], ['em_desenvolvimento', 'Em desenvolvimento'], ['em_validacao', 'Em validação'], ['entregue', 'Entregue'], ['descontinuado', 'Descontinuado']];
// Escala de maturidade tecnológica (TRL, ABNT NBR ISO 16290)
const TRL = ['', 'Princípios básicos observados', 'Conceito tecnológico formulado', 'Prova de conceito', 'Validado em laboratório',
  'Validado em ambiente relevante', 'Demonstrado em ambiente relevante', 'Demonstrado em ambiente real', 'Sistema completo e qualificado', 'Em uso, comprovado em operação'];
const rotuloDe = (lista, id) => (lista.find(([k]) => k === id) || [id, id || ''])[1];
const fmtData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dataBR = (iso) => (iso ? fmtData.format(new Date(`${iso}T00:00:00Z`)) : '');
const hojeISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diasAte = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${hojeISO()}T00:00:00Z`)) / 86400000);
function quandoRelativo(iso) {
  const d = diasAte(iso);
  if (d === 0) return 'hoje';
  if (d === 1) return 'amanhã';
  if (d > 1) return `em ${d} dias`;
  return d === -1 ? 'atrasado há 1 dia' : `atrasado há ${-d} dias`;
}
const tamanhoArq = (n) => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1).replace('.', ',')} MB`);
const ehLinkSeguro = (u) => /^https?:\/\/\S+$/i.test((u || '').trim());
function nomesDosProdutos(e) {
  if (temFase2()) return dados.produtos.filter((x) => x.eixo_id === e.id).map((x) => x.nome);
  return (e.projetos || '').split('\n').map((x) => x.trim()).filter(Boolean);
}

/* ---------- dados ---------- */

async function recarregar() {
  const d = await store.carregar();
  d.eixos = (d.eixos || []).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  d.pessoas = (d.pessoas || []).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  d.conexoes = d.conexoes || [];
  d.fluxo_etapas = (d.fluxo_etapas || []).map((f) => ({ ...f, eixo_ids: Array.isArray(f.eixo_ids) ? f.eixo_ids : [] }))
    .sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  ['projetos', 'marcos', 'produtos', 'arquivos'].forEach((k) => { if (!Array.isArray(d[k])) d[k] = null; });
  if (d.marcos) d.marcos.sort((a, b) => (a.data || '').localeCompare(b.data || ''));
  if (d.produtos) d.produtos.sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  if (d.projetos) d.projetos.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
  if (d.arquivos) d.arquivos.sort((a, b) => (b.enviado_em || '').localeCompare(a.enviado_em || ''));
  dados = d;
}

async function salvarEAtualizar(fn, msg = 'Salvo') {
  try {
    await fn();
    await recarregar();
    renderTudo();
    if (msg) aviso(msg);
    return true;
  } catch (e) { erro(e); return false; }
}


/* ---------- rotas: mapa (#/) e página de cada linha (#/linha/<id>) ---------- */

function rotaAtual() {
  const m = /^#\/linha\/([^/?#]+)/.exec(location.hash || '');
  return m ? { pagina: 'linha', id: decodeURIComponent(m[1]) } : { pagina: 'mapa' };
}

function irParaLinha(id) {
  location.hash = `#/linha/${encodeURIComponent(id)}`;
}

function voltarAoMapa() {
  if (history.length > 1 && /^#\/linha\//.test(location.hash) && ui.veioDoMapa) history.back();
  else location.hash = '#/';
}

function renderRota() {
  const r = rotaAtual();
  fecharModais();
  if (r.pagina === 'linha') {
    ui.veioDoMapa = ui.pagina === 'mapa';
    ui.pagina = 'linha';
    ui.linhaId = r.id;
    refs.mapa = null;
    renderPaginaLinha();
    window.scrollTo(0, 0);
    return;
  }
  const vinhaDaLinha = ui.pagina === 'linha';
  ui.pagina = 'mapa';
  montarEstrutura();
  renderTudo();
  if (vinhaDaLinha) window.scrollTo(0, 0);
}

/* ---------- página da linha de atuação ---------- */

function escurecer(hex, f) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#1E3A8A';
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function cartao(titulo, { icone: ic, acoes = [], classe = '' } = {}, ...corpo) {
  return h('section', { class: `cartao-linha ${classe}` },
    h('div', { class: 'cartao-cab' },
      h('h2', {}, ic ? h('span', { class: 'ico', html: icone(ic, 18) }) : null, titulo),
      acoes.length ? h('div', { class: 'cartao-acoes' }, ...acoes) : null),
    ...corpo);
}

function emConstrucao(texto) {
  return h('div', { class: 'em-construcao' },
    h('span', { class: 'selo-construcao', text: 'Em construção' }),
    h('p', { text: texto }));
}

function renderPaginaLinha() {
  const e = eixoDe(ui.linhaId);
  const rodape = rodapePadrao();
  if (!e) {
    $app.replaceChildren(
      h('div', { class: 'pagina-vazia' },
        h('h1', { text: 'Linha de atuação não encontrada' }),
        h('p', { class: 'sutil', text: 'Ela pode ter sido renomeada ou removida.' }),
        h('a', { class: 'btn', href: '#/' }, '← Voltar ao organograma')),
      rodape);
    return;
  }
  document.title = `${e.nome} · PICAPS`;
  const membros = dados.pessoas.filter((p) => p.eixo_id === e.id);
  const ids = new Set(membros.map((p) => p.id));
  const total = dados.pessoas.length;
  const etapas = dados.fluxo_etapas.filter((f) => f.eixo_ids.includes(e.id));
  const ke = chave('eixo', e.id);
  const conexoes = dados.conexoes.filter((c) => {
    const ka = chave(c.origem_tipo, c.origem_id);
    const kb = chave(c.destino_tipo, c.destino_id);
    const toca = (k) => k === ke || (k.startsWith('p:') && ids.has(k.slice(2)));
    return toca(ka) || toca(kb);
  });
  const linhasConectadas = new Map();
  const pontes = [];
  conexoes.forEach((c) => {
    const ka = chave(c.origem_tipo, c.origem_id);
    const kb = chave(c.destino_tipo, c.destino_id);
    [[ka, kb], [kb, ka]].forEach(([de, para]) => {
      const deDentro = de === ke || (de.startsWith('p:') && ids.has(de.slice(2)));
      if (!deDentro) return;
      const alvoEixo = para.startsWith('e:') ? eixoDe(para.slice(2)) : eixoDe((pessoaDe(para.slice(2)) || {}).eixo_id);
      if (alvoEixo && alvoEixo.id !== e.id) linhasConectadas.set(alvoEixo.id, alvoEixo);
      if (de.startsWith('p:') || para.startsWith('p:')) pontes.push({ c, de, para });
    });
  });
  // gente de outras linhas que atua aqui (conexão pessoa → esta linha)
  const deFora = dados.conexoes
    .filter((c) => (c.destino_tipo === 'eixo' && c.destino_id === e.id && c.origem_tipo === 'pessoa') || (c.origem_tipo === 'eixo' && c.origem_id === e.id && c.destino_tipo === 'pessoa'))
    .map((c) => ({ p: pessoaDe(c.origem_tipo === 'pessoa' ? c.origem_id : c.destino_id), c }))
    .filter((x) => x.p && x.p.eixo_id !== e.id);

  const filhosDe = (id) => membros.filter((p) => p.superior_id === id && p.id !== id);
  const ordenar = (l) => l.slice().sort((a, b) => (ehLider(a) ? -1 : 0) - (ehLider(b) ? -1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const raizes = ordenar(membros.filter((p) => !p.superior_id || !ids.has(p.superior_id) || p.superior_id === p.id));
  const referencias = membros.filter(ehLider);
  const subequipes = membros.filter((p) => filhosDe(p.id).length > 0);
  const produtos = nomesDosProdutos(e);
  const pct = `${fmtPct.format(total ? (membros.length / total) * 100 : 0)}%`;
  const edita = podeLinha(e.id);
  const btnEditar = (rot = 'Editar') => (edita ? [h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirEixo(e.id) }, rot)] : []);

  // ---- topo da página
  const corEsc = escurecer(e.cor, 0.55);
  const topo = h('header', { class: 'topo topo-linha' },
    h('div', { class: 'hero', style: `background: linear-gradient(100deg, ${corEsc} 0%, ${escurecer(e.cor, 0.8)} 45%, ${e.cor} 100%)` },
      h('div', { class: 'hero-deco', 'aria-hidden': 'true', html: decoracaoHero() }),
      h('a', { class: 'hero-logo', href: '#/', title: 'Voltar ao organograma' },
        h('img', { src: 'assets/logo-picaps.png', alt: 'PICAPS — voltar ao organograma', class: 'logo' })),
      h('div', { class: 'hero-textos' },
        h('button', { type: 'button', class: 'migalha', onclick: voltarAoMapa }, h('span', { html: icone('seta', 14) }), 'Organograma'),
        h('h1', { text: e.nome }),
        h('p', { text: etapas.length
          ? `Linha de atuação · ${etapas.map((f) => `Etapa ${dados.fluxo_etapas.indexOf(f) + 1}: ${f.titulo}`).join(' · ')}`
          : 'Linha de atuação independente (fora do fluxo metodológico)' }))),
    h('div', { class: 'acoes' },
      edita ? botaoIcone('mais', 'Pessoa nesta linha', () => abrirPessoa(null, { eixo_id: e.id })) : null,
      edita ? botaoIcone('fluxo', 'Editar informações', () => abrirEixo(e.id)) : null,
      botaoIcone('centro', 'Ver no mapa', voltarAoMapa),
      comPerfis() ? blocoUsuario() : null));

  // ---- visão geral
  const kpi = (valor, rot) => h('div', { class: 'kpi' }, h('strong', { text: String(valor) }), h('span', { text: rot }));
  const visao = cartao('Visão geral', { icone: 'centro' },
    h('div', { class: 'kpis' },
      kpi(membros.length, membros.length === 1 ? 'membro' : 'membros'),
      kpi(pct, 'do total da equipe'),
      kpi(subequipes.length, subequipes.length === 1 ? 'subequipe' : 'subequipes'),
      kpi(linhasConectadas.size, linhasConectadas.size === 1 ? 'linha conectada' : 'linhas conectadas')),
    h('dl', { class: 'resumo-linha' },
      h('dt', { text: referencias.length > 1 ? 'Referências' : 'Referência' }),
      h('dd', {}, referencias.length ? h('span', {}, ...referencias.map((r, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'link', onclick: () => abrirPessoa(r.id) }, r.nome)]).flat()) : h('span', { class: 'sutil', text: 'Não definida' })),
      h('dt', { text: 'Fluxo metodológico' }),
      h('dd', {}, etapas.length ? h('span', { class: 'chips' }, ...etapas.map((f) => h('span', { class: 'chip-etapa', text: `${dados.fluxo_etapas.indexOf(f) + 1}. ${f.titulo}` }))) : h('span', { class: 'sutil', text: 'Fora do fluxo (mandala independente)' }))));

  const sobre = cartao('Sobre a linha', { icone: 'link', acoes: btnEditar() },
    e.descritivo ? h('div', { class: 'texto-longo' }, ...e.descritivo.split('\n').filter((x) => x.trim()).map((x) => h('p', { text: x })))
      : h('p', { class: 'vazio', text: edita ? 'Ainda sem descritivo. Clique em Editar para descrever objetivos e forma de atuação.' : 'Ainda sem descritivo.' }));

  // ---- equipe (gestão)
  const filtroEquipe = h('input', { type: 'search', class: 'busca-equipe', placeholder: 'Filtrar equipe por nome, formação ou habilidade', 'aria-label': 'Filtrar equipe' });
  const cartaoPessoa = (p, nivel) => {
    const sup = pessoaDe(p.superior_id);
    const det = [
      p.formacao ? h('div', { class: 'det' }, h('b', { text: 'Formação: ' }), p.formacao) : null,
      p.experiencia ? h('div', { class: 'det' }, h('b', { text: 'Habilidades: ' }), p.experiencia) : null,
      p.atuacao_ctis ? h('div', { class: 'det' }, h('b', { text: 'Atuação CTIS: ' }), p.atuacao_ctis) : null,
    ].filter(Boolean);
    const n = filhosDe(p.id).length;
    return h('li', { class: `membro nivel-${Math.min(nivel, 3)}`, 'data-busca': normalizar([p.nome, p.formacao, p.experiencia, p.atuacao_ctis].join(' ')) },
      h('div', { class: 'membro-linha' },
        h('span', { class: `av${ehLider(p) ? ' lider' : ''}`, style: `--cor:${e.cor}`, text: iniciais(p.nome) }),
        h('div', { class: 'membro-txt' },
          h('div', { class: 'membro-nome' }, h('strong', { text: p.nome }),
            h('span', { class: `papel${ehLider(p) ? ' lider' : ''}`, text: rotuloPapel(p) }),
            n ? h('span', { class: 'papel sub', text: `coordena ${n}` }) : null),
          h('small', { class: 'sutil', text: sup && !ids.has(sup.id) ? `Responde a ${sup.nome} (${(eixoDe(sup.eixo_id) || {}).nome || 'outra linha'})` : sup ? `Responde a ${sup.nome}` : 'Ligado direto à linha' }),
          det.length ? h('div', { class: 'membro-det' }, ...det) : h('div', { class: 'membro-det vazio', text: 'Perfil a completar (formação, habilidades, atuação CTIS).' })),
        h('div', { class: 'membro-acoes' },
          h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirPessoa(p.id), title: `${podeEditarPessoa(p) ? 'Editar' : 'Ver'} ficha de ${p.nome}` }, podeEditarPessoa(p) ? 'Editar' : 'Ver'),
          edita ? h('button', { type: 'button', class: 'btn btn-peq btn-fantasma', onclick: () => abrirPessoa(null, { eixo_id: e.id, superior_id: p.id }), title: `Adicionar pessoa que responde a ${p.nome}` }, '+ abaixo') : null)));
  };
  const itens = [];
  const visitados = new Set();
  const descer = (p, nivel) => {
    if (visitados.has(p.id)) return;
    visitados.add(p.id);
    itens.push(cartaoPessoa(p, nivel));
    ordenar(filhosDe(p.id)).forEach((f) => descer(f, nivel + 1));
  };
  raizes.forEach((r) => descer(r, 0));
  membros.forEach((p) => descer(p, 0));
  const lista = h('ul', { class: 'lista-equipe' }, ...itens);
  const semResultado = h('p', { class: 'vazio', hidden: true, text: 'Ninguém da equipe corresponde ao filtro.' });
  filtroEquipe.addEventListener('input', () => {
    const termos = normalizar(filtroEquipe.value).split(/\s+/).filter(Boolean);
    let vis = 0;
    lista.querySelectorAll('.membro').forEach((li) => {
      const ok = termos.every((t) => li.dataset.busca.includes(t));
      li.hidden = !ok; if (ok) vis++;
    });
    semResultado.hidden = vis > 0;
  });
  const completos = membros.filter((p) => p.formacao || p.experiencia || p.atuacao_ctis).length;
  const equipe = cartao(`Equipe (${membros.length})`, { icone: 'usuarios', classe: 'cartao-equipe', acoes: edita ? [h('button', { type: 'button', class: 'btn btn-peq btn-primario', onclick: () => abrirPessoa(null, { eixo_id: e.id }) }, '+ Pessoa')] : [] },
    h('div', { class: 'gestao-barra' },
      filtroEquipe,
      h('span', { class: 'perfis', title: 'Pessoas com formação, habilidades ou atuação CTIS preenchidas' },
        h('i', { class: 'barra-perfis' }, h('i', { style: `width:${membros.length ? Math.round((completos / membros.length) * 100) : 0}%;background:${e.cor}` })),
        `${completos} de ${membros.length} perfis preenchidos`)),
    membros.length ? lista : h('p', { class: 'vazio', text: 'Nenhuma pessoa nesta linha ainda.' }),
    semResultado,
    deFora.length ? h('div', { class: 'de-fora' },
      h('h3', { text: 'Também atuam nesta linha' }),
      h('ul', {}, ...deFora.map(({ p, c }) => h('li', {},
        h('button', { type: 'button', class: 'link', onclick: () => abrirPessoa(p.id) }, p.nome),
        h('span', { class: 'sutil', text: ` · ${(eixoDe(p.eixo_id) || {}).nome || 'sem linha'}${c.descricao ? ' — ' + c.descricao : ''}` }))))) : null);

  // ---- produtos
  const cartaoProdutos = cartao(`Produtos (${produtos.length})`, { icone: 'link', acoes: btnEditar() },
    produtos.length ? h('ul', { class: 'lista-produtos' }, ...produtos.map((x) => h('li', { text: x })))
      : h('p', { class: 'vazio', text: edita ? 'Nenhum produto cadastrado. Clique em Editar para incluir (um por linha).' : 'Nenhum produto cadastrado.' }));

  // ---- atividade recente (trilha de auditoria): só para quem gere a linha
  const atividade = comPerfis() && edita ? cartao('Atividade recente', { icone: 'historico' }, listaAuditoria({ eixoId: e.id, limite: 15, compacta: true })) : null;

  // ---- projetos, prazos, produtos e arquivos (Fase 2; sem a migração, ficam "em construção")
  const f2 = temFase2();
  const projetos = f2 ? cartaoProjetos(e, edita)
    : cartao('Projetos', { icone: 'fluxo' }, emConstrucao('Projetos da linha, com responsáveis, situação e equipe envolvida.'));
  const prazos = f2 ? cartaoPrazos(e, edita)
    : cartao('Prazos', { icone: 'ciclo' }, emConstrucao('Marcos e entregas com datas, para acompanhar o que vence a seguir.'));
  const arquivos = f2 ? cartaoArquivos(e, edita)
    : cartao('Arquivos', { icone: 'subir' }, emConstrucao('Documentos, relatórios e materiais da linha, reunidos num só lugar.'));
  const produtosCartao = f2 ? cartaoProdutosF2(e, edita) : cartaoProdutos;

  // ---- conexões
  const cartaoConexoes = cartao('Conexões', { icone: 'link' },
    linhasConectadas.size ? h('div', { class: 'chips' }, ...[...linhasConectadas.values()].map((x) =>
      h('a', { class: 'chip-linha', href: `#/linha/${encodeURIComponent(x.id)}`, style: `--cor:${x.cor}` }, h('i', {}), x.nome))) : h('p', { class: 'vazio', text: 'Sem conexões com outras linhas.' }),
    pontes.length ? h('ul', { class: 'lista-pontes' }, ...pontes.map(({ c, de, para }) => h('li', {},
      h('span', { text: `${rotulo(de)} → ${rotulo(para)}` }), c.descricao ? h('small', { class: 'sutil', text: c.descricao }) : null))) : null);

  $app.replaceChildren(topo,
    h('main', { class: 'pagina-linha', style: `--cor-linha:${e.cor}` },
      f2 ? h('div', { class: 'col-principal' }, visao, sobre, projetos, equipe) : h('div', { class: 'col-principal' }, visao, sobre, equipe),
      f2 ? h('div', { class: 'col-lateral' }, prazos, produtosCartao, arquivos, atividade, cartaoConexoes)
        : h('div', { class: 'col-lateral' }, cartaoProdutos, atividade, projetos, prazos, arquivos, cartaoConexoes)),
    rodape);
}

/* ---------- Fase 2: cartões da página da linha ---------- */

function chipSituacao(lista, id, classe = '') {
  return h('span', { class: `chip-sit sit-${id} ${classe}`, text: rotuloDe(lista, id) });
}
function seloTrl(n) {
  return n ? h('span', { class: 'selo-trl', title: `TRL ${n}: ${TRL[n]}`, text: `TRL ${n}` }) : null;
}
function nomePessoa(id) { const p = pessoaDe(id); return p ? p.nome : ''; }

function cartaoProjetos(e, edita) {
  const lista = dados.projetos.filter((x) => x.eixo_id === e.id || (x.linhas || []).includes(e.id));
  const ativos = lista.filter((x) => !['concluido', 'cancelado'].includes(x.situacao));
  const encerrados = lista.filter((x) => ['concluido', 'cancelado'].includes(x.situacao));
  const item = (pj) => {
    const ms = dados.marcos.filter((m) => m.projeto_id === pj.id);
    const feitos = ms.filter((m) => m.concluido).length;
    const proximo = ms.find((m) => !m.concluido);
    const outra = pj.eixo_id !== e.id ? eixoDe(pj.eixo_id) : null;
    return h('li', { class: 'projeto' },
      h('button', { type: 'button', class: 'projeto-cab', onclick: () => abrirProjeto(pj.id) },
        h('strong', { text: pj.titulo }), chipSituacao(SITUACOES_PROJETO, pj.situacao)),
      h('div', { class: 'projeto-meta' },
        pj.responsavel_id ? h('span', { text: `Responsável: ${nomePessoa(pj.responsavel_id)}` }) : null,
        pj.inicio || pj.fim ? h('span', { text: `${dataBR(pj.inicio) || '…'} a ${dataBR(pj.fim) || '…'}` }) : null,
        (pj.participantes || []).length ? h('span', { text: `${pj.participantes.length} ${pj.participantes.length === 1 ? 'participante' : 'participantes'}` }) : null,
        outra ? h('span', { text: `Liderado por ${outra.nome}` }) : null),
      ms.length ? h('div', { class: 'projeto-prog', title: `${feitos} de ${ms.length} marcos concluídos` },
        h('i', { class: 'barra-perfis' }, h('i', { style: `width:${Math.round((feitos / ms.length) * 100)}%;background:${e.cor}` })),
        h('small', { text: `${feitos}/${ms.length} marcos${proximo ? ` · próximo: ${proximo.titulo} (${dataBR(proximo.data)})` : ''}` })) : null);
  };
  return cartao(`Projetos (${lista.length})`, { icone: 'fluxo', acoes: edita ? [h('button', { type: 'button', class: 'btn btn-peq btn-primario', onclick: () => abrirProjeto(null, { eixo_id: e.id }) }, '+ Projeto')] : [] },
    ativos.length ? h('ul', { class: 'lista-projetos' }, ...ativos.map(item))
      : h('p', { class: 'vazio', text: edita ? 'Nenhum projeto em andamento. Clique em + Projeto para cadastrar.' : 'Nenhum projeto em andamento.' }),
    encerrados.length ? h('details', { class: 'encerrados' }, h('summary', {}, `Concluídos e cancelados (${encerrados.length})`),
      h('ul', { class: 'lista-projetos' }, ...encerrados.map(item))) : null);
}

function cartaoPrazos(e, edita) {
  const ms = dados.marcos.filter((m) => m.eixo_id === e.id);
  const pendentes = ms.filter((m) => !m.concluido);
  const feitos = ms.filter((m) => m.concluido).sort((a, b) => (b.concluido_em || '').localeCompare(a.concluido_em || ''));
  const item = (m) => {
    const d = diasAte(m.data);
    const classe = m.concluido ? 'feito' : d < 0 ? 'atrasado' : d <= 7 ? 'perto' : '';
    const pj = m.projeto_id ? dados.projetos.find((x) => x.id === m.projeto_id) : null;
    const marcar = h('input', { type: 'checkbox', checked: m.concluido, disabled: !edita, 'aria-label': `Marcar "${m.titulo}" como concluído`,
      onchange: (ev) => salvarEAtualizar(() => store.salvar('marcos', { id: m.id, concluido: ev.target.checked }), ev.target.checked ? 'Prazo concluído' : 'Prazo reaberto') });
    return h('li', { class: `prazo ${classe}` }, marcar,
      h('div', { class: 'prazo-txt' },
        h('button', { type: 'button', class: 'link', onclick: () => abrirMarco(m.id) }, m.titulo),
        h('small', { text: [dataBR(m.data), m.concluido ? 'concluído' : quandoRelativo(m.data), pj ? pj.titulo : '', m.responsavel_id ? nomePessoa(m.responsavel_id) : ''].filter(Boolean).join(' · ') })));
  };
  return cartao(`Prazos (${pendentes.length})`, { icone: 'ciclo', acoes: edita ? [h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirMarco(null, { eixo_id: e.id }) }, '+ Prazo')] : [] },
    pendentes.length ? h('ul', { class: 'lista-prazos' }, ...pendentes.map(item)) : h('p', { class: 'vazio', text: 'Nenhum prazo em aberto.' }),
    feitos.length ? h('details', { class: 'encerrados' }, h('summary', {}, `Concluídos (${feitos.length})`), h('ul', { class: 'lista-prazos' }, ...feitos.slice(0, 20).map(item))) : null);
}

function cartaoProdutosF2(e, edita) {
  const lista = dados.produtos.filter((x) => x.eixo_id === e.id);
  return cartao(`Produtos (${lista.length})`, { icone: 'link', acoes: edita ? [h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirProduto(null, { eixo_id: e.id }) }, '+ Produto')] : [] },
    lista.length ? h('ul', { class: 'lista-produtos f2' }, ...lista.map((x) => h('li', {},
      h('button', { type: 'button', class: 'produto', onclick: () => abrirProduto(x.id) },
        h('span', { class: 'produto-nome', text: x.nome }),
        h('span', { class: 'produto-meta' }, h('small', { text: rotuloDe(TIPOS_PRODUTO, x.tipo) }), seloTrl(x.trl), chipSituacao(SITUACOES_PRODUTO, x.situacao, 'peq')))))) 
      : h('p', { class: 'vazio', text: edita ? 'Nenhum produto cadastrado. Clique em + Produto.' : 'Nenhum produto cadastrado.' }));
}

function cartaoArquivos(e, edita) {
  const lista = dados.arquivos.filter((x) => x.eixo_id === e.id);
  return cartao(`Arquivos (${lista.length})`, { icone: 'subir', acoes: edita ? [h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirArquivo(null, { eixo_id: e.id }) }, '+ Arquivo')] : [] },
    lista.length ? h('ul', { class: 'lista-arquivos' }, ...lista.map((a) => h('li', {},
      h('button', { type: 'button', class: 'arquivo', onclick: () => abrirArquivo(a.id) },
        h('span', { class: 'arq-ico', html: icone(a.caminho ? 'subir' : 'link', 16) }),
        h('span', { class: 'arq-txt' }, h('span', { text: a.nome }),
          h('small', { text: [a.caminho ? tamanhoArq(a.tamanho) : 'link', dataBR((a.enviado_em || '').slice(0, 10)), a.enviado_por].filter(Boolean).join(' · ') }))))))
      : h('p', { class: 'vazio', text: edita ? 'Nenhum arquivo ainda. Envie documentos ou adicione links (SEI, Drive, site).' : 'Nenhum arquivo ainda.' }));
}

/* ---------- Fase 2: janelas de edição ---------- */

function opcoes(lista, valor) { return lista.map(([id, rot]) => h('option', { value: id, selected: id === valor }, rot)); }
function seletorPessoaQualquer(valor, vazio = '— ninguém') {
  return h('select', {}, h('option', { value: '' }, vazio),
    ...dados.pessoas.map((x) => h('option', { value: x.id, selected: x.id === valor }, `${x.nome}${eixoDe(x.eixo_id) ? ' · ' + eixoDe(x.eixo_id).nome : ''}`)));
}
function seletorProjeto(eixoId, valor) {
  return h('select', {}, h('option', { value: '' }, '— nenhum'),
    ...dados.projetos.filter((x) => x.eixo_id === eixoId).map((x) => h('option', { value: x.id, selected: x.id === valor }, x.titulo)));
}
function travarSe(cond, ...els) { if (cond) els.forEach((el) => el.querySelectorAll ? el.querySelectorAll('input, textarea, select').forEach((c) => { c.disabled = true; }) : (el.disabled = true)); }
function rodapeEdicao({ m, existente, edita, salvar, excluir, rotSalvar = 'Salvar' }) {
  return [
    existente && edita && excluir ? h('button', { type: 'button', class: 'btn btn-perigo', onclick: excluir }, 'Excluir') : null,
    h('span', { class: 'espaco' }),
    h('button', { type: 'button', class: 'btn', onclick: () => m().fechar() }, edita ? 'Cancelar' : 'Fechar'),
    edita ? h('button', { type: 'button', class: 'btn btn-primario', onclick: salvar }, rotSalvar) : null,
  ];
}

function abrirProjeto(id, preset = {}) {
  const ex = id ? dados.projetos.find((x) => x.id === id) : null;
  const pj = ex ? { ...ex } : { id: uid('pj'), eixo_id: preset.eixo_id, titulo: '', descricao: '', situacao: 'planejado', responsavel_id: null, participantes: [], linhas: [], inicio: null, fim: null };
  const e = eixoDe(pj.eixo_id);
  const edita = podeLinha(pj.eixo_id);
  const titulo = h('input', { type: 'text', value: pj.titulo, placeholder: 'Nome do projeto' });
  const descricao = h('textarea', { rows: 4, placeholder: 'Objetivo, público, entregas esperadas' });
  descricao.value = pj.descricao || '';
  const situacao = h('select', {}, ...opcoes(SITUACOES_PROJETO, pj.situacao));
  const resp = seletorPessoaQualquer(pj.responsavel_id);
  const inicio = h('input', { type: 'date', value: pj.inicio || '' });
  const fim = h('input', { type: 'date', value: pj.fim || '' });
  const filtro = h('input', { type: 'search', class: 'busca-equipe', placeholder: 'Filtrar pessoas', 'aria-label': 'Filtrar participantes' });
  const marcados = new Set(pj.participantes || []);
  const doTime = (x) => (x.eixo_id === pj.eixo_id ? 0 : 1);
  const caixas = h('div', { class: 'lista-checks' }, ...dados.pessoas.slice().sort((a, b) => doTime(a) - doTime(b) || a.nome.localeCompare(b.nome, 'pt-BR')).map((x) =>
    h('label', { class: 'check', 'data-busca': normalizar(`${x.nome} ${(eixoDe(x.eixo_id) || {}).nome || ''}`) },
      h('input', { type: 'checkbox', value: x.id, checked: marcados.has(x.id) }), h('span', { text: x.nome }),
      h('small', { class: 'sutil', text: (eixoDe(x.eixo_id) || {}).nome || '' }))));
  filtro.addEventListener('input', () => {
    const termos = normalizar(filtro.value).split(/\s+/).filter(Boolean);
    caixas.querySelectorAll('label').forEach((l) => { l.hidden = !termos.every((x) => l.dataset.busca.includes(x)); });
  });
  const linhas = h('div', { class: 'linhas-perfil' }, ...dados.eixos.filter((x) => x.id !== pj.eixo_id).map((x) =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', value: x.id, checked: (pj.linhas || []).includes(x.id) }), h('i', { class: 'ponto', style: `background:${x.cor}` }), h('span', { text: x.nome }))));

  // marcos do projeto
  const secMarcos = h('div', { class: 'secao' });
  const desenharMarcos = () => {
    const ms = dados.marcos.filter((m) => m.projeto_id === pj.id);
    secMarcos.replaceChildren(h('div', { class: 'secao-cab' }, h('h3', { text: `Marcos e prazos (${ms.length})` }),
      ex && edita ? h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirMarco(null, { eixo_id: pj.eixo_id, projeto_id: pj.id }) }, '+ Prazo') : null),
    !ex ? h('p', { class: 'sutil', text: 'Salve o projeto para incluir marcos e produtos.' })
      : ms.length ? h('ul', { class: 'lista-prazos' }, ...ms.map((m) => h('li', { class: `prazo ${m.concluido ? 'feito' : diasAte(m.data) < 0 ? 'atrasado' : ''}` },
        h('span', { class: 'marca', text: m.concluido ? '✓' : '•' }),
        h('div', { class: 'prazo-txt' }, h('button', { type: 'button', class: 'link', onclick: () => abrirMarco(m.id) }, m.titulo),
          h('small', { text: `${dataBR(m.data)} · ${m.concluido ? 'concluído' : quandoRelativo(m.data)}` })))))
        : h('p', { class: 'vazio', text: 'Nenhum marco ainda.' }));
  };
  desenharMarcos();
  const prods = ex ? dados.produtos.filter((x) => x.projeto_id === pj.id) : [];

  const corpo = h('div', { class: 'ficha' },
    !edita ? h('p', { class: 'aviso-leitura', text: 'Somente leitura: projetos são editados pela referência da linha ou pela coordenação.' }) : null,
    h('div', { class: 'secao destaque' },
      campo('Título', titulo), campo('Descrição', descricao),
      h('div', { class: 'grade-2' }, campo('Situação', situacao), campo('Responsável', resp), campo('Início', inicio), campo('Fim previsto', fim))),
    h('div', { class: 'secao' }, h('div', { class: 'secao-cab' }, h('h3', { text: 'Participantes' }), filtro), caixas),
    h('details', { class: 'secao mais', open: (pj.linhas || []).length > 0 }, h('summary', {}, 'Outras linhas de atuação envolvidas'), linhas),
    secMarcos,
    prods.length ? h('div', { class: 'secao' }, h('h3', { text: `Produtos do projeto (${prods.length})` }),
      h('div', { class: 'chips' }, ...prods.map((x) => h('button', { type: 'button', class: 'chip', style: `--cor:${(e || {}).cor || '#0E3F8C'}`, onclick: () => abrirProduto(x.id) }, x.nome)))) : null);
  travarSe(!edita, corpo);

  const salvar = async () => {
    if (!titulo.value.trim()) { aviso('Informe o título do projeto.', 'erro'); titulo.focus(); return; }
    if (inicio.value && fim.value && fim.value < inicio.value) { aviso('O fim previsto é anterior ao início.', 'erro'); return; }
    const linha = {
      id: pj.id, eixo_id: pj.eixo_id, titulo: titulo.value.trim(), descricao: descricao.value, situacao: situacao.value,
      responsavel_id: resp.value || null, inicio: inicio.value || null, fim: fim.value || null,
      participantes: [...caixas.querySelectorAll('input:checked')].map((c) => c.value),
      linhas: [...linhas.querySelectorAll('input:checked')].map((c) => c.value),
    };
    if (await salvarEAtualizar(() => store.salvar('projetos', linha), ex ? 'Projeto salvo' : 'Projeto criado')) {
      if (ex) m.fechar(); else abrirProjeto(linha.id);
    }
  };
  const excluir = async () => {
    if (!confirm(`Excluir o projeto "${pj.titulo}"? Os marcos dele também serão excluídos; produtos e arquivos ficam na linha.`)) return;
    if (await salvarEAtualizar(() => store.excluir('projetos', pj.id), 'Projeto excluído')) m.fechar();
  };
  const m = modal({ titulo: ex ? pj.titulo : 'Novo projeto', subtitulo: e ? `Projeto · ${e.nome}` : 'Projeto', cor: e && e.cor, nomeIcone: 'fluxo', corpo, largo: true,
    rodape: rodapeEdicao({ m: () => m, existente: ex, edita, salvar, excluir, rotSalvar: ex ? 'Salvar projeto' : 'Criar projeto' }) });
  if (!ex) titulo.focus();
}

function abrirMarco(id, preset = {}) {
  const ex = id ? dados.marcos.find((x) => x.id === id) : null;
  const mc = ex ? { ...ex } : { id: uid('mc'), eixo_id: preset.eixo_id, projeto_id: preset.projeto_id || null, titulo: '', data: '', responsavel_id: null, concluido: false };
  const e = eixoDe(mc.eixo_id);
  const edita = podeLinha(mc.eixo_id);
  const titulo = h('input', { type: 'text', value: mc.titulo, placeholder: 'Ex.: entrega do relatório parcial' });
  const data = h('input', { type: 'date', value: mc.data || '' });
  const projeto = seletorProjeto(mc.eixo_id, mc.projeto_id);
  const resp = seletorPessoaQualquer(mc.responsavel_id);
  const concluido = h('input', { type: 'checkbox', checked: mc.concluido });
  const corpo = h('div', { class: 'ficha' }, h('div', { class: 'secao destaque' },
    campo('O que vence', titulo),
    h('div', { class: 'grade-2' }, campo('Data', data), campo('Projeto', projeto), campo('Responsável', resp)),
    h('label', { class: 'check' }, concluido, h('span', { text: 'Concluído' }))));
  travarSe(!edita, corpo);
  const salvar = async () => {
    if (!titulo.value.trim() || !data.value) { aviso('Informe o que vence e a data.', 'erro'); return; }
    const linha = { id: mc.id, eixo_id: mc.eixo_id, projeto_id: projeto.value || null, titulo: titulo.value.trim(), data: data.value, responsavel_id: resp.value || null, concluido: concluido.checked };
    if (await salvarEAtualizar(() => store.salvar('marcos', linha), ex ? 'Prazo salvo' : 'Prazo criado')) m.fechar();
  };
  const excluir = async () => {
    if (!confirm(`Excluir o prazo "${mc.titulo}"?`)) return;
    if (await salvarEAtualizar(() => store.excluir('marcos', mc.id), 'Prazo excluído')) m.fechar();
  };
  const m = modal({ titulo: ex ? mc.titulo : 'Novo prazo', subtitulo: e ? `Prazo · ${e.nome}` : 'Prazo', cor: e && e.cor, nomeIcone: 'ciclo', corpo,
    rodape: rodapeEdicao({ m: () => m, existente: ex, edita, salvar, excluir }) });
  if (!ex) titulo.focus();
}

function abrirProduto(id, preset = {}) {
  const ex = id ? dados.produtos.find((x) => x.id === id) : null;
  const pr = ex ? { ...ex } : { id: uid('prod'), eixo_id: preset.eixo_id, projeto_id: null, nome: '', tipo: 'outro', descricao: '', trl: null, situacao: 'em_desenvolvimento', responsavel_id: null, link: '',
    ordem: dados.produtos.filter((x) => x.eixo_id === preset.eixo_id).length + 1 };
  const e = eixoDe(pr.eixo_id);
  const edita = podeLinha(pr.eixo_id);
  const nome = h('input', { type: 'text', value: pr.nome, placeholder: 'Nome do produto' });
  const tipo = h('select', {}, ...opcoes(TIPOS_PRODUTO, pr.tipo));
  const situacao = h('select', {}, ...opcoes(SITUACOES_PRODUTO, pr.situacao));
  const trl = h('select', {}, h('option', { value: '' }, '— não se aplica / não avaliado'),
    ...TRL.slice(1).map((d, i) => h('option', { value: String(i + 1), selected: pr.trl === i + 1 }, `TRL ${i + 1} · ${d}`)));
  const descricao = h('textarea', { rows: 4, placeholder: 'Para quem é, o que resolve, como usar' });
  descricao.value = pr.descricao || '';
  const projeto = seletorProjeto(pr.eixo_id, pr.projeto_id);
  const resp = seletorPessoaQualquer(pr.responsavel_id);
  const link = h('input', { type: 'url', value: pr.link || '', placeholder: 'https://…' });
  const corpo = h('div', { class: 'ficha' },
    h('div', { class: 'secao destaque' }, campo('Nome', nome), campo('Descrição', descricao),
      h('div', { class: 'grade-2' }, campo('Tipo', tipo), campo('Situação', situacao),
        campo('Maturidade (TRL)', trl, 'Escala de 1 (ideia) a 9 (em uso). Use quando fizer sentido para o produto.'), campo('Projeto', projeto),
        campo('Responsável', resp), campo('Link', link, 'Página, repositório ou documento do produto'))),
    ex && ehLinkSeguro(pr.link) ? h('p', {}, h('a', { href: pr.link, target: '_blank', rel: 'noopener' }, 'Abrir link do produto ↗')) : null);
  travarSe(!edita, corpo);
  const salvar = async () => {
    if (!nome.value.trim()) { aviso('Informe o nome do produto.', 'erro'); nome.focus(); return; }
    if (link.value.trim() && !ehLinkSeguro(link.value)) { aviso('O link deve começar com http:// ou https://', 'erro'); return; }
    const linha = { id: pr.id, eixo_id: pr.eixo_id, nome: nome.value.trim(), tipo: tipo.value, situacao: situacao.value, trl: trl.value ? Number(trl.value) : null,
      descricao: descricao.value, projeto_id: projeto.value || null, responsavel_id: resp.value || null, link: link.value.trim(), ordem: pr.ordem || 0 };
    if (await salvarEAtualizar(() => store.salvar('produtos', linha), ex ? 'Produto salvo' : 'Produto criado')) m.fechar();
  };
  const excluir = async () => {
    if (!confirm(`Excluir o produto "${pr.nome}"?`)) return;
    if (await salvarEAtualizar(() => store.excluir('produtos', pr.id), 'Produto excluído')) m.fechar();
  };
  const m = modal({ titulo: ex ? pr.nome : 'Novo produto', subtitulo: e ? `Produto · ${e.nome}` : 'Produto', cor: e && e.cor, nomeIcone: 'link', corpo, largo: true,
    rodape: rodapeEdicao({ m: () => m, existente: ex, edita, salvar, excluir }) });
  if (!ex) nome.focus();
}

function abrirArquivo(id, preset = {}) {
  const ex = id ? dados.arquivos.find((x) => x.id === id) : null;
  const ar = ex ? { ...ex } : { id: uid('arq'), eixo_id: preset.eixo_id, projeto_id: null, nome: '', descricao: '', caminho: null, link: '' };
  const e = eixoDe(ar.eixo_id);
  const edita = podeLinha(ar.eixo_id);
  const nome = h('input', { type: 'text', value: ar.nome, placeholder: 'Nome do documento' });
  const descricao = h('textarea', { rows: 3, placeholder: 'Do que se trata (opcional)' });
  descricao.value = ar.descricao || '';
  const projeto = seletorProjeto(ar.eixo_id, ar.projeto_id);
  const arquivo = h('input', { type: 'file' });
  const link = h('input', { type: 'url', value: ar.link || '', placeholder: 'https://sei.fiocruz.br/… ou link do Drive' });
  let modo = ex ? (ex.caminho ? 'arquivo' : 'link') : 'arquivo';
  const blocoArq = campo('Arquivo (até 50 MB)', arquivo, 'Não envie documentos com dados pessoais sensíveis.');
  const blocoLink = campo('Link', link);
  const abas = h('div', { class: 'abas' },
    h('button', { type: 'button', class: 'aba', onclick: () => { modo = 'arquivo'; mostrar(); } }, 'Enviar arquivo'),
    h('button', { type: 'button', class: 'aba', onclick: () => { modo = 'link'; mostrar(); } }, 'Adicionar link'));
  const mostrar = () => {
    blocoArq.hidden = modo !== 'arquivo' || !!ex; blocoLink.hidden = modo !== 'link';
    abas.querySelectorAll('.aba').forEach((b, i) => b.classList.toggle('ativa', (i === 0) === (modo === 'arquivo')));
  };
  arquivo.addEventListener('change', () => { if (arquivo.files[0] && !nome.value.trim()) nome.value = arquivo.files[0].name; });
  const abrir = async () => {
    try {
      const url = ar.caminho ? await store.linkArquivo(ar.caminho) : ar.link;
      if (url && (ar.caminho || ehLinkSeguro(url))) window.open(url, '_blank', 'noopener');
    } catch (err) { erro(err); }
  };
  const corpo = h('div', { class: 'ficha' },
    ex ? h('div', { class: 'secao destaque arq-abrir' },
      h('span', { class: 'arq-ico', html: icone(ar.caminho ? 'subir' : 'link', 18) }),
      h('div', {}, h('strong', { text: ar.nome }), h('small', { class: 'sutil', text: [ar.caminho ? tamanhoArq(ar.tamanho) : ar.link, `enviado por ${ar.enviado_por || '—'}`, dataBR((ar.enviado_em || '').slice(0, 10))].filter(Boolean).join(' · ') })),
      h('button', { type: 'button', class: 'btn btn-primario btn-peq', onclick: abrir }, ar.caminho ? 'Baixar / abrir' : 'Abrir link ↗')) : abas,
    h('div', { class: 'secao' }, blocoArq, blocoLink, campo('Nome', nome), campo('Descrição', descricao), campo('Projeto', projeto)));
  mostrar();
  if (ex && ar.caminho) blocoLink.hidden = true;
  travarSe(!edita, corpo.querySelector('.secao:last-child'));
  const salvar = async () => {
    if (!nome.value.trim()) { aviso('Informe o nome.', 'erro'); return; }
    const base = { id: ar.id, eixo_id: ar.eixo_id, nome: nome.value.trim(), descricao: descricao.value, projeto_id: projeto.value || null };
    if (!ex && modo === 'arquivo') {
      const f = arquivo.files[0];
      if (!f) { aviso('Escolha um arquivo.', 'erro'); return; }
      if (f.size > 50 * 1048576) { aviso('O arquivo passa de 50 MB.', 'erro'); return; }
      await salvarEAtualizar(async () => {
        const caminho = await store.enviarArquivo(ar.eixo_id, f);
        try { await store.criar('arquivos', { ...base, caminho, tamanho: f.size, tipo_mime: f.type || null, link: '' }); } catch (err) { await store.removerArquivoGuardado(caminho).catch(() => {}); throw err; }
      }, 'Arquivo enviado') && m.fechar();
      return;
    }
    const linkFinal = ex && ar.caminho ? '' : link.value.trim();
    if (!(ex && ar.caminho) && !ehLinkSeguro(linkFinal)) { aviso('Informe um link começando com http:// ou https://', 'erro'); return; }
    if (await salvarEAtualizar(() => (ex ? store.salvar('arquivos', { ...base, link: linkFinal }) : store.criar('arquivos', { ...base, link: linkFinal })), ex ? 'Arquivo salvo' : 'Link adicionado')) m.fechar();
  };
  const excluir = async () => {
    if (!confirm(`Excluir "${ar.nome}"?${ar.caminho ? ' O arquivo enviado também será apagado.' : ''}`)) return;
    if (await salvarEAtualizar(async () => {
      await store.excluir('arquivos', ar.id);
      if (ar.caminho) await store.removerArquivoGuardado(ar.caminho).catch(() => {});
    }, 'Arquivo excluído')) m.fechar();
  };
  const m = modal({ titulo: ex ? ar.nome : 'Novo arquivo', subtitulo: e ? `Arquivos · ${e.nome}` : 'Arquivos', cor: e && e.cor, nomeIcone: 'subir', corpo,
    rodape: rodapeEdicao({ m: () => m, existente: ex, edita, salvar, excluir }) });
}

/* ---------- tela principal ---------- */

async function abrirApp() {
  try { await recarregar(); } catch (e) {
    $app.replaceChildren(telaCartao('Não foi possível carregar os dados', e.message || ''));
    console.error(e);
    return;
  }
  window.addEventListener('hashchange', renderRota);
  renderRota();
  let t;
  store.observar(() => {
    clearTimeout(t);
    t = setTimeout(async () => { try { await recarregar(); renderTudo(); } catch (e) { console.error(e); } }, 400);
  });
}

function botaoIcone(nomeIcone, texto, onclick, classe = 'btn') {
  return h('button', { class: classe, type: 'button', onclick, 'aria-label': texto, title: texto }, h('span', { class: 'ico', html: icone(nomeIcone, 16) }), h('span', { class: 'txt' }, texto));
}

function blocoUsuario() {
  return h('div', { class: 'usuario' },
    h('span', { class: 'email', title: usuario.email },
      h('span', { text: usuario.email }), h('small', { class: 'perfil-selo', text: nomePerfil(acesso.perfil) })),
    minhaFicha() ? botaoIcone('usuario', 'Minha ficha', () => abrirPessoa(acesso.pessoa_id), 'btn btn-fantasma') : null,
    botaoIcone('sair', 'Sair', async () => { await store.sair(); usuario = null; telaLogin(); }, 'btn btn-fantasma'));
}

function rodapePadrao() {
  return h('footer', { class: 'rodape' },
    h('span', { text: 'Desenvolvido por: Fernanda Machiner, Maria Eduarda Silva, Jeferson Martins de Castro.' }),
    h('button', { type: 'button', class: 'link', onclick: abrirPrivacidade }, 'Privacidade e uso dos dados'));
}

function montarEstrutura() {
  document.title = 'PICAPS · Organograma';
  refs.resultados = h('div', { class: 'resultados-busca', hidden: true, role: 'listbox', 'aria-label': 'Resultados da busca' });
  const busca = h('input', {
    type: 'search', class: 'busca',
    placeholder: 'Buscar nome, formação, competência…',
    'aria-label': 'Buscar por nome, formação, habilidades, linha de atuação, descritivo ou produto',
    title: 'Procura em nomes, formação, habilidades e atuação CTIS das pessoas e no nome, descritivo e produtos das linhas de atuação. Várias palavras: mostra quem tem todas.',
    oninput: (ev) => { ui.busca = ev.target.value; aplicarBusca(); renderResultados(); },
    onfocus: () => renderResultados(),
    onblur: () => { setTimeout(() => { if (refs.resultados) refs.resultados.hidden = true; }, 150); },
    onkeydown: (ev) => {
      if (ev.key === 'Escape') { ev.target.value = ''; ui.busca = ''; aplicarBusca(); renderResultados(); }
      if (ev.key === 'ArrowDown') { const b = refs.resultados && refs.resultados.querySelector('.res-item'); if (b) { ev.preventDefault(); b.focus(); } }
    },
  });
  refs.busca = busca;
  const acoes = h('div', { class: 'acoes' },
    h('div', { class: 'busca-caixa' }, h('span', { class: 'ico', html: icone('busca', 16) }), busca, refs.resultados),
    podeIncluirPessoa() ? botaoIcone('mais', 'Pessoa', () => abrirPessoa(null)) : null,
    podeConexoes() ? botaoIcone('link', 'Conexões', abrirConexoes) : null,
    ehGestor() ? botaoIcone('fluxo', 'Fluxo', abrirFluxo) : null,
    comPerfis() && ehGestor() ? botaoIcone('historico', 'Histórico', () => abrirHistorico()) : null,
    comPerfis() && acesso.admin ? botaoIcone('usuarios', 'Acessos', abrirUsuarios) : null,
    comPerfis() ? blocoUsuario() : null);
  if (acoes.querySelectorAll(':scope > .btn').length > 3) acoes.classList.add('compacta');

  const topo = h('header', { class: 'topo' },
    h('div', { class: 'hero' },
      h('div', { class: 'hero-deco', 'aria-hidden': 'true', html: decoracaoHero() }),
      h('div', { class: 'hero-logo' },
        h('img', { src: 'assets/logo-picaps.png', alt: 'PICAPS — Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde', class: 'logo' })),
      h('div', { class: 'hero-textos' },
        h('h1', { text: 'Organograma' }),
        h('p', { text: 'Linhas de atuação, equipes e fluxo de trabalho' }))),
    acoes);

  const banner = store.demo ? h('div', { class: 'banner-demo' },
    h('span', {}, h('b', {}, 'Modo demonstração. '), 'As edições ficam salvas só neste navegador. Configure o Supabase (veja o README) para ativar o login e os dados compartilhados.'),
    h('button', { class: 'btn btn-fantasma btn-peq', onclick: async () => {
      if (!confirm('Restaurar os dados iniciais? As edições feitas neste navegador serão perdidas.')) return;
      await store.restaurar(); await recarregar(); renderTudo(); aviso('Dados iniciais restaurados');
    } }, 'Restaurar dados iniciais')) : null;

  refs.mapa = h('div', { class: 'mapa' });
  refs.legenda = montarLegenda();
  refs.filtros = h('div', { class: 'filtros', role: 'group', 'aria-label': 'Destacar uma linha de atuação' });
  refs.ficha = h('div', { class: 'ficha-rapida', role: 'tooltip', hidden: true });
  refs.etapaInfo = h('div', { class: 'etapa-info', role: 'status', 'aria-live': 'polite' });
  refs.btnTela = botaoIcone('expandir', 'Tela cheia', alternarTelaCheia, 'btn btn-barra btn-tela');
  refs.legenda.hidden = true;
  refs.legenda.id = 'legenda-mapa';
  refs.btnLegenda = botaoIcone('camadas', 'Legenda', () => abrirLegenda(refs.legenda.hidden), 'btn btn-barra btn-legenda');
  refs.btnLegenda.setAttribute('aria-expanded', 'false');
  refs.btnLegenda.setAttribute('aria-controls', 'legenda-mapa');
  const zoom = h('div', { class: 'zoom' },
    h('button', { class: 'btn-zoom', type: 'button', 'aria-label': 'Aproximar', html: icone('mais', 18), onclick: () => zoomCentro(1.25) }),
    h('button', { class: 'btn-zoom', type: 'button', 'aria-label': 'Afastar', html: icone('menos', 18), onclick: () => zoomCentro(0.8) }),
    h('button', { class: 'btn-zoom', type: 'button', 'aria-label': 'Enquadrar tudo', html: icone('centro', 18), onclick: () => { ui.vista = { x: 0, y: 0, k: 1 }; aplicarVista(); } }));

  refs.area = h('main', { class: 'area-mapa' },
    h('div', { class: 'cabecalho-mapa' },
      h('div', { class: 'barra-mapa' },
        seletorModo(),
        refs.filtros,
        h('div', { class: 'barra-acoes' }, refs.btnLegenda, refs.btnTela, refs.legenda))),
    refs.mapa, zoom, refs.ficha, refs.etapaInfo);
  const rodape = rodapePadrao();
  refs.indefinidos = h('section', { class: 'indefinidos', 'aria-label': 'Nomes com linha de atuação indefinida', hidden: true });
  $app.replaceChildren(topo, banner || '', refs.area, refs.indefinidos, rodape);

  if (!ui.ouvintesGlobais) {
    ui.ouvintesGlobais = true;
    // fecha a legenda ao clicar fora dela ou com Esc
    document.addEventListener('pointerdown', (ev) => {
      if (refs.legenda && !refs.legenda.hidden && !ev.target.closest('.barra-acoes')) abrirLegenda(false);
    });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && refs.legenda && !refs.legenda.hidden) abrirLegenda(false); });
    document.addEventListener('fullscreenchange', sincronizarTelaCheia);
    document.addEventListener('webkitfullscreenchange', sincronizarTelaCheia);
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && emTelaCheia() && !$modais.childElementCount) definirTelaCheia(false);
      const digitando = /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || '') || (ev.target && ev.target.isContentEditable);
      if ((ev.key === 'f' || ev.key === 'F') && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !digitando && !$modais.childElementCount && refs.area) {
        ev.preventDefault();
        alternarTelaCheia();
      }
    });
    document.addEventListener('fullscreenerror', () => { /* bloqueado: o modo janela inteira continua */ });
    let t;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (ui.pagina !== 'linha' && ui.modo !== 'mandala') renderVisao(); else aplicarVista(); }, 160); });
  }
}

/* ---------- tela cheia ---------- */

function emTelaCheia() { return !!(refs.area && refs.area.classList.contains('tela-cheia')); }
function fullscreenNativo() { return document.fullscreenElement || document.webkitFullscreenElement || null; }

function definirTelaCheia(ligar) {
  if (!refs.area) return;
  refs.area.classList.toggle('tela-cheia', ligar);
  document.body.classList.toggle('com-tela-cheia', ligar);
  const texto = ligar ? 'Sair da tela cheia' : 'Tela cheia';
  refs.btnTela.querySelector('.txt').textContent = texto;
  refs.btnTela.setAttribute('aria-label', texto);
  refs.btnTela.setAttribute('title', ligar ? 'Sair da tela cheia (Esc)' : 'Tela cheia (tecla F)');
  refs.btnTela.querySelector('.ico').innerHTML = icone(ligar ? 'recolher' : 'expandir', 16);
  esconderFicha();
  if (!ligar && fullscreenNativo()) {
    const sair = document.exitFullscreen || document.webkitExitFullscreen;
    if (sair) { try { sair.call(document); } catch (e) { /* ignora */ } }
  }
  requestAnimationFrame(() => requestAnimationFrame(aplicarVista));
}

async function alternarTelaCheia() {
  if (emTelaCheia()) { definirTelaCheia(false); return; }
  // 1) o mapa ocupa a janela inteira (funciona em qualquer navegador)
  definirTelaCheia(true);
  // 2) e, quando o navegador permite, a tela inteira do monitor
  const raiz = document.documentElement;
  const pedir = raiz.requestFullscreen || raiz.webkitRequestFullscreen;
  const permitido = document.fullscreenEnabled !== false || document.webkitFullscreenEnabled;
  let ok = false;
  if (pedir && permitido) {
    try { await pedir.call(raiz); ok = !!fullscreenNativo(); } catch (e) { ok = false; }
  }
  if (!ok && !ui.avisouTelaCheia) {
    ui.avisouTelaCheia = true;
    aviso('O navegador não liberou a tela cheia do monitor; o mapa ocupou a janela inteira. Para tela cheia total, use F11 (no Mac, Ctrl+Cmd+F).');
  }
}

function sincronizarTelaCheia() {
  if (!fullscreenNativo() && emTelaCheia()) definirTelaCheia(false);
  else requestAnimationFrame(aplicarVista);
}

function abrirLegenda(abrir) {
  if (!refs.legenda) return;
  refs.legenda.hidden = !abrir;
  refs.btnLegenda.setAttribute('aria-expanded', abrir ? 'true' : 'false');
  refs.btnLegenda.classList.toggle('ativo', abrir);
}

// Linhas finas em arco, à direita da faixa do topo (só decoração).
function decoracaoHero() {
  const circ = [[1120, 120, 330], [1120, 120, 250], [1120, 120, 170], [1300, 210, 260], [1300, 210, 190], [980, -60, 210]]
    .map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('');
  return `<svg viewBox="0 0 1400 280" preserveAspectRatio="xMaxYMid slice" width="100%" height="100%">
    <g fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="1.4">${circ}</g>
    <path d="M0 200 C 260 236 520 182 760 208 S 1200 256 1400 212 L1400 280 L0 280 Z" fill="#F4F6F9" fill-opacity=".22"/>
  </svg>`;
}

function montarLegenda() {
  const toggle = (chaveCamada, texto, amostra) => {
    const cb = h('input', { type: 'checkbox', checked: ui.camadas[chaveCamada] });
    cb.addEventListener('change', () => { ui.camadas[chaveCamada] = cb.checked; aplicarCamadas(); });
    return h('label', { class: 'leg-item' }, cb, amostra, h('span', { text: texto }));
  };
  const amostra = (svg) => h('span', { class: 'amostra', html: `<svg width="34" height="20" aria-hidden="true">${svg}</svg>` });
  return h('aside', { class: 'legenda', 'aria-label': 'Legenda do mapa' },
    h('div', { class: 'leg-titulo', text: 'Legenda' }),
    h('div', { class: 'leg-grupo', text: 'Elementos' }),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="9" fill="#3B5BA9"/>'), h('span', { text: 'Linha de atuação' })),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="8" fill="#E3E8F4" stroke="#3B5BA9" stroke-width="2.5"/>'), h('span', { text: 'Referência' })),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="5.5" fill="#fff" stroke="#3B5BA9" stroke-width="2"/>'), h('span', { text: 'Equipe' })),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="8.5" fill="none" stroke="#E3A600" stroke-width="2.5"/><circle cx="17" cy="10" r="5" fill="#fff" stroke="#3B5BA9" stroke-width="2"/>'), h('span', { text: 'Atua em outra linha' })),
    h('div', { class: 'leg-sep' }),
    h('div', { class: 'leg-grupo', text: 'Mostrar no mapa' }),
    toggle('hier', 'Subníveis', amostra('<path d="M2 10 H32" stroke="#3B5BA9" stroke-width="1.6" opacity=".7"/>')),
    toggle('eixos', 'Linhas que trabalham juntas', amostra('<path d="M3 10 H31" stroke="#8792A6" stroke-width="7" stroke-linecap="round" opacity=".5"/>')),
    toggle('pessoas', 'Pessoa ligada a outra linha', amostra('<path d="M2 10 H32" stroke="#E3A600" stroke-width="2.6" stroke-dasharray="6 5"/>')));
}

function renderFiltros() {
  if (!refs.filtros) return;
  refs.filtros.replaceChildren(...eixosNaOrdemDoFluxo().map((e) => {
    const ativo = ui.filtroEixo === e.id;
    return h('button', {
      type: 'button', class: `chip-filtro${ativo ? ' ativo' : ''}`, style: `--cor:${e.cor}`, 'aria-pressed': ativo ? 'true' : 'false',
      title: ativo ? 'Mostrar todas as linhas' : `Destacar ${e.nome}`,
      onclick: () => { ui.filtroEixo = ativo ? null : e.id; renderFiltros(); aplicarBusca(); },
    }, h('i', {}), e.sigla || e.nome);
  }));
}

function renderTudo() {
  if (ui.pagina === 'linha') { renderPaginaLinha(); return; }
  if (!refs.mapa) return;
  renderFiltros();
  renderVisao();
  renderFluxo();
  renderIndefinidos();
}

/* ---------- modo de visualização: mandala, mosaico ou quadro do fluxo ---------- */

function seletorModo() {
  const sel = h('select', { class: 'sel-modo', 'aria-label': 'Modo de visualização' },
    ...MODOS.map(([id, nome]) => h('option', { value: id, selected: id === ui.modo }, nome)));
  sel.addEventListener('change', () => {
    ui.modo = sel.value;
    try { localStorage.setItem('picaps-modo', ui.modo); } catch (e) { /* sem armazenamento */ }
    renderVisao();
  });
  refs.selModo = sel;
  return h('label', { class: 'caixa-modo' }, h('span', { class: 'ico', html: icone('camadas', 16) }), h('span', { class: 'rot', text: 'Visualização' }), sel);
}

function renderVisao() {
  if (!refs.mapa || !refs.area) return;
  MODOS.forEach(([id]) => refs.area.classList.toggle(`modo-${id}`, ui.modo === id));
  if (refs.selModo) refs.selModo.value = ui.modo;
  esconderFicha && esconderFicha();
  if (ui.modo === 'mosaico') renderMosaico();
  else if (ui.modo === 'quadro') renderQuadro();
  else { renderMapa(); return; }
  refs.vp = null;
  aplicarCamadas();
  aplicarBusca();
}

// Equipe de uma linha em ordem de árvore: referência, depois cada subequipe com sua gente.
function equipeEmArvore(e) {
  const membros = dados.pessoas.filter((p) => p.eixo_id === e.id);
  const ids = new Set(membros.map((p) => p.id));
  const filhos = (id) => membros.filter((p) => p.superior_id === id && p.id !== id);
  const ord = (l) => l.slice().sort((a, b) => (ehLider(a) ? -1 : 0) - (ehLider(b) ? -1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const out = [];
  const vis = new Set();
  const descer = (p, nivel) => {
    if (vis.has(p.id)) return;
    vis.add(p.id);
    const f = filhos(p.id);
    out.push({ p, nivel, sub: f.length });
    ord(f).forEach((x) => descer(x, nivel + 1));
  };
  ord(membros.filter((p) => !p.superior_id || !ids.has(p.superior_id) || p.superior_id === p.id)).forEach((p) => descer(p, 0));
  membros.forEach((p) => descer(p, 0));
  return out;
}

function etapasDaLinha(e) {
  return dados.fluxo_etapas.map((f, i) => (f.eixo_ids.includes(e.id) ? i + 1 : 0)).filter(Boolean);
}

// Ligações entre linhas: entre linhas (cinza) e por meio de pessoas (dourado)
function ligacoesEntreLinhas() {
  const linhaDe = (tipo, id) => (tipo === 'eixo' ? eixoDe(id) : eixoDe((pessoaDe(id) || {}).eixo_id));
  const out = [];
  dados.conexoes.forEach((c) => {
    const a = linhaDe(c.origem_tipo, c.origem_id);
    const b = linhaDe(c.destino_tipo, c.destino_id);
    if (!a || !b || a.id === b.id) return;
    out.push({ a: a.id, b: b.id, ponte: c.origem_tipo === 'pessoa' || c.destino_tipo === 'pessoa', c });
  });
  return out;
}

function pontosDaEquipe(e, ponte, comNomes = false) {
  return h('div', { class: `pontos${comNomes ? ' com-nomes' : ''}` }, ...equipeEmArvore(e).map(({ p, nivel, sub }) => {
    const k = chave('pessoa', p.id);
    const sup = pessoaDe(p.superior_id);
    const d = h('button', {
      type: 'button', class: `ponto-p${ehLider(p) ? ' lider' : sub ? ' sub' : ''}${ponte.has(k) ? ' ponte' : ''}`,
      'data-k': k, title: `${p.nome} · ${rotuloPapel(p)}${sup ? ' · responde a ' + sup.nome : ''}${sub ? ' · coordena ' + sub : ''}`,
      'aria-label': `${p.nome}: abrir ficha`,
      onclick: (ev) => { ev.stopPropagation(); abrirPessoa(p.id); },
    }, comNomes ? h('span', { class: 'nome-p', text: p.nome }) : null);
    d.style.setProperty('--nivel', nivel);
    return d;
  }));
}

function cartaoLinha(e, ponte, { classe = '', estilo = '', comNomes = false } = {}) {
  const equipe = equipeEmArvore(e);
  const n = equipe.length;
  const total = dados.pessoas.length;
  const ref = equipe.find((x) => ehLider(x.p));
  const subs = equipe.filter((x) => x.sub && !ehLider(x.p));
  const ets = etapasDaLinha(e);
  const k = chave('eixo', e.id);
  const el = h('div', {
    class: `vis-cartao ${classe}`, style: `--cor:${e.cor};${estilo}`, 'data-k': k, role: 'link', tabindex: '0',
    'aria-label': `${e.nome}: abrir a página da linha`,
    onclick: () => irParaLinha(e.id),
    onkeydown: (ev) => { if (ev.key === 'Enter') irParaLinha(e.id); },
  },
  h('div', { class: 'vc-cab' },
    h('strong', { class: 'vc-nome', text: e.nome }),
    h('span', { class: 'vc-num', text: `${n} ${n === 1 ? 'membro' : 'membros'} · ${fmtPct.format(total ? (n / total) * 100 : 0)}%` })),
  h('div', { class: 'vc-meta' },
    ref ? h('span', {}, 'Ref.: ', h('b', { text: ref.p.nome })) : h('span', { class: 'sutil', text: 'Sem referência' }),
    h('span', { class: 'vc-etapas', text: ets.length ? `Etapa${ets.length > 1 ? 's' : ''} ${ets.join(', ')}` : 'Independente' })),
  subs.length ? h('div', { class: 'vc-subs', text: `Subequipes: ${subs.map((x) => `${x.p.nome} (${x.sub})`).join(', ')}` }) : null,
  pontosDaEquipe(e, ponte, comNomes));
  return el;
}

function ligarRealceCartoes(container, ligs) {
  container.querySelectorAll('.vis-cartao').forEach((c) => {
    const id = c.getAttribute('data-k').slice(2);
    const viz = new Set([id]);
    ligs.forEach((l) => { if (l.a === id) viz.add(l.b); if (l.b === id) viz.add(l.a); });
    c.addEventListener('mouseenter', () => {
      container.classList.add('com-foco');
      container.querySelectorAll('.vis-cartao').forEach((o) => o.classList.toggle('foco', viz.has(o.getAttribute('data-k').slice(2))));
      container.querySelectorAll('[data-lig]').forEach((p) => p.classList.toggle('foco', p.getAttribute('data-lig').split(' ').includes(id)));
    });
    c.addEventListener('mouseleave', () => {
      container.classList.remove('com-foco');
      container.querySelectorAll('.foco').forEach((o) => o.classList.remove('foco'));
    });
  });
}

function faixaCoordenacao() {
  const coord = coordenacaoGeral()[0];
  const nLinhas = dados.eixos.length;
  return h('div', { class: 'vis-coord' },
    coord ? h('button', { type: 'button', class: 'vc-coord-btn', 'data-k': chave('pessoa', coord.id), onclick: () => abrirPessoa(coord.id) },
      h('span', { class: 'av-coord', text: iniciais(coord.nome) }), h('span', {}, h('small', { text: 'Coordenação geral' }), h('strong', { text: coord.nome }))) : null,
    h('span', { class: 'vc-total' }, h('strong', { text: String(dados.pessoas.length) }), ' pessoas'),
    h('span', { class: 'vc-total' }, h('strong', { text: String(nLinhas) }), ' linhas de atuação'),
    h('span', { class: 'vc-legenda' },
      h('i', { class: 'ponto-p lider' }), 'referência', h('i', { class: 'ponto-p sub' }), 'coordena subequipe',
      h('i', { class: 'ponto-p' }), 'equipe', h('i', { class: 'ponto-p ponte' }), 'atua em outra linha'));
}

/* ---- mosaico proporcional (treemap) ---- */

function squarify(itens, x, y, w, h) {
  // itens: [{v, ...}] ordenados do maior para o menor; devolve retângulos com áreas proporcionais
  const out = [];
  const total = itens.reduce((t, i) => t + i.v, 0) || 1;
  const escala = (w * h) / total;
  let resto = itens.map((i) => ({ ...i, a: i.v * escala }));
  let rx = x, ry = y, rw = w, rh = h;
  const pior = (linha, lado) => {
    const soma = linha.reduce((t, i) => t + i.a, 0);
    const max = Math.max(...linha.map((i) => i.a)); const min = Math.min(...linha.map((i) => i.a));
    return Math.max((lado * lado * max) / (soma * soma), (soma * soma) / (lado * lado * min));
  };
  while (resto.length) {
    const lado = Math.min(rw, rh);
    const linha = [resto[0]];
    let i = 1;
    while (i < resto.length && pior([...linha, resto[i]], lado) <= pior(linha, lado)) { linha.push(resto[i]); i++; }
    resto = resto.slice(i);
    const soma = linha.reduce((t, it) => t + it.a, 0);
    if (rw >= rh) {
      const lw = soma / rh; let yy = ry;
      linha.forEach((it) => { const hh = it.a / lw; out.push({ ...it, x: rx, y: yy, w: lw, h: hh }); yy += hh; });
      rx += lw; rw -= lw;
    } else {
      const lh = soma / rw; let xx = rx;
      linha.forEach((it) => { const ww = it.a / lh; out.push({ ...it, x: xx, y: ry, w: ww, h: lh }); xx += ww; });
      ry += lh; rh -= lh;
    }
  }
  return out;
}

function renderMosaico() {
  const ponte = pessoasPonte();
  const largura = Math.max(300, refs.mapa.clientWidth - 40);
  const altura = Math.round(Math.max(460, Math.min(760, largura * 0.56)));
  const linhas = eixosNaOrdemDoFluxo()
    .map((e) => ({ e, v: Math.max(1, dados.pessoas.filter((p) => p.eixo_id === e.id).length) }))
    .sort((a, b) => b.v - a.v);
  const area = h('div', { class: 'mos-area', style: `height:${altura}px` });
  squarify(linhas, 0, 0, largura, altura).forEach((r) => {
    const compacto = r.w < 170 || r.h < 120;
    // com espaço sobrando, cada pessoa aparece com o nome; senão, como ponto
    const comNomes = !compacto && (r.w * r.h) / r.v > 9000;
    const c = cartaoLinha(r.e, ponte, { classe: 'mos-bloco', estilo: `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`, comNomes });
    if (compacto) c.classList.add('compacto');
    area.append(c);
  });
  const box = h('div', { class: 'vis vis-mosaico' }, faixaCoordenacao(), area,
    h('p', { class: 'vis-nota', text: 'A área de cada bloco é proporcional ao tamanho da equipe. Passe o mouse num bloco para ver com quais linhas ele se conecta; clique para abrir a página da linha.' }));
  refs.svg = box;
  refs.mapa.replaceChildren(box);
  ligarRealceCartoes(box, ligacoesEntreLinhas());
}

/* ---- quadro do fluxo ---- */

function renderQuadro() {
  const ponte = pessoasPonte();
  const etapas = dados.fluxo_etapas;
  const principais = eixosPrincipais();
  const independentes = eixosSatelites();
  const colunas = etapas.map((f, i) => h('div', { class: 'q-col', 'data-etapa': i + 1 },
    h('div', { class: 'q-cab', title: f.descricao || f.titulo }, h('span', { class: 'q-num', text: String(i + 1) }), h('span', { class: 'q-tit', text: f.titulo }))));
  principais.forEach((e) => {
    const ets = etapasDaLinha(e);
    if (!ets.length) return;
    colunas[ets[0] - 1].append(cartaoLinha(e, ponte, { classe: 'q-cartao' }));
    ets.slice(1).forEach((n) => colunas[n - 1].append(h('button', {
      type: 'button', class: 'q-continua', style: `--cor:${e.cor}`, 'data-k': chave('eixo', e.id), onclick: () => irParaLinha(e.id),
    }, h('i', {}), `${e.nome}`, h('small', { text: ` continua da etapa ${ets[0]}` }))));
  });
  const grade = h('div', { class: 'q-grade', style: `--n:${Math.max(1, etapas.length)}` }, ...colunas);
  const apoio = independentes.length ? h('div', { class: 'q-apoio' },
    h('div', { class: 'q-apoio-cab', text: 'Apoio transversal · linhas fora do fluxo metodológico' }),
    h('div', { class: 'q-apoio-cartoes' }, ...independentes.map((e) => cartaoLinha(e, ponte, { classe: 'q-cartao' })))) : null;
  const svgLig = s('svg', { class: 'q-ligacoes', 'aria-hidden': 'true' });
  const box = h('div', { class: 'vis vis-quadro' }, faixaCoordenacao(), h('div', { class: 'q-palco' }, svgLig, grade, apoio),
    h('p', { class: 'vis-nota', text: 'Colunas = etapas do fluxo metodológico. Cada linha aparece na etapa em que começa; as etiquetas tracejadas indicam as outras etapas de que participa. Passe o mouse num cartão para isolar as conexões; clique para abrir a página da linha.' }));
  refs.svg = box;
  refs.mapa.replaceChildren(box);
  const ligs = ligacoesEntreLinhas();
  requestAnimationFrame(() => desenharLigacoesQuadro(box, svgLig, ligs));
  ligarRealceCartoes(box, ligs);
}

function desenharLigacoesQuadro(box, svgLig, ligs) {
  const palco = box.querySelector('.q-palco');
  if (!palco || !palco.isConnected) return;
  const pr = palco.getBoundingClientRect();
  svgLig.setAttribute('width', pr.width);
  svgLig.setAttribute('height', pr.height);
  svgLig.setAttribute('viewBox', `0 0 ${pr.width} ${pr.height}`);
  svgLig.replaceChildren();
  const ret = {};
  palco.querySelectorAll('.vis-cartao').forEach((c) => {
    const r = c.getBoundingClientRect();
    ret[c.getAttribute('data-k').slice(2)] = { x: r.left - pr.left, y: r.top - pr.top, w: r.width, h: r.height };
  });
  const vistos = new Map();
  ligs.forEach((l) => {
    const A = ret[l.a];
    const B = ret[l.b];
    if (!A || !B) return;
    const chaveLig = `${[l.a, l.b].sort().join('|')}|${l.ponte ? 'p' : 'e'}`;
    const n = (vistos.get(chaveLig) || 0) + 1;
    vistos.set(chaveLig, n);
    const ax = A.x + A.w / 2; const ay = A.y + Math.min(A.h / 2, 40);
    const bx = B.x + B.w / 2; const by = B.y + Math.min(B.h / 2, 40);
    const curva = Math.max(36, Math.abs(bx - ax) * 0.22) + (n - 1) * 10;
    const mx = (ax + bx) / 2; const my = Math.min(ay, by) - curva;
    const p = s('path', {
      d: `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`,
      class: l.ponte ? 'q-lig q-lig-pes' : 'q-lig q-lig-eixo', 'data-lig': `${l.a} ${l.b}`,
    });
    if (l.c && l.c.descricao) p.append(s('title', { text: l.c.descricao }));
    svgLig.append(p);
  });
}

// Lista, abaixo do mapa, das pessoas que ainda não têm eixo definido.
function renderIndefinidos() {
  const caixa = refs.indefinidos;
  if (!caixa) return;
  const lista = pessoasIndefinidas();
  caixa.hidden = !lista.length;
  if (!lista.length) { caixa.replaceChildren(); return; }
  caixa.replaceChildren(
    h('div', { class: 'ind-cab' },
      h('h2', { text: `Nomes com linha de atuação indefinida (${lista.length})` }),
      h('p', { text: 'Ainda não aparecem no organograma. Clique num nome para abrir a ficha e escolher a linha de atuação.' })),
    h('ul', { class: 'ind-lista' }, ...lista.map((p) => {
      const sup = pessoaDe(p.superior_id);
      return h('li', {}, h('button', { type: 'button', class: 'ind-item', onclick: () => abrirPessoa(p.id) },
        h('span', { class: 'ind-av', text: iniciais(p.nome) }),
        h('span', { class: 'ind-txt' }, h('strong', { text: p.nome }), h('small', { text: sup ? `Responde a ${sup.nome}` : 'Sem superior definido' }))));
    })));
}

/* ---------- fluxo metodológico: anel em volta da mandala ---------- */

// Eixos na ordem das etapas do fluxo; os que não estão em nenhuma etapa vêm depois.
function eixosNaOrdemDoFluxo() {
  const vistos = new Set();
  const lista = [];
  dados.fluxo_etapas.forEach((et) => et.eixo_ids.forEach((id) => {
    const e = eixoDe(id);
    if (e && !vistos.has(id)) { vistos.add(id); lista.push(e); }
  }));
  dados.eixos.forEach((e) => { if (!vistos.has(e.id)) lista.push(e); });
  return lista;
}

// Eixos que não estão em nenhuma etapa do fluxo viram mandalas-satélite à direita.
function eixosPrincipais() {
  const noFluxo = new Set();
  dados.fluxo_etapas.forEach((et) => et.eixo_ids.forEach((id) => noFluxo.add(id)));
  const todos = eixosNaOrdemDoFluxo();
  if (!noFluxo.size) return todos;
  return todos.filter((e) => noFluxo.has(e.id));
}

function eixosSatelites() {
  const principais = new Set(eixosPrincipais().map((e) => e.id));
  return dados.eixos.filter((e) => !principais.has(e.id))
    .sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// Percentual de uma equipe em relação ao total de pessoas (o mesmo número do centro da mandala).
const fmtPct = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function percentualDoTotal(n) {
  const total = dados.pessoas.length;
  return `${fmtPct.format(total ? (n / total) * 100 : 0)}% do total`;
}

function pessoasIndefinidas() {
  return dados.pessoas.filter((p) => !eixoDe(p.eixo_id))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

// Cada eixo pertence, no anel, à primeira etapa que o cita; etapas viram arcos contínuos.
function segmentosDoAnel() {
  const dono = new Map();
  dados.fluxo_etapas.forEach((et, i) => et.eixo_ids.forEach((id) => { if (!dono.has(id) && eixoDe(id)) dono.set(id, i); }));
  const segs = [];
  (geo.ordem || []).forEach((id, pos) => {
    const i = dono.has(id) ? dono.get(id) : null;
    const ult = segs[segs.length - 1];
    if (ult && ult.etapa === i && ult.fim === pos - 1) ult.fim = pos;
    else segs.push({ etapa: i, ini: pos, fim: pos });
  });
  return segs.filter((sg) => sg.etapa !== null);
}

function arcoAberto(r, a0, a1, reverso) {
  const p0 = polar(r, a0);
  const p1 = polar(r, a1);
  const grande = a1 - a0 > 180 ? 1 : 0;
  const f = (v) => v.toFixed(1);
  return reverso
    ? `M${f(p1.x)} ${f(p1.y)}A${r} ${r} 0 ${grande} 0 ${f(p0.x)} ${f(p0.y)}`
    : `M${f(p0.x)} ${f(p0.y)}A${r} ${r} 0 ${grande} 1 ${f(p1.x)} ${f(p1.y)}`;
}

function desenharAnel(defs) {
  const g = s('g', { class: 'cam-anel' });
  const etapas = dados.fluxo_etapas;
  const segs = segmentosDoAnel();
  if (!segs.length) return g;
  const rIn = geo.rSetor + 14;
  const rOut = geo.rSetor + 54;
  const rMid = (rIn + rOut) / 2;
  const graus = (dist) => (dist / rMid) * (180 / Math.PI);
  const folga = 0.9;
  segs.forEach((sg, n) => {
    const et = etapas[sg.etapa];
    const num = sg.etapa + 1;
    const a0 = -90 + geo.setor * sg.ini - geo.setor / 2 + folga;
    const a1 = -90 + geo.setor * sg.fim + geo.setor / 2 - folga;
    const ativo = ui.etapaAtiva === et.id;
    const grupo = s('g', {
      class: `anel-etapa${ativo ? ' ativa' : ''}${ui.etapaAtiva && !ativo ? ' inativa' : ''}`,
      'data-etapa': et.id, tabindex: '0', role: 'button',
      'aria-label': `Etapa ${num}: ${et.titulo || ''}. ${et.descricao || ''}`, 'aria-pressed': ativo ? 'true' : 'false',
    });
    grupo.append(s('path', { d: arcoSetor(a0, a1, rIn, rOut), class: 'anel-faixa' }));
    // número da etapa no começo do arco
    const pb = polar(rMid, a0 + graus(24));
    grupo.append(s('circle', { cx: pb.x.toFixed(1), cy: pb.y.toFixed(1), r: 15, class: 'anel-num' }));
    grupo.append(s('text', { x: pb.x.toFixed(1), y: pb.y.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'txt-anel-num', text: String(num) }));
    // título acompanhando o arco (de cabeça para cima também na metade de baixo)
    const t0 = a0 + graus(48);
    const t1 = a1 - graus(10);
    if (t1 - t0 > 3) {
      const meio = (a0 + a1) / 2;
      const reverso = Math.sin((meio * Math.PI) / 180) > 0.05;
      const id = `anel-txt-${n}`;
      defs.append(s('path', { id, d: arcoAberto(rMid, t0, t1, reverso) }));
      const caberia = Math.floor((rMid * ((t1 - t0) * Math.PI / 180)) / 9.6);
      let titulo = et.titulo || `Etapa ${num}`;
      if (titulo.length > caberia) titulo = caberia > 4 ? `${titulo.slice(0, caberia - 1)}…` : '';
      const txt = s('text', { class: 'txt-anel', 'dominant-baseline': 'central' });
      const tp = s('textPath', { href: `#${id}`, startOffset: '50%', 'text-anchor': 'middle', text: titulo });
      tp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', `#${id}`);
      txt.append(tp);
      grupo.append(txt);
    }
    grupo.append(s('title', { text: `Etapa ${num} · ${et.titulo || ''}${et.descricao ? ' — ' + et.descricao : ''}` }));
    grupo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternarEtapa(et.id); } });
    g.append(grupo);
    // seta no sentido do fluxo, no espaço até a próxima etapa
    const ps = polar(rMid, a1 + folga);
    g.append(s('path', { d: 'M-6 -8L4 0L-6 8', class: 'anel-seta', transform: `translate(${ps.x.toFixed(1)} ${ps.y.toFixed(1)}) rotate(${(a1 + folga + 90).toFixed(1)})` }));
  });
  return g;
}

function alternarEtapa(id) {
  ui.etapaAtiva = ui.etapaAtiva === id ? null : id;
  if (refs.svg) {
    refs.svg.querySelectorAll('.anel-etapa').forEach((el) => {
      const ativo = el.getAttribute('data-etapa') === ui.etapaAtiva;
      el.classList.toggle('ativa', ativo);
      el.classList.toggle('inativa', !!ui.etapaAtiva && !ativo);
      el.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    });
  }
  renderFluxo();
  aplicarBusca();
}

// Faixa de texto sob a mandala: descrição da etapa escolhida no anel
function renderFluxo() {
  if (!refs.etapaInfo) return;
  const etapas = dados.fluxo_etapas;
  const i = etapas.findIndex((et) => et.id === ui.etapaAtiva);
  if (i < 0) {
    refs.etapaInfo.classList.remove('ativa');
    refs.etapaInfo.replaceChildren(
      h('span', { class: 'ei-ico', html: icone('ciclo', 16) }),
      h('span', { class: 'ei-texto', text: etapas.length
        ? 'Fluxo metodológico em volta da mandala: clique numa etapa do anel para ver a descrição e destacar as linhas de atuação dela.'
        : 'Nenhuma etapa no fluxo ainda.' }));
    return;
  }
  const et = etapas[i];
  refs.etapaInfo.classList.add('ativa');
  refs.etapaInfo.replaceChildren(
    h('span', { class: 'ei-num', text: String(i + 1) }),
    h('span', { class: 'ei-texto' },
      h('strong', { text: et.titulo || `Etapa ${i + 1}` }),
      et.descricao ? h('span', { text: ` — ${et.descricao}` }) : null,
      h('span', { class: 'ei-eixos' }, et.eixo_ids.map((id) => {
        const e = eixoDe(id);
        return e ? h('span', { class: 'chip-eixo', style: `--cor:${e.cor}` }, h('i', {}), e.sigla || e.nome) : null;
      }))),
    h('button', { type: 'button', class: 'ei-fechar', 'aria-label': 'Mostrar todas as linhas', html: icone('fechar', 16), onclick: () => alternarEtapa(et.id) }));
}

/* ---------- mapa ---------- */

function polar(r, graus) {
  const a = (graus * Math.PI) / 180;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

function calcularLayout() {
  const pos = new Map();
  const eixos = eixosPrincipais();
  const n = Math.max(eixos.length, 1);
  const setor = 360 / n;
  const R = 215;
  const RAIOS = [R, R + 120, R + 215, R + 300, R + 372, R + 432];
  const ESPACO_MIN = 52; // distância mínima (px) entre centros de bolinhas vizinhas
  const DIST_FILEIRA = 58; // distância entre fileiras de uma equipe grande
  let rMax = R + 215;

  // Distribui as pessoas de um eixo a partir de um centro (a mandala principal ou um satélite).
  const distribuir = (e, cfg) => {
    const { a, util, RAIOS, destino } = cfg;
    const pc = (r, ang) => { const q = polar(r, ang); return { x: q.x + cfg.cx, y: q.y + cfg.cy }; };
    const membros = dados.pessoas.filter((p) => p.eixo_id === e.id);
    const ids = new Set(membros.map((p) => p.id));
    const ordenar = (l) => l.sort((x, y) => (ehLider(x) ? -1 : 0) - (ehLider(y) ? -1 : 0) || x.nome.localeCompare(y.nome, 'pt-BR'));
    const filhosDe = (id) => ordenar(membros.filter((p) => p.superior_id === id && p.id !== id));
    // quem responde a alguém de outra linha: esse chefe aparece também aqui (nó tracejado),
    // com a equipe ligada a ele; o lugar principal dele continua na linha de origem
    const externos = new Map();
    membros.forEach((p) => {
      const sup = p.superior_id && p.superior_id !== p.id && !ids.has(p.superior_id) ? pessoaDe(p.superior_id) : null;
      if (sup) externos.set(sup.id, sup);
    });
    membros.push(...externos.values());
    const kp = (p) => (externos.has(p.id) ? `p:${p.id}#${e.id}` : chave('pessoa', p.id));
    const raizes = ordenar(membros.filter((p) => externos.has(p.id) || !p.superior_id || !ids.has(p.superior_id) && !externos.has(p.superior_id) || p.superior_id === p.id));
    const visitados = new Set();
    const limInf = a - util / 2;
    const limSup = a + util / 2;
    // Equipes grandes não cabem num arco só: em vez de apertar as bolinhas até se
    // encostarem, o grupo é dividido em fileiras concêntricas intercaladas.
    const colocar = (lista, centro, nivel, pai, lado = 0, raioBase = null, passoMax = null) => {
      const novos = lista.filter((p) => !visitados.has(p.id));
      if (!novos.length) return;
      const nv = Math.min(nivel, RAIOS.length - 1);
      const rb = raioBase || RAIOS[nv];
      const passo = passoMax || (nivel === 1 ? cfg.passo1 : cfg.passo2);
      const temF = (p) => filhosDe(p.id).length > 0;
      const comFilhos = novos.filter(temF);
      const semFilhos = novos.filter((p) => !temF(p));
      novos.forEach((p) => visitados.add(p.id));
      const n = novos.length;
      const grauMin = (r) => (ESPACO_MIN / (r * Math.PI / 180));
      // quantas fileiras são necessárias para manter o espaço mínimo
      let fileiras = 1;
      while (fileiras < 4) {
        const c = Math.ceil(n / fileiras);
        const st = c > 1 ? Math.min(passo, util / (c - (fileiras > 1 ? 0.5 : 1))) : 0;
        if (c <= 1 || st >= grauMin(rb)) break;
        fileiras++;
      }
      // distribuição: quem tem subequipe vai para a fileira mais externa (as linhas
      // até os filhos não cruzam as outras fileiras); o resto se divide por igual
      const linhas = Array.from({ length: fileiras }, () => []);
      const base = Math.floor(n / fileiras);
      const sobra = n % fileiras;
      const cap = linhas.map((_, j) => base + (j < sobra ? 1 : 0));
      const ultima = fileiras - 1;
      if (fileiras === 1) {
        const arr = [...semFilhos];
        arr.splice(Math.floor(semFilhos.length / 2), 0, ...comFilhos);
        linhas[0] = arr;
      } else {
        const capExt = Math.max(cap[ultima], comFilhos.length);
        const folhas = [...semFilhos];
        const ext = folhas.splice(0, Math.max(0, capExt - comFilhos.length));
        ext.splice(Math.floor(ext.length / 2), 0, ...comFilhos);
        linhas[ultima] = ext;
        for (let j = 0; j < ultima; j++) linhas[j] = folhas.splice(0, j === ultima - 1 ? folhas.length : cap[j]);
      }
      const maior = Math.max(...linhas.map((l) => l.length));
      const st = maior > 1 ? Math.min(passo, util / (maior - (fileiras > 1 ? 0.5 : 1))) : 0;
      const meia = ((maior - 1) * st + (fileiras > 1 ? st / 2 : 0)) / 2;
      let c0 = centro + lado * st * (maior - 1) / 2;
      if (nivel > 1) c0 = Math.min(Math.max(c0, limInf + meia), limSup - meia);
      const proxGap = RAIOS[Math.min(nv + 1, RAIOS.length - 1)] - RAIOS[nv] || 70;
      linhas.forEach((linha, j) => {
        const r = rb + j * DIST_FILEIRA;
        const desloc = fileiras > 1 ? (j % 2 ? st / 4 : -st / 4) : 0;
        linha.forEach((p, i) => {
          const ang = c0 + desloc + st * (i - (linha.length - 1) / 2);
          const temFilhos = temF(p);
          cfg.onRaio(r);
          destino.set(kp(p), {
            fantasma: externos.has(p.id) ? chave('pessoa', p.id) : null,
            ...pc(r, ang), a: ang, tipo: 'pessoa', item: p, pai, nivel,
            r: ehLider(p) ? 24 : temFilhos ? 17 : 12, cor: e.cor, temFilhos,
          });
        });
      });
      // subequipes: quando mais de uma pessoa do grupo tem equipe própria, os
      // subgrupos dividem a mesma faixa lado a lado, na ordem dos chefes, sem se sobrepor
      const pais = [];
      linhas.forEach((linha, j) => linha.forEach((p) => {
        const filhos = filhosDe(p.id).filter((f) => !visitados.has(f.id));
        if (filhos.length) pais.push({ p, filhos, v: destino.get(kp(p)), r: rb + j * DIST_FILEIRA });
      }));
      if (!pais.length) return;
      const raioFilhos = Math.max(RAIOS[Math.min(nv + 1, RAIOS.length - 1)], ...pais.map((x) => x.r + proxGap));
      if (pais.length === 1) {
        const { p, filhos, v } = pais[0];
        colocar(filhos, v.a, nivel + 1, kp(p), Math.sign(Math.round((v.a - a) * 10)), raioFilhos);
        return;
      }
      pais.sort((x, y) => x.v.a - y.v.a);
      const vagas = pais.reduce((t, x) => t + x.filhos.length, 0) + (pais.length - 1);
      const st2 = Math.min(9, util / Math.max(vagas - 1, 1));
      const meia2 = (vagas - 1) * st2 / 2;
      const media = pais.reduce((t, x) => t + x.v.a, 0) / pais.length;
      const c2 = Math.min(Math.max(media, limInf + meia2), limSup - meia2);
      let pos2 = c2 - meia2;
      pais.forEach((x) => {
        const centroGrupo = pos2 + st2 * (x.filhos.length - 1) / 2;
        colocar(x.filhos, centroGrupo, nivel + 1, kp(x.p), 0, raioFilhos, st2);
        pos2 += st2 * (x.filhos.length + 1);
      });
    };
    colocar(raizes, a, 1, chave('eixo', e.id));
  };

  eixos.forEach((e, k) => {
    const a = -90 + setor * k;
    pos.set(chave('eixo', e.id), { ...polar(R, a), a, tipo: 'eixo', r: 46, item: e, num: k + 1 });
    distribuir(e, { a, util: setor * 0.86, RAIOS, passo1: 11, passo2: 9, cx: 0, cy: 0, destino: pos, onRaio: (r) => { rMax = Math.max(rMax, r); } });
  });

  // mandalas-satélite: eixos fora do fluxo, à direita da principal e ligadas a ela
  const rSetor = rMax + 60;
  const rRotulo = rSetor + 84;
  const sats = eixosSatelites();
  const satelites = [];
  const RS = [0, 100, 178, 246, 306, 360];
  sats.forEach((e, i) => {
    const local = new Map();
    let ext = 120;
    local.set(chave('eixo', e.id), { x: 0, y: 0, a: 0, tipo: 'eixo', r: 40, item: e, num: null, satelite: e.id });
    distribuir(e, { a: 0, util: 330, RAIOS: RS, passo1: 34, passo2: 21, cx: 0, cy: 0, destino: local, onRaio: (r) => { ext = Math.max(ext, r + 60); } });
    satelites.push({ e, local, ext });
  });
  const extMax = Math.max(0, ...satelites.map((x) => x.ext));
  // satélites lado a lado, quase encostadas (atuam próximas), centradas à direita da principal
  const dSat = rRotulo + 300 + extMax;
  const VAO = 40;
  const passos = satelites.map((sat, i) => (i ? 2 * Math.asin(Math.min(1, (satelites[i - 1].ext + sat.ext + VAO) / (2 * dSat))) * 180 / Math.PI : 0));
  const total = passos.reduce((t, x) => t + x, 0);
  let acum = -total / 2;
  satelites.forEach((sat, i) => { acum += passos[i]; sat.angulo = acum; });
  satelites.forEach((sat) => {
    const d = dSat;
    const c = polar(d, sat.angulo);
    sat.cx = c.x; sat.cy = c.y;
    sat.local.forEach((v, k) => pos.set(k, { ...v, x: v.x + c.x, y: v.y + c.y, satelite: sat.e.id }));
  });

  geo = { setor, R, rMax, rSetor, ordem: eixos.map((e) => e.id), satelites: satelites.map(({ e, cx, cy, ext }) => ({ e, cx, cy, ext })) };
  return pos;
}

function arcoSetor(a0, a1, r0, r1) {
  const p0 = polar(r0, a0); const p1 = polar(r1, a0); const p2 = polar(r1, a1); const p3 = polar(r0, a1);
  const grande = a1 - a0 > 180 ? 1 : 0;
  const f = (v) => v.toFixed(1);
  return `M${f(p0.x)} ${f(p0.y)}L${f(p1.x)} ${f(p1.y)}A${r1} ${r1} 0 ${grande} 1 ${f(p2.x)} ${f(p2.y)}L${f(p3.x)} ${f(p3.y)}A${r0} ${r0} 0 ${grande} 0 ${f(p0.x)} ${f(p0.y)}Z`;
}

function curva(p1, p2, r1, r2, f) {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const cx = mx * f;
  const cy = my * f;
  const recuo = (p, r) => {
    const dx = cx - p.x;
    const dy = cy - p.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / d) * r, y: p.y + (dy / d) * r };
  };
  const a = recuo(p1, r1 + 2);
  const b = recuo(p2, r2 + 2);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

function segmento(p1, p2, r1, r2) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const d = Math.hypot(dx, dy) || 1;
  return {
    x1: (p1.x + (dx / d) * r1).toFixed(1), y1: (p1.y + (dy / d) * r1).toFixed(1),
    x2: (p2.x - (dx / d) * r2).toFixed(1), y2: (p2.y - (dy / d) * r2).toFixed(1),
  };
}

function pessoasPonte() {
  const set = new Set();
  dados.conexoes.forEach((c) => {
    if (c.origem_tipo === 'pessoa') set.add(chave('pessoa', c.origem_id));
    if (c.destino_tipo === 'pessoa') set.add(chave('pessoa', c.destino_id));
  });
  return set;
}

function renderMapa() {
  layout = calcularLayout();
  const ponte = pessoasPonte();
  const rS = geo.rSetor;
  const rRotulo = rS + 54 + 30;
  const lim = rRotulo + 240;
  const sats = geo.satelites || [];
  const xMax = Math.max(lim, ...sats.map((x) => x.cx + x.ext + 40));
  const yLim = Math.max(rRotulo + 80, ...sats.map((x) => Math.abs(x.cy) + x.ext + 90));
  const svg = s('svg', { viewBox: `${-lim} ${-yLim} ${lim + xMax} ${yLim * 2}`, class: 'svg-mapa', role: 'group', 'aria-label': 'Organograma: linhas de atuação, pessoas e conexões' });
  // no celular, a altura do mapa acompanha a proporção do desenho (evita faixas vazias)
  refs.mapa.style.setProperty('--proporcao', ((yLim * 2) / (lim + xMax)).toFixed(3));
  const vp = s('g', { class: 'vp' });
  const gSetores = s('g', { class: 'cam-setores' });
  const gHier = s('g', { class: 'cam-hier' });
  const gEixo = s('g', { class: 'cam-eixo' });
  const gCentro = s('g', { class: 'cam-centro' });
  const gPes = s('g', { class: 'cam-pes' });
  const gNos = s('g', { class: 'cam-nos' });

  // setores coloridos e nomes dos eixos na borda
  // mandalas-satélite: disco e nome
  sats.forEach((sat) => {
    const k = chave('eixo', sat.e.id);
    gSetores.append(s('circle', { cx: sat.cx.toFixed(1), cy: sat.cy.toFixed(1), r: sat.ext, class: 'setor setor-satelite', fill: sat.e.cor, stroke: sat.e.cor, 'data-k': k }));
    const membros = dados.pessoas.filter((pp) => pp.eixo_id === sat.e.id).length;
    // satélite de cima: nome acima do disco; de baixo: nome abaixo (não invade a vizinha)
    const yTopo = sat.cy > 0 ? sat.cy + sat.ext + 40 : sat.cy - sat.ext - 66;
    gSetores.append(s('text', { class: 'txt-setor', x: sat.cx.toFixed(1), y: yTopo.toFixed(1), 'text-anchor': 'middle', fill: sat.e.cor, 'data-k': k, text: sat.e.sigla || sat.e.nome }));
    gSetores.append(s('text', { class: 'txt-setor-info', x: sat.cx.toFixed(1), y: (yTopo + 23).toFixed(1), 'text-anchor': 'middle', 'data-k': k, text: `${membros} ${membros === 1 ? 'membro' : 'membros'}` }));
    gSetores.append(s('text', { class: 'txt-setor-info pct', x: sat.cx.toFixed(1), y: (yTopo + 44).toFixed(1), 'text-anchor': 'middle', 'data-k': k, text: percentualDoTotal(membros) }));
  });

  layout.forEach((v, k) => {
    if (v.tipo !== 'eixo' || v.satelite) return;
    const meio = geo.setor * 0.48;
    gSetores.append(s('path', { d: arcoSetor(v.a - meio, v.a + meio, 112, rS), class: 'setor', fill: v.item.cor, stroke: v.item.cor, 'data-k': k }));
    const cos = Math.cos((v.a * Math.PI) / 180);
    const sen = Math.sin((v.a * Math.PI) / 180);
    const p = polar(rRotulo, v.a);
    const ancora = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle';
    // nome do eixo e, logo abaixo, o número de membros
    const yNome = p.y + (sen > 0.3 ? 20 : sen < -0.3 ? -40 : -14);
    const x = p.x.toFixed(1);
    const membros = dados.pessoas.filter((pp) => pp.eixo_id === v.item.id).length;
    gSetores.append(s('text', { class: 'txt-setor', x, y: yNome.toFixed(1), 'text-anchor': ancora, fill: v.item.cor, 'data-k': k, text: v.item.sigla || v.item.nome }));
    gSetores.append(s('text', { class: 'txt-setor-info', x, y: (yNome + 23).toFixed(1), 'text-anchor': ancora, 'data-k': k, text: `${membros} ${membros === 1 ? 'membro' : 'membros'}` }));
    gSetores.append(s('text', { class: 'txt-setor-info pct', x, y: (yNome + 44).toFixed(1), 'text-anchor': ancora, 'data-k': k, text: percentualDoTotal(membros) }));
  });

  // subníveis (hierarquia)
  layout.forEach((v, k) => {
    if (v.tipo !== 'pessoa' || !v.pai || !layout.has(v.pai)) return;
    const pai = layout.get(v.pai);
    gHier.append(s('line', { ...segmento(pai, v, pai.r, v.r), class: 'l-hier', stroke: v.cor, 'data-k': `${pai.fantasma || v.pai} ${k}` }));
  });

  // conexões
  dados.conexoes.forEach((c) => {
    const ka = chave(c.origem_tipo, c.origem_id);
    const kb = chave(c.destino_tipo, c.destino_id);
    const a = layout.get(ka);
    const b = layout.get(kb);
    if (!a || !b || ka === kb) return;
    const entreEixos = c.origem_tipo === 'eixo' && c.destino_tipo === 'eixo';
    const fora = a.satelite || b.satelite;
    const path = s('path', {
      d: curva(a, b, a.r, b.r, fora ? (a.satelite && b.satelite ? 1 : 0.85) : entreEixos ? 0 : 0.55),
      class: entreEixos ? 'l-eixo' : 'l-pes',
      stroke: entreEixos ? (a.item.cor || '#8792A6') : null,
      'data-k': `${ka} ${kb}`,
    });
    path.append(s('title', { text: `${rotulo(ka)} ↔ ${rotulo(kb)}${c.descricao ? ' — ' + c.descricao : ''}` }));
    (entreEixos ? gEixo : gPes).append(path);
  });

  // centro da rede
  const coord = coordenacaoGeral()[0];
  if (coord) {
    // disco central acima das linhas de conexão, para o total ficar legível
    gNos.append(s('circle', { r: 100, class: 'hub' }));
    // coordenação geral no topo do centro (clicar abre a ficha) e, em destaque, o total geral
    const kc = chave('pessoa', coord.id);
    const g = s('g', { class: 'no no-pessoa ref no-centro', 'data-k': kc, tabindex: '0', role: 'button', 'aria-label': `${coord.nome}, coordenação geral: abrir ficha`, transform: 'translate(0 -58)' });
    g.append(s('circle', { r: 22, class: 'corpo', fill: '#EEF2FA', stroke: '#1E3A8A', 'stroke-width': 2.5 }));
    g.append(s('text', { class: 'txt-ini-centro', 'text-anchor': 'middle', y: 6, text: iniciais(coord.nome) }));
    ligarNo(g, kc);
    // na camada de cima, para as linhas de conexão não cobrirem nem bloquearem o clique
    gNos.append(g,
      s('text', { class: 'txt-hub-nome', 'text-anchor': 'middle', y: -18, text: coord.nome }),
      s('line', { x1: -40, x2: 40, y1: -6, y2: -6, class: 'hub-divisor' }),
      s('text', { class: 'txt-hub-num', 'text-anchor': 'middle', y: 40, text: String(dados.pessoas.length) }),
      s('text', { class: 'txt-hub', 'text-anchor': 'middle', y: 62, text: 'pessoas' }));
  } else {
    gCentro.append(s('circle', { r: 100, class: 'hub' }));
    gCentro.append(s('text', { class: 'txt-hub-num', 'text-anchor': 'middle', y: -4, text: String(dados.pessoas.length) }));
    gCentro.append(s('text', { class: 'txt-hub', 'text-anchor': 'middle', y: 20, text: 'pessoas' }));
    gCentro.append(s('text', { class: 'txt-hub sutil', 'text-anchor': 'middle', y: 40, text: `${dados.eixos.length} linhas` }));
  }

  layout.forEach((v, k) => { if (v.tipo === 'eixo') gNos.append(noEixo(v, k)); });
  layout.forEach((v, k) => { if (v.tipo === 'pessoa') gNos.append(noPessoa(v, v.fantasma || k, ponte.has(v.fantasma || k))); });

  const defs = s('defs');
  const gAnel = desenharAnel(defs);
  vp.append(defs, gSetores, gAnel, gHier, gEixo, gCentro, gPes, gNos);
  svg.append(vp);
  refs.svg = svg;
  refs.vp = vp;
  refs.mapa.replaceChildren(svg);
  configurarInteracao(svg);
  aplicarVista();
  aplicarCamadas();
  aplicarBusca();
}

function noEixo(v, k) {
  const e = v.item;
  const g = s('g', {
    class: 'no no-eixo', transform: `translate(${v.x.toFixed(1)} ${v.y.toFixed(1)})`,
    'data-k': k, tabindex: '0', role: 'button', 'aria-label': `Linha de atuação ${e.nome}: abrir detalhes`,
  });
  g.append(s('circle', { r: v.r + 7, class: 'halo', fill: tint(e.cor, 0.22) }));
  g.append(s('circle', { r: v.r, fill: e.cor, class: 'corpo' }));
  const ic = s('g', { transform: v.num ? 'translate(-13 -31) scale(1.08)' : 'translate(-13 -13) scale(1.08)', fill: 'none', stroke: '#fff', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  ic.innerHTML = ICONES[e.icone] || ICONES.padrao;
  g.append(ic);
  if (v.num) g.append(s('text', { class: 'txt-num', 'text-anchor': 'middle', y: 22, text: String(v.num).padStart(2, '0') }));
  ligarNo(g, k);
  return g;
}

function noPessoa(v, k, ehPonte) {
  const p = v.item;
  const ref = ehLider(p);
  const g = s('g', {
    class: `no no-pessoa${ref ? ' ref' : ''}${ehPonte ? ' ponte' : ''}${v.fantasma ? ' fantasma' : ''}`, transform: `translate(${v.x.toFixed(1)} ${v.y.toFixed(1)})`,
    'data-k': k, tabindex: '0', role: 'button', 'aria-label': `${p.nome}${ehPonte ? ', atua em outra linha' : ''}: abrir ficha`,
  });
  if (ehPonte) g.append(s('circle', { r: v.r + 4.5, class: 'anel-ponte' }));
  g.append(s('circle', {
    r: v.r, class: 'corpo',
    fill: ref || v.temFilhos ? tint(v.cor, ref ? 0.18 : 0.1) : '#fff',
    stroke: v.cor, 'stroke-width': ref ? 2.5 : 2,
  }));
  if (ref) g.append(s('text', { class: 'txt-ini', 'text-anchor': 'middle', y: 6, fill: v.cor, text: iniciais(p.nome) }));
  const fora = Math.sin((v.a * Math.PI) / 180) > 0.2;
  const folga = v.r + (ehPonte ? 5 : 0);
  g.append(s('text', {
    class: `txt-nome${ref ? ' forte' : ' membro'}`, 'text-anchor': 'middle',
    y: fora ? folga + 19 : -(folga + 8), text: p.nome,
  }));
  ligarNo(g, k);
  return g;
}

/* ---------- ficha rápida (ao passar o mouse) ---------- */

function resumir(t, n) {
  const x = (t || '').trim().replace(/\s+/g, ' ');
  return x.length > n ? x.slice(0, n - 1) + '…' : x;
}

function mostrarFicha(k, g) {
  const ficha = refs.ficha;
  const item = itemDaChave(k);
  if (!ficha || !item) return;
  const linha = (rot, val) => h('div', { class: 'fr-linha' }, h('span', { class: 'fr-rot', text: rot }),
    val ? h('span', { text: val }) : h('span', { class: 'fr-vazio', text: 'não informado' }));
  let partes;
  if (k.startsWith('e:')) {
    const n = dados.pessoas.filter((p) => p.eixo_id === item.id).length;
    const projetos = nomesDosProdutos(item);
    partes = [
      h('div', { class: 'fr-cab' },
        h('span', { class: 'fr-av', style: `background:${item.cor};color:#fff`, html: icone(item.icone, 16, '#fff') }),
        h('div', {}, h('strong', { text: item.nome }), h('small', { text: `Linha de atuação · ${n} ${n === 1 ? 'pessoa' : 'pessoas'}` }))),
      linha('Descritivo', resumir(item.descritivo, 150)),
      linha('Produtos', projetos.join(', ')),
    ];
  } else {
    const e = eixoDe(item.eixo_id);
    const cor = e ? e.cor : '#888';
    const outros = [];
    dados.conexoes.forEach((c) => {
      const a = chave(c.origem_tipo, c.origem_id);
      const b = chave(c.destino_tipo, c.destino_id);
      if (a === k) outros.push(rotulo(b));
      else if (b === k) outros.push(rotulo(a));
    });
    partes = [
      h('div', { class: 'fr-cab' },
        h('span', { class: 'fr-av', style: `background:${tint(cor, 0.18)};color:${cor}`, text: iniciais(item.nome) }),
        h('div', {}, h('strong', { text: item.nome }), h('small', { text: `${rotuloPapel(item)}${e ? ' · ' + e.nome : ''}` }))),
      linha('Formação', resumir(item.formacao, 110)),
      outros.length ? h('div', { class: 'fr-ponte', text: `Também em: ${outros.join(', ')}` }) : null,
    ];
  }
  partes.push(h('div', { class: 'fr-dica', text: 'Clique para abrir e editar' }));
  ficha.replaceChildren(...partes.filter(Boolean));
  ficha.hidden = false;
  const r = g.getBoundingClientRect();
  const area = refs.area.getBoundingClientRect();
  const larg = ficha.offsetWidth;
  const alt = ficha.offsetHeight;
  let x = r.right - area.left + 12;
  if (x + larg > area.width - 8) x = r.left - area.left - larg - 12;
  let y = r.top - area.top - 6;
  y = Math.max(8, Math.min(y, area.height - alt - 8));
  ficha.style.left = `${Math.max(8, x)}px`;
  ficha.style.top = `${y}px`;
}

function esconderFicha() { if (refs.ficha) refs.ficha.hidden = true; }

function ligarNo(g, k) {
  g.addEventListener('pointerenter', (ev) => {
    if (ui.arrastando) return;
    destacar(relacionados(k));
    if (ev.pointerType === 'mouse') mostrarFicha(k, g);
  });
  g.addEventListener('pointerleave', () => { esconderFicha(); if (!ui.arrastando) aplicarBusca(); });
  g.addEventListener('focus', () => destacar(relacionados(k)));
  g.addEventListener('blur', () => aplicarBusca());
  g.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirChave(k); }
  });
}

function abrirChave(k) {
  if (k.startsWith('e:')) irParaLinha(k.slice(2));
  else abrirPessoa(k.slice(2));
}

function relacionados(k) {
  const set = new Set([k]);
  const v = layout.get(k);
  if (v && v.pai) set.add(v.pai);
  layout.forEach((w, kk) => { if (w.pai === k) set.add(kk); });
  if (k.startsWith('e:')) {
    layout.forEach((w, kk) => { if (w.tipo === 'pessoa' && w.item.eixo_id === k.slice(2)) set.add(kk); });
  }
  dados.conexoes.forEach((c) => {
    const a = chave(c.origem_tipo, c.origem_id);
    const b = chave(c.destino_tipo, c.destino_id);
    if (a === k) set.add(b);
    if (b === k) set.add(a);
  });
  return set;
}

function destacar(set) {
  if (!refs.svg) return;
  refs.svg.classList.toggle('com-destaque', !!set);
  refs.svg.querySelectorAll('[data-k]').forEach((el) => {
    if (!set) { el.classList.remove('apagado', 'aceso'); return; }
    const ks = el.getAttribute('data-k').split(' ');
    const aceso = ks.every((x) => set.has(x));
    el.classList.toggle('apagado', !aceso);
    el.classList.toggle('aceso', aceso);
  });
  if (set) refs.svg.querySelectorAll('.vis-cartao').forEach((c) => {
    if (c.querySelector('.aceso')) { c.classList.remove('apagado'); c.classList.add('contem-aceso'); } else c.classList.remove('contem-aceso');
  });
}

/* ---------- busca em nomes, perfis e eixos ---------- */

function termosDaBusca(texto) {
  const ts = normalizar(texto).split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  const longos = ts.filter((t) => t.length >= 2);
  return [...new Set(longos.length ? longos : ts)];
}

function camposPessoa(p) {
  return [
    { rot: 'Nome', txt: p.nome || '' },
    { rot: 'Formação', txt: p.formacao || '' },
    { rot: 'Habilidades', txt: p.experiencia || '' },
    { rot: 'Atuação CTIS', txt: p.atuacao_ctis || '' },
    { rot: 'Competências', txt: (p.competencias || []).join(' · ') },
  ];
}

function camposEixo(e) {
  return [
    { rot: 'Nome', txt: e.sigla && normalizar(e.sigla) !== normalizar(e.nome) ? `${e.nome || ''} (${e.sigla})` : (e.nome || '') },
    { rot: 'Descritivo', txt: e.descritivo || '' },
    { rot: 'Produtos', txt: nomesDosProdutos(e).join(' · ') },
    ...(temFase2() ? [{ rot: 'Projetos', txt: dados.projetos.filter((x) => x.eixo_id === e.id).map((x) => x.titulo).join(' · ') }] : []),
  ];
}

// Toda palavra precisa aparecer em algum campo do registro. Para pessoas, o nome do
// eixo também conta (ex.: "epidemiologia território"), desde que ao menos uma
// palavra apareça no próprio perfil.
function buscarTermos(texto) {
  const termos = termosDaBusca(texto);
  if (!termos.length) return [];
  const res = [];
  const avaliar = (tipo, item, campos, extra) => {
    const norm = campos.map((c) => normalizar(c.txt));
    const proprio = termos.filter((t) => norm.some((n) => n.includes(t)));
    if (!proprio.length) return;
    const extraNorm = normalizar(extra || '');
    if (!termos.every((t) => proprio.includes(t) || extraNorm.includes(t))) return;
    const onde = campos
      .map((c, i) => ({ ...c, n: termos.filter((t) => norm[i].includes(t)).length }))
      .filter((c) => c.n > 0);
    const noNome = onde.some((c) => c.rot === 'Nome');
    const pontos = onde.reduce((a, c) => a + c.n * (c.rot === 'Nome' ? 3 : 1), 0);
    res.push({ k: chave(tipo, item.id), tipo, item, onde, noNome, pontos });
  };
  dados.eixos.forEach((e) => avaliar('eixo', e, camposEixo(e), ''));
  dados.pessoas.forEach((p) => {
    const e = eixoDe(p.eixo_id);
    avaliar('pessoa', p, camposPessoa(p), e ? `${e.nome} ${e.sigla || ''}` : '');
  });
  res.sort((a, b) => b.pontos - a.pontos || (a.item.nome || '').localeCompare(b.item.nome || '', 'pt-BR'));
  return res;
}

// Mapa entre o texto original e sua versão normalizada (sem acentos, minúsculas),
// para marcar o trecho certo mesmo com acentos.
function indiceNormalizado(txt) {
  let norm = '';
  const mapa = [];
  for (let i = 0; i < txt.length; i++) {
    const n = normalizar(txt[i]);
    for (let j = 0; j < n.length; j++) { norm += n[j]; mapa.push(i); }
  }
  mapa.push(txt.length);
  return { norm, mapa };
}

function trechoMarcado(txt, termos, largura = 110) {
  const limpo = (txt || '').replace(/\s+/g, ' ').trim();
  const { norm, mapa } = indiceNormalizado(limpo);
  const faixas = [];
  termos.forEach((t) => {
    let i = norm.indexOf(t);
    while (i >= 0) { faixas.push([mapa[i], mapa[i + t.length]]); i = norm.indexOf(t, i + t.length); }
  });
  faixas.sort((a, b) => a[0] - b[0]);
  const juntas = [];
  faixas.forEach((f) => {
    const u = juntas[juntas.length - 1];
    if (u && f[0] <= u[1]) u[1] = Math.max(u[1], f[1]); else juntas.push([...f]);
  });
  let ini = 0;
  let fim = limpo.length;
  if (limpo.length > largura) {
    const centro = juntas.length ? juntas[0][0] : 0;
    ini = Math.max(0, centro - Math.floor(largura / 3));
    fim = Math.min(limpo.length, ini + largura);
    ini = Math.max(0, fim - largura);
  }
  const partes = [];
  if (ini > 0) partes.push('…');
  let pos = ini;
  juntas.forEach(([a, b]) => {
    if (b <= ini || a >= fim) return;
    a = Math.max(a, ini); b = Math.min(b, fim);
    if (a > pos) partes.push(limpo.slice(pos, a));
    partes.push(h('mark', { text: limpo.slice(a, b) }));
    pos = b;
  });
  if (pos < fim) partes.push(limpo.slice(pos, fim));
  if (fim < limpo.length) partes.push('…');
  return partes;
}

function renderResultados() {
  const caixa = refs.resultados;
  if (!caixa) return;
  const texto = (ui.busca || '').trim();
  if (!texto) { caixa.hidden = true; caixa.replaceChildren(); return; }
  const termos = termosDaBusca(texto);
  const res = buscarTermos(texto);
  const nP = res.filter((r) => r.tipo === 'pessoa').length;
  const nE = res.length - nP;
  const resumo = res.length
    ? [nP ? `${nP} ${nP === 1 ? 'pessoa' : 'pessoas'}` : '', nE ? `${nE} ${nE === 1 ? 'linha' : 'linhas'}` : ''].filter(Boolean).join(' · ')
    : 'Nada encontrado';
  const itens = res.slice(0, 40).map((r) => {
    const e = r.tipo === 'eixo' ? r.item : eixoDe(r.item.eixo_id);
    const cor = e ? e.cor : '#888';
    const av = r.tipo === 'eixo'
      ? h('span', { class: 'res-av', style: `background:${cor}`, html: icone(r.item.icone || r.item.id, 14, '#fff') })
      : h('span', { class: 'res-av', style: `background:${tint(cor, 0.18)};color:${cor}`, text: iniciais(r.item.nome) });
    const sub = r.tipo === 'eixo' ? 'Linha de atuação' : (e ? e.nome : 'Linha indefinida');
    const detalhes = r.onde.filter((c) => c.rot !== 'Nome').slice(0, 2).map((c) =>
      h('span', { class: 'res-trecho' }, h('b', { text: `${c.rot}: ` }), ...trechoMarcado(c.txt, termos)));
    const titulo = r.noNome ? trechoMarcado(r.item.nome, termos, 80) : [r.item.nome];
    return h('button', {
      type: 'button', class: 'res-item', role: 'option',
      onmousedown: (ev) => ev.preventDefault(),
      onclick: () => { caixa.hidden = true; abrirChave(r.k); },
      onmouseenter: () => destacar(relacionados(r.k)),
      onmouseleave: () => aplicarBusca(),
      onkeydown: (ev) => {
        const lista = [...caixa.querySelectorAll('.res-item')];
        const i = lista.indexOf(ev.currentTarget);
        if (ev.key === 'ArrowDown' && lista[i + 1]) { ev.preventDefault(); lista[i + 1].focus(); }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); (lista[i - 1] || refs.busca).focus(); }
        if (ev.key === 'Escape') { ev.preventDefault(); refs.busca.focus(); caixa.hidden = true; }
      },
      onblur: () => { setTimeout(() => { if (!caixa.contains(document.activeElement) && document.activeElement !== refs.busca) caixa.hidden = true; }, 150); },
    },
    av,
    h('span', { class: 'res-corpo' },
      h('span', { class: 'res-nome' }, h('strong', {}, ...titulo), h('small', { text: sub })),
      ...detalhes));
  });
  const extra = res.length > 40 ? h('div', { class: 'res-mais', text: `+ ${res.length - 40} resultados. Refine a busca para ver menos.` }) : null;
  caixa.replaceChildren(
    h('div', { class: 'res-cab' }, h('strong', { text: resumo }),
      h('small', { text: res.length ? 'Destacados no mapa · clique para abrir' : 'Busca em nomes, formação, habilidades, descritivos e produtos' })),
    ...itens, extra || '');
  caixa.hidden = false;
}

function aplicarBusca() {
  const termo = normalizar(ui.busca.trim());
  const conjuntos = [];
  if (ui.etapaAtiva) {
    const et = dados.fluxo_etapas.find((f) => f.id === ui.etapaAtiva);
    if (et) {
      const set = new Set();
      et.eixo_ids.forEach((id) => {
        set.add(chave('eixo', id));
        dados.pessoas.filter((p) => p.eixo_id === id).forEach((p) => set.add(chave('pessoa', p.id)));
      });
      conjuntos.push(set);
    }
  }
  if (ui.filtroEixo && eixoDe(ui.filtroEixo)) {
    const set = new Set();
    const base = [chave('eixo', ui.filtroEixo), ...dados.pessoas.filter((p) => p.eixo_id === ui.filtroEixo).map((p) => chave('pessoa', p.id))];
    base.forEach((k) => relacionados(k).forEach((x) => set.add(x)));
    conjuntos.push(set);
  }
  if (termo) {
    const achados = new Set(buscarTermos(ui.busca).map((r) => r.k));
    conjuntos.push(achados);
  }
  let set = null;
  conjuntos.forEach((c) => { set = set ? new Set([...set].filter((x) => c.has(x))) : c; });
  destacar(set);
}

function aplicarCamadas() {
  if (!refs.svg) return;
  refs.svg.classList.toggle('sem-hier', !ui.camadas.hier);
  refs.svg.classList.toggle('sem-eixos', !ui.camadas.eixos);
  refs.svg.classList.toggle('sem-pessoas', !ui.camadas.pessoas);
}

function aplicarVista() {
  if (!refs.vp) return;
  refs.vp.setAttribute('transform', `translate(${ui.vista.x.toFixed(1)} ${ui.vista.y.toFixed(1)}) scale(${ui.vista.k.toFixed(3)})`);
  // nomes da equipe aparecem quando o mapa está perto o bastante para lê-los
  const ctm = refs.svg && refs.svg.getScreenCTM();
  const escala = (ctm ? ctm.a : 1) * ui.vista.k;
  refs.svg.classList.toggle('perto', escala >= 0.62);
}

function paraSvg(svg, cx, cy) {
  const pt = svg.createSVGPoint();
  pt.x = cx; pt.y = cy;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

function zoomEm(cx, cy, fator) {
  const svg = refs.svg;
  if (!svg) return;
  const v = paraSvg(svg, cx, cy);
  const k = Math.min(4, Math.max(0.5, ui.vista.k * fator));
  const mundoX = (v.x - ui.vista.x) / ui.vista.k;
  const mundoY = (v.y - ui.vista.y) / ui.vista.k;
  ui.vista = { k, x: v.x - mundoX * k, y: v.y - mundoY * k };
  aplicarVista();
}

function zoomCentro(fator) {
  const r = refs.svg.getBoundingClientRect();
  zoomEm(r.left + r.width / 2, r.top + r.height / 2, fator);
}

function configurarInteracao(svg) {
  const pontos = new Map();
  let inicio = null;
  let pinca = null;
  let moveu = false;

  svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    esconderFicha();
    zoomEm(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * 0.0015));
  }, { passive: false });

  svg.addEventListener('pointerdown', (ev) => {
    esconderFicha();
    pontos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pontos.size === 1) {
      const alvo = ev.target.closest ? ev.target.closest('.no') : null;
      const anel = ev.target.closest ? ev.target.closest('.anel-etapa') : null;
      inicio = { x: ev.clientX, y: ev.clientY, vx: ui.vista.x, vy: ui.vista.y, alvo, anel };
      moveu = false;
    } else if (pontos.size === 2) {
      const [a, b] = [...pontos.values()];
      pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), k: ui.vista.k };
      moveu = true;
    }
  });

  svg.addEventListener('pointermove', (ev) => {
    if (!pontos.has(ev.pointerId)) return;
    pontos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pontos.size === 2 && pinca) {
      const [a, b] = [...pontos.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const alvoK = Math.min(4, Math.max(0.5, pinca.k * (d / pinca.d)));
      zoomEm((a.x + b.x) / 2, (a.y + b.y) / 2, alvoK / ui.vista.k);
      return;
    }
    if (!inicio) return;
    const dx = ev.clientX - inicio.x;
    const dy = ev.clientY - inicio.y;
    if (!moveu && Math.hypot(dx, dy) > 5) {
      moveu = true;
      ui.arrastando = true;
      try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ignora */ }
      svg.classList.add('arrastando');
    }
    if (moveu) {
      const escala = svg.getScreenCTM().a || 1;
      ui.vista.x = inicio.vx + dx / escala;
      ui.vista.y = inicio.vy + dy / escala;
      aplicarVista();
    }
  });

  const fim = (ev) => {
    pontos.delete(ev.pointerId);
    if (pontos.size < 2) pinca = null;
    if (pontos.size === 0) {
      if (!moveu && inicio && inicio.alvo && ev.type === 'pointerup') abrirChave(inicio.alvo.getAttribute('data-k'));
      else if (!moveu && inicio && inicio.anel && ev.type === 'pointerup') alternarEtapa(inicio.anel.getAttribute('data-etapa'));
      inicio = null;
      ui.arrastando = false;
      svg.classList.remove('arrastando');
    }
  };
  svg.addEventListener('pointerup', fim);
  svg.addEventListener('pointercancel', fim);
}

/* ---------- janelas (popups) ---------- */

let teclaModal = null;
function fecharModais() {
  if (teclaModal) { document.removeEventListener('keydown', teclaModal); teclaModal = null; }
  $modais.replaceChildren();
  document.body.classList.remove('com-modal');
}

function modal({ titulo, subtitulo, cor, nomeIcone, corpo, rodape, largo }) {
  fecharModais();
  const idTitulo = uid('titulo');
  const anterior = document.activeElement;
  const fechar = () => { fecharModais(); if (anterior && anterior.focus) anterior.focus(); };
  const cab = h('header', { class: `modal-cab${cor ? ' colorido' : ''}`, style: cor ? `--cor:${cor}` : null },
    nomeIcone ? h('span', { class: 'modal-ico', html: icone(nomeIcone, 22, cor ? '#fff' : 'currentColor') }) : null,
    h('div', { class: 'modal-titulos' },
      h('h2', { id: idTitulo, text: titulo }),
      subtitulo ? h('p', { text: subtitulo }) : null),
    h('button', { type: 'button', class: 'btn-fechar', 'aria-label': 'Fechar', html: icone('fechar', 20), onclick: fechar }));
  const caixa = h('div', { class: `modal${largo ? ' largo' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': idTitulo },
    cab, h('div', { class: 'modal-corpo' }, corpo), rodape ? h('footer', { class: 'modal-rodape' }, rodape) : null);
  const fundo = h('div', { class: 'modal-fundo', onmousedown: (ev) => { if (ev.target === fundo) fechar(); } }, caixa);
  teclaModal = (ev) => { if (ev.key === 'Escape') fechar(); };
  document.addEventListener('keydown', teclaModal);
  $modais.append(fundo);
  document.body.classList.add('com-modal');
  const primeiro = caixa.querySelector('.modal-corpo input, .modal-corpo textarea, .modal-corpo select, .modal-corpo button');
  (primeiro || caixa.querySelector('.btn-fechar')).focus();
  return { fechar, caixa };
}

function campo(rotuloTxt, controle, ajuda) {
  const id = controle.id || uid('campo');
  controle.id = id;
  return h('div', { class: 'campo' },
    h('label', { for: id, text: rotuloTxt }),
    controle,
    ajuda ? h('small', { class: 'ajuda', text: ajuda }) : null);
}

// O campo "Atuação CTIS" só aparece quando a coluna existe no banco.
function temCampoCtis() {
  return store.demo || dados.pessoas.some((p) => Object.prototype.hasOwnProperty.call(p, 'atuacao_ctis'));
}

function seletorEixo(valor) {
  return h('select', {},
    h('option', { value: '', selected: !eixoDe(valor) }, '— Indefinido (definir depois)'),
    ...dados.eixos.map((e) => h('option', { value: e.id, selected: e.id === valor }, e.nome)));
}

function descendentes(id) {
  const res = new Set();
  const pilha = [id];
  while (pilha.length) {
    const atual = pilha.pop();
    dados.pessoas.forEach((p) => { if (p.superior_id === atual && !res.has(p.id)) { res.add(p.id); pilha.push(p.id); } });
  }
  return res;
}

function seletorAlvo(excluir) {
  const sel = h('select', {}, h('option', { value: '' }, 'Escolha uma linha de atuação ou pessoa…'));
  sel.append(h('optgroup', { label: 'Linhas de atuação' },
    dados.eixos.filter((e) => chave('eixo', e.id) !== excluir).map((e) => h('option', { value: chave('eixo', e.id) }, `${e.nome}`))));
  dados.eixos.forEach((e) => {
    const pessoas = dados.pessoas.filter((p) => p.eixo_id === e.id && chave('pessoa', p.id) !== excluir);
    if (pessoas.length) sel.append(h('optgroup', { label: `Pessoas · ${e.nome}` }, pessoas.map((p) => h('option', { value: chave('pessoa', p.id) }, p.nome))));
  });
  const soltas = dados.pessoas.filter((p) => !eixoDe(p.eixo_id) && chave('pessoa', p.id) !== excluir);
  if (soltas.length) sel.append(h('optgroup', { label: 'Pessoas sem linha definida' }, soltas.map((p) => h('option', { value: chave('pessoa', p.id) }, p.nome))));
  return sel;
}

function conexaoExiste(ka, kb) {
  return dados.conexoes.some((c) => {
    const a = chave(c.origem_tipo, c.origem_id);
    const b = chave(c.destino_tipo, c.destino_id);
    return (a === ka && b === kb) || (a === kb && b === ka);
  });
}

async function criarConexao(ka, kb, descricao) {
  if (!ka || !kb) { aviso('Escolha as duas pontas da conexão.', 'erro'); return false; }
  if (ka === kb) { aviso('As duas pontas são iguais.', 'erro'); return false; }
  if (conexaoExiste(ka, kb)) { aviso('Essa conexão já existe.', 'erro'); return false; }
  return salvarEAtualizar(() => store.salvar('conexoes', {
    id: uid('c'),
    origem_tipo: ka.startsWith('e:') ? 'eixo' : 'pessoa', origem_id: ka.slice(2),
    destino_tipo: kb.startsWith('e:') ? 'eixo' : 'pessoa', destino_id: kb.slice(2),
    descricao: descricao || '',
  }), 'Conexão criada');
}

function pontaMinha(k) {
  if (k.startsWith('e:')) return podeLinha(k.slice(2));
  const p = pessoaDe(k.slice(2));
  return p ? podePosicao(p) : false;
}

function linhaConexao(c, doPontoDeVista) {
  const ka = chave(c.origem_tipo, c.origem_id);
  const kb = chave(c.destino_tipo, c.destino_id);
  const editavel = ehGestor() || pontaMinha(ka) || pontaMinha(kb);
  const outro = doPontoDeVista ? (ka === doPontoDeVista ? kb : ka) : null;
  const desc = h('input', { type: 'text', value: c.descricao || '', placeholder: 'Descrição (opcional)', 'aria-label': 'Descrição da conexão', disabled: !editavel });
  desc.addEventListener('change', () => salvarEAtualizar(() => store.salvar('conexoes', { ...c, descricao: desc.value }), 'Descrição salva'));
  const nomes = outro
    ? h('span', { class: 'con-nome' }, h('i', { class: 'ponto', style: `background:${corDaChave(outro)}` }), h('button', { type: 'button', class: 'link', onclick: () => abrirChave(outro) }, rotulo(outro)))
    : h('span', { class: 'con-nome' },
      h('i', { class: 'ponto', style: `background:${corDaChave(ka)}` }), h('button', { type: 'button', class: 'link', onclick: () => abrirChave(ka) }, rotulo(ka)),
      h('span', { class: 'con-seta', text: '↔' }),
      h('i', { class: 'ponto', style: `background:${corDaChave(kb)}` }), h('button', { type: 'button', class: 'link', onclick: () => abrirChave(kb) }, rotulo(kb)));
  return h('li', { class: 'con-linha' }, nomes, desc,
    !editavel ? null : h('button', { type: 'button', class: 'btn-icone perigo', 'aria-label': 'Remover conexão', title: 'Remover conexão', html: icone('lixo', 16),
      onclick: async (ev) => {
        const li = ev.currentTarget.closest('li');
        if (await salvarEAtualizar(() => store.excluir('conexoes', c.id), 'Conexão removida')) li.remove();
      } }));
}

function secaoConexoes(tipo, id) {
  const k = chave(tipo, id);
  const caixa = h('div', { class: 'secao' });
  const desenhar = () => {
    const lista = dados.conexoes.filter((c) => chave(c.origem_tipo, c.origem_id) === k || chave(c.destino_tipo, c.destino_id) === k);
    const alvo = seletorAlvo(k);
    alvo.setAttribute('aria-label', 'Conectar com');
    const desc = h('input', { type: 'text', placeholder: 'Descrição (opcional)', 'aria-label': 'Descrição da nova conexão' });
    caixa.replaceChildren(
      h('h3', { text: 'Conexões' }),
      lista.length ? h('ul', { class: 'con-lista' }, lista.map((c) => linhaConexao(c, k))) : h('p', { class: 'vazio', text: 'Nenhuma conexão ainda.' }),
      !(ehGestor() || pontaMinha(k)) ? null : h('div', { class: 'con-nova' }, alvo, desc,
        h('button', { type: 'button', class: 'btn btn-peq', onclick: async () => { if (await criarConexao(k, alvo.value, desc.value)) desenhar(); } }, '+ Conectar')));
  };
  desenhar();
  return caixa;
}

/* ---------- ficha da pessoa ---------- */

function abrirPessoa(id, preset = {}) {
  const existente = id ? pessoaDe(id) : null;
  const linhaPadrao = preset.eixo_id || (podeLinha(dados.eixos[0] && dados.eixos[0].id) ? dados.eixos[0].id : (linhasEditaveis()[0] || {}).id) || null;
  const p = existente ? { ...existente } : {
    id: uid('p'), nome: '', eixo_id: linhaPadrao,
    superior_id: null, papel: 'equipe', formacao: '', experiencia: '',
  };
  if (!existente && preset.eixo_id) {
    const ref = dados.pessoas.find((x) => x.eixo_id === preset.eixo_id && x.papel === 'referencia');
    p.superior_id = preset.superior_id || (ref ? ref.id : null);
  }
  const eixo = eixoDe(p.eixo_id);
  // o que esta pessoa (usuária) pode fazer nesta ficha
  const editaPosicao = existente ? podePosicao(existente) : podeIncluirPessoa();
  const editaFicha = existente ? podeEditarPessoa(existente) : editaPosicao;
  const propria = !!existente && existente.id === acesso.pessoa_id;

  const formacao = h('textarea', { rows: 3, placeholder: 'Ex.: Graduação em Saúde Coletiva (UnB); mestrado em…' });
  formacao.value = p.formacao || '';
  const experiencia = h('textarea', { rows: 4, placeholder: 'Ex.: análise de dados, Python, mobilização comunitária…' });
  experiencia.value = p.experiencia || '';
  const ctis = h('textarea', { rows: 3, placeholder: 'Atuação na CTIS' });
  ctis.value = p.atuacao_ctis || '';
  const competencias = h('input', { type: 'text', placeholder: 'Ex.: geoprocessamento, educação popular, Python', value: (p.competencias || []).join(', ') });
  const lattes = h('input', { type: 'url', placeholder: 'http://lattes.cnpq.br/…', value: p.lattes || '' });
  const orcid = h('input', { type: 'text', placeholder: '0000-0000-0000-0000', value: p.orcid || '' });
  const nome = h('input', { type: 'text', value: p.nome || '', required: true, placeholder: 'Nome' });
  const selEixo = seletorEixo(p.eixo_id);
  if (comPerfis() && !ehGestor()) { // referência só põe gente nas próprias linhas
    [...selEixo.options].forEach((o) => { if (o.value !== (p.eixo_id || '') && !podeLinha(o.value)) o.disabled = true; });
  }
  const selPapel = h('select', {},
    h('option', { value: 'coordenacao', selected: p.papel === 'coordenacao', disabled: !ehGestor() && p.papel !== 'coordenacao' }, 'Coordenação geral (centro da mandala)'),
    h('option', { value: 'referencia', selected: p.papel === 'referencia' }, 'Referência da linha'),
    h('option', { value: 'equipe', selected: !ehLider(p) }, 'Equipe'));
  const selSuperior = h('select', {});
  const preencherSuperior = () => {
    const proibidos = descendentes(p.id);
    proibidos.add(p.id);
    const atual = selSuperior.value || p.superior_id || '';
    selSuperior.replaceChildren(h('option', { value: '' }, '— ninguém (ligado direto à linha)'),
      ...dados.pessoas.filter((x) => x.eixo_id === selEixo.value && !proibidos.has(x.id))
        .map((x) => h('option', { value: x.id, selected: x.id === atual }, x.nome)));
  };
  preencherSuperior();
  selEixo.addEventListener('change', () => { selSuperior.value = ''; preencherSuperior(); });

  const perfilEstruturado = temCampo('competencias');
  const secFicha = h('div', { class: 'secao destaque' },
    h('h3', { text: propria ? 'Minha ficha' : 'Ficha' }),
    campo('Formação', formacao),
    campo('Habilidades e competências', experiencia),
    perfilEstruturado ? campo('Competências-chave', competencias, 'Palavras-chave separadas por vírgula: ajudam a encontrar quem sabe o quê') : null,
    temCampoCtis() ? campo('Atuação CTIS', ctis) : null,
    perfilEstruturado ? h('div', { class: 'grade-2' }, campo('Currículo Lattes', lattes), campo('ORCID', orcid)) : null);
  const secPosicao = h('div', { class: 'secao' },
    h('h3', { text: 'Posição no organograma' }),
    h('div', { class: 'grade-2' },
      campo('Nome', nome),
      campo('Linha de atuação', selEixo),
      campo('Responde a', selSuperior, 'Define o subnível no mapa'),
      campo('Papel', selPapel)),
    !editaPosicao && editaFicha ? h('p', { class: 'sutil', text: 'A posição no organograma é definida pela referência da linha ou pela coordenação.' }) : null);
  const travar = (sec) => sec.querySelectorAll('input, textarea, select').forEach((c) => { c.disabled = true; });
  if (!editaFicha) travar(secFicha);
  if (!editaPosicao) travar(secPosicao);

  const corpo = h('div', { class: 'ficha' },
    !editaFicha ? h('p', { class: 'aviso-leitura', text: 'Somente leitura: esta ficha é editada pela referência da linha ou pela coordenação.' }) : null,
    secFicha, secPosicao,
    existente ? secaoConexoes('pessoa', p.id) : h('p', { class: 'sutil', text: 'Salve a pessoa para poder adicionar conexões.' }));

  const salvar = async () => {
    if (!nome.value.trim()) { aviso('Informe o nome.', 'erro'); nome.focus(); return; }
    const linha = {
      id: p.id, nome: nome.value.trim(), eixo_id: selEixo.value || null,
      superior_id: selSuperior.value || null, papel: selPapel.value,
      formacao: formacao.value, experiencia: experiencia.value,
    };
    if (temCampoCtis()) linha.atuacao_ctis = ctis.value;
    if (perfilEstruturado) {
      linha.competencias = [...new Set(competencias.value.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))];
      linha.lattes = lattes.value.trim();
      linha.orcid = orcid.value.trim();
    }
    if (await salvarEAtualizar(() => store.salvar('pessoas', linha), existente ? 'Ficha salva' : 'Pessoa adicionada')) {
      if (existente) m.fechar(); else abrirPessoa(linha.id);
    }
  };
  const excluir = async () => {
    if (!confirm(`Excluir ${p.nome}? As conexões dessa pessoa também serão removidas.`)) return;
    const ok = await salvarEAtualizar(async () => {
      const k = chave('pessoa', p.id);
      for (const c of dados.conexoes.filter((c) => chave(c.origem_tipo, c.origem_id) === k || chave(c.destino_tipo, c.destino_id) === k)) {
        await store.excluir('conexoes', c.id);
      }
      for (const filho of dados.pessoas.filter((x) => x.superior_id === p.id)) {
        await store.salvar('pessoas', { ...filho, superior_id: p.superior_id || null });
      }
      await store.excluir('pessoas', p.id);
    }, 'Pessoa excluída');
    if (ok) m.fechar();
  };

  const m = modal({
    titulo: existente ? p.nome : 'Nova pessoa',
    subtitulo: eixo ? `${rotuloPapel(p)} · ${eixo.nome}` : (p.papel === 'coordenacao' ? 'Coordenação geral' : null),
    cor: eixo ? eixo.cor : null,
    nomeIcone: eixo ? eixo.icone : null,
    corpo,
    rodape: [
      existente && editaPosicao ? h('button', { type: 'button', class: 'btn btn-perigo', onclick: excluir }, 'Excluir') : null,
      h('span', { class: 'espaco' }),
      h('button', { type: 'button', class: 'btn', onclick: () => m.fechar() }, editaFicha ? 'Cancelar' : 'Fechar'),
      editaFicha ? h('button', { type: 'button', class: 'btn btn-primario', onclick: salvar }, existente ? 'Salvar ficha' : 'Adicionar pessoa') : null,
    ],
  });
  if (!existente) nome.focus();
}

/* ---------- janela do eixo ---------- */

function arvoreEquipe(eixoId) {
  const membros = dados.pessoas.filter((p) => p.eixo_id === eixoId);
  const ids = new Set(membros.map((p) => p.id));
  const ordenar = (l) => l.sort((a, b) => (ehLider(a) ? -1 : 0) - (ehLider(b) ? -1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const visit = new Set();
  const ramo = (lista) => h('ul', { class: 'arvore' }, ordenar(lista).filter((p) => !visit.has(p.id)).map((p) => {
    visit.add(p.id);
    const filhos = membros.filter((x) => x.superior_id === p.id && x.id !== p.id);
    return h('li', {},
      h('button', { type: 'button', class: `pessoa-btn${ehLider(p) ? ' ref' : ''}`, onclick: () => abrirPessoa(p.id) },
        p.nome, ehLider(p) ? h('small', { text: rotuloPapel(p).toLowerCase() }) : null),
      filhos.length ? ramo(filhos) : null);
  }));
  const raizes = membros.filter((p) => !p.superior_id || !ids.has(p.superior_id));
  return membros.length ? ramo(raizes) : h('p', { class: 'vazio', text: 'Nenhuma pessoa nesta linha.' });
}

function abrirEixo(id) {
  const e = eixoDe(id);
  if (!e) return;
  const nome = h('input', { type: 'text', value: e.nome });
  const descritivo = h('textarea', { rows: 5, placeholder: 'O que esta linha faz, objetivos e forma de atuação' });
  descritivo.value = e.descritivo || '';
  const projetos = h('textarea', { rows: 4, placeholder: 'Um produto por linha' });
  projetos.value = e.projetos || '';
  const etapas = dados.fluxo_etapas.filter((f) => f.eixo_ids.includes(e.id));
  const ordemEtapa = (f) => dados.fluxo_etapas.indexOf(f) + 1;
  const listaProjetos = (e.projetos || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const edita = podeLinha(e.id);
  if (!edita) [nome, descritivo, projetos].forEach((c) => { c.disabled = true; });

  const corpo = h('div', { class: 'ficha' },
    !edita ? h('p', { class: 'aviso-leitura', text: 'Somente leitura: esta linha é editada pela sua referência ou pela coordenação.' }) : null,
    h('div', { class: 'secao destaque' },
      h('h3', { text: 'Informações' }),
      campo('Descritivo', descritivo),
      temFase2() ? h('p', { class: 'sutil' }, 'Produtos, projetos, prazos e arquivos ficam na ', h('a', { href: `#/linha/${encodeURIComponent(e.id)}`, onclick: () => fecharModais() }, 'página da linha'), '.') : null,
      !temFase2() && listaProjetos.length ? h('div', { class: 'chips' }, listaProjetos.map((t) => h('span', { class: 'chip', style: `--cor:${e.cor}` }, t))) : null,
      !temFase2() ? campo('Produtos', projetos, 'Um produto por linha') : null),
    h('div', { class: 'secao' },
      h('div', { class: 'secao-cab' }, h('h3', { text: 'Equipe' }),
        edita ? h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirPessoa(null, { eixo_id: e.id }) }, '+ Pessoa nesta linha') : null),
      arvoreEquipe(e.id)),
    h('div', { class: 'secao' },
      h('h3', { text: 'No fluxo metodológico' }),
      etapas.length ? h('div', { class: 'chips' }, etapas.map((f) => h('span', { class: 'chip neutro' }, `Etapa ${ordemEtapa(f)} · ${f.titulo}`)))
        : h('p', { class: 'vazio', text: 'Esta linha ainda não está em nenhuma etapa.' })),
    secaoConexoes('eixo', e.id),
    edita ? h('details', { class: 'secao mais' }, h('summary', {}, 'Renomear linha'), campo('Nome da linha de atuação', nome)) : null);

  const m = modal({
    titulo: e.nome, subtitulo: 'Linha de atuação', cor: e.cor, nomeIcone: e.icone, corpo, largo: true,
    rodape: [
      h('span', { class: 'espaco' }),
      h('button', { type: 'button', class: 'btn', onclick: () => m.fechar() }, 'Fechar'),
      !edita ? null : h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
        if (!nome.value.trim()) { aviso('Informe o nome da linha de atuação.', 'erro'); return; }
        if (await salvarEAtualizar(() => store.salvar('eixos', { ...e, nome: nome.value.trim(), descritivo: descritivo.value, projetos: projetos.value }), 'Linha de atuação salva')) m.fechar();
      } }, 'Salvar'),
    ],
  });
}

/* ---------- todas as conexões ---------- */

function abrirConexoes() {
  const corpo = h('div', { class: 'ficha' });
  const desenhar = () => {
    const entreEixos = dados.conexoes.filter((c) => c.origem_tipo === 'eixo' && c.destino_tipo === 'eixo');
    const comPessoas = dados.conexoes.filter((c) => !(c.origem_tipo === 'eixo' && c.destino_tipo === 'eixo'));
    const a = seletorAlvo(null);
    a.setAttribute('aria-label', 'De');
    const b = seletorAlvo(null);
    b.setAttribute('aria-label', 'Para');
    const desc = h('input', { type: 'text', placeholder: 'Descrição (opcional)', 'aria-label': 'Descrição' });
    corpo.replaceChildren(
      h('div', { class: 'secao destaque' },
        h('h3', { text: 'Nova conexão' }),
        h('p', { class: 'sutil', text: 'Ligue duas linhas de atuação, duas pessoas ou uma pessoa a uma linha.' }),
        h('div', { class: 'con-nova tres' }, a, h('span', { class: 'con-seta', text: '↔' }), b),
        h('div', { class: 'con-nova' }, desc,
          h('button', { type: 'button', class: 'btn btn-primario btn-peq', onclick: async () => { if (await criarConexao(a.value, b.value, desc.value)) desenhar(); } }, '+ Criar conexão'))),
      h('div', { class: 'secao' },
        h('h3', { text: `Entre linhas de atuação (${entreEixos.length})` }),
        entreEixos.length ? h('ul', { class: 'con-lista' }, entreEixos.map((c) => linhaConexao(c, null))) : h('p', { class: 'vazio', text: 'Nenhuma.' })),
      h('div', { class: 'secao' },
        h('h3', { text: `Envolvendo pessoas (${comPessoas.length})` }),
        comPessoas.length ? h('ul', { class: 'con-lista' }, comPessoas.map((c) => linhaConexao(c, null))) : h('p', { class: 'vazio', text: 'Nenhuma.' })));
  };
  desenhar();
  modal({ titulo: 'Conexões', subtitulo: 'Entre linhas de atuação e entre pessoas', nomeIcone: 'link', corpo, largo: true });
}

/* ---------- edição do fluxo ---------- */

function abrirFluxo() {
  let etapas = dados.fluxo_etapas.map((f) => ({ ...f, eixo_ids: [...f.eixo_ids] }));
  const removidas = new Set();
  const lista = h('ol', { class: 'fluxo-edicao' });
  const desenhar = () => {
    lista.replaceChildren(...etapas.map((et, i) => {
      const titulo = h('input', { type: 'text', value: et.titulo || '', placeholder: 'Título da etapa', 'aria-label': `Título da etapa ${i + 1}` });
      titulo.addEventListener('input', () => { et.titulo = titulo.value; });
      const desc = h('textarea', { rows: 2, placeholder: 'O que acontece nesta etapa', 'aria-label': `Descrição da etapa ${i + 1}` });
      desc.value = et.descricao || '';
      desc.addEventListener('input', () => { et.descricao = desc.value; });
      const eixos = h('div', { class: 'chips seletor', role: 'group', 'aria-label': `Linhas de atuação da etapa ${i + 1}` }, dados.eixos.map((e) => {
        const cb = h('input', { type: 'checkbox', checked: et.eixo_ids.includes(e.id) });
        cb.addEventListener('change', () => {
          et.eixo_ids = cb.checked ? [...et.eixo_ids, e.id] : et.eixo_ids.filter((x) => x !== e.id);
        });
        return h('label', { class: 'chip-check', style: `--cor:${e.cor}` }, cb, h('span', { text: e.sigla || e.nome }));
      }));
      const mover = (d) => { const j = i + d; if (j < 0 || j >= etapas.length) return; [etapas[i], etapas[j]] = [etapas[j], etapas[i]]; desenhar(); };
      return h('li', { class: 'etapa-edicao' },
        h('div', { class: 'etapa-edicao-cab' },
          h('span', { class: 'etapa-num', text: String(i + 1) }), titulo,
          h('button', { type: 'button', class: 'btn-icone', 'aria-label': 'Subir etapa', html: icone('subir', 16), disabled: i === 0, onclick: () => mover(-1) }),
          h('button', { type: 'button', class: 'btn-icone', 'aria-label': 'Descer etapa', html: icone('descer', 16), disabled: i === etapas.length - 1, onclick: () => mover(1) }),
          h('button', { type: 'button', class: 'btn-icone perigo', 'aria-label': 'Remover etapa', html: icone('lixo', 16), onclick: () => {
            if (!confirm(`Remover a etapa "${et.titulo || i + 1}"?`)) return;
            removidas.add(et.id); etapas = etapas.filter((x) => x !== et); desenhar();
          } })),
        desc, eixos);
    }));
  };
  desenhar();
  const corpo = h('div', { class: 'ficha' },
    h('p', { class: 'sutil', text: 'Defina a ordem das etapas e quais linhas de atuação atuam em cada uma. O fluxo aparece em volta da mandala, separado das conexões.' }),
    lista,
    h('button', { type: 'button', class: 'btn', onclick: () => { etapas.push({ id: uid('f'), titulo: '', descricao: '', eixo_ids: [] }); desenhar(); lista.lastElementChild.querySelector('input').focus(); } }, '+ Adicionar etapa'));
  const m = modal({
    titulo: 'Editar fluxo metodológico', nomeIcone: 'fluxo', corpo, largo: true,
    rodape: [h('span', { class: 'espaco' }),
      h('button', { type: 'button', class: 'btn', onclick: () => m.fechar() }, 'Cancelar'),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
        const ok = await salvarEAtualizar(async () => {
          for (const id of removidas) await store.excluir('fluxo_etapas', id);
          for (let i = 0; i < etapas.length; i += 1) {
            const et = etapas[i];
            await store.salvar('fluxo_etapas', { id: et.id, ordem: i + 1, titulo: (et.titulo || '').trim() || `Etapa ${i + 1}`, descricao: et.descricao || '', eixo_ids: et.eixo_ids });
          }
        }, 'Fluxo salvo');
        if (ok) m.fechar();
      } }, 'Salvar fluxo')],
  });
}

/* ---------- trilha de auditoria ---------- */

const CAMPOS_AUDITORIA = {
  nome: 'nome', eixo_id: 'linha', superior_id: 'a quem responde', papel: 'papel', formacao: 'formação',
  experiencia: 'habilidades', atuacao_ctis: 'atuação CTIS', competencias: 'competências', lattes: 'Lattes', orcid: 'ORCID',
  descritivo: 'descritivo', projetos: 'produtos', cor: 'cor', ordem: 'ordem', titulo: 'título', descricao: 'descrição',
  eixo_ids: 'linhas da etapa', perfil: 'perfil', linhas: 'linhas', pessoa_id: 'pessoa vinculada',
  situacao: 'situação', responsavel_id: 'responsável', participantes: 'participantes', inicio: 'início', fim: 'fim',
  data: 'data', concluido: 'concluído', trl: 'TRL', tipo: 'tipo', link: 'link', projeto_id: 'projeto',
};
const fmtQuando = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function descreverAuditoria(a) {
  const reg = a.depois && a.depois.nome ? a.depois : (a.antes || {});
  const atual = Array.isArray(dados[a.tabela]) ? dados[a.tabela].find((x) => x.id === a.registro_id) : null;
  const nome = (atual && (atual.nome || atual.titulo)) || reg.nome || reg.titulo || a.registro_id || '';
  const so = (k) => a.operacao === 'update' && Object.keys(a.depois || {}).join() === k;
  if (a.tabela === 'autorizados' && so('privacidade_ciente_em')) return { oque: 'registrou ciência do aviso de privacidade', campos: [] };
  const verbo = { insert: 'incluiu', update: 'alterou', delete: 'excluiu' }[a.operacao] || a.operacao;
  const campos = a.operacao === 'update' ? Object.keys(a.depois || {}).filter((k) => !['concluido_em', 'enviado_em'].includes(k)).map((k) => CAMPOS_AUDITORIA[k] || k) : [];
  const oque = {
    pessoas: `${verbo === 'alterou' ? 'alterou a ficha de' : verbo} ${nome}`,
    eixos: `${verbo} a linha ${nome}`,
    conexoes: `${verbo === 'incluiu' ? 'criou' : verbo === 'excluiu' ? 'removeu' : 'alterou'} uma conexão`,
    fluxo_etapas: `${verbo} a etapa do fluxo “${nome}”`,
    autorizados: `${verbo} o acesso de ${a.registro_id}`,
    projetos: `${verbo} o projeto “${nome}”`,
    marcos: a.operacao === 'update' && campos.join() === 'concluído' ? `${(a.depois || {}).concluido ? 'concluiu' : 'reabriu'} o prazo “${nome}”` : `${verbo} o prazo “${nome}”`,
    produtos: `${verbo} o produto “${nome}”`,
    arquivos: `${verbo === 'incluiu' ? 'adicionou' : verbo} o arquivo “${nome}”`,
  }[a.tabela] || `${verbo} ${a.tabela}`;
  return { oque, campos };
}

function listaAuditoria({ eixoId = null, limite = 200, compacta = false } = {}) {
  const caixa = h('div', { class: 'auditoria' }, h('p', { class: 'sutil', text: 'Carregando…' }));
  store.listarAuditoria({ eixoId, limite }).then((lista) => {
    if (!lista.length) { caixa.replaceChildren(h('p', { class: 'vazio', text: 'Nenhuma alteração registrada ainda.' })); return; }
    caixa.replaceChildren(h('ol', { class: `lista-auditoria${compacta ? ' compacta' : ''}` }, ...lista.map((a) => {
      const { oque, campos } = descreverAuditoria(a);
      return h('li', {},
        h('div', { class: 'aud-linha' }, h('strong', { text: a.quem === 'sistema' ? 'Sistema' : a.quem }), ` ${oque}`),
        campos.length ? h('div', { class: 'aud-campos', text: campos.join(' · ') }) : null,
        h('time', { datetime: a.quando, text: fmtQuando.format(new Date(a.quando)) }));
    })));
  }).catch((e) => { caixa.replaceChildren(h('p', { class: 'vazio', text: `Não foi possível carregar: ${e.message}` })); });
  return caixa;
}

function abrirHistorico() {
  modal({ titulo: 'Histórico de alterações', subtitulo: 'Quem mudou o quê e quando (últimas 200)', nomeIcone: 'historico', largo: true,
    corpo: h('div', { class: 'ficha' }, listaAuditoria({ limite: 200 })) });
}

/* ---------- acessos e perfis ---------- */

async function abrirUsuarios() {
  const corpo = h('div', { class: 'ficha' });
  const seletorPerfil = (valor) => h('select', { 'aria-label': 'Perfil' }, ...PERFIS.map(([id, rot]) => h('option', { value: id, selected: id === valor }, rot)));
  const seletorPessoa = (valor) => h('select', { 'aria-label': 'Pessoa no organograma' },
    h('option', { value: '' }, '— não vinculada'),
    ...dados.pessoas.map((x) => h('option', { value: x.id, selected: x.id === valor }, `${x.nome}${eixoDe(x.eixo_id) ? ' · ' + eixoDe(x.eixo_id).nome : ''}`)));
  const caixasLinhas = (marcadas) => h('div', { class: 'linhas-perfil' }, ...dados.eixos.map((e) =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', value: e.id, checked: marcadas.includes(e.id) }), h('i', { class: 'ponto', style: `background:${e.cor}` }), h('span', { text: e.nome }))));
  const editor = (u, novo) => {
    const email = h('input', { type: 'email', value: u.email || '', placeholder: 'email@fiocruz.br', 'aria-label': 'E-mail', disabled: !novo });
    const nomeU = h('input', { type: 'text', value: u.nome || '', placeholder: 'Nome (opcional)', 'aria-label': 'Nome' });
    const perfil = seletorPerfil(u.perfil || 'membro');
    const pessoa = seletorPessoa(u.pessoa_id);
    const linhas = caixasLinhas(u.linhas || []);
    const mostrarLinhas = () => { linhas.hidden = perfil.value !== 'referencia'; };
    perfil.addEventListener('change', () => {
      mostrarLinhas();
      if (perfil.value === 'referencia' && pessoa.value && !linhas.querySelector('input:checked')) { // sugere a linha da pessoa
        const ps = pessoaDe(pessoa.value); const cx = ps && linhas.querySelector(`input[value="${ps.eixo_id}"]`); if (cx) cx.checked = true;
      }
    });
    mostrarLinhas();
    const eu = usuario && u.email === (usuario.email || '').toLowerCase();
    const salvar = async () => {
      if (!email.value.includes('@')) { aviso('Informe um e-mail válido.', 'erro'); return; }
      const sel = [...linhas.querySelectorAll('input:checked')].map((c) => c.value);
      if (perfil.value === 'referencia' && !sel.length) { aviso('Escolha ao menos uma linha para a referência.', 'erro'); return; }
      if (eu && perfil.value !== 'admin' && !confirm('Você vai tirar o seu próprio perfil de administração. Continuar?')) return;
      try {
        await store.salvarUsuario({ email: email.value, nome: nomeU.value, perfil: perfil.value, linhas: sel, pessoa_id: pessoa.value });
        aviso(novo ? 'Acesso criado' : 'Acesso atualizado'); desenhar();
      } catch (e) { erro(e); }
    };
    return h('div', { class: `acesso-item${novo ? ' novo' : ''}` },
      h('div', { class: 'grade-2' }, campo('E-mail', email), campo('Nome', nomeU), campo('Perfil', perfil, (PERFIS.find(([k]) => k === perfil.value) || [])[2]), campo('Pessoa no organograma', pessoa, 'Permite editar a própria ficha')),
      linhas,
      h('div', { class: 'acesso-acoes' },
        !novo && !eu ? h('button', { type: 'button', class: 'btn btn-peq btn-perigo', onclick: async () => {
          if (!confirm(`Remover o acesso de ${u.email}? A pessoa não conseguirá mais entrar.`)) return;
          try { await store.removerUsuario(u.email); aviso('Acesso removido'); desenhar(); } catch (e) { erro(e); }
        } }, 'Remover acesso') : null,
        eu ? h('small', { class: 'sutil', text: 'você' }) : null,
        h('span', { class: 'espaco' }),
        h('button', { type: 'button', class: 'btn btn-peq btn-primario', onclick: salvar }, novo ? '+ Dar acesso' : 'Salvar')));
  };
  const desenhar = async () => {
    let lista = [];
    try { lista = await store.listarUsuarios(); } catch (e) { erro(e); }
    const filtro = h('input', { type: 'search', class: 'busca-equipe', placeholder: 'Filtrar por e-mail, nome ou perfil', 'aria-label': 'Filtrar acessos' });
    const itens = lista.map((u) => {
      const d = h('details', { class: 'acesso', 'data-busca': normalizar([u.email, u.nome, nomePerfil(u.perfil), ...(u.linhas || []).map((l) => (eixoDe(l) || {}).nome)].join(' ')) },
        h('summary', {},
          h('span', { class: 'acesso-email', text: u.email }),
          u.nome ? h('span', { class: 'sutil', text: u.nome }) : null,
          h('span', { class: `selo perfil-${u.perfil}`, text: nomePerfil(u.perfil) }),
          u.perfil === 'referencia' ? h('span', { class: 'sutil', text: (u.linhas || []).map((l) => (eixoDe(l) || {}).nome || l).join(', ') }) : null,
          u.privacidade_ciente_em ? null : h('span', { class: 'sutil', text: '· ainda não entrou' })),
        editor(u, false));
      return d;
    });
    filtro.addEventListener('input', () => {
      const termos = normalizar(filtro.value).split(/\s+/).filter(Boolean);
      itens.forEach((d) => { d.hidden = !termos.every((x) => d.dataset.busca.includes(x)); });
    });
    corpo.replaceChildren(
      h('div', { class: 'secao destaque' },
        h('h3', { text: 'Dar acesso a uma pessoa' }),
        h('p', { class: 'sutil', text: 'A pessoa entra com o próprio e-mail, recebe um link de acesso e vê o aviso de privacidade no primeiro acesso.' }),
        editor({ perfil: 'membro' }, true)),
      h('div', { class: 'secao' },
        h('div', { class: 'secao-cab' }, h('h3', { text: `Pessoas com acesso (${lista.length})` }), filtro),
        h('ul', { class: 'legenda-perfis' }, ...PERFIS.map(([id, rot, desc]) => h('li', {}, h('span', { class: `selo perfil-${id}`, text: rot }), ` ${desc}`))),
        h('div', { class: 'lista-acessos' }, ...itens)));
  };
  modal({ titulo: 'Acessos e perfis', subtitulo: 'Quem entra e o que pode editar', nomeIcone: 'usuarios', corpo, largo: true });
  await desenhar();
}

iniciar();
