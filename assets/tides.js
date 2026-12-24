/* Tides：第四章首頁的滑動敘事。這個檔是共用工具：捲動進度、字幕、WebGL；每個場景各一個檔案。
   一個場景是一段很高的 <section class="scene">，裡面的 .pin 會黏在畫面上，捲動進度 p 從 0 走到 1。 */
const Tides = (() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t) };      /* p 從 a 走到 b 時，平滑地由 0 變 1 */
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  /* ---------- 捲動：只有看得到的場景才會畫；沒有東西在動就停下來，不耗電 ---------- */
  const list = []; let raf = 0, last = 0;
  const watch = new IntersectionObserver(es => { es.forEach(e => { const s = list.find(x => x.el === e.target); s.near = e.isIntersecting; if (s.near && !s.ready) { s.ready = true; s.o.start?.() } if (!s.near) s.o.rest?.() }); wake() }, { rootMargin: '60% 0px' });
  const only = new URLSearchParams(location.search).get('only');      /* 開發用：網址加 ?only=tide，只跑 .tide 那一個場景 */
  function scene(el, o) { if (!el || (only && !el.matches('.' + only))) return; const s = { el, o, pin: el.querySelector('.pin'), p: null, near: false, ready: false, dirty: true }; list.push(s); watch.observe(el); return { redraw() { s.dirty = true; wake() }, get p() { return s.p ?? 0 } } }
  function tick(t) {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000); last = t; let busy = false; const H = innerHeight;
    for (const s of list) if (s.near && !document.hidden) {
      const r = s.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue;
      const goal = clamp(-r.top / Math.max(1, r.height - (s.pin ? s.pin.offsetHeight : H))), live = s.o.live && !still.matches;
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
  function gl(canvas, frag, o = {}) {
    const g = canvas.getContext('webgl', { alpha: !!o.alpha, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!g) return null;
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
  function barTone() { const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const c = getComputedStyle(e.target).colorScheme; document.body.dataset.bar = c.includes('dark') ? 'dark' : 'light' }), { rootMargin: '-24px 0px -96% 0px' }), all = document.querySelectorAll('.home>.scene,.home>.band'); all.forEach(e => io.observe(e)); new MutationObserver(() => all.forEach(e => { io.unobserve(e); io.observe(e) })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }) }
  /* <button data-to="idx">：捲到 id 是 idx 的那一段。不用 #網址，才不會被當成換節 */
  document.addEventListener('click', e => { const b = e.target.closest('[data-to]'), to = b && document.getElementById(b.dataset.to); if (to) { e.preventDefault(); scrollTo({ top: scrollY + to.getBoundingClientRect().top - 48, behavior: still.matches ? 'auto' : 'smooth' }) } if (e.target.classList?.contains('shade')) document.getElementById('tocX')?.click() });
  const asset = n => (document.documentElement.dataset.base || '') + 'assets/' + n;

  const starts = []; let begun = false;
  return { clamp, mix, ramp, css, still, scene, captions, gl, stage, wake, reveal, asset, add: f => starts.push(f), begin() { if (begun) return; begun = true; starts.forEach(f => { try { f() } catch (e) { console.error(e) } }); reveal(); barTone() } };
})();
/* 開場：月光下的海，Tides 五個字母立在海平面上。往下滑，潮水漲過字母，鏡頭跟著沉進海裡。 */
Tides.add(() => {
  const el = document.querySelector('.hero'), { ramp, mix } = Tides; if (!el) return;
  const FRAG = `
uniform float rise,dive,hz,FILL;uniform vec3 M;uniform vec4 B;uniform sampler2D moon,title;
vec4 word(vec2 q,float soft){vec2 u=(q-vec2(B.x-B.z*.5,B.y))/B.zw;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);float a=texture2D(title,vec2(u.x,u.y*FILL),soft*5.).a;
  vec3 c=mix(vec3(.10,.14,.20),vec3(.93,.97,1.04),pow(smoothstep(-.1,.95,u.y),1.1));return vec4(c,a*(1.-soft*.35));}
vec3 sky(vec2 q,float soft){
  float h=max(0.,q.y-hz),d=distance(q,M.xy);vec3 tint=vec3(.60,.76,.98);
  vec3 c=mix(vec3(.0058,.0145,.0275),vec3(.0003,.0008,.0028),smoothstep(0.,.36,h));
  c+=tint*(.0055*exp(-d*3.2)+.060*exp(-max(0.,d-M.z)*19.));
  float w=fbm(vec2(q.x*2.1+T*.006,q.y*9.+3.));c+=tint*smoothstep(.44,.95,w)*(.004+.07*exp(-d*4.6))*smoothstep(0.,.07,h);
  if(soft<.01){vec2 s=q*R.y/2.6,id=floor(s/9.);float k=hash(id);if(k>.968){vec2 o=(vec2(hash(id+3.1),hash(id+7.7))*.7+.15)*9.;float z=length(s-id*9.-o);c+=vec3(.8,.9,1.)*exp(-z*z*1.6)*(k-.968)*9.*(.65+.35*sin(T*1.3+k*900.))*smoothstep(.02,.2,h)*(1.-exp(-max(0.,d-M.z)*9.));}}
  if(d<M.z*(1.+soft)){vec2 u=(q-M.xy)/M.z*.5+.5;vec4 m=texture2D(moon,u,soft*4.);float e=smoothstep(M.z*(1.+soft*.5),M.z*(.985-soft*.6),d);c=mix(c,pow(m.rgb,vec3(2.3))*vec3(1.62,1.66,1.72)+.004,e*max(m.a,soft));}
  vec4 t=word(q,soft);return mix(c,t.rgb*t.rgb*1.15,t.a);}
vec3 sea(vec2 p){
  float dy=max(hz-p.y,.0012),z=.62/dy;vec2 w=vec2(p.x*z,z+T*.16);float fp=z*z/(.62*R.y);
  vec2 s=vec2(0.);float f=2.6,a=.030,lost=0.;vec2 dir=vec2(.30,.95);
  for(int i=0;i<8;i++){float k=1./(1.+pow(f*fp*1.6,2.));float n=noise(w*f*.31+float(i)*7.3)*5.5;float ph=dot(dir,w)*f+T*sqrt(f)*.95+n;s+=dir*cos(ph)*a*k;lost+=a*(1.-k);f*=1.66;a*=.93;dir=mat2(.52,.855,-.855,.52)*dir;if(dir.y<0.)dir=-dir;}
  s.x*=.7;s.y*=1.12;
  vec3 v=vec3(p.x,-dy,1.),n=normalize(vec3(-s.x,1.,-s.y)),r=reflect(v,n);r.y=abs(r.y);vec2 q=vec2(r.x,r.y)/max(r.z,.2)+vec2(0.,hz);
  float ct=clamp(dot(normalize(-v),n),0.,1.),F=.03+.97*pow(1.-ct,4.);
  vec3 c=vec3(.0003,.0022,.0052)+vec3(.0,.0042,.0072)*max(0.,s.y+.05)*4.;
  c+=sky(q,.16+.3*smoothstep(0.,.5,dy))*F*1.25;
  /* 遠方看不清一個個的波，用平均的波面傾斜算出整條月光 */
  vec2 need=vec2((M.x-p.x)*.5,(M.y-hz-dy)*.5);float g=exp(-dot(need*need,vec2(1./.0022,1./.034)));float sp=pow(noise(vec2(w.x*10.,w.y*3.6)+T*.7),4.);
  c+=vec3(.78,.92,1.10)*g*(.018+.62*sp)*smoothstep(0.,.3,lost*2.4)*(1.-.8*word(vec2(p.x,2.*hz-p.y),.1).a);
  return c;}
vec3 under(vec2 p,float top){
  float d=max(0.,top-p.y);vec3 c=mix(vec3(.0006,.017,.050),vec3(.0001,.0012,.0050),smoothstep(0.,.9,d));
  vec2 o=p-vec2(M.x*.5,top+.5);float a=atan(o.x,-o.y);float ray=noise(vec2(a*5.+T*.05,T*.06))*noise(vec2(a*11.-T*.07,3.7));c+=vec3(.012,.085,.14)*smoothstep(.12,.6,ray)*exp(-d*2.6);
  vec2 g=(p+vec2(T*.004,T*.011))*R.y/9.;vec2 id=floor(g);float k=hash(id);if(k>.986)c+=vec3(.10,.22,.28)*exp(-dot(fract(g)-.5,fract(g)-.5)*30.)*.06*exp(-d*1.5);
  return c;}
void main(){
  vec2 p=vec2(gl_FragCoord.x-.5*R.x,gl_FragCoord.y)/R.y;
  float l=mix(-.14,1.34,dive)+.010*sin(p.x*7.+T*1.5)+.005*sin(p.x*17.-T*2.1)+.018*(noise(vec2(p.x*4.,T*.7))-.5);
  vec3 c;
  if(p.y>l){c=p.y>hz?sky(p,0.):sea(p);float e=p.y-l;c=mix(c,vec3(.02,.07,.11),exp(-e*120.)*step(.001,dive));}
  else{c=under(p,l);float e=l-p.y;c+=vec3(.10,.30,.42)*exp(-e*260.)+vec3(.0,.02,.04)*exp(-e*30.);}
  c*=1.-smoothstep(.70,1.,dive);
  gl_FragColor=vec4(film(c*1.9,gl_FragCoord.xy),1.);}`;
  /* 字母先畫在一張透明的畫布上，再當成立在海上的看板 */
  function title() {
    const c = document.createElement('canvas'), x = c.getContext('2d'), set = s => { x.font = `600 ${s}px "Tides Sans"`; if ('letterSpacing' in x) x.letterSpacing = -.036 * s + 'px'; x.fillStyle = '#fff' };
    c.width = 1024; c.height = 512; set(300); let m = x.measureText('Tides'); const s = 300 * 1012 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft); set(s); m = x.measureText('Tides'); const h = m.actualBoundingBoxAscent + 3;
    x.fillText('Tides', m.actualBoundingBoxLeft + 6, 512 - 1); return { c, h: h / 1024, fill: h / 512 };
  }
  let g, asp = .4, me; const cap = Tides.captions(el), copy = el.querySelector('.copy'), pin = el.querySelector('.pin');
  me = Tides.scene(el, {
    live: true,
    async start() {
      g = Tides.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.5e6 : 8.5e5 }); if (!g) return; g.onload = () => me.redraw();
      await document.fonts.load('600 260px "Tides Sans"', 'Tides').catch(() => { }); const t = title(); asp = t.h; g.set({ FILL: t.fill }).texture('title', t.c, { mip: true }); g.texture('moon', Tides.asset('moon.webp')).then(() => el.classList.add('lit'));
    },
    frame(p, t, dt) {
      cap(p); copy.style.opacity = (1 - ramp(p, .03, .16)).toFixed(3); copy.style.visibility = p > .16 ? 'hidden' : 'visible'; if (!g) return;
      const a = pin.clientWidth / pin.clientHeight, tall = a < .9, wide = tall ? a * .86 : Math.min(a * .56, .95), high = wide * asp, hz = tall ? .47 : .40;
      const rise = ramp(p, .05, .55), dive = ramp(p, .5, 1), up = ramp(p, 0, .6);
      const r = tall ? a * .27 : .115, y = tall ? .775 : .845;
      g.set({ hz: hz + dive * .06, rise, dive, M: [tall ? a * .10 : a * .355, y + up * .02, r * (1 + up * .10)], B: [0, hz + dive * .06 - rise * high * 1.12, wide, high] }).draw(t, dt);
    }
  });
});
/* 一段話逐句亮起；數字從 0 數上來 */
Tides.add(() => {
  const p = document.querySelector('[data-say]'); if (!p) return;
  /* 以 <wbr> 為界切成一小句一小句，各包一個 span */
  const wrap = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3 && c.data.trim()) { const s = document.createElement('span'); s.textContent = c.data; c.replaceWith(s) } else if (c.nodeType === 1 && c.tagName !== 'WBR') wrap(c) }) }; wrap(p);
  const bits = [...p.querySelectorAll('span')]; let lit = -1;
  Tides.scene(p.closest('section'), { frame() { const r = p.getBoundingClientRect(), H = innerHeight, k = Tides.clamp((H * .86 - r.top) / (r.height + H * .34)), n = Tides.still.matches ? bits.length : Math.round(k * (bits.length + 1)); if (n === lit) return; lit = n; bits.forEach((b, i) => b.classList.toggle('on', i < n)) } });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const el = e.target, to = +el.dataset.count; if (Tides.still.matches || !to) return;
    const t0 = performance.now(), run = t => { const k = Tides.clamp((t - t0) / 1400), v = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(to * v); if (k < 1) requestAnimationFrame(run) }; el.textContent = 0; requestAnimationFrame(run)
  }), { threshold: .6 });
  document.querySelectorAll('.home [data-count]').forEach(e => io.observe(e));
});
/* 首頁下方「今天的海」的潮位曲線，和各節開頭的進度。app.js 換頁時會呼叫 COVER.home()、COVER.opener()。
   日、月的位置由 sims.js 的 skyAt 計算；時刻用臺灣時間。
   潮位是只考慮日、月引潮力的「理想潮汐」（平衡潮），沒有算地形和海水流動的延遲，不能拿來看實際潮時。 */
const COVER = (() => {
  const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度時和 moon.js 一起改 */
  const TW = 288e5, DAY = 864e5, $ = (s, r = document) => r.querySelector(s);
  const now = () => (Date.now() + TW) / DAY, dayNow = () => Math.floor(now());
  const julian = d => d - TW / DAY + 2440587.5 - 2451545;      /* d：1970 年起算的臺灣日數（可以有小數） */
  const md = d => { const x = new Date(d * DAY); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}` };
  /* 引潮力和「質量÷距離³」成正比：以月球平均距離時為 1，太陽約 0.46。月球近地點時較大 */
  function level(d) { const J = julian(d), q = skyAt(J), r = 1 - .0545 * Co(134.963 + 13.064993 * J), p = v => (3 * v[2] * v[2] - 1) / 2; return p(q.moon.v) / r ** 3 + .46 * p(q.sun.v) }
  /* 大潮小潮只看日、月方向的夾角。0：朔或望，90：弦月 */
  const apart = e => { const a = mod(e, 180); return Math.min(a, 180 - a) };
  const kind = e => { const a = apart(e); return a < 25 ? '大潮' : a > 65 ? '小潮' : mod(e, 180) < 90 ? '大潮剛過，潮差一天比一天小' : '小潮剛過，潮差一天比一天大' };

  let drawn = -1;
  function curve() {
    const d0 = dayNow(), box = $('.tides'); if (drawn === d0 || !box) return; drawn = d0;
    const left = EXAM - d0, soon = left >= 0 && left <= 60, end = soon ? EXAM + 3 : d0 + 31, days = end - d0, ex = kind(skyAt(julian(EXAM + .5)).e);
    $('.until .big').innerHTML = !soon ? '接下來一個月的<wbr>潮汐。' : left === 0 ? '今天就是學測。' + (ex === '大潮' ? '<wbr>海上正逢大潮。' : '') : ex === '大潮' ? `再 ${left} 天學測。<wbr>那天剛好大潮。` : `再 ${left} 天<wbr>就是學測。`;
    const wd = 720, ht = 250, X = d => (d - d0) / days * wd, y0 = 172, Y = v => y0 - 44 * v, pts = [], hot = [];
    for (let i = 0; i <= days * 24; i++) { const d = d0 + i / 24, q = `${X(d).toFixed(1)} ${Y(level(d)).toFixed(1)}`; pts.push(q); if (soon && d >= EXAM) hot.push(q) }
    let s = `<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6fb8" stop-opacity=".95"/><stop offset="1" stop-color="#06203a" stop-opacity="0"/></linearGradient></defs><path class="sea" d="M0 ${ht}L${pts.join('L')}L${wd} ${ht}Z"/><path class="ln" d="M${pts.join('L')}"/>` + (hot.length ? `<path class="hot" d="M${hot.join('L')}"/>` : ''), li = '';
    /* 朔、上弦、望、下弦：從新月起每 90° 一個 */
    for (let i = 0, a = skyAt(julian(d0)).e; i < days * 24; i++) {
      const d = d0 + (i + 1) / 24, b = skyAt(julian(d)).e, n = Math.floor(b / 90) % 4;
      if (Math.floor(a / 90) !== Math.floor(b / 90)) { const x = X(d) / wd * 100; if (x > 4 && x < 96) li += `<li style="left:${x.toFixed(1)}%"><i class="ph k${n}"></i>${['大潮', '小潮'][n % 2]}<b>${md(Math.floor(d))}</b></li>` }
      a = b;
    }
    box.innerHTML = `<ol>${li}</ol><svg viewBox="0 78 ${wd} ${ht - 78}" preserveAspectRatio="none" role="img" aria-label="從今天到${soon ? '學測' : '一個月後'}的理想潮位曲線，朔、望附近起伏最大，弦月附近最小">${s}</svg><p><span>今天 ${md(d0)}</span><span${soon ? ' class="xm">學測 ' + md(EXAM) + '～' + md(EXAM + 2).split('/')[1] : '>' + md(end)}</span></p>`;
  }
  function home() {
    Tides.begin(); Tides.wake(); curve();
    const q = skyAt(julian(now())), k = skyNow(), el = $('.until .now'); if (el) el.textContent = `今天農曆${LUN[k.lunar]}，${kind(q.e)}。月亮每天晚約 50 分鐘中天，滿潮也跟著晚。這條曲線只算日、月的引潮力，實際潮時要看中央氣象署的潮汐預報。`;
  }
  /* 各節開頭的進度：做了幾題 */
  function opener(id, count) {
    const art = $(`#s${id} .art`); if (!art) return; let f = 0, t = '';
    if (id === 'W') { const n = count.wrong; f = n ? Math.max(.06, 1 - n / 12) : 1; t = n ? `還有 <b>${n}</b> 題要重做` : '目前沒有錯題' }
    else if (count[id]) { const [a, b] = count[id]; f = a / b; t = !a ? `<b>${b}</b> 題練習` : a < b ? `做了 <b>${a}</b> / ${b} 題` : `<b>${b}</b> 題全部做完` }
    else return;
    if (!$('.meter', art)) art.innerHTML = '<span class="meter"><i></i></span><small></small>';
    $('.meter', art).style.setProperty('--f', f.toFixed(3)); $('small', art).innerHTML = t;
  }
  const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
  setInterval(() => { if (atHome()) home() }, 6e4); document.addEventListener('visibilitychange', () => { if (atHome()) home() });
  return { home, opener };
})();
