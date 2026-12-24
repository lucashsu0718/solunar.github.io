/* 改了圖、模擬器、圖示或首頁開場之後才需要跑：
   1. 量出每張圖上下的空白（viewbox.json）  2. 存下模擬器的第一張畫面，沒有 JavaScript 時也看得到（prerendered.json）
   3. 重畫圖示（assets/icon*）              4. 重拍分享預覽圖（assets/share.jpg）
   用法：node src/prerender.js（需要 Node 和 Playwright：npm i -g playwright && npx playwright install chromium） */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const SRC = __dirname, ROOT = path.dirname(SRC), ASSETS = path.join(ROOT, 'assets');
const build = (...a) => execFileSync('python3', ['-B', path.join(SRC, 'build.py'), ...a], { stdio: 'inherit' });
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', webp: 'image/webp', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg' };
const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(ROOT, path.normalize(u)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d) }) });

/* 圖示：月亮半沉在潮水裡。radius 是底色方塊的圓角，k 是內容的大小，photo 是月面影像（小圖示用平塗的） */
const mark = (radius = 14, k = 1, photo = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#53b4ff"/><stop offset=".5" stop-color="#1b78e8"/><stop offset="1" stop-color="#0a3f9c"/></linearGradient><linearGradient id="m" x1=".2" y1="0" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#b4c1ce"/></linearGradient><clipPath id="c"><rect width="64" height="64" rx="${radius}"/></clipPath><clipPath id="o"><circle cx="32" cy="27" r="17"/></clipPath></defs><g clip-path="url(#c)"><path fill="#04070b" d="M0 0h64v64H0z"/><g transform="translate(32 32) scale(${k}) translate(-32 -32)"><circle cx="32" cy="27" r="17" fill="url(#m)"/>${photo ? `<image href="${photo}" x="15" y="10" width="34" height="34" clip-path="url(#o)" style="filter:brightness(1.32) saturate(.35)"/>` : ''}<path d="M-20 41C-9 31 1 28 12 32S34 46 48 41 70 29 84 33V90H-20Z" fill="#7cc8ff" fill-opacity=".34"/><path d="M-20 34C-8 34 0 42 12 43S36 32 50 34 72 44 84 43V90H-20Z" fill="url(#w)" fill-opacity=".95"/></g></g></svg>`;

const MEASURE = () => { const o = {}; document.querySelectorAll('svg[data-f]').forEach(s => { const v = s.getAttribute('viewBox').split(' ').map(Number), b = s.getBBox(), a = Math.max(v[1], Math.floor(b.y - 6)), z = Math.min(v[1] + v[3], Math.ceil(b.y + b.height + 6)); o[s.dataset.f] = [v[0], a, v[2], z - a].join(' ') }); return o };
const FIRST = () => { mountSims(document); const o = {}; document.querySelectorAll('.sim[data-sim]').forEach(e => { o[e.dataset.sim + ':' + e.dataset.o] = '<div class="stage">' + e.querySelector('.stage').innerHTML + '</div><div class="readout">' + e.querySelector('.readout').innerHTML + '</div>' }); return o };
const write = (name, o) => fs.writeFileSync(path.join(SRC, name), JSON.stringify(o, null, 0).replace(/^\{/, '{\n').replace(/",(?="[^"\\]+":")/g, '",\n').replace(/\}$/, '\n}\n'));

(async () => {
  fs.writeFileSync(path.join(ASSETS, 'icon.svg'), mark());
  fs.rmSync(path.join(SRC, 'viewbox.json'), { force: true }); build('--no-prerender');
  await new Promise(k => server.listen(0, '127.0.0.1', k)); const url = 'http://127.0.0.1:' + server.address().port + '/';
  const b = await chromium.launch(), x = await b.newContext({ viewport: { width: 900, height: 900 }, serviceWorkers: 'block' }), errs = [];
  x.on('weberror', e => errs.push(e.error().message)); const page = async (w, h) => { const p = await x.newPage(); await p.setViewportSize({ width: w, height: h }); return p }, fonts = p => p.evaluate(() => document.fonts.ready.then(() => 1));

  let p = await page(900, 900); await p.addInitScript('window.__UID0=5000');      /* 模擬器裡的編號從 5000 起，不會和正式頁面重複 */
  await p.goto(url + '#sD'); await p.addStyleTag({ content: '.js main>section{display:block!important}.js main>.home{display:none!important}' }); await fonts(p);
  write('viewbox.json', await p.evaluate(MEASURE)); write('prerendered.json', await p.evaluate(FIRST)); await p.close();

  const photo = 'data:image/webp;base64,' + fs.readFileSync(path.join(ASSETS, 'moon.webp')).toString('base64');
  for (const [name, size, svg] of [['icon-180', 180, mark(0, 1, photo)], ['icon-192', 192, mark(14, 1, photo)], ['icon-512', 512, mark(14, 1, photo)], ['icon-maskable', 512, mark(0, .82, photo)]]) {
    p = await page(size, size); await p.setContent(`<style>body{margin:0;background:none}svg{display:block;width:${size}px}</style>${svg}`); await p.waitForTimeout(200); await p.screenshot({ path: path.join(ASSETS, name + '.png'), omitBackground: true }); await p.close();
  }
  build();
  /* 分享預覽圖：就是首頁的開場 */
  p = await page(1200, 630); await p.goto(url + '?only=hero'); await p.addStyleTag({ content: '.bar,.hero .cta,.hero .cue{display:none!important}.hero .tag{font-size:2.6rem!important;margin:0!important}.hero .eyebrow{font-size:1.5rem!important}.hero .copy{padding-bottom:3.2rem!important}.hero .base::before{inset:-3rem -9rem -3rem!important;background:radial-gradient(closest-side,rgba(2,9,17,.9),rgba(2,9,17,.72) 55%,rgba(2,9,17,0))!important}' }); await fonts(p); await p.waitForTimeout(4000);
  await p.screenshot({ path: path.join(ASSETS, 'share.jpg'), type: 'jpeg', quality: 88 });
  await b.close(); server.close(); console.log(errs.length ? '有錯誤：' + errs.join('；') : '完成，沒有錯誤');
})().catch(e => { console.error(e); process.exit(1) });
