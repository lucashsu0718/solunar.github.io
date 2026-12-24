/* 離線用：網頁先抓新的，抓不到才用存好的；樣式與程式的網址帶版本號，存過就直接用。這個檔由 src/build.py 產生。 */
const NAME = 'solunar-200c7bebff', FILES = ["./", "./ch4/", "assets/style.css?v=fe267480", "assets/ming.woff2?v=6d1ff0ba", "assets/sims.js?v=cf137cb0", "assets/moon.js?v=1abd2c06", "assets/app.js?v=72a857d1", "assets/tides-sans.woff2?v=0c9c1d58", "assets/tides-tc.woff2?v=3b34866b", "assets/tides.css?v=681d5a79", "assets/sims4.js?v=06a3b72a", "assets/tides.js?v=5f231acf", "assets/moon.webp", "assets/phases.webp", "assets/icon.svg", "assets/licenses.txt", "assets/earth.webp", "assets/earth-h.webp", "manifest.webmanifest"];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('solunar-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const key = r.mode === 'navigate' ? u.origin + u.pathname.replace(/index\.html$/, '') : r;      /* 每一章的網頁各存各的，不管網址後面帶什麼 */
  const store = res => { if (res.ok) { const copy = res.clone(); caches.open(NAME).then(c => c.put(key, copy)) } return res };
  if (r.mode === 'navigate') e.respondWith(fetch(r).then(store).catch(() => caches.match(key).then(hit => hit || caches.match('./'))));
  else e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(store)));
});
