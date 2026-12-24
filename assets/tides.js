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
/* 潮汐：從太空看月球怎麼把海水拉長。捲動就是時間：月球走到哪、地球轉了多少、鏡頭在哪裡，全部由進度 p 算出來。
   座標：地心是原點、長度以地球半徑為 1、z 軸指向北極，月球在 xy 平面上公轉。鏡頭從 −y 那一側往上抬到北極上空，
   所以畫面的上方就是 +y，自轉和公轉在畫面上都是逆時針。 */
Tides.add(() => {
  const el = document.querySelector('.tide'); if (!el) return;
  const { ramp, mix, clamp } = Tides, { cos, sin, hypot, sqrt, abs, min, max } = Math, rad = Math.PI / 180;
  const RO = 2.5, RM = .27;                                         /* 月球的軌道與半徑（示意，沒有照比例） */
  const DAY = 360 / 29.5, LUNAR = 24 * 360 / (360 - DAY);           /* 月球一天往前走幾度；臺灣再一次面對月球要幾小時（24 小時 50 分） */
  const START = 66, SUN = 90, ST = .46, K = .18, R0 = 1.137, BEND = .95;        /* 月球一開始的方位、太陽的方位、太陽和月球引潮力的比、水面起伏誇大多少、水面的平均高度、光進到水裡偏折多少 */

  const FRAG = `
uniform vec4 V,U;uniform vec3 A,L,M;uniform vec2 E,W,Q;uniform float spin,sun,ring,tail,seen;uniform sampler2D earth,moon;
const float TAU=6.28318531,RO=${RO.toFixed(3)},RM=${RM.toFixed(3)};
vec3 stars(vec3 d,float s){
  vec3 a=abs(d);vec2 u;float f;if(a.z>a.x&&a.z>a.y){u=d.xy/a.z;f=sign(d.z);}else if(a.x>a.y){u=d.yz/a.x;f=3.+sign(d.x)*.5;}else{u=d.xz/a.y;f=5.+sign(d.y)*.5;}
  u=u*30.+f*41.;vec2 i=floor(u);float k=hash(i);if(k<.86)return vec3(0.);
  vec2 o=vec2(hash(i+3.1),hash(i+7.7))*.8+.1;float z=length(u-i-o)/(30.*s);
  return mix(vec3(.72,.84,1.),vec3(1.,.96,.9),hash(i+1.7))*exp(-z*z)*pow((k-.86)/.14,4.)*(.8+.2*sin(T*1.1+k*900.));}
/* 地表。atan 有一條接縫，所以左、右兩半各取一次貼圖，接縫永遠落在用不到的那一半；越靠近極區，貼圖橫向擠得越密，要取細一點的一層。a 是「這裡是不是海」 */
vec4 ground(vec3 n){
  float z=clamp(n.z,-1.,1.),b=max(log2(sqrt(max(1e-4,1.-z*z))),-4.)-.5,v=asin(z)/3.14159265+.5;
  vec3 r=texture2D(earth,vec2((atan(n.y,n.x)-spin)/TAU+.5,v),b).rgb,l=texture2D(earth,vec2((atan(-n.y,-n.x)-spin)/TAU+1.,v),b).rgb,c=n.x>0.?r:l;
  float sea=smoothstep(.02,.09,c.b-c.r);c=pow(c,vec3(2.2));c*=1.-.5*c;return vec4(mix(vec3(dot(c,vec3(.3,.6,.1))),c,.82)*vec3(.94,.98,1.08),sea);}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;float px=1./(V.z*R.y);
  vec3 C=V.w*vec3(0.,-E.x,E.y),e=vec3(p.x,p.y*E.y+E.x,p.y*E.x-E.y),d=normalize(e);
  vec3 c=stars(d,px)*mix(.12,1.,max(smoothstep(Q.x,Q.x+.09,q.x),smoothstep(Q.y,Q.y+.05,q.y)));       /* 字幕後面的星星調暗，字才乾淨 */
  /* 月球的軌道：亮的一段拖在月球後面，看得出往哪個方向走 */
  if(e.z<0.){float t=-C.z/e.z;vec2 P=(C+e*t).xy;float r=length(P);vec2 n=P/r,g=vec2(n.x,-n.x*e.x*E.x/e.z+n.y*(E.y-e.y*E.x/e.z))*t*px;
    float w=abs(r-RO)/length(g);if(w<1.5){float a=mod(atan(M.y,M.x)-atan(P.y,P.x),TAU);c+=vec3(.50,.74,1.)*(1.-smoothstep(.45,1.5,w))*(ring*.10+.55*max(0.,exp(-a/tail)-.03));}}
  /* 太陽：只露出一點邊緣。導覽列是半透明的，底下太亮會變成一塊灰，所以光只留在導覽列（U.w 是它的下緣）下面 */
  if(sun>0.){float s=(distance(q,U.xy)-U.z)*900.;c+=sun*(1.-smoothstep(-4.,9.,(q.y-U.w)*900.))*(vec3(1.,.95,.88)*2.6*smoothstep(3.,-10.,s)+vec3(1.,.86,.70)*.50*exp(-max(s,0.)/10.)+vec3(.56,.72,1.)*.030*exp(-max(s,0.)/40.));}
  /* 月球 */
  vec3 m=M-C;float t=dot(m,d),h=length(m-d*t),aa=t*px;
  c+=vec3(.55,.74,1.)*.035*exp(-max(0.,h-RM)*6.5);
  if(h<RM+aa){vec3 n=(d*(t-sqrt(max(0.,RM*RM-h*h)))-m)/RM;vec2 u=vec2(n.x,n.y*E.y+n.z*E.x);float l=smoothstep(-.10,.66,dot(n,L));
    vec3 k=pow(texture2D(moon,u*.492+.5,-.6).rgb,vec3(2.2))*vec3(1.02,1.06,1.13)*(.018+1.45*l);c=mix(c,k,smoothstep(aa,-aa,h-RM));}
  /* 水面：一個橢球。先把座標縮放成單位球再求交點，h 小於 0 就是打到水面 */
  vec3 o=vec3(C.x*W.x+C.y*W.y,C.y*W.x-C.x*W.y,C.z)/A,k=vec3(d.x*W.x+d.y*W.y,d.y*W.x-d.x*W.y,d.z)/A;
  float a=dot(k,k),b=dot(o,k);h=dot(o,o)-1.-b*b/a;
  if(h>0.){float x=sqrt(1.+h)-1.,l=smoothstep(-.35,.8,dot(normalize(C-d*b/a),L));c+=vec3(.12,.40,.95)*(.34*exp(-x*62.)+.045*exp(-x*11.))*(.05+l);}
  t=(-b-sqrt(max(0.,-h*a)))/a;aa=2.4*t*px;
  if(h<aa){
    vec3 P=C+d*t,s=o+k*t,n=s/A;n=normalize(vec3(n.x*W.x-n.y*W.y,n.x*W.y+n.y*W.x,n.z));
    float day=smoothstep(-.32,.80,dot(n,L)),near=max(0.,dot(n,normalize(M)));
    /* 波紋。從南極把水面攤平成一張圖（球極投影），花紋到哪裡都不會被拉成長條 */
    vec2 w=P.xy/(length(P)+P.z)*9.;float n1=noise(w+T*.20)-.5,n2=noise(w*1.9-T*.26+9.)-.5,n3=noise(w*5.3+T*.5+31.)-.5;
    vec3 N=normalize(n+.075*vec3(n1+.6*n3,n2-.6*n3,.4*(n2-n1)));
    float F=pow(1.-clamp(dot(N,-d),0.,1.),3.3);
    /* 光在水面折一下，再看打到地球，還是直接穿過鼓起來的海水 */
    vec3 r=refract(d,N,${BEND});float bb=dot(P,r),hh=bb*bb-dot(P,P)+1.,on=bb<0.?smoothstep(0.,6.*px*t,hh):0.;
    vec3 kk=vec3(r.x*W.x+r.y*W.y,r.y*W.x-r.x*W.y,r.z)/A;float dep=-bb-sqrt(max(0.,hh)),len=mix(max(0.,-2.*dot(s,kk)/dot(kk,kk)),dep,on);
    vec3 G=normalize(P+r*dep);vec4 land=ground(G);
    /* 地球的邊緣壓暗，只穿過海水的地方亮一點：看得出裡面是一顆圓球，被拉長的是外面的海水 */
    vec3 col=mix(stars(r,px)*.5,land.rgb*(.014+1.45*smoothstep(-.10,.98,dot(G,L)))*mix(.3,1.,smoothstep(0.,.62,-dot(G,r)))*seen,on)*exp(-len*vec3(2.7,1.5,.5));
    col+=vec3(.010,.066,.190)*(1.-exp(-len*2.5))*(.035+day)*(1.9-.9*on);
    float sp=max(dot(N,normalize(L-d)),0.),sea=mix(1.,land.a,on);
    col+=vec3(.70,.86,1.)*day*(sea*.13*pow(sp,80.)+.012*pow(sp,9.));
    /* 水裡晃動的光網，越厚的地方越明顯：看得出那是水，不是玻璃 */
    float web=(1.-2.*abs(n2))*(1.-2.*abs(noise(w*2.3+vec2(n2,n1)*2.6+T*.17)-.5));web*=web;col+=vec3(.16,.46,.92)*web*web*(.08+.5*day)*(1.-exp(-len*2.2))*.42;
    col+=vec3(.20,.54,1.)*F*(.035+.60*day+.10*pow(near,4.));
    c=mix(c,col,smoothstep(aa,-aa*.2,h));
  }
  gl_FragColor=vec4(film(c*1.7,gl_FragCoord.xy),1.);}`;

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; if (!n) return v; const t = ramp(p, a, n[0]); return Array.isArray(v) ? v.map((x, j) => mix(x, n[1][j], t)) : mix(v, n[1], t) };

  let g;
  /* 進度 p 時的天體位置與水面形狀。run：最後一幕月球自己繼續往前走了幾度 */
  function sky(p, run) {
    /* 從第一次滿潮起，過了幾小時。每到滿潮、乾潮就慢下來，手指滑得快也看得到 */
    const N = 8 * Math.PI * 24 / LUNAR, slow = x => x - .75 * sin(N * x) / N, h = 24 * slow(clamp((p - .175) / .19)) / slow(1) + (LUNAR - 24) * ramp(p, .43, .50);
    run *= ramp(p, .92, .96);
    const moon = key(p, [.575, START + DAY * h / 24], [.655, 90], [.75, 90], [.825, 180], [.91, 180], [.985, 270]) + run;
    const az = key(p, [.02, START - 168], [.165, START]) + 15 * h + key(p, [.575, 0], [.67, 330], [.75, 330], [.84, 660], [.91, 660], [1, 960]) + run * 4;
    const a = ramp(p, .008, .07), b = ST * ramp(p, .59, .67); let e = key(p, [0, 50], [.075, 60], [.115, 61], [.19, 80], [.57, 82], [.66, 90], [.91, 90], [.985, 54]) * rad;
    if (!g) e = 90 * rad;                                                                           /* 簡圖只能從北極正上方看 */
    /* 月球與太陽兩組突起相加，仍是一個橢球：先求長軸方向 x 與強度 r，再換成三個半軸 */
    const X = a * cos(2 * moon * rad) + b * cos(2 * SUN * rad), Y = a * sin(2 * moon * rad) + b * sin(2 * SUN * rad), r = .75 * hypot(X, Y), x = Math.atan2(Y, X) / 2, m = (a + b) / 4;
    const l = key(p, [0, [-.66, -.13, .74]], [.19, [-.64, .34, .69]], [.57, [-.64, .34, .69]], [.66, [0, .84, .54]], [.91, [0, .84, .54]], [.985, [0, .72, .69]]), n = hypot(...l);
    return { p, h, moon, az, ce: cos(e), se: sin(e), x, A: [R0 + K * (m + r), R0 + K * (m - r), R0 - 2 * K * m], L: l.map(v => v / n), sun: ramp(p, .59, .67), ring: ramp(p, .91, .965) };
  }

  const pin = el.querySelector('.pin'), safe = el.querySelector('.safe'), hud = el.querySelector('.tide-hud'), beats = [...el.querySelectorAll('.beat')], at = beats.map(b => b.dataset.at.split(' ').map(Number)), cap = Tides.captions(el);
  const G = Object.fromEntries([...hud.querySelectorAll('[data-g]')].map(e => [e.dataset.g, { e, t: [...e.querySelectorAll('text')], l: [...e.querySelectorAll('path')], c: [...e.querySelectorAll('circle')], on: null }]));
  const tag = el.querySelector('.tide-tag'), clock = el.querySelector('.tide-clock');

  /* 字幕以外空出來的那一塊，就是天體可以用的地方。字幕多高由瀏覽器排出來，所以量過才知道 */
  let W = 0, H = 0, BAR = 48, wide = false, big = 1, tops = [], left = 0, right = 0;
  function measure() { W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; big = W >= 960 ? 1.15 : 1; tops = beats.map(b => b.offsetTop); left = beats[0].offsetLeft; right = max(...beats.map(b => b.offsetLeft + b.offsetWidth)) }
  function room({ p, sun }) {
    const top = BAR + 16 + 32 * sun, cap = key(p, ...beats.flatMap((b, i) => [[at[i][0], tops[i]], [at[i][1], tops[i]]])), low = wide ? safe.clientHeight - 30 : cap - 14;
    return { x0: wide ? right + 24 : 8, x1: W - (wide ? 36 : 8), y0: wide ? top + 12 : top, y1: low, cap };
  }

  /* 取景：水面、月球（最後一幕是整條軌道）剛好放進那一塊。鏡頭的焦距固定，用前進、後退來改大小，星星才不會跟著脹縮 */
  function frameUp(s) {
    const { ce, se, A } = s, cx = cos(s.x), sx = sin(s.x), f = H * (wide ? 1.55 : 1.15), r = room(s), q = 1.012;
    /* 橢球投影在畫面上仍是橢圓，S 是它的 2×2 矩陣 */
    const S = [0, 0, 0]; [[cx * A[0], sx * se * A[0]], [-sx * A[1], cx * se * A[1]], [0, ce * A[2]]].forEach(([x, y]) => { S[0] += x * x; S[1] += x * y; S[2] += y * y });
    const det = S[0] * S[2] - S[1] * S[1], rim = (x, y) => q / sqrt((S[2] * x * x - 2 * S[1] * x * y + S[0] * y * y) / det), hi = q * A[0] * s.sun * (1 - s.ring);
    /* 標籤排在水面外圍，左、右、上、下各要留幾像素 */
    const edge = key(s.p, [.12, [15, 17, 8, 24]], [.165, [62, 62, 54, 54]], [.57, [62, 62, 54, 54]], [.62, [46, 12, 10, 30]], [.75, [46, 12, 10, 30]], [.80, [12, 12, 16, 36]], [.91, [12, 12, 16, 36]], [.95, [6, 6, 28, 32]]).map(x => x * big);
    let D = 8, u = 100, b; const skirt = ([a, b, c, d]) => [a - edge[0] / u, b + edge[1] / u, c - edge[3] / u, d + edge[2] / u], to = (x, y, z = 0) => { const k = D / (D + y * ce - z * se); return [x * k, (y * se + z * ce) * k, k] }, orb = a => to(RO * cos(a * rad), RO * sin(a * rad));
    for (let n = 0; n < 4; n++) {
      const add = (b, x, y, r = 0) => [min(b[0], x - r), max(b[1], x + r), min(b[2], y - r), max(b[3], y + r)], w = max(hi, q * sqrt(S[0])), h = max(hi, q * sqrt(S[2])), [mx, my, mk] = orb(s.moon); b = add(skirt([-w, w, -h, h]), mx, my, RM * mk + 6 / u);
      if (s.ring) { let all = [-w, w, -h, h]; for (let i = 0; i < 360; i += 15) { const [x, y, k] = orb(i); all = add(all, x, y, RM * k) } all = skirt(all); b = b.map((v, i) => mix(v, all[i], s.ring)) }
      const sw = (r.x1 - r.x0) / (b[1] - b[0]), sh = (r.y1 - r.y0) / (b[3] - b[2]); u = Math.pow(Math.pow(sw, -12) + Math.pow(sh, -12), -1 / 12); D = f / u;
    }
    const ox = (r.x0 + r.x1 - u * (b[0] + b[1])) / 2, oy = (r.y0 + r.y1 + u * (b[2] + b[3])) / 2;
    return { u, ox, oy, f, D, cap: r.cap, k: (x, y) => orb(Math.atan2(y, x) / rad)[2], at(x, y, z) { const [a, b] = to(x, y, z); return [ox + a * u, oy - b * u] }, rim: (x, y) => u * rim(x, y) };
  }

  /* 光在水面會轉彎，隔著水看到的臺灣，不在直線投影的位置上。照著色器的算法把視線走一遍，試幾次就找得到它在畫面上的哪裡 */
  function through(s, v, goal) {
    const { ce, se, A } = s, c = cos(s.x), n = sin(s.x), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], go = (a, b, t) => a.map((x, i) => x + b[i] * t), unit = a => { const l = hypot(...a); return a.map(x => x / l) };
    const local = ([x, y, z]) => [(x * c + y * n) / A[0], (y * c - x * n) / A[1], z / A[2]], C = [0, -v.D * ce, v.D * se], to = v.at(...goal); let [X, Y] = to;
    for (let i = 0; i < 5; i++) {
      const p = (X - v.ox) / v.f, q = (v.oy - Y) / v.f, d = unit([p, q * se + ce, q * ce - se]), o = local(C), k = local(d), a = dot(k, k), b = dot(o, k), h = b * b - a * (dot(o, o) - 1); if (h < 0) break;
      const P = go(C, d, (-b - sqrt(h)) / a), l = local(P), g = [l[0] / A[0], l[1] / A[1], l[2] / A[2]], N = unit([g[0] * c - g[1] * n, g[0] * n + g[1] * c, g[2]]), m = dot(N, d), r = go(d.map(x => x * BEND), N, -(BEND * m + sqrt(1 - BEND * BEND * (1 - m * m))));
      const e = dot(P, r), f = e * e - dot(P, P) + 1; if (f < 0) break; const at = v.at(...go(P, r, -e - sqrt(f))); X += to[0] - at[0]; Y += to[1] - at[1];
    }
    return [X, Y];
  }

  /* 沒有 WebGL：同一套數字改推動 SVG 簡圖 */
  const still = el.querySelector('.still'), F = Object.fromEntries([...still.querySelectorAll('[data-f]')].map(e => [e.dataset.f, e]));
  function flat(s, v) {
    const n = x => x.toFixed(3), turn = a => `rotate(${n(-a)})`, a = Math.atan2(s.L[1], s.L[0]), x = RO * cos(s.moon * rad), y = RO * sin(s.moon * rad), big = [1.012 * s.A[0], 1.012 * s.A[1]];
    still.setAttribute('viewBox', `0 0 ${W} ${H}`); F.all.setAttribute('transform', `translate(${n(v.ox)} ${n(v.oy)}) scale(${n(v.u)})`); F.moon.setAttribute('transform', `translate(${n(x)} ${n(-y)})`); F.land.setAttribute('transform', turn(s.az - 121) + ' scale(.005)');
    [F.sea, F.top].forEach(g => { g.setAttribute('transform', turn(s.x / rad)); const e = [...g.children]; e.forEach((c, i) => { const k = e.length > 1 && !i ? 1.16 : 1; c.setAttribute('rx', n(big[0] * k)); c.setAttribute('ry', n(big[1] * k)) }) });
    F.dark.setAttribute('transform', turn(a / rad)); F.dim.setAttribute('cx', n(x * cos(a) + y * sin(a))); F.dim.setAttribute('cy', n(x * sin(a) - y * cos(a)));
    F.sun.setAttribute('cx', n(v.ox)); F.sun.setAttribute('cy', BAR); F.sun.setAttribute('rx', n(max(W * .45, 260))); F.sun.setAttribute('opacity', n(s.sun)); F.orbit.setAttribute('opacity', n(.5 * s.ring));
  }

  /* ---------- 疊在畫面上的標籤與細線 ---------- */
  const fade = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d));
  const show = (k, v) => { const x = G[k]; v = +v.toFixed(3); if (x.on !== v) { x.on = v; x.e.style.opacity = v; x.e.style.display = v ? '' : 'none' } return v > 0 };
  const set = (e, o) => { for (const k in o) e.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]) }, say = (e, t) => { if (e.textContent !== t) e.textContent = t };
  const pol = (v, r, a) => v.at(r * cos(a * rad), r * sin(a * rad)), line = pts => 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L'), arc = (v, r, a, b) => Array.from({ length: 13 }, (_, i) => pol(v, r, a + (b - a) * i / 12));
  const level = (s, a) => { const t = a * rad - s.x; return 1 / hypot(cos(t) / s.A[0], sin(t) / s.A[1]) };          /* 赤道上，方位 a 的水面有多高 */
  function paint(s, v) {
    const p = s.p, m = s.moon; let nx = cos(m * rad), ny = sin(m * rad) * s.se; const n = hypot(nx, ny); nx /= n; ny /= n;       /* (nx, ny)：畫面上，從地球指向月球的方向 */
    if (show('side', fade(p, .045, .075, .115, .145))) [[nx, ny], [-nx, -ny], [-ny, nx], [ny, -nx]].forEach(([x, y], i) => {
      if (!i) { const c = pol(v, RO, m), gap = hypot(c[0] - v.ox, c[1] - v.oy) - RM * v.u - v.rim(x, y), t = Math.atan2(y, x) + .55 * clamp((58 - gap) / 30); x = cos(t); y = sin(t) }       /* 小螢幕上月球離水面很近，靠月球的標籤就往旁邊讓 */
      const r = v.rim(x, y) + (13 + 15 * abs(x) + 7 * abs(y)) * big; set(G.side.t[i], { x: v.ox + x * r, y: v.oy - y * r }) });
    /* 臺灣：點浮在水面上，一條細線連到地面，線有多長就是水有多深 */
    const on = fade(p, .145, .175, .565, .59); tag.style.opacity = clock.style.opacity = on.toFixed(3);
    if (show('tw', on)) {
      const f = 23.5 * rad, a = s.az * rad, d = [cos(f) * cos(a), cos(f) * sin(a), sin(f)], w = 1 / hypot(cos(f) * cos(a - s.x) / s.A[0], cos(f) * sin(a - s.x) / s.A[1], sin(f) / s.A[2]);
      const g0 = g ? through(s, v, d) : v.at(...d), g1 = v.at(...d.map(q => q * w)), out = (x, y, t) => { const a = cos(t), b = sin(t), r = 15 + (22 * abs(a) + 19 * abs(b)) * big * big; return [x + a * r, y - b * r] };
      /* 名牌跟著臺灣轉；第三幕停在月球那條線旁邊，等臺灣轉過來，才不會蓋住 12° */
      const k = ramp(p, .335, .375), r = v.rim(nx, ny), t = out(g1[0], g1[1], Math.atan2(v.oy - g1[1], g1[0] - v.ox)), t2 = out(v.ox + nx * r, v.oy - ny * r, Math.atan2(ny, nx) + .8);
      set(G.tw.l[0], { d: line([g0, g1]) }); G.tw.c.forEach(c => set(c, { cx: g1[0], cy: g1[1] })); tag.style.transform = `translate3d(${mix(t[0], t2[0], k).toFixed(1)}px,${mix(t[1], t2[1], k).toFixed(1)}px,0) translate(-50%,-50%)`;
      const q = ((s.az - m) % 180 + 180) % 180, mm = Math.floor(s.h * 60 + 1e-6); say(tag.lastElementChild, q < 8 || q > 172 ? '滿潮' : abs(q - 90) < 8 ? '乾潮' : q < 90 ? '退潮' : '漲潮');
      say(clock.lastElementChild, `${Math.floor(mm / 60)} 小時 ${String(mm % 60).padStart(2, '0')} 分`); clock.style.transform = `translate3d(${left}px,${BAR + (W >= 960 ? 60 : 16)}px,0)`;
    }
    /* 月球一天走過的 12°：虛線是昨天的位置 */
    if (show('lag', fade(p, .375, .42, .565, .59))) {
      const r0 = level(s, m) + .09, r1 = RO - RM - .05, k = G.lag, o = pol(v, RO, START), q = pol(v, mix(r0, r1, .58), (START + m) / 2); set(k.l[0], { d: line([...arc(v, r1, START, m), ...arc(v, r0, m, START)]) + 'Z' });
      set(k.l[1], { d: line([pol(v, r0, m), pol(v, r1, m)]) }); set(k.l[2], { d: line([pol(v, r0, START), pol(v, r1, START)]) }); set(k.c[0], { cx: o[0], cy: o[1], r: RM * v.u * v.k(cos(START * rad), sin(START * rad)) }); set(k.t[0], { x: q[0], y: q[1] });
    }
    /* 大潮、小潮：虛線圈是滿潮時水面到的高度，和乾潮那一側水面的距離，就是潮差 */
    const duo = fade(p, .645, .68, .895, .92);
    if (show('range', duo)) {
      const k = G.range, hi = v.rim(cos(s.x), sin(s.x)), t = s.x + (cos(s.x - (m + 180) * rad) > 0 ? -1 : 1) * Math.PI / 2, x = cos(t), y = sin(t), lo = v.rim(x, y); set(k.c[0], { cx: v.ox, cy: v.oy, r: hi });
      const o = (1 - ramp(p, .75, .775)).toFixed(3), w = hi + (10 + 15 * abs(y) + 8 * abs(x)) * big; [[-y, x, w], [-x, -y, (lo + hi) / 2]].forEach(([x, y, r], i) => { const e = k.t[i + 1]; set(e, { x: v.ox + x * r, y: v.oy - y * r }); e.style.opacity = o });
      /* 乾潮寫在水面和虛線圈之間；小手機上那條縫放不下橫排的兩個字，就改成直排 */
      [...k.t[2].children].forEach((e, i) => hi - lo < 40 * big ? set(e, { x: v.ox - x * (lo + hi) / 2, dy: i ? '1.12em' : '-.56em' }) : ['x', 'dy'].forEach(n => e.removeAttribute(n)));
      set(k.l[0], { d: line([[v.ox + x * lo, v.oy - y * lo], [v.ox + x * hi, v.oy - y * hi]]) }); const r = hi + (9 + 14 * abs(x) + 8 * abs(y)) * big; set(k.t[0], { x: v.ox + x * r, y: v.oy - y * r });
    }
    if (show('axis', duo)) {
      /* 從地球指向太陽的線，遇到月球就斷開 */
      const k = G.axis, r0 = v.rim(0, 1) / v.u + .1, dx = RO * cos(m * rad), y = RO * sin(m * rad), c = sqrt(max(0, (RM + .09) ** 2 - dx * dx)), top = [v.ox, BAR + 26];
      set(k.l[0], { d: c ? line([pol(v, r0, 90), pol(v, y - c, 90)]) + line([pol(v, y + c, 90), top]) : line([pol(v, r0, 90), top]) }); set(k.l[1], { d: line([pol(v, level(s, m) + .1, m), pol(v, RO - RM - .09, m)]) }); set(k.t[0], { x: v.ox + 28 * big, y: BAR + 34 });
    }
    if (show('phase', duo * clamp((abs(m - 135) - 22) / 14))) { const q = pol(v, RO, m), x = -sin(m * rad), y = cos(m * rad), r = RM * v.u + (11 + 15 * abs(x) + 8 * abs(y)) * big; say(G.phase.t[0], m < 135 ? '朔' : '上弦'); set(G.phase.t[0], { x: q[0] + x * r, y: q[1] - y * r }) }
    /* 最後一幕：四個月相各在哪裡、是大潮還是小潮。月球走到附近時亮起來 */
    if (show('month', ramp(p, .955, .985))) [90, 180, 270, 360].forEach((a, i) => {
      /* 朔、望寫在軌道外面，一行；上弦、下弦寫在軌道裡面，兩行（軌道太小就移到外面） */
      const q = pol(v, RO, a), r = RM * v.u, h = i % 2, out = v.u * .93 < 42 ? -1 : 1, x = q[0] - h * (i - 2) * out * (r + 29 * big), y = q[1] + (1 - h) * (i - 1) * (r + 16 * big), near = abs(((m - a) % 360 + 540) % 360 - 180), o = (.68 + .32 * ramp(near, 48, 18)).toFixed(2);
      [0, 4].forEach((j, n) => { const e = G.month.t[i + j], d = n ? 1 : -1; set(e, { x: x + (1 - h) * d * (n ? 14 : 18) * big, y: y + h * d * 9 * big }); e.style.opacity = o });
    });
  }

  let seen = 0, lit = false, run = 0; const me = Tides.scene(el, {
    live: true,
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Tides.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (!g) return; g.onload = () => me.redraw();
      g.texture('earth', Tides.asset('earth.webp'), { mip: true, wrap: true }).then(() => { lit = true; me.redraw() });
      /* 月面照片先縮成 256 見方：這裡的月亮很小，直接取樣大圖會閃 */
      const i = new Image(); i.onload = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 256, 256); g.texture('moon', c, { mip: true }) }; i.src = Tides.asset('moon.webp');
    },
    frame(p, t, dt) {
      cap(p); if (pin.clientWidth !== W || pin.clientHeight !== H) measure();
      /* 捲到底以後，月球自己慢慢繞下去；往回捲就倒回來 */
      if (p < .9) run = 0; else if (!Tides.still.matches) run += dt * 16 * ramp(p, .97, 1);
      if (lit) seen = Tides.still.matches ? 1 : min(1, seen + dt * 1.4);
      const s = sky(p, run % 360), v = frameUp(s), r = max(W * 1.15, 520), M = [RO * cos(s.moon * rad), RO * sin(s.moon * rad), 0]; paint(s, v); if (!g) return flat(s, v);
      g.set({ V: [v.ox / H, 1 - v.oy / H, v.f / H, v.D], E: [s.ce, s.se], Q: [wide ? right / H : 9, 1 - v.cap / H], W: [cos(s.x), sin(s.x)], A: s.A, L: s.L, M, U: [v.ox / H, 1 + (r - BAR - mix(-30, 13, s.sun)) / H, r / H, 1 - BAR / H], spin: ((s.az - 121) % 360) * rad, sun: s.sun, ring: s.ring, tail: key(p, [.37, .5], [.41, .16], [.57, .16], [.65, .5]), seen }).draw(t, dt);
    }
  });
});
/* 聖嬰：一塊切下來的赤道太平洋，正面是剖面，上面是海面。只有一個狀態 v（−1 反聖嬰、0 正常、1 聖嬰），捲動推著 v 走，
   海溫、斜溫層、雨雲、風、湧升流全部由 v 算出來，數字和第 17 節的模擬器（src/sims4/enso.js）同一組。
   方塊由著色器畫；雲、雨、風和箭頭畫在第二張畫布；字是一般的元素。三者用同一套投影：
   正面不變形（才看得出斜溫層的斜率），往後面縮向右上方的消失點。座標一律是 CSS 像素，y 向下。 */
Tides.add(() => {
  const el = document.querySelector('.enso'); if (!el) return;
  const { ramp, mix, clamp, still } = Tides, $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const pin = $('.pin'), safe = $('.safe'), box = $('canvas'), air = $('.enso-air'), tabs = $('.enso-tabs'), read = $('.enso-read'), wide = matchMedia('(min-aspect-ratio:11/10) and (min-width:40rem)');

  /* ---------- 狀態 → 數字。三個錨點之間直線內插，和 SIM.enso 相同 ---------- */
  const year = v => { const at = (a, b, c) => v >= 0 ? b + (c - b) * v : b + (b - a) * v; return { v, wind: at(1.3, 1, .2), low: (at(137, 145, 190) - 120) / 160, edge: at(175, 190, 225), west: at(29.6, 29, 28.2), east: at(19.3, 21, 25.5) } };
  const deep = (s, u) => 90 + 120 * s.wind * (.5 - u);                /* 斜溫層的深度（公尺）。u：由西到東 0–1，也就是東經 120° 到西經 80° */
  const warmth = (s, u) => { const f = l => 1 / (1 + Math.exp((l - s.edge) / 16)), e = f(280); return s.east + (s.west - s.east) * (f(120 + 160 * u) - e) / (f(120) - e) };
  /* 海溫（攝氏）的顏色，著色器和底下的色帶共用 */
  const HEAT = [[11, [.020, .105, .300]], [16, [.040, .260, .640]], [20.5, [.090, .490, .890]], [23.8, [.460, .790, .940]], [25.8, [.970, .890, .700]], [27.4, [1, .690, .330]], [29, [.985, .440, .120]], [30.2, [.900, .290, .050]]];
  const heat = t => 'rgb(' + HEAT.slice(1).reduce((c, [b, k], i) => { const q = ramp(t, HEAT[i][0], b); return c.map((v, n) => mix(v, k[n], q)) }, HEAT[0][1]).map(v => Math.round(v * 255)) + ')';

  /* ---------- 方塊 ---------- */
  const FRAG = `
uniform vec4 B,S,Q;uniform vec3 V;uniform vec2 O[6];uniform float K,dk,hm;uniform sampler2D land;
/* B：正面的左、右、平均海面、底。V：消失點、深度÷焦距。O：外框六個角。K：一個 CSS 像素有幾個畫布像素
   S：東風、暖池東緣的經度、西邊與東邊的海溫。Q：海面傾斜、每公尺幾像素、雨雲的位置、離地多高。hm：最高的山 */
float surf(float x){return B.z+Q.x*((x-B.x)/(B.y-B.x)-.5);}
float pool(float l){return 1./(1.+exp((l-S.y)/16.));}
float sst(float u,float z){float l=120.+160.*u-z*(24.+36.*(noise(vec2(u*6.+3.,z*2.5+T*.015))-.5)),e=pool(280.);return mix(S.w,S.z,(pool(l)-e)/(pool(120.)-e));}   /* 暖池的邊緣往北（畫面後方）偏東 */
float temp(float u,float d){float y=d-90.-120.*S.x*(.5-u);return mix(mix(15.5,11.,clamp(d/205.,0.,1.)),sst(u,0.),1./(1.+exp(y/(y<0.?13.:7.))));}
vec3 heat(float t){vec3 c=vec3(${HEAT[0][1]});${HEAT.slice(1).map(([b, k], i) => `c=mix(c,vec3(${k}),smoothstep(${HEAT[i][0].toFixed(1)},${b.toFixed(1)},t));`).join('')}return c;}
float outline(vec2 q){float d=1e9,s=1.;vec2 p=O[5];for(int i=0;i<6;i++){vec2 c=O[i],e=p-c,w=q-c,b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 k=bvec3(q.y>=c.y,q.y<p.y,e.x*w.y>e.y*w.x);if(all(k)||all(not(k)))s=-s;p=c;}return s*sqrt(d);}
float wave(vec2 v){vec2 d=vec2(T*(2.+5.*S.x),T*1.3);return noise((v+d)*.17)+.55*noise((v+d.yx*1.4+40.)*.41);}
void main(){
  vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K,r=q-V.xy;float X0=B.x,X1=B.y,W=X1-X0,Y=B.w,D=V.z,a=0.;vec3 c=vec3(0.);
  if(q.x<X0-W*.3||q.x>O[3].x+W*.2||q.y<O[2].y-hm-4.||q.y>Y+W*.3){gl_FragColor=vec4(0.);return;}
  /* 視線上的點是 V.xy+r*s：s=1 在正面，s=1+D 在背面。s0 是進入方塊的地方，s1 是離開的地方，sT 是碰到海面的地方 */
  float s0=max(1.,q.x>X1?(X1-V.x)/r.x:1.),s1=min(1.+D,(X0-V.x)/r.x),sT=(B.z+Q.x*((V.x-X0)/W-.5)-V.y)/(r.y-Q.x*r.x/W);
  vec2 p=V.xy+r*s0;float cov=1.-smoothstep(-.75/K,.75/K,outline(q)),in0=(p.x-X0)/W,top=surf(p.x),f=(p.y-top)/(Y-top);
  vec3 stone=mix(vec3(.93,.945,.96),vec3(.215,.24,.27),dk);bool hill=false;
  if(s0<s1&&p.y<=Y){
    /* 兩端的陸地：沿視線一步一步找，第一個低於地形的點就是看到的山 */
    float end=clamp(sT,s0,s1),in1=(V.x+r.x*end-X0)/W;
    if(min(in0,in1)<.26||max(in0,in1)>.8){float was=9.,ps=s0;
      for(int i=0;i<18;i++){float s=mix(s0,end,float(i)/17.);vec2 o=V.xy+r*s,g=vec2((o.x-X0)/W,(s-1.)/D);float h=(texture2D(land,g).r-.2)*1.25*hm,up=surf(o.x)-o.y-h;if(h<0.)up=max(up,.6);
        if(up<0.){hill=true;if(i==0)c=stone*(q.x>X1?.80:.95);else{s=mix(s,ps,clamp(up/(up-was),0.,1.));o=V.xy+r*s;c=stone*mix(mix(.55,.50,dk),mix(1.06,1.75,dk),texture2D(land,vec2((o.x-X0)/W,(s-1.)/D)).g);}break;}
        was=up;ps=s;}}
    if(hill)a=1.;
    else if(p.y>top){a=cov;                            /* 切面 */
      if(q.x>X1)c=stone*(.80*mix(1.,.86,f)+.25*exp(-(q.x-X1)/3.));
      else{float y=p.y-top,x=(q.x+y*.42)/W;c=heat(temp(in0,y/Q.y));c*=mix(1.06,.84,f)+.10*(1.-in0)*(1.-f);
        float ray=noise(vec2(x*17.+T*.05,2.+T*.03))*noise(vec2(x*7.-T*.04,7.));c+=(c*.13+.025)*smoothstep(.12,.65,ray)*exp(-f*2.4);       /* 照進水裡的光 */
        c+=(c*.9+.05)*exp(-(Y-q.y)/7.)*.55+vec3(1.,.97,.92)*.16*exp(-y/3.5);float w=in0*1.7+f*.35;c+=.045*(smoothstep(.40,.42,w)-smoothstep(.66,.68,w))*(1.-f*.7);
        float e=min(in0-.052-.030*pow(f,.8)-.014*(noise(vec2(f*5.,3.))-.5),1.-in0-.060-.036*pow(f,.7)-.016*(noise(vec2(f*6.,9.))-.5))*W;c=mix(stone*mix(.97,.84,f),c,smoothstep(-.6,.6,e));if(e>0.)c*=1.-.28*exp(-e/(W*.018));}
    }else if(sT<=s1){                                  /* 海面 */
      vec2 o=V.xy+r*sT;float u=(o.x-X0)/W,z=(sT-1.)/D;c=heat(sst(u,z));vec2 w=vec2(u,z*.42)*pow(W,.45)*24.4;float n0=wave(w);
      vec2 n=vec2(wave(w+vec2(1.6,0.))-n0,wave(w+vec2(0.,1.6))-n0)*(.30+.55*min(S.x,1.3))/(1.+2.2*z);c*=1.+n.x*.9-n.y*.55;
      c=mix(c,mix(vec3(.97,.985,1.),vec3(.34,.42,.52),dk),pow(1.-clamp(.30+n.y*.9,0.,1.),4.)*mix(.62,.34,dk));c+=vec3(1.,.98,.95)*pow(clamp(1.-length(n+vec2(.10,.13))*2.6,0.,1.),14.)*.8;
      vec2 l=vec2((u-Q.z)/.12,(z-.5)/.42);c*=1.-.34*exp(-dot(l,l));float m=texture2D(land,vec2(u,z)).r;c=mix(c,vec3(.96,.99,1.),.55*smoothstep(.13,.19,m));c=mix(c,stone*mix(.9,1.3,dk),smoothstep(.193,.205,m));a=max(cov,step(outline(q),0.));}
  }
  if(a>0.){if(!hill){float e=q.y-surf(q.x);c+=.75*exp(-e*e*1.6)*step(X0,q.x)*step(q.x,X1);e=q.x-X1;if(q.y>surf(X1))c+=.55*exp(-e*e*1.4);}c*=a;}      /* 磨亮的稜線 */
  if(a<1.&&r.y>0.){                                    /* 底下：日間是影子，夜間是透過方塊的光 */
    float s=(Y+Q.w-V.y)/r.y,z=(s-1.)/D,u=(V.x+r.x*s-X0)/W,k=smoothstep(-.09,.10,u)*smoothstep(-.09,.10,1.-u)*smoothstep(-.62,.50,z)*(1.-smoothstep(.6,1.5,z));k*=k;vec3 g=heat(sst(clamp(u,0.,1.),0.));
    float b=k*.46*(1.-dk);c+=(mix(vec3(.10,.15,.24),g*.7,.35)*b+g*k*.30*dk)*(1.-a);a+=b*(1.-a);}
  gl_FragColor=vec4(clamp(c,0.,1.)+(hash(gl_FragCoord.xy)-.5)/255.*step(.002,a),a);}`;

  /* ---------- 只算一次的圖：地形、雨雲。一小段一小段算，才不會卡住捲動 ---------- */
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }, soft = t => t * t * (3 - 2 * t), sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const noise = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = soft(a - i), v = soft(b - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) };
  const fbm = (a, b) => noise(a, b) * .5 + noise(a * 2.1 + 7, b * 2.1) * .27 + noise(a * 4.3, b * 4.3 + 5) * .15 + noise(a * 8.9 + 3, b * 8.9) * .08;
  const each = async (n, f) => { let t = performance.now(); for (let i = 0; i < n; i++) { f(i); if (performance.now() - t > 7) { await new Promise(r => setTimeout(r)); t = performance.now() } } };
  /* 兩端的陸地：左邊是低丘和小島，右邊是一道高山。R 是高度（0.2 是海平面），G 是打好光的明暗 */
  async function terrain() {
    const w = 560, h = 176, c = sheet(w, h), k = c.getContext('2d'), im = k.createImageData(w, h), E = new Float32Array(w * h).fill(-1), at = (i, j) => Math.max(0, E[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)]);
    const isles = [[.118, .80, .030, .13], [.155, .62, .022, .09], [.088, .34, .020, .08], [.182, .84, .016, .07], [.128, .47, .012, .05]];
    await each(h, j => {
      const z = 1 - j / (h - 1), a = .050 + .030 * z + .068 * (fbm(z * 4 + 2, .5) - .5), b = .062 + .040 * z + .052 * (fbm(z * 5 + 9, 3.3) - .5);
      for (let i = 0; i < w; i++) {
        const u = i / (w - 1); let e; if (u > .27 && u < .82) continue;
        if (u < .5) { e = (a - u) / .045 + (fbm(u * 34, z * 11) - .5) * .9; if (e > 0) e = Math.min(1, e) * (.10 + .38 * fbm(u * 30 + 4, z * 9)); for (const [m, n, r, s] of isles) { const q = ((u - m) / r) ** 2 + ((z - n) / s) ** 2; if (q > 4) continue; const d = 1 - Math.sqrt(q) + (fbm(u * 60, z * 18 + m * 99) - .5) * 1.1; e = Math.max(e, d * (d > 0 ? .5 : .7)) } }
        else { e = (u - 1 + b) / .055 + (fbm(u * 40, z * 12) - .5) * .7; if (e > 0) e = soft(clamp(e * .75)) * (.35 + .95 * (1 - Math.abs(2 * fbm(u * 26, z * 7 + 3) - 1)) ** 1.6) }
        E[j * w + i] = clamp(e, -1, 1);
      }
    });
    await each(h, j => { for (let i = 0; i < w; i++) { const n = j * w + i, e = E[n], x = (at(i + 1, j) - at(i - 1, j)) * 20, z = (at(i, j - 1) - at(i, j + 1)) * 14, near = (at(i - 4, j) + at(i + 4, j) + at(i, j - 4) + at(i, j + 4)) / 4; im.data[n * 4] = 255 * (.2 + e * (e > 0 ? .8 : .2)); im.data[n * 4 + 1] = 255 * clamp(.18 + .82 * Math.max(0, (x * .55 + z * .38 + .74) / Math.sqrt(x * x + 1 + z * z)) + (e - near) * 1.4); im.data[n * 4 + 3] = 255 } });
    k.putImageData(im, 0, 0); return c;
  }
  /* 積雨雲：一團橢球加雜訊當密度，讓光從左上方穿過去，再從正面看。存成每個像素的 [亮度, 不透明度]，換日間夜間時只要重新上色 */
  async function cloud() {
    const X = 76, Y = 66, Z = 30, N = X * Y * Z, D = new Float32Array(N), L = new Float32Array(N).fill(1), A = new Float32Array(N).fill(1), n = 340, m = 292, out = new Float32Array(n * m * 2);
    const body = [[-.31, .08, .11, .08], [-.17, .11, .15, .12], [.02, .12, .17, .13], [.20, .10, .14, .11], [.32, .07, .08, .065], [-.17, .25, .15, .14], [.02, .29, .18, .17], [.17, .24, .13, .13], [-.09, .43, .15, .13], [.07, .46, .16, .14], [-.02, .59, .14, .10], [.11, .62, .13, .09], [-.13, .69, .14, .065], [.05, .715, .19, .078], [.23, .715, .16, .055], [.37, .71, .10, .032]];
    const P = Float32Array.from({ length: 4096 }, (_, i) => hash(i * .37, i * .11 + 3)), q = (i, j, k) => P[(i & 15) | ((j & 15) << 4) | ((k & 15) << 8)];
    const puff = (a, b, c) => { const i = Math.floor(a), j = Math.floor(b), k = Math.floor(c), u = soft(a - i), v = soft(b - j), w = soft(c - k), f = k => mix(mix(q(i, j, k), q(i + 1, j, k), u), mix(q(i, j + 1, k), q(i + 1, j + 1, k), u), v); return 1 - Math.abs(2 * mix(f(k), f(k + 1), w) - 1) };
    await each(Z * Y, r => {                          /* 密度：三層大小不同的雲塊 */
      const y = (1 - (r % Y + .5) / Y) * .86, z = ((Math.floor(r / Y) + .5) / Z - .5) * .42;
      const near = body.map(([u, v, w, h]) => [u, w, ((y - v) / h) ** 2 + (.95 * z / Math.max(w, h)) ** 2]).filter(q => q[2] < 2.25); if (!near.length) return;
      for (let i = 0; i < X; i++) { const a = (i + .5) / X - .5; let e = 9; for (const [u, w, q] of near) e = Math.min(e, ((a - u) / w) ** 2 + q); if (e > 2.25) continue; e = 1 - Math.sqrt(e); e = (e + (puff(a * 11 + 5, y * 11 + 5, z * 11 + 5) - .66) * .62 + (puff(a * 23 + 5, y * 23, z * 23 + 9) - .62) * .4 + (puff(a * 47, y * 47 + 4, z * 47) - .6) * .2) * 6; if (e > 0) D[r * X + i] = Math.min(1, e) * soft(clamp((y - .004) / .03)) }
    });
    const lit = (i, j, k) => { if (i < 0 || i >= X || k < 0 || k >= Z) return 1; const c = (k * Y + j) * X + i; return L[c] * Math.exp(-.4 * D[c]) };
    await each(Y - 1, r => { for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) { const c = (k * Y + r + 1) * X + i, a = Math.floor(i - .6), b = Math.floor(k - .5), u = i - .6 - a, v = k - .5 - b; L[c] = mix(mix(lit(a, r, b), lit(a + 1, r, b), u), mix(lit(a, r, b + 1), lit(a + 1, r, b + 1), u), v); A[c] = A[c - X] * Math.exp(-.1 * D[c - X]) } });      /* L：斜射的陽光，A：頭頂的天光 */
    await each(m, j => {
      for (let i = 0; i < n; i++) {
        const w = (a, b) => (noise(i / 9 + a, j / 9) - .5) * 1.5 + (noise(i / 3.4 + b, j / 3.4 + 9 - b) - .5) * 1.1, u = clamp(i / n * X - .5 + w(0, 0), 0, X - 1.01), v = clamp(j / m * Y - .5 + w(9, 5) * (j / m < .93 ? 1 : .3), 0, Y - 1.01), a = u | 0, b = v | 0, f = u - a, h = v - b, see = (V, c) => mix(mix(V[c], V[c + 1], f), mix(V[c + X], V[c + X + 1], f), h); let T = 1, s = 0;
        for (let k = 0; k < Z && T > .02; k++) { const c = (k * Y + b) * X + a, d = see(D, c); if (d < .01) continue; const o = 1 - Math.exp(-d * .85); s += T * o * (see(L, c) * .78 + see(A, c) * .22); T *= 1 - o }
        if (T < .996) { out[(j * n + i) * 2] = clamp(s / (1 - T)); out[(j * n + i) * 2 + 1] = 1 - T }
      }
    });
    return { out, n, m };
  }
  function tint({ out, n, m }, dark) {
    const c = sheet(n, m), k = c.getContext('2d'), im = k.createImageData(n, m), [lo, mid, hi] = dark ? [[30, 39, 51], [146, 159, 176], [250, 252, 255]] : [[108, 125, 146], [194, 204, 216], [249, 251, 253]];
    for (let a = 0; a < n * m; a++) { const q = 2 * out[a * 2] ** .75; for (let z = 0; z < 3; z++) im.data[a * 4 + z] = q < 1 ? mix(lo[z], mid[z], q) : mix(mid[z], hi[z], q - 1); im.data[a * 4 + 3] = 255 * out[a * 2 + 1] } k.putImageData(im, 0, 0); return c;
  }

  /* ---------- 版面：上面讓給年份標籤，下面讓給最高的字幕，方塊放在中間剩下的地方。最後一段字幕比較高，那時數字已經收起來，方塊往上讓一點就好 ---------- */
  let g, G, dark, mist, puff = {}, stale = true;
  const title = $('.beat.top'), caps = $$('.beat:not(.top)'), last = caps.pop();
  function fit() {
    const W = pin.clientWidth, H = safe.clientHeight, big = wide.matches, left = big ? W * .36 + 20 : 16, right = big ? W - Math.max(28, W / 2 - 660) : W - 14, top = tabs.offsetTop + tabs.offsetHeight + (big ? 24 : 8), rh = read.offsetHeight;
    const low = big ? H - clamp(H * .07, 18, 60) : Math.min(...caps.map(b => b.offsetTop)) - clamp(H * .036, 12, 32), bw = (right - left) / 1.1, gap = clamp((low - rh - top) * .1, 22, 44), yb = low - rh - gap, A = yb - top;
    const fh = Math.min(A * .35, bw * .42), face = Math.min(A * .20, bw * .26), sky = A - fh - face, k1 = .78, cw = Math.min(bw * .46, sky * .98), lift = sky * .09, y0 = yb - fh, d = Math.min(2, devicePixelRatio || 1);
    Object.assign(read.style, { top: low - rh + 'px', left: left + 'px', right: W - left - bw + 'px' });
    const cv = Math.round(W * d), ch = Math.round(pin.clientHeight * d); if (air.width !== cv || air.height !== ch) { air.width = cv; air.height = ch }
    G = { W, H, d, big, bw, x0: left, x1: left + bw, y0, yb, face, m: fh / 205, tilt: Math.min(bw * .057, fh * .2), dz: 1 / k1 - 1, vy: y0 - face / (1 - k1), hm: bw * .085, gap: gap * .36, cloud: cw, lift, fh, size: (bw / 327) ** .35, bar: low - rh - (big ? 14 : 9), Y: 0, iw: innerWidth, ih: innerHeight };
    const head = title.offsetTop + title.offsetHeight, peak = y0 - face - lift - cw * .85; G.drop = big ? 0 : Math.max(head + 14, head + (H - head - yb + peak) * .42) - peak; G.rise = big ? 0 : Math.max(0, yb + 26 - last.offsetTop); stale = true;
  }
  /* 深淺。前面幾段是深色的，這一段在日間模式是白的：捲進來時先跟著暗，黏住的那一刻才開燈，就看不到黑白之間的硬邊 */
  let lamp = -1, entry = false; const night = e => getComputedStyle(e).colorScheme.includes('dark'), root = document.documentElement, prev = el.previousElementSibling;
  function light() { const on = el.classList.contains('dark'), r = el.getBoundingClientRect(), off = entry && r.top > (on ? 2 : 40); if (off !== on) { el.classList.toggle('dark', off); tone(); if (r.bottom > 24) document.body.dataset.bar = dark ? 'dark' : 'light' } }
  function tone() { dark = night(el); entry = !still.matches && !night(root) && !!prev && night(prev); el.classList.toggle('enso-dk', dark); if (mist) for (const k of [dark, night(root)]) puff[k] ??= tint(mist, k) }
  /* 方塊座標 → 畫面。u：由西到東，y：離海面幾像素，z：由近到遠 0–1 */
  const sea = (s, u) => G.y0 + G.Y + G.tilt * s.wind * (u - .5), far = (X, Y, z = 1) => { const k = 1 / (1 + z * G.dz), v = G.vy + G.Y; return [G.vx + (X - G.vx) * k, v + (Y - v) * k, k] }, at = (s, u, y = 0, z = .5) => far(G.x0 + u * G.bw, sea(s, u) - y, z);

  /* ---------- 第二張畫布：環流、雨雲、風、斜溫層、湧升流 ---------- */
  const c = air.getContext('2d'), white = a => `rgba(255,255,255,${a})`;
  const line = pts => { c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.stroke() }, tip = (X, Y, an, q) => line([[X - Math.cos(an + .66) * q, Y - Math.sin(an + .66) * q], [X, Y], [X - Math.cos(an - .66) * q, Y - Math.sin(an - .66) * q]]);
  const fade = (a, x0, y0, x1, y1) => { const q = c.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, white(a)); q.addColorStop(1, white(0)); return q };
  /* 一條流線：底下一條淡的，上面有幾段亮的順著走 */
  function stream(path, rgb, a, w, off, gap = 150) { c.lineWidth = w; c.strokeStyle = `rgba(${rgb},${a * .26})`; c.stroke(path); for (const [l, q] of [[52, .22], [34, .30], [16, .55]]) { c.setLineDash([l, gap - l]); c.lineDashOffset = l - off; c.strokeStyle = `rgba(${rgb},${a * q})`; c.stroke(path) } c.setLineDash([]) }
  function scenery(s, t, on) {
    const { d, size } = G, w = s.wind, ink = dark ? '226,235,245' : '40,52,66'; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, G.W, air.height / d); c.lineCap = c.lineJoin = 'round';
    const [cx, foot] = at(s, s.low), [sx, sy] = at(s, .935), cw = G.cloud * (1 + Math.max(0, -s.v) * .1), cb = far(0, sea(s, s.low))[1] - G.lift, yT = cb - cw * .70;
    if (on.loop > .01) {                              /* 沃克環流：從雲頂往東，在東邊下沉 */
      const r = Math.min(G.bw * .125, (sx - cx) * .3), a = on.loop * (.30 + .60 * w), lw = .9 + .9 * w;
      for (const i of [-1, 0, 1]) { const o = i * 6.2 * size, P = new Path2D(); P.moveTo(cx + cw * .30, yT + o); P.lineTo(sx - r, yT + o); P.quadraticCurveTo(sx - o, yT + o, sx - o, yT + r); P.lineTo(sx - o, sy - 22 - Math.abs(o)); stream(P, ink, a * (i ? .55 : 1), i ? lw * .8 : lw, t * (16 + 44 * w) + i * 53) }
      c.lineWidth = lw + .5; c.strokeStyle = `rgba(${ink},${a})`; tip(mix(cx + cw * .42, sx - r, .72), yT, 0, 8); tip(sx, sy - 16, Math.PI / 2, 9);
    }
    if (on.cloud > .01) {                             /* 雨和雲 */
      c.strokeStyle = dark ? '#a9cdf0' : '#4a7ab0'; c.lineWidth = 1.15 * size;
      for (let i = 0; i < 34; i++) { const f = (hash(i, 2) + t * (.8 + .4 * hash(i, 3))) % 1, X = cx - cw * .03 + (hash(i, 1) - .5) * cw * .50 - f * 6, Y = mix(cb - 5, foot + (hash(i, 5) - .5) * G.face * .4, f), l = cw * .054 * (.7 + .6 * hash(i, 4)); c.globalAlpha = on.cloud * .8 * Math.sin(Math.PI * f); line([[X, Y], [X - l * .22, Y + l]]) }
      for (const [k, a] of [[false, 1], [true, lamp]]) if (puff[k] && a > .01) { c.globalAlpha = on.cloud * a; c.imageSmoothingQuality = 'high'; c.drawImage(puff[k], cx - cw / 2, cb - cw * .845, cw, cw * .859) } c.globalAlpha = 1;
    }
    if (on.loop > .01) { const P = new Path2D(), X = cx + cw * .30; P.moveTo(X + cw * .16, foot - 4); P.quadraticCurveTo(X + 2, foot - 6, X - cw * .03, cb + 4); const a = on.loop * (.40 + .52 * Math.min(1, w)); stream(P, ink, a, 1.6, t * 40, 60); c.strokeStyle = `rgba(${ink},${a})`; c.lineWidth = 1.9; tip(X - cw * .03, cb + 3, -Math.PI / 2 - .12, 7) }      /* 雲底旁邊的上升氣流 */
    /* 近海面的東風：一根根往西走的箭，愈強就愈長、愈粗、愈快 */
    const rows = G.face < 40 ? 2 : 3; if (on.wind > .01) for (let j = 0; j < rows; j++) for (let i = 0; i < 4; i++) {
      const f = (i / 4 + j * .37 + t * .05 * (.2 + .8 * w)) % 1, a = Math.sin(Math.PI * f) ** .7 * on.wind; if (a < .02) continue;
      const u = mix(.90, s.low + .15, f), z = mix(.20, .78, j / (rows - 1)), [X, Y, k] = at(s, u, 5, z), [X2, Y2] = at(s, Math.min(.95, u + .17 * w), 5, z), an = Math.atan2(Y - Y2, X - X2), lw = (1.4 + 1.7 * w) * k * size, q = (4.6 + 4.4 * w) * k * size;
      c.strokeStyle = `rgba(6,30,66,${a * .22})`; c.lineWidth = lw + 2.2; tip(X, Y + .8, an, q); c.lineWidth = lw; c.strokeStyle = fade(a, X, Y, X2, Y2); line([[X, Y], [X2, Y2]]); c.strokeStyle = white(a); tip(X, Y, an, q);
    }
    /* 斜溫層：實線是現在，虛線是正常年的位置 */
    const layer = q => line(Array.from({ length: 25 }, (_, i) => { const u = .078 + .834 * i / 24; return [G.x0 + u * G.bw, sea(q, u) + deep(q, u) * G.m] })); c.lineWidth = 2;
    if (on.line > .01) { c.strokeStyle = white(.96 * on.line); layer(s) } if (on.ghost > .01) { c.setLineDash([1, 6]); c.strokeStyle = white(.9 * on.ghost); layer(year(0)); c.setLineDash([]) }
    /* 湧升流：強的時候穿過斜溫層直到海面，弱的時候上不來 */
    if (on.up > .01) for (let i = 0; i < 3; i++) {
      const u = .73 + i * .067, X = G.x0 + u * G.bw, y1 = sea(s, u) + G.m * 192, y0 = sea(s, u) + G.m * mix(deep(s, u) + 48, deep(s, u) * .4 + 6, clamp((w - .2) / .8)), a = on.up * (.45 + .5 * Math.min(1, w)), P = new Path2D(); P.moveTo(X + 7, y1); P.quadraticCurveTo(X + 6, mix(y0, y1, .4), X, y0 + 1);
      c.strokeStyle = fade(a, 0, y0, 0, y1); c.lineWidth = (1.1 + 1.5 * w) * size; c.stroke(P); c.setLineDash([9, 27]); c.lineDashOffset = -t * (8 + 24 * w) - i * 11; c.stroke(P); c.setLineDash([]); c.strokeStyle = white(a); tip(X, y0, -Math.PI / 2 - .1, (4.5 + 3 * w) * size);
    }
    /* 底下的色帶：赤道海溫由西到東。東西差愈大，兩端的顏色差愈多 */
    if (on.bar > .01) { const q = c.createLinearGradient(G.x0, 0, G.x1, 0); for (let i = 0; i <= 10; i++) q.addColorStop(i / 10, heat(warmth(s, i / 10))); c.globalAlpha = on.bar; c.strokeStyle = q; c.lineWidth = 3; line([[G.x0 + 1.5, G.bar], [G.x1 - 1.5, G.bar]]); c.globalAlpha = 1 }
    return { cx, cw, foot, sx, sy };
  }

  /* ---------- 字 ---------- */
  const by = k => Object.fromEntries($$(`[data-${k}]`).map(e => [e.dataset[k], e])), tag = by('tag'), num = by('n'), say = by('t'), thumb = tabs.querySelector('i'), btn = [...tabs.querySelectorAll('button')]; let now, half = 0;
  const SAY = { 0: ['低壓，潮溼多雨', '約略值', '高壓，乾燥少雨', '東風', '低壓', '高壓', '斜溫層', '湧升流'], 1: ['氣壓變高，變乾少雨', '差異縮小', '氣壓變低，變溼多雨', '東風減弱', '低壓東移', '高壓減弱', '斜溫層變平', '湧升流減弱'], '-1': ['氣壓更低，更溼多雨', '差異放大', '氣壓更高，更乾少雨', '東風更強', '低壓更低', '高壓更高', '斜溫層更陡', '湧升流更強'] };
  const put = (k, X, Y, a, ax = .5) => { const e = tag[k].style; e.opacity = a.toFixed(3); e.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) translate(${-ax * 100}%,-50%)` };
  function words(s, o, on) {
    const y = s.v > .5 ? 1 : s.v < -.5 ? -1 : 0, e = Math.max(0, s.v), r = v => Math.round(v * 10) / 10, X = u => G.x0 + u * G.bw, n = year(0);
    if (y !== now) { now = y;[say.w, say.d, say.e, tag.wind, tag.low, tag.high, tag.line, tag.up].forEach((e, i) => e.textContent = SAY[y][i]); btn.forEach(b => +b.dataset.v === y ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); stale = true }
    if (stale) half = tag.high.offsetWidth / 2;
    num.w.textContent = s.west.toFixed(1); num.e.textContent = s.east.toFixed(1); num.d.textContent = (r(s.west) - r(s.east)).toFixed(1); thumb.style.transform = `translateX(${((s.v + 1) * 100).toFixed(2)}%)`;
    tabs.style.opacity = on.tabs.toFixed(3); tabs.style.visibility = on.tabs < .01 ? 'hidden' : 'visible'; read.style.opacity = on.bar.toFixed(3); read.style.setProperty('--enso-n', on.read.toFixed(3)); read.style.setProperty('--enso-m', on.gap.toFixed(3));
    put('wind', (o.cx + o.cw * .36 + o.sx - 14) / 2, at(s, .7, 0, 1)[1] - (G.big ? 20 : 13), on.wind); put('low', o.cx, o.foot + 2, on.low); put('high', Math.min(o.sx, G.W - 9 - half), o.sy + 4, on.high);
    const m = mix(.20, .30, e), l = .34 + .2 * e, h = s.v > 0 ? .095 : .58; put('warm', X(m), sea(s, m) + deep(s, m) * G.m * .42, on.line); put('line', X(mix(.34, .70, e)), sea(s, l) + deep(s, l) * G.m + 14, on.line, e); put('up', X(.70), G.yb + G.Y - (G.big ? 18 : 12), on.up * (G.fh < 98 ? 1 - ramp(Math.abs(s.v), .1, .4) : 1), 1); put('ghost', X(h), sea(n, h) + deep(n, h) * G.m + 14, on.ghost, 0);
  }

  let was, drawn = 0, grown = 0, born = 0, soil = false;
  const cap = Tides.captions(el), me = Tides.scene(el, {
    live: true,
    start() {
      g = Tides.stage(el, FRAG, { alpha: true, pixels: innerWidth > 900 ? 2.2e6 : 1.3e6 }); if (!g) return; g.onload = () => { drawn = 0; me.redraw() }; tone(); light(); fit(); document.fonts.ready.then(() => { G.iw = 0; me.redraw() });
      terrain().then(q => { soil = true; g.texture('land', q); return cloud() }).then(q => { mist = q; tone(); drawn = 0; me.redraw() });
    },
    rest() { if (g) light() },                        /* 一口氣跳過去的時候，燈也要記得開 */
    frame(p, t, dt) {
      if (g) { light(); if (G.iw !== innerWidth || G.ih !== innerHeight) fit() } cap(p); if (!g) return;
      const want = dark ? 1 : 0; lamp = lamp < 0 || still.matches || Math.abs(want - lamp) < .004 ? want : mix(lamp, want, 1 - Math.exp(-dt * 6));
      const v = ramp(p, .41, .52) - 2 * ramp(p, .705, .83) + ramp(p, .90, .97), s = year(v), out = 1 - ramp(p, .895, .93), show = (a, b) => ramp(p, a, b) * out, moved = p !== was || stale, since = b => still.matches ? 1 : ramp(t - b, 0, .9);
      if (soil && !grown) grown = t; if (mist && !born) born = t;
      G.Y = G.drop * (1 - ramp(p, .06, .15)) - G.rise * ramp(p, .89, .94); G.vx = G.x0 + G.bw * (1.36 + .18 * p);
      const on = { cloud: born ? since(born) : 0, tabs: ramp(p, .105, .15), bar: show(.105, .15), wind: show(.11, .16), line: show(.15, .19), loop: show(.27, .31), low: show(.27, .31), high: show(.29, .33), up: show(.30, .34), read: show(.27, .32), gap: ramp(p, .595, .64) * (1 - ramp(p, .69, .72)), ghost: clamp(Math.abs(v) * 3 - .4) * out };
      if (moved || lamp !== want || t - drawn > .03 || still.matches) {                      /* 沒在捲動時水面慢慢動就好，著色器不用每一格都重畫 */
        drawn = t; g.fit(); const y0 = G.y0 + G.Y, yb = G.yb + G.Y, tl = G.tilt * s.wind, L = y0 - tl / 2, E = y0 + tl / 2, corner = (X, Y) => far(X, Y).slice(0, 2);
        g.set({ B: [G.x0, G.x1, y0, yb], S: [s.wind, s.edge, s.west, s.east], Q: [tl, G.m, s.low, G.gap], V: [G.vx, G.vy + G.Y, G.dz], K: box.width / pin.clientWidth, dk: lamp, hm: G.hm * (grown ? since(grown) : 0), O: [G.x0, yb, G.x0, L, ...corner(G.x0, L), ...corner(G.x1, E), ...corner(G.x1, yb), G.x1, yb] }).draw(t, dt);
      }
      const o = scenery(s, t, on); if (moved) { words(s, o, on); stale = false } was = p;
    }
  });
  const retone = () => { if (G) { tone(); drawn = 0; me.redraw() } }; new MutationObserver(retone).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', retone);
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) scrollTo({ top: scrollY + el.getBoundingClientRect().top + (el.offsetHeight - pin.offsetHeight) * +b.dataset.p, behavior: still.matches ? 'auto' : 'smooth' }) });
});
/* 靠近看、比一比：四個地方、三種年份。
   文字和數字只有一份，寫在 55-ensolab.html 的四張表（沒有 JavaScript 時直接看表）；這裡讀表，做成可以切換的畫面。 */
Tides.add(() => {
  const lab = document.querySelector('.ensolab-lab'), cmp = document.querySelector('.ensolab-cmp'); if (!lab || !cmp) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], YEAR = ['正常年', '聖嬰年', '反聖嬰年'];

  /* ---------- 讀表：T.w.rows['氣壓'][1] 是西太平洋聖嬰年的氣壓那一格 ---------- */
  const tables = $$('.ensolab-t', cmp), T = {};
  tables.forEach(t => {
    const rows = {}; $$('tbody tr', t).forEach(r => { rows[$('th', r).textContent] = $$('td', r) });
    T[t.dataset.p] = { name: $('caption b', t).textContent, sub: $('caption span', t).textContent, say: rows['一句話'].map(c => c.textContent), rows }; delete rows['一句話'];
    /* 手機版把表格排成格線，有些瀏覽器會因此不再把它當表格念出來，角色要自己補 */
    [['table', [t]], ['rowgroup', $$('thead,tbody,tfoot', t)], ['row', $$('tr', t)], ['columnheader', $$('thead th', t)], ['rowheader', $$('th[scope=row]', t)], ['cell', $$('td', t)]].forEach(([k, l]) => l.forEach(e => e.setAttribute('role', k)));
  });
  const P = Object.keys(T), at = { p: 'w', y: 0 };
  /* 表頭的縮圖也畫上雲和風，從大地圖複製過來 */
  const over = $$('.ensolab-over', lab); $$('.ensolab-mini', cmp).forEach((m, i) => m.firstChild.append(over[i % 3].cloneNode(true)));

  /* ---------- 小圖示：晴雨、氣壓計、風、溫度計。氣壓計和溫度計多畫一筆「平常在哪裡」 ---------- */
  const num = c => parseFloat($('small', c).textContent.replace(/[^\d.]/g, '')), path = (c, d, o = '') => `<path class="ensolab-${c}" d="${d}" ${o}/>`, use = (n, o = '') => `<use href="#ensolab-${n}" ${o}/>`;
  const RAIN = { w: [3, 1, 4], c: [1, 3, 0], e: [0, 3, 0], t: [2, 4, 2] };
  const sky = k => `<g transform="translate(0 -4)">${k ? (k === 1 ? use('sun', 'x="13" y="-9"') : '') + use('cloud') + path('d', Array.from({ length: k }, (_, i) => `M${29.5 + (i - (k - 1) / 2) * 8} 41l-3 9`).join('')) : use('sun')}</g>`;
  const dial = (v, v0) => { const pt = (v, r) => { const a = (v - 1012) * 14 * Math.PI / 180; return `${(28 + r * Math.sin(a)).toFixed(1)} ${(34 - r * Math.cos(a)).toFixed(1)}` }; return path('g', 'M9 41A20 20 0 1 1 47 41') + (v === v0 ? '' : path('a', `M${pt(v0, 20)}A20 20 0 0 ${+(v > v0)} ${pt(v, 20)}`)) + path('n', `M28 34L${pt(v, 13)}`) + '<circle class="ensolab-hub" cx="28" cy="34" r="3.4"/>' };
  const arrow = (a, b, y, w, dash) => { const k = Math.sign(a - b), h = 4 + 3.4 * w, o = `stroke-width="${1.7 + 1.7 * w}"`; return path('n', `M${a} ${y}H${b + k}`, o + (dash ? ' stroke-dasharray="3.5 5.5"' : '')) + path('n', `M${b + k * h} ${y - h}L${b} ${y}L${b + k * h} ${y + h}`, o) };
  const blow = (p, y) => y === 1 && p === 'w' ? arrow(48, 18, 18, .4) + arrow(8, 44, 38, .7, 1) : y === 1 && p === 'c' ? arrow(54, 34, 28, .8) + arrow(2, 22, 28, .8, 1) : [arrow(50, 6, 28, 1), arrow(46, 14, 28, .4), arrow(52, 4, 28, 2)][y];
  const tube = (f, f0, c) => { const Y = f => (37 - 27 * f).toFixed(1); return `<rect class="ensolab-tube" x="22.5" y="4" width="11" height="44" rx="5.5"/><circle class="ensolab-f ${c}" cx="28" cy="44" r="8.5"/>` + path(`f ${c}`, `M25 44V${Y(f)}a3 3 0 0 1 6 0V44Z`) + (f === f0 ? '' : path('t0', `M38 ${Y(f0)}h8`)) };
  const heat = v => v >= 28 ? 'ensolab-warm' : v <= 24 ? 'ensolab-cold' : '';      /* 和地圖同一套顏色：28°C 以上橘、24°C 以下藍 */
  const ICON = {
    '天氣': (p, y) => sky(RAIN[p][y]), '春雨': (p, y) => sky(RAIN.t[y]), '低空風向': blow, '氣壓': (p, y, c) => dial(num(c[y]), num(c[0])),
    '海溫': (p, y, c) => tube((num(c[y]) - 16) / 15, (num(c[0]) - 16) / 15, heat(num(c[y]))), '冬天氣溫': (p, y) => tube([.5, .78, .26][y], .5, ''),
    '東北季風': (p, y) => `<g transform="rotate(-40 28 28)">${[arrow(50, 6, 28, 1), arrow(46, 14, 28, .4), arrow(52, 4, 28, 2)][y]}</g>`,
    '颱風生成處': (p, y) => use('ty', 'x="9" y="0" width="44" height="44"')
  };

  /* ---------- 十二張讀數，每個地方、每種年份各一張 ---------- */
  const BIG = p => p === 't' ? ['冬天氣溫', '東北季風', '春雨', '颱風生成處'] : ['天氣', '氣壓', '低空風向', '海溫'], read = $('.ensolab-read', lab), panel = {};
  for (const p of P) YEAR.forEach((year, y) => {
    const { name, say, rows } = T[p], big = BIG(p), d = document.createElement('div');
    /* 東風的強弱併進風向那一格：方向沒變、風力變了，是最容易漏看的地方 */
    const east = c => y ? `<em class="${c.className}">東風${$('b', c).textContent}</em>` : `<small>東風${$('b', c).textContent}</small>`;
    const body = k => k === '低空風向' ? rows[k][y].innerHTML.replace('<small>吹東風</small>', '').replace(/(<small>|$)/, east(rows['東風'][y]) + '$1') : rows[k][y].innerHTML;
    const item = k => `<div class="${rows[k][y].className}"><dt>${k}</dt><dd>${body(k)}</dd>${big.includes(k) ? `<svg viewBox="0 0 56 56" aria-hidden="true" class="ensolab-i">${ICON[k](p, y, rows[k])}</svg>` : ''}</div>`;
    d.className = 'ensolab-panel'; d.dataset.y = y; d.innerHTML = `<div class="ensolab-head"><h3><span>${year}</span>的<wbr>${name}</h3><p class="ensolab-say">${say[y]}</p></div><dl class="ensolab-big">${big.map(item).join('')}</dl><dl class="ensolab-small">${Object.keys(rows).filter(k => !big.includes(k) && k !== '東風').map(item).join('')}</dl>`;
    read.append(d); panel[p + y] = d;
  });

  /* ---------- 單選鈕：方向鍵移動並選取，Tab 只停在選到的那一顆 ---------- */
  function radio(box, pick) {
    const b = $$('[role=radio]', box);
    box.addEventListener('click', e => { const i = b.indexOf(e.target.closest('[role=radio]')); if (i >= 0) pick(i) });
    box.addEventListener('keydown', e => { const i = b.indexOf(e.target), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: b.length - 1 }[e.key]; if (i < 0 || to === undefined) return; e.preventDefault(); const k = (to + b.length) % b.length; pick(k); b[k].focus() });
    return i => b.forEach((x, k) => { x.setAttribute('aria-checked', k === i); x.tabIndex = k === i ? 0 : -1 });
  }
  const setYear = radio($('.ensolab-year', lab), y => show({ y }, lab)), setPlace = [lab, cmp].map(r => radio($('.ensolab-place', r), i => show({ p: P[i] }, r)));

  /* 兩段共用同一個地方；只念出使用者正在操作的那一段 */
  function show(o, from) {
    Object.assign(at, o); const { p, y } = at, t = T[p], i = P.indexOf(p), on = (l, f) => l.forEach((e, k) => e.classList.toggle('on', f(e, k)));
    lab.dataset.p = p; lab.dataset.y = y; setYear(y); setPlace.forEach(f => f(i));
    on($$('.ensolab-yr', lab), (e, k) => k === y); on($$('.ensolab-spot', lab), e => e.dataset.p === p); on(Object.values(panel), e => e === panel[p + y]); on(tables, e => e.dataset.p === p);
    if (from) $('[role=status]', from).textContent = from === lab ? `${YEAR[y]}的${t.name}：${BIG(p).map(k => k + $('b', t.rows[k][y]).textContent).join('，')}。` : `換成${t.name}，${t.sub}，三種年份的對照。`;
  }
  show({});

  /* 地圖也可以直接點；畫面外就停下動畫 */
  const map = $('.ensolab-map', lab), box = $$('.ensolab-spot i', lab);
  map.addEventListener('click', e => { const near = box.map(b => { const r = b.getBoundingClientRect(); return Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2) }); show({ p: P[near.indexOf(Math.min(...near))] }, lab) });
  new IntersectionObserver(es => es.forEach(e => { lab.classList.toggle('ensolab-live', e.isIntersecting) })).observe(map);
  const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); [lab, cmp].forEach(e => e.classList.add('ensolab-near')) } }, { rootMargin: '100% 0px' }); near.observe(lab); near.observe(cmp);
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
