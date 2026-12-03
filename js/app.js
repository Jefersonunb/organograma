import { SEED } from '../data/seed.js';
import { criarStore } from './store.js';
import { icone, ICONES } from './icones.js';
import { derivarChave, cifrar, decifrar, novoSalt, criarVerificador, senhaConfere, estaCifrado, ITERACOES } from './cofre.js';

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
const ui = {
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
    return e ? `Eixo ${e.nome}` : 'Eixo removido';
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
  if (!store.demo && (window.APP_CONFIG || {}).ACESSO_LIVRE) {
    ui.livre = true;
    usuario = { email: 'acesso livre' };
    acesso = { autorizado: true, admin: false };
    await abrirApp();
    return;
  }
  if (store.demo) {
    usuario = { email: 'modo demonstração' };
    acesso = { autorizado: true, admin: true };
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
  try { acesso = await store.acesso(); } catch (e) { acesso = { autorizado: false, admin: false }; console.error(e); }
  if (!acesso.autorizado) return telaNaoAutorizado();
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
  $app.replaceChildren(telaCartao('Eixos e Conexões', 'Acesso restrito a pessoas autorizadas. Informe seu e-mail para receber um link de entrada.', form));
  email.focus();
}

function telaNaoAutorizado() {
  $app.replaceChildren(telaCartao('Acesso não autorizado',
    `O e-mail ${usuario && usuario.email ? usuario.email : ''} ainda não está na lista de pessoas autorizadas. Peça acesso a quem administra a plataforma.`,
    h('button', { class: 'btn btn-largo', onclick: async () => { await store.sair(); usuario = null; telaLogin(); } }, 'Sair e usar outro e-mail')));
}

/* ---------- dados ---------- */

async function recarregar() {
  const d = await store.carregar();
  d.eixos = (d.eixos || []).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  d.pessoas = (d.pessoas || []).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  d.conexoes = d.conexoes || [];
  d.fluxo_etapas = (d.fluxo_etapas || []).map((f) => ({ ...f, eixo_ids: Array.isArray(f.eixo_ids) ? f.eixo_ids : [] }))
    .sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  dados = d;
  dados.cofre = d.cofre || [];
  if (cofreVerif) {
    const c = cofreAtual();
    if (!c || c.verificador !== cofreVerif) { bloquearChefias(false); aviso('A senha das chefias foi alterada. Desbloqueie de novo.', 'erro'); }
  }
  await atualizarBolsasAbertas();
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

/* ---------- tela principal ---------- */

async function abrirApp() {
  try { await recarregar(); } catch (e) {
    $app.replaceChildren(telaCartao('Não foi possível carregar os dados', e.message || ''));
    console.error(e);
    return;
  }
  montarEstrutura();
  renderTudo();
  let t;
  store.observar(() => {
    clearTimeout(t);
    t = setTimeout(async () => { try { await recarregar(); renderTudo(); } catch (e) { console.error(e); } }, 400);
  });
}

function botaoIcone(nomeIcone, texto, onclick, classe = 'btn') {
  return h('button', { class: classe, type: 'button', onclick, 'aria-label': texto, title: texto }, h('span', { class: 'ico', html: icone(nomeIcone, 16) }), h('span', { class: 'txt' }, texto));
}

function montarEstrutura() {
  refs.resultados = h('div', { class: 'resultados-busca', hidden: true, role: 'listbox', 'aria-label': 'Resultados da busca' });
  const busca = h('input', {
    type: 'search', class: 'busca',
    placeholder: 'Buscar nome, formação, competência…',
    'aria-label': 'Buscar por nome, formação, experiência, eixo, descritivo ou projeto',
    title: 'Procura em nomes, formação e experiência das pessoas e no nome, descritivo e projetos dos eixos. Várias palavras: mostra quem tem todas.',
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
    botaoIcone('mais', 'Pessoa', () => abrirPessoa(null)),
    botaoIcone('link', 'Conexões', abrirConexoes),
    botaoIcone('fluxo', 'Fluxo', abrirFluxo),
    (refs.btnChefias = botaoIcone('cadeado', 'Chefias', abrirChefias, 'btn btn-chefias')),
    acesso.admin && !store.demo && !ui.livre ? botaoIcone('usuarios', 'Usuários', abrirUsuarios) : null,
    !store.demo && !ui.livre ? h('div', { class: 'usuario' },
      h('span', { class: 'email', title: usuario.email, text: usuario.email }),
      botaoIcone('sair', 'Sair', async () => { await store.sair(); usuario = null; telaLogin(); }, 'btn btn-fantasma')) : null);

  const topo = h('header', { class: 'topo' },
    h('div', { class: 'marca' },
      h('img', { src: 'assets/logo-picaps.png', alt: 'PICAPS — Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde', class: 'logo' }),
      h('div', { class: 'titulo' }, h('strong', { text: 'Eixos e Conexões' }), h('span', { text: 'Eixos, equipes e fluxo de trabalho' }))),
    acoes);

  const banner = store.demo ? h('div', { class: 'banner-demo' },
    h('span', {}, h('b', {}, 'Modo demonstração. '), 'As edições ficam salvas só neste navegador. Configure o Supabase (veja o README) para ativar o login e os dados compartilhados.'),
    h('button', { class: 'btn btn-fantasma btn-peq', onclick: async () => {
      if (!confirm('Restaurar os dados iniciais? As edições feitas neste navegador serão perdidas.')) return;
      await store.restaurar(); await recarregar(); renderTudo(); aviso('Dados iniciais restaurados');
    } }, 'Restaurar dados iniciais')) : null;

  refs.mapa = h('div', { class: 'mapa' });
  refs.legenda = montarLegenda();
  refs.filtros = h('div', { class: 'filtros', role: 'group', 'aria-label': 'Destacar um eixo' });
  refs.ficha = h('div', { class: 'ficha-rapida', role: 'tooltip', hidden: true });
  refs.etapaInfo = h('div', { class: 'etapa-info', role: 'status', 'aria-live': 'polite' });
  refs.btnTela = botaoIcone('expandir', 'Tela cheia', alternarTelaCheia, 'btn btn-peq btn-tela');
  const zoom = h('div', { class: 'zoom' },
    h('button', { class: 'btn-zoom', type: 'button', 'aria-label': 'Aproximar', html: icone('mais', 18), onclick: () => zoomCentro(1.25) }),
    h('button', { class: 'btn-zoom', type: 'button', 'aria-label': 'Afastar', html: icone('menos', 18), onclick: () => zoomCentro(0.8) }),
    h('button', { class: 'btn-zoom', type: 'button', 'aria-label': 'Enquadrar tudo', html: icone('centro', 18), onclick: () => { ui.vista = { x: 0, y: 0, k: 1 }; aplicarVista(); } }));

  refs.area = h('main', { class: 'area-mapa' },
    h('div', { class: 'cabecalho-mapa' },
      h('div', { class: 'cab-linha' },
        h('div', { class: 'cab-textos' },
          h('h2', { text: 'Mapa de eixos, conexões e fluxo metodológico' }),
          h('p', { class: 'sutil', text: 'Clique em um eixo ou nome para ver e editar. Arraste para mover; aproxime para ver os nomes da equipe.' })),
        refs.btnTela),
      refs.filtros,
      refs.legenda),
    refs.mapa, zoom, refs.ficha, refs.etapaInfo);
  const rodape = h('footer', { class: 'rodape' },
    h('span', { text: 'Desenvolvido por: Fernanda Machiner, Maria Eduarda Silva, Jeferson Martins de Castro.' }));
  $app.replaceChildren(topo, banner || '', refs.area, rodape);
  atualizarBotaoChefias();

  if (!ui.ouvintesGlobais) {
    ui.ouvintesGlobais = true;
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
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(aplicarVista, 120); });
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

function montarLegenda() {
  const toggle = (chaveCamada, texto, amostra) => {
    const cb = h('input', { type: 'checkbox', checked: ui.camadas[chaveCamada] });
    cb.addEventListener('change', () => { ui.camadas[chaveCamada] = cb.checked; aplicarCamadas(); });
    return h('label', { class: 'leg-item' }, cb, amostra, h('span', { text: texto }));
  };
  const amostra = (svg) => h('span', { class: 'amostra', html: `<svg width="34" height="20" aria-hidden="true">${svg}</svg>` });
  return h('aside', { class: 'legenda', 'aria-label': 'Legenda do mapa' },
    h('div', { class: 'leg-titulo', text: 'Legenda' }),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="9" fill="#3B5BA9"/>'), h('span', { text: 'Eixo' })),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="8" fill="#E3E8F4" stroke="#3B5BA9" stroke-width="2.5"/>'), h('span', { text: 'Referência' })),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="5.5" fill="#fff" stroke="#3B5BA9" stroke-width="2"/>'), h('span', { text: 'Equipe' })),
    h('div', { class: 'leg-item' }, amostra('<circle cx="17" cy="10" r="8.5" fill="none" stroke="#D9632B" stroke-width="2.5"/><circle cx="17" cy="10" r="5" fill="#fff" stroke="#3B5BA9" stroke-width="2"/>'), h('span', { text: 'Atua em outro eixo' })),
    h('div', { class: 'leg-sep' }),
    toggle('hier', 'Subníveis', amostra('<path d="M2 10 H32" stroke="#3B5BA9" stroke-width="1.6" opacity=".7"/>')),
    toggle('eixos', 'Eixos que trabalham juntos', amostra('<path d="M3 10 H31" stroke="#8792A6" stroke-width="7" stroke-linecap="round" opacity=".5"/>')),
    toggle('pessoas', 'Pessoa ligada a outro eixo', amostra('<path d="M2 10 H32" stroke="#D9632B" stroke-width="2" stroke-dasharray="6 5"/>')));
}

function renderFiltros() {
  if (!refs.filtros) return;
  refs.filtros.replaceChildren(...eixosNaOrdemDoFluxo().map((e) => {
    const ativo = ui.filtroEixo === e.id;
    return h('button', {
      type: 'button', class: `chip-filtro${ativo ? ' ativo' : ''}`, style: `--cor:${e.cor}`, 'aria-pressed': ativo ? 'true' : 'false',
      title: ativo ? 'Mostrar todos os eixos' : `Destacar ${e.nome}`,
      onclick: () => { ui.filtroEixo = ativo ? null : e.id; renderFiltros(); aplicarBusca(); },
    }, h('i', {}), e.sigla || e.nome);
  }));
}

function renderTudo() {
  if (!refs.mapa) return;
  renderFiltros();
  renderMapa();
  renderFluxo();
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
        ? 'Fluxo metodológico em volta da mandala: clique numa etapa do anel para ver a descrição e destacar os eixos dela.'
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
    h('button', { type: 'button', class: 'ei-fechar', 'aria-label': 'Mostrar todos os eixos', html: icone('fechar', 16), onclick: () => alternarEtapa(et.id) }));
}

/* ---------- mapa ---------- */

function polar(r, graus) {
  const a = (graus * Math.PI) / 180;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

function calcularLayout() {
  const pos = new Map();
  const eixos = eixosNaOrdemDoFluxo();
  const n = Math.max(eixos.length, 1);
  const setor = 360 / n;
  const R = 215;
  const RAIOS = [R, R + 120, R + 215, R + 300, R + 372, R + 432];
  const ESPACO_MIN = 52; // distância mínima (px) entre centros de bolinhas vizinhas
  const DIST_FILEIRA = 58; // distância entre fileiras de uma equipe grande
  let rMax = R + 215;

  eixos.forEach((e, k) => {
    const a = -90 + setor * k;
    pos.set(chave('eixo', e.id), { ...polar(R, a), a, tipo: 'eixo', r: 46, item: e, num: k + 1 });
    const membros = dados.pessoas.filter((p) => p.eixo_id === e.id);
    const ids = new Set(membros.map((p) => p.id));
    const ordenar = (l) => l.sort((x, y) => (x.papel === 'referencia' ? -1 : 0) - (y.papel === 'referencia' ? -1 : 0) || x.nome.localeCompare(y.nome, 'pt-BR'));
    const filhosDe = (id) => ordenar(membros.filter((p) => p.superior_id === id && p.id !== id));
    const raizes = ordenar(membros.filter((p) => !p.superior_id || !ids.has(p.superior_id) || p.superior_id === p.id));
    const visitados = new Set();
    const util = setor * 0.86;
    const limInf = a - util / 2;
    const limSup = a + util / 2;
    // Equipes grandes não cabem num arco só: em vez de apertar as bolinhas até se
    // encostarem, o grupo é dividido em fileiras concêntricas intercaladas.
    const colocar = (lista, centro, nivel, pai, lado = 0, raioBase = null, passoMax = null) => {
      const novos = lista.filter((p) => !visitados.has(p.id));
      if (!novos.length) return;
      const nv = Math.min(nivel, RAIOS.length - 1);
      const rb = raioBase || RAIOS[nv];
      const passo = passoMax || (nivel === 1 ? 11 : 9);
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
          rMax = Math.max(rMax, r);
          pos.set(chave('pessoa', p.id), {
            ...polar(r, ang), a: ang, tipo: 'pessoa', item: p, pai, nivel,
            r: p.papel === 'referencia' ? 24 : temFilhos ? 17 : 12, cor: e.cor, temFilhos,
          });
        });
      });
      // subequipes: quando mais de uma pessoa do grupo tem equipe própria, os
      // subgrupos dividem a mesma faixa lado a lado, na ordem dos chefes, sem se sobrepor
      const pais = [];
      linhas.forEach((linha, j) => linha.forEach((p) => {
        const filhos = filhosDe(p.id).filter((f) => !visitados.has(f.id));
        if (filhos.length) pais.push({ p, filhos, v: pos.get(chave('pessoa', p.id)), r: rb + j * DIST_FILEIRA });
      }));
      if (!pais.length) return;
      const raioFilhos = Math.max(RAIOS[Math.min(nv + 1, RAIOS.length - 1)], ...pais.map((x) => x.r + proxGap));
      if (pais.length === 1) {
        const { p, filhos, v } = pais[0];
        colocar(filhos, v.a, nivel + 1, chave('pessoa', p.id), Math.sign(Math.round((v.a - a) * 10)), raioFilhos);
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
        colocar(x.filhos, centroGrupo, nivel + 1, chave('pessoa', x.p.id), 0, raioFilhos, st2);
        pos2 += st2 * (x.filhos.length + 1);
      });
    };
    colocar(raizes, a, 1, chave('eixo', e.id));
  });

  const semEixo = dados.pessoas.filter((p) => !pos.has(chave('pessoa', p.id)));
  semEixo.forEach((p, i) => {
    const ang = 90 + (i - (semEixo.length - 1) / 2) * 12;
    pos.set(chave('pessoa', p.id), { ...polar(130, ang), a: ang, tipo: 'pessoa', item: p, pai: null, nivel: 1, r: 12, cor: '#888' });
  });
  geo = { setor, R, rMax, rSetor: rMax + 60, ordem: eixos.map((e) => e.id) };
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
  const svg = s('svg', { viewBox: `${-lim} ${-(rRotulo + 80)} ${lim * 2} ${(rRotulo + 80) * 2}`, class: 'svg-mapa', role: 'group', 'aria-label': 'Mapa de eixos, pessoas e conexões' });
  const vp = s('g', { class: 'vp' });
  const gSetores = s('g', { class: 'cam-setores' });
  const gHier = s('g', { class: 'cam-hier' });
  const gEixo = s('g', { class: 'cam-eixo' });
  const gCentro = s('g', { class: 'cam-centro' });
  const gPes = s('g', { class: 'cam-pes' });
  const gNos = s('g', { class: 'cam-nos' });

  // setores coloridos e nomes dos eixos na borda
  layout.forEach((v, k) => {
    if (v.tipo !== 'eixo') return;
    const meio = geo.setor * 0.48;
    gSetores.append(s('path', { d: arcoSetor(v.a - meio, v.a + meio, 112, rS), class: 'setor', fill: v.item.cor, stroke: v.item.cor, 'data-k': k }));
    const cos = Math.cos((v.a * Math.PI) / 180);
    const sen = Math.sin((v.a * Math.PI) / 180);
    const p = polar(rRotulo, v.a);
    const ancora = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle';
    // nome do eixo, e logo abaixo: membros e custo mensal
    const yNome = p.y + (sen > 0.3 ? 20 : sen < -0.3 ? -40 : -14);
    const x = p.x.toFixed(1);
    const membros = dados.pessoas.filter((pp) => pp.eixo_id === v.item.id).length;
    const custo = custoDoEixo(v.item.id);
    gSetores.append(s('text', { class: 'txt-setor', x, y: yNome.toFixed(1), 'text-anchor': ancora, fill: v.item.cor, 'data-k': k, text: v.item.sigla || v.item.nome }));
    gSetores.append(s('text', { class: 'txt-setor-info', x, y: (yNome + 23).toFixed(1), 'text-anchor': ancora, 'data-k': k, text: `${membros} ${membros === 1 ? 'membro' : 'membros'}` }));
    gSetores.append(s('text', {
      class: `txt-setor-info custo${custo === null ? ' restrito' : ''}`, x, y: (yNome + 43).toFixed(1), 'text-anchor': ancora, 'data-k': k,
      text: custo === null ? 'custo restrito às chefias' : `${fmtReais.format(custo)}/mês`,
    }));
  });

  // subníveis (hierarquia)
  layout.forEach((v, k) => {
    if (v.tipo !== 'pessoa' || !v.pai || !layout.has(v.pai)) return;
    const pai = layout.get(v.pai);
    gHier.append(s('line', { ...segmento(pai, v, pai.r, v.r), class: 'l-hier', stroke: v.cor, 'data-k': `${v.pai} ${k}` }));
  });

  // conexões
  dados.conexoes.forEach((c) => {
    const ka = chave(c.origem_tipo, c.origem_id);
    const kb = chave(c.destino_tipo, c.destino_id);
    const a = layout.get(ka);
    const b = layout.get(kb);
    if (!a || !b || ka === kb) return;
    const entreEixos = c.origem_tipo === 'eixo' && c.destino_tipo === 'eixo';
    const path = s('path', {
      d: curva(a, b, a.r, b.r, entreEixos ? 0 : 0.55),
      class: entreEixos ? 'l-eixo' : 'l-pes',
      stroke: entreEixos ? (a.item.cor || '#8792A6') : null,
      'data-k': `${ka} ${kb}`,
    });
    path.append(s('title', { text: `${rotulo(ka)} ↔ ${rotulo(kb)}${c.descricao ? ' — ' + c.descricao : ''}` }));
    (entreEixos ? gEixo : gPes).append(path);
  });

  // centro da rede
  gCentro.append(s('circle', { r: 84, class: 'hub' }));
  gCentro.append(s('text', { class: 'txt-hub-num', 'text-anchor': 'middle', y: -4, text: String(dados.pessoas.length) }));
  gCentro.append(s('text', { class: 'txt-hub', 'text-anchor': 'middle', y: 20, text: 'pessoas' }));
  gCentro.append(s('text', { class: 'txt-hub sutil', 'text-anchor': 'middle', y: 40, text: `${dados.eixos.length} eixos` }));

  layout.forEach((v, k) => { if (v.tipo === 'eixo') gNos.append(noEixo(v, k)); });
  layout.forEach((v, k) => { if (v.tipo === 'pessoa') gNos.append(noPessoa(v, k, ponte.has(k))); });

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
    'data-k': k, tabindex: '0', role: 'button', 'aria-label': `Eixo ${e.nome}: abrir detalhes`,
  });
  g.append(s('circle', { r: v.r + 7, class: 'halo', fill: tint(e.cor, 0.22) }));
  g.append(s('circle', { r: v.r, fill: e.cor, class: 'corpo' }));
  const ic = s('g', { transform: 'translate(-13 -31) scale(1.08)', fill: 'none', stroke: '#fff', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  ic.innerHTML = ICONES[e.icone] || ICONES.padrao;
  g.append(ic);
  g.append(s('text', { class: 'txt-num', 'text-anchor': 'middle', y: 22, text: String(v.num).padStart(2, '0') }));
  ligarNo(g, k);
  return g;
}

function noPessoa(v, k, ehPonte) {
  const p = v.item;
  const ref = p.papel === 'referencia';
  const g = s('g', {
    class: `no no-pessoa${ref ? ' ref' : ''}${ehPonte ? ' ponte' : ''}`, transform: `translate(${v.x.toFixed(1)} ${v.y.toFixed(1)})`,
    'data-k': k, tabindex: '0', role: 'button', 'aria-label': `${p.nome}${ehPonte ? ', atua em outro eixo' : ''}: abrir ficha`,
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
    const projetos = (item.projetos || '').split('\n').map((x) => x.trim()).filter(Boolean);
    partes = [
      h('div', { class: 'fr-cab' },
        h('span', { class: 'fr-av', style: `background:${item.cor};color:#fff`, html: icone(item.icone, 16, '#fff') }),
        h('div', {}, h('strong', { text: item.nome }), h('small', { text: `Eixo · ${n} ${n === 1 ? 'pessoa' : 'pessoas'}` }))),
      linha('Descritivo', resumir(item.descritivo, 150)),
      linha('Projetos', projetos.join(', ')),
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
        h('div', {}, h('strong', { text: item.nome }), h('small', { text: `${item.papel === 'referencia' ? 'Referência' : 'Equipe'}${e ? ' · ' + e.nome : ''}` }))),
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
  if (k.startsWith('e:')) abrirEixo(k.slice(2));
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
}

/* ---------- busca em nomes, perfis e eixos ---------- */
// O campo Bolsa nunca entra na busca (é cifrado e restrito às chefias).

function termosDaBusca(texto) {
  const ts = normalizar(texto).split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  const longos = ts.filter((t) => t.length >= 2);
  return [...new Set(longos.length ? longos : ts)];
}

function camposPessoa(p) {
  return [
    { rot: 'Nome', txt: p.nome || '' },
    { rot: 'Formação', txt: p.formacao || '' },
    { rot: 'Experiência', txt: p.experiencia || '' },
  ];
}

function camposEixo(e) {
  return [
    { rot: 'Nome', txt: e.sigla && normalizar(e.sigla) !== normalizar(e.nome) ? `${e.nome || ''} (${e.sigla})` : (e.nome || '') },
    { rot: 'Descritivo', txt: e.descritivo || '' },
    { rot: 'Projetos', txt: (e.projetos || '').split('\n').map((x) => x.trim()).filter(Boolean).join(' · ') },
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
    ? [nP ? `${nP} ${nP === 1 ? 'pessoa' : 'pessoas'}` : '', nE ? `${nE} ${nE === 1 ? 'eixo' : 'eixos'}` : ''].filter(Boolean).join(' · ')
    : 'Nada encontrado';
  const itens = res.slice(0, 40).map((r) => {
    const e = r.tipo === 'eixo' ? r.item : eixoDe(r.item.eixo_id);
    const cor = e ? e.cor : '#888';
    const av = r.tipo === 'eixo'
      ? h('span', { class: 'res-av', style: `background:${cor}`, html: icone(r.item.icone || r.item.id, 14, '#fff') })
      : h('span', { class: 'res-av', style: `background:${tint(cor, 0.18)};color:${cor}`, text: iniciais(r.item.nome) });
    const sub = r.tipo === 'eixo' ? 'Eixo' : (e ? e.nome : 'Sem eixo');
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
      h('small', { text: res.length ? 'Destacados no mapa · clique para abrir' : 'Busca em nomes, formação, experiência, descritivos e projetos' })),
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

function seletorEixo(valor) {
  return h('select', {}, dados.eixos.map((e) => h('option', { value: e.id, selected: e.id === valor }, e.nome)));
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
  const sel = h('select', {}, h('option', { value: '' }, 'Escolha um eixo ou pessoa…'));
  sel.append(h('optgroup', { label: 'Eixos' },
    dados.eixos.filter((e) => chave('eixo', e.id) !== excluir).map((e) => h('option', { value: chave('eixo', e.id) }, `Eixo ${e.nome}`))));
  dados.eixos.forEach((e) => {
    const pessoas = dados.pessoas.filter((p) => p.eixo_id === e.id && chave('pessoa', p.id) !== excluir);
    if (pessoas.length) sel.append(h('optgroup', { label: `Pessoas · ${e.nome}` }, pessoas.map((p) => h('option', { value: chave('pessoa', p.id) }, p.nome))));
  });
  const soltas = dados.pessoas.filter((p) => !eixoDe(p.eixo_id) && chave('pessoa', p.id) !== excluir);
  if (soltas.length) sel.append(h('optgroup', { label: 'Pessoas sem eixo' }, soltas.map((p) => h('option', { value: chave('pessoa', p.id) }, p.nome))));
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

function linhaConexao(c, doPontoDeVista) {
  const ka = chave(c.origem_tipo, c.origem_id);
  const kb = chave(c.destino_tipo, c.destino_id);
  const outro = doPontoDeVista ? (ka === doPontoDeVista ? kb : ka) : null;
  const desc = h('input', { type: 'text', value: c.descricao || '', placeholder: 'Descrição (opcional)', 'aria-label': 'Descrição da conexão' });
  desc.addEventListener('change', () => salvarEAtualizar(() => store.salvar('conexoes', { ...c, descricao: desc.value }), 'Descrição salva'));
  const nomes = outro
    ? h('span', { class: 'con-nome' }, h('i', { class: 'ponto', style: `background:${corDaChave(outro)}` }), h('button', { type: 'button', class: 'link', onclick: () => abrirChave(outro) }, rotulo(outro)))
    : h('span', { class: 'con-nome' },
      h('i', { class: 'ponto', style: `background:${corDaChave(ka)}` }), h('button', { type: 'button', class: 'link', onclick: () => abrirChave(ka) }, rotulo(ka)),
      h('span', { class: 'con-seta', text: '↔' }),
      h('i', { class: 'ponto', style: `background:${corDaChave(kb)}` }), h('button', { type: 'button', class: 'link', onclick: () => abrirChave(kb) }, rotulo(kb)));
  return h('li', { class: 'con-linha' }, nomes, desc,
    h('button', { type: 'button', class: 'btn-icone perigo', 'aria-label': 'Remover conexão', title: 'Remover conexão', html: icone('lixo', 16),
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
      h('div', { class: 'con-nova' }, alvo, desc,
        h('button', { type: 'button', class: 'btn btn-peq', onclick: async () => { if (await criarConexao(k, alvo.value, desc.value)) desenhar(); } }, '+ Conectar')));
  };
  desenhar();
  return caixa;
}

/* ---------- área das chefias: campo Bolsa cifrado ---------- */

let cofreChave = null; // chave na memória deste navegador enquanto desbloqueado
let cofreVerif = null;

const cofreAtual = () => (dados.cofre || []).find((c) => c.id === 'chefias') || null;

function atualizarBotaoChefias() {
  const b = refs.btnChefias;
  if (!b) return;
  const aberto = !!cofreChave;
  b.classList.toggle('aberto', aberto);
  b.querySelector('.ico').innerHTML = icone(aberto ? 'cadeadoAberto' : 'cadeado', 16);
  const texto = aberto ? 'Chefias (aberto)' : 'Chefias';
  b.querySelector('.txt').textContent = texto;
  b.setAttribute('aria-label', aberto ? 'Área das chefias, desbloqueada' : 'Área das chefias');
  b.setAttribute('title', aberto ? 'Campo Bolsa desbloqueado neste navegador' : 'Área das chefias');
}

function bloquearChefias(avisar = true) {
  cofreChave = null;
  cofreVerif = null;
  bolsasAbertas = null;
  atualizarBotaoChefias();
  if (refs.svg && refs.mapa) renderMapa();
  if (avisar) aviso('Campo Bolsa bloqueado');
}

async function desbloquearChefias(senha) {
  const c = cofreAtual();
  if (!c) throw new Error('A senha das chefias ainda não foi definida.');
  const k = await derivarChave(senha, c.salt, c.iteracoes || ITERACOES);
  if (!(await senhaConfere(k, c.verificador))) throw new Error('Senha incorreta.');
  cofreChave = k;
  cofreVerif = c.verificador;
  atualizarBotaoChefias();
  await atualizarBolsasAbertas();
  if (refs.mapa) renderMapa();
}

function validarNovaSenha(s1, s2) {
  if ((s1 || '').length < 10) throw new Error('Use pelo menos 10 caracteres.');
  if (s1 !== s2) throw new Error('As duas senhas não são iguais.');
}

async function definirSenhaChefias(senha) {
  await recarregar();
  if (cofreAtual()) throw new Error('Outra pessoa acabou de definir a senha. Use a senha das chefias para desbloquear.');
  const salt = novoSalt();
  const k = await derivarChave(senha, salt, ITERACOES);
  const verificador = await criarVerificador(k);
  await store.criar('cofre', { id: 'chefias', salt, iteracoes: ITERACOES, verificador });
  // protege valores que tenham sido salvos antes da senha existir
  for (const p of dados.pessoas) {
    if (p.bolsa && !estaCifrado(p.bolsa)) await store.salvar('pessoas', { ...p, bolsa: await cifrar(k, p.bolsa, p.id) });
  }
  cofreChave = k;
  cofreVerif = verificador;
  await recarregar();
  renderTudo();
  atualizarBotaoChefias();
}

async function trocarSenhaChefias(nova) {
  if (!cofreChave) throw new Error('Desbloqueie antes de trocar a senha.');
  await recarregar();
  const c = cofreAtual();
  if (!c || c.verificador !== cofreVerif) { bloquearChefias(false); throw new Error('A senha foi alterada em outro lugar. Desbloqueie de novo.'); }
  const salt = novoSalt();
  const k = await derivarChave(nova, salt, ITERACOES);
  const novas = [];
  for (const p of dados.pessoas) {
    if (!p.bolsa) continue;
    let texto;
    try { texto = estaCifrado(p.bolsa) ? await decifrar(cofreChave, p.bolsa, p.id) : p.bolsa; } catch (e) {
      throw new Error(`Não foi possível ler a bolsa de ${p.nome}. Nada foi alterado.`);
    }
    novas.push({ ...p, bolsa: await cifrar(k, texto, p.id) });
  }
  for (const p of novas) await store.salvar('pessoas', p);
  const verificador = await criarVerificador(k);
  await store.salvar('cofre', { ...c, salt, iteracoes: ITERACOES, verificador });
  cofreChave = k;
  cofreVerif = verificador;
  await recarregar();
  renderTudo();
}

function campoSenha(rot, autocomplete) {
  return campo(rot, h('input', { type: 'password', autocomplete, spellcheck: 'false' }));
}

function abrirChefias() {
  const corpo = h('div', { class: 'ficha' });
  const desenhar = () => {
    const c = cofreAtual();
    const msg = h('p', { class: 'msg-erro', role: 'alert' });
    const acao = (rotuloBotao, fn, primario = true) => {
      const b = h('button', { type: 'button', class: `btn${primario ? ' btn-primario' : ''}` }, rotuloBotao);
      b.addEventListener('click', async () => {
        msg.textContent = '';
        b.disabled = true;
        const antes = b.textContent;
        b.textContent = 'Aguarde…';
        try { await fn(); desenhar(); } catch (e) { msg.textContent = e.message || 'Não foi possível concluir.'; } finally { b.disabled = false; b.textContent = antes; }
      });
      return b;
    };
    const valor = (el) => el.querySelector('input').value;
    if (!c) {
      const s1 = campoSenha('Senha das chefias (mínimo 10 caracteres)', 'new-password');
      const s2 = campoSenha('Repita a senha', 'new-password');
      corpo.replaceChildren(h('div', { class: 'secao destaque' },
        h('h3', { text: 'Definir a senha das chefias' }),
        h('p', { class: 'sutil', text: 'Esta senha protege o campo Bolsa de todas as pessoas. Só quem souber a senha vê e edita esse campo; quem desenvolve ou administra o sistema vê apenas um texto cifrado.' }),
        h('p', { class: 'alerta-forte', text: 'Guarde a senha em lugar seguro e com mais de uma chefia. Se ela for perdida, as informações de bolsa não podem ser recuperadas por ninguém.' }),
        s1, s2, msg,
        acao('Definir senha das chefias', async () => {
          validarNovaSenha(valor(s1), valor(s2));
          await definirSenhaChefias(valor(s1));
          aviso('Senha das chefias definida');
        })));
    } else if (!cofreChave) {
      const s = campoSenha('Senha das chefias', 'current-password');
      corpo.replaceChildren(h('div', { class: 'secao destaque' },
        h('h3', { text: 'Desbloquear o campo Bolsa' }),
        h('p', { class: 'sutil', text: 'Depois de desbloquear, o campo Bolsa fica visível e editável neste navegador até você bloquear ou fechar a página.' }),
        s, msg,
        acao('Desbloquear', async () => { await desbloquearChefias(valor(s)); aviso('Campo Bolsa desbloqueado'); })));
      const input = s.querySelector('input');
      input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') corpo.querySelector('.btn-primario').click(); });
    } else {
      const n1 = campoSenha('Nova senha (mínimo 10 caracteres)', 'new-password');
      const n2 = campoSenha('Repita a nova senha', 'new-password');
      corpo.replaceChildren(
        h('div', { class: 'secao destaque' },
          h('h3', { text: 'Campo Bolsa desbloqueado' }),
          h('p', { class: 'sutil', text: 'Você está vendo e editando o campo Bolsa neste navegador. Bloqueie ao terminar, principalmente em computador compartilhado.' }),
          acao('Bloquear agora', async () => { bloquearChefias(); }, false)),
        h('div', { class: 'secao' },
          h('h3', { text: 'Trocar a senha das chefias' }),
          h('p', { class: 'sutil', text: 'Todas as bolsas são cifradas de novo com a nova senha. A senha antiga deixa de funcionar.' }),
          n1, n2, msg,
          acao('Trocar senha', async () => {
            validarNovaSenha(valor(n1), valor(n2));
            if (!confirm('Trocar a senha das chefias? Avise as outras chefias da nova senha.')) return;
            await trocarSenhaChefias(valor(n1));
            aviso('Senha das chefias trocada');
          })));
    }
  };
  desenhar();
  modal({ titulo: 'Área das chefias', subtitulo: 'Campo Bolsa protegido por senha própria', nomeIcone: 'cadeado', corpo });
}

// Campo Bolsa dentro da ficha da pessoa
function controleBolsa(p) {
  const caixa = h('div', { class: 'campo campo-restrito' });
  let input = null;
  let original = '';
  const cab = () => h('div', { class: 'restrito-cab' },
    h('span', { class: 'ico', html: icone(cofreChave ? 'cadeadoAberto' : 'cadeado', 15) }),
    h('label', { text: 'Bolsa', for: input ? input.id : null }),
    h('span', { class: 'selo-restrito', text: 'restrito às chefias' }));
  const desenhar = async () => {
    input = null;
    const c = cofreAtual();
    if (!c) {
      caixa.replaceChildren(cab(), h('p', { class: 'restrito-msg', text: 'Uma chefia precisa definir a senha das chefias (botão "Chefias", no topo) antes de este campo ser usado.' }));
      return;
    }
    if (!cofreChave) {
      const senha = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Senha das chefias', 'aria-label': 'Senha das chefias' });
      const msg = h('small', { class: 'msg-erro', role: 'alert' });
      const botao = h('button', { type: 'button', class: 'btn btn-peq' }, 'Desbloquear');
      const tentar = async () => {
        msg.textContent = '';
        botao.disabled = true;
        try { await desbloquearChefias(senha.value); await desenhar(); } catch (e) { msg.textContent = e.message; } finally { botao.disabled = false; }
      };
      botao.addEventListener('click', tentar);
      senha.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); tentar(); } });
      caixa.replaceChildren(cab(),
        h('p', { class: 'restrito-msg', text: p.bolsa ? 'Há informação de bolsa salva, visível só com a senha das chefias.' : 'Visível e editável só com a senha das chefias.' }),
        h('div', { class: 'restrito-desbloqueio' }, senha, botao), msg);
      return;
    }
    let lido = '';
    try { lido = await decifrar(cofreChave, p.bolsa, p.id); } catch (e) {
      caixa.replaceChildren(cab(), h('p', { class: 'msg-erro', text: 'Não foi possível ler este valor com a senha atual. Ele pode ter sido alterado fora da aplicação.' }));
      return;
    }
    const b = lerBolsa(lido);
    original = serializarBolsa(b.descricao, b.valor);
    input = h('textarea', { rows: 2, id: uid('bolsa'), placeholder: 'Modalidade, agência e vigência' });
    input.value = b.descricao;
    inputValor = h('input', { type: 'text', inputmode: 'decimal', id: uid('valor'), placeholder: '0,00', value: b.valor ? formatarNumero(b.valor) : '' });
    erroValor = h('small', { class: 'msg-erro', role: 'alert' });
    inputValor.addEventListener('input', () => { erroValor.textContent = ''; });
    caixa.replaceChildren(cab(), input,
      h('div', { class: 'restrito-valor' },
        h('label', { for: inputValor.id, text: 'Valor mensal (R$)' }), inputValor),
      erroValor,
      h('small', { class: 'ajuda', text: 'Salvo cifrado. O valor mensal entra no custo do eixo, que só aparece para quem tem a senha das chefias.' }));
  };
  let inputValor = null;
  let erroValor = null;
  desenhar();
  return {
    el: caixa,
    async valorParaSalvar() {
      if (!cofreChave || !input) return p.bolsa || '';
      const texto = (inputValor.value || '').trim();
      const valor = texto ? lerValor(texto) : 0;
      if (texto && (valor === null || valor < 0)) {
        erroValor.textContent = 'Digite só o valor em reais, por exemplo 4.160,00.';
        inputValor.focus();
        throw new Error('Valor mensal inválido');
      }
      const novo = serializarBolsa(input.value.trim(), valor || 0);
      if (novo === original) return p.bolsa || '';
      return novo ? cifrar(cofreChave, novo, p.id) : '';
    },
  };
}

// Conteúdo cifrado da bolsa: {"v":2,"descricao":"…","valor":4160}. Textos antigos viram descrição.
function lerBolsa(texto) {
  if (!texto) return { descricao: '', valor: 0 };
  if (texto.startsWith('{')) {
    try {
      const o = JSON.parse(texto);
      if (o && o.v === 2) return { descricao: o.descricao || '', valor: Number(o.valor) || 0 };
    } catch (e) { /* texto comum */ }
  }
  const m = /R\$\s*([\d.,]+)/i.exec(texto);
  return { descricao: texto, valor: m ? (lerValor(m[1]) || 0) : 0 };
}
function serializarBolsa(descricao, valor) {
  if (!descricao && !valor) return '';
  return JSON.stringify({ v: 2, descricao: descricao || '', valor: Math.round((valor || 0) * 100) / 100 });
}
function lerValor(texto) {
  let t = String(texto).replace(/R\$/i, '').replace(/\s/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if ((t.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}
const fmtReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatarNumero = (v) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

// valores decifrados ficam só na memória, enquanto o campo Bolsa estiver desbloqueado
let bolsasAbertas = null;
async function atualizarBolsasAbertas() {
  if (!cofreChave) { bolsasAbertas = null; return; }
  const mapa = new Map();
  for (const p of dados.pessoas) {
    if (!p.bolsa) continue;
    try { mapa.set(p.id, lerBolsa(await decifrar(cofreChave, p.bolsa, p.id))); } catch (e) { /* ilegível: fica de fora */ }
  }
  bolsasAbertas = mapa;
}
function custoDoEixo(eixoId) {
  if (!bolsasAbertas) return null;
  return dados.pessoas.filter((p) => p.eixo_id === eixoId)
    .reduce((soma, p) => soma + ((bolsasAbertas.get(p.id) || {}).valor || 0), 0);
}

/* ---------- ficha da pessoa ---------- */

function abrirPessoa(id, preset = {}) {
  const existente = id ? pessoaDe(id) : null;
  const p = existente ? { ...existente } : {
    id: uid('p'), nome: '', eixo_id: preset.eixo_id || (dados.eixos[0] && dados.eixos[0].id) || null,
    superior_id: null, papel: 'equipe', formacao: '', experiencia: '', bolsa: '',
  };
  if (!existente && preset.eixo_id) {
    const ref = dados.pessoas.find((x) => x.eixo_id === preset.eixo_id && x.papel === 'referencia');
    p.superior_id = ref ? ref.id : null;
  }
  const eixo = eixoDe(p.eixo_id);

  const formacao = h('textarea', { rows: 3, placeholder: 'Ex.: Graduação em Saúde Coletiva (UnB); mestrado em…' });
  formacao.value = p.formacao || '';
  const experiencia = h('textarea', { rows: 4, placeholder: 'Atuação, projetos e áreas de experiência' });
  experiencia.value = p.experiencia || '';
  const bolsa = controleBolsa(p);
  const nome = h('input', { type: 'text', value: p.nome || '', required: true, placeholder: 'Nome' });
  const selEixo = seletorEixo(p.eixo_id);
  const selPapel = h('select', {},
    h('option', { value: 'referencia', selected: p.papel === 'referencia' }, 'Referência do eixo'),
    h('option', { value: 'equipe', selected: p.papel !== 'referencia' }, 'Equipe'));
  const selSuperior = h('select', {});
  const preencherSuperior = () => {
    const proibidos = descendentes(p.id);
    proibidos.add(p.id);
    const atual = selSuperior.value || p.superior_id || '';
    selSuperior.replaceChildren(h('option', { value: '' }, '— ninguém (ligado direto ao eixo)'),
      ...dados.pessoas.filter((x) => x.eixo_id === selEixo.value && !proibidos.has(x.id))
        .map((x) => h('option', { value: x.id, selected: x.id === atual }, x.nome)));
  };
  preencherSuperior();
  selEixo.addEventListener('change', () => { selSuperior.value = ''; preencherSuperior(); });

  const corpo = h('div', { class: 'ficha' },
    h('div', { class: 'secao destaque' },
      h('h3', { text: 'Ficha' }),
      campo('Formação', formacao),
      campo('Experiência', experiencia),
      bolsa.el),
    h('div', { class: 'secao' },
      h('h3', { text: 'Posição no organograma' }),
      h('div', { class: 'grade-2' },
        campo('Nome', nome),
        campo('Eixo', selEixo),
        campo('Responde a', selSuperior, 'Define o subnível no mapa'),
        campo('Papel', selPapel))),
    existente ? secaoConexoes('pessoa', p.id) : h('p', { class: 'sutil', text: 'Salve a pessoa para poder adicionar conexões.' }));

  const salvar = async () => {
    if (!nome.value.trim()) { aviso('Informe o nome.', 'erro'); nome.focus(); return; }
    const linha = {
      id: p.id, nome: nome.value.trim(), eixo_id: selEixo.value || null,
      superior_id: selSuperior.value || null, papel: selPapel.value,
      formacao: formacao.value, experiencia: experiencia.value, bolsa: '',
    };
    try { linha.bolsa = await bolsa.valorParaSalvar(); } catch (e) { return; }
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
    subtitulo: eixo ? `${p.papel === 'referencia' ? 'Referência' : 'Equipe'} · ${eixo.nome}` : null,
    cor: eixo ? eixo.cor : null,
    nomeIcone: eixo ? eixo.icone : null,
    corpo,
    rodape: [
      existente ? h('button', { type: 'button', class: 'btn btn-perigo', onclick: excluir }, 'Excluir') : null,
      h('span', { class: 'espaco' }),
      h('button', { type: 'button', class: 'btn', onclick: () => m.fechar() }, 'Cancelar'),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: salvar }, existente ? 'Salvar ficha' : 'Adicionar pessoa'),
    ],
  });
  if (!existente) nome.focus();
}

/* ---------- janela do eixo ---------- */

function arvoreEquipe(eixoId) {
  const membros = dados.pessoas.filter((p) => p.eixo_id === eixoId);
  const ids = new Set(membros.map((p) => p.id));
  const ordenar = (l) => l.sort((a, b) => (a.papel === 'referencia' ? -1 : 0) - (b.papel === 'referencia' ? -1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const visit = new Set();
  const ramo = (lista) => h('ul', { class: 'arvore' }, ordenar(lista).filter((p) => !visit.has(p.id)).map((p) => {
    visit.add(p.id);
    const filhos = membros.filter((x) => x.superior_id === p.id && x.id !== p.id);
    return h('li', {},
      h('button', { type: 'button', class: `pessoa-btn${p.papel === 'referencia' ? ' ref' : ''}`, onclick: () => abrirPessoa(p.id) },
        p.nome, p.papel === 'referencia' ? h('small', { text: 'referência' }) : null),
      filhos.length ? ramo(filhos) : null);
  }));
  const raizes = membros.filter((p) => !p.superior_id || !ids.has(p.superior_id));
  return membros.length ? ramo(raizes) : h('p', { class: 'vazio', text: 'Nenhuma pessoa neste eixo.' });
}

function abrirEixo(id) {
  const e = eixoDe(id);
  if (!e) return;
  const nome = h('input', { type: 'text', value: e.nome });
  const descritivo = h('textarea', { rows: 5, placeholder: 'O que este eixo faz, objetivos e forma de atuação' });
  descritivo.value = e.descritivo || '';
  const projetos = h('textarea', { rows: 4, placeholder: 'Um projeto por linha' });
  projetos.value = e.projetos || '';
  const etapas = dados.fluxo_etapas.filter((f) => f.eixo_ids.includes(e.id));
  const ordemEtapa = (f) => dados.fluxo_etapas.indexOf(f) + 1;
  const listaProjetos = (e.projetos || '').split('\n').map((x) => x.trim()).filter(Boolean);

  const corpo = h('div', { class: 'ficha' },
    h('div', { class: 'secao destaque' },
      h('h3', { text: 'Informações' }),
      campo('Descritivo', descritivo),
      listaProjetos.length ? h('div', { class: 'chips' }, listaProjetos.map((t) => h('span', { class: 'chip', style: `--cor:${e.cor}` }, t))) : null,
      campo('Projetos', projetos, 'Um projeto por linha')),
    h('div', { class: 'secao' },
      h('div', { class: 'secao-cab' }, h('h3', { text: 'Equipe' }),
        h('button', { type: 'button', class: 'btn btn-peq', onclick: () => abrirPessoa(null, { eixo_id: e.id }) }, '+ Pessoa neste eixo')),
      arvoreEquipe(e.id)),
    h('div', { class: 'secao' },
      h('h3', { text: 'No fluxo metodológico' }),
      etapas.length ? h('div', { class: 'chips' }, etapas.map((f) => h('span', { class: 'chip neutro' }, `Etapa ${ordemEtapa(f)} · ${f.titulo}`)))
        : h('p', { class: 'vazio', text: 'Este eixo ainda não está em nenhuma etapa.' })),
    secaoConexoes('eixo', e.id),
    h('details', { class: 'secao mais' }, h('summary', {}, 'Renomear eixo'), campo('Nome do eixo', nome)));

  const m = modal({
    titulo: e.nome, subtitulo: 'Eixo', cor: e.cor, nomeIcone: e.icone, corpo, largo: true,
    rodape: [
      h('span', { class: 'espaco' }),
      h('button', { type: 'button', class: 'btn', onclick: () => m.fechar() }, 'Fechar'),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
        if (!nome.value.trim()) { aviso('Informe o nome do eixo.', 'erro'); return; }
        if (await salvarEAtualizar(() => store.salvar('eixos', { ...e, nome: nome.value.trim(), descritivo: descritivo.value, projetos: projetos.value }), 'Eixo salvo')) m.fechar();
      } }, 'Salvar eixo'),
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
        h('p', { class: 'sutil', text: 'Ligue dois eixos, duas pessoas ou uma pessoa a um eixo.' }),
        h('div', { class: 'con-nova tres' }, a, h('span', { class: 'con-seta', text: '↔' }), b),
        h('div', { class: 'con-nova' }, desc,
          h('button', { type: 'button', class: 'btn btn-primario btn-peq', onclick: async () => { if (await criarConexao(a.value, b.value, desc.value)) desenhar(); } }, '+ Criar conexão'))),
      h('div', { class: 'secao' },
        h('h3', { text: `Entre eixos (${entreEixos.length})` }),
        entreEixos.length ? h('ul', { class: 'con-lista' }, entreEixos.map((c) => linhaConexao(c, null))) : h('p', { class: 'vazio', text: 'Nenhuma.' })),
      h('div', { class: 'secao' },
        h('h3', { text: `Envolvendo pessoas (${comPessoas.length})` }),
        comPessoas.length ? h('ul', { class: 'con-lista' }, comPessoas.map((c) => linhaConexao(c, null))) : h('p', { class: 'vazio', text: 'Nenhuma.' })));
  };
  desenhar();
  modal({ titulo: 'Conexões', subtitulo: 'Entre eixos e entre pessoas', nomeIcone: 'link', corpo, largo: true });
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
      const eixos = h('div', { class: 'chips seletor', role: 'group', 'aria-label': `Eixos da etapa ${i + 1}` }, dados.eixos.map((e) => {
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
    h('p', { class: 'sutil', text: 'Defina a ordem das etapas e quais eixos atuam em cada uma. O fluxo aparece acima do mapa, separado das conexões.' }),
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

/* ---------- usuários autorizados ---------- */

async function abrirUsuarios() {
  const corpo = h('div', { class: 'ficha' });
  const desenhar = async () => {
    let lista = [];
    try { lista = await store.listarUsuarios(); } catch (e) { erro(e); }
    const email = h('input', { type: 'email', placeholder: 'email@exemplo.org', 'aria-label': 'E-mail a autorizar' });
    const admin = h('input', { type: 'checkbox' });
    corpo.replaceChildren(
      h('div', { class: 'secao destaque' },
        h('h3', { text: 'Autorizar novo e-mail' }),
        h('div', { class: 'con-nova' }, email,
          h('label', { class: 'check' }, admin, h('span', { text: 'Administrador' })),
          h('button', { type: 'button', class: 'btn btn-primario btn-peq', onclick: async () => {
            if (!email.value.includes('@')) { aviso('Informe um e-mail válido.', 'erro'); return; }
            try { await store.adicionarUsuario(email.value, admin.checked); aviso('E-mail autorizado'); desenhar(); } catch (e) { erro(e); }
          } }, '+ Autorizar')),
        h('p', { class: 'sutil', text: 'A pessoa entra com o próprio e-mail e recebe um link de acesso.' })),
      h('div', { class: 'secao' },
        h('h3', { text: `Pessoas autorizadas (${lista.length})` }),
        h('ul', { class: 'con-lista' }, lista.map((u) => h('li', { class: 'con-linha' },
          h('span', { class: 'con-nome' }, u.email, u.admin ? h('small', { class: 'selo', text: 'admin' }) : null),
          (usuario && u.email === (usuario.email || '').toLowerCase()) ? h('small', { class: 'sutil', text: 'você' })
            : h('button', { type: 'button', class: 'btn-icone perigo', 'aria-label': `Remover ${u.email}`, html: icone('lixo', 16), onclick: async () => {
              if (!confirm(`Remover o acesso de ${u.email}?`)) return;
              try { await store.removerUsuario(u.email); aviso('Acesso removido'); desenhar(); } catch (e) { erro(e); }
            } }))))));
  };
  modal({ titulo: 'Usuários autorizados', nomeIcone: 'usuarios', corpo });
  await desenhar();
}

iniciar();
