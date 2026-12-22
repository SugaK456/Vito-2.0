/* Vito 2.0 — service worker.
   Salva il gioco sul telefono: dopo la prima apertura funziona anche senza internet.
   La pagina viene presa prima dalla rete, così ogni aggiornamento caricato su GitHub arriva subito. */
const CACHE = 'vito-2-0-v1';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const SCOPE = new URL('./', self.location).href;
const OWN = new Set(FILES.map(f => new URL(f, SCOPE).href));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('vito-2-0-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const page = url.origin === location.origin && (url.href.split(/[?#]/)[0] === SCOPE || url.href.split(/[?#]/)[0] === SCOPE + 'index.html');

  // la pagina del gioco: rete prima, copia salvata se offline
  if (req.mode === 'navigate' && page) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }

  // icone, manifest e font: copia salvata subito, aggiornata in background
  const font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!font && !OWN.has(url.href)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
