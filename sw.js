/* 離線用：網頁先抓新的，抓不到才用存好的；樣式與程式的網址帶版本號，存過就直接用。
   網站根目錄的 sw.js 由 src/build.py 產生。快取是整個網域共用的，所以只清自己（solunar- 開頭）的舊版本。 */
const NAME = 'solunar-8b191bb5a0', FILES = ["./", "assets/solunar.css?v=74e2ec38", "assets/solunar-sans.woff2?v=0c9c1d58", "assets/solunar-tc.woff2?v=5a120a67", "assets/sims.js?v=4add68d2", "assets/solunar.js?v=99b15a99", "assets/app.js?v=2fedc0dd", "assets/moon.webp", "assets/phases.webp", "assets/earth.webp", "assets/icon.svg", "assets/licenses.txt", "manifest.webmanifest"];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('solunar-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const page = r.mode === 'navigate', key = page ? new URL('./', self.registration.scope).href : r;      /* 只有一頁，不管網址後面帶什麼 */
  const store = res => { if (res.ok) { const copy = res.clone(); caches.open(NAME).then(c => c.put(key, copy)) } return res };
  const saved = () => caches.open(NAME).then(c => c.match(key));
  if (page) e.respondWith(fetch(r).then(store).catch(saved));
  else e.respondWith(saved().then(hit => hit || fetch(r).then(store)));
});
