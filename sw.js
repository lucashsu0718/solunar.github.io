/* 離線用：網頁先抓新的，抓不到才用存好的；樣式與程式的網址帶版本號，存過就直接用。這個檔由 src/build.py 產生。 */
const NAME = 'solunar-4298e46f23', FILES = ["./", "assets/style.css?v=cb5c837b", "assets/sims.js?v=cf137cb0", "assets/moon.js?v=7a96ee49", "assets/app.js?v=fc7d4e52", "assets/ming.woff2?v=7528efa0", "assets/moon.webp", "assets/phases.webp", "assets/icon.svg", "assets/licenses.txt", "manifest.webmanifest"];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('solunar-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const store = res => { if (res.ok) { const copy = res.clone(); caches.open(NAME).then(c => c.put(r.mode === 'navigate' ? './' : r, copy)) } return res };
  if (r.mode === 'navigate') e.respondWith(fetch(r).then(store).catch(() => caches.match('./')));
  else e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(store)));
});
