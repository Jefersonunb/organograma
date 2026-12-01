// Camada de dados: Supabase (produção) ou navegador (modo demonstração).

const DEMO_KEY = 'picaps-eixos-demo-v1';
export const TABELAS = ['eixos', 'pessoas', 'conexoes', 'fluxo_etapas', 'cofre'];

const clone = (o) => JSON.parse(JSON.stringify(o));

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
    TABELAS.forEach((t) => { if (!Array.isArray(d[t])) d[t] = []; });
    return d;
  }
  _gravar(d) {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch (e) { /* ignora */ }
  }
  async usuario() { return { email: 'modo demonstração' }; }
  async entrar() {}
  async sair() {}
  aoMudarLogin() {}
  async acesso() { return { autorizado: true, admin: true }; }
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
  async acesso() {
    const { data, error } = await this.sb.rpc('meu_acesso');
    if (error) throw error;
    const linha = Array.isArray(data) ? data[0] : data;
    return { autorizado: !!(linha && linha.autorizado), admin: !!(linha && linha.admin) };
  }
  async carregar() {
    const res = await Promise.all(TABELAS.map((t) => this.sb.from(t).select('*')));
    const dados = {};
    res.forEach((r, i) => {
      if (r.error) throw r.error;
      dados[TABELAS[i]] = r.data;
    });
    return dados;
  }
  async salvar(tabela, linha) {
    const { data, error } = await this.sb.from(tabela).upsert(linha).select().single();
    if (error) throw error;
    return data;
  }
  async criar(tabela, linha) {
    const { data, error } = await this.sb.from(tabela).insert(linha).select().single();
    if (error) throw new Error(error.code === '23505' ? 'Esse registro já existe.' : error.message);
    return data;
  }
  async excluir(tabela, id) {
    const { error } = await this.sb.from(tabela).delete().eq('id', id);
    if (error) throw error;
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
    TABELAS.forEach((t) => canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => cb()));
    canal.subscribe();
  }
}
