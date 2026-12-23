/* Offline shell. Collection data lives in IndexedDB and never touches the cache.
   Pages, code and data go to the network first so an update shows on the next
   open; slab photos, fonts and the 3D library never change, so cache wins. */
const CACHE = 'majmoua-v25';
const SHELL = [
  './', './index.html', './slabs.css', './slabs.js', './stage.js', './sealed.html', './sealed.js', './boxes.js', './vendor/three.min.js',
  './data/slabs.json', './data/prices.json', './data/coming.json', './data/sealed.json', './data/singles.json',
  './fonts/alexandria-latin.woff2', './fonts/alexandria-arabic.woff2', './fonts/rakkas-arabic.woff2',
  './cards.html', './app.js', './manifest.json', './icon-192.png', './icon-512.png',
  'https://cdn.tailwindcss.com'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Never cache scan or price calls.
  if (url.hostname.includes('workers.dev') || url.hostname.includes('pokemontcg.io')) return;

  const ours = url.origin === location.origin;
  if (!ours && !url.hostname.includes('fonts.') && !url.hostname.includes('cdn.tailwindcss')) return;

  const keep = res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  };
  const still = /\/(slabs|fonts|vendor)\//.test(url.pathname) || !ours;
  e.respondWith(still
    ? caches.match(e.request).then(hit => hit || fetch(e.request).then(keep))
    : fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
