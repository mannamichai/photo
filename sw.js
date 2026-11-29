// アプリ本体を端末に保存してオフラインでも開けるようにする(写真は扱わない)
const CACHE = 'shorei-app-v4';
const FILES = ['./', 'index.html', 'style.css', 'hero.svg','config.js', 'db.js', 'drive.js', 'guides.js', 'camera.js', 'compare.js', 'sns.js', 'app.js','manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('shorei-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// ネットにつながるときは最新版を使い、だめなら保存分を使う
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
