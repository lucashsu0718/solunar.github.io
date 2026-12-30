/* 檢查整個網站能不能用。首頁的動畫只檢查有沒有錯誤和溢出，好不好看要自己看。
   用法：node tests/check.js              全部檢查，一分多鐘
         node tests/check.js nav sims     只檢查其中幾組（組名在最下面的 GROUPS）
   先執行 python3 src/build.py。需要 Node 和 Playwright（npm i -g playwright && npx playwright install chromium）。
   一項印一行 OK 或 FAIL，「注意」只是提醒。只要有一項 FAIL，結束代碼就是 1。 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.dirname(__dirname), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', webp: 'image/webp', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', txt: 'text/plain; charset=utf-8', webmanifest: 'application/manifest+json' };

/* 臨時的網站。和上線時一樣放在 /solunar/ 底下，路徑寫錯才會被發現 */
const serve = () => new Promise(ok => {
  const s = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    fs.readFile(u.startsWith('/solunar/') ? path.join(ROOT, path.normalize(u.slice(8))) : '', (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[u.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d) });
  }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/solunar/`, close: () => new Promise(k => { s.close(k); s.closeAllConnections() }) }));
});

/* ==================== 在網頁裡執行的工具，放在 window.K ==================== */
const LIB = () => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], seen = e => !!e.getClientRects().length;
  const sec = id => document.getElementById('s' + id), uniq = a => [...new Set(a)], brief = e => (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 16);
  const label = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.replace(/ /g, '.') : '') + '「' + brief(e) + '」';
  const ids = () => $$('main>section').map(s => s.id.slice(1)), go = id => $(`.toc a[data-go="${id}"]`).click();

  /* 作答一題。how：right 答對、wrong 答錯、see 只看詳解。傳回選了什麼 */
  function answer(q, how) {
    const a = q.dataset.a, all = $$('.ops>li', q).map(l => l.dataset.k), press = t => $$('.act button', q).find(b => b.textContent === t).click();
    if (how === 'see') { $('.see', q).click(); return '' }
    if (q.dataset.y === 'open') { press('看答案'); press(how === 'right' ? '我答對了' : '我答錯了'); return '' }
    const pick = how === 'right' ? a : q.dataset.y === 'single' ? all.find(k => k !== a) : all.length > a.length ? all.join('') : a.slice(1);
    [...pick].forEach(k => $(`.ops>li[data-k="${k}"] .op`, q).click()); if (q.dataset.y === 'multi') press('對答案'); return pick;
  }
  const still = () => document.getAnimations().forEach(a => { try { a.finish() } catch (e) { } });      /* 轉場直接到終點，量到的位置才對 */
  /* 打開一節，答案全部攤開：答對、答錯、只看詳解輪流，三種樣子都會出現 */
  function unfold(id) { go(id); const S = sec(id); $$('details', S).forEach(d => d.open = true); $$('.q:not(.done)', S).forEach((q, i) => answer(q, ['wrong', 'right', 'see'][i % 3])); still(); return S }

  /* ---------- 版面 ---------- */
  function layout(S) {
    const W = document.documentElement.clientWidth, over = [], table = [], cut = [], edge = [], small = [], lone = [], split = [];
    if (document.documentElement.scrollWidth > W) over.push('整頁寬 ' + document.documentElement.scrollWidth);
    const free = e => { for (let p = e.parentElement; p && p !== S; p = p.parentElement) if (/hidden|clip|auto|scroll/.test(getComputedStyle(p).overflowX)) return false; return true };
    for (const e of $$('*', S)) {
      if (!seen(e) || e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.clipPath !== 'none') continue;
      const text = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
      if ((r.right > W + 1 || r.left < -1) && free(e)) over.push(label(e) + ` ${r.left.toFixed()}～${r.right.toFixed()}`);
      else if (text && (r.left < 8 || r.right > W - 8) && free(e) && c.position !== 'absolute') edge.push(label(e));
      if (e.matches('.tw')) { if (e.scrollWidth > e.clientWidth + 1) table.push(`${brief(e)}… ${e.scrollWidth}＞${e.clientWidth}`) }
      else if (text && c.overflowX !== 'visible' && c.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1) cut.push(label(e));
      if (W < 800 && e.matches('button,summary,input,.pn a,.tq,.toc li a,.idx-u a,.chk-list :is(label,a),.btn,.pill,.brand') && !(e.matches('input') && e.closest('label')) && (r.height < 43.5 || r.width < 43.5)) small.push(label(e) + ` ${r.width.toFixed()}×${r.height.toFixed()}`);
      if (text && /grid|flex/.test(c.display) && e.querySelector(':scope>:is(strong,b,sub,sup)')) split.push(label(e));      /* 句子直接放在 grid 裡，粗體會自己變成一格 */
      if (e.matches('h1,h2,h3,h4,.d')) { const n = lastLine(e); if (n === 1) lone.push(label(e)) }
    }
    return Object.fromEntries(Object.entries({ over, table, cut, edge, small, lone, split }).map(([k, v]) => [k, uniq(v)]));
  }
  /* 標題最後一行有幾個字（標點不算）；只有一行就傳回 0 */
  function lastLine(e) {
    const w = document.createTreeWalker(e, 4), ch = []; for (let n; n = w.nextNode();) [...n.data].forEach((c, i) => { if (/[\p{L}\p{N}]/u.test(c)) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); if (b.width) ch.push(b.bottom) } });
    const z = ch[ch.length - 1], n = ch.filter(b => Math.abs(b - z) < 6).length; return n === ch.length ? 0 : n;
  }

  /* ---------- 圖裡的字：有沒有超出畫布、互相重疊、出現算錯的數字 ---------- */
  const opaque = (e, top) => { let o = 1; for (; e && e !== top; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= +c.opacity } return o };
  const words = svg => { const m = svg.getScreenCTM().inverse(); return $$('text', svg).filter(t => t.textContent.trim() && opaque(t, svg.parentElement) > .05).map(t => { const r = t.getBoundingClientRect(); return { e: t, t: t.textContent.trim(), x: r.left * m.a + m.e, y: r.top * m.d + m.f, w: r.width * m.a, h: r.height * m.d } }) };
  function figure(svg) {
    const v = svg.viewBox.baseVal, T = words(svg), out = []; if (/NaN|undefined|Infinity/.test(svg.outerHTML)) out.push('出現算錯的數字');
    T.forEach(t => { if (t.x < v.x - 1 || t.y < v.y - 1 || t.x + t.w > v.x + v.width + 1 || t.y + t.h > v.y + v.height + 3) out.push(`「${t.t}」超出畫布`) });
    T.forEach((A, i) => T.slice(i + 1).forEach(B => { const w = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), h = Math.min(A.y + A.h * .82, B.y + B.h * .82) - Math.max(A.y + A.h * .2, B.y + B.h * .2); if (w > 2 && h > 2) out.push(`「${A.t}」和「${B.t}」重疊`) }));
    return uniq(out);
  }

  /* ---------- 對比（WCAG：一般的字 4.5，大字 3） ---------- */
  const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), done = new Map();
  /* 一層一層把顏色疊上去，讀出最後看到的顏色 */
  const paint = (layers, a = 1) => { const k = layers.join() + a; if (!done.has(k)) { layers.forEach((c, i) => { g.globalAlpha = i === layers.length - 1 ? a : 1; g.fillStyle = c; g.fillRect(0, 0, 1, 1) }); g.globalAlpha = 1; done.set(k, [...g.getImageData(0, 0, 1, 1).data]) } return done.get(k) };
  const lum = c => { const [r, G, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * G + .0722 * b }, ratio = (a, b) => { a = lum(a); b = lum(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
  const COLOR = /rgba?\([^)]*\)|color\([^)]*\)/g, clear = c => /^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(c);
  /* 一個元素背後的底色。漸層取每一個色標，各算一次 */
  function behind(e, own) {
    let st = [own ? [own] : []]; const full = c => c && /^rgb\(/.test(c);
    for (; e; e = e.parentElement) {
      if (full(st[0][0])) break; const c = getComputedStyle(e), im = [c.backgroundClip.startsWith('text') ? '' : c.backgroundImage, c.borderImageSource].join().match(/gradient\((?:[^()]|\([^()]*\))*\)/), stops = im ? uniq(im[0].match(COLOR) || []) : [];
      if (stops.length) st = stops.flatMap(x => st.map(s => [x, ...s])); if (full(st[0][0])) break; if (!clear(c.backgroundColor)) st = st.map(s => [c.backgroundColor, ...s]);
    }
    return st;
  }
  const need = c => parseFloat(c.fontSize) >= 24 || parseFloat(c.fontSize) >= 18.6 && +c.fontWeight >= 700 ? 3 : 4.5;
  function contrast(root) {
    const low = {}; let n = 0; const test = (e, c, own, what) => { n++; const o = opaque(e), k = Math.min(...behind(e, own).map(s => ratio(paint(s), paint([...s, c.color], o)))); if (k < need(c)) low[what] = Math.min(low[what] ?? 99, k) };
    for (const e of [root, ...$$('*', root)]) {
      if (e.closest('svg') || !seen(e) || !opaque(e)) continue; const c = getComputedStyle(e);
      if (parseFloat(c.fontSize) && !clear(c.color) && [...e.childNodes].some(t => t.nodeType === 3 && t.data.trim())) test(e, c, 0, label(e));
      if (e.matches('input[type=search]')) test(e, { ...{ fontSize: c.fontSize, fontWeight: c.fontWeight }, color: getComputedStyle(e, '::placeholder').color }, 0, '搜尋框的提示');
      for (const s of ['::before', '::after']) { const p = getComputedStyle(e, s); if (/[\p{L}\p{N}×]/u.test(p.content.replace(/^(none|normal)$|url\([^)]*\)| \/ .*/g, '')) && p.display !== 'none') test(e, p, clear(p.backgroundColor) ? 0 : p.backgroundColor, label(e) + s) }
    }
    return { n, low };
  }
  /* 圖裡的字：把沒有字的圖畫到畫布上，再看每個字底下是什麼顏色。有描邊的字，底色就是描邊 */
  async function labels(svg) {
    const v = svg.viewBox.baseVal, T = words(svg), c = svg.cloneNode(true), cs = getComputedStyle(svg), k = 2, W = Math.round(v.width * k), H = Math.round(v.height * k), low = {}; if (!T.length || !W) return { n: 0, low };
    uniq(svg.outerHTML.match(/--[\w-]+/g) || []).forEach(x => c.style.setProperty(x, cs.getPropertyValue(x))); $$('text', c).forEach(t => t.remove()); c.setAttribute('width', W); c.setAttribute('height', H); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); await im.decode();
    const x = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }); behind(svg)[0].forEach(f => { x.fillStyle = f; x.fillRect(0, 0, W, H) }); x.drawImage(im, 0, 0, W, H); const px = x.getImageData(0, 0, W, H).data;
    for (const t of T) {
      const s = getComputedStyle(t.e), halo = s.stroke !== 'none' && parseFloat(s.strokeWidth) >= 2 && s.paintOrder.startsWith('stroke'), o = opaque(t.e, svg), all = [];
      if (halo) all.push(ratio(paint([s.stroke]), paint([s.stroke, s.fill], o)));
      else for (let b = Math.max(0, (t.y - v.y + t.h * .25) * k | 0); b < Math.min(H, (t.y - v.y + t.h * .85) * k); b += 2) for (let a = Math.max(0, (t.x - v.x) * k | 0); a < Math.min(W, (t.x - v.x + t.w) * k); a += 2) { const i = (b * W + a) * 4, p = `rgb(${px[i]}, ${px[i + 1]}, ${px[i + 2]})`; all.push(ratio(paint([p]), paint([p, s.fill], o))) }
      const r = all.sort((a, b) => a - b)[all.length >> 2]; if (r < need(s)) low[`「${t.t}」`] = Math.min(low[`「${t.t}」`] ?? 99, r);      /* 有四分之三的底色夠清楚就算過，線從字後面穿過去沒關係 */
    }
    return { n: T.length, low };
  }
  window.K = { $, $$, seen, sec, ids, go, answer, unfold, still, layout, figure, contrast, labels, brief, uniq, cur: () => $('main>section.on').id.slice(1), log: () => JSON.parse(localStorage.getItem('solunar') || '{}'), theme: t => document.documentElement.dataset.theme = t };
};

/* ==================== 各組檢查 ==================== */
let browser, site;
/* 開一頁。預設是手機大小、不啟動首頁的動畫（?only=none）。gl: false 是畫不出 WebGL 的手機。errs 收集所有錯誤 */
async function open(hash = '', { url = site.url, q = '?only=none', js = true, gl = true, ...o } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', javaScriptEnabled: js, ...o }), p = await c.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); p.on('response', r => r.status() >= 400 && p.errs.push(r.status() + ' ' + r.url()));
  if (!gl) await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a) } });
  await p.addInitScript(LIB); await p.goto(url + q + hash); if (!js) await p.evaluate(LIB); await p.evaluate(() => document.fonts.ready.then(() => 1)); return p;
}
const cur = p => p.evaluate(() => K.cur()), top = p => p.evaluate(() => Math.round(scrollY)), drawer = p => p.evaluate(() => !document.querySelector('#toc').hidden), few = (a, n = 4) => a.slice(0, n).join('；') + (a.length > n ? `；……共 ${a.length} 個` : '');

const GROUPS = {
  async quiz(t) {
    const p = await open(), r = await p.evaluate(() => {
      const { $, $$ } = K, bad = [], count = [], uid = new Set(), type = {}; let n = 0;
      for (const id of K.ids()) {
        const S = K.sec(id), Q = $$('.q', S); if (!Q.length) continue; K.go(id); $$('details', S).forEach(d => d.open = true);
        Q.forEach((q, i) => {
          const { u, y, a } = q.dataset, no = x => bad.push(q.id.slice(1) + ' ' + x), rec = () => K.log().q[u], L = $$('.ops>li', q), notes = $$('.why,.rev', q), act = c => $('.act ' + c, q); n++; type[y] = (type[y] || 0) + 1;
          if (uid.has(u)) no('代號重複'); uid.add(u);
          if (notes.some(K.seen)) no('還沒作答就看得到說明');
          L.forEach(l => { if ($('.why', l).textContent.replace(/^應選/, '').trim().length < 4) no(l.dataset.k + ' 沒有說明') });
          const m = $('.stem .tx', q).textContent.match(/應選\s*(\d)\s*項/); if (m && +m[1] !== a.length) no('應選的數目不符'); if (y === 'single' ? a.length !== 1 : y === 'multi' && a.length < 2) no('答案的數目不對');
          if (y === 'multi') { const o = $('.op', q); if (!act('.chk').disabled) no('還沒選就能對答案'); o.click(); if (q.classList.contains('done') || act('.chk').disabled) no('選了一個之後，應該等按「對答案」'); o.click(); if (!act('.chk').disabled) no('取消選取後還能對答案') }
          const s = K.answer(q, 'wrong'); if (!q.classList.contains('wrong') || rec()?.r !== 0 || rec().s !== s) no('答錯沒有判錯'); if (!notes.every(K.seen)) no('批改後看不到說明'); if (L.length) { $(`[data-k="${a[0]}"] .op`, q).click(); if (rec()?.s !== s) no('批改後還能改答案') }
          act('.redo').click(); if (rec() || q.classList.contains('done') || $('.op[aria-pressed=true]', q) || notes.some(K.seen)) no('重做沒有還原');
          K.answer(q, 'see'); if (rec()?.r !== 2 || q.matches('.right,.wrong')) no('只看詳解不能算對或錯'); act('.redo').click();
          K.answer(q, 'right'); if (!q.classList.contains('right') || rec()?.r !== 1) no('答對沒有判對');
          /* 進度：目錄、目次、這一節的開頭、最下面的成績 */
          const k = i + 1, N = Q.length, now = [$(`.toc .pg[data-n="${id}"]`).textContent, $(`.lv[data-n="${id}"]`).style.getPropertyValue('--f'), $('.art small', S).textContent.replace(/\s/g, ''), $('.score', S).textContent].join('｜');
          const want = [`${k}/${N}`, (k / N).toFixed(3), k < N ? `做了${k}/${N}題` : `${N}題做完，月圓了`, `這一節做了 ${k} 題，答對 ${k} 題。`].join('｜'); if (now !== want) count.push(`${q.id.slice(1)} 應為 ${want}，實際 ${now}`);
        });
      }
      return { n, type, bad, count, claim: +$('meta[name=description]').content.match(/(\d+) 題/)[1], total: $('#total').textContent, saved: Object.keys(K.log().q).length };
    });
    t.ok(`${r.n} 題：答錯判錯、重做還原、答對判對、只看詳解不算分`, !r.bad.length, few(r.bad)); t.note(`單選 ${r.type.single}、多選 ${r.type.multi}、問答 ${r.type.open}`);
    t.ok('題數和網頁說明寫的一樣', r.claim === r.n, `${r.n}／${r.claim}`);
    t.ok('做一題，目錄、目次、開頭、成績的數字都跟著變', !r.count.length, few(r.count, 2));
    t.ok('紀錄存在 localStorage 的 solunar', r.saved === r.n && r.total === `做了 ${r.n} 題，共 ${r.n} 題。`, `${r.saved} 筆，${r.total}`);
    const kept = await p.evaluate(() => { const L = K.log(); L.q[document.querySelector('#q9-2').dataset.u].r = 0; localStorage.setItem('solunar', JSON.stringify(L)) }).then(() => p.reload()).then(() => p.evaluate(() => [K.$$('.q.right').length, K.$$('.q.wrong').length])); t.ok('重新整理後紀錄還在', kept[0] === r.n - 1 && kept[1] === 1, kept.join('／'));
    /* 用鍵盤作答，焦點要留在這一題 */
    await p.evaluate(() => { K.go('9'); K.$$('#s9 .q .redo').forEach(b => b.click()); K.$('#q9-1 .op').focus() }); await p.keyboard.press('Enter'); t.ok('用鍵盤作答', await p.evaluate(() => K.$('#q9-1').classList.contains('done') && !!document.activeElement.closest('#q9-1'))); return p;
  },

  async book(t) {
    const p = await open('#s2'), W = () => p.evaluate(() => { K.go('W'); return { li: K.$$('#wl li').map(l => l.textContent), text: K.$('#wl').textContent, badge: K.$('.toc .pg[data-n="W"]').textContent, head: K.$('#sW .art').textContent } });
    t.ok('沒有錯題時有說明', /還沒有錯題/.test((await W()).text) && !await p.$('#clr button'));
    await p.evaluate(() => { K.go('2'); K.answer(K.$('#q2-3'), 'wrong'); K.answer(K.$('#q2-1'), 'right'); K.go('9'); K.answer(K.$('#q9-1'), 'wrong') });
    let w = await W(); t.ok('答錯的才會收進來', w.li.length === 2 && /第 2 節.*第 3 題/.test(w.li[0]) && w.badge === '2 題' && /還有 2 題/.test(w.head), JSON.stringify(w));
    await p.click('#wl li:first-child button'); await wait(60);
    const at = await p.evaluate(() => { const q = K.$('#q2-3'), r = q.getBoundingClientRect(); return [K.cur(), q.classList.contains('done'), r.top] }); t.ok('「再做一次」回到那一題，題目還原', at[0] === '2' && !at[1] && at[2] > 40 && at[2] < 200, at.join());
    w = await W(); t.ok('再做一次之後就離開錯題本', w.li.length === 1);
    await p.goBack(); await p.goBack(); t.ok('從錯題本按上一頁回到原本的節', await cur(p) === 'W', await cur(p)); await W();
    await p.click('#clr button'); const ask = await p.textContent('#clr'); await p.click('#clr button:has-text("先不要")'); const keep = await p.evaluate(() => Object.keys(K.log().q).length);
    await p.click('#clr button'); await p.click('#clr button:has-text("確定清除")'); const left = await p.evaluate(() => [Object.keys(K.log().q).length, K.$$('.q.done').length, K.$('.toc .pg[data-n="2"]').textContent, K.$('#wl').textContent]);
    t.ok('清除紀錄會先問，「先不要」不會清掉', /歸零/.test(ask) && keep === 2, ask + keep); t.ok('確定清除後全部歸零', left[0] === 0 && left[1] === 0 && left[2].startsWith('0/') && /還沒有錯題/.test(left[3]), left.join());
    await p.evaluate(() => { K.go('3'); K.answer(K.$('#q3-2'), 'wrong'); K.answer(K.$('#q3-4'), 'wrong') }); await p.click('#s3 .score button'); t.ok('「重做答錯的題目」全部還原，回到第一題', await p.evaluate(() => { const r = K.$('#q3-2').getBoundingClientRect(); return !K.$$('#s3 .q.done').length && r.top > 40 && r.top < 200 })); return p;
  },

  async nav(t) {
    const p = await open('#s9'), at = async (s, y) => [await cur(p), await top(p), s, y].join(); t.ok('網址 #s9 直接打開第 9 節', await cur(p) === '9' && await top(p) === 0, await at());
    for (const q of ['18-1', '16-12']) { await p.goto('about:blank'); await p.goto(site.url + '?only=none#q' + q); await wait(120); const r = await p.evaluate(q => { const e = document.getElementById('q' + q); return [K.cur(), K.seen(e), Math.round(e.getBoundingClientRect().top)] }, q); t.ok(`網址 #q${q} 直接打開那一題`, r[0] === q.split('-')[0] && r[1] && r[2] > 40 && r[2] < 200, r.join()) }
    await p.goto('about:blank'); await p.goto(site.url + '?only=none#s99'); t.ok('不存在的節會回到首頁', await cur(p) === '0');
    /* 前後節：從第 1 節一路按到錯題本，再一路按回首頁 */
    const seq = await p.evaluate(() => { const all = K.ids(), a = [], b = []; K.go('1'); for (let i = 0; i < 40 && K.cur() !== 'W'; i++) { a.push(K.cur()); K.$('.on .pn .nx').click() } a.push(K.cur()); K.go('C'); for (let i = 0; i < 40 && K.cur() !== '0'; i++) { b.push(K.cur()); K.$('.on .pn a').click() } return [all.slice(1).join(), a.join(), b.reverse().join() + ',W'] }); t.ok('上一節、下一節把每一節都串起來', seq[0] === seq[1] && seq[0] === seq[2], seq.join(' ／ '));
    /* 像平常一樣從首頁點進一節，再往下捲。瀏覽器第一次「上一頁」的行為和之後不同，所以每次都重新載入 */
    const read = async (id, y) => { await p.goto('about:blank'); await p.goto(site.url + '?only=none'); await p.evaluate(([id, y]) => { K.$(`.idx a[data-go="${id}"]`).click(); scrollTo(0, y) }, [id, y]); await wait(60); return top(p) }, near = async y => Math.abs(await top(p) - y) < 3;
    const y3 = await read('3', 1e6); await p.click('.on .pn .nx'); const n = [await cur(p), await top(p)]; await p.goBack(); await wait(120); t.ok('換節從最上面開始，按上一頁回到原來捲到的地方', n.join() === '4,0' && await cur(p) === '3' && y3 > 2000 && await near(y3), [n, await cur(p), y3, await top(p)].join('／'));
    await p.evaluate(() => scrollTo(0, 1800)); await wait(60); await p.reload(); const y4 = await top(p); await p.goBack(); await wait(120); t.ok('重新整理後停在原來的地方，再按上一頁回到首頁原來的地方', Math.abs(y4 - 1800) < 3 && await cur(p) === '0' && await top(p) === 0, [y4, await cur(p), await top(p)].join('／'));

    /* 目錄抽屜 */
    const state = () => p.evaluate(() => [!K.$('#toc').hidden, K.$('main').inert, K.$('.bar').inert, document.body.style.overflow, document.activeElement.id].join()), OPEN = 'true,true,true,hidden,tocX', SHUT = 'false,false,false,,btnToc', closed = [];
    for (const [name, f] of Object.entries({ 關閉鈕: () => p.click('#tocX'), Escape: () => p.keyboard.press('Escape'), 旁邊的陰影: () => p.mouse.click(195, 4), 上一頁: () => p.goBack() })) {
      await read('5', 1500); for (const k of ['第一次', '第二次']) { await p.click('#btnToc'); await wait(60); const a = await state(); await f(); await wait(120); const b = await state(); if (a !== OPEN || b !== SHUT || await cur(p) !== '5' || !await near(1500) || !p.url().endsWith('#s5')) closed.push(`${name}${k}：開 ${a}，關 ${b}，第 ${await cur(p)} 節，捲到 ${await top(p)}`) }
    }
    t.ok('抽屜打開後，後面的頁面不能操作；關閉鈕、Escape、陰影、上一頁都關得掉，焦點回到「目錄」，頁面不動', !closed.length, closed.join('；'));
    await p.click('#btnToc'); for (let i = 0, out = 0; i < 45; i++) { await p.keyboard.press('Tab'); out += await p.evaluate(() => document.activeElement !== document.body && !document.activeElement.closest('#toc')); if (i === 44) t.ok('抽屜開著時，Tab 不會跑到後面的頁面', !out, out + ' 次') }
    await p.evaluate(() => K.go('12')); const s12 = [await cur(p), await drawer(p), await top(p)].join(); await p.goBack(); await wait(120); t.ok('從抽屜選一節再按上一頁，回到原來那一節的位置', s12 === '12,false,0' && await cur(p) === '5' && await near(1500) && !await drawer(p), [s12, await cur(p), await top(p)].join('／'));
    await p.click('#btnToc'); await p.evaluate(() => K.go('5')); await wait(120); const same = [await cur(p), await top(p), await drawer(p)].join(); await p.goBack(); await wait(120); t.ok('在抽屜裡選目前這一節：回到最上面，不多留瀏覽紀錄', same === '5,0,false' && await cur(p) === '0', same + '／' + await cur(p));
    await read('5', 1500); await p.click('#btnToc'); await p.reload(); await wait(150); const re = [await state(), await cur(p)].join('／'); await p.click('#btnToc'); const again = await state(); await p.click('#tocX'); await wait(100); await p.evaluate(() => K.go('6')); t.ok('抽屜開著時重新整理，頁面照常能用', re.startsWith('false,false,false') && re.endsWith('5') && again === OPEN && await cur(p) === '6', re + '／' + again);
    await p.goto('about:blank'); await p.goto(site.url + '?only=none#s5'); await p.click('#btnToc'); await p.click('#tocX'); await wait(100); await p.goBack(); t.ok('開關抽屜不會多留瀏覽紀錄', p.url() === 'about:blank', p.url());

    /* 繼續讀 */
    await p.goto(site.url + '?only=none#s9'); await p.goto('about:blank'); await p.goto(site.url + '?only=none'); const go = await p.evaluate(() => { const o = ['#resume', '#barGo'].map(s => { const b = K.$(s), a = [b.textContent, b.getAttribute('href'), K.seen(b)]; b.click(); a.push(K.cur()); K.go('0'); return a.join() }); return o }); t.ok('讀過第 9 節，首頁和導覽列的按鈕都接回第 9 節', go.join('／') === '回到第 9 節,#s9,true,9／繼續讀,#s9,true,9', go.join('／')); return p;
  },

  async search(t) {
    const p = await open('#s5'); await p.click('#btnToc'); const type = async v => { await p.fill('#find', v); return p.evaluate(() => [K.$$('#hits button').length, K.$('#hits').hidden ? '' : K.$('#hits p').textContent, K.$('#tocList').hidden]) };
    const h = await type('北極星'), list = await p.$$eval('#hits button', b => b.map(x => x.textContent)); t.ok('搜尋「北極星」找得到', h[0] > 0 && h[2] && list.every(x => x.includes('北極星')), h.join());
    /* 每一筆結果都點一次：要跳到那個地方、看得見、有標出來 */
    const bad = await p.evaluate(async () => { const o = [], tick = () => new Promise(r => requestAnimationFrame(() => r())); let n = 0; for (const w of ['北極星', '視星等']) for (let i = 0; ; i++) { if (K.$('#toc').hidden) K.$('#btnToc').click(); const f = K.$('#find'); f.value = w; f.dispatchEvent(new Event('input')); const b = K.$$('#hits button')[i]; if (!b) break; const name = b.textContent.slice(0, 24); n++; b.click(); await tick(); const e = K.$('.on .found'), r = e?.getBoundingClientRect(); if (!e || !K.seen(e) || r.top < 48 || r.top > innerHeight - 40 || !e.textContent.includes(w)) o.push(name); if (!K.$('#toc').hidden) o.push('抽屜沒關'); e?.classList.remove('found') } K.$('#tocX').click(); return { n, o } }); t.ok(`${bad.n} 筆結果都跳得到，並且標出來`, !bad.o.length, few(bad.o)); await wait(80);
    await p.click('#btnToc'); const a = await type('au'), b = await type('ＡＵ '); t.ok('大小寫、全形半形、空白都不影響', a[0] > 0 && a[0] === b[0], `${a[0]}／${b[0]}`);
    const none = await type('量子糾纏'); t.ok('找不到時有說明', none[0] === 0 && /找不到/.test(none[1]), none[1]);
    const ime = await type('北極ㄒㄧㄥ'); t.ok('注音還沒選字時，先用已經選好的字找', ime[0] > 0, ime[1]);
    await p.focus('#find'); await p.keyboard.press('Escape'); const c = [await p.inputValue('#find'), await p.evaluate(() => K.$('#hits').hidden && !K.$('#tocList').hidden), await drawer(p)].join(); await p.keyboard.press('Escape'); await wait(80); t.ok('Escape 先清掉搜尋，再關抽屜', c === ',true,true' && !await drawer(p), c);
    await p.click('#btnToc'); await type('視星等'); await p.click('#tocX'); await wait(80); await p.click('#btnToc'); t.ok('重新打開抽屜時搜尋是空的', await p.inputValue('#find') === ''); return p;
  },

  async theme(t) {
    const p = await open('#s3', { colorScheme: 'light' }), look = async want => { /* 電腦忙的時候，系統換配色的通知會晚一點到，所以等到狀態對了為止，最多 2 秒 */
      const now = () => p.evaluate(() => [getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)' ? '深' : '淺', K.$('meta[name=theme-color]').content, K.$('#btnTheme').textContent, K.log().theme || '沒存'].join());
      for (let i = 0; i < 40; i++) { await wait(50); if (await now() === want) break } return now() };
    const day = '淺,#ffffff,夜間,沒存', night = '深,#000000,日間,沒存', a = await look(day); await p.emulateMedia({ colorScheme: 'dark' }); const b = await look(night); await p.emulateMedia({ colorScheme: 'light' }); t.ok('沒選過就跟著系統，系統變了也跟著變', a === day && b === night, a + '／' + b);
    const dark = '深,#000000,日間,dark'; await p.click('#btnTheme'); const c = await look(dark); await p.reload(); const d = await look(dark); t.ok('按一下變成夜間，重新整理還在', c === dark && d === dark, c + '／' + d);
    await p.click('#btnTheme'); await p.emulateMedia({ colorScheme: 'dark' }); await p.reload(); await wait(200); const e = await look('淺,#ffffff,夜間,light'); t.ok('選了日間，系統是夜間也不變', e === '淺,#ffffff,夜間,light', e);
    const h = await open('', { colorScheme: 'light' }); t.ok('首頁的狀態列跟著開場的深色', await h.evaluate(() => K.$('meta[name=theme-color]').content) === '#000000'); p.errs.push(...h.errs); return p;
  },

  async links(t) {
    const p = await open(), r = await p.evaluate(() => {
      const bad = [], A = K.$$('[data-go]'); A.forEach(a => { const { go, q } = a.dataset; if (!K.sec(go)) bad.push('沒有這一節 ' + go); if (q && !K.sec(go)?.contains(document.getElementById('q' + q))) bad.push('沒有這一題 ' + q); if (a.id !== 'barGo' && a.id !== 'resume' && a.getAttribute('href') !== (q ? '#q' + q : '#s' + go)) bad.push(`${K.brief(a)} 的 href 和 data-go 不同`) });
      K.$$('[data-to]').forEach(a => { if (!document.getElementById(a.dataset.to)) bad.push('首頁沒有這一段 ' + a.dataset.to) }); K.$$('a:not([data-go])').forEach(a => { const h = a.getAttribute('href') || ''; if (!/^https:\/\//.test(h)) bad.push('奇怪的連結 ' + h); if (a.target && !/noopener/.test(a.rel)) bad.push('少了 noopener ' + h) }); return { n: A.length, bad: K.uniq(bad) };
    }); t.ok(`${r.n} 個站內連結都有目標`, !r.bad.length, few(r.bad));
    const c = await p.evaluate(() => { K.go('A'); const i = K.$$('#sA .chk-list input'); [0, 3, 5].forEach(k => i[k].click()); i[3].click(); return i.length }); await p.reload(); const k = await p.evaluate(() => K.$$('#sA .chk-list input').map((x, i) => x.checked ? i : -1).filter(i => i >= 0).join()); t.ok(`檢核表 ${c} 項，打勾會記住`, k === '0,5', k);
    await p.evaluate(() => K.go('C')); await p.click('.lic summary'); await p.waitForFunction(() => K.$('.lic pre').textContent.length > 1000, null, { timeout: 5000 }).catch(() => { }); t.ok('授權全文打得開', (await p.textContent('.lic pre')).length > 1000);
    return p;
  },

  async nojs(t) {
    const p = await open('', { js: false, q: '' }), r = await p.evaluate(() => {
      const { $$, seen } = K, S = $$('main>section:not(.home,#sW)'), hid = (s, f = e => !seen(e)) => $$(s).filter(f).length;
      return { sec: S.filter(s => !seen(s) || s.offsetHeight < 400).map(s => s.id), n: S.length, why: hid('.why,.rev'), ans: $$('.q:not([data-y=open])').filter(q => getComputedStyle(K.$('.br i', q), '::after').content !== `"${q.dataset.a}"` && !getComputedStyle(K.$('.br i', q), '::after').content.includes('attr')).length, sim: $$('.sim').filter(s => !K.$('.stage svg', s) || !seen(K.$('.stage svg', s)) || s.querySelector('.ctl')).map(s => s.dataset.sim), sims: $$('.sim').length, dead: $$('button').filter(b => seen(b) && !b.matches('.op')).map(b => (b.closest('.home') ? '首頁的' : '') + K.brief(b)), over: $$('main>section:not(.home)').flatMap(s => seen(s) ? K.layout(s).over : []), home: $$('.home :is(h2,h3),.home .beat:has(h2,h3)').filter(e => !seen(e) || +getComputedStyle(e).opacity < .9).map(K.brief), msg: seen(K.$('.nojs-msg')) };
    });
    t.ok(`關掉 JavaScript：${r.n} 節全部攤開`, !r.sec.length && r.msg, r.sec.join()); t.ok('關掉 JavaScript：答案和說明都看得到', !r.why && !r.ans, `${r.why} 段說明、${r.ans} 個答案看不到`); t.ok(`關掉 JavaScript：${r.sims} 個模擬器都有第一張圖`, !r.sim.length, r.sim.join()); t.ok('關掉 JavaScript：首頁的字都在', !r.home.length, few(r.home)); t.ok('關掉 JavaScript：沒有按了沒反應的按鈕、沒有左右溢出', !r.dead.length && !r.over.length, few([...r.dead, ...r.over])); return p;
  },

  /* 下載回來直接點兩下打開（file://）：瀏覽器不讓 WebGL 讀圖片，要用圖片的場景改用定格的圖，其他場景照常動。字型載不進來不算錯，會用系統字型 */
  async disk(t) {
    const p = await open('', { url: 'file://' + path.join(ROOT, 'index.html'), q: '' }), n = await p.evaluate(() => K.$$('.scene').length), seen = [], bad = [];
    for (let i = 0; i < n; i++) {
      await p.evaluate(i => { const e = K.$$('.scene')[i]; scrollTo({ top: scrollY + e.getBoundingClientRect().top + (i ? (e.offsetHeight - innerHeight) * .43 : 0), behavior: 'instant' }) }, i); await wait(500);      /* 場景捲到附近才會啟動 */
      const r = await p.evaluate(i => { const e = K.$$('.scene')[i], on = x => x && K.seen(x) && +getComputedStyle(x).opacity > .1; return { name: e.className.replace(/scene|dark|no-gl| /g, ''), still: e.matches('.no-gl') && on(K.$('.still', e)), live: !e.matches('.no-gl') && on(K.$('canvas', e)), text: K.$$('.beat,.copy', e).some(on) } }, i);
      seen.push(r.name + (r.still ? '定格' : '會動')); if (r.still === r.live || !r.text) bad.push(JSON.stringify(r));
    }
    t.ok(`從電腦直接打開：${n} 個場景都有畫面和字（${seen.join('、')}）`, n > 0 && !bad.length, few(bad));
    t.ok('從電腦直接打開：可以作答', await p.evaluate(() => { K.go('1'); const q = K.$('#s1 .q'); K.answer(q, 'right'); return q.classList.contains('done') }));
    p.errs = p.errs.filter(e => !/font|ERR_FAILED/.test(e)); return p;
  },

  async offline(t) {
    const s = await serve(), p = await open('', { url: s.url, serviceWorkers: 'allow', q: 'assets/licenses.txt' });
    /* 同一個網域還有別的網站：先放兩個別人的快取，和一個自己的舊版本 */
    await p.evaluate(async () => { for (const n of ['tides-1', 'other', 'solunar-old']) await (await caches.open(n)).put('x', new Response('1')) });
    await p.goto(s.url + '?only=none'); for (let i = 0; i < 100 && !await p.evaluate(async () => !!navigator.serviceWorker.controller && !(await caches.keys()).includes('solunar-old')); i++) await wait(100);
    const k = await p.evaluate(() => caches.keys()); t.ok('快取只清自己的舊版本，不動別的網站', k.includes('tides-1') && k.includes('other') && !k.includes('solunar-old') && k.filter(n => n.startsWith('solunar-')).length === 1 && k.length === 3, k.join());
    const miss = await p.evaluate(async () => { const c = await caches.open((await caches.keys()).find(n => n.startsWith('solunar-'))), have = (await c.keys()).map(r => new URL(r.url).pathname.split('/').pop()), src = [document.documentElement.outerHTML, ...await Promise.all(K.$$('script[src],link[rel=stylesheet]').map(e => fetch(e.src || e.href).then(r => r.text())))].join(); return K.uniq([...src.matchAll(/(?:asset\(['"]|assets\/|url\()([\w-]+\.(?:webp|png|jpg|svg|woff2|js|css|txt|mp4))/g)].map(m => m[1])).filter(n => !have.includes(n) && !/^(icon-|share)/.test(n)) }); t.ok('頁面用到的檔案都在離線清單裡', !miss.length, miss.join());
    await s.close(); p.errs.length = 0; const go = async h => { await p.goto('about:blank'); await p.goto(s.url + h); await wait(150); return cur(p) };
    const a = [await go('?only=none'), await go('?only=none#s9'), await go('?only=none#q18-1'), await go('index.html#sC')].join(); t.ok('斷線後打得開首頁、第 9 節、某一題', a === '0,9,18,C', a);
    const m = await p.evaluate(async () => { const pic = n => { const i = new Image(); i.src = 'assets/' + n; return i.decode().then(() => i.naturalWidth > 0, () => false) }, font = async f => (await document.fonts.load(f, '月s')).some(x => x.status === 'loaded'); K.go('12'); const sim = !!K.$('#s12 .sim .stage svg') && !!K.$('#s12 .sim .ctl'); return { 字型: await font('700 16px "Solunar Sans"') && await font('700 16px "Solunar TC"'), 月球: await pic('moon.webp') && await pic('phases.webp'), 地球: await pic('earth.webp'), 樣式: getComputedStyle(K.$('.bar')).position === 'fixed', 模擬器: sim } }); t.ok('斷線後字型、月球、地球、樣式、模擬器都在', Object.values(m).every(Boolean), JSON.stringify(m));
    await p.evaluate(() => { K.go('C'); K.$('.lic summary').click() }); await wait(300); t.ok('斷線後授權全文打得開', (await p.textContent('.lic pre')).length > 1000); await p.reload(); t.ok('斷線後重新整理也行', await cur(p) === 'C'); return p;
  },

  /* 每一節在四種寬度：答案全部攤開（對、錯、只看詳解各三分之一） */
  async layout(t) {
    const one = async w => {
      const p = await open('', { viewport: { width: w, height: w > 800 ? 900 : 844 }, hasTouch: w < 800 }), all = { over: [], table: [], cut: [], edge: [], small: [], lone: [], split: [], fig: [] };
      const add = r => Object.keys(r).forEach(k => all[k].push(...r[k])); for (const id of await p.evaluate(() => K.ids().slice(1))) add(await p.evaluate(([id, w]) => { const S = K.unfold(id), r = K.layout(S), n = id + ' '; r.fig = w === 390 ? K.$$('svg', S).flatMap(s => K.figure(s).map(x => (s.dataset.f || s.closest('.sim')?.dataset.sim) + ' ' + x)) : []; Object.keys(r).forEach(k => r[k] = r[k].map(x => '第 ' + n + x)); return r }, [id, w]));
      add(await p.evaluate(() => K.layout(K.$('.bar')))); await p.click('#btnToc'); add(await p.evaluate(() => { K.still(); return K.layout(K.$('#toc')) })); await p.fill('#find', '月'); add(await p.evaluate(() => K.layout(K.$('#toc'))));
      t.ok(`寬 ${w}：每一節和抽屜都沒有左右溢出`, !all.over.length, few(all.over)); t.ok(`寬 ${w}：沒有被切掉、貼到邊緣的字`, !all.cut.length && !all.edge.length, few([...all.cut, ...all.edge])); t.ok(`寬 ${w}：句子沒有被粗體字拆開`, !all.split.length, few(all.split)); if (w < 800) t.ok(`寬 ${w}：按鈕和連結都夠大（44px）`, !all.small.length, few(all.small)); if (w < 400) t.ok(`寬 ${w}：標題最後一行不會只剩一個字`, !all.lone.length, few(all.lone));
      if (w === 390) t.ok('每一張圖的字都在畫布裡，沒有重疊', !all.fig.length, few(all.fig)); if (all.table.length) t.note(`寬 ${w} 要左右捲的表格：${few(all.table)}`); return p.errs;
    }; return { errs: (await Promise.all([360, 390, 768, 1440].map(one))).flat() };
  },

  /* 首頁：真的把動畫跑起來，從頭捲到尾 */
  async home(t) {
    const errs = [], one = async w => {
      const p = await open('', { q: '', viewport: { width: w, height: w > 800 ? 900 : w < 390 ? 640 : 844 }, hasTouch: w < 800 }), bad = await p.evaluate(async () => { const o = new Set(), tick = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 1.3) { scrollTo(0, y); await tick(); if (document.documentElement.scrollWidth > innerWidth) o.add('整頁寬 ' + document.documentElement.scrollWidth) } const r = K.layout(K.sec('0')); r.over.forEach(x => o.add(x)); if (innerWidth < 400) r.lone.forEach(x => o.add('標題剩一個字 ' + x)); return [...o] });
      t.ok(`首頁寬 ${w}：從頭捲到尾沒有左右溢出`, !bad.length, few(bad)); errs.push(...p.errs); await p.context().close();
    }; await one(360); await one(390); await one(768); await one(1440);
    /* 月曆：考前、考試當天、考完、離考試還很久，都要畫得出來；每一天都點一次 */
    const p = await open(), out = [], ok = []; for (const d of ['2026-12-24', '2027-01-21', '2027-01-22', '2027-01-25', '2026-07-01', '2028-02-29']) {
      await p.clock.setFixedTime(new Date(d + 'T10:00:00+08:00')); await p.reload();
      const r = await p.evaluate(() => { const B = K.$$('.moons button'), bad = []; B.forEach(b => { b.click(); const t = K.$('.day-t').textContent; if (!/農曆/.test(t) || !/升起|落下/.test(t) || !/\d 月 \d/.test(K.$('.day-h').textContent) || !K.$('.day-c svg') || K.$$('.moons [aria-pressed=true]').length !== 1) bad.push(b.getAttribute('aria-label')) }); return { big: K.$('.until .big').textContent, n: B.length, today: K.$$('.moons .td').length, exam: K.$$('.moons .xm').length, bad, nan: /NaN|undefined/.test(K.$('.until').innerHTML) } });
      (!r.big || r.n < 3 || r.today !== 1 || r.bad.length || r.nan || /學測/.test(r.big) !== r.exam > 0 ? out : ok).push(`${d.slice(2)} ${r.big}${r.n} 天${r.bad.join()}`);
    }
    t.ok('月曆：不同日期都畫得出來，每一天都點得開', !out.length, few(out)); return { errs: [...errs, ...p.errs] };
  },

  /* 首頁一頁一頁翻。先看每一頁播完的樣子：減少動態時到了就是播完，四種畫面大小都看；再用真的觸控滑滑看 */
  async pages(t) {
    const errs = [], look = async (w, h) => {
      const p = await open('', { q: '', viewport: { width: w, height: h }, deviceScaleFactor: .5, reducedMotion: 'reduce' }), r = await p.evaluate(async () => {
        const { $, $$ } = K, bad = [], box = e => e.getBoundingClientRect(), tick = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), hit = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2; let n = 0;
        const shown = e => { for (; e && !e.matches('.scene'); e = e.parentElement) { const s = getComputedStyle(e); if (+s.opacity < .4 || s.visibility === 'hidden' || s.display === 'none') return false } return true };
        const words = (root, skip) => { const o = [], W = document.createTreeWalker(root, 4); for (let x; x = W.nextNode();) { const e = x.parentElement, s = x.data.trim(); if (!s || e.closest('style,title,desc,.vh,' + skip) || !shown(e)) continue; const R = document.createRange(); R.selectNodeContents(x); for (const r of e.ownerSVGElement ? [box(e)] : R.getClientRects()) if (r.width > 1 && r.bottom > 0 && r.top < innerHeight) o.push([s.slice(0, 10), r]) } return o };
        for (const S of $$('.home>.scene')) {
          const pin = $('.pin', S), beats = $$('.beat', S), bar = $('.remote', S), name = S.className.split(' ').find(c => !/^(scene|dark|no-gl)$/.test(c));
          for (let i = 0; i < beats.length; i++) {
            const no = x => bad.push(`${name} 第 ${i + 1} 頁：${x}`); n++; scrollTo({ top: scrollY + box(S).top + i * pin.offsetHeight, behavior: 'instant' });
            for (let k = 0; k < 90 && S.dataset.done !== '' + i; k++) await tick(); await tick(); if (S.dataset.done !== '' + i) { no('沒有播到最後'); continue }
            const b = box(bar), text = words(beats[i], '.x'), rest = words(pin, '.beat,.remote'), nav = box($('.bar')).bottom, ask = $('.remote-ask', bar), [a] = words(ask, '.x');
            if (!text.length) no('沒有字幕'); if (beats.some((e, k) => k !== i && shown(e))) no('兩頁的字幕同時出現');
            text.forEach(([s, r]) => { if (r.top < nav - 1) no(`「${s}」跑到導覽列下面`); if (r.left < 0 || r.right > innerWidth) no(`「${s}」超出畫面`); if (hit(r, b)) no(`控制列蓋到「${s}」`); rest.forEach(([z, q]) => hit(r, q) && no(`「${s}」和「${z}」疊在一起`)) });
            rest.forEach(([s, r]) => hit(r, b) && no(`控制列蓋到「${s}」`)); if (a && a[1].right > box($('.remote-knob', bar)).left + 1) no(`提示太長「${ask.textContent}」`);
          }
        }
        return { n, bad: K.uniq(bad) };
      });
      t.ok(`${w}×${h}：${r.n} 頁都播到最後，字沒有疊在一起，也沒有被控制列蓋住`, r.n > 5 && !r.bad.length, few(r.bad, 8)); errs.push(...p.errs); await p.context().close();
    };

    /* 用手指。每一個觸控點自己帶時間，和真的手指一樣密。關掉 WebGL 比較快，翻頁和播放是同一套程式 */
    const hand = async o => {
      const p = await open('', { q: '', gl: false, hasTouch: true, isMobile: true, ...o }), cdp = await p.context().newCDPSession(p); p.touch = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
      p.swipe = async (dx, dy, ms) => {
        const x = 195 - dx / 2, y = 420 + dy / 2, n = Math.ceil(ms / 8), t0 = Date.now(), all = [], touch = (type, i) => all.push(cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * i / n, y: y - dy * i / n }], timestamp: (t0 + i * 8) / 1000 }));
        touch('touchStart', 0); for (let i = 1; i <= n; i++) { await wait(Math.max(0, t0 + i * 8 - Date.now())); touch('touchMove', i) } touch('touchEnd', n + .5); await Promise.all(all);
      };
      return p;
    };
    const flick = async (o, list, name) => {
      const p = await hand(o), odd = [], stops = await p.evaluate(() => { window.Y = []; window.slow = 0; let was = 0; addEventListener('scroll', () => Y.push(scrollY)); const tick = t => { slow = Math.max(slow, t - was); was = t; requestAnimationFrame(tick) }; requestAnimationFrame(t => tick(was = t)); return K.$$('.home>:is(.scene,.band)').flatMap(e => Array.from({ length: Math.max(1, K.$$('.beat', e).length) }, (_, i) => Math.round(e.getBoundingClientRect().top + scrollY + i * innerHeight))).slice(0, 14) }); await wait(600); let i = 0, busy = 0;
      for (const [dy, ms] of list) {
        const s = Math.sign(dy), to = i + s, say = x => odd.push(`滑 ${dy}px／${ms} 毫秒：${x}`); await p.evaluate(() => { Y = [scrollY]; slow = 0 }); await p.swipe(0, dy, ms); let y = 0, n = 0; for (let k = 0; k < 60 && n < 4; k++) { await wait(80); const v = await top(p); n = v === y && stops.some(q => Math.abs(q - v) < 4) ? n + 1 : 0; y = v } i = stops.findIndex(v => Math.abs(v - y) < 4); if (i !== to) { say(`從第 ${to - s + 1} 頁到了 ${i < 0 ? y + ' 像素' : `第 ${i + 1} 頁`}`); if (i < 0) break }
        const back = await p.evaluate(s => { let m = Y[0] * s, b = 0; for (const y of Y) { m = Math.max(m, y * s); b = Math.max(b, m - y * s) } return [Math.round(b), Math.round(slow)] }, s); if (back[0] > 80 && (back[1] < 90 || ++busy > 4)) say(`中間往回跳了 ${back[0]} 像素`);      /* 檢查一起跑時，電腦有時會停住十分之一秒以上，那一下不算 */
      }
      t.ok('手指滑一下剛好一頁，中間不會往回跳：' + name, !odd.length, few(odd)); errs.push(...p.errs);
    };
    const flicks = () => flick({}, [[260, 110], [420, 110], [180, 300], [520, 140], [300, 60], [640, 120], [240, 260], [420, 110], [-420, 110], [-240, 260]], '輕輕滑、慢慢滑、用力滑、往回滑').then(() => flick({ reducedMotion: 'reduce' }, [[420, 110], [640, 90], [240, 260], [-520, 110]], '開了「減少動態」也一樣'));
    /* 到了一頁，動畫自己播；播完控制列才展開。左右拖可以自己控制，放手停在那裡。圖一停下來就不再重畫，手機才不會發燙 */
    const film = async () => {
      const p = await hand(), at = 4, look = () => p.evaluate(() => { const S = K.$('.scene.sun'); return { page: +S.dataset.page, play: K.$('.remote', S).dataset.play, k: +getComputedStyle(K.$('.pin', S)).getPropertyValue('--k'), y: Math.round(scrollY) } }), until = async f => { for (const t0 = Date.now(); ; await wait(60)) { const s = await look(); if (f(s) || Date.now() - t0 > 20000) return s } }, still = async () => { await until(s => s.play === 'stop'); await wait(400); return look() };
      const go = async s => p.touchscreen.tap(...await p.evaluate(s => { const r = K.$('.scene.sun ' + s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, s)), say = (n, v, ...x) => t.ok(n, v, JSON.stringify(x));
      const draws = () => p.evaluate(() => new Promise(done => { const R = window.requestAnimationFrame; let n = 0, f = 0; window.requestAnimationFrame = g => { n++; return R(g) }; const next = () => { if (++f < 40) return R(next); window.requestAnimationFrame = R; done(n / f) }; R(next) }));      /* 每一格畫幾次 */
      await p.evaluate(i => scrollTo({ top: scrollY + K.$('.scene.sun').getBoundingClientRect().top + i * innerHeight, behavior: 'instant' }), at); const a = await until(s => s.page === at && s.play === 'play' && s.k > .1), b = await until(s => s.k > .6), c = await until(s => s.play === 'done'); say('到了一頁，手不用動，動畫自己播到最後', a.k > .1 && a.k < b.k && b.k < 1 && c.play === 'done' && a.y === c.y, a, b, c);
      await wait(3300); await p.swipe(-170, 0, 260); const d = await still(); say('左右拖可以自己控制，放手停在那裡，不會翻頁', d.play === 'stop' && d.k > .2 && d.k < .8 && d.page === at && d.y === c.y, d);
      await go('.remote-go'); const e = await until(s => s.play === 'done'); await wait(900); await p.swipe(130, 0, 260); const f = await still(); say('已經播到底又往前拖：從頭跟著手指再走一次', e.play === 'done' && f.play === 'stop' && f.k > .1 && f.k < .7 && f.page === at, e, f);
      await p.touch('touchStart', [150, 400]); for (const x of [165, 185, 205]) await p.touch('touchMove', [x, 400]); await p.touch('touchStart', [205, 400], [300, 500]); await p.touch('touchMove', [215, 400], [300, 500]); await p.touch('touchEnd'); await wait(300); const g = await p.evaluate(() => !!K.$('.held')); say('拖到一半，另一隻手指也碰到：放手以後不會卡在拖的樣子', !g);
      await go('.remote-go'); await until(s => s.play === 'done'); await wait(900); await go('.remote-go'); const h = await until(s => s.play === 'play' && s.k > .05 && s.k < .9); await go('.remote-go'); const i = await until(s => s.play === 'stop'); await wait(5600); const j = await look(), n0 = await draws(); await go('.remote-next'); const k = await until(s => s.page === at + 1 && s.play === 'play'); await wait(500); const n1 = await draws(); say('控制列：接著播、重播、暫停、下一頁', h.play === 'play' && i.play === 'stop' && i.k === j.k && k.page === at + 1, h, i, j, k); say('播的時候一格只畫一次，停下來就不再重畫', n0 === 0 && n1 > .5 && n1 < 1.2, n0, n1); errs.push(...p.errs);
    };
    /* 滾輪撥一格、觸控板一撥（後面跟著一長串愈來愈小的慣性），都只翻一頁。鍵盤按一下翻一頁 */
    const wheel = async () => {
      const p = await open('', { q: '', gl: false, viewport: { width: 1440, height: 900 } }), cdp = await p.context().newCDPSession(p), roll = async (n, by, ms) => { const t0 = Date.now(), all = []; for (let i = 0; i < n; i++) { await wait(Math.max(0, t0 + i * ms - Date.now())); all.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 450, deltaX: 0, deltaY: by(i), timestamp: (t0 + i * ms) / 1000 })) } await Promise.all(all) }, y0 = await p.evaluate(() => Math.round(K.$('.scene.sun').getBoundingClientRect().top + scrollY)), run = async f => { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y0 + 900); await wait(900); await f(); let y = -1; for (let n = 0, t0 = Date.now(); n < 5 && Date.now() - t0 < 9000;) { await wait(120); const v = await top(p); n = v === y && (v - y0) % 900 === 0 && (v !== y0 + 900 || Date.now() - t0 > 3000) ? n + 1 : 0; y = v } return Math.round((y - y0) / 9) / 100 };      /* 等到真的動了、又停在某一頁上。整套檢查一起跑時畫面很慢，不能只等固定的時間 */
      const r = [await run(() => roll(1, () => 100, 0)), await run(() => roll(1, () => -100, 0)), await run(() => roll(4, () => 100, 50)), await run(() => roll(70, i => 80 * .94 ** i + 1, 16))]; t.ok('滾輪撥一格、連撥幾格、觸控板撥一下，都只翻一頁', r.join() === '2,0,2,2', r.join());
      const k = []; for (const x of ['ArrowDown', 'PageDown', 'Space', 'ArrowUp', 'Shift+Space']) k.push(await run(() => p.keyboard.press(x))); k.push(await run(async () => { for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown') })); t.ok('鍵盤按一下翻一頁，連按三下翻三頁', k.join() === '2,2,2,0,0,4', k.join());
      await p.evaluate(y => { scrollTo({ top: y, behavior: 'instant' }); }, y0 + 4 * 900); await p.waitForFunction(i => K.$('.scene.sun').dataset.page === '' + i, 4); await wait(900); await p.evaluate(() => { const r = K.$('.scene.sun .remote'); if (r.dataset.play !== 'play') K.$('.remote-go', r).click(); K.$('input', r).focus({ preventScroll: true }) }); await wait(900); await p.keyboard.press('ArrowRight'); await wait(500); const s = () => p.evaluate(() => K.$('.scene.sun .remote').dataset.play + ' ' + K.$('.scene.sun .remote input').value), u = await s(); await p.keyboard.press('ArrowRight'); await wait(500); const v = await s(); t.ok('鍵盤在滑桿上：正在播就先停，一次走百分之五', u.startsWith('stop') && v.startsWith('stop') && Math.abs(v.slice(5) - u.slice(5) - .05) < .002, u + '，' + v); errs.push(...p.errs);
    };
    await Promise.all([look(390, 844).then(() => look(844, 390)).then(() => look(360, 640)).then(() => look(1440, 900)), film(), flicks().then(wheel)]); return { errs };
  },

  /* 模擬器：每個滑桿拉到兩端和中間，每個按鈕按一次，考考自己每個選項都答一次 */
  async sims(t) {
    const p = await open(), list = await p.evaluate(() => K.$$('.sim').map(s => [s.closest('section').id.slice(1), s.dataset.sim])); let steps = 0; const bad = [], dead = [], dim = {};
    for (const [id, name] of list) {
      const r = await p.evaluate(async ([id, name]) => {
        const { $, $$ } = K; K.go(id); const E = $(`#s${id} [data-sim=${name}]`), bad = [], dead = [], dim = {}; let n = 0; const pic = () => $('.stage', E).innerHTML + $('.readout', E).innerHTML, svg = () => $('.stage svg', E);
        const look = async w => { n++; const s = svg(); if (/NaN|undefined|Infinity/.test(E.textContent + $('.stage', E).innerHTML)) bad.push(`${w}：出現算錯的數字`); if (s && K.seen(s)) { K.figure(s).forEach(x => bad.push(`${w}：${x}`)); for (const c of ['light', 'dark']) { K.theme(c); Object.entries((await K.labels(s)).low).forEach(([k, v]) => dim[`${c === 'dark' ? '夜間' : '日間'}${k}`] ??= v.toFixed(1)) } } const o = K.layout(E.parentElement.closest('section')).over; o.forEach(x => bad.push(`${w}：${x}`)) };
        await look('一開始'); const buttons = () => $$('.ctl button', E).filter(b => K.seen(b) && !b.closest('.quiz') && !b.matches('.play'));
        const slide = async w => { for (const [i, r] of $$('input[type=range]', E).entries()) { if (!K.seen(r)) continue; const all = new Set(), v0 = r.value, set = async v => { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); all.add(pic()); await look(`${w}滑桿 ${i + 1} 在 ${r.value}`) }; for (const q of [0, .5, 1]) await set(+r.min + (r.max - r.min) * q); if (all.size < 3) dead.push(`${w}滑桿 ${i + 1}`); await set(v0) } };
        await slide(''); for (let i = 0; i < buttons().length; i++) { const b = buttons()[i], on = b.getAttribute('aria-pressed') === 'true', a = pic(); b.click(); if (!on && pic() === a) dead.push('「' + b.textContent + '」'); await look('「' + b.textContent + '」') }
        /* 播放：畫面會動，再按一次會停。電腦忙的時候第一格會晚一點，最多等 2 秒 */
        const play = $('.play', E); if (play) { const a = pic(); play.click(); for (let i = 0; i < 40 && pic() === a; i++) await new Promise(r => setTimeout(r, 50)); if (pic() === a) dead.push('播放'); await look('播放中'); if (play.textContent === '暫停') play.click(); const c = pic(); await new Promise(r => setTimeout(r, 90)); if (pic() !== c) dead.push('暫停') }
        /* 考考自己 */
        for (let i = 0; i < 4 && $('.go', E); i++) { $('.go', E).click(); const rows = $$('.quiz .chips', E); if (!rows.length) { dead.push('考考自己'); break } await look('出題'); rows.forEach(x => x.children[i % x.children.length].click()); if (!$('.quiz :is(.ok,.no)', E)) dead.push('考考自己沒有批改'); await look('批改') }
        return { n, bad: K.uniq(bad), dead: K.uniq(dead), dim };
      }, [id, name]); steps += r.n; bad.push(...r.bad.map(x => name + ' ' + x)); dead.push(...r.dead.map(x => name + ' ' + x)); Object.entries(r.dim).forEach(([k, v]) => dim[`${name} ${k} ${v}`] = 1);
    }
    t.ok(`${list.length} 個模擬器，${steps} 種設定：數字都對、字在圖裡、沒有重疊`, !bad.length, few(bad, 6)); t.ok('每個滑桿和按鈕按了都有變化', !dead.length, few(dead, 6)); t.ok('模擬器圖上的字，日間和夜間都看得清楚', !Object.keys(dim).length, few(Object.keys(dim), 6)); return p;
  },

  /* 科學計算機：真的按鍵算、用鍵盤打、用手指拖 */
  async calc(t) {
    const TO = { '×': '*', '÷': '/', '−': '-', '²': 'sq', '³': 'cu', '⁻¹': 'inv', '√': 'sqrt', '∛': 'cbrt', 'π': 'pi', 'Ans': 'ans', '10^': 'p10', 'e^': 'pe', 'ʸ√': 'r' }, split = s => s.match(/a?(?:sin|cos|tan)|log|ln|Ans|10\^|e\^|⁻¹|ʸ√|[^ ]/g).map(k => TO[k] || k);
    const setup = () => {
      const C = s => document.querySelector('#calc ' + s); window.C = C;
      window.tap = ks => ks.forEach(k => { if (!C(`[data-k="${k}"]`)) C('[data-k="2nd"]').click(); C(`[data-k="${k}"]`).click() });
      window.read = () => { const f = e => [...e.childNodes].map(n => n.nodeType === 3 ? n.data : n.matches('sup,.l1,.l2') ? '^' + f(n) : f(n)).join(''); return f(C('.calc-r')) };
      window.sum = ks => { tap(['ac', ...ks, '=']); return read() };
    };
    const start = async (hash = '#s7', o = {}) => { const p = await open(hash, { viewport: { width: 390, height: 664 }, hasTouch: true, ...o }); await p.evaluate(setup); return p }, errs = [];
    let p = await start(); await p.click('#btnCalc');
    const CASES = `1+2×3=7|(1+2)×3=9|2−−3=−1|−3²=−9|(−3)²=9|2^3^2=512|2^−3=0.125|4÷2π=6.28318530718|0.1+0.2=0.3|1.1−1−0.1=0|1÷3=0.333333333333|6E3÷2E3=3|1.5E8÷3E5=500|6E3²=36,000,000|5E−7×2=1×10^−6|9E11+1E11=1×10^12
√(9.8×4000)×3.6=712.763635436|1.56×8²×3600÷8÷1000=44.928|50000÷1500÷365×1000=91.3242009132|8÷2^3=1|1÷0.05=20|√16+9=13|√(16+9)=5|√5!=10.9544511501|√3²=3|2^√9=8|√√16=2|2³=8|∛−27=−3|3ʸ√8=2|4ʸ√81=3|10^3=1,000|e^0=1|log1000=3|lne=1|5!=120|0!=1|4⁻¹=0.25|3²²=81
sin30=0.5|cos60=0.5|tan45=1|sin180=0|cos90=0|asin1=90|acos0=90|atan1=45|2sin30=1|sin23.5=0.398749068925|.5+.25=0.75|007=7|123456×98765=12,193,131,840|2^100=1.26765060023×10^30`.split(/[|\n]/).map(x => x.trim().match(/^(.*?)=(.*)$/).slice(1));
    const ERR = { '1÷0': '不能除以 0', '√−4': '負數不能開平方根', 'log0': '裡面的數要大於 0', 'tan90': '這個角度的 tan 沒有定義', 'asin2': '裡面的數要在 −1 到 1 之間', '2.5!': '階乘只能算 0 到 170 的整數', '171!': '階乘只能算 0 到 170 的整數', '5+': '算式還沒打完', '2^': '算式還沒打完', '−8^0.5': '−2.82842712475', '(−8)^0.5': '負數不能算這種次方', '9E99^9': '數字太大，算不出來', '0^0': '0 的 0 次方沒有定義', '2ʸ√−4': '負數不能開偶數次方根' };
    const all = [...CASES, ...Object.entries(ERR)], got = await p.evaluate(a => a.map(k => sum(k)), all.map(([k]) => split(k))), miss = all.flatMap(([k, want], i) => got[i] === want ? [] : [`${k} 應該是 ${want}，算成 ${got[i]}`]); const used = new Set(all.flatMap(([k]) => split(k))), idle = (await p.evaluate(() => { const k = () => [...document.querySelectorAll('#calc [data-k]')].map(b => b.dataset.k), a = k(); C('[data-k="2nd"]').click(); a.push(...k()); C('[data-k="2nd"]').click(); return a })).filter(k => !used.has(k) && !['2nd', 'del', 'ac', 'ans', '='].includes(k));
    t.ok(`${all.length} 個算式，每一鍵都用到，答案和錯誤說明都對`, !miss.length && !idle.length, few([...miss, ...idle]));
    const more = await p.evaluate(() => {
      const o = {}, x = () => C('.calc-x').getAttribute('aria-label').slice(3), up = () => [...C('.calc-x').querySelectorAll('[data-i]')].map(e => e.matches('.l2') ? 2 : e.matches('.l1') ? 1 : 0).join('');
      sum(['1', '/', '3']); tap(['*', '3', '=']); o.接著算不會少掉位數 = read() === '1'; tap(['+']); o.接著算會帶上一個答案 = x() === '1+'; tap(['ac', '5', '+', 'ans', '=']); o.Ans = read() === '6';
      tap(['ac', '2', '^', '3', '^', '2', '*', '5']); o.次方寫成上標 = up() === '0011200' || up(); tap(['ac', '6', 'E', '-', '1', '2', '+', '1']); o.科學記號寫成上標 = up() === '0011100' || up(); tap(['ac', '3', 'r', '8']); o.根號前面的次數寫成上標 = up() === '100' || up();
      tap(['ac', 'sin', '3', '0']); o.少打的括號先補上 = C('.calc-q')?.textContent === ')' && read() === '= 0.5'; tap(['del', 'del', 'del']); o.刪到空白 = x() === '空白' && read() === '';
      tap(['ac', '1', '+', '*', '2']); o.連按兩個運算符號留後一個 = x() === '1×2'; tap(['ac', '1', '.', '5', '.', '2']); o.一個數只有一個小數點 = x() === '1.52'; tap(['ac', '1', 'E', '5', '.', 'E', '2']); o.次方裡沒有小數點 = x() === '1×10^52' || x(); tap(['ac', ')', '*', '!']); o.不能放的鍵沒有反應 = x() === '空白';
      sum(['1', '2', '3', '4', '5', '*', '1']); C('[data-do=sci]').click(); o.改成科學記號 = read() === '1.2345×10^4' || read(); C('[data-do=sci]').click(); tap(['ac', 'sin', 'pi', '/', '6', '=']); const a = read(); C('[data-do=rad]').click(); tap(['=']); o.度換成弧度 = a === '0.00913839539718' && read() === '0.5' || a + '／' + read(); C('[data-do=rad]').click();
      C('[data-do=const]').click(); const n = C('.calc-l').querySelectorAll('[data-n]').length, bad = []; for (let i = 0; i < n; i++) { if (C('.calc-l').hidden) C('[data-do=const]').click(); tap(['ac']); const b = C(`.calc-l [data-n="${i}"]`), want = b.querySelector('b').textContent; b.click(); if (C('.calc-x').textContent.replace(/\s/g, '') !== want.replace(/,/g, '')) bad.push(want) } o.常數填進去的就是寫的那個數 = n > 5 && !bad.length || n + bad.join();
      tap(['ac', '2', '*']); C('[data-do=past]').click(); const h = C('.calc-l b').textContent.slice(2); C('.calc-l button').click(); tap(['=']); o.紀錄可以拿來用 = +read() === 2 * h || h + '／' + read(); o.焦點回到算式 = document.activeElement === C('.calc-x'); return o;
    }); const off = Object.entries(more).filter(([, v]) => v !== true); t.ok(`${Object.keys(more).length} 種按法都照規矩`, !off.length, few(off.map(x => x.join('：'))));

    /* 存起來的東西，和作答紀錄分開 */
    await p.evaluate(() => K.answer(K.$('#s7 .q'), 'right')); const kept = await p.evaluate(() => { const k = document.documentElement.dataset.key; C('[data-do=rad]').click(); return [localStorage.getItem(k), JSON.parse(localStorage.getItem(k + '-calc')).h.length] }); await p.reload(); await p.evaluate(setup); await p.click('#btnCalc');
    const back = await p.evaluate(() => { const k = document.documentElement.dataset.key; C('[data-do=past]').click(); return [localStorage.getItem(k), C('.calc-l').querySelectorAll('li').length, C('[data-do=rad]').textContent] }); t.ok('重新整理以後紀錄和角度單位還在，作答紀錄沒有被動到', back[0] === kept[0] && back[1] === kept[1] && back[1] <= 30 && back[2] === '弧度', JSON.stringify([kept[1], back.slice(1)])); errs.push(...p.errs);

    /* 不擋住題目：後面照樣能捲、能作答，最後一題捲得上來；打開目錄就收掉 */
    p = await start('#s7'); await p.click('#btnCalc'); const room = await p.evaluate(async () => { K.still(); const q = K.$$('#s7 .q').filter(K.seen).pop(); scrollTo(0, 1e6); await new Promise(r => setTimeout(r, 80)); const e = K.$('.on .pn').getBoundingClientRect(), b = K.$('#calc').getBoundingClientRect(); K.answer(q, 'right'); return { 最後一行: e.bottom <= b.top + 1, 題目看得到: b.top - K.$('.bar').offsetHeight > 150, 能作答: q.classList.contains('done'), 還開著: !K.$('#calc').hidden } }); await p.click('#btnToc'); room.目錄蓋掉計算機 = await p.evaluate(() => K.$('#calc').hidden && !K.$('#toc').hidden); await p.click('#tocX'); room.關掉以後沒有留白 = await p.evaluate(() => getComputedStyle(K.$('main')).paddingBottom === '0px');
    const no = Object.keys(room).filter(k => !room[k]); t.ok('開著計算機，後面的題目照樣能捲、能作答', !no.length, no.join());
    /* 手指往下拖：先收起按鍵、只留答案，再往下拖就關掉 */
    await p.click('#btnCalc'); const cdp = await p.context().newCDPSession(p), pull = async dy => { await p.evaluate(() => K.still()); const y0 = await p.evaluate(() => K.$('.calc-t').getBoundingClientRect().top + 20), at = y => [{ x: 215, y }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(y0) }); for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(y0 + dy * i / 8) }); await wait(16) } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(60); return p.evaluate(() => { K.still(); const b = K.$('#calc'); return b.hidden ? '關' : b.matches('.fold') ? '收' : '開' }) };
    const way = [await pull(150), await pull(-150), await pull(150), await pull(60)].join(''); t.ok('手指拖：往下收起、往上展開、再往下關掉', way === '收開收關', way); errs.push(...p.errs);

    /* 鍵盤。首頁的上下鍵、空白鍵和手指滑動是翻頁，在計算機上不能翻 */
    p = await start('', { viewport: { width: 1280, height: 800 }, hasTouch: false, q: '' }); await p.click('#btnCalc'); const y = await top(p); await p.keyboard.type('sqrt(9.8*4000)*3.6'); await p.keyboard.press('Enter'); const typed = await p.evaluate(() => read()); for (const k of ['ArrowDown', 'PageDown', ' ', 'ArrowUp']) await p.keyboard.press(k);
    await p.mouse.move(1100, 500); await p.mouse.wheel(0, 400); await wait(500); const still = await top(p) === y; await p.keyboard.type('2E3/4'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Backspace'); await p.keyboard.type('+'); await p.keyboard.press('Enter'); const fixed = await p.evaluate(() => read()); await p.keyboard.press('Escape'); const gone = await p.evaluate(() => K.$('#calc').hidden && document.activeElement.id === 'btnCalc');
    t.ok('鍵盤：打字、移動游標、Enter、Esc 都能用，不會翻動首頁', typed === '712.763635436' && still && fixed === '2,004' && gone, [typed, still, fixed, gone].join()); errs.push(...p.errs);
    /* 寬螢幕的卡片拖得動，但拖不出畫面 */
    await p.click('#btnCalc'); await p.evaluate(() => K.still()); const b0 = await p.locator('#calc').boundingBox(); await p.mouse.move(b0.x + 250, b0.y + 20); await p.mouse.down(); await p.mouse.move(b0.x - 200, b0.y - 60, { steps: 4 }); const b1 = await p.locator('#calc').boundingBox(); await p.mouse.move(-900, -900, { steps: 4 }); await p.mouse.up(); const b2 = await p.locator('#calc').boundingBox(); t.ok('寬螢幕：卡片拖得動，不會跑出畫面', Math.abs(b1.x - b0.x + 450) < 3 && b2.x >= 0 && b2.y >= 0, JSON.stringify([b0, b1, b2].map(b => [b.x, b.y])));

    /* 各種大小、日間夜間 */
    const bad = [], dim = []; for (const [w, h, colorScheme = 'light'] of [[320, 568], [360, 640], [390, 664, 'dark'], [390, 664], [664, 340], [844, 390], [768, 1024], [1440, 900]]) {
      const p = await start('', { viewport: { width: w, height: h }, colorScheme }), a = `${w}×${h} `; await p.click('#btnCalc'); await p.evaluate(() => { K.still(); sum(['1', '/', '7', 'E', '-', '9']) });
      for (const v of ['', 'const', 'past', '2nd']) { const r = await p.evaluate(v => { if (v === '2nd') C('[data-do=past]').click(); if (v) (C(`[data-do="${v}"]`) || C(`[data-k="${v}"]`)).click(); K.still(); const l = K.layout(K.$('#calc')), b = K.$('#calc').getBoundingClientRect(), bar = K.layout(K.$('.bar')); return { o: [...l.over, ...l.cut, ...bar.over, ...(innerHeight > 500 && innerWidth > 340 ? l.small : []), ...(b.top < K.$('.bar').offsetHeight - 1 || b.bottom > innerHeight + 1 ? [`面板 ${b.top.toFixed()}～${b.bottom.toFixed()}`] : [])], low: innerWidth === 390 ? Object.entries(K.contrast(K.$('#calc')).low) : [] } }, v); bad.push(...r.o.map(x => a + v + x)); dim.push(...r.low.map(x => a + colorScheme + v + x.join())) } errs.push(...p.errs); await p.context().close();
    }
    t.ok('從 320 到 1440 寬、直的橫的都放得下，按鍵夠大', !bad.length, few(bad)); t.ok('日間和夜間的字都看得清楚', !dim.length, few(dim, 6));
    /* 沒用過的人捲到練習題，圖示亮三下；用過就不再亮 */
    p = await start('#s7'); const ring = () => p.evaluate(async () => { K.$('#s7 .ex').scrollIntoView(); for (let i = 0; i < 40 && !K.$('#btnCalc .ring'); i++) await new Promise(r => setTimeout(r, 25)); return !!K.$('#btnCalc .ring') }), hint = [await ring()]; await p.click('#btnCalc'); await p.reload(); hint.push(await ring()); t.ok('捲到練習題時圖示會亮，用過就不再亮', hint.join() === 'true,false', hint.join()); return { errs: [...errs, ...p.errs] };
  },

  async contrast(t) {
    const one = async theme => {
      const p = await open('', { colorScheme: theme }), low = {}; let n = 0, m = 0;
      for (const id of await p.evaluate(() => K.ids().slice(1))) {
        const r = await p.evaluate(async id => { const a = K.contrast((K.go(id), K.sec(id))), S = K.unfold(id), b = K.contrast(S), L = await Promise.all(K.$$('svg', S).filter(K.seen).map(async s => [(s.dataset.f || s.closest('.sim')?.dataset.sim) + ' ', await K.labels(s)])); return { n: b.n, m: L.reduce((x, y) => x + y[1].n, 0), low: { ...a.low, ...b.low, ...Object.assign({}, ...L.map(([f, x]) => Object.fromEntries(Object.entries(x.low).map(([k, v]) => [f + k, v])))) } } }, id);
        n += r.n; m += r.m; Object.entries(r.low).forEach(([k, v]) => { const key = k.replace(/「.*?」(?=::|$)/, x => k.includes(' ') ? x : ''); if (!(low[key]?.[0] <= v)) low[key] = [v, id, k] });
      }
      await p.click('#btnToc'); for (const q of ['', '月', '量子糾纏']) { await p.fill('#find', q); await p.evaluate(() => K.still()); Object.entries((await p.evaluate(() => K.contrast(K.$('#toc')))).low).forEach(([k, v]) => low[k] = [v, '目錄', k]) } await p.click('#tocX'); Object.entries((await p.evaluate(() => K.contrast(K.$('.bar')))).low).forEach(([k, v]) => low[k] = [v, '導覽列', k]);
      const L = Object.values(low).sort((a, b) => a[0] - b[0]); t.ok(`${theme === 'dark' ? '夜間' : '日間'}：${n} 段內文、${m} 個圖上的字都看得清楚（4.5:1，大字 3:1）`, !L.length, few(L.map(x => `${x[0].toFixed(2)} 第 ${x[1]} 節 ${x[2]}`), 8)); return p.errs;
    }; return { errs: (await Promise.all(['light', 'dark'].map(one))).flat() };
  },

  async print(t) {
    const p = await open('#s9', { viewport: { width: 700, height: 900 } }); await p.emulateMedia({ media: 'print', colorScheme: 'dark' });
    const r = await p.evaluate(() => { dispatchEvent(new Event('beforeprint')); const S = K.sec('9'), hide = ['.bar', '.act', '.pn', '.ctl', '.toc'].filter(s => K.$$(s).some(K.seen)); return { hide, why: K.$$('.why,.rev', S).filter(e => !K.seen(e)).length, over: K.layout(S).over, dim: Object.keys(K.contrast(S).low), pages: K.$$('main>section').filter(K.seen).length } });
    t.ok('列印：只印這一節，答案和說明都在，按鈕不印', !r.hide.length && !r.why && r.pages === 1, JSON.stringify(r)); t.ok('列印：白底黑字，沒有左右溢出', !r.over.length && !r.dim.length, few([...r.over, ...r.dim])); const pdf = await p.pdf({ preferCSSPageSize: true, format: 'A4' }); t.ok('存成 PDF', pdf.length > 5e4, `${(pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length} 頁`); return p;
  }
};

/* ==================== 執行：各組同時進行，一組做完就印出來 ==================== */
(async () => {
  const pick = process.argv.slice(2), wrong = pick.filter(n => !GROUPS[n]); if (wrong.length) { console.log(`沒有這一組：${wrong.join('、')}。可以用的：${Object.keys(GROUPS).join(' ')}`); process.exit(1) }
  const t0 = Date.now(), names = pick.length ? pick : Object.keys(GROUPS); let fail = 0, total = 0; browser = await chromium.launch(); site = await serve();
  const run = async name => {
    const lines = [], put = (tag, n, x) => lines.push(`${tag} ${name}　${n}${x ? '　｜' + x : ''}`), t = { ok(n, v, x = '') { total++; if (!v) fail++; put(v ? 'OK  ' : 'FAIL', n, v ? '' : x || '不對') }, note: n => put('注意', n) };
    try { const r = await GROUPS[name](t); const errs = [...new Set(r.errs)]; t.ok('沒有程式錯誤', !errs.length, few(errs)) } catch (e) { t.ok('檢查中斷', false, e.message.split('\n').slice(0, 3).join(' ')) }
    console.log(lines.join('\n'));
  };
  const queue = [...names].sort((a, b) => ['layout', 'contrast', 'sims'].includes(b) - ['layout', 'contrast', 'sims'].includes(a)); await Promise.all(Array.from({ length: 5 }, async () => { for (let n; n = queue.shift();) await run(n) }));
  await browser.close(); await site.close(); console.log(`\n${total} 項，${fail ? fail + ' 項沒過' : '全部通過'}，${Math.round((Date.now() - t0) / 1000)} 秒`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
