const CACHE = 'gym-cache-v1';
const assets = [
  './',
  './index.html',
  './app.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.svg',
  './icons/icon-512.svg'
];
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(c=>c.addAll(assets)));
});
self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', event => {
  const req = event.request;
  // network-first for navigation, cache-first for other assets
  if(req.mode === 'navigate'){
    event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(req).then(res=>res || fetch(req).then(fetchRes=>{ return caches.open(CACHE).then(cache=>{ cache.put(req, fetchRes.clone()); return fetchRes; }); } ).catch(()=>{})));
});