/* 首頁的滑動敘事。這個檔是共用工具：捲動進度、字幕、WebGL；每個場景各一個檔案。
   一個場景是一段很高的 <section class="scene">，裡面的 .pin 會黏在畫面上，捲動進度 p 從 0 走到 1。
   沒有 .pin 的段落也可以用：p 是它從畫面下緣進來（0）到上緣離開（1）。 */
const Solunar = (() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t) };      /* p 從 a 走到 b 時，平滑地由 0 變 1 */
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  /* ---------- 捲動：只有看得到的場景才會畫；沒有東西在動就停下來，不耗電 ---------- */
  const list = []; let raf = 0, last = 0;
  const watch = new IntersectionObserver(es => { es.forEach(e => { const s = list.find(x => x.el === e.target); s.near = e.isIntersecting; if (s.near && !s.ready) { s.ready = true; s.o.start?.() } if (!s.near) s.o.rest?.() }); wake() }, { rootMargin: '60% 0px' });
  const only = new URLSearchParams(location.search).get('only');      /* 開發用：網址加 ?only=sky，只跑 .sky 那一個場景 */
  function scene(el, o) { if (!el || (only && !el.matches('.' + only))) return; const s = { el, o, pin: el.querySelector('.pin'), p: null, near: false, ready: false, dirty: true }; list.push(s); watch.observe(el); return { redraw() { s.dirty = true; wake() }, get p() { return s.p ?? 0 } } }
  function tick(t) {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000); last = t; let busy = false; const H = innerHeight;
    for (const s of list) if (s.near && !document.hidden) {
      const r = s.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue;
      const goal = clamp(s.pin ? -r.top / Math.max(1, r.height - s.pin.offsetHeight) : (H - r.top) / (H + r.height)), live = s.o.live && !still.matches;
      const p = s.p === null || still.matches ? goal : goal + (s.p - goal) * Math.exp(-dt * 11), at = Math.abs(p - goal) < 3e-4 ? goal : p;
      if (at !== s.p || live || s.dirty) { s.p = at; s.dirty = false; s.o.frame(at, still.matches ? 8 : t / 1000, dt) }
      if (live || at !== goal) busy = true;
    }
    if (busy) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick) };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { list.forEach(s => s.dirty = true); wake() }); document.addEventListener('visibilitychange', wake);

  /* ---------- 字幕：<div class="beat" data-at="起 迄">，進度走到這一段才出現 ---------- */
  function captions(el) {
    const b = [...el.querySelectorAll('.beat')].map(e => { const [a, z] = e.dataset.at.split(' ').map(Number); return { e, a, z, on: null } });
    return p => { for (const x of b) { const w = Math.min(.045, (x.z - x.a) * .28), i = x.a <= 0 ? 1 : ramp(p, x.a, x.a + w), o = x.z >= 1 ? 0 : ramp(p, x.z - w, x.z), v = i * (1 - o); if (v === x.on) continue; x.on = v; x.e.style.opacity = v.toFixed(3); x.e.style.transform = `translate3d(0,${((1 - i) * 34 - o * 34).toFixed(1)}px,0)`; x.e.style.visibility = v < .01 ? 'hidden' : 'visible' } };
  }

  /* ---------- WebGL：一張畫布、一段片段著色器 ---------- */
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 film(vec3 c,vec2 px){c=1.-exp(-c);return pow(c,vec3(.4545))+(hash(px)-.5)/160.;}`;
  /* 直接從電腦打開檔案（file://）時，瀏覽器不讓 WebGL 讀圖片，就用沒有 WebGL 的定格畫面 */
  const sealed = location.protocol === 'file:' || self.origin === 'null';
  function gl(canvas, frag, o = {}) {
    const g = !sealed && canvas.getContext('webgl', { alpha: !!o.alpha, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!g) return null;
    let U = {}, dead = false, scale = 1, slow = 0, seen = 0; const tex = {}, held = {};
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(x)); return x };
    function boot() {
      const P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, VERT)); g.attachShader(P, sh(g.FRAGMENT_SHADER, 'precision highp float;uniform vec2 R;uniform float T;' + NOISE + frag)); g.linkProgram(P); g.useProgram(P);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, 'a'); const at = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
      U = {}; const n = g.getProgramParameter(P, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(P, i), k = a.name.replace('[0]', ''); U[k] = { at: g.getUniformLocation(P, a.name), type: a.type, size: a.size } }
      Object.entries(held).forEach(([k, v]) => put(k, v)); Object.entries(tex).forEach(([k, v]) => v.img && load(k, v));
    }
    function put(k, v) { held[k] = v; const u = U[k]; if (!u) return; const a = Array.isArray(v) ? v : [v]; if (u.size > 1) { const w = a.length / u.size; g[`uniform${w}fv`](u.at, a) } else g[`uniform${a.length}f`](u.at, ...a) }
    function load(k, v) {
      const i = v.unit ??= Object.values(tex).filter(x => x !== v && x.unit !== undefined).length; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, v.t = g.createTexture()); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, v.img);
      const w = v.img.naturalWidth || v.img.width, h = v.img.naturalHeight || v.img.height, two = x => (x & (x - 1)) === 0, mip = v.mip && two(w) && two(h);
      if (mip) g.generateMipmap(g.TEXTURE_2D); const s = (p, x) => g.texParameteri(g.TEXTURE_2D, p, x); s(g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); s(g.TEXTURE_MAG_FILTER, g.LINEAR); s(g.TEXTURE_WRAP_S, v.wrap && two(w) ? g.REPEAT : g.CLAMP_TO_EDGE); s(g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      const u = U[k]; if (u) g.uniform1i(u.at, i);
    }
    const api = {
      set(o) { for (const k in o) put(k, o[k]); return api },
      /* 圖片網址、<img> 或 <canvas> 都可以；o：{mip, wrap} */
      texture(k, src, opt = {}) { const v = tex[k] ??= {}; Object.assign(v, opt); const go = img => { v.img = img; if (!dead) load(k, v); api.onload?.() }; if (typeof src !== 'string') { go(src); return Promise.resolve() } return new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = () => { go(i); ok() }; i.onerror = () => ok(); i.src = src }) },
      fit() {
        const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false; let k = Math.min(devicePixelRatio || 1, 2) * scale; const max = (o.pixels || 1.1e6) * scale; if (w * h * k * k > max) k = Math.sqrt(max / (w * h));
        const W = Math.round(w * k), H = Math.round(h * k); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.viewport(0, 0, W, H) } api.w = w; api.h = h; return true
      },
      draw(t, dt) { if (dead || !api.fit()) return; if (dt && dt < .05) { slow = slow * .95 + dt * .05; if (++seen > 45 && slow > .026 && scale > .5) { scale *= .82; seen = 0; slow = .016 } } put('R', [canvas.width, canvas.height]); put('T', t % 4000); g.drawArrays(g.TRIANGLES, 0, 3) }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true }); canvas.addEventListener('webglcontextrestored', () => { dead = false; boot(); api.onload?.() });
    try { boot() } catch (e) { console.warn(e); return null }
    return api;
  }
  /* 沒有 WebGL：留著 <img class="still"> 的定格畫面 */
  const stage = (el, frag, o) => { const c = el.querySelector('canvas'), x = c && gl(c, frag, o); el.classList.toggle('no-gl', !x); return x };

  /* ---------- 進場：.rise 捲進畫面時浮上來，只做一次 ---------- */
  function reveal(root = document) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px', threshold: .12 }); root.querySelectorAll('.rise:not(.in)').forEach(e => io.observe(e)) }
  /* 導覽列的深淺：看畫面最上面那條線落在哪一段。.dark 的段落永遠是深色，其餘跟著日間／夜間 */
  function bar(tone) { if (document.body.dataset.bar === tone) return; document.body.dataset.bar = tone; dispatchEvent(new Event('bartone')) }      /* 手機狀態列的顏色由 app.js 跟著改 */
  function barTone() { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) bar(getComputedStyle(e.target).colorScheme.includes('dark') ? 'dark' : 'light') }), { rootMargin: '-24px 0px -96% 0px' }), all = document.querySelectorAll('.home>.scene,.home>.band'); all.forEach(e => io.observe(e)); new MutationObserver(() => all.forEach(e => { io.unobserve(e); io.observe(e) })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }) }
  /* <button data-to="idx">：捲到 id 是 idx 的那一段。不用 #網址，才不會被當成換節 */
  document.addEventListener('click', e => { const b = e.target.closest('[data-to]'), to = b && document.getElementById(b.dataset.to); if (to) { e.preventDefault(); scrollTo({ top: scrollY + to.getBoundingClientRect().top - 48, behavior: still.matches ? 'auto' : 'smooth' }) } });
  const asset = n => 'assets/' + n;
  /* 日間／夜間切換時要重畫的東西：theme(f)，f 會在換配色之後執行 */
  const theme = f => { new MutationObserver(f).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', f) };

  const starts = []; let begun = false;
  return { clamp, mix, ramp, css, still, bar, scene, captions, gl, stage, wake, reveal, asset, theme, add: f => starts.push(f), begin() { if (begun) return; begun = true; starts.forEach(f => { try { f() } catch (e) { console.error(e) } }); reveal(); barTone() } };
})();
/* 真實的星空，由 src/stars.py 產生，不要直接改。資料：Hipparcos 星表（d3-celestial，BSD 3-Clause）。座標是 J2000。
   Solunar.stars()  [{ra, dec, mag, bv, name}…]，由亮到暗，1627 顆，5 等以內；ra、dec 是度，bv 是色指數
   Solunar.lines()  星座連線 [[[ra, dec]…]…]      Solunar.tint(bv)  色指數 → [r, g, b]，0–1 */
(() => {
  const once = f => { let v; return () => v ??= f() }, bytes = s => { const b = atob(s); return i => b.charCodeAt(i) }, two = (b, i) => b(i) * 256 + b(i + 1), ra = v => v / 65536 * 360, dec = v => v / 65535 * 180 - 90;
  const NAME = {"0":"天狼星","1":"老人星","2":"大角星","4":"織女星","5":"五車二","6":"參宿七","7":"南河三","9":"參宿四","11":"牛郎星","13":"畢宿五","14":"角宿一","15":"心宿二","16":"北河三","17":"北落師門","19":"天津四","21":"軒轅十四","36":"天樞","46":"北極星","80":"天璇"}, RUN = [4,7,3,5,2,3,4,10,2,2,2,3,10,7,4,11,10,5,4,6,3,4,2,2,7,2,5,2,11,13,7,5,11,2,3,3,11,2,16,6,3,4,2,3,8,7,6,9,2,2,2,6,4,6,8,14,2,2,3,27,3,11,2,6,4,8,2,2,8,2,6,19,6,6,9,3,7,4,6,9,3,6,2,12,2,7,8,4,6,5,5,7,5,4,10,6,4,8,9,8,3,11,10,6,19,4,3,8,3,23,2,10,9,4,4,5,3,2,5,5,19,4,3,12,4,5,9,6,4,7,4,3,3,4,4,7,8,4,3,2,5,4,2,8,8,8,3,4,7,5];
  Solunar.stars = once(() => { const b = bytes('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'); return Array.from({ length: 1627 }, (_, i) => ({ ra: ra(two(b, i * 6)), dec: dec(two(b, i * 6 + 2)), mag: b(i * 6 + 4) / 255 * 6.5 - 1.5, bv: (b(i * 6 + 5) - 40) / 100, name: NAME[i] })) });
  Solunar.lines = once(() => { const b = bytes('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'); let k = 0; return RUN.map(n => Array.from({ length: n }, () => { const p = [ra(two(b, k)), dec(two(b, k + 2))]; k += 4; return p })) });
  /* 色指數換成溫度（Ballesteros 2012），再換成偏淡的顏色：人眼看星星，顏色本來就很淡 */
  Solunar.tint = bv => { const t = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), k = Solunar.clamp((t - 3000) / 9000); return k < .33 ? [1, .74 + k * .72, .5 + k * 1.4] : [1 - (k - .33) * .42, .98 - (k - .33) * .18, 1] };
})();
/* 一段話逐句亮起；數字從 0 數上來 */
Solunar.add(() => {
  const p = document.querySelector('[data-say]'); if (!p) return;
  /* 以 <wbr> 為界切成一小句一小句，各包一個 span */
  const wrap = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3 && c.data.trim()) { const s = document.createElement('span'); s.textContent = c.data; c.replaceWith(s) } else if (c.nodeType === 1 && c.tagName !== 'WBR') wrap(c) }) }; wrap(p);
  const bits = [...p.querySelectorAll('span')]; let lit = -1;
  Solunar.scene(p.closest('section'), { frame() { const r = p.getBoundingClientRect(), H = innerHeight, k = Solunar.clamp((H * .86 - r.top) / (r.height + H * .34)), n = Solunar.still.matches ? bits.length : Math.round(k * (bits.length + 1)); if (n === lit) return; lit = n; bits.forEach((b, i) => b.classList.toggle('on', i < n)) } });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const el = e.target, to = +el.dataset.count; if (Solunar.still.matches || !to) return;
    const t0 = performance.now(), run = t => { const k = Solunar.clamp((t - t0) / 1400), v = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(to * v); if (k < 1) requestAnimationFrame(run) }; el.textContent = 0; requestAnimationFrame(run)
  }), { threshold: .6 });
  document.querySelectorAll('.home [data-count]').forEach(e => io.observe(e));
});
/* 先試一題：選了就批改，五個選項的說明一起展開。只在這一頁看，不寫進作答紀錄 */
Solunar.add(() => {
  const el = document.querySelector('.try'), key = el?.querySelector('.try-key'); if (!key) return;
  const $ = s => el.querySelector(s), right = key.dataset.a, say = $('.try-say'), ask = say.textContent, tip = $('.try-tip'), next = $('.try-do'), why = key.querySelectorAll('ol>li');
  const items = [...el.querySelectorAll('.try-g>ol>li')].map((li, i) => {
    const b = document.createElement('button'), tag = document.createElement('span'), box = document.createElement('div'), into = document.createElement('div'); why[i].firstElementChild.remove();
    b.type = 'button'; b.className = 'try-o'; tag.className = 'try-tag'; box.className = 'try-why'; b.append(...li.childNodes, tag); into.append(...why[i].childNodes); box.append(into); li.append(b, box);
    return { li, b, tag, k: li.querySelector('.try-k').textContent };
  });
  key.remove();
  function pick(x) {
    if (el.classList.contains('done')) return; el.classList.add('done');
    for (const o of items) { const a = o.k === right, p = o === x; o.li.classList.toggle('a', a); o.li.classList.toggle('p', p); o.tag.textContent = a ? '正確答案' : p ? '你選的' : ''; o.b.setAttribute('aria-disabled', 'true'); if (p) o.b.setAttribute('aria-pressed', 'true') }
    say.textContent = x.k === right ? '答對了。' : `答錯了，正確答案是 ${right}。`; tip.hidden = true; next.hidden = false;
  }
  items.forEach(o => o.b.addEventListener('click', () => pick(o)));
  next.querySelector('button').addEventListener('click', () => {
    el.classList.remove('done'); for (const o of items) { o.li.classList.remove('a', 'p'); o.tag.textContent = ''; o.b.removeAttribute('aria-disabled'); o.b.removeAttribute('aria-pressed') }
    say.textContent = ask; tip.hidden = false; next.hidden = true; items[0].b.focus({ preventScroll: true }); const y = items[0].li.getBoundingClientRect().top; if (y < 80) scrollTo({ top: scrollY + y - 120, behavior: Solunar.still.matches ? 'auto' : 'smooth' });
  });
});
/* 首頁下方的月曆、點選那天的月亮，和各節開頭會變圓的月亮。app.js 換頁時呼叫 COVER.home()、COVER.opener()。
   日、月的位置由 sims.js 的 skyAt、skyNow 計算；時刻一律用臺灣時間，地點是臺北。 */
const COVER = (() => {
  const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度只要改這裡 */
  const TW = 288e5, DAY = 864e5, WEEK = '日一二三四五六', $ = (s, r = document) => r.querySelector(s);
  const dayNow = () => Math.floor((Date.now() + TW) / DAY), julian = (d, min) => (d * DAY - TW + min * 6e4) / DAY + 2440587.5 - 2451545;      /* d：1970 年起算的臺灣日數 */
  const date = d => { const x = new Date(d * DAY); return { m: x.getUTCMonth() + 1, d: x.getUTCDate(), w: x.getUTCDay() } };
  const memo = {}, lunar = d => (memo[d] ??= skyNow(new Date(d * DAY - TW + DAY / 2))).lunar;
  const phaseAt = d => skyAt(julian(d, 1200)).e;         /* 用晚上八點的月相代表那一天 */
  const frame = e => Math.round(mod(e, 360) / 12) % 30, exam = d => d >= EXAM && d < EXAM + 3;

  /* ---------- 點選那天：從中午到隔天中午，太陽和月亮有多高 ---------- */
  const W = 720, H = 200, X = m => m / 1440 * W, Y = a => H - a * 1.9;      /* m：從中午起算幾分鐘；a：仰角 */
  const nights = {};
  function night(d) {
    if (nights[d]) return nights[d];
    const sun = [], moon = [], events = [], o = { sun, moon, events, high: -99 }; let p, next = false;
    const add = (m, t) => { const late = m >= 720 && !next; next ||= late; events.push((late ? '隔天 ' : '') + hhmm(12 + m / 60) + '\u00a0' + t) };
    for (let m = 0; m <= 1440; m += 2) {
      const q = skyAt(julian(d, 720 + m)), a = q.moon.alt, s = q.sun.alt;
      if (p) {
        const b = p.moon.alt, turn = q.moon.H - p.moon.H;
        if (b < .12 && a >= .12) add(m, '升起'); if (p.moon.H < 0 && q.moon.H >= 0 && turn < 90) add(m, '中天'); if (b >= .12 && a < .12) add(m, '落下');
        if (p.sun.alt >= -.8 && s < -.8) o.dusk = m; if (p.sun.alt < -.8 && s >= -.8) o.dawn = m;
      }
      if (m % 10 === 0) { sun.push([m, s]); moon.push([m, a]) }
      if (a > o.high) { o.high = a; o.at = m } p = q;
    }
    return nights[d] = o;
  }
  function chart(d) {
    const o = night(d), line = a => 'M' + a.map(([m, h]) => X(m).toFixed(1) + ' ' + Y(h).toFixed(1)).join('L'), a = o.dusk / 1440, b = o.dawn / 1440, w = .05, c = date(d);
    const stop = (at, on) => `<stop offset="${at.toFixed(3)}" stop-color="#16233c" stop-opacity="${on}"/>`, box = `M0 0H${W}V${H}H0Z`;
    const defs = `<defs><clipPath id="day-up"><path d="M-9 -60H${W + 9}V${H}H-9Z"/></clipPath><linearGradient id="day-n">${stop(a - w, 0)}${stop(a + w, 1)}${stop(b - w, 1)}${stop(b + w, 0)}</linearGradient><linearGradient id="day-f" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="day-k"><path d="${box}" fill="url(#day-f)"/></mask></defs>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.m} 月 ${c.d} 日中午到隔天中午，月亮和太陽在地平線上的高度">${defs}<path d="${box}" fill="url(#day-n)" mask="url(#day-k)"/><g clip-path="url(#day-up)"><path class="day-s" d="${line(o.sun)}"/><path class="day-m" d="${line(o.moon)}"/></g><path class="day-g" d="M0 ${H}H${W}"/></svg>`
      + `<i class="ph" style="--k:${frame(phaseAt(d))};left:${(X(o.at) / W * 100).toFixed(2)}%;top:${(Y(o.high) / H * 100).toFixed(2)}%"></i><p class="day-x" aria-hidden="true"><span>中午</span><span>傍晚</span><span>半夜</span><span>清晨</span><span>中午</span></p>`;
  }
  function day(d) {
    if (!$('.day')) return; const c = date(d);
    $('.day-h').textContent = `${c.m} 月 ${c.d} 日，${phaseName(phaseAt(d))}`;
    $('.day-t').innerHTML = `星期${WEEK[c.w]}，農曆${LUN[lunar(d)]}${exam(d) ? `，學測第${'一二三'[d - EXAM]}天` : ''}。<br>月亮 ${night(d).events.join('，<wbr>')}。`;
    $('.day-c').innerHTML = chart(d);
    document.querySelectorAll('.moons button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.d === d)));
  }

  /* ---------- 月曆：從今天排到學測最後一天；考完或離考試還很久，就排一個月 ---------- */
  let drawn = -1;
  function calendar() {
    const d0 = dayNow(), box = $('.moons'); if (!box || drawn === d0) return; drawn = d0;
    const left = EXAM - d0, soon = left >= 0 && left <= 60, full = soon && [15, 16].includes(lunar(EXAM)), last = soon ? EXAM + 2 : d0 + 30;
    $('.until .big').innerHTML = !soon ? '接下來一個月的<wbr>月亮。' : left === 0 ? '今天就是學測。' + (full ? '<wbr>今晚是滿月。' : '') : full ? '學測第一天，<wbr>剛好是滿月。' : `再 ${left} 天<wbr>就是學測。`;
    let h = [...WEEK].map(w => `<span class="wk" aria-hidden="true">${w}</span>`).join('') + '<span></span>'.repeat(date(d0).w);
    for (let d = d0; d <= last; d++) {
      const c = date(d), e = phaseAt(d);
      h += `<button type="button" data-d="${d}" class="${d === d0 ? 'td' : ''}${exam(d) ? ' xm' : ''}" aria-pressed="false" aria-label="${c.m} 月 ${c.d} 日，${phaseName(e)}${d === d0 ? '，今天' : ''}${exam(d) ? '，學測' : ''}"><i class="ph" style="--k:${frame(e)}"></i><b>${d === d0 || c.d === 1 ? c.m + '/' : ''}${c.d}</b></button>`;
    }
    box.innerHTML = h; day(d0);
  }
  document.addEventListener('click', e => { const b = e.target.closest('.moons button'); if (b) day(+b.dataset.d) });
  function home() { Solunar.begin(); Solunar.wake(); calendar() }

  /* ---------- 各節開頭：做完這一節的題目，月亮就圓。打開時從新月一格一格亮到現在的進度 ---------- */
  let timer = 0;
  function opener(id, count) {
    const art = $(`#s${id} .art`); if (!art) return; let k = 15, t = '';
    if (id === 'W') { const n = count.wrong; if (n) k = Math.max(2, 15 - n); t = n ? `還有 <b>${n}</b> 題要重做` : '目前沒有錯題' }
    else if (count[id]) { const [a, b] = count[id]; k = Math.round(a / b * 15); t = !a ? `做完 <b>${b}</b> 題，<wbr>月亮就圓` : a < b ? `做了 <b>${a}</b> / ${b} 題` : `<b>${b}</b> 題做完，<wbr>月圓了` }
    else return;
    if (!$('.ph', art)) art.innerHTML = '<i class="ph"></i><small></small>';
    const ph = $('.ph', art), put = v => { ph.dataset.k = v; ph.style.setProperty('--k', v) };
    const step = () => { const v = +ph.dataset.k; if (v === k) return; put(v + Math.sign(k - v)); timer = setTimeout(step, 55) };
    $('small', art).innerHTML = t; clearTimeout(timer); if (Solunar.still.matches) put(k); else { if (!ph.dataset.k) put(0); step() }
  }
  const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
  setInterval(() => { if (atHome()) home() }, 6e4); document.addEventListener('visibilitychange', () => { if (atHome()) home() });
  return { home, opener };
})();
