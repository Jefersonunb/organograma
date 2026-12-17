// Camada de dados: Supabase (produção) ou navegador (modo demonstração).

const DEMO_KEY = 'picaps-eixos-demo-v1';
export const TABELAS = ['eixos', 'pessoas', 'conexoes', 'fluxo_etapas'];
// Fase 2: só existem quando a migração foi aplicada; sem elas o app segue como antes.
export const EXTRAS = ['projetos', 'marcos', 'produtos', 'arquivos', 'competencias'];

const clone = (o) => JSON.parse(JSON.stringify(o));

// Mensagens do banco em português simples
function amigavel(error) {
  if (error.code === '42501' || /row-level security/i.test(error.message || '')) {
    return new Error('Você não tem permissão para esta alteração. Ela cabe à referência da linha ou à coordenação.');
  }
  if (error.code === 'P0001') return new Error(error.message);
  return error;
}

export async function criarStore(config, seed) {
  if (config && config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    const sb = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' },
    });
    return new SupabaseStore(sb);
  }
  return new LocalStore(seed);
}

class LocalStore {
  constructor(seed) {
    this.demo = true;
    this.seed = seed;
  }
  _ler() {
    let d = null;
    try {
      const s = localStorage.getItem(DEMO_KEY);
      if (s) d = JSON.parse(s);
    } catch (e) { /* armazenamento indisponível */ }
    d = d || clone(this.seed);
    [...TABELAS, ...EXTRAS].forEach((t) => { if (!Array.isArray(d[t])) d[t] = []; });
    return d;
  }
  _gravar(d) {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch (e) { /* ignora */ }
  }
  async usuario() { return { email: 'modo demonstração' }; }
  async entrar() {}
  async sair() {}
  aoMudarLogin() {}
  async acesso() { return { autorizado: true, admin: true, gestor: true, perfil: 'admin', linhas: [], privacidade_ciente_em: 'demo' }; }
  async modoAcesso() { return null; }
  async registrarCiencia() {}
  async listarAuditoria() { return []; }
  async salvarUsuario() { throw new Error('Disponível quando o Supabase estiver configurado.'); }
  async enviarArquivo() { throw new Error('Envio de arquivos disponível quando o Supabase estiver configurado. Use um link.'); }
  async linkArquivo() { return null; }
  async removerArquivoGuardado() {}
  async unificarCompetencia(de, para) {
    const d = this._ler();
    const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    let n = 0;
    d.pessoas.forEach((p) => {
      const lista = p.competencias || [];
      const niv = p.competencias_nivel || {};
      if (!lista.some((c) => igual(c, de)) && !Object.keys(niv).some((k) => igual(k, de))) return;
      const vistas = new Set();
      p.competencias = lista.map((c) => (igual(c, de) ? para : c.trim())).filter((c) => !vistas.has(c.toLowerCase()) && vistas.add(c.toLowerCase()));
      const novo = {};
      Object.entries(niv).forEach(([k, v]) => { const kk = igual(k, de) ? para : k; novo[kk] = Math.max(novo[kk] || 0, v); });
      p.competencias_nivel = novo;
      n += 1;
    });
    const voc = d.competencias || [];
    if (voc.some((c) => igual(c.nome, para))) d.competencias = voc.filter((c) => !igual(c.nome, de) || igual(c.nome, para));
    else {
      const c = voc.find((x) => igual(x.nome, de));
      if (c) c.nome = para; else voc.push({ id: `comp-${Date.now().toString(36)}`, nome: para, area: '', descricao: '' });
      d.competencias = voc;
    }
    this._gravar(d);
    return n;
  }
  async carregar() { return this._ler(); }
  async salvar(tabela, linha) {
    const d = this._ler();
    const i = d[tabela].findIndex((r) => r.id === linha.id);
    if (i >= 0) d[tabela][i] = { ...d[tabela][i], ...linha };
    else d[tabela].push(linha);
    this._gravar(d);
    return linha;
  }
  async criar(tabela, linha) {
    const d = this._ler();
    if (d[tabela].some((r) => r.id === linha.id)) throw new Error('Esse registro já existe.');
    d[tabela].push(linha);
    this._gravar(d);
    return linha;
  }
  async excluir(tabela, id) {
    const d = this._ler();
    d[tabela] = d[tabela].filter((r) => r.id !== id);
    this._gravar(d);
  }
  async restaurar() {
    try { localStorage.removeItem(DEMO_KEY); } catch (e) { /* ignora */ }
  }
  async listarUsuarios() { return []; }
  async adicionarUsuario() { throw new Error('Disponível quando o Supabase estiver configurado.'); }
  async removerUsuario() { throw new Error('Disponível quando o Supabase estiver configurado.'); }
  observar() {}
}

class SupabaseStore {
  constructor(sb) {
    this.demo = false;
    this.sb = sb;
  }
  async usuario() {
    const { data } = await this.sb.auth.getSession();
    return data.session ? data.session.user : null;
  }
  async entrar(email) {
    const { error } = await this.sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: true },
    });
    if (error) throw error;
  }
  async sair() { await this.sb.auth.signOut(); }
  aoMudarLogin(cb) {
    this.sb.auth.onAuthStateChange((_evento, sessao) => cb(sessao ? sessao.user : null));
  }
  // 'perfis' quando o banco já tem login e perfis por linha (Fase 1); null = regra antiga
  async modoAcesso() {
    const { data, error } = await this.sb.rpc('modo_acesso');
    this.modo = error ? null : data;
    return this.modo;
  }
  async acesso() {
    const perfil = await this.sb.rpc('meu_perfil');
    if (!perfil.error && perfil.data) {
      const d = perfil.data;
      return {
        autorizado: !!d.autorizado, admin: !!d.admin, gestor: !!d.gestor, perfil: d.perfil || null,
        linhas: d.linhas || [], pessoa_id: d.pessoa_id || null, nome: d.nome || '',
        privacidade_ciente_em: d.privacidade_ciente_em || null,
      };
    }
    const { data, error } = await this.sb.rpc('meu_acesso');
    if (error) throw error;
    const linha = Array.isArray(data) ? data[0] : data;
    const admin = !!(linha && linha.admin);
    return { autorizado: !!(linha && linha.autorizado), admin, gestor: admin, perfil: admin ? 'admin' : 'coordenacao', linhas: [], privacidade_ciente_em: 'antigo' };
  }
  async registrarCiencia() {
    const { error } = await this.sb.rpc('registrar_ciencia_privacidade');
    if (error) throw error;
  }
  async listarAuditoria({ eixoId = null, limite = 200 } = {}) {
    let q = this.sb.from('auditoria').select('*').order('quando', { ascending: false }).limit(limite);
    if (eixoId) q = q.eq('eixo_id', eixoId);
    const { data, error } = await q;
    if (error) throw error;
    return data;
  }
  async salvarUsuario(u) {
    const { error } = await this.sb.from('autorizados').upsert({
      email: u.email.trim().toLowerCase(), nome: u.nome || '', perfil: u.perfil,
      linhas: u.perfil === 'referencia' ? (u.linhas || []) : [], pessoa_id: u.pessoa_id || null,
    });
    if (error) throw error;
  }
  async carregar() {
    const res = await Promise.all(TABELAS.map((t) => this.sb.from(t).select('*')));
    const dados = {};
    res.forEach((r, i) => {
      if (r.error) throw r.error;
      dados[TABELAS[i]] = r.data;
    });
    // As tabelas da Fase 2 dependem da Fase 1 (perfis): sem ela, nem pergunta por elas.
    const extras = this.modo === 'perfis' ? await Promise.all(EXTRAS.map((t) => this.sb.from(t).select('*'))) : [];
    EXTRAS.forEach((t, i) => { dados[t] = extras[i] && !extras[i].error ? extras[i].data : null; }); // null = ainda não existe
    return dados;
  }
  async enviarArquivo(eixoId, arquivo) {
    const limpo = arquivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
    const caminho = `${eixoId}/${Date.now().toString(36)}-${limpo}`;
    const { error } = await this.sb.storage.from('arquivos').upload(caminho, arquivo, { contentType: arquivo.type || undefined });
    if (error) throw amigavel(error);
    return caminho;
  }
  async linkArquivo(caminho) {
    const { data, error } = await this.sb.storage.from('arquivos').createSignedUrl(caminho, 300);
    if (error) throw amigavel(error);
    return data.signedUrl;
  }
  async removerArquivoGuardado(caminho) {
    const { error } = await this.sb.storage.from('arquivos').remove([caminho]);
    if (error) throw amigavel(error);
  }
  async unificarCompetencia(de, para) {
    const { data, error } = await this.sb.rpc('unificar_competencia', { de, para });
    if (error) throw amigavel(error);
    return data;
  }
  // Atualiza se existir; senão inclui. (upsert exigiria permissão de inclusão até para editar.)
  async salvar(tabela, linha) {
    const { data, error } = await this.sb.from(tabela).update(linha).eq('id', linha.id).select();
    if (error) throw amigavel(error);
    if (data && data.length) return data[0];
    return this.criar(tabela, linha);
  }
  async criar(tabela, linha) {
    const { data, error } = await this.sb.from(tabela).insert(linha).select().single();
    if (error) throw error.code === '23505' ? new Error('Esse registro já existe.') : amigavel(error);
    return data;
  }
  async excluir(tabela, id) {
    const { data, error } = await this.sb.from(tabela).delete().eq('id', id).select('id');
    if (error) throw amigavel(error);
    if (!data || !data.length) throw new Error('Você não tem permissão para excluir este item.');
  }
  async restaurar() {}
  async listarUsuarios() {
    const { data, error } = await this.sb.from('autorizados').select('*').order('email');
    if (error) throw error;
    return data;
  }
  async adicionarUsuario(email, admin) {
    const { error } = await this.sb.from('autorizados').upsert({ email: email.trim().toLowerCase(), admin: !!admin });
    if (error) throw error;
  }
  async removerUsuario(email) {
    const { error } = await this.sb.from('autorizados').delete().eq('email', email);
    if (error) throw error;
  }
  observar(cb) {
    const canal = this.sb.channel('mudancas-eixos');
    [...TABELAS, ...EXTRAS].forEach((t) => canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => cb()));
    canal.subscribe();
  }
}
