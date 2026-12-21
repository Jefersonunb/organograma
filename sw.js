// Service worker da PICAPS · Organograma.
// Torna o site instalável e abre a casca do aplicativo mesmo sem rede.
// Os dados (Supabase) nunca passam por aqui: sempre vêm da rede, com as regras de acesso do banco.
const VERSAO = 'picaps-v4';
const CASCA = [
  './', 'index.html', 'config.js', 'css/estilo.css', 'js/app.js', 'js/store.js', 'js/icones.js', 'js/dicas.js', 'data/seed.js',
  'manifest.webmanifest', 'assets/logo-picaps.png', 'assets/icones/icone-192.png', 'assets/icones/icone-512.png',
  'assets/icones/favicon-48.png',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Rede primeiro (as atualizações aparecem na hora); a cópia guardada só entra quando não há conexão.
self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase, fontes e bibliotecas: direto da rede
  ev.respondWith((async () => {
    try {
      const resp = await fetch(req);
      if (resp.ok && resp.type === 'basic') {
        const copia = resp.clone();
        caches.open(VERSAO).then((c) => c.put(req, copia)).catch(() => {});
      }
      return resp;
    } catch (e) {
      const guardada = await caches.match(req, { ignoreSearch: true });
      if (guardada) return guardada;
      if (req.mode === 'navigate') {
        const inicio = await caches.match('index.html');
        if (inicio) return inicio;
      }
      throw e;
    }
  })());
});
