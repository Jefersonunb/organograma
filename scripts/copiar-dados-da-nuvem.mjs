// Copia os dados da nuvem (Supabase do site publicado) para o Supabase LOCAL.
// Só lê da nuvem; só escreve no banco local. Os dados locais são substituídos.
// Uso (dentro do container): npm run copiar-dados
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const TABELAS = ['eixos', 'pessoas', 'conexoes', 'fluxo_etapas'];

// Nuvem: endereço e chave pública (anon) que já estão em config.js
const cfg = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const NUVEM_URL = (cfg.match(/SUPABASE_URL:\s*'([^']+)'/) || [])[1];
const NUVEM_CHAVE = (cfg.match(/SUPABASE_ANON_KEY:\s*'([^']+)'/) || [])[1];
if (!NUVEM_URL || !NUVEM_CHAVE) throw new Error('config.js sem SUPABASE_URL/SUPABASE_ANON_KEY');

// Local: lido do próprio Supabase local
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

const dados = {};
for (const t of TABELAS) {
  dados[t] = await pedir(`${NUVEM_URL}/rest/v1/${t}?select=*`, { headers: cab(NUVEM_CHAVE) });
}

for (const t of [...TABELAS].reverse()) {
  await pedir(`${LOCAL_URL}/rest/v1/${t}?id=not.is.null`, { method: 'DELETE', headers: cab(LOCAL_CHAVE) });
}
for (const t of TABELAS) {
  if (!dados[t].length) continue;
  await pedir(`${LOCAL_URL}/rest/v1/${t}`, {
    method: 'POST', headers: { ...cab(LOCAL_CHAVE), Prefer: 'return=minimal' }, body: JSON.stringify(dados[t]),
  });
}
console.log('Dados copiados da nuvem para o banco local:',
  TABELAS.map((t) => `${t} ${dados[t].length}`).join(' · '));
