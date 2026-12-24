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
