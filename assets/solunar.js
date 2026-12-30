/* 首頁用的共用工具：緩動、WebGL、進場、導覽列的深淺。翻頁、播放、控制列和亮框在 02-pages.js；每個場景各一個檔案。 */
const Solunar = (() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t) };      /* p 從 a 走到 b 時，平滑地由 0 變 1 */
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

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
  const asset = n => 'assets/' + n;
  /* 日間／夜間切換時要重畫的東西：theme(f)，f 會在換配色之後執行 */
  const theme = f => { new MutationObserver(f).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', f) };

  const starts = []; let begun = false;
  return { clamp, mix, ramp, css, still, bar, gl, stage, reveal, asset, theme, add: f => starts.push(f), begin() { if (begun) return; begun = true; starts.forEach(f => { try { f() } catch (e) { console.error(e) } }); reveal(); barTone() } };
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
/* 一頁一頁：滑一下只到下一頁；到了那一頁，動畫照自己的速度播完；播完控制列會亮，換你動手。
   手指碰著的時候由瀏覽器捲，放手以後、還有滾輪和鍵盤，由這裡一次翻一頁（下面「翻頁」那一段）。沒有 JavaScript 時是普通的長頁面。

   .scene 裡的每一個 .beat 是一頁。畫面的樣子全部由進度 p 決定，p 由時間推著走，不跟手指：
     data-at="起 迄"   這一頁的動畫從哪裡播到哪裡。上一頁的迄到這一頁的起，是鏡頭飛過來的路。
                       後面可以再寫一個數字：中間有一段畫面不動時，直接從那裡開始飛，才不會滑了卻沒有反應
     data-s="飛 播"    飛過來幾秒、播幾秒
     data-ask="…"      播完以後控制列上的字，例如「左右拖，改變緯度」。沒寫的那一頁就不能拖。寫成「早上｜傍晚」會分在把手的兩邊
     data-late=".4"    鏡頭飛了四成，字幕才出現（舊的標籤要先退場）。不寫數字就是飛到了才出現
     data-rest="p"     播完再慢慢走回 p 停著。最後一格不是最好看的那一格時用，例如太陽下山了要回到正午
     data-flip         畫面是往左走的：手指往左拖才是往前。沒寫就是往右拖往前
     data-quiet        控制列縮成右下角的一顆圓鈕
   還沒播完就滑走、往回滑、一次跳好幾頁：都不快轉，畫面暗一下，直接換過去。 */
(() => {
  const { clamp, mix, ramp, still } = Solunar, root = document.documentElement, nums = s => (s || '').split(' ').filter(Boolean).map(Number);
  const list = [], acts = new Set(), reels = [], query = new URLSearchParams(location.search), only = query.get('only'), fix = only && query.has('at') ? +query.get('at') : null;      /* 開發用：網址加 ?only=sky，只跑 .sky 那一個場景；再加 &at=.25，畫面就停在進度 .25 */
  let raf = 0, last = 0;

  /* 播放、暫停、重播是同一顆鈕。外層的 data-play 是 play（正在播）、stop（停著）、drag（正在拖）、done（播完），決定露出哪一個圖案 */
  const GO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="go-1" d="M8.6 5.4v13.2L19 12z"/><path class="go-2" d="M7.4 5.6h3.3v12.8H7.4zM13.3 5.6h3.3v12.8h-3.3z"/><path class="go-3" d="M18.4 8.2A7.4 7.4 0 1 0 19.4 12M18.9 4.2v4.4h-4.4"/></svg>', SAY = { play: '暫停動畫', stop: '繼續播放', drag: '繼續播放', done: '重播動畫' };

  /* ---------- 時間 ---------- */
  /* 前 a 秒慢慢加速、中間等速、最後 b 秒慢慢停。t 從 0 走到 T，傳回 0 到 1 */
  function glide(t, T, a, b) {
    if (t >= T) return 1; const k = Math.min(1, T / (a + b)), f = u => u * u * u * (1 - u / 2); a *= k; b *= k;
    const v = 1 / (T - (a + b) / 2); return t <= 0 ? 0 : t < a ? v * a * f(t / a) : t > T - b ? 1 - v * b * f((T - t) / b) : v * (t - a / 2);
  }
  /* 接下來要走的路，一段一段。to 走到哪、T 幾秒 */
  const start = (s, ...todo) => { s.todo = todo; s.at = 0; s.from = s.p; s.goal = null; wake() };
  const film = q => ({ to: q.z, T: q.run, a: Math.min(.9, q.run * .3), b: Math.min(1.4, q.run * .4) }), part = s => { const q = s.pages[s.i]; return q && q.z > q.a ? clamp((s.p - q.a) / (q.z - q.a)) : 1 };

  function advance(s, dt) {
    if (s.cut) {      /* 暗一下，換過去 */
      const c = s.cut; c.t += dt; if (c.t >= .17 && !c.done) { c.done = true; s.p = c.to } s.veil.style.opacity = clamp(c.t < .2 ? c.t / .17 : 1 - (c.t - .2) / .34).toFixed(3);
      if (c.t > .54) { s.cut = null; start(s, ...c.todo) } return;
    }
    /* 用手拖：畫面追著手指走，但是再快也只到平常的四倍半，不會一下衝過去 */
    if (s.goal !== null) { const q = s.pages[s.i], d = s.goal - s.p, v = (q.z - q.a) / Math.max(.8, q.run * .22) * dt; s.p = Math.abs(d) < 2e-4 ? s.goal : s.p + clamp(d * (1 - Math.exp(-dt * 16)), -v, v); if (s.p === s.goal && s.mode !== 'drag') s.goal = null; return }
    const g = s.todo[0]; if (!g || s.mode === 'stop') return;
    s.at += dt; s.p = mix(s.from, g.to, glide(s.at, g.T, g.a ?? g.T * .45, g.b ?? g.T * .55));
    if (s.at >= g.T) { s.todo.shift(); s.at = 0; s.from = s.p = g.to; if (!s.todo.length && s.mode === 'play') finish(s); if (!s.todo.length) ahead(s) }
  }
  /* 播完了。第一次播完時自己往回動一下再回來，讓人看到畫面跟著控制列走 */
  function finish(s) { s.mode = 'done'; const q = s.pages[s.i]; if (still.matches) return; if (q.rest !== q.z) return start(s, { to: s.p, T: .8 }, { to: q.rest, T: 2.6 }); if (!q.ask || s.taught) return; s.taught = true; start(s, { to: s.p, T: .9 }, { to: mix(q.z, q.a, .2), T: 1.1 }, { to: q.z, T: 1.1 }) }
  function dip(s, to, ...todo) { s.cut = { t: 0, to, todo, done: false }; s.todo = []; s.goal = null; wake() }

  function turn(s, i) {
    const old = s.i, q = s.pages[i], b = s.pages[old], end = s.pages[s.n].z; s.i = i; s.mode = 'play'; s.frozen = false; s.off = s.p;
    if (still.matches) { s.p = q.rest; s.todo = []; s.goal = null; s.mode = 'done' }
    else if (old < 0) { if (i === s.n && s.p >= end) { s.todo = []; s.mode = 'done' } else { s.p = q.a; start(s, { to: q.a, T: .55 }, film(q)) } }
    else if (i === old + 1 && s.p > mix(b.a, b.z, .94)) { if (s.p < q.off) s.p = q.off; s.off = s.p; start(s, { to: q.a, T: q.fly }, film(q)) }
    else if (i > old) dip(s, q.a, film(q)); else { dip(s, q.rest); s.mode = 'done' }
    s.dots.forEach((e, k) => e.classList.toggle('on', k === i));
  }

  /* ---------- 場景 ---------- */
  /* 準備 3D 的程式和圖片要零點幾秒，這段時間整頁會卡住。所以前一個場景播完、停著看的時候，就先準備下一個，滑過去才會順。滑得比這還快的，快看到時再準備 */
  const prepare = s => { if (!s || s.ready) return; s.ready = true; if (s.o.start?.() === false) s.pages.forEach(q => q.ask = '') }, idle = window.requestIdleCallback || (f => setTimeout(f, 300)), ahead = s => idle(() => prepare(list[list.indexOf(s) + 1]));
  const watch = new IntersectionObserver(es => { es.forEach(e => { const s = list.find(x => x.el === e.target); s.near = e.isIntersecting; if (s.near) prepare(s); else s.o.rest?.() }); wake() }, { rootMargin: '60% 0px' });
  /* o：start 第一次快看到時叫一次（傳回 false 表示沒有會動的畫面，控制列就不叫人拖）、frame(p, t, dt) 畫一格、live 不播的時候也要一直畫、rest 離開畫面時 */
  function scene(el, o) {
    if (!el || (only && !el.matches('.' + only))) return;
    const pages = [...el.querySelectorAll('.beat')].map(e => { const [a, z, off = 0] = nums(e.dataset.at), [fly = 1.2, run = 4] = nums(e.dataset.s); return { e, a, z, off, fly, run, rest: +(e.dataset.rest || z), way: 'flip' in e.dataset ? -1 : 1, ask: e.dataset.ask || '', late: 'late' in e.dataset ? +e.dataset.late || 1 : 0, quiet: 'quiet' in e.dataset } });
    const s = { el, o, pages, n: pages.length - 1, pin: el.querySelector('.pin'), i: -1, p: pages[0].a, off: 0, t: 8, todo: [], at: 0, from: 0, goal: null, cut: null, mode: '', near: false, ready: false, dirty: true, taught: false, frozen: false, calm: 0 };
    pages.forEach((q, j) => q.e.addEventListener('focusin', () => { if (j !== s.i) me.page(j) }));      /* 用 Tab 走到別頁的連結：翻過去 */
    control(s); list.push(s); watch.observe(el);
    /* 場景裡自己的按鈕用。to：停下自動播放，走到這一頁的進度 p（now：直接換過去，不走）。page：換到第 i 頁 */
    const me = {
      redraw() { s.dirty = true; wake() }, get p() { return s.p },
      to(p, now) { Object.assign(s, { mode: 'stop', frozen: false, taught: true, todo: [], cut: null, goal: p }); if (now) s.p = p; s.veil.style.opacity = 0; wake() },
      page(i) { scrollTo({ top: scrollY + el.getBoundingClientRect().top + i * s.pin.offsetHeight, behavior: Math.abs(i - s.i) === 1 && !still.matches ? 'smooth' : 'instant' }) }
    }; return me;
  }
  /* 一格。傳回 true：還在動，要再畫下一格 */
  function show(s, dt) {
    const H = innerHeight, r = s.el.getBoundingClientRect(), h = s.pin.offsetHeight;
    if (r.bottom <= 0 || r.top >= H) { if (s.i >= 0) Object.assign(s, { i: -1, todo: [], goal: null, cut: null, mode: '', dirty: true }); s.p = r.top >= H ? s.pages[0].a : s.pages[s.n].z; s.veil.style.opacity = 0; return false }
    const pos = clamp(-r.top / h, 0, s.n); if (r.top < H * .45 && r.bottom > H * .55) { const i = s.i < 0 || Math.abs(pos - s.i) > .55 ? Math.round(pos) : s.i; if (i !== s.i) turn(s, i) }
    words(s, pos, h); if (s.i >= 0) advance(s, dt); if (fix !== null) s.p = fix;
    /* 海浪、日冕這種一直會動的：播完、停下來以後兩秒開始慢下來，五秒就靜止。不搶注意力，也不耗電；再動手或翻頁就又活過來 */
    s.calm = s.mode === 'play' || s.mode === 'drag' || s.cut || s.goal !== null || s.todo.length ? 0 : s.calm + dt; const pace = 1 - ramp(s.calm, 2, 5), live = s.o.live && !still.matches && !s.frozen && pace > 0; if (live) s.t += dt * pace;
    if (s.p !== s.was || live || s.dirty) { s.was = s.p; s.dirty = false; s.o.frame(s.p, s.t, live ? dt * pace : dt) } panel(s);
    return live || !!s.cut || s.goal !== null && s.goal !== s.p || s.todo.length > 0 && s.mode !== 'stop';
  }
  /* 字幕跟著手指走一小段，畫面本身不動：手指一碰就有反應，才知道正在翻頁 */
  function words(s, pos, h) {
    s.pages.forEach((q, j) => {
      const d = pos - j, k = clamp((Math.abs(d) - .06) / .34), v = +((1 - k * k * (3 - 2 * k)) * (q.late && j === s.i && s.p < q.a ? clamp(((s.p - s.off) / (q.a - s.off) - q.late) / .15 + 1) : 1)).toFixed(3), y = still.matches || !v ? 0 : +(-d * h * .42).toFixed(1); if (v === q.v && y === q.y) return; q.v = v; q.y = y;
      q.e.style.opacity = v; q.e.style.transform = y ? `translate3d(0,${y}px,0)` : 'none'; q.e.classList.toggle('away', v < .01);      /* 看不到的只是變透明，螢幕閱讀器還是可以一路唸下去 */
    });
  }

  /* ---------- 控制列：播放中是一顆小膠囊；播完展開、發亮，換你拖。右邊的箭頭是下一頁 ---------- */
  function control(s) {
    const safe = s.pin.querySelector('.safe');
    safe.insertAdjacentHTML('beforeend', `<i class="veil" aria-hidden="true"></i><p class="leaves" aria-hidden="true">${'<i></i>'.repeat(s.n + 1)}</p><div class="remote" role="group" aria-label="這一頁的動畫"><button type="button" class="remote-go">${GO}</button><label class="remote-bar"><span class="remote-ask" aria-hidden="true"></span><i class="remote-knob" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg></i><input type="range" min="0" max="1" step=".001" value="0" aria-label="拖曳來控制這一頁的動畫"></label><button type="button" class="remote-next" aria-label="下一頁"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.4l6 6 6-6"/></svg></button><i class="ring" aria-hidden="true"></i></div>`);
    s.veil = safe.querySelector('.veil'); s.dots = [...safe.querySelectorAll('.leaves i')]; s.box = safe.querySelector('.remote'); s.go = s.box.querySelector('.remote-go'); s.ask = s.box.querySelector('.remote-ask'); s.bar = s.box.querySelector('input');
    s.go.addEventListener('click', () => {
      const q = s.pages[s.i]; if (!q || s.cut) return; s.frozen = s.mode === 'play'; if (s.frozen) s.mode = 'stop'; else if (s.mode === 'stop') { s.mode = 'play'; if (!s.todo.length) start(s, { ...film(q), T: Math.max(.8, q.run * (1 - part(s))) }) } else { s.mode = 'play'; dip(s, q.a, film(q)) } wake();
    });
    s.box.querySelector('.remote-next').addEventListener('click', onward);
    const seek = k => { const q = s.pages[s.i]; s.goal = mix(q.a, q.z, clamp(k)); wake() }, hold = () => { if (s.mode !== 'drag') s.after = s.mode === 'play' && part(s) < 1 ? 'play' : ''; s.mode = 'drag'; s.frozen = false; s.todo = []; s.cut = null; s.veil.style.opacity = 0; s.taught = true };
    /* 放手：剛才還在播的就接著播，不然停在放手的地方 */
    const drop = () => { if (s.mode !== 'drag') return; const q = s.pages[s.i], k = (s.goal - q.a) / (q.z - q.a); s.mode = k > .995 ? 'done' : 'stop'; if (s.after && k <= .995) { s.mode = 'play'; start(s, { ...film(q), T: Math.max(.8, q.run * (1 - part(s))) }) } wake() };
    s.bar.addEventListener('input', () => { hold(); seek(+s.bar.value) }); s.bar.addEventListener('change', drop);
    s.bar.addEventListener('keydown', e => { if (s.mode === 'play' && /^(Arrow|Page|Home|End)/.test(e.key)) s.mode = 'stop'; const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = clamp(+s.bar.value + d * .05); hold(); s.bar.value = k; seek(k); drop() });      /* 鍵盤一次走百分之五；正在播的話先停下來，不然馬上又往前播，看不出按了 */
    /* 直接在畫面上左右拖也可以。上下滑還是翻頁：樣式裡寫了 touch-action:pan-y。已經播到底又往前拖：暗一下，從頭跟著手指再走一次 */
    let id = null, on = false, x0 = 0, y0 = 0, k0 = 0, way = 1, slid = 0;
    s.pin.addEventListener('pointerdown', e => { const q = s.pages[s.i]; if (!e.isPrimary || e.button || !q?.ask || s.cut || s.p < q.a - 1e-6 || e.target.closest('a,button,label')) return; id = e.pointerId; on = false; x0 = e.clientX; y0 = e.clientY });
    s.pin.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - x0;
      if (!on) { if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; on = true; x0 += Math.sign(dx) * 7; way = s.pages[s.i].way; k0 = part(s); try { s.pin.setPointerCapture(id) } catch (x) { } hold(); s.el.classList.add('held'); if (k0 > .97 && dx * way > 0) { k0 = 0; s.p = s.pages[s.i].a; s.veil.animate({ opacity: [.9, 0] }, { duration: 420, easing: 'ease-out' }) } }
      const k = clamp(k0 + way * (e.clientX - x0) / (s.pin.clientWidth * .8)); s.bar.value = k; seek(k);
    });
    for (const t of ['pointerup', 'pointercancel']) s.pin.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; if (on) { slid = e.timeStamp; s.el.classList.remove('held'); drop() } });
    /* 點一下畫面：播放中就停、停著就接著播；播完了就讓控制列再亮一次，告訴人手要放在哪裡 */
    s.pin.addEventListener('click', e => { if (e.timeStamp - slid < 60 || e.target.closest('a,button,label') || getSelection()?.toString()) return; if (s.mode === 'done') s.box.lastElementChild.getAnimations().forEach(a => { a.cancel(); a.play() }); else s.go.click() });
  }
  function panel(s) {
    const q = s.pages[s.i], m = q ? s.mode : 'play', k = !q ? 0 : +(s.goal === null ? part(s) : (s.goal - q.a) / (q.z - q.a)).toFixed(4), id = m + (q ? s.i : '');
    if (id !== s.shown) { s.shown = id; s.box.dataset.play = m; s.el.dataset.page = q ? s.i : ''; s.el.dataset.done = m === 'done' ? s.i : ''; s.box.classList.toggle('free', !!q?.ask); s.box.classList.toggle('mini', !!q?.quiet); s.box.classList.toggle('off', !q); const [w, x] = (q?.ask || '').split('｜'); s.ask.textContent = w; if (x) s.ask.innerHTML = `<b>${w}</b><b>${x}</b>`; s.box.classList.toggle('two', !!x); s.go.setAttribute('aria-label', SAY[m] || SAY.play); s.bar.disabled = !q?.ask }
    if (k !== s.k) { s.k = k; s.pin.style.setProperty('--k', k); if (m !== 'drag') s.bar.value = k; const n = Math.round(k * 20) * 5; if (n !== s.said && m !== 'play') s.bar.setAttribute('aria-valuetext', (s.said = n) + '%') }
  }

  /* ---------- 沒有黏住的段落：el 露出 at 這麼多時，花 T 秒把 f 從 0 播到 1，只播一次。減少動態時直接給 1 ---------- */
  function play(el, T, f, at = .5) {
    if (!el) return; if (still.matches) return f(1); f(0); const a = { T, f, t: 0 }, io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); acts.add(a); wake() }, { threshold: at }); io.observe(el);
  }

  /* 一張一張、一天一天往下播：el 露出 at 這麼多時才計時，每 T 秒叫一次 next()，next 傳回 false 就是播到底了。
     box 是放播放鈕的那一塊，按鈕由這裡加進去；tick(k) 拿到這一格播了幾成；again() 是重播之前要做的事。使用者自己動手時叫 stop() */
  function reel(el, box, T, { next, tick, again, at = .6, where = 'afterbegin', name = '自動播放' }) {
    const a = { T, t: 0, see: false, m: '', tick, next }, b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.innerHTML = GO; box.insertAdjacentElement(where, b);
    const set = m => { if (m === a.m) return; a.m = box.dataset.play = m; b.setAttribute('aria-label', { play: '暫停', stop: '開始', done: '重新' }[m] + name); if (m !== 'play') tick?.(1); else { a.t = 0; wake() } }; a.end = () => set('done');
    b.addEventListener('click', () => { if (a.m === 'done') again?.(); set(a.m === 'play' ? 'stop' : 'play') });
    new IntersectionObserver(es => { a.see = es[es.length - 1].isIntersecting; if (a.see) wake() }, { threshold: at }).observe(el); reels.push(a); set(still.matches ? 'stop' : 'play'); return { stop() { if (a.m === 'play') set('stop') } };
  }

  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return; let busy = false;
    for (const s of list) if (s.near && show(s, dt)) busy = true;
    for (const a of acts) { a.t += dt; a.f(clamp(a.t / a.T)); if (a.t >= a.T) acts.delete(a); busy = true }
    for (const a of reels) if (a.m === 'play' && a.see) { a.t += dt; a.tick?.(clamp(a.t / a.T)); if (a.t >= a.T) { a.t = 0; if (a.next() === false) a.end() } busy = true }
    if (busy && !raf) raf = requestAnimationFrame(tick);      /* 上面的場景自己叫過 wake 的話，下一格已經排好了；再排一次會愈疊愈多 */
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { list.forEach(s => s.dirty = true); wake() }); document.addEventListener('visibilitychange', wake);

  /* ---------- 翻頁 ---------- */
  const parts = () => [...document.querySelectorAll('.home>:is(.scene,.band)')];
  /* 一個停靠點：哪一段 e 的第幾頁 i（共 n 頁），end 是比畫面高的段落的尾。place 算它現在的捲動位置：手機轉了方向、網址列收起來以後再算一次，還是同一頁 */
  const place = q => { if (!q.e) return q.y; const r = q.e.getBoundingClientRect(); return Math.round(Math.min(scrollY + (q.end ? r.bottom - innerHeight : r.top + q.i * r.height / q.n), root.scrollHeight - innerHeight)) };
  /* 所有的停靠點，由上到下；y 是捲動位置 */
  function stops() {
    const all = parts().flatMap(e => { const n = e.matches('.scene') ? e.querySelectorAll('.snap').length : 1, a = Array.from({ length: n }, (_, i) => ({ e, i, n })); return e.matches('.tall') ? [...a, { e, end: true }] : a });
    all.forEach(q => q.y = place(q)); return all.filter((q, i) => !i || q.y > all[i - 1].y);
  }
  const after = (d, y) => { const all = stops(); return d > 0 ? all.find(q => q.y > y + 3) : all.reverse().find(q => q.y < y - 3) };      /* 從 y 往下（d 是負的就往上）的下一個停靠點 */
  /* aim：正要去的停靠點。run：這一次滑行的編號，換號碼就是停掉。free 停掉並還原；keep：瀏覽器自己的停靠先不要開，不然滑到一半會馬上跳到最近的一頁 */
  let aim = null, run = 0, timer = 0; const free = keep => { run++; aim = null; clearTimeout(timer); Object.assign(root.style, { scrollSnapType: keep ? 'none' : '', overflow: '', scrollbarGutter: '' }) };
  /* 按箭頭、滾輪、鍵盤：平順地捲過去 */
  const glideTo = q => { free(); aim = q; timer = setTimeout(() => aim = null, 700); scrollTo({ top: q.y, behavior: still.matches ? 'auto' : 'smooth' }) };
  function go(d) { const q = after(d, aim ? place(aim) : scrollY); if (q) glideTo(q) }
  /* 手指放開以後：不讓瀏覽器自己滑，從手指的速度 v（每毫秒幾像素）接下去，慢慢停在 q 這一頁，不會頓一下。瀏覽器的慣性停不掉，只能讓整頁暫時不能捲，等它過去（不到一秒；手指再碰到就馬上放開）。
     to：q 的捲動位置。e、u：離 to 還有多遠、現在多快。手機正忙、瀏覽器已經多滑了一段的話，就從真正的位置接下去。減少動態時直接到 */
  function coast(q, v) {
    free(); const me = run, t0 = performance.now(); aim = q; Object.assign(root.style, { scrollSnapType: 'none', overflow: 'hidden', scrollbarGutter: 'stable' }); let to = place(q), W = innerWidth, H = innerHeight, e, u = v * 1000, w, last;
    const step = now => {
      if (me !== run) return; if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; to = place(q) }
      const y = scrollY - to, dt = last ? clamp((now - last) / 1000, 0, .05) : .016, held = now - t0; last = now; if (!paged() || held > 1e3 && Math.abs(y) < 1 || held > 1800) return free();
      if (!w || Math.abs(y - e) > 2) { e = y; if (e * u > 0) u = 0 } if (still.matches) e = u = 0; w ||= clamp(Math.abs(u / (e || 1)), 11, 40);
      const c = (u + w * e) * dt, k = Math.exp(-w * dt); e = (e + c) * k; u = (u - w * c) * k; if (Math.abs(e) < .6) { e = u = 0; aim = null } if (Math.abs(y - e) >= .5) scrollTo({ top: to + e, behavior: 'instant' }); requestAnimationFrame(step);
    }; requestAnimationFrame(() => requestAnimationFrame(step));
  }
  const middle = () => parts().find(x => { const r = x.getBoundingClientRect(); return r.top <= innerHeight / 2 && r.bottom > innerHeight / 2 }), inside = (e, d) => { const r = e?.getBoundingClientRect(); return !!e?.matches('.tall') && (d > 0 ? r.bottom > innerHeight + 6 : r.top < -6) };      /* inside：在比畫面高的段落裡，往那個方向還有東西沒看到 */
  /* 兩指放大來看的時候不翻頁，讓人隨便移動 */
  window.visualViewport?.addEventListener('resize', () => root.classList.toggle('zoomed', visualViewport.scale > 1.01));
  const paged = () => root.classList.contains('paged') && !root.classList.contains('zoomed') && !document.body.style.overflow;
  /* 手指：碰著的時候由瀏覽器捲，不攔截；放手以後由 coast 接手，再用力也只翻一頁，輕輕滑也翻得過去。瀏覽器自己的停靠留著當備用：手機正忙、程式慢了一步的時候，由它先擋住（只靠它不夠：很用力滑會衝過兩頁，滑得慢又會彈回去）。
     比畫面高的段落（.tall）裡照平常捲，快到頭或尾的時候才接手，讓它停在那裡。iPhone 自己停得很準，不用接手 */
  let base = null, y0 = 0, trail = [], at = null; const ios = CSS.supports('-webkit-touch-callout', 'none');
  addEventListener('touchstart', e => {
    const to = aim; if (e.touches.length > 1 || ios || !paged()) { if (base) free(); base = null; return }
    free(!!to); y0 = scrollY; at = middle(); trail = [[e.timeStamp, e.touches[0].clientX, e.touches[0].clientY]];
    base = to || (at?.matches('.tall') ? { y: y0 } : stops().reduce((a, b) => Math.abs(b.y - y0) < Math.abs(a.y - y0) ? b : a));      /* 還在滑的時候又滑一下：從正要去的那一頁算起 */
  }, { passive: true });
  addEventListener('touchmove', e => { if (!base) return; if (at?.matches('.held')) { free(); base = null; return } if (trail.push([e.timeStamp, e.touches[0].clientX, e.touches[0].clientY]) > 8) trail.splice(1, 1) }, { passive: true });
  const lift = e => {
    if (!base || e.touches.length) return; const from = base, y1 = place(from); base = null;
    const [first, last] = [trail[0], trail[trail.length - 1]], y = scrollY, d = y - y0, dx = last[1] - first[1], dy = first[2] - last[2], tap = Math.abs(d) < 8 && (Math.abs(dy) < 12 || Math.abs(dx) > Math.abs(dy)), s = Math.sign(Math.abs(d) < 8 ? dy : d);      /* tap：整頁沒有動，只是點一下或左右滑 */
    const near = trail.filter(q => last[0] - q[0] < 130), a = near.length > 1 ? near[0] : trail[trail.length - 2] || first, v = (a[2] - last[2]) / Math.max(8, e.timeStamp - a[0]) * s, rest = e.timeStamp - last[0] > 60, turn = !tap && (Math.abs(dy) > 20 && v > .1 || Math.abs(dy) > innerHeight * .18 && v > -.05);
    const edge = at?.matches('.tall') && !tap && { e: at, i: 0, n: 1, end: s > 0 }, y2 = edge && place(edge);
    if (edge && (y2 - y0) * s > 80) { if ((y2 - y) * s < Math.max(0, v * 450)) coast(edge, rest ? 0 : v * s); else if (root.style.scrollSnapType) free(); return }
    const to = turn ? after(s, edge ? y2 : y1) : edge || from; if (Math.abs(y - y1) < 1 && (tap || !to)) return free(); coast(to || edge || from, rest || !turn ? 0 : v * s);      /* 點一下，或已經到頭到尾：什麼都不用做 */
  };
  addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', lift, { passive: true });
  /* 滾輪和觸控板：撥一下翻一頁。撥完以後的慣性愈來愈小，不算；又變大，或者滾輪一直穩定地轉，才算下一次。比畫面高的段落裡照平常捲，到頭先停住，再撥一次才翻頁 */
  let past = 0, was = 0, speed = 0, busy = 0, sum = 0, used = false, goal = null;
  const roll = () => { if (goal === null || !paged()) { goal = null; return } const d = goal - scrollY; if (Math.abs(d) < 1) { goal = null; return } scrollTo({ top: scrollY + Math.sign(d) * Math.max(1, Math.abs(d) * .24), behavior: 'instant' }); requestAnimationFrame(roll) };
  addEventListener('wheel', e => {
    if (!paged() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault();
    const by = e.deltaY * (e.deltaMode ? 30 : 1), d = Math.sign(by), now = e.timeStamp, gap = now - past, rate = Math.abs(by) / clamp(gap, 8, 160), here = middle();      /* rate：每毫秒幾像素。畫面忙的時候好幾個事件會併成一個，看單次的大小會看錯 */
    if (gap > 160 || d !== Math.sign(was) || now > busy + 400 && rate > speed * 1.6 + .5 || now > busy + 650 && by === was && Math.abs(by) > 49) { used = false; sum = 0 } past = now; was = by; speed = rate;
    if (goal === null ? inside(here, d) : here.matches('.tall')) { const r = here.getBoundingClientRect(), to = clamp((goal ?? scrollY) + by, scrollY + r.top, scrollY + r.bottom - innerHeight), idle = goal === null; goal = to; busy = now; used = true; if (idle) roll(); return }
    sum += by; if (used || Math.abs(sum) < 24) return; used = true; busy = now; go(d);
  }, { passive: false });
  /* 鍵盤：上下鍵、PageUp／PageDown、空白鍵也是按一下翻一頁，按著不放就一頁一頁慢慢翻。在輸入框、滑桿、選項上的時候不管，比畫面高的段落裡照平常捲 */
  addEventListener('keydown', e => {
    const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (!d || !paged() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,dialog,[role=radio],[role=slider]' + (e.key === ' ' ? ',button,summary' : '')) || inside(middle(), d)) return; e.preventDefault(); if (!e.repeat || aim === null) go(d);
  });
  /* 下一頁。用鍵盤按的（detail 是 0），焦點要跟著到新的那一段，不然會掉回整頁的開頭 */
  const onward = e => { go(1); if (e.detail) return; setTimeout(() => { const p = middle(), t = p?.querySelector('.remote-go') || p; if (!p || p.contains(document.activeElement)) return; if (t === p) p.tabIndex = -1; t.focus({ preventScroll: true }) }, 900) };
  document.addEventListener('click', e => { if (e.target.closest('[data-next]')) onward(e); if (e.target.closest('.hl-card,.bento-t')) root.classList.add('knows') });
  /* <button data-to="idx">：到 id 是 idx 的那一段。隔很遠時不一路捲過去：暗一下，直接換位置 */
  document.addEventListener('click', e => {
    const to = document.getElementById(e.target.closest('[data-to]')?.dataset.to), home = to?.closest('.home'); if (!to) return; e.preventDefault(); const y = scrollY + to.getBoundingClientRect().top;
    if (still.matches) scrollTo(0, y); else if (Math.abs(y - scrollY) < innerHeight * 2) scrollTo({ top: y, behavior: 'smooth' });
    else home.animate({ opacity: [1, 0] }, { duration: 180, fill: 'forwards' }).onfinish = a => { scrollTo({ top: y, behavior: 'instant' }); a.target.cancel(); home.animate({ opacity: [0, 1] }, 420) };
  });

  /* ---------- 亮框：看到的時候慢慢亮三下，意思是「這裡可以動手」。動過手就不再亮 ----------
     el 要有 position。o：on 動哪裡才算（預設 el）、by 哪些事件、at 露出多少才亮、wait 晚幾秒、page 場景裡的按鈕用，那一頁播完才亮 */
  function hint(el, o = {}) {
    if (!el) return; const ring = document.createElement('i'); ring.className = 'ring'; ring.setAttribute('aria-hidden', 'true'); if (o.wait) ring.style.setProperty('--wait', o.wait + 's'); el.append(ring);
    const s = el.closest('.scene'), io = o.page === undefined ? new IntersectionObserver(es => ring.classList.toggle('on', es[es.length - 1].isIntersecting), { threshold: o.at ?? .7 }) : new MutationObserver(() => ring.classList.toggle('on', s.dataset.done === '' + o.page));
    o.page === undefined ? io.observe(el) : io.observe(s, { attributes: true, attributeFilter: ['data-done'] });
    const off = () => { io.disconnect(); ring.remove() }; for (const t of o.by || ['click', 'input']) (o.on || el).addEventListener(t, off, { once: true }); return off;
  }

  Object.assign(Solunar, { scene, play, reel, hint, go, wake });
  Solunar.add(() => {
    document.querySelectorAll('.home>.scene').forEach(e => { const n = e.querySelectorAll('.beat').length; e.style.setProperty('--n', n); e.insertAdjacentHTML('beforeend', Array.from({ length: n }, (_, i) => `<i class="snap" style="--i:${i}"></i>`).join('')) });
    const bands = [...document.querySelectorAll('.home>.band')], fit = () => bands.forEach(e => e.classList.toggle('tall', e.offsetHeight > innerHeight + 24)), ro = new ResizeObserver(fit); bands.forEach(e => { e.insertAdjacentHTML('beforeend', '<i class="snap end"></i>'); ro.observe(e) }); addEventListener('resize', fit); fit();
  });
})();
/* 科學計算機：按導覽列的圖示打開。手機從下面滑上來，上面還看得到題目；寬螢幕是右下角一張可以拖走的卡片。
   和 02-pages.js 一樣，這個檔和 03-calc.css 在 Tides、solunar 兩個網站要一模一樣，只差 Tides／Solunar 這個名字。

   算式是一串代號（T），游標（c）在第幾個代號前面。數字一個字一個代號；算過的結果是 {v: 數值}，畫面上只顯示 12 位，裡面留著全部位數。
     sin cos tan asin acos atan log ln   連同後面的左括號是一個代號
     sqrt cbrt   根號，只管緊跟在後面的那個數：√9+16 是 19，要算一整串就自己加括號
     sq cu inv !   平方、三次方、−1 次方、階乘，寫在數字後面
     E   ×10ⁿ，和前面的數字黏成一個數，所以 6×10³÷2×10³ 是 3      r   y√x      ^ 由右往左算
   紀錄、度或弧度存在 localStorage 的「鑰匙-calc」，和作答紀錄分開。 */
(() => {
  const btn = document.getElementById('btnCalc'); if (!btn) return;
  const KEY = document.documentElement.dataset.key + '-calc', mem = { rad: 0, sci: 0, used: 0, h: [] };
  try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY))) } catch (e) { } if (!Array.isArray(mem.h)) mem.h = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch (e) { } };

  /* 常數：數字以各章內容為準 */
  const CONST = [
    ['地球半徑', '6371', '公里'], ['地球到月球', '3.84E5', '公里'], ['1 天文單位（AU）', '1.5E8', '公里'], ['1 光年', '9.46E12', '公里'], ['1 秒差距', '3.26', '光年'], ['1 秒差距', '206265', 'AU'],
    ['光速', '3E5', '公里／秒'], ['重力加速度', '9.8', '公尺／秒²'], ['海水密度', '1.025', '公克／立方公分'], ['1 天', '86400', '秒']];

  /* ==================== 算 ==================== */
  const FN = { sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'sin<sup>−1</sup>(', acos: 'cos<sup>−1</sup>(', atan: 'tan<sup>−1</sup>(', log: 'log(', ln: 'ln(' };
  const has = (s, x) => typeof x === 'string' && s.split(' ').includes(x), digit = x => typeof x === 'string' && /^\d$/.test(x), num = x => digit(x) || x === '.';
  const opens = x => x === '(' || typeof x === 'string' && x in FN, lead = x => has('sqrt cbrt', x), tail = x => has('sq cu inv !', x), whole = x => has('pi e', x) || typeof x === 'object';
  const starts = x => num(x) || opens(x) || lead(x) || whole(x), ends = x => num(x) || whole(x) || tail(x) || x === ')';      /* 可以當一個數的開頭、結尾 */
  const SAY = { more: '算式還沒打完', paren: '括號對不起來', zero: '不能除以 0', root: '負數不能開平方根', even: '負數不能開偶數次方根', log: '裡面的數要大於 0', tan: '這個角度的 tan 沒有定義', arc: '裡面的數要在 −1 到 1 之間', fact: '階乘只能算 0 到 170 的整數', pow: '負數不能算這種次方', none: '0 的 0 次方沒有定義', big: '數字太大，算不出來' };
  const no = why => { throw why }, ok = v => Number.isNaN(v) ? no('pow') : Number.isFinite(v) ? v : no('big');
  /* 二進位小數的誤差：1.1−1−0.1 要是 0。兩個整數相減不會有誤差，不用管 */
  const add = (a, b) => { const r = a + b; return Number.isInteger(a) && Number.isInteger(b) || Math.abs(r) > 1e-14 * Math.max(Math.abs(a), Math.abs(b)) ? ok(r) : 0 };
  /* 度：30° 的倍數直接給準確的值。弧度：sin π 這種差一點點的算成 0 */
  const sine = (x, rad) => { if (rad) { const s = Math.sin(x); return Math.abs(s) < 1e-15 * Math.max(1, Math.abs(x)) ? 0 : s } x %= 360; return x % 30 ? Math.sin(x * Math.PI / 180) : [0, .5, Math.sqrt(3) / 2, 1, Math.sqrt(3) / 2, .5, 0, -.5, -Math.sqrt(3) / 2, -1, -Math.sqrt(3) / 2, -.5][(x / 30 + 12) % 12] };
  const cosine = (x, rad) => { if (!rad) return sine(x % 360 + 90); const s = Math.cos(x); return Math.abs(s) < 1e-15 * Math.max(1, Math.abs(x)) ? 0 : s };
  function power(a, b) { if (a === 0) { if (b === 0) no('none'); if (b < 0) no('zero') } return ok(a ** b) }
  function root(n, x) { if (n === 0) no('zero'); if (x >= 0) return power(x, 1 / n); return Number.isInteger(n) && n % 2 ? -power(-x, 1 / n) : no('even') }
  const near = v => { const r = Math.round(v); return Math.abs(v - r) < 1e-12 * Math.max(1, Math.abs(r)) ? r : v };
  function fact(n) { n = near(n); if (!Number.isInteger(n) || n < 0 || n > 170) no('fact'); let r = 1; for (; n > 1; n--) r *= n; return r }
  function apply(f, x, rad) {
    const arc = v => rad ? v : v * 180 / Math.PI;
    if (f === '(') return x; if (f === 'sin') return sine(x, rad); if (f === 'cos') return cosine(x, rad); if (f === 'tan') { const c = cosine(x, rad); return c ? !rad && x % 45 === 0 ? sine(x) ? Math.sign(sine(x) * c) : 0 : sine(x, rad) / c : no('tan') }
    if (f === 'atan') return arc(Math.atan(x)); if (f === 'asin' || f === 'acos') return Math.abs(x) > 1 + 1e-12 ? no('arc') : arc(Math[f](Math.max(-1, Math.min(1, x))));
    if (f === 'sqrt') return x < 0 ? no('root') : Math.sqrt(x); if (f === 'cbrt') return Math.cbrt(x); return x > 0 ? f === 'log' ? Math.log10(x) : Math.log(x) : no('log');
  }
  /* 由鬆到緊：加減、乘除（省略的乘號也算）、正負號、次方與開方、寫在後面的 ²！、一個數。少打的右括號在最後補上 */
  function run(T, rad) {
    let i = 0; const eat = x => T[i] === x && ++i;
    const sum = () => { let a = prod(); for (; ;) if (eat('+')) a = add(a, prod()); else if (eat('-')) a = add(a, -prod()); else return a };
    const prod = () => { let a = sign(); for (; ;) if (eat('*')) a = ok(a * sign()); else if (eat('/')) { const b = sign(); if (!b) no('zero'); a = ok(a / b) } else if (starts(T[i])) a = ok(a * high()); else return a };
    const sign = () => eat('-') ? -sign() : eat('+') ? sign() : high();
    const high = () => { const a = post(); return eat('^') ? power(a, near(sign())) : eat('r') ? root(near(a), sign()) : a };
    const post = () => { let a = atom(); for (; ;) if (eat('sq')) a = ok(a * a); else if (eat('cu')) a = ok(a * a * a); else if (eat('inv')) a = a ? ok(1 / a) : no('zero'); else if (eat('!')) a = fact(a); else return a };
    const atom = () => {
      const x = T[i]; if (x === undefined) no('more'); if (x === ')') no(ends(T[i - 1]) ? 'paren' : 'more');
      if (typeof x === 'object') { i++; return x.v } if (eat('pi')) return Math.PI; if (eat('e')) return Math.E;
      if (lead(x)) { i++; const minus = eat('-'), v = post(); return apply(x, minus ? -v : v) }
      if (opens(x)) { i++; const v = apply(x, sum(), rad); if (i < T.length && !eat(')')) no('paren'); return v }
      let s = ''; while (num(T[i])) s += T[i++]; if (!/\d/.test(s) || s.split('.').length > 2) no('more');
      if (eat('E')) { s += 'e'; if (eat('-')) s += '-'; if (!digit(T[i])) no('more'); while (digit(T[i])) s += T[i++] } return ok(+s);
    };
    const v = sum(); return i < T.length ? no('paren') : v;
  }

  /* ==================== 顯示 ==================== */
  /* 12 位有效數字；很大或很小的數、或開著「科學記號」時寫成 a×10ⁿ。傳回 [a, n]，n 是 null 就是一般寫法 */
  function parts(v, sci) {
    const r = +v.toPrecision(12), a = Math.abs(r); let m = String(r), n = null; if (r && (sci || a >= 1e12 || a < 1e-4)) { [m, n] = r.toExponential(11).split('e'); m = String(+m); n = +n }
    const [w, d] = m.replace('-', '').split('.'); return [(r < 0 ? '−' : '') + w.replace(/\B(?=(\d{3})+$)/g, ',') + (d ? '.' + d : ''), n];
  }
  const neat = n => String(n).replace('-', '−'), html = (v, sci) => { const [m, n] = parts(v, sci); return m + (n === null ? '' : `<span class="calc-e">×10<sup>${neat(n)}</sup></span>`) }, speak = (v, sci) => { const [m, n] = parts(v, sci); return m.replace('−', '負') + (n === null ? '' : `乘以 10 的 ${neat(n).replace('−', '負')} 次方`) };

  /* 從 i 開始的一個數（次方的上面那一塊）到哪裡為止 */
  function after(T, i) {
    while (has('+ -', T[i]) || lead(T[i])) i++;
    if (num(T[i])) { while (num(T[i])) i++; if (T[i] === 'E') { i++; if (T[i] === '-') i++; while (digit(T[i])) i++ } } else if (whole(T[i])) i++; else if (opens(T[i])) i = close(T, i); else return i;
    while (tail(T[i])) i++; return has('^ r', T[i]) ? after(T, i + 1) : i;
  }
  const close = (T, i) => { for (let d = 0; i < T.length; i++) { if (opens(T[i])) d++; if (T[i] === ')' && !--d) return i + 1 } return i };
  /* 在 i 前面結束的一個數，從哪裡開始 */
  function before(T, i) { i = core(T, i); while (lead(T[i - 1])) i--; return i }
  function core(T, i) {
    while (tail(T[i - 1])) i--; if (T[i - 1] === ')') { for (let d = 0; i > 0;) { i--; if (T[i] === ')') d++; if (opens(T[i]) && !--d) break } return i }
    if (whole(T[i - 1])) return i - 1; let j = i; while (digit(T[j - 1])) j--; const k = T[j - 1] === '-' ? j - 1 : j; if (T[k - 1] === 'E') j = k - 1; while (num(T[j - 1])) j--; return j;
  }
  /* 算式 → HTML。次方寫成上標；數字加千分位（用樣式加，不是真的字）；c 是游標，不給就不畫。少打的右括號用淡色先補上 */
  const SIGN = { '+': '+', '-': '−', '*': '×', '/': '÷', pi: 'π', e: 'e', '!': '!', '(': '(', ')': ')', r: '√', sqrt: '√', cbrt: '<sup>3</sup>√' }, UP = { sq: '2', cu: '3', inv: '−1' }, BOX = '<span class="calc-o l1"></span>';
  /* 每個代號高幾層：0 是一般，1 是上標，2 是上標的上標 */
  function levels(T) {
    const up = T.map(() => 0), raise = (a, b) => { for (; a < b; a++) up[a]++ };
    T.forEach((x, i) => { if (x === '^') raise(i + 1, after(T, i + 1)); if (x === 'r') raise(before(T, i), i); if (x === 'E') { let j = i + 1; if (T[j] === '-') j++; while (digit(T[j])) j++; raise(i + 1, j) } }); return up;
  }
  function draw(T, c = -1) {
    const up = levels(T), lv = n => n ? ` l${Math.min(2, n)}` : '', p = T[c - 1]; let out = '', open = 0;
    const high = p === undefined ? 0 : num(p) ? up[c - 1] : levels([...T.slice(0, c), ends(p) ? '+' : '1'])[c];      /* 游標的高度：接著打的字會在哪一層 */
    const caret = i => { if (i === c) out += `<i class="calc-c${lv(high)}"></i>` };
    T.forEach((x, i) => {
      caret(i); const prev = T[i - 1], next = T[i + 1], bare = !(up[i + 1] > up[i]) && c !== i + 1; let t, k = '';
      if (opens(x)) open++; if (x === ')') open--;
      if (typeof x === 'object') { const n = parts(x.v)[1] !== null; t = html(x.v); k = 'calc-v'; if (tail(next) || next === '^' ? n || x.v < 0 : x.v < 0 && i && !opens(prev)) t = `(${t})` }
      else if (digit(x)) { t = x; let j = i, a = i; while (digit(T[j])) j++; while (digit(T[a - 1])) a--; if (i > a && (j - i) % 3 === 0 && T[a - 1] !== '.' && T[a - 1] !== 'E' && !(T[a - 1] === '-' && T[a - 2] === 'E')) k = 'calc-g' }
      else if (x === 'E') { t = '×10' + (bare ? BOX : ''); k = 'calc-e' } else if (x === '^') t = bare ? BOX : ''; else if (x in UP) t = `<sup>${UP[x]}</sup>`; else t = FN[x] || SIGN[x] || x;
      if (has('+ - * /', x) && (ends(prev) || !has('+ -', x))) k = 'calc-b';
      out += `<span data-i="${i}" class="${(k + lv(up[i])).trim()}">${t}</span>`;
    });
    caret(T.length); return out + (open > 0 ? `<span class="calc-q">${')'.repeat(open)}</span>` : '');
  }
  const WORD = { sq: '²', cu: '³', inv: '⁻¹', E: '×10^', cbrt: '3√' }, plain = T => T.map(x => typeof x === 'object' ? parts(x.v).filter(n => n !== null).join('×10^') : WORD[x] || SIGN[x] || (FN[x] || x).replace(/<\/?sup>/g, '')).join('');

  /* ==================== 面板 ==================== */
  /* 代號、鍵上的字、報讀的字；後三個是按了 2nd 以後的 */
  const sup = (a, b) => `${a}<sup>${b}</sup>`, F = [
    ['2nd', '2nd', '第二功能'], ['sin', 'sin', '正弦 sin', 'asin', sup('sin', '−1'), '反正弦'], ['cos', 'cos', '餘弦 cos', 'acos', sup('cos', '−1'), '反餘弦'], ['tan', 'tan', '正切 tan', 'atan', sup('tan', '−1'), '反正切'], ['(', '(', '左括號', '!', 'n!', '階乘'], [')', ')', '右括號', 'inv', sup('x', '−1'), '倒數'],
    ['sq', sup('x', 2), '平方', 'cu', sup('x', 3), '三次方'], ['^', sup('x', 'y'), '次方', 'r', '<sup>y</sup>√x', 'y 次方根，先輸入 y'], ['sqrt', '√', '平方根', 'cbrt', '<sup>3</sup>√', '立方根'], ['log', 'log', '以 10 為底的對數', 'p10', sup('10', 'x'), '10 的次方'], ['ln', 'ln', '自然對數', 'pe', sup('e', 'x'), 'e 的次方'], ['pi', 'π', '圓周率', 'e', 'e', '自然底數 e']];
  const DEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.5h10.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8.6L3 12zM11.4 9.4l5.2 5.2M16.6 9.4l-5.2 5.2"/></svg>', N = [
    ['7'], ['8'], ['9'], ['del', DEL, '刪除'], ['ac', 'AC', '全部清除'], ['4'], ['5'], ['6'], ['*', '×', '乘'], ['/', '÷', '除以'], ['1'], ['2'], ['3'], ['+', '+', '加'], ['-', '−', '減'], ['0'], ['.', '.', '小數點'], ['E', sup('×10', 'n'), '乘以 10 的幾次方'], ['ans', 'Ans', '上一個答案'], ['=', '=', '等於']];
  const key = ([k, t, say]) => `<button type="button" data-k="${k}"${say ? ` aria-label="${say}"` : ''}>${t || k}</button>`;
  const box = document.createElement('section'); box.id = 'calc'; box.className = 'calc'; box.hidden = true; box.setAttribute('aria-label', '科學計算機');
  box.innerHTML = `<div class="calc-t"><button type="button" data-do="rad"></button><button type="button" data-do="sci">科學記號</button><button type="button" data-do="const" aria-expanded="false">常數</button><button type="button" data-do="past" aria-expanded="false">紀錄</button><button type="button" class="calc-m" data-do="fold"></button><button type="button" class="calc-z" data-do="shut" aria-label="關閉計算機"></button></div>
<div class="calc-d"><div class="calc-x" role="textbox" aria-readonly="true" tabindex="0"><div></div></div><div class="calc-r"></div><p class="vh" role="status"></p></div>
<div class="calc-k"><div class="calc-f" role="group" aria-label="函數">${F.map(key).join('')}</div><div class="calc-n" role="group" aria-label="數字與運算">${N.map(key).join('')}</div><div class="calc-l" hidden></div></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s), X = $('.calc-x'), line = X.firstChild, R = $('.calc-r'), tell = $('[role=status]'), pad = $('.calc-k'), list = $('.calc-l'), does = Object.fromEntries([...box.querySelectorAll('[data-do]')].map(b => [b.dataset.do, b]));
  const sheet = matchMedia('(max-width:43.99rem),(max-height:30rem)');      /* 和 03-calc.css 的條件一樣 */
  let T = [], c = 0, done = false, last = mem.h[0]?.v, second = false, view = '', fold = false, note = '';

  function paint() {
    line.innerHTML = draw(T, done ? -1 : c); X.setAttribute('aria-label', '算式 ' + (plain(T) || '空白')); box.classList.toggle('done', done);
    let v = null; if (done) v = last; else if (!note && T.some(x => !num(x) && typeof x !== 'object')) try { v = run(T, mem.rad) } catch (e) { }
    R.innerHTML = note || (v === null ? '' : (done ? '' : '= ') + html(v, mem.sci)); R.classList.toggle('calc-no', !!note); R.classList.toggle('long', R.textContent.length > 15);
    const k = line.querySelector('.calc-c'); if (k) { const a = k.getBoundingClientRect(), b = X.getBoundingClientRect(); if (a.left < b.left + 12) X.scrollLeft -= b.left + 12 - a.left; else if (a.right > b.right - 12) X.scrollLeft += a.right - b.right + 12 } else X.scrollLeft = X.scrollWidth;
  }
  function modes() {
    does.rad.textContent = mem.rad ? '弧度' : '度'; does.rad.setAttribute('aria-label', `角度單位：${mem.rad ? '弧度，按一下改用度' : '度，按一下改用弧度'}`); does.rad.classList.toggle('on', !!mem.rad); does.sci.setAttribute('aria-pressed', !!mem.sci);
    F.forEach(([k, t, say, k2, t2, say2], i) => { const b = pad.firstChild.children[i], on = second && k2; b.dataset.k = on ? k2 : k; b.innerHTML = on ? t2 : t; b.setAttribute('aria-label', on ? say2 : say); if (k === '2nd') b.setAttribute('aria-pressed', second) });
  }

  /* ---------- 按鍵 ---------- */
  const put = (...x) => { T.splice(c, 0, ...x); c += x.length }, cut = n => { T.splice(c - n, n); c -= n };
  /* 游標所在的這個數：從哪裡開始、有沒有小數點、有沒有 ×10ⁿ；power 是游標在那個 n 裡，只能打整數 */
  function number() { let a = c, b = c; while (num(T[a - 1])) a--; if (T[a - 1] === 'E' || T[a - 1] === '-' && T[a - 2] === 'E') return { a, power: true }; while (num(T[b])) b++; return { a, dot: T.slice(a, b).includes('.'), e: T[b] === 'E' } }
  /* 3² 再平方、6×10³ 再平方：上標會連在一起看錯，先把前面的括起來 */
  function wrap() { const a = before(T, c); if (has('sq cu inv', T[c - 1]) || num(T[c - 1]) && T.slice(a, c).includes('E')) { T.splice(c, 0, ')'); T.splice(a, 0, '('); c += 2 } }
  function press(k) {
    note = '';
    if (k === '2nd') { second = !second; return modes() } if (second) { second = false; modes() }
    if (k === '=') return equal(); if (k === 'ac') { T = []; c = 0; done = false; return paint() }
    if (k === 'del') { if (done) { done = false; c = T.length } else if (c) cut(1); return paint() }
    if (k === 'ans') { if (last === undefined) { note = '還沒有上一個答案'; return paint() } k = { v: last } }
    if (done) { done = false; T = has('+ - * / ^ r E', k) || tail(k) ? [{ v: last }] : []; c = T.length }
    const p = T[c - 1], n = number(), wait = p === 'E' || p === '-' && T[c - 2] === 'E';      /* wait：×10 的次方還沒打，只能接數字 */
    if (k === 'p10' || k === 'pe') { if (ends(p)) put('*'); if (!wait) put(...(k === 'pe' ? ['e'] : ['1', '0']), '^') }
    else if (digit(k)) { if (ends(p) && !num(p)) put('*'); if (p === '0' && c - n.a === 1 && !n.power) cut(1); put(k) }
    else if (k === '.') { if (!n.dot && !n.power) { if (ends(p) && !num(p)) put('*'); if (!digit(p)) put('0'); put('.') } }
    else if (k === 'E') { if (num(p)) { if (!n.e && !n.power) put('E') } else { if (ends(p)) put('*'); if (!wait) put('1', '0', '^') } }
    else if (k === '-') { if (has('+ -', p)) cut(1); if (!has('+ -', T[c - 1])) put('-') }
    else if (has('+ * /', k)) { while (has('+ - * /', T[c - 1])) cut(1); if (ends(T[c - 1])) put(k) }
    else if (k === ')') { let d = 0; for (const x of T.slice(0, c)) d += opens(x) - (x === ')'); if (d > 0 && ends(p)) put(')') }
    else if (tail(k) || k === '^') { if (ends(p)) { wrap(); put(k) } }
    else if (k === 'r') { if (ends(p)) put('r'); else note = '先輸入 y，再按這個鍵' }
    else if (!wait) { if (ends(p)) put('*'); put(k) }      /* 括號、函數、π、答案 */
    paint();
  }
  function equal() {
    if (done || !T.length) return;
    try { last = run(T, mem.rad); done = true; mem.h = [{ t: T.slice(), v: last }, ...mem.h].slice(0, 30); save(); tell.textContent = '等於 ' + speak(last, mem.sci) } catch (e) { if (!SAY[e]) throw e; note = SAY[e]; tell.textContent = note }
    paint();
  }

  /* ---------- 常數和紀錄：蓋在按鍵上面的清單，選一筆就填進算式 ---------- */
  function look(v) {
    view = v; if (v) setFold(false); list.hidden = !v; for (const k of ['const', 'past']) does[k].setAttribute('aria-expanded', v === k); for (const e of [...pad.children].slice(0, 2)) e.inert = !!v; if (!v) return;
    const item = (i, a, b) => `<li><button type="button" data-n="${i}">${a}${b}</button></li>`;
    if (v === 'const') list.innerHTML = '<ul>' + CONST.map(([t, n, u], i) => item(i, `<span>${t}</span>`, `<span><b>${html(+n, n.includes('E'))}</b> ${u}</span>`)).join('') + '</ul>';
    else list.innerHTML = mem.h.length ? '<ul>' + mem.h.map((x, i) => item(i, `<span class="calc-s">${draw(x.t)}</span>`, `<b>= ${html(x.v)}</b>`)).join('') + '</ul><button type="button" class="calc-w">清除紀錄</button>' : '<p>還沒有紀錄。按 = 算過的，都會留在這裡。</p>';
    list.scrollTop = 0;
  }
  function fill(x) {
    if (done) { T = []; c = 0; done = false } note = ''; const p = T[c - 1]; look('');
    if (has('E', p) || p === '-' && T[c - 2] === 'E') { note = '先把 ×10 的次方打完'; return paint() } if (ends(p)) put('*'); put(...x); paint();
  }
  list.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.matches('.calc-w')) { mem.h = []; save(); look('past') } else if (view === 'past') fill([{ v: mem.h[b.dataset.n].v }]); else fill([...CONST[b.dataset.n][1]]); X.focus({ preventScroll: true });
  });

  /* ---------- 打開、收起、關閉 ---------- */
  let back = null;
  const room = () => document.body.style.setProperty('--calc-h', box.hidden || !sheet.matches ? '0px' : box.offsetHeight - (fold ? pad.offsetHeight : 0) + 'px');      /* 內頁最下面多留這麼高，最後一題才捲得上來 */
  function setFold(v) { fold = v && sheet.matches; box.classList.toggle('fold', fold); box.style.setProperty('--fold', pad.offsetHeight + 'px'); pad.inert = fold; does.fold.setAttribute('aria-label', fold ? '展開按鍵' : '收起按鍵，只留答案'); room() }
  function open() {
    if (!box.hidden) return; box.hidden = false; btn.setAttribute('aria-expanded', 'true'); look(''); setFold(false); paint(); X.focus({ preventScroll: true });
    if (!mem.used) { mem.used = 1; save() }
    if (sheet.matches && 'CloseWatcher' in window) try { back = new CloseWatcher(); back.onclose = () => { back = null; shut() } } catch (e) { }      /* Android 的返回鍵：先關計算機，不離開這一頁 */
  }
  function shut() { if (box.hidden) return; const mine = box.contains(document.activeElement); box.hidden = true; box.style.removeProperty('--y'); btn.setAttribute('aria-expanded', 'false'); room(); const w = back; back = null; w?.destroy(); if (mine) btn.focus({ preventScroll: true }) }
  btn.addEventListener('click', () => box.hidden ? open() : shut());
  const DO = { shut, fold: () => { if (!fold && view) look(''); setFold(!fold) }, const: () => look(view === 'const' ? '' : 'const'), past: () => look(view === 'past' ? '' : 'past'), rad: () => { mem.rad = +!mem.rad; save(); modes(); if (done) { done = false; c = T.length } note = ''; paint() }, sci: () => { mem.sci = +!mem.sci; save(); modes(); paint() } };

  /* 手指一碰到就算按下去，兩隻拇指輪流按才跟得上；鍵盤和報讀軟體用 click。held：剛才已經算過的那個鍵。刪除鍵按住不放會一直刪 */
  let held = null, rep = 0; const stop = () => clearTimeout(rep);
  pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b || e.button) return; held = b; const k = b.dataset.k; press(k); stop(); if (k === 'del') { const again = () => { press(k); rep = setTimeout(again, 70) }; rep = setTimeout(again, 450) } });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, stop);
  pad.addEventListener('click', e => { const b = e.target.closest('[data-k]'), was = held; if (!b) return; held = null; if (!e.detail || was !== b) press(b.dataset.k) });
  box.addEventListener('mousedown', e => { if (e.target.closest('button') && !e.target.closest('.calc-l')) e.preventDefault() });      /* 用滑鼠按鍵時，焦點留在算式上，才能接著打字 */
  /* 首頁一滑一頁：在計算機上的手指、滾輪不算 */
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) box.addEventListener(t, e => e.stopPropagation(), { passive: true });
  box.addEventListener('wheel', e => { e.stopPropagation(); if (!e.ctrlKey && !list.contains(e.target)) e.preventDefault() }, { passive: false });

  /* 點算式的哪裡，游標就到哪裡 */
  function aim(x) { if (done) done = false; note = ''; c = 0; for (const s of line.querySelectorAll('[data-i]')) { const r = s.getBoundingClientRect(); if (x > r.left + r.width / 2) c = +s.dataset.i + 1 } paint() }

  /* 拖上面那一塊：手機往下拖是收起、再往下是關閉；寬螢幕是把卡片移開 */
  let drag = null, slid = 0, at = { x: 0, y: 0 };
  const place = () => { if (sheet.matches || box.hidden) { box.style.removeProperty('translate'); return } const r = box.getBoundingClientRect(), dx = r.left - at.x, dy = r.top - at.y; at.x = Math.min(innerWidth - r.width - 8 - dx, Math.max(8 - dx, at.x)); at.y = Math.min(innerHeight - r.height - 8 - dy, Math.max(56 - dy, at.y)); box.style.translate = `${at.x}px ${at.y}px` };
  box.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary || !e.target.closest('.calc-t,.calc-d')) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: at.x, y0: at.y, t: e.timeStamp, on: false, text: !!e.target.closest('.calc-x') } });
  addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.hypot(dx, dy) < 8) return; if (drag.text && Math.abs(dx) > Math.abs(dy)) { drag = null; return } drag.on = true; box.classList.add('drag') }
    if (sheet.matches) { const f = fold ? pad.offsetHeight : 0; drag.y1 = Math.max(-f, dy); box.style.setProperty('--y', drag.y1 + 'px') } else { at = { x: drag.x0 + dx, y: drag.y0 + dy }; box.style.translate = `${at.x}px ${at.y}px`; place() }
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => {
    if (e.pointerId !== drag?.id) return; const d = drag; drag = null; if (!d.on) { if (t === 'pointerup' && d.text) aim(e.clientX); return }
    slid = e.timeStamp; box.classList.remove('drag'); if (!sheet.matches) return; const y = d.y1, h = pad.offsetHeight, v = (e.clientY - d.y) / Math.max(1, e.timeStamp - d.t);      /* v：每毫秒幾像素，輕輕一甩也算 */
    if (t === 'pointercancel') { } else if (fold) { if (y < -h * .3 || v < -.4) setFold(false); else if (y > 36 || v > .4) shut() } else if (y > h + 24) shut(); else if (y > h * .3 || v > .4) { look(''); setFold(true) } box.style.removeProperty('--y');
  });
  box.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && e.timeStamp - slid > 80) DO[b.dataset.do]() });

  /* ---------- 鍵盤：數字、運算符號照打；sin、sqrt、pi、ans 這些直接打名字，E 是 ×10ⁿ ---------- */
  const TYPE = { ',': '.', 'x': '*', 'X': '*', '×': '*', '÷': '/', 'e': 'e', 'E': 'E', '=': '=', 'Backspace': 'del', 'Delete': 'ac' }, NAME = { sin: 'sin', cos: 'cos', tan: 'tan', log: 'log', ln: 'ln', sqrt: 'sqrt', pi: 'pi', ans: 'ans' }; let word = '';
  box.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; const k = e.key, onKey = e.target.closest('button'), eat = f => { e.preventDefault(); e.stopPropagation(); f?.() };
    if (/^(Arrow|Page|Home|End| )/.test(k)) { e.stopPropagation(); if (!list.contains(e.target) && !(k === ' ' && onKey)) e.preventDefault() }      /* 首頁的上下鍵是翻頁，在這裡不是 */
    if (k === 'Escape') return eat(view ? () => { look(''); X.focus({ preventScroll: true }) } : shut); if (view && list.contains(e.target)) return;
    const move = { ArrowLeft: c - 1, ArrowRight: c + 1, Home: 0, End: T.length }[k]; if (move !== undefined) return eat(() => { done = false; note = ''; c = Math.max(0, Math.min(T.length, move)); paint() });
    if (k === 'Enter') { if (!onKey) eat(() => press('=')); return }
    if (/^[0-9.+\-*/()^!]$/.test(k) || k in TYPE) { word = ''; if (view) look(''); return eat(() => press(TYPE[k] || k)) }
    if (/^[a-z]$/i.test(k)) { const fit = w => Object.keys(NAME).some(n => n.startsWith(w)), w = word + k.toLowerCase(); word = fit(w) ? w : fit(k.toLowerCase()) ? k.toLowerCase() : ''; if (word in NAME) { const n = NAME[word]; word = ''; if (view) look(''); press(n) } eat() }
  });

  addEventListener('resize', () => { if (box.hidden) return; if (!sheet.matches && fold) setFold(false); else setFold(fold); place() });
  sheet.addEventListener('change', () => { at = { x: 0, y: 0 }; box.style.removeProperty('translate') });
  /* 還沒用過的人：第一次捲到練習題時，圖示亮三下 */
  if (!mem.used && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); if (!mem.used) Solunar.hint(btn) }); document.querySelectorAll('.ex').forEach(e => io.observe(e)) }
  modes(); Solunar.calc = { open, shut };
})();
/* 開場：日全食，再到第三次接觸，太陽從右邊露出來，光漫成下一段的底色。
   面向南方看：上北、左東、右西。月亮往東（左）走，所以太陽的右緣先出來。
   座標以太陽圓心為原點、太陽半徑為 1，y 朝上；亮度是線性的，最後才用 film() 壓進螢幕。 */
Solunar.add(() => {
  const el = document.querySelector('.hero'), { ramp, mix, clamp } = Solunar; if (!el) return;
  const RM = 1.035;      /* 月亮的視半徑，比太陽大一點才會全食 */
  const FRAG = `
#define RM ${RM}
uniform vec3 S,BG,G;uniform vec2 M;uniform vec4 E,V,B[7];uniform vec3 K[9];uniform float Q;uniform sampler2D moon;
/* S：太陽圓心與半徑（畫面高度為 1）　M：月亮圓心　E：日冕多亮、光球露出來多少、光點多散、淡到底色多少
   V：眩光鋪滿整張畫面的部分、從太陽散開的部分、落在月面上打幾折、光點暗部壓多深　B：露出來的光點（位置、光點的亮度、眩光各分多少）　K：星星　G：光點暗下來的顏色　Q：光球多亮 */
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy)*2.4-1.2;}
/* 梯度雜訊。角度方向每 n 格接回起點，繞一圈就沒有接縫 */
float pn(vec2 p,float n){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float a=mod(i.x,n),b=mod(i.x+1.,n);
  return mix(mix(dot(h2(vec2(a,i.y)),f),dot(h2(vec2(b,i.y)),f-vec2(1.,0.)),u.x),mix(dot(h2(vec2(a,i.y+1.)),f-vec2(0.,1.)),dot(h2(vec2(b,i.y+1.)),f-1.),u.x),u.y);}
float turn(float a){return mod(a+3.14159,6.28318)-3.14159;}
/* 一束冕流：底部寬，往外收成一條細絲。A 軸心的方向、w 底寬、e 收尖的高度、n 往外變暗的快慢 */
float petal(float th,float r,float A,float w,float e,float n){float d=turn(th-A),k=clamp((e-r)/(e-1.),0.,1.);w*=mix(.17*min(1.,pow(e/r,.8)),1.,k*k*(1.6-.6*k));return exp(-d*d/(w*w))*pow(r,-n);}
/* 沿著磁力線的細絲，粗細三層。c 是這裡一圈有幾個像素，比像素還細的就不畫 */
float rays(float u,float l,float c,float z){
  float f=pn(vec2(u*37.,l*1.1+z),37.)+pn(vec2(u*101.,l*1.6+z*3.),101.)*.8*smoothstep(1.5,5.,c/101.);
  return f+(.25-1.43*abs(pn(vec2(u*223.,l*1.3+z*7.),223.)))*smoothstep(1.5,5.,c/223.);}
vec3 corona(vec2 q,float r,float px){
  /* 太陽的赤道和月亮走的方向差不多平行，所以整個日冕也斜著。角度從太陽的北極量起 */
  vec2 k=mat2(.961,-.276,.276,.961)*q;float th=atan(k.x,k.y),l=log(r),g=1.-1./(r*r),pole=k.y*k.y/(r*r);
  /* 磁力線從兩極往赤道彎，越高彎得越多。前後兩層彎的程度不同，交錯起來才有深度 */
  float u=(th-.36*sin(2.*th)*g)/6.28318,v=(th-.20*sin(2.*th)*g)/6.28318,w=pn(vec2(u*9.,l*1.4+T*.004),9.)*(.2+g);u+=.009*w;v-=.007*w;
  float c=6.28318*r/px,f=(.6*rays(u,l,c,T*.005)+.5*rays(v,l,c,5.3-T*.004))*mix(1.,.62,smoothstep(1.3,3.2,r));
  float s=petal(th,r,1.60,.58,3.4,2.1)+petal(th,r,-1.52,.54,4.0,2.0)+.40*petal(th,r,.80,.32,2.2,3.4)+.30*petal(th,r,-.70,.28,2.0,3.6)+.36*petal(th,r,-2.40,.42,2.6,4.8)+.28*petal(th,r,2.36,.36,2.4,5.0);
  float I=8.*pow(r,-38.)+.72*pow(r,-9.)+.05*pow(r,-4.)+.62*s*exp(.95*f)+.5*pole*pow(r,-6.8)*exp(1.9*f);
  return I*smoothstep(7.5,1.8,r)*mix(vec3(.90,.95,1.02),vec3(1.,.99,.97),exp(-(r-1.)*3.));}
/* 日珥：太陽邊緣上小小的玫瑰色火焰。從太陽表面算起，底下 0.035 被月亮遮住。A 位置、w 寬、h 高 */
float flame(float th,float r,float A,float w,float h){vec2 p=vec2(turn(th-A)/w,(r-1.)/h);if(abs(p.x)>1.5||p.y>1.5)return 0.;
  p.x+=.5*(p.y-.4)*sin(A*9.);return smoothstep(.0,.55,1.05-length(p*vec2(1.,.86))+.34*(noise(p*vec2(2.2,1.6)+A*17.)-.5));}
/* 眩光的顏色。s 是感覺到的亮度：0 全黑、1 全白。紅先亮、綠跟上、藍最後，中間經過的就是配色裡的那幾個金色，不會變成混濁的咖啡色 */
vec3 gold(float s){vec3 k=clamp((s-vec3(0.,.022,.445))/vec3(.7,1.,.62),0.,1.);return k*k*(3.-2.*k);}
void main(){
  if(E.w>.999){gl_FragColor=vec4(BG,1.);return;}
  vec2 q=(gl_FragCoord.xy/R.y-S.xy)/S.z,d=q-M;float px=1./(S.z*R.y),r=length(q),dm=length(d)-RM,on=smoothstep(-px,px,dm);
  if(abs(dm)<.03)dm+=.006*pn(vec2(atan(d.y,d.x)*23.873,7.5),150.);                      /* 月緣高低不平 */
  /* 月亮外面（far）和月亮的臉（near）分開算、分開壓進螢幕，再依覆蓋的面積混合，邊緣才不會有鋸齒 */
  vec3 far=vec3(0.),near=vec3(0.);
  if(E.x>.002){
    if(on>0.){
      far=corona(q,max(r,1.),px);
      if(r>1.4)for(int i=0;i<9;i++){float k=distance(q,K[i].xy)/px,w=.62+.0005*R.y;far+=vec3(.86,.93,1.)*K[i].z*exp(-k*k/(w*w));}
      if(r<1.12){float th=atan(q.x,q.y),f=max(max(flame(th,r,1.00,.062,.088),flame(th,r,2.04,.040,.072)),max(max(flame(th,r,-2.18,.070,.084),flame(th,r,-1.33,.034,.068)),flame(th,r,-.40,.044,.070)));
        far=mix(far,vec3(1.25,.115,.165),min(1.,f+.75*smoothstep(1.018,1.004,r)));}
    }
    if(on<1.){near=pow(texture2D(moon,d/RM*.5+.5).rgb,vec3(2.2))*vec3(.80,.93,1.10)*.0052+vec3(.95,.97,1.)*.09*exp(min(dm,0.)*26.);}      /* 地球照，和滲進邊緣的一點光 */
    far*=E.x;near*=E.x;
  }
  /* 每個光點各自散開。b 是鑽石的星芒；h 是鏡頭裡的眩光，照距離的 1.4 次方變暗：沒有固定的寬度，再亮也看不到圓邊 */
  float b=0.,h=0.;for(int i=0;i<7;i++){vec2 z=q-B[i].xy;float l=log(dot(z,z)+E.z);b+=B[i].z*exp(-.85*l);h+=B[i].w*exp(-.7*l);}
  b*=.06;b*=b/(b+V.w);vec3 a=b*mix(G,vec3(1.),b/(b+1.2));near+=a;far+=a;
  /* 眼睛對亮度的感覺是對數，所以眩光取對數再上色：整張畫面一起亮起來，離太陽近的地方永遠比較亮 */
  vec2 s=.5+.2*log(vec2(V.z,1.)*(V.y*h+V.x)+1e-5)+(hash(gl_FragCoord.yx)-.5)/260.;
  vec3 o=mix(1.-(1.-film(near,gl_FragCoord.xy))*(1.-gold(s.x)),1.-(1.-film(far,gl_FragCoord.xy))*(1.-gold(s.y)),on);
  o=mix(o,gold(max(Q,s.y+.13)),clamp(.5+min(1.-r,dm)/px,0.,1.)*E.y);                     /* 光球：月亮外面、太陽裡面，永遠比旁邊的光暈亮 */
  gl_FragColor=vec4(mix(BG,o,pow(vec3(1.-E.w),vec3(1.,1.4,2.2))),1.);}`;                  /* 夜間暗下去時藍先退、紅最後，像燒紅的東西慢慢冷掉 */

  /* 跟著捲動改變的量：[進度, 值]，中間平滑接起來 */
  const key = (p, k) => { let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++; return mix(k[i][1], k[i + 1][1], ramp(p, k[i][0], k[i + 1][0])) };
  const SEE = [[.11, 2.2], [.2, .8], [.28, .36], [.46, 0]];                            /* 日冕：眼睛適應亮光，就看不見了 */
  const SPOT = [[.15, 0], [.185, .12], [.27, 1.6], [.31, 1.5], [.42, .06], [.5, 0]], PEARL = [[.15, 0], [.19, .11], [.23, .1], [.3, 0]];      /* 鑽石、旁邊的珠子 */
  /* 眩光多亮（取對數）。日間一路亮到整張全白；夜間亮到金色就退回去，像光圈慢慢關上 */
  const glare = p => { const up = -1 + 18 * (p - .36) - 30 * Math.max(0, .36 - p); return p < .27 ? 0 : Math.exp(night ? -Math.log(Math.exp(-up) + Math.exp(30 * (p - .58) - 1.5)) : up) };
  /* 月緣的谷地：離接觸點幾度、多深。太陽先從谷地透出來，就是貝利珠；中間那顆最深，後來變成鑽石。露出彎月形以後，光照弧長分配 */
  const RAD = Math.PI / 180, TILT = 20 * RAD, VALE = [[0, .0060], [-7, .0036], [6.5, .0040], [-12.5, .0030], [13.5, .0022], [-19, .0024], [21, .0018]], FAT = [.28, .2, .2, .11, .11, .05, .05], bead = new Array(28).fill(0);
  const STAR = [-1.9, 2.7, .5, 1.7, 2.9, .35, -3.6, .5, .4, 4.3, 1.9, .55, -5, 1.6, .3, 3.1, -1.5, .3, -.9, 3.4, .28, 5.4, .2, .4, -4.4, -1.2, .25];      /* 幾顆淡淡的星：位置、亮度 */

  let g, me, geo = null, night = false, day = null; const $ = s => el.querySelector(s), word = $('.hero-word'), sun = $('.hero-sun'), pin = $('.pin'), pic = $('.still');
  const hex = s => { const m = s.length < 5 ? s.replace(/\w/g, '$&$&') : s; return [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16) / 255) };
  const tone = () => { night = getComputedStyle(document.documentElement).colorScheme.includes('dark'); if (g) g.set({ BG: hex(Solunar.css('--bg')) }) };
  /* 太陽在哪裡、多大，由樣式表決定（.hero-sun），這裡量一次；視窗改變大小才重量 */
  const measure = () => { const a = pin.getBoundingClientRect(), b = sun.getBoundingClientRect(); geo = [(b.left + b.width / 2 - a.left) / a.height, 1 - (b.top + b.height / 2 - a.top) / a.height, b.width / 2 / a.height] };
  me = Solunar.scene(el, {
    live: true,
    start() {
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.4e6 : 9e5 }); tone(); Solunar.theme(() => { tone(); me.redraw() }); if (!g) return;
      new ResizeObserver(() => { geo = null; me.redraw() }).observe(pin); g.onload = () => me.redraw(); g.set({ K: STAR }).texture('moon', Solunar.asset('moon.webp'));
    },
    frame(p, t, dt) {
      word.style.setProperty('--hero-i', (1 - .78 * ramp(p, .13, .27)).toFixed(3)); word.style.setProperty('--hero-k', (ramp(p, .16, .27) - .8 * ramp(p, .28, .37)).toFixed(3));
      const bright = !night && p > .56; if (bright !== day) { day = bright; el.classList.toggle('dark', !bright); Solunar.bar(bright ? 'light' : 'dark') }
      if (!g) { pic.style.setProperty('--hero-v', Math.max(.2 * ramp(p, .15, .24), .5 * glare(p) ** .71).toFixed(3)); pic.style.opacity = (1 - ramp(p, night ? .66 : .6, .715)).toFixed(3); return }      /* 沒有 WebGL：漸層的光照同一條曲線散開，最後整張淡掉，露出頁面的底色 */
      if (!geo) measure();
      const m = .003 + .19 * p + .55 * Math.max(0, p - .2) ** 2, wide = ramp(p, .27, .42);
      VALE.forEach(([a, deep], i) => {
        const on = clamp((m * Math.cos(a * RAD) - (RM - 1) + deep) / .0035), t = TILT + mix(a, a * 3, wide) * RAD;
        bead[i * 4] = Math.cos(t); bead[i * 4 + 1] = Math.sin(t); bead[i * 4 + 2] = on * mix(key(p, i ? PEARL : SPOT), key(p, SPOT) * FAT[i], wide); bead[i * 4 + 3] = FAT[i];
      });
      g.set({ S: geo, M: [-m * Math.cos(TILT), -m * Math.sin(TILT)], B: bead, G: [1, .64, .25], E: [key(p, SEE), ramp(p, .15, .19), .0006 + .012 * wide, ramp(p, .66, .715)], Q: night ? 1.1 - .7 * ramp(p, .56, .72) : 1.1, V: [.04 * glare(p) * ramp(p, .42, .6), glare(p), mix(.42, 1, ramp(p, .5, .66)), mix(.4, .06, wide)] }).draw(t, dt);
    }
  });
});
/* 一段話照唸的速度一句一句亮起來；數字從 0 數上來 */
Solunar.add(() => {
  const p = document.querySelector('[data-say]'); if (!p) return;
  /* 以 <wbr> 為界切成一小句一小句，各包一個 span */
  const bits = []; let lit = -1;
  const wrap = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3 && c.data.trim()) { const s = document.createElement('span'); s.textContent = c.data; c.replaceWith(s); bits.push(s) } else if (c.nodeType === 1 && c.tagName !== 'WBR') wrap(c) }) }; wrap(p);
  Solunar.play(p, bits.length * .42, k => { const n = Math.ceil(k * bits.length); if (n === lit) return; lit = n; bits.forEach((b, i) => b.classList.toggle('on', i < n)); if (k === 1) p.closest('.band').querySelector('.down')?.classList.add('on') }, .35);
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const el = e.target, to = +el.dataset.count; if (Solunar.still.matches || !to) return;
    const t0 = performance.now(), run = t => { const k = Solunar.clamp((t - t0) / 1400), v = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(to * v); if (k < 1) requestAnimationFrame(run) }; el.textContent = 0; requestAnimationFrame(run)
  }), { threshold: .6 });
  document.querySelectorAll('.home [data-count]').forEach(e => io.observe(e));
});
/* 七個重點：左右滑是瀏覽器原生的捲動。這裡只做四件事：圓點、上一張／下一張、看到的卡片動一次、沒有人動手時自己一張一張往下播 */
Solunar.add(() => {
  const el = document.querySelector('.highlights'), row = el?.querySelector('.hl-row'); if (!row) return;
  const cards = [...row.children], dots = el.querySelector('.hl-dots'), [prev, next] = el.querySelectorAll('.hl-ctl button'), full = cards.map(() => false); let a = 0, b = 0;
  const paint = () => { dots.style.setProperty('--hl-a', a); dots.style.setProperty('--hl-n', b - a + 1); prev.setAttribute('aria-disabled', a === 0); next.setAttribute('aria-disabled', b === cards.length - 1) };
  /* 整張都看得到的卡片算「現在這一張」。寬螢幕一次看得到好幾張，深色的膠囊就蓋住好幾個圓點 */
  const io = new IntersectionObserver(es => { es.forEach(e => full[cards.indexOf(e.target)] = e.intersectionRatio > .95); const i = full.indexOf(true); if (i < 0) return; a = i; b = full.lastIndexOf(true); paint() }, { root: row, threshold: [.94, .97, 1] });
  /* 卡片在畫面上露出一半，圖才動，而且只動一次 */
  const once = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('hl-on'); once.unobserve(e.target) } }), { threshold: .5 });
  cards.forEach(c => { io.observe(c); once.observe(c) });
  let mine = 0; const go = i => { mine = performance.now() + 900; const c = cards[Solunar.clamp(i, 0, cards.length - 1)]; row.scrollTo({ left: c.offsetLeft - cards[0].offsetLeft, behavior: Solunar.still.matches ? 'auto' : 'smooth' }) };
  const auto = Solunar.reel(row, el.querySelector('.hl-ctl'), 5.5, { name: '播放重點', tick: k => dots.style.setProperty('--hl-p', k.toFixed(3)), next() { if (b >= cards.length - 1) return false; go(a + 1) }, again: () => go(0) });
  prev.addEventListener('click', () => { auto.stop(); if (a > 0) go(a - 1) }); next.addEventListener('click', () => { auto.stop(); if (b < cards.length - 1) go(a + 1) }); paint();
  /* 手指、滾輪、鍵盤一動這一排，就停下來讓人自己看；只是往下滑經過的不算 */
  let hand = false; row.addEventListener('pointerdown', () => hand = true); row.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) auto.stop() }, { passive: true }); row.addEventListener('scroll', () => { if (hand && performance.now() > mine) auto.stop() }, { passive: true }); row.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) auto.stop() });
});
/* 星空：站在山脊上，看 5 等以內的 1,627 顆真實星星。捲動就是時間：恆星時、緯度、鏡頭朝哪裡、曝光多久，全部由進度 p 算出來。
   天上的方向先寫成（東, 北, 上），再轉成鏡頭的（右, 上, 前）。投影用球極投影，中心永遠放在正前方的地平線上：
   天上的圓，畫出來還是圓；地平線永遠是一條水平的直線。所以走到哪個緯度，地面都不動，動的只有天空。
   面向北方時右邊是東，星星逆時針轉；面向南方時右邊是西，星星由左往右走。 */
Solunar.add(() => {
  const el = document.querySelector('.sky'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { cos, sin, hypot, sqrt, abs, min, max, atan2, tan, PI } = Math, rad = PI / 180, $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const LAT = 25.04, gap = (a, b) => mod(a - b + 180, 360) - 180;                    /* 臺北的緯度；兩個角度差幾度，−180–180 */

  /* ---------- 時間 ---------- */
  /* 臺北的地方恆星時（度），和 skyAt 同一條式子。J 從 2000 年 1 月 1 日世界時 12 時起算，臺灣的晚上 8 點剛好是整數 */
  const lst = J => 280.4606 + 360.9856474 * J + 121.56, TODAY = Math.floor((Date.now() + 288e5) / 864e5) - 10957, NIGHT = mod(lst(TODAY), 360);
  /* 晚上 9 點看到這片星空的是幾月：同一時刻的恆星時每天多 0.98565°，反過來就能從星空推出日期（9862 是 2027 年 1 月 1 日） */
  const month = th => new Date(Date.UTC(2027, 0, 1) + mod(th - lst(9862 + 1 / 24), 360) / .98564736 * 864e5).getUTCMonth() + 1;
  /* 四季的代表星座，1、4、7、10 月的 20 日晚上 9 點在正南方附近。n 是 Solunar.lines() 裡的編號，at 是那一刻的恆星時 */
  const FIG = [[1, [97, 98, 99, 100]], [4, [76, 77]], [7, [122, 123]], [10, [102, 103]]].map(([m, n]) => ({ run: n.map(i => Solunar.lines()[i]), at: mod(lst((Date.UTC(2026, m - 1, 20, 13) - Date.UTC(2000, 0, 1, 12)) / 864e5), 360) }));
  /* 一年從哪裡開始：從今晚的星空往回找，最近的「某個星座到正南方之前 45°」。從那裡轉滿一圈，四個星座都會完整走過，再多轉 MORE（不到 90°）就是今晚 */
  const [MORE, FIRST] = FIG.map((f, i) => [mod(NIGHT - f.at + 45, 360), i]).sort((a, b) => a[0] - b[0])[0], EVE = FIG[FIRST].at - 45; FIG.forEach(f => f.on = mod(f.at - EVE, 360));

  /* 單調三次內插：平滑，又不會衝過頭 */
  const curve = (...k) => {
    const X = k.map(v => v[0]), Y = k.map(v => v[1]), h = X.slice(1).map((v, i) => v - X[i]), d = h.map((w, i) => (Y[i + 1] - Y[i]) / w), m = [0, ...d.slice(1).map((b, i) => d[i] * b <= 0 ? 0 : 2 * d[i] * b / (d[i] + b)), 0];
    return x => { x = clamp(x, X[0], X[X.length - 1]); let i = 0; while (i < h.length - 1 && x > X[i + 1]) i++; const t = (x - X[i]) / h[i]; return Y[i] * (1 + 2 * t) * (1 - t) ** 2 + Y[i + 1] * t * t * (3 - 2 * t) + h[i] * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)) };
  };
  /* 天空一共轉了幾度。開場固定用恆星時 19 時：北斗七星在左邊，仙后座和銀河在右邊升起。曝光 3 小時轉 45°，換緯度、轉身的時候再轉 REST 度，接上那一年的起點；
     那一年經過四個星座時各停一下（14 日到 27 日），中間很快帶過，最後停在今晚 */
  const DAWN = 285, REST = (d => d < 60 ? d + 360 : d)(mod(EVE - DAWN - 45, 360)), START = EVE - 45 - REST, NEW = 45 + REST;
  const spin = curve([.115, 0], [.255, 45], [.285, 45 + REST * .04], [.52, 45 + REST * .5], [.68, NEW], ...FIG.map((f, i) => FIG[(FIRST + i) % 4].on).flatMap((g, i) => [[.716 + i * .04, NEW + g - 6], [.740 + i * .04, NEW + g + 7]]), [.93, NEW + 360 + MORE]);
  const wander = curve([.29, LAT], [.375, 90], [.405, 90], [.462, 0], [.485, 0], [.522, LAT]);

  /* 今晚 8 點的日月。月亮在天上又很亮的時候，銀河會被月光蓋過去 */
  const tonight = skyAt(TODAY), GLARE = tonight.moon.alt > 0 ? .8 * (1 - cos(tonight.e * rad)) / 2 : 0;

  /* ---------- 進度 p 時的一切 ---------- */
  function state(p) {
    const h = spin(p), turned = min(45, h), s = { p, turned, th: START + h - 11 * (1 - ramp(p, 0, .115)), len: turned * (1 - ramp(p, .665, .70)), lat: wander(p), az: 180 * ramp(p, .54, .638), k: G.k(p), hy: G.y(p) }, off = FIG.map(f => h - NEW - f.on);      /* off：離那個星座的 20 日還差幾度，1 天是 1° */
    s.k *= off.reduce((k, d, i) => k + (G.zoom[i] - 1) * (1 - ramp(abs(d), 16, 45)), 1);
    s.lit = off.map(d => ramp(d, -14, -8) * (1 - ramp(d, 7.2, 10.3)));      /* 只在那個月的 6 日到 30 日亮著，名字才會和月份對得上 */
    s.read = max(fade(p, .275, .30, .524, .54), fade(p, .685, .705, .885, .905)); s.milk = (1 - .8 * ramp(s.len, 2, 30)) * (1 - GLARE * ramp(p, .89, .94)); return s;
  }
  const fade = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d));
  const point = (H, dec, lat) => { const a = cos(lat * rad), b = sin(lat * rad), d = sin(dec * rad), e = cos(dec * rad), c = e * cos(H * rad); return [-e * sin(H * rad), a * d - b * c, b * d + a * c] };      /* 時角、赤緯 →（東, 北, 上） */
  function lens(s) {
    const a = cos(s.az * rad), b = sin(s.az * rad), on = v => { const z = v[0] * b + v[1] * a, q = 2 * s.k / max(1 + z, .02); return [G.cx + (v[0] * a - v[1] * b) * q, s.hy - v[2] * q, z] };
    return { on, star: (ra, dec) => on(point(s.th - ra, dec, s.lat)), pole: (H, r) => on(point(H, 90 - r, s.lat)) };
  }

  /* ---------- WebGL ---------- */
  const LIB = `precision highp float;
uniform vec2 R,C,A,P;uniform float K,D;
/* R 畫布大小；C 投影中心；A、P 鏡頭方位與緯度的（cos, sin）；K 投影平面上 1 個單位是幾個像素；D 一個 CSS 像素是幾個像素 */
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
  /* 大數字後面調暗，字才乾淨。M 是數字的範圍，m 是多明顯 */
  const VEIL = `uniform vec4 M;uniform float m;float veil(vec2 p,float k){vec2 e=max(max(M.xy-p,p-M.zw),0.);return 1.-m*k*(1.-smoothstep(0.,64.*D,length(e)));}`;
  /* 星星和星跡共用的頂點程式。a：赤經、sinδ、cosδ、亮度；c：顏色和屬於哪個星座；b：沿著星跡的位置（1 是現在）、哪一側 */
  const STAR = LIB + VEIL + `
attribute vec4 a,c;attribute vec2 b;uniform float th,len;uniform vec4 F;varying vec4 q,w;varying vec2 z;
vec3 look(vec3 v){return vec3(v.x*A.x-v.y*A.y,v.z,v.x*A.y+v.y*A.x);}
vec3 sky(float h){float k=a.z*cos(h);return look(vec3(-a.z*sin(h),P.x*a.y-P.y*k,P.y*a.y+P.x*k));}
vec3 drift(float h){float s=a.z*sin(h);return look(vec3(-a.z*cos(h),P.y*s,-P.x*s));}      /* sky(h) 對 h 的微分：星星往哪裡走 */
vec2 film(vec3 v){return C+K*2.*v.xy/max(1.+v.z,.02);}
float seen(vec3 v,vec2 p){return step(-.75,v.z)*(1.-exp(-max(v.y,0.)*14.))*veil(p,.9);}      /* 靠近地平線的星星比較暗；背後的不畫 */
void show(vec2 p){gl_Position=vec4(p/R*2.-1.,0.,1.);}
`;
  const TRAIL = [STAR + `void main(){
  float h=th-a.x-len*(1.-b.x);vec3 v=sky(h),g=drift(h);vec2 t=g.xy*(1.+v.z)-v.xy*g.z;t/=max(length(t),1e-6);
  vec2 p=film(v);float r=D*mix(.45,1.35,pow(a.w,1.4)),o=(b.y*2.-1.)*(r+1.);
  q=vec4(c.rgb,mix(.24,.95,pow(a.w,.9))*pow(b.x,1.2)*seen(v,p));w=vec4(o,r,0.,0.);show(p+vec2(-t.y,t.x)*o*step(-.75,v.z));}`,
  `precision highp float;varying vec4 q,w;void main(){gl_FragColor=vec4(q.rgb*q.a*smoothstep(w.y+.7,w.y-.7,abs(w.x)),1.);}`];
  /* 一顆星：中間一個柔邊的亮點，最亮的十幾顆外面多一圈光暈 */
  const DOT = [STAR + `void main(){
  vec3 v=sky(th-a.x);vec2 p=film(v),o=b*2.-1.;float n=floor(c.a*255.+.5),f=n<.5?0.:n<1.5?F.x:n<2.5?F.y:n<3.5?F.z:F.w,t=min(1.,a.w+f*.12),s=seen(v,p),g=smoothstep(.55,1.,t);
  float r=D*(mix(.78,2.5,pow(t,1.7))+f*.3),e=max(r*2.6,D*g*30.);w=vec4(o*e,r,e);z=vec2(g*.34*s,mix(.42,1.,pow(t,.75))*s);q=vec4(c.rgb,t);show(p+o*e);}`,
  `precision highp float;varying vec4 q,w;varying vec2 z;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){float d=length(w.xy),k=exp(-d*d/(w.z*w.z)),e=max(0.,1.-d/w.w);
  gl_FragColor=vec4(mix(q.rgb,vec3(1.),k*q.a)*k*z.y+q.rgb*q.rgb*z.x*e*e*e/(1.+d*d/(w.z*w.z*3.))*1.6+(hash(gl_FragCoord.xy)-.5)/255.*step(.001,z.x*e),1.);}`];

  /* 天空：越靠近地平線越亮的大氣輝光，加上銀河。銀河先畫成一張銀經×銀緯的圖，每一格只要查一次 */
  const FULL = `attribute vec4 a;void main(){gl_Position=vec4(a.xy,0.,1.);}`;
  const SKY = [FULL, LIB + VEIL + `
uniform mat3 Q;uniform float milk;uniform sampler2D way;
void main(){
  vec2 p=(gl_FragCoord.xy-C)/K;float s=dot(p,p)*.25;vec3 v=vec3(p,1.-s)/(1.+s);float y=max(v.y,0.);
  vec3 c=vec3(.0003,.0005,.0013)+vec3(.0009,.0018,.0036)*exp(-y*3.)+vec3(.0082,.0136,.0168)*exp(-y*8.5)+vec3(.0300,.0270,.0215)*exp(-y*27.);
  vec3 g=Q*v;vec4 t=texture2D(way,vec2(atan(g.y,g.x)/6.2831853,g.z+.5));
  c+=mix(vec3(.80,.90,1.10),vec3(1.12,.92,.72),t.g)*t.r*t.r*.078*milk*(1.-exp(-y*6.));
  c=pow(1.-exp(-c*1.25*veil(gl_FragCoord.xy,.55)),vec3(.4545));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/150.,1.);}`];
  const WAY = [FULL, `precision highp float;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);return mix(mix(hash(vec2(a,i.y)),hash(vec2(b,i.y)),f.x),mix(hash(vec2(a,i.y+1.)),hash(vec2(b,i.y+1.)),f.x),f.y);}
float fbm(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*noise(p,n);p=p*2.+vec2(0.,17.3);n*=2.;a*=.5;}return s;}
float hump(float x,float c,float w){x=mod(x-c+180.,360.)-180.;return exp(-x*x/(w*w));}
void main(){
  vec2 u=gl_FragCoord.xy/vec2(1024.,256.);float l=u.x*360.,b=asin(clamp(u.y-.5,-.5,.5))*57.29578;      /* 銀經從 0 起算，銀緯 ±30°。盤面朝銀河中心（0°）最亮最寬，天鵝、船底、盾牌方向各有一團亮雲 */
  vec2 z=vec2(l/360.*48.,b*.16);vec2 k=vec2(fbm(z+3.,48.),fbm(z+vec2(0.,40.),48.))-.5;float B=b+k.x*7.;
  float core=hump(l,0.,26.),disc=.34+.52*hump(l,0.,72.)+.20*hump(l,76.,16.)+.24*hump(l,287.,20.)+.18*hump(l,28.,9.),wide=mix(5.2,9.5,core);
  float glow=disc*exp(-B*B/(wide*wide))+core*.42*exp(-(b+2.)*(b+2.)/60.);
  float cloud=.45+1.05*fbm(vec2(l/360.*96.,b*.33)+k*2.2,96.);
  float rift=smoothstep(.42,.66,fbm(vec2(l/360.*64.,b*.26+9.)+k*2.6,64.)+.20*exp(-pow((b-1.6-k.y*5.)/2.6,2.))*(hump(l,20.,58.)+.35)-.021*abs(b));      /* 盤面上的塵埃帶 */
  float m=glow*cloud*(1.-.86*rift*exp(-B*B/90.))*smoothstep(.5,.34,abs(u.y-.5));
  gl_FragColor=vec4(sqrt(clamp(m,0.,1.)),clamp(core*1.1+.25*hump(l,20.,50.),0.,1.),0.,1.);}`];
  /* 遠山：起伏用週期剛好一圈的雜訊，鏡頭轉過去才接得起來。正北、正南低，才看得到貼著地平線的星星；東邊、西邊高 */
  const HILL = [FULL, LIB + `
float n1(float x,float n){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(hash(vec2(mod(i,n),n)),hash(vec2(mod(i+1.,n),n)),f);}
float peaks(float a,float n){float s=0.,k=.5;for(int i=0;i<6;i++){s+=k*(1.-abs(2.*n1(a*n,n)-1.));n*=2.;k*=.46;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-C)/K;float s=dot(p,p)*.25;vec3 v=vec3(p,1.-s)/(1.+s);float a=fract((atan(v.x,v.z)+atan(A.y,A.x))/6.2831853+1.),w=1./(K*(1.+s)),e=smoothstep(.10,.92,abs(sin(a*6.2831853))),y=v.y;
  float h1=.004+(.012+.100*e)*pow(peaks(a,13.),1.6),h2=.001+(.012+.058*e)*pow(peaks(a+.37,19.),1.5),h3=(.006+.030*e)*pow(peaks(a+.71,31.),1.3),f=smoothstep(-w,w,h1-y);
  vec3 c=mix(vec3(.135,.148,.152),vec3(.062,.076,.088),clamp(y/.06,0.,1.));
  c=mix(c,mix(vec3(.080,.088,.092),vec3(.034,.042,.050),clamp(y/.035,0.,1.)),smoothstep(-w,w,h2-y));c=mix(c,vec3(.018,.022,.026),smoothstep(-w,w,h3-y));
  gl_FragColor=vec4(c*smoothstep(-.035,.0,y)*f,f);}`];

  function engine(canvas) {
    const g = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!g) return null;
    const stars = Solunar.stars(), N = stars.length, SEG = 28, NV = 2 * SEG + 4, ND = 6; let on, data, dead = false, scale = 1, slow = 0, seen = 0;
    const prog = ([vs, fs]) => {
      const p = g.createProgram(), u = {}; [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(x)); g.attachShader(p, x) });
      ['a', 'c', 'b'].forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--;) { const k = g.getActiveUniform(p, i).name; u[k] = g.getUniformLocation(p, k) } return { p, u };
    };
    /* 每顆星：一條星跡（頭尾各重複一點，才能全部接成一長條），和一個小方塊。內容固定，每一格只換幾個數字 */
    function build() {
      const f = new Float32Array(N * (NV + ND) * 6), u = new Uint8Array(f.buffer); let n = 0;
      const put = (s, x, y) => { f.set(s.a, n * 6); u.set(s.c, n * 24 + 16); u[n * 24 + 20] = x; u[n * 24 + 21] = y; n++ }, near = (s, f) => f.run.some(r => r.some(([a, d]) => abs(d - s.dec) < .12 && abs(gap(a, s.ra)) < .16));
      const all = stars.map(s => ({ a: [s.ra * rad, sin(s.dec * rad), cos(s.dec * rad), clamp((5 - s.mag) / 6.5)], c: [...Solunar.tint(s.bv).map(v => Math.round(255 * v ** 1.5)), FIG.findIndex(f => near(s, f)) + 1] }));
      all.forEach(s => { put(s, 0, 0); for (let i = 0; i <= SEG; i++) { put(s, i * 255 / SEG, 0); put(s, i * 255 / SEG, 255) } put(s, 255, 255) });
      all.forEach(s => [[0, 0], [0, 0], [255, 0], [0, 255], [255, 255], [255, 255]].forEach(([x, y]) => put(s, x, y))); return f;
    }
    function boot() {
      on = { trail: prog(TRAIL), dot: prog(DOT), sky: prog(SKY), hill: prog(HILL), quad: g.createBuffer(), list: g.createBuffer() };
      g.bindBuffer(g.ARRAY_BUFFER, on.quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, 3, -1, 0, 1, -1, 3, 0, 1]), g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, on.list); g.bufferData(g.ARRAY_BUFFER, data ??= build(), g.STATIC_DRAW); g.enableVertexAttribArray(0);
      const way = prog(WAY), t = g.createTexture(), fb = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1024, 256, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v));
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(0, 0, 1024, 256); g.useProgram(way.p); full(); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(fb);
    }
    function full() { g.disableVertexAttribArray(1); g.disableVertexAttribArray(2); g.bindBuffer(g.ARRAY_BUFFER, on.quad); g.vertexAttribPointer(0, 4, g.FLOAT, false, 16, 0); g.drawArrays(g.TRIANGLES, 0, 3) }
    const use = (o, v) => { g.useProgram(o.p); for (const k in o.u) { const x = v[k]; if (x === undefined) continue; if (!x.length) g.uniform1f(o.u[k], x); else if (x.length === 9) g.uniformMatrix3fv(o.u[k], false, x); else g[`uniform${x.length}fv`](o.u[k], x) } };
    function draw(s, dt) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (dead || !w || !h) return;
      if (dt && dt < .05) { slow = slow * .95 + dt * .05; if (++seen > 45 && slow > .026 && scale > .5) { scale *= .82; seen = 0; slow = .016 } }      /* 慢的裝置自動降低解析度 */
      const cap = (w < 700 ? 1.4e6 : 2.6e6) * scale, d = min(devicePixelRatio || 1, 2, sqrt(cap / (w * h))), W = Math.round(w * d), H = Math.round(h * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
      const a = s.az * rad, b = s.lat * rad, r = G.read[s.p < .6 ? 0 : 1], v = { R: [W, H], C: [G.cx * d, H - s.hy * d], A: [cos(a), sin(a)], P: [cos(b), sin(b)], K: s.k * d, D: d * G.big, th: s.th % 360 * rad, len: s.len * rad, F: s.lit, M: [r[0] * d, H - r[3] * d, r[2] * d, H - r[1] * d], m: s.read, Q: galaxy(s), milk: s.milk };
      g.viewport(0, 0, W, H); g.disable(g.BLEND); use(on.sky, v); full();
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.bindBuffer(g.ARRAY_BUFFER, on.list); g.enableVertexAttribArray(1); g.enableVertexAttribArray(2); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.vertexAttribPointer(1, 4, g.UNSIGNED_BYTE, true, 24, 16); g.vertexAttribPointer(2, 2, g.UNSIGNED_BYTE, true, 24, 20);
      if (s.len > .05) { use(on.trail, v); g.drawArrays(g.TRIANGLE_STRIP, 0, N * NV) }
      use(on.dot, v); g.drawArrays(g.TRIANGLE_STRIP, N * NV, N * ND);
      g.enable(g.SCISSOR_TEST); g.scissor(0, 0, W, Math.ceil(v.C[1] + v.K * .3)); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); use(on.hill, v); full(); g.disable(g.SCISSOR_TEST);      /* 遠山只佔地平線附近窄窄一條 */
    }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true }); canvas.addEventListener('webglcontextrestored', () => { dead = false; boot(); me.redraw() });
    try { boot() } catch (e) { console.warn(e); return null }
    return { draw };
  }
  /* 鏡頭的（右, 上, 前）→ 銀河座標的旋轉矩陣，一欄一欄排。中間先轉成赤道座標：赤經＝恆星時−時角 */
  const GAL = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.44482963, .7469822445], [-.867666149, -.1980763734, .4559837762]];
  const galaxy = s => { const a = s.az * rad, b = s.lat * rad, t = s.th * rad; return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(([x, y, z]) => { const E = x * cos(a) + z * sin(a), N = z * cos(a) - x * sin(a), c = cos(b) * y - sin(b) * N, q = [c * cos(t) - E * sin(t), c * sin(t) + E * cos(t), sin(b) * y + cos(b) * N]; return GAL.map(r => r[0] * q[0] + r[1] * q[1] + r[2] * q[2]) }) };

  /* ---------- 版面。字幕全部排在山脊底下的黑色裡，所以先量字幕多高，再決定地平線放哪裡 ---------- */
  const pin = $('.pin'), safe = $('.safe'), land = $('.sky-land'), flat = $('.sky-still'), beats = $$('.beat'), read = $('.sky-read'), T = {}, L = {}; $$('[data-t]').forEach(e => T[e.dataset.t] = e); $$('[data-l]').forEach(e => L[e.dataset.l] = e);
  let G, gl, W, H;
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; const bar = document.querySelector('.bar')?.offsetHeight || 48, wide = W >= 700, flatly = H < 480, tops = beats.map(b => b.offsetTop), end = tops.pop(), room = flatly ? 42 : wide ? 76 : 60, hy = Math.round(min(...tops) - room), low = min(hy, Math.round(end - room)), sky = hy - bar;
    /* 一個單位多大：前兩幕天北極放在中間偏下；換緯度時，天頂要留在畫面裡；看四季時，頭頂的獅子座和飛馬座也要看得到 */
    const near = min(sky * .95, max(sky * .62, W * .95)), dome = f => (hy - bar - sky * f) / 2, a = dome(.15), b = dome(.20), c = min(b, (low - bar) * .42);
    const box = (t, x, y) => { const [n, i] = read.children; say(n, t); say(i.children[0], x); say(i.children[1], y); const l = read.offsetLeft, u = read.offsetTop; return [l, u + 10, l + read.offsetWidth, u + read.offsetHeight - 10] };
    G = { cx: W / 2, hy, bar, wide, big: W >= 960 ? 1.25 : 1, foot: flatly ? 21 : wide ? 36 : 26, y: curve([.858, hy], [.90, low]), k: curve([0, dome(.06)], [.06, dome(.04)], [.24, near], [.28, near], [.36, a], [.49, a], [.55, b], [.89, b], [.95, c], [1, c]), read: [box('25°', '緯度', '臺北'), box('10\u00a0月', '每晚 9 點', '面向南方')] };
    /* 四個星座各要推多近：高度約是天空的三分之一，左右不出界，頂端不碰到大數字（寬螢幕的數字在旁邊，就只要讓開導覽列）。天蠍座很低，可以推得最近；獅子座和飛馬座幾乎在頭頂，要拉遠一點 */
    G.zoom = FIG.map(f => {
      const q = [-6, 0, 7].flatMap(d => { const v = lens({ th: f.at + d, lat: LAT, az: 180, k: 1, hy: 0 }); return f.run.flat().map(([r, d]) => v.star(r, d)) }), x = max(...q.map(v => abs(v[0] - G.cx))), up = q.map(v => -v[1]), t = max(...up), m = G.read[1], k = min(sky * .34 / (t - min(...up)), (W / 2 - 16) / x);
      return clamp(min(k, (hy - (G.cx - x * k > m[2] + 24 ? bar + 20 : m[3] + 26)) / t) / b, .5, 1.8);
    });
    el.style.setProperty('--sky-hy', hy + 'px');
  }

  /* ---------- 疊在畫面上的字和細線 ---------- */
  const n1 = x => x.toFixed(1), line = pts => 'M' + pts.map(q => n1(q[0]) + ' ' + n1(q[1])).join('L'), say = (e, t) => { if (e.textContent !== t) e.textContent = t };
  const put = (e, x, y, o) => { o = +o.toFixed(3); if (e._o !== o) { e._o = o; e.style.opacity = o; e.style.visibility = o ? 'visible' : 'hidden' } if (o) e.style.transform = `translate3d(${n1(x)}px,${n1(y)}px,0)` };
  const show = (e, o) => { o = +o.toFixed(3); if (e._o !== o) { e._o = o; e.style.opacity = o; e.style.display = o ? 'inline' : 'none' } return o > 0 };
  /* 今晚 8 點的亮星名牌和月亮。月亮在地平線上、又在畫面裡才畫 */
  const NAMES = Solunar.stars().filter(s => s.name), tags = $('.sky-tags'), moon = $('.sky-moon');
  function names(s, v, o) {
    if (!names.e) names.e = NAMES.map(n => { const b = document.createElement('b'); b.textContent = n.name; b.className = 'sky-star'; tags.append(b); return b });
    const taken = [[G.cx, s.hy - 20, 22]];
    NAMES.forEach((n, i) => {
      const e = names.e[i]; if (!o) return put(e, 0, 0, 0); const [x, y, z] = v.star(n.ra, n.dec), w = e.offsetWidth || 60, right = x + 12 + w < W - 8, ok = z > -.2 && x > 10 && x < W - 10 && y > G.bar + 18 && y < s.hy - 14 && !taken.some(t => abs(t[0] - x) < t[2] + w && abs(t[1] - y) < 24);
      if (ok) taken.push([x, y, w * .6]); put(e, right ? x + 11 : x - 11 - w, y - 10, ok ? o : 0);
    });
  }

  function paint(s, v) {
    const p = s.p, P = v.star(37.95, 89.264);
    /* 北極星 */
    put(T.pole, P[0] + 11, P[1] + mix(3, -9, ramp(p, .26, .29)), fade(p, .10, .135, .524, .54));
    /* 轉了幾度：以天北極為圓心，從東邊往上、逆時針畫 */
    const turn = fade(p, .125, .15, .27, .29);
    if (show(L.arc, turn)) {
      const r = 17, H0 = -78, H1 = H0 + s.turned, c = v.pole(0, 0), arc = Array.from({ length: 25 }, (_, i) => v.pole(mix(H0, H1, i / 24), r)), e = arc[24], d = arc[23], a = atan2(e[1] - d[1], e[0] - d[0]), [edge, bow, tip] = L.arc.children;
      edge.setAttribute('d', line([arc[0], c, e])); bow.setAttribute('d', line(arc)); tip.setAttribute('d', s.turned > 3 ? line([[e[0] - 8 * cos(a - .5), e[1] - 8 * sin(a - .5)], e, [e[0] - 8 * cos(a + .5), e[1] - 8 * sin(a + .5)]]) : '');
      say(T.turn.firstElementChild, (s.turned / 15).toFixed(1).replace('.0', '') + '\u00a0小時'); say(T.turn.lastElementChild, Math.round(s.turned) + '°');
    }
    const m = v.pole(-48, 22); put(T.turn, m[0], m[1] - 20, turn);
    /* 仰角：從正北方的地平線往上量到北極星，每 10° 一格 */
    const up = fade(p, .275, .30, .524, .54);
    if (show(L.alt, up)) {
      let d = `M${n1(G.cx)} ${s.hy}V${n1(P[1] + 8)}`; for (let i = 10; i < s.lat - 1; i += 10) d += `M${n1(G.cx)} ${n1(v.on([0, cos(i * rad), sin(i * rad)])[1])}h${i % 30 ? 5 : 10}`;
      L.alt.firstElementChild.setAttribute('d', d);
    }
    put(T.alt, G.cx - 13, (P[1] + s.hy) / 2 - 12, up * clamp((s.hy - P[1] - 80) / 30)); if (up) say(T.alt, '仰角 ' + Math.round(s.lat) + '°');
    /* 大數字：緯度，後來是月份 */
    put(read, 0, 0, s.read);
    if (s.read) { const [b, i] = read.children, [x, y] = i.children; if (p < .6) { say(b, Math.round(s.lat) + '°'); say(x, '緯度'); say(y, s.lat > 87 ? '北極' : s.lat < 3 ? '赤道' : abs(s.lat - LAT) < 2 ? '臺北' : '\u00a0') } else { say(b, month(s.th) + '\u00a0月'); say(x, '每晚 9 點'); say(y, '面向南方') } }
    /* 方位：站在地平線上，離開畫面的就停在邊上 */
    const way = ramp(p, 0, .02), edge = G.wide ? 40 : 26; [0, 90, 180, 270].forEach((a, i) => { const d = gap(a, s.az), x = G.cx + 2 * s.k * tan(clamp(d, -170, 170) * rad / 2); put(T['nesw'[i]], clamp(x, edge, W - edge), s.hy + G.foot, way * (1 - ramp(abs(d), 110, 150))) });
    /* 四季的星座 */
    FIG.forEach((f, i) => {
      const o = s.lit[i], e = L['f' + i]; if (!show(e, o)) return put(T['f' + i], 0, 0, 0);
      let d = '', y = -1e9, x0 = 1e9, x1 = -1e9; f.run.forEach(r => { let a; r.forEach(q => { const b = v.star(q[0], q[1]); x0 = min(x0, b[0]); x1 = max(x1, b[0]); y = max(y, b[1]); if (a) { const t = min(.4, 5 / hypot(b[0] - a[0], b[1] - a[1])); d += line([[mix(a[0], b[0], t), mix(a[1], b[1], t)], [mix(b[0], a[0], t), mix(b[1], a[1], t)]]) } a = b }) });
      e.setAttribute('d', d); if (i === 2) { const [x, y] = v.star(236, -36); put(T.f2, x, y, o) } else put(T['f' + i], (x0 + x1) / 2, y + 14, o);      /* 天蠍座很低，名字寫在右邊，才不會壓到人 */
    });
    /* 今晚的亮星和月亮 */
    const o = ramp(p, .925, .955); names(s, v, o);
    const q = tonight.moon.v, [x, y, z] = v.on(q), seen = o && z > -.3 && tonight.moon.alt > 3 && x > -10 && x < W + 10 && y > G.bar ? o : 0; put(moon, x, y, seen);
    if (seen) {
      /* 亮面朝哪裡：在月亮上往太陽的方向走一小步，看畫面上往哪裡移。滿月前後分不出來，改用天北極當上方 */
      const full = abs(gap(tonight.e, 180)) < 25, t = full ? [0, cos(LAT * rad), sin(LAT * rad)] : tonight.sun.v, d = q[0] * t[0] + q[1] * t[1] + q[2] * t[2], n = v.on(q.map((a, i) => a + .02 * (t[i] - d * a))), a = atan2(y - n[1], n[0] - x) / rad;
      moon.firstElementChild.style.cssText = `--k:${Math.round(tonight.e / 12) % 30};rotate:${n1(full ? 90 - a : tonight.e < 180 ? -a : 180 - a)}deg`;
    }
  }

  let was; const me = Solunar.scene(el, {
    start() { measure(); gl = engine($('canvas')); el.classList.toggle('no-gl', !gl);
      /* 靜態的畫面是北方，最後一句就說北極星；畫得出今晚的星空，才換成今晚 */
      if (gl) { const [h, t] = $('.sky-end').children; h.innerHTML = '今晚 8\u00a0點，<wbr>就是這片星空。'; t.textContent = '站在臺北，面向南方。'; measure() }
      addEventListener('resize', measure); document.fonts?.ready.then(() => { measure(); me.redraw() }); return !!gl },
    frame(p, t, dt) {
      const s = state(p), move = s.hy === G.hy ? '' : `translate3d(0,${n1(s.hy - G.hy)}px,0)`; land.style.transform = move;      /* 最後一段字比較多，鏡頭往下低一點，地平線往上讓 */
      if (!gl) { flat.style.transform = move; return }
      /* 一年轉得快，星星拖出一點尾巴；手指一停就收回成點 */
      const d = p > .69 && p < .93 && !Solunar.still.matches && was !== undefined ? min(12, max(0, abs(s.th - was) * 2.5 - .6)) : 0; was = s.th; if (d) { s.len = max(s.len, d); me.redraw() }
      gl.draw(s, dt); paint(s, lens(s));
    }
  });
});
/* 太陽：一座不存在的儀器。圓盤是地平面，玻璃罩是天空，正中央立一根竿子。捲動就是時間：太陽在哪裡、影子多長，全部由進度 p 算出來。
   座標：x 向東、y 向北、z 向上，玻璃罩的半徑是 1。鏡頭在東邊略偏北的地方往西看，所以南在左、北在右、東在前、西在後，
   和課本、模擬器的天球圖一樣；偏北 20 度，三條路才會張開成三道拱，不會疊成一條線。
   φ 是緯度，δ 是太陽赤緯，H 是時角（正午 0°，往西為正），角度都用度。 */
Solunar.add(() => {
  const el = document.querySelector('.sun'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { sin, cos, tan, acos, atan2, hypot, sqrt, abs, min, max, sign, pow, PI } = Math, rad = PI / 180;
  const RP = 1.1, TH = .055, RS = .945, HP = .42, RR = .021, SR = .052, EPS = 23.5, D = 6;       /* 圓盤的半徑與厚度、太陽走的半徑、竿子的高與半徑、太陽的半徑、黃赤交角、鏡頭距離 */

  const FRAG = `
uniform vec4 V,W[3];uniform vec3 C,X,Y,Z,S,A,Q,K,B,len,at,mark;uniform float night,css,day,tau;
const float RP=${RP.toFixed(4)},TH=${TH.toFixed(4)},RS=${RS.toFixed(4)},HP=${HP.toFixed(4)},RR=${RR.toFixed(4)},SR=${SR.toFixed(4)},PI=3.14159265;
vec3 d;float t0,px;
float sat(float x){return clamp(x,0.,1.);}
/* 盤面上，往 a 方向走一個像素是多長。有了它，細線在任何角度都能剛好反鋸齒 */
float fp(vec3 a){return t0*px*length(a-vec3(0.,0.,1.)*dot(a,d)/d.z);}
float strip(float x,float hw,float f){return sat((hw-x)/f+.5)-sat((-hw-x)/f+.5);}
/* 車出來的同心圓細紋把光往徑向攤開，所以金屬上亮的地方是一把穿過圓心的扇子。l 是光的方向，t 是細紋的方向 */
float fan(vec3 l,vec3 v,vec3 t,float s){float h=dot(l+v,t)/s;return exp(-h*h);}
/* 盤面上的 P 看得到多少太陽：往太陽看過去，視線離竿子多近；離竿子越遠，半影越寬 */
float shade(vec3 P,vec3 l){
  vec2 a=l.xy;float m=dot(a,a),t=m>1e-6?clamp(-dot(P.xy,a)/m,0.,HP/max(l.z,1e-4)):0.;
  return smoothstep(-1.,1.,(length(P.xy+a*t)-RR+.001)/(.004+t*.015));}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;px=1./(V.z*R.y);d=normalize(Z+X*p.x+Y*p.y);
  vec3 v=-d,bg=pow(B,vec3(2.2)),c=bg,gold=mix(vec3(.76,.35,.0),vec3(1.,.60,.15),night),sp=S*RS;float lw=R.y/css;
  vec3 sun=mix(mix(vec3(1.,.84,.62),vec3(1.,.97,.90),smoothstep(.03,.6,S.z)),mix(vec3(1.,.50,.17),vec3(1.,.82,.54),smoothstep(.03,.6,S.z)),night);       /* 太陽低的時候光偏金 */
  float b=dot(C,d),k=dot(C,C),m=sqrt(max(0.,k-b*b));                              /* m：視線離球心多近，1 就是玻璃罩的輪廓 */
  t0=d.z<0.?-C.z/d.z:1e4;bool down=t0<12.;      /* 圓盤和它的影子都在 12 以內；再遠就接近水平線，算出來的像素大小沒有意義 */

  if(down){
    vec3 G=C+d*t0;vec2 G1=(C+d*(t0-TH/d.z)).xy;float r=length(G.xy);vec3 n=vec3(G.xy/max(r,1e-4),0.),tg=vec3(-n.y,n.x,0.);float w=fp(n),wt=fp(tg);
    /* 圓盤落在桌面上的影子 */
    float o=max(0.,length((C+d*(t0-(TH+.03)/d.z)).xy)-RP);c*=1.-(1.-night)*(.40*exp(-o*26.)+.15*exp(-o*5.5))*smoothstep(1.,.1,o);
    /* 圓盤的範圍是上下兩個圓掃過的區域，包含側面 */
    vec2 e=G1-G.xy;float rm=length(G.xy+e*sat(-dot(G.xy,e)/max(dot(e,e),1e-8))),all=sat(.5+(RP-rm)/w),top=sat(.5+(RP-r)/w);
    if(all>0.){
      float g1=fan(K,v,tg,.42),g2=fan(vec3(-K.y,K.x,K.z),v,tg,.17),grain=noise(vec2(r*240.,atan(n.y,n.x)*2.))-.5,vis=mix(1.,shade(G,S),day);
      vec3 to=sp-G,hh=normalize(normalize(to)+v);float a1=dot(hh,tg)/.09,a2=dot(hh,n)/.42,ward=exp(-(a1*a1+a2*a2)/max(.05,hh.z*hh.z)),q2=dot(to,to),E=(RS*RS*RS+.05)/(q2*sqrt(q2)+.05);E=(.5+.5*S.z)*E/(1.+E*.3)*1.3;       /* E：小小的太陽離盤面很近，照度隨距離變暗，腳下最亮。以竿子腳下為準，影子才會一直看得清楚 */
      vec3 col;
      if(night<.5){
        col=vec3(.86,.87,.89)*(.70+.20*g1+.10*g2)*(1.+grain*.05);
        /* 陽光是暖的、影子是冷的，明暗才分得開 */
        col*=mix(vec3(.96,.98,1.),mix(vec3(.29,.34,.43),sun*(.80+.36*E),vis),day);
        col+=vis*day*ward*vec3(.40,.27,.08);
      }else{
        col=vec3(.90,.95,1.05)*(.010+.030*g1+.020*g2)*(1.+grain*.10);
        col+=vis*day*sun*(E*(.030+.045*E)+.150*E*E*fan(normalize(to),v,tg,.55)+.36*ward*(.4+E));
      }
      /* 刻度、十字線，和立玻璃罩的溝 */
      vec3 ink=mix(col*.22,col*2.1+.014,night);float an=atan(n.y,n.x),u5=PI/36.,near=abs(mod(an+u5*.5,u5)-u5*.5)*r,quad=min(abs(G.x),abs(G.y));
      float fine=strip(near,.0022,wt)*sat((r-1.036)/w+.5)*sat((1.060-r)/w+.5)*.55,main=strip(quad,.0045,wt)*sat((r-1.030)/w+.5)*sat((1.074-r)/w+.5),axis=strip(quad,.0016,wt)*step(r,.97)*.45;
      col=mix(col,ink,max(max(fine,main),axis));col=mix(col,col*.3,strip(abs(r-1.),.006,w)*.8);
      /* 正午的影子每次到哪裡，盤面上就留一道金色的記號 */
      float mk=0.;for(int i=0;i<3;i++)mk=max(mk,mark[i]*strip(abs(G.y-at[i]),.0042,fp(vec3(0.,1.,0.)))*sat((.034-abs(G.x))/fp(vec3(1.,0.,0.))+.5));
      col=mix(col,mix(vec3(.62,.27,.0),vec3(.95,.52,.12),night),mk);
      /* 倒角：一圈反光 */
      vec3 cr=reflect(d,normalize(n+vec3(0.,0.,.9)));float cl=.5+.5*dot(cr,normalize(vec3(K.xy*.6,1.))),glint=pow(max(0.,dot(cr,normalize(sp-G))),40.)*day;
      col=mix(col,mix(vec3(.62+.42*cl),vec3(.86,.93,1.)*(.05+.60*cl*cl),night)+glint*gold*mix(.5,1.6,night),sat((r-RP+.013)/w+.5)*.95);
      /* 側面 */
      float sl=dot(reflect(d,n).xy,normalize(K.xy)),g3=fan(K,v,tg,.24);vec3 side=mix(vec3(.93,.96,1.)*(.24+.44*smoothstep(-.7,.8,sl)+.30*g3),vec3(.85,.93,1.05)*(.006+.022*smoothstep(-.2,.9,sl)+.10*g3),night);
      c=mix(c,min(mix(side,col,top),mix(1.,4.,night)),all);
    }
  }

  /* 太陽走過的路，嵌在玻璃裡的細線。sb、sf 是後半圈與前半圈，rgb 是顏色、a 是濃度 */
  vec4 sb=vec4(0.),sf=vec4(0.);float hs=RS*RS-m*m;
  if(hs>0.)for(int j=0;j<2;j++){
    bool front=j==1;float t=-b+(front?-1.:1.)*sqrt(hs);vec3 y=(C+d*t)/RS;if(y.z<-.02)continue;
    float nd=dot(y,d),hx=atan(-y.x,dot(y,Q)),al=0.;nd=sign(nd)*max(abs(nd),.09);vec3 cl=vec3(0.),halo=vec3(0.);
    for(int i=0;i<3;i++){
      vec4 z=W[i];float u=abs(dot(y,A)-z.x)*RS/(t*px*length(A-y*dot(A,d)/nd))/lw,a=mod(z.z-hx,2.*PI),on=step(a,len[i])*exp(-a/tau)*z.w;       /* u：離這條路幾個像素；a：太陽多久以前經過這裡 */
      float old=(1.-smoothstep(.25,1.2,u))*z.y*(front?1.:.62),hot=(1.-smoothstep(.55,1.55,u))*on,x=max(old,hot);
      if(x>al){al=x;cl=mix(mix(vec3(.40,.30,.16),vec3(.50,.40,.26),night),gold*mix(1.,1.7,night),sat(hot/max(x,1e-3)));}
      halo+=night*gold*on*(.16*exp(-u*.55)+.03*exp(-u*.13));
    }
    float up=smoothstep(-.004,.004,y.z);vec4 o=vec4(cl*al+halo*(1.-al),al)*up;if(front)sf=o;else sb=o;
  }

  /* 玻璃罩：薄殼。越靠近輪廓，視線在玻璃裡走得越長（thick），所以邊緣有一圈細線，中間幾乎看不見 */
  float gb=0.,gf=0.;vec3 tint=vec3(1.),shine=vec3(0.),flare=vec3(0.);
  if(m<1.01){
    float h=sqrt(max(0.,1.-m*m)),ed=sat(.5+(1.-m)/(px*sqrt(k))),thick=(h-sqrt(max(0.,.9565-m*m))-.022)*5.3,rim=pow(1.-h,3.2),a=atan(p.y,p.x);
    gb=ed*smoothstep(-.004,.004,(C+d*(-b+h)).z);gf=ed*smoothstep(-.004,.004,(C+d*(-b-h)).z);
    float warm=day*exp(-length(C+d*(-b)-sp)*3.2);
    tint=mix(exp(-vec3(1.05,.80,.62)*(thick*.62+rim*.55)),vec3(1.),night);
    /* 柔光箱在玻璃上的倒影：右肩一道長的，左下一道短的 */
    float strip1=smoothstep(.795,.815,m)*smoothstep(.885,.868,m)*smoothstep(.20,.50,a)*smoothstep(1.18,.86,a),strip2=smoothstep(.905,.915,m)*smoothstep(.945,.935,m)*smoothstep(2.35,2.62,a)*smoothstep(3.1,2.86,a);
    flare=mix(vec3(.34),vec3(.80,.90,1.05)*.060,night)*(strip1+.7*strip2);
    shine=vec3(.80,.90,1.05)*night*(thick*(.08+.15*smoothstep(-.4,1.,sin(a+.5)))+rim*.030)+gold*warm*(thick*.5+rim*.12)*mix(.10,1.,night);
  }
  c=c*mix(vec3(1.),tint,gb)+shine*gb*.6;c=c*(1.-sb.a)+sb.rgb;

  /* 太陽和竿子，遠的先畫 */
  float ts=dot(sp-C,d),ds=length(C+d*ts-sp),lim=min(1.,ds/SR),mu=sqrt(1.-lim*lim);vec3 hit=C+d*(ts-SR*mu);
  float as=sat(.5+(SR-ds)/(ts*px))*smoothstep(-.003,.003,hit.z);
  vec3 ball=mix(mix(vec3(.90,.32,.0),vec3(1.,.56,.02),smoothstep(0.,.55,mu)),vec3(1.,.86,.36),smoothstep(.35,1.,mu));if(night>.5)ball=mix(vec3(1.5,.55,.06),vec3(3.6,2.6,1.05),smoothstep(.12,.95,mu));
  float e0=dot(d,C),dd=1.-d.z*d.z,tc=clamp((C.z-d.z*e0)/dd,0.,HP),tp=tc*d.z-e0;vec3 cp=C+d*tp-vec3(0.,0.,tc);float dp=length(cp),ap=sat(.5+(RR-dp)/(tp*px));       /* 視線到竿子最近的地方 */
  if(ap>0.){
    float s=dot(cp,X)/RR;vec3 pn=normalize(cp+v*sqrt(max(0.,RR*RR-dp*dp)));
    vec3 pole=mix(vec3(.90,.95,1.)*(.045+.40*smoothstep(-.95,-.45,s)*smoothstep(.05,-.35,s)+.12*smoothstep(.45,.85,s)),vec3(.88,.94,1.)*(.05+.62*smoothstep(-.95,-.45,s)*smoothstep(.05,-.35,s)+.20*smoothstep(.45,.85,s)),night);
    pole+=sun*day*(mix(.16,.42,night)*max(0.,dot(pn,S))+.6*pow(max(0.,dot(reflect(d,pn),S)),24.));
    c=mix(c,pole,ap);if(ts>tp)as*=1.-ap;
  }
  /* 前面的玻璃與前半圈的路。太陽自己會發光，不讓玻璃染色，所以最後才畫；在後半圈時才被前面的路蓋住 */
  c=c*mix(vec3(1.),tint,gf)+shine*gf+flare*gf;c=c*(1.-sf.a)+sf.rgb;c=mix(c,ball,ts<-b?as:as*(1.-sf.a));

  /* 光暈：白底上只減少藍和綠，才不會變灰；黑底上直接加光 */
  float s1=max(0.,ds-SR*.75),gl=day*smoothstep(1.,.1,ds);
  if(night<.5){float a=gl*(.95*exp(-s1*34.)+.34*exp(-s1*11.)+.07*exp(-s1*3.6))*(1.-as);c*=mix(vec3(1.),vec3(1.,.70,.16),min(1.,a));c=min(c,1.);}
  else{c+=gl*(vec3(1.,.55,.16)*(.85*exp(-s1*40.)+.17*exp(-s1*11.))+vec3(1.,.46,.10)*.030*exp(-s1*3.6));c=1.-exp(-c*1.3);}
  c=pow(max(c,0.),vec3(1./2.2));c+=(hash(gl_FragCoord.xy)-.5)/170.*sat(length(c-B)*60.);
  gl_FragColor=vec4(c,1.);}`;

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; if (!n) return v; const t = ramp(p, a, n[0]); return Array.isArray(v) ? v.map((x, j) => mix(x, n[1][j], t)) : mix(v, n[1], t) };

  const dir = (f, d, H) => [-cos(d * rad) * sin(H * rad), cos(f * rad) * sin(d * rad) - sin(f * rad) * cos(d * rad) * cos(H * rad), sin(f * rad) * sin(d * rad) + cos(f * rad) * cos(d * rad) * cos(H * rad)];
  const half = (f, d) => { const c = -tan(f * rad) * tan(d * rad); return c <= -1 ? 180 : c >= 1 ? 0 : acos(c) / rad };      /* 半個白天是幾度時角 */
  const DAYS = [[.134, .302, 0], [.338, .498, EPS], [.532, .682, -EPS]];      /* 三天的起迄與赤緯：春秋分、夏至、冬至 */
  const DAWN = .688, NOON = .752, POLAR = .88;      /* 嘉義那一天的日出、正午；永晝開始繞圈 */

  /* 進度 p 時的天空 */
  function sky(p) {
    const f = key(p, [.682, 25], [.72, 23.5], [.838, 23.5], [.895, 75]), slow = v => sign(v) * pow(max(0, (abs(v) - .2) / .8), 1.5);        /* slow：正午停一下，看得清楚角度和影子 */
    let d = 0, H = -120, n = -1, tau = 1e3; const gold = [0, 0, 0];
    DAYS.forEach(([a, b, dec], i) => { if (p >= a && p < b) { n = i; d = dec; H = half(f, dec) * slow(((p - a) / (b - a) * 2 - 1) * 1.07) } gold[i] = ramp(p, a, a + .008) * (1 - ramp(p, b, b + .025)) });
    if (p >= DAYS[2][1]) { d = EPS; n = 3; const x = clamp((p - POLAR) / (1 - POLAR)); H = p < NOON ? half(f, d) * slow(clamp((p - DAWN) / (NOON - DAWN)) * 1.07 - 1.07) : 330 * (1 - cos(x * PI / 2)); gold[1] = ramp(p, DAWN, DAWN + .008); tau = key(p, [.85, 60], [.92, 5]) }
    return { p, f, d, H, n, gold, tau, pale: DAYS.map((x, i) => ramp(p, x[1] - .008, x[1] + .02) * (i === 1 ? 1 : 1 - ramp(p, .84, .87))), len: [0, 1, 2].map(i => n === i || (n === 3 && i === 1) ? (f > 66.5 ? 360 : H + half(f, d) + 1) : 360), S: dir(f, d, H),
      mark: DAYS.map(([a, b]) => ramp(p, (a + b) / 2 - .008, (a + b) / 2 + .012) * (1 - ramp(p, .682, .71))),
      az: key(p, [0, 38], [.08, 46], [.155, 68], [.218, 70], [.606, 72], [.905, 72], [1, 69]), e: key(p, [0, 15], [.12, 23], [.218, 26], [.684, 26], [.758, 62], [.838, 62], [.905, 11], [1, 9.5]) };
  }

  const pin = el.querySelector('.pin'), hud = el.querySelector('.sun-hud'), beats = [...el.querySelectorAll('.beat')], read = el.querySelector('.sun-high'), where = el.querySelector('.sun-where'), height = [...read.children], place = [...where.children];
  const part = k => hud.querySelector(`[data-g=${k}]`), ang = part('angle'), names = [...part('names').children], terms = [...part('terms').children];
  let W = 0, H = 0, BAR = 48, wide = false, big = 1, top = 0, right = 0, roof = 0, g, B = [1, 1, 1], night = 0;
  function measure() { W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; big = W >= 960 ? 1.4 : 1; top = min(...beats.map(b => b.offsetTop)); right = max(...beats.map(b => b.offsetLeft + b.offsetWidth));
    say(place[1], '北緯 23.5°'); roof = wide && (right - 60 + W - 30) / 2 + 45 * big > where.offsetLeft - 16 ? where.offsetTop + where.offsetHeight + 53 * big - BAR - 10 : 0 }      /* roof：「夏至」就在玻璃罩頂上，右上角的讀數如果也在那裡，玻璃罩要往下讓多少 */
  function colors() { const m = Solunar.css('--bg').match(/^#(\w\w?)(\w\w?)(\w\w?)$/); B = m ? m.slice(1).map(x => parseInt(x.length < 2 ? x + x : x, 16) / 255) : [1, 1, 1]; night = B[0] < .5 ? 1 : 0 }

  /* 取景：圓盤、玻璃罩和四周的字剛好放進字幕讓出來的地方。電腦上，控制列在正下方，要再讓開它 */
  function view(s) {
    const a = s.az * rad, e = s.e * rad, X = [-cos(a), sin(a), 0], Y = [-sin(e) * sin(a), -sin(e) * cos(a), cos(e)], Z = [-cos(e) * sin(a), -cos(e) * cos(a), -sin(e)], C = Z.map(v => -v * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const at1 = P => { const q = P.map((v, i) => v - C[i]), z = dot(q, Z); return [D * dot(q, X) / z, D * dot(q, Y) / z] };
    const rho = D / sqrt(D * D - 1); let x1 = 0, y0 = 0, y1 = rho; for (let i = 0; i < 24; i++) { const t = i * PI / 12, P = [RP * cos(t), RP * sin(t)], u = at1([...P, 0]), l = at1([...P, -TH]); x1 = max(x1, abs(u[0]), abs(l[0])); y0 = min(y0, l[1]); y1 = max(y1, u[1]) }
    /* 東南西北：沿著圓盤邊緣的法線往外退 r 個像素，字不會壓到圓盤；往下退的還要讓開圓盤的厚度。
       字也不能壓在玻璃罩的輪廓上：靠近輪廓時就沿著半徑推到外面，最少離 3 像素；t 是離輪廓多遠，比 −1 更裡面的（隔著玻璃看到的）留在原地；從高處俯看時玻璃罩的後緣很擠，−3 以外的都推出去 */
    const rim = (t, z = 0) => at1([RP * sin(t * rad), RP * cos(t * rad), z]), hw = 8.5 * big;
    const tags = [90, 180, 270, 0].map(t => { const q = rim(t), a = rim(t - 2), b = rim(t + 2); let nx = a[1] - b[1], ny = b[0] - a[0]; const l = hypot(nx, ny) * (q[0] * nx + q[1] * ny < 0 ? -1 : 1); nx /= l; ny /= l; const r = 7 * big + hw * (abs(nx) + abs(ny)); return [q[0], ny < 0 ? mix(q[1], rim(t, -TH)[1], -ny) : q[1], nx * r, ny * r] });
    const spot = ([a, b, c, d], u) => { const x = a * u + c, y = b * u + d, l = hypot(x, y), m = hw * (abs(x) + abs(y)) / l + 3 * big, t = (l - rho * u) / m, k = y > 0 && t < 1 ? (rho * u + m * mix(t, 1, ramp(t + 2 * ramp(s.e, 45, 60), -1.15, -.85))) / l : 1; return [x * k, y * k] };
    /* 左右各要留多寬：圓盤離邊 20 像素，和字幕對齊；字離邊至少 13 像素。留白和大小互相影響，算三次就穩定了 */
    const x = wide ? [right - 60, W - 30] : [0, W], y = wide ? [BAR + 10, H - (big > 1 ? 76 : 20)] : [BAR + 96, top - 6], edge = wide ? 0 : 13, mt = max(roof, (52 + (wide ? 36 * ramp(s.e, 30, 60) : 0)) * big), mb = 30 * big, uh = (y[1] - y[0] - mt - mb) / (y1 - y0); let u = uh, pl = 20, pr = 20;
    for (let i = 0; i < 3; i++) { const uw = (x[1] - x[0] - pl - pr) / 2 / x1; u = pow(pow(uw, -14) + pow(uh, -14), -1 / 14); pl = pr = 20; for (const g of tags) { const n = spot(g, u)[0]; pr = max(pr, n + hw + edge - x1 * u); pl = max(pl, hw + edge - n - x1 * u) } }
    const l = x[0] + pl + x1 * u, r = x[1] - pr - x1 * u, ox = l < r ? clamp((x[0] + x[1]) / 2, l, r) : (l + r) / 2, oy = (y[0] + mt + y[1] - mb) / 2 + u * (y1 + y0) / 2;
    return { u, ox, oy, C, X, Y, Z, tags: tags.map(g => { const [x, y] = spot(g, u); return [ox + x, oy - y] }), rho: rho * u, at: P => { const [a, b] = at1(P); return [ox + a * u, oy - b * u] } };
  }

  const say = (e, t) => { if (e.textContent !== t) e.textContent = t }, set = (e, o) => { for (const k in o) e.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]) }, show = (e, v) => { v = v.toFixed(3); if (e.style.opacity !== v) e.style.opacity = v }, path = (a, z = '') => 'M' + a.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + z;
  function paint(s, v) {
    show(part('names'), 1); v.tags.forEach(([x, y], i) => set(names[i], { x, y }));
    /* 仰角：從盤面往上量到太陽。正午量的是那一天最高的位置；永晝時跟著太陽繞一圈，看得到它從來沒有降到 0 */
    const alt = Math.asin(clamp(s.S[2], -1, 1)) / rad, peak = 90 - abs(s.f - s.d), polar = ramp(s.p, .895, .915), side = abs(s.S[0] * cos(s.az * rad) - s.S[1] * sin(s.az * rad)) / (hypot(s.S[0], s.S[1]) || 1), seen = max(polar * ramp(side, .1, .4), s.n < 0 ? 0 : (1 - ramp(abs(s.H), 7, 20)) * (1 - ramp(s.p, .83, .845))); show(ang, seen);
    if (seen) {
      const a = polar ? alt : peak, l = hypot(s.S[0], s.S[1]) || 1, w = polar ? [s.S[0] / l, s.S[1] / l] : [0, -1], P = (r, a) => v.at([r * cos(a * rad) * w[0], r * cos(a * rad) * w[1], r * sin(a * rad)]), arc = Array.from({ length: 25 }, (_, i) => P(.36, a * i / 24)), o = v.at([0, 0, 0]), [fill, line, bow] = ang.children;
      set(fill, { d: path([o, ...arc], 'Z') }); set(line, { d: path([P(.97, 0), o]) + path([P(a > 80 ? HP + .03 : 0, a), P(RS - SR * 1.7, a)]) }); set(bow, { d: path(arc) });
    }
    /* 節氣名與正午仰角：排在玻璃罩外面，對著那條路的最高點。正午那一刻數字放大 */
    show(part('terms'), 1); DAYS.forEach(([a, b, d], i) => {
      const q = v.at(dir(s.f, d, 0).map(x => x * RS)), t = atan2(v.oy - q[1], q[0] - v.ox), r = v.rho + 9 * big, side = clamp((-cos(t) - .06) / .25), [u, w] = terms[i].children;
      show(terms[i], ramp(s.p, a + .012, a + .04) * (1 - ramp(s.p, .684, .698)));
      const x = v.ox + r * cos(t), y = v.oy - r * sin(t); u.style.textAnchor = w.style.textAnchor = side > .5 ? 'end' : 'middle'; set(w, { x, y: y - 8 * big }); set(u, { x, y: y - 27 * big }); w.style.opacity = s.mark[i] > 0 || s.p > b ? 1 : 0;
    });
    /* 兩個讀數：太陽多高，和人在哪裡。太陽在走的時候，數字是「太陽仰角」，灰色、整數；快到正午就換成黑色的「正午仰角」，寫那一天真正的數字（65、88.5、41.5、90），兩種不會混在一起 */
    const noon = s.n >= 0 && alt > peak - 1.5; say(height[0], noon ? '正午仰角' : '太陽仰角'); say(height[1], (noon ? Math.round(peak * 2) / 2 : Math.round(alt)) + '°'); read.classList.toggle('sun-noon', noon); read.classList.toggle('sun-on', noon || s.f > 66.5); show(read, ramp(alt, -.5, 2.5));
    say(place[0], s.p < .69 ? '臺北' : s.p < .845 ? '嘉義' : s.f < 66.5 ? '往北走' : '北極圈內'); say(place[1], `北緯 ${s.p < .69 ? 25 : s.p < .845 ? 23.5 : Math.round(s.f)}°`); show(where, ramp(s.p, .10, .13));
  }

  /* 沒有 WebGL：同一個時刻、同一個鏡頭，改用 SVG 畫。只少了玻璃和金屬的光。沒有 JavaScript 時，看到的是 40-sun.html 裡事先畫好的一張 */
  const kit = {}; hud.querySelectorAll('.still [class]').forEach(e => kit[e.getAttribute('class').slice(4)] = e);
  function plain(s, v) {
    const ring = (r, z = 0) => Array.from({ length: 61 }, (_, i) => v.at([r * sin(i * 6 * rad), r * cos(i * 6 * rad), z])), a = s.az * rad, day = ramp(s.S[2], -.03, .10), sp = v.at(s.S.map(x => x * RS));
    const track = (d, h0, h1) => { const q = []; for (let i = 0; i <= 40; i++) { const P = dir(s.f, d, mix(h0, h1, i / 40)); if (P[2] > -.004) q.push(v.at(P.map(x => x * RS))) } return q.length > 1 ? path(q) : '' };
    set(kit.rim, { d: path(Array.from({ length: 61 }, (_, i) => { const x = sin(i * 6 * rad), y = cos(i * 6 * rad); return v.at([RP * x, RP * y, x * sin(a) + y * cos(a) > 0 ? -TH : 0]) }), 'Z') }); set(kit.top, { d: path(ring(RP), 'Z') });
    set(kit.axes, { d: path(ring(1), 'Z') + [[1, 0], [0, 1]].map(([x, y]) => path([v.at([RP * x, RP * y, 0]), v.at([-RP * x, -RP * y, 0])])).join('') });
    const l = hypot(s.S[0], s.S[1]) || 1, far = min(RP - .02, HP * l / max(s.S[2], .01)); set(kit.shade, { d: path([v.at([0, 0, 0]), v.at([-s.S[0] / l * far, -s.S[1] / l * far, 0])]), 'stroke-width': 2 * RR * v.u }); show(kit.shade, day);
    set(kit.old, { d: DAYS.map((x, i) => s.pale[i] > .02 ? track(x[2], -half(s.f, x[2]), half(s.f, x[2])) : '').join('') }); const h = half(s.f, s.d); set(kit.now, { d: s.n < 0 ? '' : track(s.d, h > 179 ? s.H - 360 : -h, s.H) });
    set(kit.pole, { d: path([v.at([0, 0, 0]), v.at([0, 0, HP])]), 'stroke-width': 2 * RR * v.u }); for (const k of ['halo', 'ball']) { set(kit[k], { cx: sp[0], cy: sp[1], r: SR * v.u * (k === 'halo' ? 3.4 : 1) }); show(kit[k], day) }
    const t = Array.from({ length: 41 }, (_, i) => [v.ox - v.rho * cos(i * 4.5 * rad), v.oy - v.rho * sin(i * 4.5 * rad)]); set(kit.dome, { d: path(t) });
  }

  const me = Solunar.scene(el, {
    start() { colors(); hud.removeAttribute('viewBox'); document.fonts.ready.then(() => { W = 0; me.redraw() }); g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (g) g.onload = () => me.redraw() },
    frame(p, t, dt) {
      if (pin.clientWidth !== W || pin.clientHeight !== H) measure();
      const s = sky(p), v = view(s); paint(s, v); if (!g) return plain(s, v);
      const k = key(p, [0, -40], [.12, 60], [.5, 70], [1, 60]) * rad, f = s.f * rad;
      g.set({ V: [v.ox / H, 1 - v.oy / H, v.u * D / H, D], C: v.C, X: v.X, Y: v.Y, Z: v.Z, S: s.S, A: [0, cos(f), sin(f)], Q: [0, -sin(f), cos(f)], K: [cos(k) * .8, -sin(k) * .8, .6], B, night, css: H, day: ramp(s.S[2], -.03, .10), tau: s.tau, len: s.len.map(x => x * rad),
        at: DAYS.map(x => HP * tan((s.f - x[2]) * rad)), mark: s.mark, W: [0, 1, 2].flatMap(i => [sin(DAYS[i][2] * rad), s.pale[i], s.H * rad, s.gold[i]]) }).draw(t, dt);
    }
  });
  Solunar.theme(() => { colors(); me?.redraw() });
});
/* 月亮：一趟不中斷的飛行。從月球的臉往後退，升到北極上空看它繞地球，落進臺灣的黃昏，再回到太空看月影和地影。
   座標：地心是原點，長度以地球半徑為 1，z 軸指向北極，太陽在 +x 的無窮遠處，所以陽光永遠從畫面右邊來。
   月球在軌道上的方位 θ 從 +x 起逆時針算：0° 新月、90° 上弦、180° 滿月、270° 下弦，剛好就是月球和太陽的夾角。
   從北極往下看，地球的最上緣正好是傍晚 6 點，太陽在右邊的地平線上。往那裡落下去，就是面向南方的黃昏，左東右西，鏡頭不必轉向；
   軌道也跟著變成橫過天空的一道弧，月亮每天往左上方走一格。 */
Solunar.add(() => {
  const el = document.querySelector('.moon'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { sin, cos, hypot, sqrt, min, max, exp, log, floor, PI } = Math, rad = PI / 180;

  const FRAG = `
uniform vec4 V,M,O,P,E,D,Z,G,X;uniform vec3 C,B[3],F,Q,PL,U;uniform vec4 K[7],J[7];uniform sampler2D moon,relief,earth,dust;
/* V：目標在畫面上的位置、焦距、曝光　　C、B：鏡頭的位置與右、上、前　　M：月球中心與半徑　　F：月球正面朝哪裡
   O：軌道半徑、底色、尾巴亮度、尾巴長度　U：軌道的圓心　Q：軌道面的法線　P、PL：從臺灣看的月亮（位置、半徑、濃淡）與照在上面的陽光
   E：地球自轉、亮度、星星亮度、右邊的日光　D：黃昏的濃度、地球在畫面上的半徑、空氣厚度、西方在哪裡　Z：光霧濃度、月影的張角、地影的張角、地影裡紅光的亮度
   G：月面起伏、月食、弧線橫向縮成幾分之一（取倒數）、光霧的寬窄　X：字幕的右緣與上緣、日光的高度　K、J：黃昏的月亮（位置、半徑、濃淡；陽光、傾斜） */
const float TAU=6.28318531;const vec3 L=vec3(1.,0.,0.);
vec3 stars(vec3 d,float s,float m){
  vec3 a=abs(d);vec2 u;float f;if(a.z>a.x&&a.z>a.y){u=d.xy/a.z;f=sign(d.z);}else if(a.x>a.y){u=d.yz/a.x;f=3.+sign(d.x)*.5;}else{u=d.xz/a.y;f=5.+sign(d.y)*.5;}
  u=u*m+f*41.;vec2 i=floor(u);float k=hash(i);if(k<.84)return vec3(0.);
  vec2 o=vec2(hash(i+3.1),hash(i+7.7))*.8+.1;float z=length(u-i-o)/(m*s);
  return mix(vec3(.72,.84,1.),vec3(1.,.95,.88),hash(i+1.7))*exp(-z*z*1.3)*pow((k-.84)/.16,4.)*1.3;}
/* 月面。n：月面座標的法線（x 往右、y 往北、z 朝地球），l：陽光，v：鏡頭，fine：起伏有多明顯。
   起伏的斜率存在貼圖裡，陽光愈斜，同樣的坡看起來愈清楚，所以明暗交界最崎嶇，往受光的邊緣很快就平了 */
vec3 regolith(vec3 n,vec3 l,vec3 v,float fine){
  vec2 u=n.xy*.4965+.5;vec3 a=pow(texture2D(moon,u,-.6).rgb,vec3(2.2));float back=smoothstep(.05,-.3,n.z),sun=smoothstep(-.13,-.05,dot(n,l));
  a=mix(vec3(dot(a,vec3(.3333))),a,.2)*vec3(1.03,1.,.945);a=mix(a,vec3(.41,.40,.38),back*.75);      /* 月球幾乎沒有顏色，只留一點暖 */
  if(fine>0.){vec3 t=texture2D(relief,u,-.5).xyz,g=vec3((t.xy-.502)*2.,0.);n=normalize(n-(g-n*dot(g,n))*fine);sun*=mix(1.,t.z,smoothstep(.93,.99,l.x));}      /* 影子是照著「太陽在正東方」算的，只有上弦月能用 */
  float i=max(0.,dot(n,l))*sun,e=max(.04,dot(n,v));
  return a*(1.75*(2.*i/(i+e)*.62+i*.38))+a*vec3(.0042,.0060,.0086);}
vec4 ground(vec3 n){
  float z=clamp(n.z,-1.,1.),b=max(log2(sqrt(max(1e-4,1.-z*z))),-4.)-.5,v=asin(z)/3.14159265+.5;
  vec3 r=texture2D(earth,vec2((atan(n.y,n.x)-E.x)/TAU+.5,v),b).rgb,l=texture2D(earth,vec2((atan(-n.y,-n.x)-E.x)/TAU+1.,v),b).rgb,c=n.x>0.?r:l;
  float sea=smoothstep(.02,.09,c.b-c.r);c=pow(c,vec3(2.2));c=mix(c,vec3(.006,.026,.070)+c*vec3(.30,.42,.50),sea);return vec4(mix(vec3(dot(c,vec3(.3,.6,.1))),c,.88),sea);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 r=texture2D(dust,(vec2(i.x+37.*i.z+f.x,mod(i.y+17.*i.z,255.)+f.y)+.5)/256.).xy;return mix(r.x,r.y,f.z);}
/* 雲：立體的雜訊，跟著地球轉 */
float cloud(vec3 n){
  float c=cos(E.x),s=sin(E.x);vec3 p=vec3(n.x*c+n.y*s,n.y*c-n.x*s,n.z*1.55)*2.5+3.7;p+=1.5*(vec3(n3(p*1.3),n3(p*1.3+17.3),n3(p*1.3+31.1))-.5);
  float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*n3(p);p=p*2.13+1.7;a*=.52;}return smoothstep(.50,.80,v+.05*cos(n.z*9.));}
/* 太陽是一個圓面，影子才有漸層：x 從 0（全被遮住）到 1（完全沒被遮）時，照得到幾成陽光 */
float seen(float x){x=clamp(x,0.,1.);float a=1.-2.*x;return (acos(a)-a*sqrt(max(0.,1.-a*a)))/3.14159265;}
/* 視線穿過影錐走了多長（本影、半影），以及在多遠的地方穿過。影錐從 o 往 −x 延伸，起頭半徑 r，本影每走 1 收窄 s、半影放寬 s */
vec3 cone(vec3 d,vec3 o,float r,float s){
  vec3 w=C-o;float b=-d.x,q=max(1e-3,1.-b*b),k=dot(d,w),a=(-w.x-b*k)/q,t=(-b*w.x-k)/q,h=length(w+d*t+vec3(a,0.,0.));
  float on=smoothstep(-.02,.05,a),u=r-a*s,p=r+a*s;return vec3(on*vec2(sqrt(max(0.,u*abs(u)-h*h)),sqrt(max(0.,p*p-h*h)))/sqrt(q),t);}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;float px=1./(V.z*R.y),A=R.x/R.y,quiet=mix(.10,1.,max(smoothstep(X.x,X.x+.09,q.x),smoothstep(X.y,X.y+.05,q.y)));      /* 字幕後面的星星調暗，字才乾淨 */
  vec3 e=B[2]+p.x*B[0]+p.y*B[1],d=normalize(e),c=stars(d,px,34.)*E.z*quiet;if(E.z>1.)c+=stars(d.yzx,px,84.)*(E.z-1.)*.36*quiet;
  /* 右邊看不到的太陽，只透進來一點光 */
  if(E.w>0.){vec2 o=q-vec2(A+.10,X.z);float r=dot(o,o);c+=E.w*(vec3(1.,.72,.38)*.11*exp(-r*24.)+vec3(1.,.78,.50)*.015*exp(-r*10.));}
  /* 光霧：陽光經過的地方有一層薄光，影子才看得見 */
  vec3 sc=vec3(0.);
  if(Z.x>0.){
    vec3 a=cone(d,M.xyz,M.w,Z.y),b=cone(d,vec3(0.),1.,Z.z);sc=a;float s=dot(C.yz,d.yz)/max(1e-4,dot(d.yz,d.yz)),r=length(C.yz-d.yz*s),x=C.x-d.x*s;
    c+=vec3(1.,.88,.70)*Z.x*(.037*exp(-r*r*G.w)+.006*exp(-r*r*.30))*smoothstep(-7.,4.,x)*exp(-a.x*11.-a.y*1.1)*exp(-b.x*7.-b.y*.6);
  }
  /* 軌道：亮的一段拖在月球後面，看得出往哪個方向走 */
  float tr=1e9;vec3 ring=vec3(0.);float en=dot(e,Q);
  if(O.y+O.z>0.&&abs(en)>1e-4){vec3 w=C-U;float t=-dot(w,Q)/en;vec3 fl=vec3(G.z,1.,1.),S=(w+e*t)*fl;float r=length(S);if(t>0.&&r<O.x*1.5){vec3 m=S/r,gx=(B[0]-e*dot(B[0],Q)/en)*t*fl,gy=(B[1]-e*dot(B[1],Q)/en)*t*fl;
    float g=abs(r-O.x)/(length(vec2(dot(m,gx),dot(m,gy)))*px);if(g<2.){vec3 u=normalize((M.xyz-U)*fl),v=cross(Q,u);float a=mod(-atan(dot(m,v),dot(m,u)),TAU);
      ring=vec3(.82,.89,1.)*(1.-smoothstep(.4,1.4,g))*(O.y+O.z*max(0.,exp(-a/O.w)-.03));tr=t*length(e);}}}
  /* 地球 */
  float b=dot(C,d),h=length(cross(C,d)),te=1e9,ce=0.;vec3 land=vec3(0.),halo=vec3(0.);
  if(E.y>0.&&b<0.){
    float aa=-1.2*b*px,x=max(0.,h-1.);vec3 k=normalize(C-d*b);float day=smoothstep(-.30,.75,dot(k,L));
    halo=(vec3(.20,.46,1.)*.42*exp(-x*62.)+vec3(.12,.32,.85)*.030*exp(-x*12.))*(.012+day)*E.y;
    ce=smoothstep(aa,-aa,h-1.);
    if(ce>0.){te=-b-sqrt(max(0.,1.-h*h));vec3 n=normalize(C+d*te);vec4 g=ground(n);float i=dot(n,L),v=max(0.,-dot(n,d)),lit=smoothstep(-.05,1.05,i),cl=cloud(n)*(1.-.85*smoothstep(.16,.34,g.r)),sh=1.;
      vec3 w=n-M.xyz;if(Z.x>0.&&w.x<0.){float s=-w.x,u=max(.004,M.w-s*Z.y),o=M.w+s*Z.y,k=(length(w.yz)-u)/(o-u);sh=1.-pow(1.-seen(k),2.4);}      /* 月影落在地面：中間全黑的一點，外圍漸漸變亮 */
      land=mix(g.rgb*1.9,vec3(.78,.80,.83),cl*.92)*lit;
      float sp=max(0.,dot(n,normalize(L-d)));land+=vec3(1.,.93,.82)*g.a*(1.-cl)*(.30*pow(sp,90.)+.035*pow(sp,14.))*lit;
      float f=pow(1.-v,3.4);land=mix(land,vec3(.24,.48,.95)*.70*smoothstep(-.16,.55,i),.05+.72*f);
      land+=vec3(.95,.36,.13)*.010*exp(-pow((i-.03)*12.,2.));land*=mix(.012,1.,sh)*E.y;
      if(Z.x>0.)land*=exp(-(sc.x*.9+sc.y*.10)*smoothstep(.12,-.12,sc.z-te)*Z.x);}      /* 影錐在地球前面的那一段，隔著它看過去也暗一點，才看得出影子是從月球來的 */
  }
  /* 月球 */
  vec3 m=M.xyz-C;float tm=dot(m,d),hm=length(m-d*tm),am=tm*px,cm=0.;vec3 lunar=vec3(0.);
  if(tm>0.&&hm<M.w+am){
    cm=smoothstep(am,-am,hm-M.w);vec3 n=(d*(tm-sqrt(max(0.,M.w*M.w-hm*hm)))-m)/M.w,x=vec3(-F.y,F.x,0.),S=M.xyz+n*M.w;
    lunar=regolith(vec3(dot(n,x),n.z,dot(n,F)),vec3(x.x,0.,F.x),vec3(dot(-d,x),-d.z,dot(-d,F)),G.x);
    /* 地影：本影裡沒有直射的陽光，只有穿過地球大氣、折進來的紅光，越靠近邊緣越亮，最外圈帶一點藍白。
       剛開始曝光跟著亮的那一半走，影子裡只看得出灰紅；整個月面都進去以後曝光拉長，才看得到銅紅。半影收緊一點，影子的圓邊才看得清楚 */
    if(G.y>0.&&S.x<0.){float u=1.+S.x*Z.z,o=1.-S.x*Z.z,r=length(S.yz),k=1.-pow(1.-seen((r-u)/(o-u)),4.),z=r/u;
      vec3 red=mix(vec3(.055,.005,.002),vec3(.50,.088,.024),smoothstep(.12,.84,z));red=mix(red,vec3(1.35,.52,.18),smoothstep(.56,.90,z));red=mix(red,vec3(1.45,1.25,1.22),smoothstep(.84,1.,z)*.85);
      red*=mix(1.,.42+.58*smoothstep(0.,.62,-dot(n,d)),1.-smoothstep(.42,.80,z));
      lunar=mix(lunar,lunar*(k+mix(vec3(.0150,.0080,.0072)*(.6+.8*z*z),red*.92,Z.w)*(1.-k)),G.y);}
  }
  if(tr<1e8)c+=ring*(te<tr?1.-ce:1.)*(1.-cm);
  c+=halo*(1.-ce);
  if(tm>te){c=mix(c,lunar,cm);c=mix(c,land,ce);}else{c=mix(c,land,ce);c=mix(c,lunar,cm);}
  /* 黃昏：離地面多高、離西方多遠，決定天空的顏色。遠山是剪影 */
  if(D.x>0.){
    float y=length(q-V.xy)-D.y,far=(.010+.016*noise(vec2(q.x*5.1,1.7))+.006*noise(vec2(q.x*17.,4.1)))*D.x,near=.007*noise(vec2(q.x*7.3+4.,8.))*D.x,h=max(0.,y)/D.z,w=(q.x-D.w)/(.42+.30*A),g=exp(-w*w);
    vec3 s=vec3(.0011,.0036,.0125)+vec3(.0065,.023,.060)*exp(-h*1.9)+vec3(.018,.040,.058)*exp(-h*5.);
    s+=g*(vec3(1.,.46,.11)*.50*exp(-h*15.)+vec3(.95,.62,.25)*.20*exp(-h*6.5)+vec3(.22,.30,.27)*.17*exp(-h*3.2));
    float a=.7/R.y;s=mix(s*.10+vec3(.002,.004,.008),s,smoothstep(-a,a,y-far));s=mix(vec3(.0009,.0013,.0021),s,smoothstep(-a,a,y-near));
    c=mix(c,s+c*step(far,y),D.x);
  }
  /* 貼在畫面上的月亮：從臺灣看的那一顆，和黃昏天空裡一晚一晚的 */
  vec3 n=vec3(0.),l=vec3(0.);float al=0.,rim=0.,fi=0.;
  {vec2 o=(q-P.xy)/P.z;float r=length(o),w=1.5/(P.z*R.y);if(P.w>0.&&r<1.+w){al=P.w*smoothstep(w*.5,-w*.5,r-1.);n=vec3(o,sqrt(max(0.,1.-r*r)));l=PL;fi=G.x;rim=P.w*.050*(1.-smoothstep(0.,w*1.1,abs(r-1.+w*.6)));}}
  for(int i=0;i<7;i++){vec4 k=K[i];vec2 o=(q-k.xy)/max(k.z,1e-4);float r=length(o),w=1.5/(k.z*R.y);if(k.w>0.&&r<1.+w){vec4 j=J[i];o=vec2(o.x*j.z+o.y*j.w,o.y*j.z-o.x*j.w);al=k.w*smoothstep(w*.5,-w*.5,r-1.)*(i==6?1.-ce:1.);fi=0.;n=vec3(o,sqrt(max(0.,1.-r*r)));l=vec3(j.x,0.,j.y);}}
  if(al>0.){vec3 a=regolith(n,l,vec3(0.,0.,1.),fi);c=mix(c,a+c*D.x,al);}c+=rim*vec3(.8,.88,1.);
  gl_FragColor=vec4(film(c*V.w,gl_FragCoord.xy),1.);}`;

  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /* 月球正面 233 個真正的環形山：緯度、經度（0.1 度，北和東是正的）、直徑（公里），f 是底部被熔岩填平的 */
  const CRATERS = '516 -94 101f,297 -40 83f,339 12 55,307 15 39,402 46 57f,443 163 67,502 174 87,450 282 40,467 391 69,467 444 87,539 570 123f,318 299 95f,298 317 51,266 306 61f,277 560 126f,345 567 86,392 605 124f,213 460 64,388 477 56,311 565 57,359 791 177f,736 188 122f,713 77 93,654 45 156f,732 -38 113f,734 -101 50,675 -46 55,587 50 31,668 359 95f,591 346 102f,623 350 39,619 543 55,591 523 134f,764 313 62,631 261 54f,632 173 38,145 91 39,163 160 27,154 237 43,176 313 30,90 154 90f,98 111 46f,41 105 44,18 102 34,42 36 26,55 -16 46f,51 -1 57f,145 -113 58,0 49 45f,-24 7 52f,-34 -37 74f,-7 -59 24,62 214 26,20 192 29,14 201 30,22 301 23,56 465 56f,45 611 53f,-51 52 144f,-40 59 30,-80 57 36,-79 74 29,-117 43 131f,-120 26 44,-93 -19 153f,-57 -21 41,-137 -32 111f,-160 -45 39,-182 -19 97,-255 -23 115f,-220 -40 57,-283 -10 118f,-331 10 132f,-280 33 70,-306 52 80,-254 25 68f,-238 11 68f,-235 84 48,-269 79 63,-262 59 47,-145 33 70f,-181 57 37,-165 58 34,-207 52 36,-214 39 37,-222 25 46,-138 139 62f,-168 152 49,-194 139 45,-221 127 48,-210 119 42,-237 167 98,-284 144 58,-104 124 35,-117 157 48,-53 167 42,-19 175 52,-80 189 47,-106 201 33,-114 264 104,-132 241 98,-181 234 104f,-110 298 28,-180 288 53f,-215 332 112f,-162 190 40,-226 198 39,-224 256 41,-75 350 49,-80 335 42,-86 412 74f,-100 450 60,-151 458 76,-175 489 47f,-209 440 64,-89 611 132,-164 616 131f,-251 604 177,-239 568 57,-293 557 83,-325 542 75,-303 480 71,-360 606 125,-371 472 70,-403 433 88,-429 420 78,-454 403 190f,-313 399 50,-297 322 87,-344 320 44,-308 277 42,-323 249 53,-320 221 84,-347 236 81,-294 196 57,-369 265 71,-342 133 88,-327 141 46,-304 106 42,-365 65 52,-348 38 70,-381 49 65,-411 60 126f,-424 87 70,-420 140 114,-449 168 82,-477 139 75,-482 183 50,-388 177 54,-380 200 52,-424 259 42,-510 191 70,-551 254 43,-503 99 75,-492 62 90,-471 67 75,-545 62 61,-567 114 68,-609 53 71,-672 44 95,-646 115 56,-730 152 70,-677 268 98,-636 301 78,-729 432 97,-702 546 142,-547 338 126,-504 309 82,-533 388 89,-554 431 95,-585 391 75,-598 466 76,-549 513 76,-495 486 66,-486 465 67,-331 -48 235f,-324 -78 33,-358 -42 62,-359 -84 41,-406 -46 105,-434 -38 54,-411 -14 65,-410 2 52,-393 8 61,-464 -51 52,-505 -63 163f,-433 -114 85,-588 -141 225f,-706 -58 111,-669 -100 94,-550 -28 47,-436 -74 62,-465 -105 58,-339 -159 88,-299 -135 97f,96 -201 96,33 -229 43,-3 -266 39,81 -380 30,237 -474 40,22 -676 106f,-33 -746 146f,-55 -683 172f,-108 -425 118f,-176 -401 111f,-215 -492 84f,-247 -653 87,-202 -695 120f,-292 -563 87,-207 -222 61,-61 -170 97f,-118 -81 35,-444 -546 206f,-496 -602 84f,-527 -570 121f,-437 -353 126f,-496 -218 157f,-434 -204 101,-605 -275 110f,-638 -214 117,-698 -260 119f,-728 -295 108f,-665 -691 287,-366 -679 134,725 -445 80,620 -420 165f,597 -571 143f,635 -630 142,651 -105 92f,487 -343 38,416 -434 40,267 -131 33,233 -292 27';
  /* 月面的起伏，和照片用同一個座標。先用照片的明暗墊底：亮的高地真的比暗的月海高。再把環形山由大到小蓋上去，最後在高地撒上小坑，愈小愈多；月海年輕，幾乎沒有。
     紅、綠存往東、往北的斜率，藍存上弦月時照不照得到太陽：每一列從東往西掃，被前面的山擋住的就是影子（太陽算高了 3 度，暗的那一側才看得到幾圈先亮起來的山頂，和真的上弦月一樣）。分段做，捲動才不會卡 */
  const N = 1024, EDGE = .052, FACE = .4965 * N, MOON = 1737.4, KM = FACE / MOON, rest = () => new Promise(f => setTimeout(f));
  const canvas = n => { const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = n; x.imageSmoothingQuality = 'high'; return [c, x] };
  async function relief(photo) {
    /* 照片一次縮一半，縮到 128 見方看得出高地和月海，縮到 16 見方只剩大片的明暗 */
    const mini = {}; for (let n = N, c = photo; n > 16;) { const [k, x] = canvas(n /= 2); x.drawImage(c, 0, 0, n, n); c = k; if (n === 128 || n === 16) mini[n] = x.getImageData(0, 0, n, n).data }
    const soft = (n, j, out) => { const d = mini[n], y = clamp((j + .5) * n / N - .5, 0, n - 1.001), v = floor(y), f = y - v, up = v * n * 4 + 1, dn = up + n * 4; for (let i = 0; i < N; i++) { const x = clamp((i + .5) * n / N - .5, 0, n - 1.001), u = floor(x), g = x - u, k = u * 4; out[i] = ((d[up + k] * (1 - g) + d[up + k + 4] * g) * (1 - f) + (d[dn + k] * (1 - g) + d[dn + k + 4] * g) * f) / 255 } return out };
    const land = v => ramp(v, .46, .62), lum = photo.getContext('2d').getImageData(0, 0, N, N).data, h = new Float32Array(N * N), z = new Float32Array(N * N), low = new Float32Array(N), wide = new Float32Array(N), list = [];
    for (let j = 0; j < N; j++) {
      if (j % 256 === 0) await rest(); soft(128, j, low); soft(16, j, wide); const y = (N / 2 - j - .5) / FACE;
      for (let i = 0; i < N; i++) { const x = (i + .5 - N / 2) / FACE, q = 1 - x * x - y * y, at = j * N + i; if (q > 0) { z[at] = sqrt(q); h[at] = (1.1 * land(low[i]) + 9 * (low[i] - wide[i]) + 6 * (lum[at * 4 + 1] / 255 - low[i])) * KM * min(1, q * 4) } }      /* 照片的邊緣拉得很扁，明暗不能當高低 */
    }
    for (const c of CRATERS.split(',')) { const [a, o, d] = c.split(' ').map(parseFloat); list.push([cos(a * rad / 10) * sin(o * rad / 10), sin(a * rad / 10), d, c.endsWith('f'), .8]) }
    for (let k = 0; k < 7500; k++) { const x = rnd() * 2 - 1, y = rnd() * 2 - 1; if (hypot(x, y) > .985) continue; const up = land(mini[128][(floor((.5 - y * .4965) * 128) * 128 + floor((.5 + x * .4965) * 128)) * 4 + 1] / 255); if (rnd() < .05 + .95 * up) list.push([x, y, min(60, (up > .5 ? 8 : 6) * rnd() ** -.52), false, .12 + .75 * rnd() ** 3]) }
    list.sort((a, b) => b[2] - a[2]);
    for (let n = 0, work = 0; n < list.length; n++) {
      const [X, Y, D, flat, fresh] = list[n], Q = sqrt(1 - X * X - Y * Y), c = D / 2 / MOON, far = (c * 1.8) ** 2, w = c * 1.75 * FACE + 1; if ((work += w * w) > 3e4) { work = 0; await rest() }
      const px = N / 2 + X * FACE, py = N / 2 - Y * FACE, ph = rnd() * 7;
      const deep = (D < 15 ? .2 * D : 1.044 * D ** .301) * fresh * (flat ? .6 : 1) * KM, lip = (D < 21 ? .036 * D : .236 * D ** .399) * fresh * KM, bed = flat ? .8 : clamp(.3 * log(D / 14), 0, .68), peak = D > 40 && !flat ? deep * .4 : 0, hold = flat ? .2 : .45;
      for (let j = max(0, floor(py - w)); j <= min(N - 1, py + w); j++) for (let i = max(0, floor(px - w)), row = j * N, dy = (N / 2 - j - .5) / FACE - Y; i <= min(N - 1, px + w); i++) {
        const q = z[row + i]; if (!q) continue; const dx = (i + .5 - N / 2) / FACE - X, dz = q - Q, dd = dx * dx + dy * dy + dz * dz; if (dd > far) continue; let t = sqrt(dd) / c;
        if (D > 30) { const a = Math.atan2(dy, dx); t *= 1 + .028 * sin(3 * a + ph) + .02 * sin(5 * a + ph * 2.3) + .014 * sin(9 * a + ph * 4.1) }      /* 真的坑不是正圓 */
        if (t < 1) { const k = t > bed ? (t - bed) / (1 - bed) : 0, s = k * k * (2 - k); h[row + i] = h[row + i] * (hold + (1 - hold) * s) - deep + (deep + lip) * s; if (peak && t < .35) h[row + i] += peak * exp(-t * t * 60) } else if (t < 1.75) h[row + i] += lip * exp((1 - t) * 4.5) * (1.75 - t) / .75;
      }
    }
    const [c, g] = canvas(N), img = g.createImageData(N, N), px = img.data;
    for (let j = 0; j < N; j++) {
      if (j % 256 === 0) await rest(); const row = j * N, up = max(0, j - 1) * N, dn = min(N - 1, j + 1) * N; let top = 0;
      for (let i = N - 1; i >= 0; i--) {
        const o = (row + i) * 4, v = z[row + i] && (z[row + i] - (i + .5 - N / 2) / FACE * EDGE) * (FACE + h[row + i]); if (v > top) top = v; seed = Math.imul(seed, 48271) & 2147483647;      /* 只有 256 階，斜率加一點雜訊，平緩的地方才不會出現等高線 */
        px[o] = 127.5 + (h[row + min(N - 1, i + 1)] - h[row + max(0, i - 1)]) * 63.5 + (seed & 255) / 256; px[o + 1] = 127.5 + (h[up + i] - h[dn + i]) * 63.5 + (seed >> 8 & 255) / 256;
        px[o + 2] = v ? 255 - (top - v) * 850 : 255; px[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0); return c;
  }
  /* 立體雜訊用的亂數表：綠色頻道是紅色頻道平移 (37, 17)，一次取樣就拿到上下兩層。貼圖上下不能重複，所以最後一列和第一列相同 */
  const dust = () => { const [c, x] = canvas(256), img = x.createImageData(256, 256), px = img.data, v = Array.from({ length: 255 }, () => Array.from({ length: 256 }, () => rnd() * 255)); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const at = ((255 - j) * 256 + i) * 4; px[at] = v[j % 255][i]; px[at + 1] = v[(j + 17) % 255][i + 37 & 255]; px[at + 3] = 255 } x.putImageData(img, 0, 0); return c };

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; return n ? mix(v, n[1], ramp(p, a, n[0])) : v };
  const geo = (a, b, t) => exp(mix(log(a), log(b), t));       /* 放大縮小要用比例來平分，快慢才均勻 */
  const disc = o => o.f / sqrt((o.f / o.u) ** 2 - 1);         /* 地球在畫面上的半徑。鏡頭有透視，看到的輪廓比 u 大一點點 */

  const pin = el.querySelector('.pin'), beats = [...el.querySelectorAll('.beat')], at = beats.map(b => b.dataset.at.split(' ').map(Number)), note = el.querySelector('.moon-note'), tag = {}, set = {};
  el.querySelectorAll('.moon-map [data-k]').forEach(e => tag[e.dataset.k] = e); el.querySelectorAll('.moon-map [data-g]').forEach(e => set[e.dataset.g] = e);
  let W = 0, H = 0, BAR = 48, wide = false, tops = [], left = 0, right = 0, S;
  /* 一段字幕真正寫到哪裡（方塊比字寬，不能用方塊的寬） */
  const edge = b => { const w = document.createTreeWalker(b, 4), r = document.createRange(); let x = 0; while (w.nextNode()) { r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) x = max(x, q.right) } return x - pin.getBoundingClientRect().left };

  /* 每一幕鏡頭擺在哪裡。t：看著地球（0）還是月球（1），e：俯角，a：往太陽那一側轉幾度，f：焦距，u：一個地球半徑有幾像素，x、y：目標在畫面上的位置 */
  function measure() {
    W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; tops = beats.map(b => b.offsetTop); left = beats[0].offsetLeft; const ends = beats.map(edge); right = max(...ends);
    const y0 = BAR + 10, low = i => tops[i] - 16, near = (r, f, x, y) => ({ t: 1, e: 0, a: 0, f, u: f / (.27 * sqrt(1 + (f / r) ** 2)), x, y });
    if (wide) {
      const x0 = max(...ends.slice(1, 5)) + 28, x1 = W - 28, cy = (BAR + H) / 2, u = min(x1 - x0, H - BAR - 40) / 2 / 3.98, ra = H * .66, rv = min((low(1) - y0 - 30) / 2, 200), dy = min(H * .66, tops[5] - 46), dr = min(H * .50, W * .34, dy - y0 - 34), dk = clamp(W * .19 / dr, 1, 1.6), s0 = ends[6] + 28, su = min((W - 44 - s0) / 3.5, (H - BAR - 40) / 2.3), rr = min(H * .37, (W - ends[8]) * .52);
      S = { face: near(ra, ra * 4.5, W * .655, H * .53), orbit: { t: 0, e: 90, a: 0, f: H * 1.6, u, x: (x0 + x1) / 2, y: cy }, view: { x: left + rv, y: y0 + rv + 4, r: rv }, dusk: { x: W * .5, y: dy, r: dr, k: dk, m: dr * dk * .078 },      /* 手機橫放時很矮，弧線就拉寬一點，月亮才夠大 */
        sun: { t: 0, e: 17, a: 58, f: su * 16, u: su, x: s0 + su, y: cy - su * .06 }, tilt: { t: 0, e: 3, a: 0, f: H * 2.4, u: min((W - 90) / 8.75, (tops[7] - 24 - y0) / 3.6), x: W / 2, y: (y0 + tops[7] - 14) / 2 }, red: near(rr, rr * 8, max(W * .67, ends[8] + rr * .8), H * .53) };
    } else {
      const ra = min(W * .70, (low(0) - y0) / 2), hh = low(1) - y0, rv = min(hh * .175, W * .30), oy = y0 + 6 + rv * 2 + 26, room = low(1) - oy, u = min((W - 26) / 7.96, room / 6.9), rf = min(W * .44, (low(8) - y0) / 2 - 8), dy = tops[5] - 58, da = W / 2 - 30, dr = min(H * .42, dy - y0 - 64, da * 2.2), su = (W - 28) / 3.5;
      S = { face: near(ra, ra * 4.5, W * .46, y0 + ra), view: { x: W / 2, y: y0 + 6 + rv, r: rv }, orbit: { t: 0, e: Math.asin(clamp((room - .7 * u) / (7.3 * u), .5, .95)) / rad, a: 0, f: H * 1.6, u, x: W / 2, y: (oy + low(1)) / 2 },
        dusk: { x: W / 2, y: dy, r: dr, k: da / dr, m: min(W * .045, dr * .075) }, sun: { t: 0, e: 17, a: 58, f: su * 16, u: su, x: 14 + su, y: (y0 + low(6)) / 2 - su * .06 }, tilt: { t: 0, e: 3, a: 0, f: H * 2.4, u: (W - 20) / 8.75, x: W / 2, y: (y0 + low(7)) / 2 }, red: near(rf, rf * 8, W / 2, (y0 + low(8)) / 2) };
    }
    S.land = { t: 0, e: 90, a: 0, f: H * 360, u: H * 6, x: S.dusk.x, y: 0 }; S.land.y = S.dusk.y + disc(S.land); S.red.a = 90;
    label();
  }
  /* 畫面上的標籤擺在哪裡 */
  function label() {
    const put = (k, x, y, a = 'start') => { const e = tag[k]; e.setAttribute('x', x.toFixed(1)); e.setAttribute('y', y.toFixed(1)); e.setAttribute('text-anchor', a) }, o = S.orbit, v = S.view, d = S.dusk, rx = ORBIT * o.u, ry = rx * sin(o.e * rad) , sx = min(W - 20, o.x + rx + 12), y = o.y - ry * .93;
    v.r < 110 && wide ? put('here', v.x + v.r + 14, v.y + 5) : put('here', left, v.y - v.r * .84); wide ? put('pole', o.x - rx * .56, y, 'end') : put('pole', left, y); put('sun', sx, y, 'end'); tag.ray.setAttribute('d', [14, 21, 28].map(k => `M${sx - 40} ${y + k}h40`).join(''));
    const big = disc(S.land), low = q => d.y + big - sqrt(big * big - q * q) + 27; put('six', left, BAR + 34); put('south', d.x, low(0), 'middle'); for (const [k, i] of [['east', -1], ['west', 1]]) put(k, d.x + i * d.r * d.k, low(d.r * d.k), 'middle');      /* 地平線有一點彎，兩端的字跟著低一點 */
    /* 沿著弧線往外（正）或往內（負）離開 off 像素的一點，e 是和太陽差幾度 */
    const spot = (e, off) => { const c = cos(e * rad), s = sin(e * rad), nx = c, ny = s * d.k, l = hypot(nx, ny); return [d.x + d.r * d.k * c + nx / l * off, d.y - d.r * s - ny / l * off] }, day = i => 90 - (5 - i) * STEP, off = d.m + 9, [x1, y1] = spot(day(0), -d.m - 20), [x2, y2] = spot(90, -d.m - 13), [x3, y3] = spot(day(2.5), off + 8);
    put('d3', x1, y1 + 5, 'middle'); put('d8', x2, y2 + 5, 'middle'); put('deg', x3, y3 + 2);
    const line = []; for (let i = 0; i <= 12; i++) line.push(spot(day(2 + i / 12), off)); tag.arc.setAttribute('d', 'M' + [spot(day(2), off - 5), ...line, spot(day(3), off - 5)].map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'));
  }
  const fade = (e, v) => { v = v < .01 ? 0 : +v.toFixed(3); if (e.on === v) return; e.on = v; e.style.opacity = v; e.style.visibility = v ? 'visible' : 'hidden' };

  const slow = k => k - .8 * sin(2 * PI * k) / (2 * PI);      /* 走到新月、上弦、滿月、下弦時慢下來 */
  const STEP = 360 / 29.5, ORBIT = 3.62;                      /* 月球一天和太陽拉開幾度；俯視圖的軌道半徑（示意） */
  /* 從 a 飛到 b。z：縮放走到哪，q：其他的走到哪。limb：讓地球的上緣（不是球心）走直線，落到地平線時才接得起來 */
  const fly = (a, b, z, q = z, limb) => { const o = {}; for (const k in a) o[k] = k === 'f' || k === 'u' ? geo(a[k], b[k], z) : mix(a[k], b[k], q); if (limb) o.y = mix(a.y - disc(a), b.y - disc(b), q) + disc(o); return o };
  function flight(p) {
    if (p < .10) { const k = 1.3 ** (1 - ramp(p, 0, .10)), o = { ...S.face }; o.f *= k; o.u *= k; o.y += S.face.u * .30 * (1 - k); o.x += S.face.u * .05 * (1 - k); return o }      /* 開場從南邊的環形山慢慢往後退，看到整個月亮 */
    if (p < .16) { const o = fly(S.face, S.orbit, ramp(p, .105, .16), ramp(p, .115, .16)); o.e = mix(0, S.orbit.e, ramp(p, .105, .158)); return o }
    if (p < .55) return fly(S.orbit, S.land, ramp(p, .46, .508), ramp(p, .46, .503), true);
    if (p < .69) return fly(S.land, S.sun, ramp(p, .61, .65), ramp(p, .61, .65), true);
    if (p < .80) return fly(S.sun, S.tilt, ramp(p, .735, .77));
    const o = fly(S.tilt, S.red, ramp(p, .852, .89), ramp(p, .845, .885)); o.a = 90 * ramp(p, .845, .878); o.e = mix(S.tilt.e, 0, ramp(p, .845, .885)) + 26 * ramp(p, .845, .868) * (1 - ramp(p, .866, .888)); return o;
  }

  function world(p, s) {
    const th = p < .425 ? 90 * slow(clamp((p - .185) / .08, -1, 3)) : key(p, [.425, 270], [.51, 450 - 5 * STEP], [.612, 450], [.622, 708], [.735, 725], [.765, 720], [.845, 720], [.88, 880]);
    let RO = key(p, [.10, 5], [.16, ORBIT], [.605, ORBIT], [.62, 3], [.735, 3], [.77, 4.3], [.845, 4.3], [.88, 3.4]), RM = key(p, [.10, .27], [.16, .33], [.605, .33], [.62, .27]), O = [0, 0, 0], flat = 1;
    /* 落下時，軌道在畫面上只放大一點點，圓心從地心移到地平線上的觀察者；手機的畫面窄，弧線左右縮一點，東南西才都看得到 */
    if (p > .46 && p < .617) { const l = ramp(p, .46, .503), a = mix(ORBIT * S.orbit.u, S.dusk.r, l); O = [0, 1 - S.orbit.u * (1 - l) / s.u, 0]; RO = a / s.u; RM = .33 * S.orbit.u / s.u; flat = mix(ORBIT * S.orbit.u, S.dusk.r * S.dusk.k, l) / a }
    /* 白道面真正只斜 5°，照畫的話影子差多少看不出來，所以斜了 19.5°（畫面上有註明） */
    const tilt = key(p, [.735, 0], [.77, 19.5], [.845, 19.5], [.88, 0]) * rad, psi = key(p, [.782, 180], [.828, 0]) * rad, n = [sin(tilt) * cos(psi), sin(tilt) * sin(psi), cos(tilt)];
    /* 月球在傾斜的軌道面上：先走到方位 θ，再補上那裡的高度。日食那一幕抬高一點，影子才會落在北半球，由西往東掃 */
    const x = cos(th * rad), y = sin(th * rad), z = -(n[0] * x + n[1] * y) / n[2], r = hypot(x, y, z), lift = .4 * ramp(p, .61, .625) * (1 - ramp(p, .735, .765)); let m = [x * flat, y, z].map((v, i) => v / r * RO + O[i]); m[2] += lift;
    /* 月食：月球由右往左（往東）走進地影，所以左緣先暗。Y、h 是離影子中心多遠，以月球半徑為單位；本影的半徑是 2.7，離中心不到 1.7 就整個進去了 */
    if (p > .84) { const k = ramp(p, .85, .882), Y = .27 * mix(4.3, 1.2, 1 - (1 - clamp((p - .885) / .1)) ** 1.6), h = .27 * .78, b = [-sqrt(RO * RO - Y * Y - h * h), Y, h]; m = m.map((v, i) => mix(v, b[i], k)) }
    return { th, RO, RM, O, n, m, flat };
  }

  let g;
  function camera(s, w) {
    const ce = cos(s.e * rad), se = sin(s.e * rad), ca = cos(s.a * rad), sa = sin(s.a * rad), D = s.f / s.u, r = [ca, sa, 0], u = [-sa * se, ca * se, ce], f = [-sa * ce, ca * ce, -se], C = w.m.map((v, i) => v * s.t - f[i] * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return { C, B: [...r, ...u, ...f], at(P) { const v = P.map((x, i) => x - C[i]), z = dot(v, f); return [s.x + s.f * dot(v, r) / z, s.y - s.f * dot(v, u) / z, s.f / z] } };
  }
  let born = 0;      /* 月面的起伏是什麼時候算好的；算好時人已經在看，就花半秒淡進來 */
  function draw(p) {
    const s = flight(p), w = world(p, s), c = camera(s, w), h = v => v / H, th = w.th * rad, eve = (d => floor(d) + ramp(d % 1, .12, .88))(clamp((p - .516) / .052) * 5);
    const sky = ramp(p, .468, .503) * (1 - ramp(p, .61, .637)), on = p > .462 && p < .63, gone = 1 - ramp(p, .604, .616);
    const map = 1 - ramp(p, .455, .47), solid = ramp(p, .645, .66) * (1 - ramp(p, .845, .858)), quit = 1 - ramp(p, .584, .598);      /* 黃昏的標籤要在字幕往上收之前先退場 */
    fade(note, max(ramp(p, .145, .16) * map, solid)); fade(set.orbit, ramp(p, .155, .172) * map); fade(set.dusk, ramp(p, .503, .515) * quit); fade(set.first, ramp(p, .514, .522) * quit); fade(set.step, ramp(eve, 3, 3.5) * quit); fade(set.last, ramp(eve, 4.7, 5) * quit);
    if (!g) return; const ready = !born ? 0 : Solunar.still.matches ? 1 : clamp((performance.now() - born) / 500); if (born && ready < 1) me.redraw();
    /* 月球的正面平常朝著地球；開場和結尾朝著鏡頭 */
    const face = p < .17 ? key(p, [.118, -90], [.165, -180]) * rad : p > .85 ? 0 : Math.atan2(w.O[1] - w.m[1], w.O[0] - w.m[0]);
    /* 黃昏的月亮：每一晚留一顆；第 7 顆是正在走的，從軌道上接過來，陽光的方向從俯視慢慢轉成我們看到的樣子：亮的那一側朝著剛下山的太陽 */
    const K = [], J = [], a = c.at(w.m), X = S.dusk;
    for (let i = 0; i < 7; i++) {
      const cur = i === 6, day = cur ? eve : i, land = cur ? ramp(p, .47, .514) : 1, t = cur && p < .516 ? th : (90 - (5 - day) * STEP) * rad, pos = cur && p < .516 ? a : [X.x + X.r * X.k * cos(t), X.y - X.r * sin(t)], r = cur ? mix(w.RM * a[2], X.m, land) : X.m;
      const al = !on ? 0 : cur ? ramp(p, .462, .466) * gone : i > eve + .02 || p < .514 ? 0 : gone, lx = mix(1, sin(t), land), lz = mix(0, -cos(t), land), l = hypot(lx, lz), q = -Math.atan2(cos(t), X.k * sin(t)) * land;
      K.push(h(pos[0]), 1 - h(pos[1]), h(r), al); J.push(lx / l, lz / l, cos(q), sin(q));
    }
    const orb = ramp(p, .13, .165) * (1 - ramp(p, .46, .50)), arc = ramp(p, .47, .505) * (1 - ramp(p, .598, .61)), tip = ramp(p, .745, .77) * (1 - ramp(p, .845, .86)), hide = p > .464 && p < .622;
    /* 地球自轉：數字是臺灣在哪個方位（太陽在 0°，傍晚 6 點是 90°）。一直往前轉，日食那一幕剛好轉到非洲：影子落在沒有雲的沙漠上最清楚 */
    const spin = (key(p, [0, 60], [.46, 330], [.505, 450], [.64, 446], [.735, 455], [.845, 480], [.89, 520]) - 121) * rad, beat = beats.findIndex((b, i) => p < at[i][1] + .012), top = 1 - h(tops[beat < 0 ? beats.length - 1 : beat]);
    g.set({
      V: [h(s.x), 1 - h(s.y), h(s.f), key(p, [0, 1.5], [.89, 1.5], [.905, 1.8], [.95, 1.8], [.985, 1.5])], C: c.C, B: c.B, M: [...w.m, hide ? 1e-5 : w.RM], F: [cos(face), sin(face), 0], Q: w.n, U: w.O,
      O: [w.RO, .10 * orb + .045 * arc + .13 * tip, .55 * orb + .16 * arc + .30 * tip, .6], P: [h(S.view.x), 1 - h(S.view.y), h(S.view.r), ramp(p, .15, .175) * (1 - ramp(p, .455, .475))], PL: [sin(th), 0, -cos(th)],
      E: [spin, p < .105 || p > .895 ? 0 : 1 - ramp(p, .885, .895), (1 - .95 * sky) * key(p, [.95, 1], [.99, 2.2]), orb], D: [sky, h(disc(s)), mix(.10, .62, sky), h(X.x + X.r * X.k * 1.04)], X: [wide ? h(right) : 9, top, 1 - h(S.orbit.y), 0],
      Z: [ramp(p, .63, .655) * (1 - ramp(p, .845, .866)), key(p, [.735, .084], [.77, .035]), .27 / w.RO, key(p, [.952, 0], [.986, 1])], G: [ready * key(p, [.85, .9], [.885, .2]), ramp(p, .85, .87), 1 / w.flat, key(p, [.735, 1.15], [.77, .5])], K, J
    }).draw(0);
  }
  /* 月面照片放進 1024 見方的畫布才能做縮圖（mipmap）；先墊一張放大一點的，邊緣縮小時才不會混進透明的黑。只做一次 */
  let face; const prepare = () => face ??= new Promise(ok => { const i = new Image(); i.onload = () => { const [c, x] = canvas(N); x.fillStyle = '#8c8a86'; x.fillRect(0, 0, N, N); x.drawImage(i, -24, -24, N + 48, N + 48); x.drawImage(i, 0, 0, N, N); ok([c, relief(c)]) }; i.src = Solunar.asset('moon.webp') });
  const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (!g) return false; g.onload = () => me.redraw();
      g.texture('dust', dust(), { wrap: true }); g.texture('earth', Solunar.asset('earth.webp'), { mip: true, wrap: true });
      prepare().then(async ([c, r]) => { g.texture('moon', c, { mip: true }); const m = await r; born = performance.now(); g.texture('relief', m, { mip: true }) });
    },
    frame(p) { if (pin.clientWidth !== W || pin.clientHeight !== H) measure(); draw(p) }
  });
  /* 起伏要算零點幾秒，比場景早兩個畫面開始算，捲到時月面才不會還是平的。從電腦直接打開時讀不到圖片的內容，也不會有 WebGL，就不算 */
  if (me && self.WebGLRenderingContext && self.origin !== 'null' && location.protocol !== 'file:') { const early = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { early.disconnect(); prepare() } }, { rootMargin: '200% 0px' }); early.observe(el) }
});
/* 再往外看：四張圖，看到哪一格，哪一格就自己播一次。陽光在路上、太陽風繞過地球、金星離開太陽最遠到 47°、金星碰到月亮的暗緣 */
Solunar.add(() => {
  const el = document.querySelector('.bento'); if (!el) return;
  const { ramp, play } = Solunar, venus = el.querySelector('.bento-vg'), [cx, cy, ex, ey] = venus.dataset.c.split(' ').map(Number);
  const orbit = v => { const t = .22 + .78 * v; venus.setAttribute('transform', `translate(${(2 * t * (1 - t) * cx + t * t * ex).toFixed(2)} ${(2 * t * (1 - t) * cy + t * t * ey).toFixed(2)})`); return t };      /* 沿著黃道那條二次曲線 */
  for (const [s, T, f] of [['.bento-sec', 5, q => q],      /* 光走得一樣快，所以是等速 */
    ['.bento-mag', 5, q => q], ['.bento-ven', 4.5, q => orbit(ramp(q, 0, 1))], ['.bento-occ', 5, q => ramp(q, 0, 1)]]) { const e = el.querySelector(s); play(e, T, q => e.style.setProperty('--bento-q', f(q).toFixed(4)), .5) }
});
/* 宇宙：一點星光拆成光譜，暗線往紅端移，四個光譜收回成四個星系，鏡頭進到星系之間，看它們彼此遠離；
   時間倒轉，全部擠在一起變成光；第一道光冷卻，剩下整片天空的微波背景輻射。

   貫穿全部的一組數字：四個主角排成一直線，間隔相等，離我們 0、1、2、3 倍遠（第 0 個就是我們）。
   紅移量、遠離的速度都和距離成正比，所以暗線的移動量和拖在後面的光也是 0、1、2、3 倍。

   一張畫布畫兩層：底下是共用工具的片段著色器（光譜、光、背景輻射），上面是自己的小程式（星系和拖光）。
   座標一律是 CSS 像素，y 向下；標示是一般的元素，用同一組座標放上去。 */
Solunar.add(() => {
  const el = document.querySelector('.cosmos'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const pin = $('.pin'), safe = $('.safe'), canvas = $('canvas'), art = $('.cosmos-art'), gauge = $('.cosmos-gauge'), beats = $$('.beat'), F = {}; $$('[data-f]').forEach(e => F[e.dataset.f] = e);
  const WIDE = matchMedia('(min-aspect-ratio:11/10) and (min-width:40rem)');

  const LINES = [410, 434, 486, 656], Z = .03, L0 = 384, L1 = 750;      /* 氫的四條吸收線（奈米）；每 1 倍距離的紅移；光譜畫出的範圍，左短波、右長波 */
  /* 宇宙的大小隨年齡怎麼變（現在是 1）：物質占 31%、暗能量占 69% 的平坦宇宙。t 是億年；when 反過來，由大小算年齡 */
  const SH = Math.sinh(1.187), size = t => (Math.sinh(1.187 * t / 138) / SH) ** (2 / 3), when = a => 138 / 1.187 * Math.asinh(a ** 1.5 * SH);

  /* ---------- 底層：光譜、光、背景輻射 ---------- */
  const FRAG = `
uniform vec4 A[4],B[4],map,lum,pal;uniform vec3 star;uniform float K;uniform sampler2D sky;
/* A：384 奈米的位置、每奈米幾像素、中心高度、半高　B：波長被拉長幾倍、亮度、暗線多深、完全散開時每奈米幾像素
   star：位置、亮度　map：整片天空的中心、半寬、邊緣多柔　lum：光的強度、往外散開的範圍（像素）、斑紋多明顯、冷卻後的底色　pal：綠、藍跟著光的強度怎麼變　K：一個 CSS 像素有幾個畫布像素 */
const vec2 N=vec2(1024.,512.);
float lobe(float x,float m,float s,float a,float b){float v=s*s+b*b;x-=m;return a*s/sqrt(v)*exp(-.5*x*x/v);}
/* 單色光的顏色，拆成幾個高斯函數。b 是模糊的程度（奈米）：光還沒散開時每個像素混著所有波長，加起來是白的 */
vec3 hue(float l,float b){vec3 c=vec3(lobe(l,597.,28.,.685,b)+lobe(l,657.,33.,.237,b)+lobe(l,579.,52.,.031,b)+lobe(l,425.,18.,.024,b),lobe(l,558.,46.,.322,b)-lobe(l,600.,32.,.115,b)+lobe(l,486.,18.,.022,b),lobe(l,455.,23.,.322,b)+lobe(l,472.,26.,.171,b)+lobe(l,414.,12.,.044,b)+lobe(l,544.,71.,.014,b));
  return c*mix(vec3(1.),vec3(.70,1.52,1.24),smoothstep(25.,160.,b));}
void main(){
  vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K;vec3 c=vec3(0.);
  if(map.z>1.){                                        /* 整片天空攤成一個橢圓；放得很大時，就是充滿畫面的光 */
    vec2 o=q-map.xy,m=o/map.z;float e=sqrt(m.x*m.x+4.*m.y*m.y),a=smoothstep(0.,max(map.w,2./(map.z*K)),1.-e);
    if(a>0.){
      vec2 u=(vec2(m.x,-m.y*2.)*.5+.5)*N+.5,f=fract(u);if(map.z*K>700.)u=floor(u)+f*f*(3.-2.*f);      /* 放大時把貼圖的格子抹平 */
      float t=texture2D(sky,(u-.5)/N).r,r=length(o)/lum.y,I=lum.x*exp(-2.13*(sqrt(1.+r*r)-1.)+lum.z*(t-.5))*a*a;
      c+=vec3(I,pal.x*pow(I,pal.y),pal.z*pow(I,pal.w));
      if(lum.w>.002){vec3 g=mix(vec3(.004,.005,.007),vec3(.036,.035,.036),smoothstep(.12,.47,t))*mix(vec3(1.,.6,.4),vec3(1.),lum.w);g=mix(g,vec3(.27,.165,.066),smoothstep(.44,.73,t));g=mix(g,vec3(1.35,.80,.30),smoothstep(.67,.95,t));c+=g*lum.w*a*(1.-.42*e*e*e*e);}}
  }
  for(int i=0;i<4;i++){vec4 a=A[i],b=B[i];if(b.y<.002)continue;float d=abs(q.y-a.z)-a.w;if(d>130.)continue;
    float s=max(a.y,.0015),l=384.+(q.x-a.x)/s,bl=1.35/s,w=sqrt(pow(1.0/s+.12,2.)+bl*bl*.3),dark=1.;
    for(int k=0;k<4;k++){float x=(l-(k==0?410.:k==1?434.:k==2?486.:656.)*b.x)/w;dark*=1.-b.z*(.93*exp(-.5*x*x)+.12*exp(-.04*x*x));}
    float e=d<0.?1.:exp(-d*d/3.6),z=clamp(1.+d/max(a.w,1.),0.,1.),x0=l/b.x;z*=z;z*=z;
    float grain=1.+b.z*(.13*(noise(vec2(x0*.27,2.5))-.5)+.10*smoothstep(1.2,3.,s)*(noise(vec2(x0*.8,7.5))-.5))+.07*(noise(vec2(q.y*.8,float(i)*7.+.5))-.5);      /* 照片裡的細紋：直的跟著波長走，橫的是狹縫上的灰塵 */
    if(e>.002)c+=hue(l,bl)*dark*b.y*b.w/s*e*grain*(1.-.12*z*z*smoothstep(4.,14.,a.w));
    c+=hue(l,sqrt(bl*bl+1600.+480./(s*s)))*b.y*b.w/s*mix(.045,.005,b.z)*exp(-max(d,0.)/17.)*smoothstep(.02,.35,s/b.w);}
  if(star.z>.002){vec2 o=abs(q-star.xy);float r=length(o);c+=vec3(1.,.96,.90)*star.z*(9.*exp(-r*r*.40)+.26*exp(-r/4.5)+.016*exp(-r/26.)+.55*(exp(-o.x*1.9-o.y/17.)+exp(-o.y*1.9-o.x/17.)));}
  gl_FragColor=vec4(film(c,gl_FragCoord.xy),1.);}`;

  /* ---------- 星系：開場前先畫好 20 張，之後只是貼圖 ----------
     每一張都是一個有厚度的盤：沿著視線一層一層穿過去，老星偏黃、旋臂上的新星偏藍，盤面上的塵埃擋住後面的光。 */
  const TILE = `
precision highp float;varying vec2 v;uniform vec4 P,Q,S,D;
/* P：傾角的 cos、sin、亂數、種類  Q：旋臂數、纏得多緊、對比、顆粒  S：盤的大小、核球大小、核球亮度、棒長  D：塵埃、老星、新星、曝光 */
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s/.94;}
/* 一格最多一個圓圓的亮點（星團、電離氫），位置和亮度都亂數 */
float dots(vec2 p,float k,float few){vec2 i=floor(p),o=.25+.5*vec2(hash(i+1.7),hash(i+8.3)),d=p-i-o;float h=hash(i+4.1);return h<few?0.:exp(-dot(d,d)*k*(1.6-h))*pow((h-few)/(1.-few),2.);}
float sd;
/* 把旋轉解開：旋臂變成直的，在這個座標裡取雜訊，雲氣就會順著旋臂拉長 */
vec2 unwind(vec2 q){float b=max(S.w,.05),a=Q.y*log(max(length(q),b)/b),c=cos(a),s=sin(a);return mat2(c,-s,s,c)*q;}
/* 盤面上一點的樣子：x 旋臂（老星）y 新星 z 塵埃 */
vec3 disc(vec2 q,vec2 u,float f){float ph=Q.x*atan(u.y,u.x)+(noise(u*3.1+sd)-.5)*3.2+(noise(q*5.3+sd+7.)-.5)*1.9*Q.w,c=.5+.5*cos(ph),gap=smoothstep(.18,.62,noise(u*2.3+sd+20.));
  return vec3(mix(1.,pow(c,1.5)*1.7*(.45+.55*gap)+.3*pow(.5+.5*cos(2.*ph+1.3),3.),Q.z),pow(c,2.4)*(.25+.75*gap)+.20*pow(.5+.5*cos(3.*ph+.6),2.)*f,pow(.5+.5*cos(ph+1.05),4.5));}
void main(){
  vec2 p=v;float ci=P.x,si=P.y,r2=length(p);sd=P.z*17.3;vec3 L=vec3(0.);
  if(P.w<.5){
    float hz=.032,b=S.w,s0=-p.y*si/max(ci,.02),w=min(3.2*hz/max(ci,.02),1.05),a0=max(s0-w,-1.05),a1=min(s0+w,1.05),ds=(a1-a0)/24.,face=smoothstep(.10,.30,ci);
    float rb=length(vec2(p.x,p.y/mix(.74,1.,ci)))/S.y,bl=S.z*(exp(-pow(rb,.66)*3.3)*3.2+exp(-rb*rb*26.)*1.5)*pow(max(0.,1.-r2*r2),2.),front=.5+.5*clamp(-s0/(S.y*1.1),-1.,1.);vec3 T=vec3(1.),B=vec3(1.,.69,.36)*bl;
    vec2 m=vec2(p.x,p.y/max(ci,.2)),mu=unwind(m);      /* 細節只在盤面上取一次：星團、電離氫、細塵埃 */
    float f1=mix(.5,fbm(mu*6.5+sd*1.3),face),f2=mix(.5,fbm(m*12.+sd),face),kn=(dots(m*24.+sd,26.,.62)*2.6+dots(m.yx*39.+sd+3.,22.,.5)*1.6)*2.4*face*Q.w,hii=dots(m*19.+sd+31.,30.,.80)*3.*face*Q.w,rid=pow(1.-abs(2.*fbm(mu*8.+sd+4.)-1.),6.)*face;
    if(ds>0.)for(int i=0;i<24;i++){
      float s=a1-(float(i)+.5)*ds;vec3 q=vec3(p.x,p.y*ci-s*si,p.y*si+s*ci);float r=length(q.xy),az=abs(q.z);if(r>1.)continue;
      vec3 k=disc(q.xy,unwind(q.xy),f1);float in_=smoothstep(b*.6,b*1.1+.06,r),edge=smoothstep(1.,.42,r+.22*(f1-.5));
      float old=exp(-r/S.x)*(.30+.70*k.x)*exp(-az/hz)*D.y,yng=exp(-r/(S.x*1.32))*k.y*(.30+1.9*pow(f1*1.25,2.6))*exp(-az/(hz*.55))*D.z*in_;
      if(b>.06){vec2 e=vec2(q.x/b,q.y/(b*.27));old+=.95*exp(-pow(dot(e,e),1.15)*1.5)*exp(-az/(hz*1.3))*D.y;}
      float dl=(k.z*1.5+.55*rid+.13)*(.25+1.35*f2)*exp(-r/(S.x*1.8))*smoothstep(.02,.14,r)*exp(-az*az/(hz*hz*.12))*D.x;
      L+=T*(vec3(1.,.74,.46)*old+vec3(.30,.55,1.)*yng*1.25+vec3(.66,.82,1.)*kn*yng+vec3(1.,.25,.36)*hii*yng)*edge*ds/hz*.5;T*=exp(-vec3(.50,.82,1.25)*dl*edge*ds/hz*3.6);}
    L+=B*(front+(1.-front)*T);
  }else if(P.w<1.5){float r=length(vec2(p.x,p.y/ci))/S.x,e=exp(-7.1*pow(r+.003,.25))*pow(max(0.,1.-r2*r2),2.);L=mix(vec3(1.,.77,.49),vec3(1.,.66,.38),smoothstep(0.,1.6,r))*e*S.z*46.;      /* 橢圓星系：光滑，越往外越暗 */
  }else{vec2 q=vec2(p.x,p.y/ci),w=q+.16*(vec2(fbm(q*3.+sd),fbm(q*3.+sd+5.))-.5);float r=length(w-vec2(.08,.03))/S.x,f=fbm(w*4.6+sd);      /* 不規則星系：一團一團的新星 */
    L=(vec3(1.,.80,.58)*.55+vec3(.34,.60,1.)*3.4*pow(f*1.25,3.4)+vec3(.7,.86,1.)*(dots(w*15.+sd,22.,.4)*3.+dots(w.yx*31.+sd,20.,.35)*2.)*f+vec3(1.,.28,.40)*dots(w*13.+sd+9.,26.,.66)*2.*f)*exp(-r*r*1.6)*S.z;}
  L*=D.w*smoothstep(1.,.70,r2);gl_FragColor=vec4(pow(1.-exp(-L),vec3(.4545)),1.);}`;
  /* 背景輻射的斑紋：在球面上疊幾層大小不同的起伏，再用摩爾魏特投影攤平。實際的溫差只有約十萬分之一，這裡把對比放大 */
  const MAP = `
precision highp float;varying vec2 v;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float side(vec3 i,vec3 f){vec2 a=i.xy+i.z*vec2(37.,17.);float u=hash(a)*2.-1.,t=hash(a+71.3)*6.28318,s=sqrt(1.-u*u);return dot(vec3(s*cos(t),s*sin(t),u),f);}
float wave(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);vec2 o=vec2(0.,1.);
  return mix(mix(mix(side(i,f),side(i+o.yxx,f-o.yxx),u.x),mix(side(i+o.xyx,f-o.xyx),side(i+o.yyx,f-o.yyx),u.x),u.y),mix(mix(side(i+o.xxy,f-o.xxy),side(i+o.yxy,f-o.yxy),u.x),mix(side(i+o.xyy,f-o.xyy),side(i+1.,f-1.),u.x),u.y),u.z);}
void main(){float e=dot(v,v),s=0.;if(e<1.){float th=asin(v.y),la=asin(clamp((2.*th+sin(2.*th))/3.14159265,-1.,1.)),lo=3.14159265*v.x/max(cos(th),.001);vec3 n=vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la))*2.3+vec3(11.7,9.2,14.4);
  for(int i=0;i<6;i++){s+=(i==0?.55:i==1?.50:i==2?.64:i==3?.88:i==4?.92:.42)*wave(n);n=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60)*n*2.03+3.1;}}
  gl_FragColor=vec4(vec3(.5+s*.62),1.);}`;
  /* 前 16 張小的（256），後 4 張是主角（512）：我們的棒旋星系、距離 1、2、3 */
  const TILES = [
    [.93, 2, 0, 2, 2.7, .90, 1.2, .24, .13, 1, .05, 1, .75, 2.2, 1.6], [.55, 3, 0, 2, 3.2, .85, 1.1, .24, .16, 1.1, .05, 1.1, .8, 1.9, 1.4], [.32, 4, 0, 2, 3.6, .8, 1, .25, .17, 1.1, .05, 1.3, .85, 1.7, 1.1], [.08, 5, 0, 2, 3.8, .6, .8, .26, .19, 1.3, .05, 1.6, .9, 1.1, .62],
    [.70, 6, 0, 3, 2.6, .7, 1.3, .26, .10, .7, .05, .9, .6, 2.3, 1.6], [.75, 7, 1, 0, 0, 0, 0, .34, 0, 1, 0, 0, 0, 0, 1], [.62, 8, 2, 0, 0, 0, 0, .40, 0, .8, 0, 0, 0, 0, 1.3], [.64, 9, 0, 5, 2.3, .45, 1.6, .25, .12, .9, .05, .8, .7, 2, 1.6],
    [.44, 10, 0, 2, 4.4, .75, 1, .22, .2, 1.3, .05, 1.2, 1, 1.2, 1.2], [.88, 11, 0, 2, 2.2, .95, 1.2, .25, .11, .9, .16, 1, .65, 2.4, 1.6], [.18, 12, 0, 2, 3.4, .7, 1, .27, .15, 1.1, .05, 1.5, .8, 1.6, .85], [.95, 13, 1, 0, 0, 0, 0, .26, 0, 1.1, 0, 0, 0, 0, 1],
    [.78, 14, 0, 2, 3.9, .8, .9, .22, .17, 1.2, .14, 1.1, .9, 1.5, 1.4], [.24, 15, 0, 3, 2.8, .7, 1.2, .27, .11, .8, .05, 1.3, .7, 2.1, 1], [.50, 16, 1, 0, 0, 0, 0, .30, 0, 1, 0, 0, 0, 0, 1], [.66, 17, 0, 2, 3, .6, 1.1, .20, .22, 1.4, .05, .7, 1, 1, 1.3],
    [.80, 1, 0, 2, 3.3, .85, 1, .23, .15, 1, .21, 1, .8, 2, 1.5], [.52, 23, 0, 2, 3, .88, 1.1, .24, .15, 1.1, .05, 1.1, .8, 2, 1.45], [.86, 22, 0, 2, 2.6, .92, 1.2, .25, .13, 1, .05, 1, .7, 2.3, 1.6], [.36, 24, 0, 2, 3.4, .8, 1, .25, .16, 1.1, .05, 1.3, .85, 1.8, 1.15]
  ];

  /* ---------- 上層：貼星系、拖光 ----------
     a：在宇宙裡的位置（一直跟著空間膨脹的座標，主角在 x 軸的 0、1、2、3）　b：大小、哪一張圖、轉幾度、亮度　d：偏暖、亂數、四角 */
  const SKY = `
attribute vec3 a;attribute vec4 b,d;uniform vec4 V,Y,N,G,H[4],J[4],Q[6];uniform vec3 C;uniform mat3 M;uniform vec2 S,A;uniform float trail,warm;varying vec4 uv;varying vec3 col;
/* V：C 在畫面上的位置、1 單位幾像素、鏡頭多遠　A：宇宙現在、和拖光尾端那時的大小　C：站在哪裡看
   Y、N：字幕（下）和計數（上）要保持黑暗的範圍：右緣、上緣或下緣、漸層多寬、多暗　G：星系的亮度、縮到幾倍大、主角的拖光、其他的拖光　H：主角的位置、大小、亮度　J：主角拖光的頭尾　Q：六個標示的中心、半寬、半高，星系和拖光都避開 */
vec3 put(float s){vec3 q=M*(a-C)*s;float w=(V.w-q.z)/V.w;return vec3(V.xy+q.xy*V.z/max(w,.04),w);}
/* 從 h 到 t 的線，走到幾分之幾會碰到角落留給字的那一塊（兩個座標都小於 0 的地方） */
float meet(vec2 h,vec2 t){float x=h.x<0.?0.:t.x<0.?h.x/(h.x-t.x):1.,y=h.y<0.?0.:t.y<0.?h.y/(h.y-t.y):1.;return max(x,y);}
void main(){
  vec2 k=d.zw,p,h,t;float r,on=b.w,w=1.,wd;bool hero=b.x<0.;vec3 tint=mix(vec3(.86,.94,1.10),vec3(1.10,.96,.80),d.x)*mix(vec3(1.),vec3(1.,.90,.70),warm);
  if(hero){int i=int(a.x+.5);p=H[i].xy;r=H[i].z;on=H[i].w;tint=vec3(1.);h=J[i].xy;t=J[i].zw;wd=1.3;}
  else{vec3 s=put(A.x),e=put(A.y);p=s.xy;w=s.z;r=b.x*G.y*V.z/max(w,.04)*.5;on*=G.x*smoothstep(.18,.5,w)*(.12+.88/(1.+.09*w*w));h=p;t=mix(h,e.xy,mix(1.,meet(vec2(h.x-Y.x,Y.y-h.y),vec2(e.x-Y.x,Y.y-e.y)),Y.w)*mix(1.,meet(h-N.xy,e.xy-N.xy),N.w));wd=.55;
    on*=(1.-Y.w*(1.-smoothstep(0.,Y.z,length(max(vec2(p.x-Y.x,Y.y-p.y),0.)))))*(1.-N.w*(1.-smoothstep(0.,N.z,length(max(p-N.xy,0.)))));
    for(int i=0;i<6;i++)on*=smoothstep(.7,1.2,length((p-Q[i].xy)/(Q[i].zw+(Q[i].z>1.?r*.7:0.))));}
  if(r<1.1){on*=r*r/1.21;r=1.1;}
  if(trail>.5){vec2 g=t-h;float l=length(g);if(hero)on*=G.z;else on*=G.w*step(d.y,.7)*smoothstep(3.,16.,l)*smoothstep(5.,1.4,w);
    g/=max(l,.01);p=mix(h,t,k.y*.5+.5)+vec2(-g.y,g.x)*k.x*(wd+.9);uv=vec4(0.,0.,k.x,k.y*.5+.5);tint=hero?vec3(1.,.70,.30):mix(vec3(.80,.88,1.),vec3(1.,.88,.66),warm);
  }else{float c=cos(b.z),s=sin(b.z);p+=mat2(c,s,-s,c)*k*r;float i=b.y;vec4 f=i<15.5?vec4((mod(i,4.)+.5)/8.,(floor(i/4.)+.5)/4.,.0625,.125):vec4(.5+(mod(i,2.)+.5)/4.,(floor((i-16.)/2.)+.5)/2.,.125,.25);uv=vec4(f.xy+k*f.zw*.985,k);}
  col=tint*on;gl_Position=on<.003||w<.18?vec4(2.,2.,0.,1.):vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0.,1.);}`;
  const INK = `precision highp float;uniform sampler2D atlas;uniform float trail,px;uniform vec4 Q[6];uniform vec2 S;varying vec4 uv;varying vec3 col;
void main(){vec3 c;if(trail>.5){float e=1.-uv.z*uv.z;e*=e*pow(1.-uv.w,1.3);vec2 at=vec2(gl_FragCoord.x,S.y*px-gl_FragCoord.y)/px;for(int i=0;i<6;i++)e*=smoothstep(.7,1.,length((at-Q[i].xy)/Q[i].zw));c=vec3(e);}else c=texture2D(atlas,uv.xy).rgb;gl_FragColor=vec4(c*col,1.);}`;

  /* 星系散在哪裡：中間均勻，往外漸疏（時間倒轉時才會一直有星系從畫面外擠進來）。主角那條線附近留空 */
  let seed = 20; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 };
  function scatter() {
    const out = [], R1 = 8, R2 = 46, near = 260, all = 3100, push = (x, y, z, s, tile, an, lum, warm, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(k => out.push(x, y, z, s, tile, an, lum, warm, h, ...k));
    for (let n = 0; n < all;) {
      const r = n < near ? R1 * Math.cbrt(rnd()) : (R1 ** .8 + rnd() * (R2 ** .8 - R1 ** .8)) ** 1.25, c = rnd() * 2 - 1, f = rnd() * 6.2832, s = Math.sqrt(1 - c * c), x = r * s * Math.cos(f) + 1.2, y = r * s * Math.sin(f), z = r * c;
      if (x > -1 && x < 4 && z > -2.4 && Math.abs(y) < .5 + .4 * Math.abs(z)) continue;      /* 鏡頭會繞著這條線轉，所以前後都留 */
      const g = rnd(), big = .09 + .42 * g ** 3.4; push(x, y, z, big, Math.floor(rnd() * 16), rnd() * 6.2832, .42 + .58 * g + .1 * rnd(), rnd(), rnd()); n++;
    }
    for (let i = 0; i < 4; i++) push(i, 0, 0, -1, 16 + i, [.5, -.5, .9, -.35][i], 1, .5, 0);
    return { data: new Float32Array(out), n: all };
  }

  /* 和共用工具用同一個 WebGL 環境：畫完要把它的程式放回去。屬性 0 是它的，不去動 */
  function galaxies() {
    const g = canvas.getContext('webgl'), base = g.getParameter(g.CURRENT_PROGRAM), sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(x)); return x };
    const make = (v, f, at) => { const P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, v)); g.attachShader(P, sh(g.FRAGMENT_SHADER, f)); at.forEach((n, i) => g.bindAttribLocation(P, i + 1, n)); g.linkProgram(P); const U = {}; for (let i = g.getProgramParameter(P, g.ACTIVE_UNIFORMS) || 0; i--;) { const n = g.getActiveUniform(P, i).name; U[n.replace('[0]', '')] = g.getUniformLocation(P, n) } return { P, U } };
    const draw = make(SKY, INK, ['a', 'b', 'd']), { data, n } = scatter(), quad = new Uint16Array((n + 4) * 6); for (let i = 0; i < n + 4; i++) quad.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6);
    const vb = g.createBuffer(), ib = g.createBuffer(), W = 2048, H = 1024; g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, quad, g.STATIC_DRAW);
    const tex = g.createTexture(), sky = g.createTexture(); let ready = false;
    g.uniform1i(g.getUniformLocation(base, 'sky'), 1); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, sky); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); g.activeTexture(g.TEXTURE0);
    async function paint() {
      const VERT = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}', one = make(VERT, TILE, ['a']), map = make(VERT, MAP, ['a']), fb = g.createFramebuffer(), tri = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, tri); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
      const blank = (t, w, h) => { g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE) };
      /* 一次一塊，中間讓出時間，捲動才不會頓。每一塊畫完都把共用工具的狀態放回去 */
      const stamp = async (t, prog, x, y, w, h, set, strip) => {
        if (g.isContextLost()) return; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(x, y, w, h); g.useProgram(prog.P); g.bindBuffer(g.ARRAY_BUFFER, tri); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 0, 0);
        set?.((n, ...v) => g.uniform4f(prog.U[n], ...v)); if (strip) { g.enable(g.SCISSOR_TEST); g.scissor(...strip) } g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.useProgram(base); await new Promise(r => setTimeout(r, 12));
      };
      const mip = t => { g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR) };
      blank(tex, W, H);
      for (let i = 0; i < 20; i++) { const t = TILES[i], z = i < 16 ? 256 : 512; await stamp(tex, one, i < 16 ? i % 4 * 256 : 1024 + i % 2 * 512, i < 16 ? (i >> 2) * 256 : (i - 16 >> 1) * 512, z, z, u => { u('P', t[0], Math.sqrt(1 - t[0] * t[0]), t[1], t[2]); u('Q', ...t.slice(3, 7)); u('S', ...t.slice(7, 11)); u('D', ...t.slice(11)) }) }
      mip(tex); ready = true; me.redraw();
      g.activeTexture(g.TEXTURE1); blank(sky, 1024, 512); for (let k = 0; k < 4; k++) { await stamp(sky, map, 0, 0, 1024, 512, null, [0, k * 128, 1024, 128]); g.activeTexture(g.TEXTURE1) } mip(sky); g.activeTexture(g.TEXTURE0); me.redraw();
    }
    paint();
    const U = draw.U, V4 = ['V', 'Y', 'N', 'G', 'H', 'J', 'Q'], attr = (i, k, o) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, 44, o) }, go = (t, from, to) => { g.uniform1f(U.trail, t); g.drawElements(g.TRIANGLES, (to - from) * 6, g.UNSIGNED_SHORT, from * 12) };
    return s => {      /* 最多 4 次繪製：拖光、星系，主角的拖光、主角 */
      if (!ready) return false; if (s.G[0] < .003 && s.H[3] < .003 && s.H[7] < .003) return true; g.useProgram(draw.P); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR);      /* 濾色：光疊光，不會爆掉 */
      g.bindBuffer(g.ARRAY_BUFFER, vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); attr(1, 3, 0); attr(2, 4, 12); attr(3, 4, 28);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(U.atlas, 0); for (let i = 0; i < 7; i++) g.uniform4fv(U[V4[i]], s[V4[i]]); g.uniform3fv(U.C, s.C); g.uniform1f(U.warm, s.warm); g.uniform1f(U.px, floor.K); g.uniform2fv(U.A, s.A); g.uniform2fv(U.S, s.S); g.uniformMatrix3fv(U.M, false, s.M);
      if (s.G[0] > .003) { if (s.G[3] > .003) go(1, 0, n); go(0, 0, n) } if (s.G[2] > .003) go(1, n, n + 4); go(0, n, n + 4);
      g.disable(g.BLEND); g.useProgram(base); return true;
    };
  }

  /* ---------- 版面：手機上圖在字幕上面，寬螢幕圖在右邊 ---------- */
  const FAR = [[0, 1, 2, 3], [2, 1, 0, 1]];      /* 四個主角的距離，速度也是同一個數字（V = H₀ D）：站在我們這裡看、站在第三個星系看 */
  const ICON = [0, 1, .78, .60], SIZE = [.60, .48, .54, .46], tags = [F.t0, F.t1, F.t2, F.t3], cap6 = beats[5], tail6 = cap6.lastElementChild;      /* 主角的大小（光譜旁邊、星系之間） */
  let W = 0, H = 0, PH = 0, wide, L;
  /* 一句字幕的字，最右邊到哪裡 */
  const reach = b => { const r = document.createRange(); let x = 0; for (const e of b.children) { r.selectNodeContents(e); x = Math.max(x, r.getBoundingClientRect().right) } return x };
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; PH = pin.clientHeight; wide = WIDE.matches; const gut = beats[0].offsetLeft, top = Math.min(...beats.slice(1).map(b => b.offsetTop)), t = 48 + clamp(H * .03, 12, 34);
    const z = wide ? { l: W * .45, r: W - Math.max(gut, W / 2 - 640), t, b: H - clamp(H * .07, 14, 70) } : { l: gut, r: W - gut, t, b: top - clamp(H * .03, 12, 34) }, w = z.r - z.l, h = z.b - z.t;
    const pitch = Math.min(h / 4, 176), icon = clamp(w * .2, 58, 132), x0 = z.l + icon, s = (z.r - x0) / (L1 - L0), y0 = z.t + (h - pitch * 4) / 2 + pitch * .5, e = wide ? [.80, .60] : [.45, .893];
    /* U：1 倍距離幾像素。從我們看時膨脹到最遠（.85）、站在別的星系看時膨脹到 1，四個星系和標示都要留在畫面裡 */
    const cx = z.l + w * (wide ? .34 : .33), U = Math.min((W - 26 - F.t3.offsetWidth - 9 - cx) / (3 * .85 * e[0] + .143), (h - 16) / (3 * e[1] + .53), wide ? Math.max(200, W * .139) : 230), c1 = clamp(z.t + h * .52, 60 + (2 * e[1] + .3) * U, z.b - (e[1] + .23) * U);
    const C1 = [z.l + w * .5, c1], words = cap6.offsetLeft + 7 * parseFloat(getComputedStyle(cap6.firstElementChild).fontSize), fh = clamp(H * .078, 34, 78);
    L = { ...z, edge: gut, wide: F.long.offsetWidth, num: [gauge.offsetLeft + gauge.offsetWidth, gauge.offsetTop + gauge.offsetHeight], ring: U * .27, row: F.we.offsetHeight, tag: F.t1.offsetWidth, eye: F.eye.offsetWidth, w, h, pitch, icon, x0, s, y0, e, U, band: pitch * .25, gx: z.l + icon * .40, full: { x: wide ? -W * .015 : -12, s: (W + (wide ? W * .03 : 24)) / (L1 - L0), y: wide ? Math.max(fh + 94, Math.min(H * .36, beats[0].offsetTop - fh - 46)) : z.t + h * .42, h: fh }, C0: [cx, Math.max(z.t + U * .27 + 8, z.t + h * (wide ? .38 : .30))], C1, map: Math.min(w * .5, h * .92, wide ? C1[0] - words - 28 : W), top: wide ? H : top, sky: F.sky.offsetWidth,
      far: Math.hypot(Math.max(C1[0], W - C1[0]), Math.max(C1[1], PH - C1[1])), text: [Math.max(z.l - 20, reach(beats[2]) + 12, reach(beats[3]) + 12, reach(beats[4]) + 12), Math.min(beats[2].offsetTop, beats[3].offsetTop, beats[4].offsetTop) - 14], at: [clamp(C1[0], cap6.offsetLeft, words), cap6.offsetTop + 8], meter: { x: gauge.offsetLeft, y: gauge.offsetTop + GL.offsetHeight, h: gauge.offsetHeight - GL.offsetHeight, dw: GB.offsetWidth / GB.textContent.length } };
    art.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  /* 沒有變的就不寫，看不見的就不排版 */
  const say = (e, t) => { if (e.said !== t) e.textContent = e.said = t }, fade = (e, o) => { const v = o < .003 ? 0 : o; if (e.was !== v) { e.was = v; e.style.opacity = v.toFixed(3) } return v }, place = (e, x, y, o) => { if (fade(e, o)) e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` };
  const [GL, GB, GI] = gauge.children, rowY = i => L.y0 + i * L.pitch, lineX = (l, i, k) => L.x0 + (l * (1 + Z * i * k) - L0) * L.s;      /* 第 i 個光譜的高度；波長 l 的暗線移了 k 之後的位置 */

  /* 每一格都重複用同一組陣列，捲動時不會一直配置記憶體 */
  const A = Array(16).fill(0), B = Array(16).fill(0), floor = { K: 1, A, B, star: [0, 0, 0], map: [0, 0, 0, 0], lum: [0, 1, 0, 0], pal: [0, 1, 0, 1] }, vec = n => new Float32Array(n);
  const deck = { S: vec(2), V: vec(4), A: vec(2), C: vec(3), M: vec(9), Y: vec(4), N: vec(4), G: vec(4), H: vec(16), J: vec(16), Q: vec(24).fill(.01), warm: 0 }, set = (v, i, a, b, c, d) => { v[i] = a; v[i + 1] = b; if (c !== undefined) v[i + 2] = c; if (d !== undefined) v[i + 3] = d };
  /* 畫面上某一點的光有多亮（相對亮度），和著色器同一個算式。字和導覽列照它決定用深色還是淺色 */
  function bright(at) {
    const m = floor.map, l = floor.lum; if (m[2] < 1 || l[0] < .01) return 0; const x = at[0] - m[0], y = at[1] - m[1], r = Math.hypot(x, y) / l[1], a = ramp(1 - Math.hypot(x, 2 * y) / m[2], 0, Math.max(m[3], .01)), pal = floor.pal, I = l[0] * Math.exp(-2.13 * (Math.sqrt(1 + r * r) - 1)) * a * a;
    return 1 - .2126 * Math.exp(-I) - .7152 * Math.exp(-pal[0] * I ** pal[1]) - .0722 * Math.exp(-pal[2] * I ** pal[3]);
  }

  let g, field, drawn = 0, under = false; const spot = [0, 0];
  const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() }); const ro = new ResizeObserver(() => { W = 0; me.redraw() }); ro.observe(pin); ro.observe(safe);
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.7e6 : 1.1e6 }); if (!g) return false;
      field = galaxies(); canvas.addEventListener('webglcontextrestored', () => { field = galaxies(); me.redraw() });
    },
    frame(p, t, dt) {
      if (!W) measure(); if (!g) return;
      const open = ramp(p, .010, .062), tall = ramp(p, .050, .094), move = ramp(p, .128, .19), shift = ramp(p, .212, .272), fold = ramp(p, .326, .368), fly = ramp(p, .335, .42), glide = ramp(p, .512, .60);
      /* 倒轉：起步之後，每一段距離都等速縮小，所有的星系同時回到一點。past 是拖光另一頭的大小：往前時是以前，倒轉時是 16 億年後 */
      const back = p > .69, u = clamp((p - .702) / .091), a = back ? 1 - (u < .3 ? u * u / .6 : u - .15) / .85 : mix(.60, 1, ramp(p, .31, .69)), age = back ? when(a) : 138;
      const run = back ? ramp(p, .705, .735) : ramp(p, .385, .425) * (1 - ramp(p, .655, .685)), past = back ? mix(a, size(age + 16), run) : a * (1 - .28 * run), tail = Math.abs(a - past) * L.U, dir = back ? -1 : 1;
      const quiet = 1 - ramp(p, .786, .800), num = ramp(p, .692, .71) * (1 - ramp(p, .799, .809)), melt = 1 - ramp(p, .792, .806), small = back ? mix(.34, 1, ramp(a, .04, .62)) : 1;

      /* 主角：先排在光譜左邊，再飛到星系之間的位置。星系自己不會變大，變大的是彼此的距離 */
      const c = 2 * glide, cx = mix(L.C0[0], L.C1[0], glide), cy = mix(L.C0[1], L.C1[1], glide), ex = L.e[0], ey = L.e[1], P = deck.H, J = deck.J;
      for (let i = 0; i < 4; i++) {
        const v = (i - c) * a * L.U, x = mix(L.gx, cx + v * ex, fly), y = mix(rowY(i), cy + v * ey, fly), r = mix(ICON[i] * L.icon, L.U * SIZE[i], fly) * .5 * small;
        const calm = (wide ? 1 : 1 - ramp(y, L.b - 26, L.b + 20) * quiet) * (1 - num * (1 - ramp(Math.hypot(Math.max(x - L.num[0], 0), Math.max(y - L.num[1], 0)), 0, 90)));
        const len = Math.abs(i - c) * tail, way = Math.sign(i - c) * dir, rim = r * .66; set(P, i * 4, x, y, r, (i ? ramp(p, .14 + i * .010, .165 + i * .010) * mix(1.08 - .16 * i, 1.08, fly) : ramp(p, .36, .41)) * melt * calm);
        set(J, i * 4, x - way * rim * ex, y - way * rim * ey, x - way * (rim + len) * ex, y - way * (rim + len) * ey);
      }
      /* 光譜：A 是位置，B 是樣子。先從一個點拉成一條線，再打開；收的時候收回各自的星系裡，跟著它飛走 */
      const f = L.full;
      for (let i = 0; i < 4; i++) {
        const late = i * .010, o = (i ? ramp(p, .150 + late, .195 + late) : open) * (1 - fold), up = (i ? ramp(p, .165 + late, .205 + late) : tall) * (1 - ramp(fold, 0, .7)), m = i ? 1 : move, sx = i || fold ? P[i * 4] : mix(W / 2, L.gx, move), k = Math.max(o, .0004), s = mix(f.s, L.s, m), y = rowY(i);
        set(A, i * 4, mix(sx, mix(f.x, L.x0, m), k), s * k, mix(mix(f.y, y, m), P[i * 4 + 1], fold), mix(f.h, L.band, m) * up);
        set(B, i * 4, 1 + Z * i * shift, 2.2 * (1 + 1.6 * (1 - up)) * (i ? ramp(p, .150 + late, .165 + late) * (1 - .10 * i) : 1) * (1 - ramp(p, .354, .368)), up, s);
      }
      /* 光：星系愈擠愈亮，亮的範圍從中間往外漫開，直到充滿畫面；放出來以後，照溫度一路冷下來，從 3000 K 冷到 3 K，先慢後快 */
      const cool = clamp((p - .852) / .1), K = 3000 * 10 ** (-3 * cool ** 3.4), out = ramp(p, .862, .942), z = Math.exp(mix(Math.log(Math.max(W, PH) * 5), Math.log(L.map), out));
      const rise = clamp((p - .745) / .052), I = mix(Math.exp(5.1 * rise - 3.2) * ramp(p, .745, .758), Math.exp(3.776 - 6380 / K), ramp(p, .832, .858)), wideAs = L.far * Math.exp(mix(-2.8, -.16, ramp(p, .755, .83)) - .42 * ramp(p, .856, .898));
      /* 顏色：一開始是星光加起來的暖白；後來照黑體的樣子，愈強愈白，弱下去先變金、變橙，最後只剩暗紅 */
      const ember = ramp(p, .775, .82); set(floor.pal, 0, .62 * (.234 / .62) ** ember, mix(1.10, 1.566, ember), .30 * (.0245 / .30) ** ember, mix(1.25, 2.335, ember));
      set(floor.map, 0, cx, cy, p > .744 ? z : 0, mix(.5, 0, ramp(p, .885, .945))); set(floor.lum, 0, I, p > .86 ? Math.min(wideAs, z * .85) : wideAs, mix(.03, .08, ramp(p, .866, .895)) + 2.3 * ramp(p, .897, .919), ramp(p, .906, .942));
      if (p < .12) set(floor.star, 0, W / 2, f.y, 1 - ramp(p, .012, .040)); else set(floor.star, 0, P[0], P[1], ramp(p, .172, .20) * (1 - ramp(p, .38, .415)) * .62);
      g.fit(); floor.K = canvas.width / W; g.set(floor).draw(t, dt);
      /* 星系：鏡頭繞著主角那條線慢慢轉，主角留在原位，前後的星系錯開，才看得出遠近 */
      const turn = mix(-.42, .42, ramp(p, .33, .70)) + (back ? (1 - a) * .25 : 0), co = Math.cos(turn), si = Math.sin(turn), M = deck.M;
      set(deck.S, 0, W, PH); set(deck.V, 0, cx, cy, L.U, 6 * mix(2.2, 1, ramp(p, .33, .43))); set(deck.A, 0, a, past); deck.C[0] = c; set(M, 0, ex, ey, 0, -ey * co); set(M, 4, ex * co, si, ey * si, -ex * si); M[8] = co;
      if (wide) set(deck.Y, 0, L.text[0], L.text[1], 90, quiet); else set(deck.Y, 0, 9999, L.b + 20, 80, quiet); set(deck.N, 0, L.num[0], L.num[1], 90, ramp(p, .692, .71));
      set(deck.G, 0, ramp(p, .34, .42) * melt * mix(1, .66, ramp(p, .52, .56) * (1 - ramp(p, .68, .72))), small, run, run * (back ? mix(.26, .62, ramp(a, .05, .5)) : .62)); deck.warm = ramp(p, .765, .797);
      marks(p, shift, glide, fly, cx, cy, age, K, num); const ok = field(deck) ? 1 : 0; if (ok !== drawn) { drawn = ok; me.redraw() }
      if (under) { spot[0] = W / 2; spot[1] = 24; Solunar.bar(bright(spot) > .33 ? 'light' : 'dark') }
    }
  });

  /* ---------- 標示 ---------- */
  function marks(p, shift, glide, fly, cx, cy, age, K, num) {
    const f = L.full, on0 = ramp(p, .078, .094) * (1 - ramp(p, .112, .128)), on1 = ramp(p, .198, .220) * (1 - ramp(p, .298, .316)), h = L.band, x656 = lineX(656, 0, 0);
    if (fade(F.comb, on0 * .7)) { const x = l => f.x + (l - L0) * f.s, yt = f.y - f.h; F.comb.setAttribute('d', LINES.map(l => `M${x(l)} ${yt - 6}V${yt - 18}`).join('') + `M${x(410)} ${yt - 18}H${x(656)}`); place(F.h, (x(410) + x(656)) / 2 - 7, yt - 46, on0) } else fade(F.h, 0);
    place(F.short, L.edge, f.y + f.h + 14, on0); place(F.long, W - L.edge - L.wide, f.y + f.h + 14, on0); place(F.home, L.x0, rowY(0) - h - 25, on1);
    if (fade(F.guide, on1 * .66)) { let d = ''; for (const l of LINES) for (let i = 0; i < 3; i++) d += `M${lineX(l, i, shift).toFixed(1)} ${rowY(i) + h + 4}L${lineX(l, i + 1, shift).toFixed(1)} ${rowY(i + 1) - h - 4}`; F.guide.setAttribute('d', d) }
    if (fade(F.moved, on1 * shift)) { let d = ''; for (let i = 1; i < 4; i++) d += `M${x656} ${rowY(i) + h + 7}H${lineX(656, i, shift)}`; F.moved.setAttribute('d', d) }
    if (fade(F.rest, on1 * shift * .6)) F.rest.setAttribute('d', `M${x656} ${rowY(0) + h + 4}V${rowY(3) + h + 7}`);
    /* 圈和「從這裡看」是觀測者，跟著鏡頭走；「我們」一直跟著我們的星系。換了地方，距離和速度先淡出，換好數字再出現 */
    const side = glide < .5 ? 0 : 1, turn = clamp(Math.abs(glide - .5) * 6 - 1.6), end = 1 - ramp(p, .672, .690), on = ramp(p, .375, .41) * end * drawn, P = deck.H, home = 1 - ramp(glide, .12, .5), lift = wide ? .9 : 0;
    for (let i = 0; i < 4; i++) {
      const e = tags[i], n = FAR[side][i], r = P[i * 4 + 2] * .62 + 9; if (i && p < .354) { say(e.firstChild, '距離 ' + i); fade(e.lastChild, 0); place(e, L.gx - 24, rowY(i) + L.icon * .40, ramp(p, .175 + i * .010, .20 + i * .010) * (1 - ramp(p, .298, .316))); set(deck.Q, i * 4 + 8, 0, 0, .01, .01); continue }
      if (n) { say(e.firstChild, '距離 ' + n); say(e.lastChild, '速度 ' + n) } fade(e.lastChild, ramp(p, .40, .43)); inside(e, P[i * 4] + r, P[i * 4 + 1] - L.row * (i ? side && i < 2 ? 1 + lift : 1 : .5 + lift), L.tag, L.row * 2, n ? on * turn * Math.min(1, P[i * 4 + 3]) : 0, i + 2);
    }
    inside(F.we, P[0] + mix(P[2] * .62, L.ring, home) + 9, P[1] - L.row * mix(1.5 + lift, 1, home), L.row * 1.6, L.row, on * Math.min(1, P[3]), 0); inside(F.eye, cx + L.ring + 9, cy - L.row * mix(.5, 0, home), L.eye, L.row, on * ramp(p, .40, .425), 1);
    if (fade(F.here, ramp(p, .40, .425) * end * .85 * drawn)) F.here.setAttribute('d', `M${cx - L.ring} ${cy}a${L.ring} ${L.ring} 0 1 0 ${2 * L.ring} 0a${L.ring} ${L.ring} 0 1 0 ${-2 * L.ring} 0`);
    /* 計數：先是宇宙的年齡，再是光的溫度。底下的光很亮時，字換成深色 */
    const cold = p > .82, show = cold ? ramp(p, .832, .848) : num, n = cold ? K > 300 ? Math.round(K / 10) * 10 : Math.round(K) : Math.round(age); if (gauge.was !== show) gauge.style.visibility = show < .01 ? 'hidden' : 'visible'; fade(gauge, show);
    say(GL, cold ? '溫度' : '宇宙年齡'); if (GB.n !== n) { GB.n = n; GB.textContent = n } say(GI, cold ? 'K' : '億年'); fade(GI, !cold && !n ? 0 : 1);
    const m = L.meter, end6 = m.x + m.dw * (n > 999 ? 4 : n > 99 ? 3 : n > 9 ? 2 : 1); tint(GL, m.x + 30, m.y - 11, .18); tint(GB, (m.x + end6) / 2, m.y + m.h / 2, .22); tint(GI, end6 + 16, m.y + m.h - 14, .18); tint(cap6, L.at[0], L.at[1], .265); fade(tail6, ramp(p, .918, .94));
    place(F.sky, cx - L.sky / 2, cy + L.map / 2 + 14, ramp(p, .950, .972));
  }
  /* 標示離畫面邊緣不到 12 像素之前就先淡掉，不會被切到一半 */
  function inside(e, x, y, w, h, o, k) { o = o && o * ramp(W - x - w, 12, 26) * ramp(x, 12, 26) * ramp(y, 52, 64) * ramp(L.top - y - h, 2, 18); place(e, x, y, o); set(deck.Q, k * 4, x + w / 2, y + h / 2, o < .01 ? .01 : (w * .62 + 8) * o, o < .01 ? .01 : (h * .62 + 7) * o) }
  /* 字的顏色：暗底用原本的銀，中間亮度用純白，亮底換成深色。flip 是白字和深色字對比一樣高的那個亮度 */
  function tint(e, x, y, flip) { spot[0] = x; spot[1] = y; const l = bright(spot), k = l > flip ? 'lit' : l > .05 ? 'mid' : ''; if (e.tone !== k) e.dataset.on = e.tone = k }

  /* 導覽列：黏住的這段期間，由照到那裡的光決定深淺。上下兩端任何一端進了畫面就放手，先還原成這一段本來的深色，下一段進來時會自己設定 */
  if (!me) return; const held = [false, false];
  ['0px 0px -99.9% 0px', '-99.9% 0px 0px 0px'].forEach((m, k) => new IntersectionObserver(es => {
    held[k] = es[es.length - 1].isIntersecting; const on = held[0] && held[1]; if (on === under) return; under = on; if (on) return me.redraw();
    const r = el.getBoundingClientRect(); if (r.top < 25 && r.bottom > innerHeight * .04) Solunar.bar('dark');
  }, { rootMargin: m }).observe(el)); addEventListener('bartone', () => { if (under) me.redraw() });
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
  items.forEach((o, i) => { o.b.addEventListener('click', () => pick(o)); Solunar.hint(o.li, { on: el.querySelector('.try-g>ol'), wait: .5 + i * .14 }) });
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
    $('.day-t').innerHTML = `星期${WEEK[c.w]}，農曆${LUN[lunar(d)]}${exam(d) ? `，學測第${'一二三'[d - EXAM]}天` : ''}。<span class="day-e"><br>月亮 ${night(d).events.join('，<wbr>')}。</span>`;
    $('.day-c').innerHTML = chart(d);
    document.querySelectorAll('.moons button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.d === d)));
  }

  /* ---------- 月曆：從今天排到學測最後一天；考完或離考試還很久，就排一個月 ---------- */
  let drawn = -1, reel;
  function calendar() {
    const d0 = dayNow(), box = $('.moons'); if (!box || drawn === d0) return; drawn = d0;
    const left = EXAM - d0, soon = left >= 0 && left <= 60, full = soon && [15, 16].includes(lunar(EXAM)), last = soon ? EXAM + 2 : d0 + 30;
    $('.until .big').innerHTML = !soon ? '接下來一個月的<wbr>月亮。' : left === 0 ? '今天就是學測。' + (full ? '<wbr>今晚是滿月。' : '') : full ? '學測第一天，<wbr>剛好是滿月。' : `再 ${left} 天<wbr>就是學測。`;
    let h = [...WEEK].map(w => `<span class="wk" aria-hidden="true">${w}</span>`).join('') + '<span></span>'.repeat(date(d0).w);
    for (let d = d0; d <= last; d++) {
      const c = date(d), e = phaseAt(d);
      h += `<button type="button" data-d="${d}" class="${d === d0 ? 'td' : ''}${exam(d) ? ' xm' : ''}" aria-pressed="false" aria-label="${c.m} 月 ${c.d} 日，${phaseName(e)}${d === d0 ? '，今天' : ''}${exam(d) ? '，學測' : ''}"><i class="ph" style="--k:${frame(e)}"></i><b>${d === d0 || c.d === 1 ? c.m + '/' : ''}${c.d}</b></button>`;
    }
    box.innerHTML = h; day(d0); if (!reel) {
      /* 沒有人動手時，從今天一天一天走到最後一天，這時只換日期和月相，幾點升落停下來才寫（樣式裡的 .day-e），不然來不及看；點了哪一天就停在那一天 */
      const t = $('.day-t'), on = () => +$('.moons [aria-pressed=true]').dataset.d, end = () => +$('.moons button:last-of-type').dataset.d;
      reel = Solunar.reel(box, $('.day'), 1, { name: '播放月亮', at: .5, next() { t.setAttribute('aria-live', 'off'); const d = on() + 1; if (d > end()) return false; day(d) }, again: () => day(dayNow()) }); Solunar.hint(box);
    }
  }
  document.addEventListener('click', e => { const b = e.target.closest('.moons button'); if (!b) return; reel?.stop(); $('.day-t').setAttribute('aria-live', 'polite'); day(+b.dataset.d) });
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
