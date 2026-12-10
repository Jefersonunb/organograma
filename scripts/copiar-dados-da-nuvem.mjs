// Copia os dados da nuvem (Supabase do site publicado) para o Supabase LOCAL.
// Só lê da nuvem; só escreve no banco local. Linhas, pessoas, conexões e fluxo ficam
// iguais aos da nuvem. Projetos, prazos, produtos e arquivos (Fase 2) são copiados se a
// nuvem já os tiver; se não, os do banco local são mantidos.
// Uso (dentro do container): npm run copiar-dados
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const TABELAS = ['eixos', 'pessoas', 'conexoes', 'fluxo_etapas'];
const EXTRAS = ['projetos', 'produtos', 'marcos', 'arquivos'];

const cfg = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const NUVEM_URL = (cfg.match(/SUPABASE_URL:\s*'([^']+)'/) || [])[1];
const NUVEM_CHAVE = (cfg.match(/SUPABASE_ANON_KEY:\s*'([^']+)'/) || [])[1];
if (!NUVEM_URL || !NUVEM_CHAVE) throw new Error('config.js sem SUPABASE_URL/SUPABASE_ANON_KEY');

const env = Object.fromEntries(
  execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8' })
    .split('\n').map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const LOCAL_URL = env.API_URL;
const LOCAL_CHAVE = env.SERVICE_ROLE_KEY || env.SECRET_KEY;
if (!LOCAL_URL || !LOCAL_CHAVE) throw new Error('Supabase local não está rodando (npx supabase start).');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(LOCAL_URL)) throw new Error(`Destino não é local: ${LOCAL_URL}`);

const cab = (chave) => ({ apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' });
async function pedir(url, opcoes) {
  const r = await fetch(url, opcoes);
  if (!r.ok) throw new Error(`${opcoes?.method || 'GET'} ${url} → ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}
async function ler(base, chave, t) {
  const r = await fetch(`${base}/rest/v1/${t}?select=*`, { headers: cab(chave) });
  return r.ok ? r.json() : null; // null: a tabela não existe (ou não é legível) ali
}
const local = (t, q = '') => `${LOCAL_URL}/rest/v1/${t}${q}`;
const lista = (ids) => `(${ids.map((x) => `"${String(x).replace(/"/g, '\\"')}"`).join(',')})`;

const nuvem = {};
for (const t of [...TABELAS, ...EXTRAS]) nuvem[t] = await ler(NUVEM_URL, NUVEM_CHAVE, t);
for (const t of TABELAS) if (!nuvem[t]) throw new Error(`Não consegui ler "${t}" da nuvem.`);

// conexões e fluxo: substituídos por completo
for (const t of ['conexoes', 'fluxo_etapas']) await pedir(local(t, '?id=not.is.null'), { method: 'DELETE', headers: cab(LOCAL_CHAVE) });
// linhas e pessoas: atualizados sem apagar (preserva projetos/produtos locais ligados a eles)
for (const t of ['eixos', 'pessoas']) {
  if (nuvem[t].length) {
    await pedir(local(t, '?on_conflict=id'), { method: 'POST', headers: { ...cab(LOCAL_CHAVE), Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(nuvem[t]) });
  }
}
const idsPessoas = nuvem.pessoas.map((x) => x.id);
const idsEixos = nuvem.eixos.map((x) => x.id);
await pedir(local('pessoas', idsPessoas.length ? `?id=not.in.${lista(idsPessoas)}` : '?id=not.is.null'), { method: 'DELETE', headers: cab(LOCAL_CHAVE) });
await pedir(local('eixos', idsEixos.length ? `?id=not.in.${lista(idsEixos)}` : '?id=not.is.null'), { method: 'DELETE', headers: cab(LOCAL_CHAVE) });
for (const t of ['conexoes', 'fluxo_etapas']) {
  if (nuvem[t].length) await pedir(local(t), { method: 'POST', headers: { ...cab(LOCAL_CHAVE), Prefer: 'return=minimal' }, body: JSON.stringify(nuvem[t]) });
}

// Fase 2
const resumo = [];
const localTem = {};
for (const t of EXTRAS) localTem[t] = (await ler(LOCAL_URL, LOCAL_CHAVE, t)) !== null;
for (const t of EXTRAS) {
  if (!localTem[t]) continue;
  if (nuvem[t]) {
    await pedir(local(t, '?id=not.is.null'), { method: 'DELETE', headers: cab(LOCAL_CHAVE) });
    if (nuvem[t].length) await pedir(local(t), { method: 'POST', headers: { ...cab(LOCAL_CHAVE), Prefer: 'return=minimal' }, body: JSON.stringify(nuvem[t]) });
    resumo.push(`${t} ${nuvem[t].length}`);
  } else if (t === 'produtos') {
    // a nuvem ainda guarda os produtos como texto na linha: cria os que faltarem
    const existentes = new Set(((await ler(LOCAL_URL, LOCAL_CHAVE, 'produtos')) || []).map((x) => `${x.eixo_id}|${x.nome}`));
    const novos = [];
    nuvem.eixos.forEach((e) => (e.projetos || '').split('\n').map((x) => x.trim()).filter(Boolean).forEach((nome, i) => {
      if (!existentes.has(`${e.id}|${nome}`)) novos.push({ id: `prod-${e.id}-${Date.now().toString(36)}-${i}`, eixo_id: e.id, nome, ordem: i + 1 });
    }));
    if (novos.length) await pedir(local('produtos'), { method: 'POST', headers: { ...cab(LOCAL_CHAVE), Prefer: 'return=minimal' }, body: JSON.stringify(novos) });
    resumo.push(`produtos +${novos.length} (do texto das linhas)`);
  } else {
    resumo.push(`${t} mantidos`);
  }
}
console.log('Dados copiados da nuvem para o banco local:',
  TABELAS.map((t) => `${t} ${nuvem[t].length}`).concat(resumo).join(' · '));
