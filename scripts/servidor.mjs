// Servidor local do Organograma: entrega os arquivos sem cache e recarrega
// a página sozinho quando algum arquivo muda (edição sua ou atualização vinda do GitHub).
// Uso: node scripts/servidor.mjs [porta]   (padrão 3000)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.argv[2] || process.env.PORTA || 3000);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8',
};
const IGNORAR = /(^|[\\/])(\.git|node_modules|\.dev|supabase[\\/]\.temp|supabase[\\/]\.branches)([\\/]|$)/;
const RECARGA = '<script>(()=>{const f=()=>{const e=new EventSource("/__recarregar");' +
  'e.onmessage=()=>location.reload();e.onerror=()=>{e.close();setTimeout(f,2000)}};f()})()</script>';

const ouvintes = new Set();

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/__recarregar') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': ok\n\n');
    ouvintes.add(res);
    req.on('close', () => ouvintes.delete(res));
    return;
  }
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const arq = path.join(RAIZ, rel);
  if (!arq.startsWith(RAIZ + path.sep) || IGNORAR.test(path.relative(RAIZ, arq))) {
    res.writeHead(403).end('Proibido');
    return;
  }
  fs.readFile(arq, (erro, dados) => {
    if (erro) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado'); return; }
    const ext = path.extname(arq).toLowerCase();
    if (ext === '.html') dados = Buffer.from(dados.toString('utf8').replace('</body>', RECARGA + '</body>'));
    res.writeHead(200, { 'Content-Type': TIPOS[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(dados);
  });
}).listen(PORTA, '0.0.0.0', () => {
  console.log(`Organograma local em http://localhost:${PORTA}`);
});

let espera = null;
fs.watch(RAIZ, { recursive: true }, (_evento, nome) => {
  if (!nome || IGNORAR.test(nome)) return;
  clearTimeout(espera);
  espera = setTimeout(() => {
    console.log(`[${new Date().toLocaleTimeString('pt-BR')}] mudou: ${nome} → recarregando navegadores`);
    for (const r of ouvintes) r.write('data: recarregar\n\n');
  }, 300);
});
