/* 離線用：網頁先抓新的，抓不到才用存好的；樣式與程式的網址帶版本號，存過就直接用。這個檔由 src/build.py 產生。 */
const NAME = 'solunar-77b6493a7c', FILES = ["./", "assets/style.css?v=8edd2260", "assets/sims.js?v=da067168", "assets/app.js?v=22e09fd9", "assets/head.woff2?v=6d5a9a08", "assets/icon.svg", "manifest.webmanifest"];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('solunar-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const store = res => { if (res.ok) { const copy = res.clone(); caches.open(NAME).then(c => c.put(r.mode === 'navigate' ? './' : r, copy)) } return res };
  if (r.mode === 'navigate') e.respondWith(fetch(r).then(store).catch(() => caches.match('./')));
  else e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(store)));
});
