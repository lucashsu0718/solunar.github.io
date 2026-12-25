/* 改了圖、模擬器、圖示或首頁開場之後才需要跑：
   1. 量出每張圖上下的空白（viewbox.json）  2. 存下模擬器的第一張畫面，沒有 JavaScript 時也看得到（prerendered.json）
   3. 重畫圖示（assets/icon*）              4. 重拍分享預覽圖（assets/share.jpg）
   用法：node src/prerender.js（需要 Node 和 Playwright：npm i -g playwright && npx playwright install chromium）
         node src/prerender.js --brand　只做 3 和 4，很快 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const SRC = __dirname, ROOT = path.dirname(SRC), ASSETS = path.join(ROOT, 'assets');
const build = (...a) => execFileSync('python3', ['-B', path.join(SRC, 'build.py'), ...a], { stdio: 'inherit' });
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', webp: 'image/webp', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg' };
const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(ROOT, path.normalize(u)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d) }) });

/* 圖示：日全食結束那一刻的鑽石環。月亮擋在中間，外面一圈光；太陽從右上角先露出來，所以那一段是金色，離得越遠越銀。
   radius 是底色方塊的圓角，k 是內容的大小，photo 是首頁開場拍下來的日全食（有日冕、有月面，給大圖示用）。
   沒有 photo 的給瀏覽器分頁用，32 px 也要認得，所以只有一圈粗的光和一顆鑽石。
   座標：畫布 64×64，月亮圓心 (X, Y)、半徑 R；鑽石在 45° 方向的月亮邊緣。SPAN 是照片拍了多寬，比畫布大一圈，內容縮小時邊緣才不會斷掉 */
const X = 30.4, Y = 33.6, R = 17.2, SPAN = 84;
const mark = (radius = 14, k = 1, photo = '') => {
  const n = v => +v.toFixed(2), q = Math.SQRT1_2, dx = n(X + (R + 1.2) * q), dy = n(Y - (R + 1.2) * q);
  const rad = (id, x, y, r, a) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${a.map(([o, c, p = 1]) => `<stop offset="${o}" stop-color="${c}"${p < 1 ? ` stop-opacity="${p}"` : ''}/>`).join('')}</radialGradient>`;
  const ring = (id, d, w, more = '') => `<circle cx="${n(X + d)}" cy="${n(Y - d)}" r="${n(R + w)}" fill="url(#${id})"${more}/>`, hole = `<circle cx="${X}" cy="${Y}" r="${R}"/>`;
  const S = [[0, '#fff'], [.12, '#fff'], [.3, '#ffcf72'], [.44, '#ffc566'], [.66, '#e9eaea'], [1, '#b4bfca']];      /* 光環的顏色，從鑽石量起 */
  const pic = v => `<image href="${photo}" x="${n(32 - SPAN / 2)}" y="${n(32 - SPAN / 2)}" width="${SPAN}" height="${SPAN}" style="filter:${v}"/>`, soft = (id, v) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${v}"/></filter>`;
  const [defs, body] = photo
    ? [rad('s', dx, dy, 46, S) + soft('b', 2.4) + soft('e', .34) + rad('t', dx, dy, 38, [[0, '#ffb33f'], [.34, '#ffbd55'], [.6, '#ffe3b4'], [.9, '#fff']])
      + rad('g', dx, dy, 32, [[0, '#fff'], [.1, '#fff'], [.16, '#fff1cc', .9], [.25, '#ffcf78', .5], [.42, '#ffad3c', .19], [.68, '#ff9b20', .05], [1, '#ff9410', 0]])
      + rad('f', X, Y, R + 17, [[0, '#fff'], [n((R + 1) / (R + 17)), '#fff'], [n((R + 5) / (R + 17)), '#fff', .62], [n((R + 10) / (R + 17)), '#fff', .24], [1, '#fff', 0]])
      + `<mask id="h"><path fill="url(#f)" d="M-20-20H84V84H-20Z"/></mask><mask id="m"><path fill="#fff" d="M-20-20H84V84H-20Z"/><circle cx="${X}" cy="${Y}" r="${R}"/></mask><clipPath id="o"><circle cx="${X}" cy="${Y}" r="${R}"/></clipPath>`,
      /* 由下往上：壓暗、往外淡掉的日冕；月面；糊開的光；光環；貼著月亮邊緣最亮的一條白；把鑽石那一側染成金色；鑽石 */
      `<g mask="url(#h)">${pic('contrast(1.25) brightness(.62)')}</g><g clip-path="url(#o)">${pic('brightness(1.25)')}</g><g mask="url(#m)" style="mix-blend-mode:screen">${ring('s', .7, 2.6, ' filter="url(#b)" opacity=".8"')}${ring('s', .55, 1.75, ' filter="url(#e)"')}<circle cx="${X}" cy="${Y}" r="${R + .35}" fill="none" stroke="#fff" stroke-width=".7" stroke-opacity=".75" filter="url(#e)"/></g><path fill="url(#t)" d="M-20-20H84V84H-20Z" style="mix-blend-mode:multiply"/><circle cx="${dx}" cy="${dy}" r="32" fill="url(#g)" style="mix-blend-mode:screen"/>`]
    : [rad('s', dx, dy, 46, S) + rad('g', dx, dy, 15, [[0, '#fff'], [.38, '#fff'], [.5, '#ffe6b0', .85], [.68, '#ffb83c', .34], [1, '#ff9a10', 0]]), ring('s', 1, 4.6) + hole + `<circle cx="${dx}" cy="${dy}" r="15" fill="url(#g)"/>`];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>${defs}<clipPath id="c"><rect width="64" height="64" rx="${radius}"/></clipPath></defs><g clip-path="url(#c)"><path d="M0 0h64v64H0z"/><g transform="translate(32 32) scale(${k}) translate(-32 -32)">${body}</g></g></svg>`;
};

const MEASURE = () => { const o = {}; document.querySelectorAll('svg[data-f]').forEach(s => { const v = s.getAttribute('viewBox').split(' ').map(Number), b = s.getBBox(), a = Math.max(v[1], Math.floor(b.y - 6)), z = Math.min(v[1] + v[3], Math.ceil(b.y + b.height + 6)); o[s.dataset.f] = [v[0], a, v[2], z - a].join(' ') }); return o };
const FIRST = () => { mountSims(document); const o = {}; document.querySelectorAll('.sim[data-sim]').forEach(e => { o[e.dataset.sim + ':' + e.dataset.o] = '<div class="stage">' + e.querySelector('.stage').innerHTML + '</div><div class="readout">' + e.querySelector('.readout').innerHTML + '</div>' }); return o };
const write = (name, o) => fs.writeFileSync(path.join(SRC, name), JSON.stringify(o, null, 0).replace(/^\{/, '{\n').replace(/",(?="[^"\\]+":")/g, '",\n').replace(/\}$/, '\n}\n'));

(async () => {
  const brand = process.argv.includes('--brand'); fs.writeFileSync(path.join(ASSETS, 'icon.svg'), mark());
  if (!brand) fs.rmSync(path.join(SRC, 'viewbox.json'), { force: true }); build(...(brand ? ['--no-font'] : ['--no-prerender']));
  await new Promise(k => server.listen(0, '127.0.0.1', k)); const url = 'http://127.0.0.1:' + server.address().port + '/';
  const b = await chromium.launch(), errs = [], context = async o => { const x = await b.newContext({ viewport: { width: 900, height: 900 }, serviceWorkers: 'block', ...o }); x.on('weberror', e => errs.push(e.error().message)); return x };
  const x = await context(), page = async (w, h, c = x) => { const p = await c.newPage(); await p.setViewportSize({ width: w, height: h }); return p }, fonts = p => p.evaluate(() => document.fonts.ready.then(() => 1));

  let p; if (!brand) {
    p = await page(900, 900); await p.addInitScript('window.__UID0=5000');      /* 模擬器裡的編號從 5000 起，不會和正式頁面重複 */
    await p.goto(url + '#sD'); await p.addStyleTag({ content: '.js main>section{display:block!important}.js main>.home{display:none!important}' }); await fonts(p);
    write('viewbox.json', await p.evaluate(MEASURE)); write('prerendered.json', await p.evaluate(FIRST)); await p.close();
    build();
  }

  /* 首頁的開場捲到進度 at 的樣子。「減少動態」時畫面停在固定的一刻，每次重跑都拍到同一張 */
  const quiet = await context({ reducedMotion: 'reduce' }), hero = async (w, h, at, css) => {
    const p = await page(w, h, quiet); await p.goto(url + '?only=hero'); await p.addStyleTag({ content: '.bar,.hero .cue,.hero .cta{display:none!important}' + css }); await fonts(p);
    await p.evaluate(at => { const e = document.querySelector('.hero'); scrollTo(0, at * (e.offsetHeight - innerHeight)) }, at); await p.waitForTimeout(2500); return p;
  };
  /* 圖示：先拍一張日全食當底，月亮剛好在 mark() 要的位置 */
  p = await hero(1008, 1008, 0, `.hero{--hero-r:${R / 1.035 / SPAN * 100}vw!important;--hero-x:${50 + (X - 32) / SPAN * 100}%!important;--hero-y:${50 + (Y - 32) / SPAN * 100}vh!important}.hero .copy{display:none!important}`);
  const photo = 'data:image/png;base64,' + (await p.screenshot()).toString('base64'); await p.close();
  for (const [name, size, svg] of [['icon-180', 180, mark(0, 1, photo)], ['icon-192', 192, mark(14, 1, photo)], ['icon-512', 512, mark(14, 1, photo)], ['icon-maskable', 512, mark(0, .82, photo)]]) {
    p = await page(size, size); await p.setContent(`<style>body{margin:0;background:none}svg{display:block;width:${size}px}</style>${svg}`); await p.waitForTimeout(200); await p.screenshot({ path: path.join(ASSETS, name + '.png'), omitBackground: true }); await p.close();
  }
  /* 分享預覽圖：就是首頁的開場，停在鑽石環那一刻，字標整個被照亮，縮成聊天室裡的小圖也認得；有的地方只取中間的正方形，所以字標比 630 窄 */
  p = await hero(1200, 630, .25, '.hero{--hero-f:174px!important}.hero .tag{font-size:2.6rem!important;margin:0!important}.hero .eyebrow{font-size:1.5rem!important}');
  await p.screenshot({ path: path.join(ASSETS, 'share.jpg'), type: 'jpeg', quality: 88 });
  await b.close(); server.close(); console.log(errs.length ? '有錯誤：' + errs.join('；') : '完成，沒有錯誤');
})().catch(e => { console.error(e); process.exit(1) });
