/* Service worker: guarda o app e os dados já abertos para funcionar sem internet. */
const VERSAO = 'eb-v1';
const BASE = ['./', 'index.html', 'css/estilo.css', 'js/app.js', 'manifest.webmanifest', 'icons/icon.svg',
  'data/livros.json', 'data/conteudo/devocionais.json', 'data/conteudo/doutrinas.json', 'data/conteudo/contexto.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Rede primeiro para o próprio app (pega atualizações); cache como reserva sem internet.
// Mapas e fontes externas: cache primeiro.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const externo = url.origin !== location.origin;
  if (externo && !/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|basemaps\.cartocdn\.com/.test(url.host)) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    if (externo) {
      const salvo = await cache.match(req);
      if (salvo) return salvo;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
      return r;
    }
    try {
      const r = await fetch(req);
      if (r.ok) cache.put(req, r.clone());
      return r;
    } catch {
      return (await cache.match(req)) || (await cache.match('index.html'));
    }
  })());
});
