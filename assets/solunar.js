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
/* 開場：日全食，再到第三次接觸，太陽從右邊露出來，光漫成下一段的底色。
   面向南方看：上北、左東、右西。月亮往東（左）走，所以太陽的右緣先出來。
   座標以太陽圓心為原點、太陽半徑為 1，y 朝上；亮度是線性的，最後才用 film() 壓進螢幕。 */
Solunar.add(() => {
  const el = document.querySelector('.hero'), { ramp, mix, clamp } = Solunar; if (!el) return;
  const RM = 1.035;      /* 月亮的視半徑，比太陽大一點才會全食 */
  const FRAG = `
#define RM ${RM}
uniform vec3 S,BG,G;uniform vec2 M;uniform vec4 E,V,B[7];uniform vec3 K[9];uniform sampler2D moon;
/* S：太陽圓心與半徑（畫面高度為 1）　M：月亮圓心　E：日冕多亮、光球露出來多少、光點多散、淡到底色多少
   V：（沒用到）、漫開的光多亮、往外衰減的快慢、暗部壓多深　B：露出來的光點（位置、光點的亮度、漫開的光各分多少）　K：星星　G：光暗下來的顏色 */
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
  /* 光暈：每個光點各自散開。暗的地方是金色，亮到底就是白 */
  float b=0.,h=0.;for(int i=0;i<7;i++){vec2 z=q-B[i].xy;float k=dot(z,z)+E.z;b+=B[i].z*pow(k,-.85);h+=B[i].w*exp(-sqrt(k)*V.z);}
  b*=.06;h*=V.y;vec2 a=vec2(b+h*mix(.42,1.,smoothstep(2.,30.,V.y)),b+h);a*=a/(a+V.w);
  near+=a.x*mix(G,vec3(1.),a.x/(a.x+1.2));far+=a.y*mix(G,vec3(1.),a.y/(a.y+1.2));
  vec3 o=mix(film(near,gl_FragCoord.xy),film(far,gl_FragCoord.xy),on);
  o=mix(o,vec3(1.),clamp(.5+min(1.-r,dm)/px,0.,1.)*E.y);                                /* 光球：月亮外面、太陽裡面 */
  gl_FragColor=vec4(mix(o,BG,E.w),1.);}`;

  /* 跟著捲動改變的量：[進度, 值]，中間平滑接起來 */
  const key = (p, k) => { let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++; return mix(k[i][1], k[i + 1][1], ramp(p, k[i][0], k[i + 1][0])) };
  const SEE = [[.11, 2.2], [.2, .8], [.28, .36], [.46, 0]];                            /* 日冕：眼睛適應亮光，就看不見了 */
  const SPOT = [[.15, 0], [.185, .12], [.27, 1.6], [.31, 1.5], [.42, .06], [.5, 0]], PEARL = [[.15, 0], [.19, .11], [.23, .1], [.3, 0]];      /* 鑽石、旁邊的珠子 */
  const LONG = [[.3, .22], [.46, .36], [.76, .7]], flood = p => p < .27 ? 0 : Math.exp(p < .46 ? key(p, [[.27, -4], [.36, 0], [.46, .7]]) : .7 + 11.3 * Math.pow((p - .46) / .32, 1.12));      /* 漫開的光：往外衰減的長度、亮度 */
  /* 月緣的谷地：離接觸點幾度、多深。太陽先從谷地透出來，就是貝利珠；中間那顆最深，後來變成鑽石。露出彎月形以後，光照弧長分配 */
  const RAD = Math.PI / 180, TILT = 20 * RAD, VALE = [[0, .0060], [-7, .0036], [6.5, .0040], [-12.5, .0030], [13.5, .0022], [-19, .0024], [21, .0018]], FAT = [.28, .2, .2, .11, .11, .05, .05], bead = new Array(28).fill(0);
  const STAR = [-1.9, 2.7, .5, 1.7, 2.9, .35, -3.6, .5, .4, 4.3, 1.9, .55, -5, 1.6, .3, 3.1, -1.5, .3, -.9, 3.4, .28, 5.4, .2, .4, -4.4, -1.2, .25];      /* 幾顆淡淡的星：位置、亮度 */

  let g, me, geo = null, night = false, day = null; const cap = Solunar.captions(el), $ = s => el.querySelector(s), copy = $('.copy'), word = $('.hero-word'), sun = $('.hero-sun'), pin = $('.pin');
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
      cap(p); copy.style.opacity = (1 - ramp(p, .27, .37)).toFixed(3); copy.style.visibility = p > .37 ? 'hidden' : 'visible'; word.style.setProperty('--hero-i', (1 - .78 * ramp(p, .13, .27)).toFixed(3)); word.style.setProperty('--hero-k', (ramp(p, .16, .27) - .8 * ramp(p, .28, .37)).toFixed(3));
      const bright = !night && p > .56; if (bright !== day) { day = bright; el.classList.toggle('dark', !bright); Solunar.bar(bright ? 'light' : 'dark') }
      if (!g) return; if (!geo) measure();
      const m = .003 + .19 * p + .55 * Math.max(0, p - .2) ** 2, wide = ramp(p, .27, .42);
      VALE.forEach(([a, deep], i) => {
        const on = clamp((m * Math.cos(a * RAD) - (RM - 1) + deep) / .0035), t = TILT + mix(a, a * 3, wide) * RAD;
        bead[i * 4] = Math.cos(t); bead[i * 4 + 1] = Math.sin(t); bead[i * 4 + 2] = on * mix(key(p, i ? PEARL : SPOT), key(p, SPOT) * FAT[i], wide); bead[i * 4 + 3] = FAT[i];
      });
      g.set({ S: geo, M: [-m * Math.cos(TILT), -m * Math.sin(TILT)], B: bead, G: [1, .64, .25], E: [key(p, SEE), ramp(p, .15, .19), .0006 + .012 * wide, ramp(p, .7, .82)], V: [0, flood(p), 1 / key(p, LONG), mix(.4, .06, wide)] }).draw(t, dt);
    }
  });
});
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
/* 七個重點：左右滑是瀏覽器原生的捲動。這裡只做三件事：圓點、上一張／下一張、看到的卡片動一次 */
Solunar.add(() => {
  const el = document.querySelector('.highlights'), row = el?.querySelector('.hl-row'); if (!row) return;
  const cards = [...row.children], dots = el.querySelector('.hl-dots'), [prev, next] = el.querySelectorAll('.hl-ctl button'), full = cards.map(() => false); let a = 0, b = 0;
  const paint = () => { dots.style.setProperty('--hl-a', a); dots.style.setProperty('--hl-n', b - a + 1); prev.setAttribute('aria-disabled', a === 0); next.setAttribute('aria-disabled', b === cards.length - 1) };
  /* 整張都看得到的卡片算「現在這一張」。寬螢幕一次看得到好幾張，深色的膠囊就蓋住好幾個圓點 */
  const io = new IntersectionObserver(es => { es.forEach(e => full[cards.indexOf(e.target)] = e.intersectionRatio > .95); const i = full.indexOf(true); if (i < 0) return; a = i; b = full.lastIndexOf(true); paint() }, { root: row, threshold: [.94, .97, 1] });
  /* 卡片在畫面上露出一半，圖才動，而且只動一次 */
  const once = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('hl-on'); once.unobserve(e.target) } }), { threshold: .5 });
  cards.forEach(c => { io.observe(c); once.observe(c) });
  const go = i => { const c = cards[Solunar.clamp(i, 0, cards.length - 1)]; row.scrollTo({ left: c.offsetLeft - cards[0].offsetLeft, behavior: Solunar.still.matches ? 'auto' : 'smooth' }) };
  prev.addEventListener('click', () => { if (a > 0) go(a - 1) }); next.addEventListener('click', () => { if (b < cards.length - 1) go(a + 1) }); paint();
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
  /* 四季的代表星座，20 日晚上 9 點在正南方附近。n 是 Solunar.lines() 裡的編號，at 是那一刻的恆星時 */
  const FIG = [[1, [97, 98, 99, 100]], [4, [76, 77]], [7, [122, 123]], [10, [102, 103]]].map(([m, n]) => ({ run: n.map(i => Solunar.lines()[i]), at: mod(lst((Date.UTC(2026, m - 1, 20, 13) - Date.UTC(2000, 0, 1, 12)) / 864e5), 360) }));

  /* 單調三次內插：平滑，又不會衝過頭 */
  const curve = (...k) => {
    const X = k.map(v => v[0]), Y = k.map(v => v[1]), h = X.slice(1).map((v, i) => v - X[i]), d = h.map((w, i) => (Y[i + 1] - Y[i]) / w), m = [0, ...d.slice(1).map((b, i) => d[i] * b <= 0 ? 0 : 2 * d[i] * b / (d[i] + b)), 0];
    return x => { x = clamp(x, X[0], X[X.length - 1]); let i = 0; while (i < h.length - 1 && x > X[i + 1]) i++; const t = (x - X[i]) / h[i]; return Y[i] * (1 + 2 * t) * (1 - t) ** 2 + Y[i + 1] * t * t * (3 - 2 * t) + h[i] * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)) };
  };
  /* 開場固定用恆星時 19 時：北斗七星在左邊，仙后座和銀河在右邊升起。曝光 3 小時轉 45°，換緯度、轉身的時候再一路轉到今晚的星空 */
  const DAWN = 285, REST = (d => d < 60 ? d + 360 : d)(mod(NIGHT - DAWN - 45, 360)), START = NIGHT - 45 - REST;
  const hours = curve([.115, 0], [.255, 45], [.285, 45 + REST * .04], [.52, 45 + REST * .5], [.68, 45 + REST]), wander = curve([.29, LAT], [.375, 90], [.405, 90], [.462, 0], [.485, 0], [.53, LAT]);
  /* 之後的一年剛好轉一圈，回到今晚的星空。經過四個代表星座時放慢：先算每一度要花多少時間，再反過來查表 */
  const YEAR = (() => { let s = 0; const t = [0]; for (let i = 0; i < 360; i++) t.push(s += FIG.reduce((w, f) => w + 4 * Math.exp(-((gap(NIGHT + i, f.at) / 10) ** 2)), 1)); return t.map(v => v / s) })();
  const year = u => { let a = 0, b = 360; while (b - a > 1) { const c = (a + b) >> 1; YEAR[c] <= u ? a = c : b = c } return a + (u - YEAR[a]) / (YEAR[b] - YEAR[a] || 1) };

  /* 今晚 8 點的日月。月亮在天上又很亮的時候，銀河會被月光蓋過去 */
  const tonight = skyAt(TODAY), GLARE = tonight.moon.alt > 0 ? .8 * (1 - cos(tonight.e * rad)) / 2 : 0;

  /* ---------- 進度 p 時的一切 ---------- */
  function state(p) {
    const h = hours(p), u = clamp((p - .69) / .2), turned = min(45, h), s = { p, u, turned, th: START + h + year(u), len: turned * (1 - ramp(p, .665, .70)), lat: wander(p), az: 180 * ramp(p, .535, .635), k: G.k(p), hy: G.y(p) };
    s.k *= 1 + G.zoom * Math.exp(-((gap(s.th, FIG[2].at) / 30) ** 2)) * ramp(p, .69, .71) * (1 - ramp(p, .88, .90));      /* 天蠍座很低，不必看到頭頂，鏡頭可以推近 */
    s.lit = FIG.map(f => u > 0 && u < 1 ? (1 - ramp(abs(gap(s.th, f.at)), 10, 22)) * ramp(p, .69, .71) * (1 - ramp(p, .88, .90)) : 0);
    s.read = max(fade(p, .275, .30, .515, .54), fade(p, .685, .705, .885, .905)); s.milk = (1 - .8 * ramp(s.len, 2, 30)) * (1 - GLARE * ramp(p, .89, .94)); return s;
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
      const a = s.az * rad, b = s.lat * rad, r = G.read, v = { R: [W, H], C: [G.cx * d, H - s.hy * d], A: [cos(a), sin(a)], P: [cos(b), sin(b)], K: s.k * d, D: d * G.big, th: s.th % 360 * rad, len: s.len * rad, F: s.lit, M: [r[0] * d, H - r[3] * d, r[2] * d, H - r[1] * d], m: s.read, Q: galaxy(s), milk: s.milk };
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
  const pin = $('.pin'), safe = $('.safe'), land = $('.sky-land'), flat = $('.sky-still'), beats = $$('.beat'), cap = Solunar.captions(el), read = $('.sky-read'), T = {}, L = {}; $$('[data-t]').forEach(e => T[e.dataset.t] = e); $$('[data-l]').forEach(e => L[e.dataset.l] = e);
  let G, gl, W, H;
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; const bar = document.querySelector('.bar')?.offsetHeight || 48, wide = W >= 700, flatly = H < 480, tops = beats.map(b => b.offsetTop), end = tops.pop(), room = flatly ? 42 : wide ? 76 : 60, hy = Math.round(min(tops[0] - room * .55, ...tops.slice(1).map(y => y - room))), low = min(hy, Math.round(end - room)), sky = hy - bar;
    /* 一個單位多大：前兩幕天北極放在中間偏下；換緯度時，天頂要留在畫面裡；看四季時，頭頂的獅子座和飛馬座也要看得到 */
    const near = min(sky * .95, max(sky * .62, W * .95)), dome = f => (hy - bar - sky * f) / 2, a = dome(.15), b = dome(.20), c = min(b, (low - bar) * .42);
    G = { cx: W / 2, hy, bar, wide, zoom: .8, big: W >= 960 ? 1.25 : 1, foot: flatly ? 21 : wide ? 36 : 26, y: curve([.895, hy], [.935, low]), k: curve([0, dome(.06)], [.06, dome(.04)], [.24, near], [.28, near], [.36, a], [.49, a], [.55, b], [.89, b], [.95, c], [1, c]), read: [read.offsetLeft, read.offsetTop + 10, read.offsetLeft + read.offsetWidth, read.offsetTop + read.offsetHeight - 10] };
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
    put(T.pole, P[0] + 11, P[1] + mix(3, -9, ramp(p, .26, .29)), fade(p, .10, .135, .515, .535));
    /* 轉了幾度：以天北極為圓心，從東邊往上、逆時針畫 */
    const turn = fade(p, .125, .15, .27, .29);
    if (show(L.arc, turn)) {
      const r = 17, H0 = -78, H1 = H0 + s.turned, c = v.pole(0, 0), arc = Array.from({ length: 25 }, (_, i) => v.pole(mix(H0, H1, i / 24), r)), e = arc[24], d = arc[23], a = atan2(e[1] - d[1], e[0] - d[0]), [edge, bow, tip] = L.arc.children;
      edge.setAttribute('d', line([arc[0], c, e])); bow.setAttribute('d', line(arc)); tip.setAttribute('d', s.turned > 3 ? line([[e[0] - 8 * cos(a - .5), e[1] - 8 * sin(a - .5)], e, [e[0] - 8 * cos(a + .5), e[1] - 8 * sin(a + .5)]]) : '');
      say(T.turn.firstElementChild, (s.turned / 15).toFixed(1).replace('.0', '') + '\u00a0小時'); say(T.turn.lastElementChild, Math.round(s.turned) + '°');
    }
    const m = v.pole(-48, 22); put(T.turn, m[0], m[1] - 20, turn);
    /* 仰角：從正北方的地平線往上量到北極星，每 10° 一格 */
    const up = fade(p, .275, .30, .515, .535);
    if (show(L.alt, up)) {
      let d = `M${n1(G.cx)} ${s.hy}V${n1(P[1] + 8)}`; for (let i = 10; i < s.lat - 1; i += 10) d += `M${n1(G.cx)} ${n1(v.on([0, cos(i * rad), sin(i * rad)])[1])}h${i % 30 ? 5 : 10}`;
      L.alt.firstElementChild.setAttribute('d', d);
    }
    put(T.alt, G.cx - 13, (P[1] + s.hy) / 2 - 12, up * clamp((s.hy - P[1] - 80) / 30)); if (up) say(T.alt, '仰角 ' + Math.round(s.lat) + '°');
    /* 大數字：緯度，後來是月份 */
    put(read, 0, 0, s.read);
    if (s.read) { const [b, i] = read.children, [x, y] = i.children; if (p < .6) { say(b, Math.round(s.lat) + '°'); say(x, '緯度'); say(y, s.lat > 80 ? '北極' : s.lat < 8 ? '赤道' : abs(s.lat - LAT) < 4 ? '臺北' : '\u00a0') } else { say(b, month(s.th) + '\u00a0月'); say(x, '每晚 9 點'); say(y, '面向南方') } }
    /* 方位：站在地平線上，離開畫面的就停在邊上 */
    const way = ramp(p, .125, .155), edge = G.wide ? 40 : 26; [0, 90, 180, 270].forEach((a, i) => { const d = gap(a, s.az), x = G.cx + 2 * s.k * tan(clamp(d, -170, 170) * rad / 2); put(T['nesw'[i]], clamp(x, edge, W - edge), s.hy + G.foot, way * (1 - ramp(abs(d), 110, 150))) });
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
      addEventListener('resize', measure); document.fonts?.ready.then(() => { measure(); me.redraw() }) },
    frame(p, t, dt) {
      cap(p); const s = state(p), move = s.hy === G.hy ? '' : `translate3d(0,${n1(s.hy - G.hy)}px,0)`; land.style.transform = move;      /* 最後一段字比較多，鏡頭往下低一點，地平線往上讓 */
      if (!gl) { flat.style.transform = move; return }
      /* 一年轉得快，星星拖出一點尾巴；手指一停就收回成點 */
      const d = s.u > 0 && s.u < 1 && !Solunar.still.matches && was !== undefined ? min(12, max(0, abs(s.th - was) * 2.5 - .6)) : 0; was = s.th; if (d) { s.len = max(s.len, d); me.redraw() }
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
  bool down=d.z<-1e-4;t0=down?-C.z/d.z:1e4;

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
  function sky(p, run) {
    const f = key(p, [.682, 25], [.72, 23.5], [.838, 23.5], [.895, 75]), slow = v => sign(v) * pow(max(0, (abs(v) - .1) / .9), 1.5);        /* slow：正午停一下，看得清楚角度 */
    let d = 0, H = -120, n = -1, tau = 1e3; const gold = [0, 0, 0];
    DAYS.forEach(([a, b, dec], i) => { if (p >= a && p < b) { n = i; d = dec; H = half(f, dec) * slow(((p - a) / (b - a) * 2 - 1) * 1.07) } gold[i] = ramp(p, a, a + .008) * (1 - ramp(p, b, b + .025)) });
    if (p >= DAYS[2][1]) { d = EPS; n = 3; const x = clamp((p - POLAR) / (1 - POLAR)); H = p < NOON ? half(f, d) * slow(clamp((p - DAWN) / (NOON - DAWN)) * 1.07 - 1.07) : 330 * (1 - cos(x * PI / 2)) + run; gold[1] = ramp(p, DAWN, DAWN + .008); tau = key(p, [.85, 60], [.92, 2.4]) }
    return { p, f, d, H, n, gold, tau, pale: DAYS.map(x => ramp(p, x[1] - .008, x[1] + .02)), len: [0, 1, 2].map(i => n === i || (n === 3 && i === 1) ? (f > 66.5 ? 360 : H + half(f, d) + 1) : 360), S: dir(f, d, H),
      mark: DAYS.map(([a, b]) => ramp(p, (a + b) / 2 - .008, (a + b) / 2 + .012) * (1 - ramp(p, .682, .71))),
      az: key(p, [0, 38], [.08, 46], [.155, 68], [.218, 70], [.606, 72], [.76, 70], [.90, 66], [1, 74]), e: key(p, [0, 15], [.12, 23], [.218, 26], [.66, 26], [.755, 62], [.838, 62], [.90, 27], [1, 24]) };
  }

  const pin = el.querySelector('.pin'), hud = el.querySelector('.sun-hud'), beats = [...el.querySelectorAll('.beat')], cap = Solunar.captions(el), read = el.querySelector('.sun-high'), where = el.querySelector('.sun-where'), height = [...read.children], place = [...where.children];
  const part = k => hud.querySelector(`[data-g=${k}]`), ang = part('angle'), names = [...part('names').children], terms = [...part('terms').children];
  let W = 0, H = 0, BAR = 48, wide = false, big = 1, top = 0, right = 0, g, B = [1, 1, 1], night = 0;
  function measure() { W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; big = W >= 960 ? 1.4 : 1; top = min(...beats.map(b => b.offsetTop)); right = max(...beats.map(b => b.offsetLeft + b.offsetWidth)) }
  function colors() { const m = Solunar.css('--bg').match(/^#(\w\w?)(\w\w?)(\w\w?)$/); B = m ? m.slice(1).map(x => parseInt(x.length < 2 ? x + x : x, 16) / 255) : [1, 1, 1]; night = B[0] < .5 ? 1 : 0 }

  /* 取景：圓盤、玻璃罩和四周的字剛好放進字幕讓出來的地方 */
  function view(s) {
    const a = s.az * rad, e = s.e * rad, X = [-cos(a), sin(a), 0], Y = [-sin(e) * sin(a), -sin(e) * cos(a), cos(e)], Z = [-cos(e) * sin(a), -cos(e) * cos(a), -sin(e)], C = Z.map(v => -v * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const at1 = P => { const q = P.map((v, i) => v - C[i]), z = dot(q, Z); return [D * dot(q, X) / z, D * dot(q, Y) / z] };
    const rho = D / sqrt(D * D - 1); let x1 = 0, y0 = 0, y1 = rho; for (let i = 0; i < 24; i++) { const t = i * PI / 12, P = [RP * cos(t), RP * sin(t)], u = at1([...P, 0]), l = at1([...P, -TH]); x1 = max(x1, abs(u[0]), abs(l[0])); y0 = min(y0, l[1]); y1 = max(y1, u[1]) }
    const x = wide ? [right - 60, W - 30] : [0, W], y = wide ? [BAR + 10, H - 20] : [BAR + 96, top - 6], m = 27 * big, mt = 52 * big, mb = 30 * big;
    const uw = (x[1] - x[0] - 2 * m) / 2 / x1, uh = (y[1] - y[0] - mt - mb) / (y1 - y0), u = pow(pow(uw, -14) + pow(uh, -14), -1 / 14);
    const ox = (x[0] + x[1]) / 2, oy = (y[0] + mt + y[1] - mb) / 2 + u * (y1 + y0) / 2;
    return { u, ox, oy, C, X, Y, Z, rho: rho * u, at: P => { const [a, b] = at1(P); return [ox + a * u, oy - b * u] } };
  }

  const say = (e, t) => { if (e.textContent !== t) e.textContent = t }, set = (e, o) => { for (const k in o) e.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]) }, show = (e, v) => { v = v.toFixed(3); if (e.style.opacity !== v) e.style.opacity = v }, path = (a, z = '') => 'M' + a.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + z;
  function paint(s, v) {
    /* 方位：沿著圓盤邊緣的法線往外退，字不會壓到圓盤 */
    show(part('names'), 1); [90, 180, 270, 0].forEach((t, i) => {
      const P = t => { const z = v.at([RP * sin(t * rad), RP * cos(t * rad), 0]); return z }, q = P(t), a = P(t - 2), b = P(t + 2); let nx = b[1] - a[1], ny = a[0] - b[0]; const l = hypot(nx, ny), out = (q[0] - v.ox) * nx + (q[1] - v.oy) * ny < 0 ? -1 : 1; nx *= out / l; ny *= out / l;
      const low = ny > 0 ? v.at([RP * sin(t * rad), RP * cos(t * rad), -TH])[1] - q[1] : 0, r = 7 * big + 8.5 * big * (abs(nx) + abs(ny)); set(names[i], { x: q[0] + nx * r, y: q[1] + ny * r + low * ny });
    });
    /* 正午的仰角：從盤面往上量到太陽 */
    const n = s.n < 0 || s.p > .85 ? -1 : s.n, noon = n < 0 ? 0 : (1 - ramp(abs(s.H), 7, 20)) * (1 - ramp(s.p, .83, .845)); show(ang, noon);
    if (noon) {
      const alt = 90 - abs(s.f - s.d), P = (r, a) => v.at([0, -r * cos(a * rad), r * sin(a * rad)]), arc = Array.from({ length: 25 }, (_, i) => P(.36, alt * i / 24)), o = v.at([0, 0, 0]), [fill, line, bow] = ang.children;
      set(fill, { d: path([o, ...arc], 'Z') }); set(line, { d: path([P(.97, 0), o]) + path([P(alt > 80 ? HP + .03 : 0, alt), P(RS - SR * 1.7, alt)]) }); set(bow, { d: path(arc) });
    }
    /* 節氣名與正午仰角：排在玻璃罩外面，對著那條路的最高點。正午那一刻數字放大 */
    show(part('terms'), 1); DAYS.forEach(([a, b, d], i) => {
      const q = v.at(dir(s.f, d, 0).map(x => x * RS)), t = atan2(v.oy - q[1], q[0] - v.ox), r = v.rho + 9 * big, side = clamp((-cos(t) - .06) / .25), [u, w] = terms[i].children;
      show(terms[i], ramp(s.p, a + .012, a + .04) * (1 - ramp(s.p, .69, .715)));
      const x = v.ox + r * cos(t), y = v.oy - r * sin(t); u.style.textAnchor = w.style.textAnchor = side > .5 ? 'end' : 'middle'; set(w, { x, y: y - 8 * big }); set(u, { x, y: y - 27 * big }); w.style.opacity = s.mark[i] > 0 || s.p > b ? 1 : 0;
    });
    /* 兩個讀數：太陽現在多高，和人在哪裡 */
    const alt = Math.asin(clamp(s.S[2], -1, 1)) / rad, still = abs(s.H % 360) < .01; say(height[0], still ? '正午仰角' : '太陽仰角'); say(height[1], (still ? Math.round(alt * 2) / 2 : Math.round(alt)) + '°'); show(read, ramp(alt, -.5, 2.5));
    say(place[0], s.p < .69 ? '臺北' : s.p < .845 ? '嘉義' : s.f < 66.5 ? '往北走' : '北極圈內'); say(place[1], `北緯 ${s.p < .69 ? 25 : s.p < .845 ? 23.5 : Math.round(s.f)}°`); show(where, ramp(s.p, .10, .13));
  }

  let run = 0; const me = Solunar.scene(el, {
    start() { colors(); document.fonts.ready.then(() => { W = 0; me.redraw() }); g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (g) g.onload = () => me.redraw() },
    frame(p, t, dt) {
      cap(p); if (pin.clientWidth !== W || pin.clientHeight !== H) measure();
      const s = sky(p, run), v = view(s); paint(s, v); if (!g) return;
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
uniform vec4 V,M,O,P,E,D,Z,G,X;uniform vec3 C,B[3],F,Q,PL,U;uniform vec4 K[7],J[7];uniform sampler2D moon,rough,earth,dust;
/* V：目標在畫面上的位置、焦距、曝光　　C、B：鏡頭的位置與右、上、前　　M：月球中心與半徑　　F：月球正面朝哪裡
   O：軌道半徑、底色、尾巴亮度、尾巴長度　U：軌道的圓心　Q：軌道面的法線　P、PL：從臺灣看的月亮（位置、半徑、濃淡）與照在上面的陽光
   E：地球自轉、亮度、星星亮度、右邊的日光　D：黃昏的濃度、地球在畫面上的半徑、空氣厚度、西方在哪裡　Z：光霧濃度、月影的張角、地影的張角、地影裡紅光的亮度
   G：月面細節、月食　X：字幕的右緣與上緣、日光的高度　K、J：黃昏的月亮（位置、半徑、濃淡；陽光、傾斜） */
const float TAU=6.28318531;const vec3 L=vec3(1.,0.,0.);
vec3 stars(vec3 d,float s){
  vec3 a=abs(d);vec2 u;float f;if(a.z>a.x&&a.z>a.y){u=d.xy/a.z;f=sign(d.z);}else if(a.x>a.y){u=d.yz/a.x;f=3.+sign(d.x)*.5;}else{u=d.xz/a.y;f=5.+sign(d.y)*.5;}
  u=u*34.+f*41.;vec2 i=floor(u);float k=hash(i);if(k<.84)return vec3(0.);
  vec2 o=vec2(hash(i+3.1),hash(i+7.7))*.8+.1;float z=length(u-i-o)/(34.*s);
  return mix(vec3(.72,.84,1.),vec3(1.,.95,.88),hash(i+1.7))*exp(-z*z*1.3)*pow((k-.84)/.16,4.)*1.3;}
/* 小坑的圖上下接不起來（貼圖只能左右重複），所以一塊正、一塊倒著鋪，倒的那塊上下的傾斜也反過來。xy：往哪邊斜，z：坑有多深 */
vec3 pits(vec2 u){float v=mod(u.y,2.),s=v<1.?1.:-1.;return (texture2D(rough,vec2(u.x,v<1.?v:2.-v)).xyz-vec3(.502,.502,0.))*vec3(1.,s,1.);}
float lum(vec2 u){return dot(texture2D(moon,u).rgb,vec3(.3333));}
/* 月面。n：月面座標的法線（x 往右、y 往北、z 朝地球），l：陽光，v：鏡頭 */
vec3 regolith(vec3 n,vec3 l,vec3 v,float fine){
  vec2 u=n.xy*.4965+.5;vec3 a=pow(texture2D(moon,u,-.6).rgb,vec3(2.2));float back=smoothstep(.05,-.3,n.z),s=dot(n,l),sun=1.;
  a=mix(a,vec3(.40,.39,.375),back*.75);
  if(fine>0.&&s>-.2){
    vec2 q=n.xy*sqrt(2./(1.+max(n.z,0.)));float rock=mix(.22,1.,smoothstep(.08,.36,pow(texture2D(moon,u,4.).g,2.2)));
    vec3 a1=pits(q*1.13),a2=pits(mat2(2.2,1.9,-1.9,2.2)*q+.37);vec2 k=(a1.xy+a2.xy*.62)*rock*.95;
    k+=vec2(lum(u+vec2(.0014,0.))-lum(u-vec2(.0014,0.)),lum(u+vec2(0.,.0014))-lum(u-vec2(0.,.0014)))*.85;      /* 照片裡亮的地方多半比較高：高地、坑的邊緣 */
    vec3 x=normalize(vec3(n.z+.001,0.,-n.x)),y=cross(n,x);n=normalize(n-(x*k.x+y*k.y)*fine);
    sun=mix(1.,smoothstep(-.05,.07,s-max(a1.z,a2.z*.7)*rock*.55)*smoothstep(-.09,.03,s),fine);                     /* 太陽很低的時候，坑底照不到光 */
  }
  float i=max(0.,dot(n,l))*sun,e=max(.04,dot(n,v));
  return a*vec3(1.02,1.,.965)*(1.75*(2.*i/(i+e)*.62+i*.38))+a*vec3(.0042,.0060,.0086);}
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
/* 視線穿過影錐走了多長。影錐從 o 往 −x 延伸，起頭半徑 r，本影每走 1 收窄 s、半影放寬 s */
vec2 cone(vec3 d,vec3 o,float r,float s){
  vec3 w=C-o;float b=-d.x,q=max(1e-3,1.-b*b),k=dot(d,w),a=(-w.x-b*k)/q,t=(-b*w.x-k)/q,h=length(w+d*t+vec3(a,0.,0.));
  float on=smoothstep(-.02,.05,a),u=r-a*s,p=r+a*s;return on*vec2(sqrt(max(0.,u*abs(u)-h*h)),sqrt(max(0.,p*p-h*h)))/sqrt(q);}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;float px=1./(V.z*R.y),A=R.x/R.y,quiet=mix(.10,1.,max(smoothstep(X.x,X.x+.09,q.x),smoothstep(X.y,X.y+.05,q.y)));      /* 字幕後面的星星調暗，字才乾淨 */
  vec3 e=B[2]+p.x*B[0]+p.y*B[1],d=normalize(e),c=stars(d,px)*E.z*quiet;
  /* 右邊看不到的太陽，只透進來一點光 */
  if(E.w>0.){vec2 o=q-vec2(A+.10,X.z);float r=dot(o,o);c+=E.w*(vec3(1.,.72,.38)*.10*exp(-r*22.)+vec3(1.,.80,.55)*.020*exp(-r*5.));}
  /* 光霧：陽光經過的地方有一層薄光，影子才看得見 */
  if(Z.x>0.){
    vec2 a=cone(d,M.xyz,M.w,Z.y),b=cone(d,vec3(0.),1.,Z.z);float s=dot(C.yz,d.yz)/max(1e-4,dot(d.yz,d.yz)),r=length(C.yz-d.yz*s),x=C.x-d.x*s;
    c+=vec3(1.,.91,.78)*Z.x*(.034*exp(-r*r*1.15)+.010*exp(-r*r*.30))*smoothstep(-7.,4.,x)*exp(-a.x*11.-a.y*1.1)*exp(-b.x*7.-b.y*.6);
  }
  /* 軌道：亮的一段拖在月球後面，看得出往哪個方向走 */
  float tr=1e9;vec3 ring=vec3(0.);float en=dot(e,Q);
  if(O.y+O.z>0.&&abs(en)>1e-4){vec3 w=C-U;float t=-dot(w,Q)/en;vec3 S=w+e*t;float r=length(S);if(t>0.&&r<O.x*1.5){vec3 m=S/r,gx=(B[0]-e*dot(B[0],Q)/en)*t,gy=(B[1]-e*dot(B[1],Q)/en)*t;
    float g=abs(r-O.x)/(length(vec2(dot(m,gx),dot(m,gy)))*px);if(g<2.){vec3 u=normalize(M.xyz-U),v=cross(Q,u);float a=mod(-atan(dot(m,v),dot(m,u)),TAU);
      ring=vec3(.82,.89,1.)*(1.-smoothstep(.4,1.4,g))*(O.y+O.z*max(0.,exp(-a/O.w)-.03));tr=t*length(e);}}}
  /* 地球 */
  float b=dot(C,d),h=length(cross(C,d)),te=1e9,ce=0.;vec3 land=vec3(0.),halo=vec3(0.);
  if(E.y>0.&&b<0.){
    float aa=-1.2*b*px,x=max(0.,h-1.);vec3 k=normalize(C-d*b);float day=smoothstep(-.30,.75,dot(k,L));
    halo=(vec3(.20,.46,1.)*.42*exp(-x*62.)+vec3(.12,.32,.85)*.030*exp(-x*12.))*(.012+day)*E.y;
    ce=smoothstep(aa,-aa,h-1.);
    if(ce>0.){te=-b-sqrt(max(0.,1.-h*h));vec3 n=normalize(C+d*te);vec4 g=ground(n);float i=dot(n,L),v=max(0.,-dot(n,d)),lit=smoothstep(-.05,1.05,i),cl=cloud(n),sh=1.;
      vec3 w=n-M.xyz;if(Z.x>0.&&w.x<0.){float s=-w.x,u=max(.004,M.w-s*Z.y),o=M.w+s*Z.y,k=clamp((length(w.yz)-u)/(o-u),0.,1.);sh=1.-pow(1.-k,1.7);}      /* 月影落在地面：中間全黑的一點，外圍漸漸變亮 */
      land=mix(g.rgb*1.9,vec3(.78,.80,.83),cl*.92)*lit;
      float sp=max(0.,dot(n,normalize(L-d)));land+=vec3(1.,.93,.82)*g.a*(1.-cl)*(.30*pow(sp,90.)+.035*pow(sp,14.))*lit;
      float f=pow(1.-v,3.4);land=mix(land,vec3(.24,.48,.95)*.70*smoothstep(-.16,.55,i),.05+.72*f);
      land+=vec3(.95,.36,.13)*.010*exp(-pow((i-.03)*12.,2.));land*=mix(.02,1.,sh)*E.y;}
  }
  /* 月球 */
  vec3 m=M.xyz-C;float tm=dot(m,d),hm=length(m-d*tm),am=tm*px,cm=0.;vec3 lunar=vec3(0.);
  if(tm>0.&&hm<M.w+am){
    cm=smoothstep(am,-am,hm-M.w);vec3 n=(d*(tm-sqrt(max(0.,M.w*M.w-hm*hm)))-m)/M.w,x=vec3(-F.y,F.x,0.),S=M.xyz+n*M.w;
    lunar=regolith(vec3(dot(n,x),n.z,dot(n,F)),vec3(x.x,0.,F.x),vec3(dot(-d,x),-d.z,dot(-d,F)),G.x);
    /* 地影：本影裡沒有直射的陽光，只有穿過地球大氣、折進來的紅光，越靠近邊緣越亮，最外圈帶一點藍白 */
    if(G.y>0.&&S.x<0.){float u=1.+S.x*Z.z,o=1.-S.x*Z.z,r=length(S.yz),k=seen((r-u)/(o-u)),z=r/u;
      vec3 red=mix(vec3(.13,.014,.0035),vec3(.62,.115,.028),smoothstep(.05,.80,z));red=mix(red,vec3(1.05,.42,.17),smoothstep(.62,.97,z));red=mix(red,vec3(.95,.90,1.02),smoothstep(.90,1.04,z)*.85);
      lunar=mix(lunar,lunar*(k+red*Z.w*(1.-k)),G.y);}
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
  vec3 n=vec3(0.),l=vec3(0.);float al=0.,rim=0.;
  {vec2 o=(q-P.xy)/P.z;float r=length(o),w=1.5/(P.z*R.y);if(P.w>0.&&r<1.+w){al=P.w*smoothstep(w*.5,-w*.5,r-1.);n=vec3(o,sqrt(max(0.,1.-r*r)));l=PL;rim=P.w*.050*(1.-smoothstep(0.,w*1.1,abs(r-1.+w*.6)));}}
  for(int i=0;i<7;i++){vec4 k=K[i];vec2 o=(q-k.xy)/max(k.z,1e-4);float r=length(o),w=1.5/(k.z*R.y);if(k.w>0.&&r<1.+w){vec4 j=J[i];o=vec2(o.x*j.z+o.y*j.w,o.y*j.z-o.x*j.w);al=k.w*smoothstep(w*.5,-w*.5,r-1.)*(i==6?1.-ce:1.);n=vec3(o,sqrt(max(0.,1.-r*r)));l=vec3(j.x,0.,j.y);}}
  if(al>0.){vec3 a=regolith(n,l,vec3(0.,0.,1.),0.);c=mix(c,a+c*D.x,al);}c+=rim*vec3(.8,.88,1.);
  gl_FragColor=vec4(film(c*V.w,gl_FragCoord.xy),1.);}`;

  /* 月面的細節：照片放到整個螢幕會糊，所以補上許多小坑，存成一張「往哪邊傾斜」的圖。大坑先、小坑後，小坑蓋在大坑上，數量隨大小遞減，和真的月面一樣 */
  const canvas = (n, f) => { const c = document.createElement('canvas'), x = c.getContext('2d'), img = x.createImageData(n, n); c.width = c.height = n; f(img.data); x.putImageData(img, 0, 0); return c };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const craters = n => canvas(n, px => {
    const h = new Float32Array(n * n), deep = new Float32Array(n * n), _ = n - 1;
    for (let r = 15; r > 1.1; r *= .93) for (let k = Math.ceil(n * n * .0085 / (r * r)); k--;) {
      const cx = rnd() * n, cy = rnd() * n, z = r * (.85 + rnd() * .3), w = Math.ceil(z * 1.7), dep = .14 + .32 * rnd() * rnd(), X = floor(cx), Y = floor(cy);
      for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) {
        const d = hypot(X + i - cx, Y + j - cy) / z; if (d > 1.7) continue; const at = ((Y + j) & _) * n + ((X + i) & _);
        if (d < 1) { h[at] = h[at] * (.45 + .55 * d * d) - dep * z * (1 - d * d * (1.6 - .6 * d * d)) + dep * z * .32 * d ** 4; deep[at] = max(deep[at], dep * (1 - d * d)) } else h[at] += dep * z * .32 * exp((1 - d) * 4.5) * (1.7 - d) / .7;
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const at = j * n + i, gx = h[j * n + (i + 1 & _)] - h[j * n + (i - 1 & _)], gy = h[(j - 1 & _) * n + i] - h[(j + 1 & _) * n + i];
      px[at * 4] = clamp(128 + gx * 110, 0, 255); px[at * 4 + 1] = clamp(128 + gy * 110, 0, 255); px[at * 4 + 2] = deep[at] * 255; px[at * 4 + 3] = 255;
    }
  });
  /* 立體雜訊用的亂數表：綠色頻道是紅色頻道平移 (37, 17)，一次取樣就拿到上下兩層。貼圖上下不能重複，所以最後一列和第一列相同 */
  const dust = () => canvas(256, px => { const v = Array.from({ length: 255 }, () => Array.from({ length: 256 }, () => rnd() * 255)); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const at = ((255 - j) * 256 + i) * 4; px[at] = v[j % 255][i]; px[at + 1] = v[(j + 17) % 255][i + 37 & 255]; px[at + 3] = 255 } });

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; return n ? mix(v, n[1], ramp(p, a, n[0])) : v };
  const geo = (a, b, t) => exp(mix(log(a), log(b), t));       /* 放大縮小要用比例來平分，快慢才均勻 */
  const disc = o => o.f / sqrt((o.f / o.u) ** 2 - 1);         /* 地球在畫面上的半徑。鏡頭有透視，看到的輪廓比 u 大一點點 */

  const pin = el.querySelector('.pin'), beats = [...el.querySelectorAll('.beat')], at = beats.map(b => b.dataset.at.split(' ').map(Number)), cap = Solunar.captions(el);
  let W = 0, H = 0, BAR = 48, wide = false, tops = [], left = 0, right = 0, S;

  /* 每一幕鏡頭擺在哪裡。t：看著地球（0）還是月球（1），e：俯角，a：往太陽那一側轉幾度，f：焦距，u：一個地球半徑有幾像素，x、y：目標在畫面上的位置 */
  function measure() {
    W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; tops = beats.map(b => b.offsetTop); left = beats[0].offsetLeft; right = max(...beats.map(b => b.offsetLeft + b.offsetWidth));
    const y0 = BAR + 10, low = i => tops[i] - 16, near = (r, f, x, y) => ({ t: 1, e: 0, a: 0, f, u: f / (.27 * sqrt(1 + (f / r) ** 2)), x, y });
    if (wide) {
      const x0 = right + 24, x1 = W - 28, cy = (BAR + H) / 2, u = min(x1 - x0, H - BAR - 40) / 2 / 3.98, ra = H * .66, rv = min((low(1) - y0 - 30) / 2, 200);
      S = { face: near(ra, ra * 4.5, W * .655, H * .53), orbit: { t: 0, e: 90, a: 0, f: H * 1.6, u, x: (x0 + x1) / 2, y: cy }, view: { x: left + rv, y: y0 + rv + 4, r: rv }, dusk: { x: W * .5, y: H * .66, r: min(H * .50, W * .34) },
        sun: { t: 0, e: 12, a: 35, f: H * 2.2, u: (x1 - x0) * .285, x: x0 + (x1 - x0) * .27, y: cy - H * .03 }, tilt: { t: 0, e: 3, a: 0, f: H * 2.4, u: (W - 120) / 11.4, x: W / 2, y: H * .40 }, red: near(H * .37, H * 3, W * .67, H * .53) };
    } else {
      const ra = min(W * .70, (low(0) - y0) / 2), hh = low(1) - y0, rv = min(hh * .175, W * .30), oy = y0 + 6 + rv * 2 + 26, u = (W - 26) / 2 / 3.98, room = low(1) - oy, rf = min(W * .44, (low(8) - y0) / 2 - 8);
      S = { face: near(ra, ra * 4.5, W * .46, y0 + ra), view: { x: W / 2, y: y0 + 6 + rv, r: rv }, orbit: { t: 0, e: Math.asin(clamp((room - .7 * u) / (7.3 * u), .5, .95)) / rad, a: 0, f: H * 1.6, u, x: W / 2, y: (oy + low(1)) / 2 },
        dusk: { x: W * .24, y: tops[5] - 54, r: min(W * .70, tops[5] - 54 - y0 - 60) }, sun: { t: 0, e: 12, a: 35, f: H * 2.2, u: W * .32, x: W * .17, y: (y0 + low(6)) / 2 }, tilt: { t: 0, e: 3, a: 0, f: H * 2.4, u: (W - 16) / 11.4, x: W / 2, y: (y0 + low(7)) / 2 }, red: near(rf, rf * 8, W / 2, (y0 + low(8)) / 2) };
    }
    S.land = { t: 0, e: 90, a: 0, f: H * 360, u: H * 6, x: S.dusk.x, y: 0 }; S.land.y = S.dusk.y + disc(S.land); S.red.a = 90;
  }

  const slow = k => k - .8 * sin(2 * PI * k) / (2 * PI);      /* 走到新月、上弦、滿月、下弦時慢下來 */
  const STEP = 360 / 29.5, ORBIT = 3.62;                      /* 月球一天和太陽拉開幾度；俯視圖的軌道半徑（示意） */
  /* 從 a 飛到 b。z：縮放走到哪，q：其他的走到哪。limb：讓地球的上緣（不是球心）走直線，落到地平線時才接得起來 */
  const fly = (a, b, z, q = z, limb) => { const o = {}; for (const k in a) o[k] = k === 'f' || k === 'u' ? geo(a[k], b[k], z) : mix(a[k], b[k], q); if (limb) o.y = mix(a.y - disc(a), b.y - disc(b), q) + disc(o); return o };
  function flight(p) {
    if (p < .16) { const o = fly(S.face, S.orbit, ramp(p, .105, .16), ramp(p, .115, .16)); o.e = mix(0, S.orbit.e, ramp(p, .105, .158)); return o }
    if (p < .55) return fly(S.orbit, S.land, ramp(p, .46, .508), ramp(p, .46, .503), true);
    if (p < .69) return fly(S.land, S.sun, ramp(p, .605, .645), ramp(p, .605, .645), true);
    if (p < .80) return fly(S.sun, S.tilt, ramp(p, .735, .77));
    const o = fly(S.tilt, S.red, ramp(p, .852, .89), ramp(p, .845, .885)); o.a = 90 * ramp(p, .845, .878); o.e = mix(S.tilt.e, 0, ramp(p, .845, .885)) + 26 * ramp(p, .845, .868) * (1 - ramp(p, .866, .888)); return o;
  }

  function world(p, s) {
    const th = p < .425 ? 90 * slow(clamp((p - .185) / .08, -1, 3)) : key(p, [.425, 270], [.51, 450 - 5 * STEP], [.60, 450], [.62, 697], [.735, 722], [.765, 720], [.845, 720], [.88, 880]);
    let RO = key(p, [.10, 5], [.16, ORBIT], [.605, ORBIT], [.62, 2.2], [.735, 2.2], [.77, 5.4], [.845, 5.4], [.88, 3.4]), RM = key(p, [.10, .27], [.16, .33], [.605, .33], [.62, .27]), O = [0, 0, 0];
    /* 落下時，軌道在畫面上只放大一點點，圓心從地心移到地平線上的觀察者 */
    if (p > .46 && p < .615) { const l = ramp(p, .46, .503), a = mix(ORBIT * S.orbit.u, S.dusk.r, l); O = [0, 1 - S.orbit.u * (1 - l) / s.u, 0]; RO = a / s.u; RM = .33 * S.orbit.u / s.u }
    const tilt = key(p, [.735, 0], [.77, 15.5], [.845, 15.5], [.88, 0]) * rad, psi = key(p, [.775, 180], [.835, 0], [.88, 0]) * rad, n = [sin(tilt) * cos(psi), sin(tilt) * sin(psi), cos(tilt)];
    /* 月球在傾斜的軌道面上：先走到方位 θ，再補上那裡的高度 */
    const x = cos(th * rad), y = sin(th * rad), z = -(n[0] * x + n[1] * y) / n[2], r = hypot(x, y, z); let m = [x, y, z].map((v, i) => v / r * RO + O[i]);
    /* 月食：月球由右往左（往東）走進地影。離影子中心多遠，以月球半徑為單位；本影的半徑是 2.7 */
    if (p > .84) { const k = ramp(p, .85, .882), Y = .27 * key(p, [.88, 5], [.90, 3.95], [.968, 1.50], [1, 1.40]), h = .27 * .78, b = [-sqrt(RO * RO - Y * Y - h * h), Y, h]; m = m.map((v, i) => mix(v, b[i], k)) }
    return { th, RO, RM, O, n, m };
  }

  let g;
  function camera(s, w) {
    const ce = cos(s.e * rad), se = sin(s.e * rad), ca = cos(s.a * rad), sa = sin(s.a * rad), D = s.f / s.u, r = [ca, sa, 0], u = [-sa * se, ca * se, ce], f = [-sa * ce, ca * ce, -se], C = w.m.map((v, i) => v * s.t - f[i] * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return { C, B: [...r, ...u, ...f], at(P) { const v = P.map((x, i) => x - C[i]), z = dot(v, f); return [s.x + s.f * dot(v, r) / z, s.y - s.f * dot(v, u) / z, s.f / z] } };
  }
  function draw(p) {
    const s = flight(p), w = world(p, s), c = camera(s, w), h = v => v / H, th = w.th * rad, eve = (d => floor(d) + ramp(d % 1, .12, .88))(clamp((p - .522) / .062) * 5);
    const sky = ramp(p, .468, .503) * (1 - ramp(p, .605, .632)), on = p > .462 && p < .63;
    /* 月球的正面平常朝著地球；開場和結尾朝著鏡頭 */
    const face = p < .17 ? key(p, [.118, -90], [.165, -180]) * rad : p > .85 ? 0 : Math.atan2(w.O[1] - w.m[1], w.O[0] - w.m[0]);
    /* 黃昏的月亮：每一晚留一顆；第 7 顆是正在走的，從軌道上接過來，陽光的方向從俯視慢慢轉成我們看到的樣子 */
    const K = [], J = [], a = c.at(w.m), X = S.dusk, rs = X.r * .078;
    for (let i = 0; i < 7; i++) {
      const cur = i === 6, day = cur ? eve : i, land = cur ? ramp(p, .47, .515) : 1, t = cur && p < .52 ? th : (90 - (5 - day) * STEP) * rad, pos = cur && p < .52 ? a : [X.x + X.r * cos(t), X.y - X.r * sin(t)], r = cur ? mix(w.RM * a[2], rs, land) : rs;
      const al = !on ? 0 : cur ? ramp(p, .462, .466) * (1 - ramp(p, .605, .62)) : i > eve + .02 || p < .515 ? 0 : 1 - ramp(p, .605, .62), lx = mix(1, sin(t), land), lz = mix(0, -cos(t), land), l = hypot(lx, lz), q = (t - PI / 2) * land;
      K.push(h(pos[0]), 1 - h(pos[1]), h(r), al); J.push(lx / l, lz / l, cos(q), sin(q));
    }
    if (!g) return;
    const orb = ramp(p, .13, .165) * (1 - ramp(p, .46, .50)), arc = ramp(p, .47, .505) * (1 - ramp(p, .60, .615)), tip = ramp(p, .745, .77) * (1 - ramp(p, .845, .86)), hide = p > .464 && p < .618;
    const spin = (key(p, [0, 60], [.46, 330], [.505, 90], [.60, 90], [.645, 32], [.735, 58], [.89, 90]) - 121) * rad, beat = beats.findIndex((b, i) => p < at[i][1] + .012), top = 1 - h(tops[beat < 0 ? beats.length - 1 : beat]);
    g.set({
      V: [h(s.x), 1 - h(s.y), h(s.f), key(p, [0, 1.55], [.89, 1.55], [.905, 1.9], [.955, 1.9], [.985, 1.5])], C: c.C, B: c.B, M: [...w.m, hide ? 1e-5 : w.RM], F: [cos(face), sin(face), 0], Q: w.n, U: w.O,
      O: [w.RO, .10 * orb + .045 * arc + .13 * tip, .55 * orb + .16 * arc + .30 * tip, .6], P: [h(S.view.x), 1 - h(S.view.y), h(S.view.r), ramp(p, .15, .175) * (1 - ramp(p, .455, .475))], PL: [sin(th), 0, -cos(th)],
      E: [spin, p < .105 || p > .895 ? 0 : 1 - ramp(p, .885, .895), (1 - .95 * sky) * key(p, [.95, 1], [.99, 2.2]), orb], D: [sky, h(disc(s)), mix(.10, .62, sky), h(X.x + X.r * 1.04)], X: [wide ? h(right) : 9, top, 1 - h(S.orbit.y), 0],
      Z: [ramp(p, .625, .65) * (1 - ramp(p, .845, .866)), .23 / max(.2, w.RO - 1), .27 / w.RO, key(p, [.945, .035], [.985, 1.05])], G: [1 - ramp(p, .13, .16) + .35 * ramp(p, .87, .89), ramp(p, .85, .87), 0, 0], K, J
    }).draw(0);
  }
  const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (!g) return; g.onload = () => me.redraw();
      g.texture('rough', craters(512), { mip: true, wrap: true }); g.texture('dust', dust(), { wrap: true }); g.texture('earth', Solunar.asset('earth.webp'), { mip: true, wrap: true });
      /* 月面照片放進 1024 見方的畫布才能做縮圖（mipmap）；先墊一張放大一點的，邊緣縮小時才不會混進透明的黑 */
      const i = new Image(); i.onload = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1024; x.imageSmoothingQuality = 'high'; x.fillStyle = '#8c8a86'; x.fillRect(0, 0, 1024, 1024); x.drawImage(i, -24, -24, 1072, 1072); x.drawImage(i, 0, 0, 1024, 1024); g.texture('moon', c, { mip: true }) }; i.src = Solunar.asset('moon.webp');
    },
    frame(p) { cap(p); if (pin.clientWidth !== W || pin.clientHeight !== H) measure(); draw(p) }
  });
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
  const pin = $('.pin'), safe = $('.safe'), canvas = $('canvas'), art = $('.cosmos-art'), gauge = $('.cosmos-gauge'), beats = $$('.beat'), cap = Solunar.captions(el), F = {}; $$('[data-f]').forEach(e => F[e.dataset.f] = e);
  const WIDE = matchMedia('(min-aspect-ratio:11/10) and (min-width:40rem)');

  const LINES = [410, 434, 486, 656], Z = .03, L0 = 384, L1 = 750;      /* 氫的四條吸收線（奈米）；每 1 倍距離的紅移；光譜畫出的範圍，左短波、右長波 */
  /* 宇宙的大小隨年齡怎麼變（現在是 1）：物質占 31%、暗能量占 69% 的平坦宇宙。t 是億年 */
  const size = t => (Math.sinh(1.187 * t / 138) / Math.sinh(1.187)) ** (2 / 3);
  const key = (x, ...k) => { let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++; const [a, v] = k[i], [b, w] = k[i + 1], t = clamp((x - a) / (b - a)); return v.map((q, j) => mix(q, w[j], t)) };
  /* 溫度 → 光的顏色與強度。3000 K 是金白色，冷下來先變橙、再變暗紅，低於 800 K 眼睛就看不到了 */
  const heat = T => key(T, [450, [0, 0, 0]], [800, [.035, .0012, 0]], [1100, [.20, .015, 0]], [1500, [.62, .11, .008]], [2000, [1.5, .46, .06]], [2500, [2.9, 1.35, .30]], [3000, [5.2, 3.1, 1.15]]);

  /* ---------- 底層：光譜、光、背景輻射 ---------- */
  const FRAG = `
uniform vec4 A[4],B[4],map,glow;uniform vec3 star;uniform float K,tone;uniform sampler2D sky;
/* A：384 奈米的位置、每奈米幾像素、中心高度、半高　B：波長被拉長幾倍、亮度、暗線多深、完全散開時每奈米幾像素
   star：位置、亮度　map：整片天空的中心、半寬、邊緣多柔　glow：光的顏色、往外暗得多快　tone：冷卻後的斑紋多明顯　K：一個 CSS 像素有幾個畫布像素 */
float lobe(float x,float m,float s,float a,float b){float v=s*s+b*b;x-=m;return a*s/sqrt(v)*exp(-.5*x*x/v);}
/* 單色光的顏色，拆成幾個高斯函數。b 是模糊的程度（奈米）：光還沒散開時每個像素混著所有波長，加起來是白的 */
vec3 hue(float l,float b){vec3 c=vec3(lobe(l,600.,22.,.50,b)+lobe(l,646.,36.,.62,b)+lobe(l,422.,14.,.07,b)+lobe(l,534.,36.,.09,b),lobe(l,526.,26.,.34,b)+lobe(l,560.,27.,.32,b),lobe(l,448.,20.,.66,b)+lobe(l,474.,21.,.30,b)+lobe(l,420.,13.,.18,b)+lobe(l,518.,28.,.07,b));
  return mix(c,vec3(dot(c,vec3(.36,.44,.2))),.05)*mix(vec3(1.),vec3(.70,1.50,1.10),smoothstep(25.,160.,b));}
void main(){
  vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K;vec3 c=vec3(0.);
  if(map.z>1.){                                        /* 整片天空攤成一個橢圓；放得很大時，就是充滿畫面的光 */
    vec2 o=q-map.xy,m=o/map.z;float e=sqrt(m.x*m.x+4.*m.y*m.y),a=smoothstep(0.,max(map.w,2./(map.z*K)),1.-e);
    if(a>0.){
      float r=2.*length(o)*K/length(R);c+=glow.rgb*(.72+.60*fbm(m*7.+vec2(3.,8.)))*exp(-glow.w*r*r)*a*a;
      if(tone>.002){float t=texture2D(sky,vec2(m.x,-m.y*2.)*.5+.5).r;vec3 g=mix(vec3(.004,.005,.007),vec3(.036,.035,.036),smoothstep(.12,.47,t));g=mix(g,vec3(.27,.165,.066),smoothstep(.44,.73,t));g=mix(g,vec3(1.35,.80,.30),smoothstep(.67,.95,t));c+=g*tone*a*(1.-.42*e*e*e*e);}}
  }
  for(int i=0;i<4;i++){vec4 a=A[i],b=B[i];if(b.y<.002)continue;float d=abs(q.y-a.z)-a.w;if(d>130.)continue;
    float s=max(a.y,.0015),l=384.+(q.x-a.x)/s,bl=1.35/s,w=sqrt(pow(1.0/s+.12,2.)+bl*bl*.3),dark=1.;
    for(int k=0;k<4;k++){float x=(l-(k==0?410.:k==1?434.:k==2?486.:656.)*b.x)/w;dark*=1.-b.z*(.93*exp(-.5*x*x)+.12*exp(-.04*x*x));}
    float e=d<0.?1.:exp(-d*d/3.6),z=clamp(1.+d/max(a.w,1.),0.,1.);z*=z;z*=z;
    if(e>.002)c+=hue(l,bl)*dark*b.y*b.w/s*e*(1.+.08*(noise(vec2(q.y*.8,float(i)*7.+.5))-.5))*(1.-.42*z*z*smoothstep(4.,14.,a.w));
    c+=hue(l,sqrt(bl*bl+1600.+480./(s*s)))*b.y*b.w/s*.045*exp(-max(d,0.)/17.)*smoothstep(.02,.35,s/b.w);}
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
attribute vec3 a;attribute vec4 b,d;uniform vec4 V,Y,N,G,H[4],J[4];uniform vec3 C;uniform mat3 M;uniform vec2 S,A;uniform float trail;varying vec4 uv;varying vec3 col;
/* V：C 在畫面上的位置、1 單位幾像素、鏡頭多遠　A：宇宙現在、和拖光尾端那時的大小　C：站在哪裡看
   Y、N：字幕（下）和計數（上）要保持黑暗的範圍：右緣、上緣或下緣、漸層多寬、多暗　G：星系的亮度、融成一片光的程度、主角的拖光、其他的拖光　H：主角的位置、大小、亮度　J：主角拖光的頭尾 */
vec3 put(float s){vec3 q=M*(a-C)*s;float w=(V.w-q.z)/V.w;return vec3(V.xy+q.xy*V.z/max(w,.04),w);}
void main(){
  vec2 k=d.zw,p,h,t;float r,on=b.w,w=1.,wd;bool hero=b.x<0.;vec3 tint=mix(vec3(.86,.94,1.10),vec3(1.10,.96,.80),d.x);
  if(hero){int i=int(a.x+.5);p=H[i].xy;r=H[i].z;on=H[i].w;tint=vec3(1.);h=J[i].xy;t=J[i].zw;wd=1.3;}
  else{vec3 s=put(A.x),e=put(A.y);p=s.xy;w=s.z;r=b.x*V.z/max(w,.04)*.5;on*=G.x*smoothstep(.18,.5,w)*(.12+.88/(1.+.09*w*w));h=p;t=e.xy;wd=.55;
    on*=(1.-Y.w*(1.-smoothstep(-Y.z,Y.z*.3,p.x-Y.x))*smoothstep(-Y.z,0.,p.y-Y.y))*(1.-N.w*(1.-smoothstep(0.,N.z,p.x-N.x))*(1.-smoothstep(0.,N.z,p.y-N.y)));}
  if(r<1.1){on*=r*r/1.21;r=1.1;}
  if(trail>.5){vec2 g=t-h;float l=length(g);if(hero)on*=G.z;else on*=G.w*step(d.y,.7)*smoothstep(3.,16.,l)*smoothstep(5.,1.4,w);
    g/=max(l,.01);p=mix(h,t,k.y*.5+.5)+vec2(-g.y,g.x)*k.x*(wd+.9);uv=vec4(0.,0.,k.x,k.y*.5+.5);tint=hero?vec3(1.,.70,.30):vec3(.80,.88,1.);
  }else{float c=cos(b.z),s=sin(b.z);p+=mat2(c,s,-s,c)*k*r;float i=b.y;vec4 f=i<15.5?vec4((mod(i,4.)+.5)/8.,(floor(i/4.)+.5)/4.,.0625,.125):vec4(.5+(mod(i,2.)+.5)/4.,(floor((i-16.)/2.)+.5)/2.,.125,.25);uv=vec4(f.xy+k*f.zw*.985,k);}
  col=tint*on;gl_Position=on<.003||w<.18?vec4(2.,2.,0.,1.):vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0.,1.);}`;
  const INK = `precision highp float;uniform sampler2D atlas;uniform float trail;uniform vec4 G;varying vec4 uv;varying vec3 col;
void main(){vec3 c;if(trail>.5){float e=1.-uv.z*uv.z;c=vec3(e*e*pow(1.-uv.w,1.3));}else{c=texture2D(atlas,uv.xy).rgb;if(G.y>.002){float r=dot(uv.zw,uv.zw);c=mix(c,vec3(1.,.90,.74)*pow(max(0.,1.-r),3.)*.8,G.y);}}gl_FragColor=vec4(c*col,1.);}`;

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
      const stamp = async (t, prog, x, y, w, h, set) => {
        if (g.isContextLost()) return; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(x, y, w, h); g.useProgram(prog.P); g.bindBuffer(g.ARRAY_BUFFER, tri); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 0, 0);
        set?.((n, ...v) => g.uniform4f(prog.U[n], ...v)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.useProgram(base); await new Promise(r => setTimeout(r, 12));
      };
      const mip = t => { g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR) };
      blank(tex, W, H);
      for (let i = 0; i < 20; i++) { const t = TILES[i], z = i < 16 ? 256 : 512; await stamp(tex, one, i < 16 ? i % 4 * 256 : 1024 + i % 2 * 512, i < 16 ? (i >> 2) * 256 : (i - 16 >> 1) * 512, z, z, u => { u('P', t[0], Math.sqrt(1 - t[0] * t[0]), t[1], t[2]); u('Q', ...t.slice(3, 7)); u('S', ...t.slice(7, 11)); u('D', ...t.slice(11)) }) }
      mip(tex); ready = true; me.redraw();
      g.activeTexture(g.TEXTURE1); blank(sky, 1024, 512); await stamp(sky, map, 0, 0, 1024, 512); g.activeTexture(g.TEXTURE1); mip(sky); g.activeTexture(g.TEXTURE0); me.redraw();
    }
    paint();
    return s => {
      if (!ready) return false; if (s.G[0] + s.H[7] + s.H[3] < .003) return true; const U = draw.U; g.useProgram(draw.P); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR);      /* 濾色：光疊光，不會爆掉 */
      g.bindBuffer(g.ARRAY_BUFFER, vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);[[1, 3, 0], [2, 4, 12], [3, 4, 28]].forEach(([i, k, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, 44, o) });
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(U.atlas, 0); for (const k of ['V', 'Y', 'N', 'G', 'H', 'J']) g.uniform4fv(U[k], s[k]); g.uniform3fv(U.C, s.C); g.uniform2fv(U.A, s.A); g.uniform2fv(U.S, s.S); g.uniformMatrix3fv(U.M, false, s.M);
      const go = (t, from, to) => { g.uniform1f(U.trail, t); g.drawElements(g.TRIANGLES, (to - from) * 6, g.UNSIGNED_SHORT, from * 12) };
      if (s.G[0] > .003) { if (s.G[3] > .003) go(1, 0, n); go(0, 0, n) } if (s.G[2] > .003) go(1, n, n + 4); go(0, n, n + 4);
      g.disable(g.BLEND); g.useProgram(base); return true;
    };
  }

  /* ---------- 版面：手機上圖在字幕上面，寬螢幕圖在右邊 ---------- */
  let W = 0, H = 0, PH = 0, wide, L;
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; PH = pin.clientHeight; wide = WIDE.matches; const gut = beats[0].offsetLeft, top = Math.min(...beats.slice(1).map(b => b.offsetTop)), t = 48 + clamp(H * .03, 12, 34);
    const z = wide ? { l: W * .45, r: W - Math.max(gut, W / 2 - 640), t, b: H - clamp(H * .07, 14, 70) } : { l: gut, r: W - gut, t, b: top - clamp(H * .03, 12, 34) }, w = z.r - z.l, h = z.b - z.t;
    const pitch = Math.min(h / 4, 176), icon = clamp(w * .2, 58, 132), x0 = z.l + icon, s = (z.r - x0) / (L1 - L0), y0 = z.t + (h - pitch * 4) / 2 + pitch * .5, e = wide ? [.80, .60] : [.5, .866];
    const U = wide ? Math.min((w - 110) / (3 * e[0]), (h - 90) / (3 * e[1]), 200) : Math.min((w * .6 - 74) / (1.78 * e[0]), (h - 70) / (3 * e[1]), 230);
    F.sky.w = F.sky.offsetWidth; L = { ...z, edge: gut, wide: F.long.offsetWidth, num: [gauge.offsetLeft + gauge.offsetWidth, gauge.offsetTop + gauge.offsetHeight], ring: U * .27, tag: F.t1.offsetHeight / 2, flip: 1500, w, h, pitch, icon, x0, s, y0, e, U, band: pitch * .25, gx: z.l + icon * .40, full: { x: wide ? -W * .015 : -12, s: (W + (wide ? W * .03 : 24)) / (L1 - L0), y: wide ? H * .36 : z.t + h * .42, h: clamp(H * .078, 34, 78) }, C0: [z.l + w * (wide ? .34 : .40), z.t + h * .38], C1: [z.l + w * .5, z.t + h * .52], map: [wide ? z.l + w * .5 : W / 2, z.t + h * .5, Math.min(w * .5, h * .92)] };
    art.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  const place = (e, x, y, o) => { e.style.opacity = o.toFixed(3); if (o > .003) e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` }, say = (e, t) => { if (e.textContent !== t) e.textContent = t }, line = (e, d, o) => { e.style.opacity = o.toFixed(3); if (o > .003) e.setAttribute('d', d) };
  const [GL, GB, GI] = gauge.children;

  let g, field; const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.7e6 : 1.1e6 }); if (!g) return;
      field = galaxies(); canvas.addEventListener('webglcontextrestored', () => { field = galaxies(); me.redraw() });
    },
    frame(p, t, dt) {
      if (pin.clientWidth !== W || safe.clientHeight !== H) measure(); cap(p); if (!g) return;
      const open = ramp(p, .010, .062), tall = ramp(p, .050, .094), move = ramp(p, .128, .19), shift = ramp(p, .212, .272), fold = ramp(p, .326, .368), fly = ramp(p, .335, .42), glide = ramp(p, .512, .60);
      const back = ramp(p, .702, .802), age = 138 * (1 - back), a = p < .69 ? mix(.60, 1, ramp(p, .31, .69)) : size(age), seen = ramp(p, .34, .42) * (1 - ramp(p, .808, .826)), run = p < .69 ? ramp(p, .385, .425) * (1 - ramp(p, .655, .685)) : -ramp(p, .705, .735), tail = .28;

      /* 光譜：A 是位置，B 是樣子。先從一個點拉成一條線，再打開；收的時候也收回那個點 */
      const f = L.full, A = [], B = [], y = i => L.y0 + i * L.pitch, X = (l, i) => L.x0 + (l * (1 + Z * i * shift) - L0) * L.s;
      for (let i = 0; i < 4; i++) {
        const late = i * .010, o = (i ? ramp(p, .150 + late, .195 + late) : open) * (1 - fold), up = (i ? ramp(p, .165 + late, .205 + late) : tall) * (1 - ramp(fold, 0, .7)), m = i ? 1 : move, sx = i ? L.gx : mix(W / 2, L.gx, move), k = Math.max(o, .0004), s = mix(f.s, L.s, m);
        A.push(mix(sx, mix(f.x, L.x0, m), k), s * k, mix(f.y, y(i), m), mix(f.h, L.band, m) * up); B.push(1 + Z * i * shift, 2.2 * (1 + 1.6 * (1 - up)) * (i ? ramp(p, .150 + late, .165 + late) * (1 - .13 * i) : 1) * (1 - ramp(p, .354, .368)), up, s);
      }
      /* 主角：先排在光譜左邊，再飛到星系之間的位置。星系自己不會變大，變大的是彼此的距離 */
      const c = 2 * glide, C = [mix(L.C0[0], L.C1[0], glide), mix(L.C0[1], L.C1[1], glide)], Hs = [], J = [], pos = [], gone = 1 - ramp(p, .794, .806), num = ramp(p, .692, .71) * (1 - ramp(p, .802, .810));
      for (let i = 0; i < 4; i++) {
        const u = (i - c) * a * L.U, x = mix(L.gx, C[0] + u * L.e[0], fly), yy = mix(y(i), C[1] + u * L.e[1], fly), z = mix([0, 1, .78, .60][i] * L.icon, L.U * [.60, .48, .54, .46][i], fly) * .5;
        const calm = (wide ? 1 : 1 - ramp(yy, L.b - 26, L.b + 20) * (1 - ramp(p, .782, .80))) * (1 - num * (1 - ramp(x, L.num[0], L.num[0] + 50)) * (1 - ramp(yy, L.num[1], L.num[1] + 50))), lit = (i ? ramp(p, .14 + i * .010, .165 + i * .010) * mix(1.08 - .16 * i, 1.08, fly) : ramp(p, .36, .41)) * gone * calm;
        const len = Math.abs(u) * tail * Math.abs(run), way = Math.sign(run * u), rim = z * .66; Hs.push(x, yy, z, lit); J.push(x - way * rim * L.e[0], yy - way * rim * L.e[1], x - way * (rim + len) * L.e[0], yy - way * (rim + len) * L.e[1]); pos.push([x, yy, z, Math.min(1, lit)]);
      }
      /* 光：時間倒轉時愈來愈熱，過了起點又一路冷下來，從 3000 K 冷到 3 K。先慢後快 */
      const cool = clamp((p - .838) / .107), K = 3000 * 10 ** (-3 * cool * cool), T = p < .838 ? mix(450, 3000, ramp(p, .776, .824)) : K, fade = p < .83 ? mix(5, .30, ramp(p, .782, .826)) : mix(.30, 3.2, ramp(p, .84, .885)), out = ramp(p, .832, .94), wideSky = Math.exp(mix(Math.log(Math.max(W, PH) * 5), Math.log(L.map[2]), out));
      g.fit(); g.set({ K: canvas.width / W, A, B, star: p < .12 ? [W / 2, f.y, 1 - ramp(p, .012, .040)] : [pos[0][0], pos[0][1], ramp(p, .172, .20) * (1 - ramp(p, .38, .415)) * .62], glow: [...heat(T), fade], tone: ramp(p, .888, .95), map: [mix(W / 2, L.map[0], out), mix(PH / 2, L.map[1], out), p > .765 ? wideSky : 0, mix(.9, 0, ramp(p, .885, .945))] }).draw(t, dt);
      /* 星系：鏡頭繞著主角那條線慢慢轉，主角留在原位，前後的星系錯開，才看得出遠近 */
      const turn = mix(-.42, .42, ramp(p, .33, .70)) + back * .25, [ex, ey] = L.e, co = Math.cos(turn), si = Math.sin(turn), quiet = 1 - ramp(p, .782, .80);
      const ok = field({ S: [W, PH], V: [...C, L.U, 6 * mix(2.2, 1, ramp(p, .33, .43))], A: [a, a * (1 - tail * run)], C: [c, 0, 0], M: [ex, ey, 0, -ey * co, ex * co, si, ey * si, -ex * si, co], Y: wide ? [L.l - 10, beats[2].offsetTop - 40, 90, quiet] : [9999, L.b + 24, 80, quiet], N: [L.num[0], L.num[1], 70, num],
        G: [seen * mix(1, .66, ramp(p, .52, .56) * (1 - ramp(p, .68, .72))), ramp(a, .30, .06), Math.abs(run), .62 * Math.abs(run)], H: Hs, J });
      marks(p, { X, y, shift, pos, C, glide, age, fly, ok, K, num });
    }
  });

  /* ---------- 標示 ---------- */
  const NOTE = [['我們', '距離 1', '距離 2', '距離 3'], ['我們　距離 2', '距離 1', '從這裡看', '距離 1']], SPEED = [['', '速度 1', '速度 2', '速度 3'], ['速度 2', '速度 1', '', '速度 1']];      /* 站在我們這裡、和站在距離 2 的星系 */
  function marks(p, { X, y, shift, pos, C, glide, age, fly, ok, K, num }) {
    const f = L.full, on0 = ramp(p, .086, .106) * (1 - ramp(p, .118, .134)), x = l => f.x + (l - L0) * f.s, yt = f.y - f.h;
    line(F.comb, LINES.map(l => `M${x(l)} ${yt - 6}V${yt - 18}`).join('') + `M${x(410)} ${yt - 18}H${x(656)}`, on0 * .7); place(F.h, (x(410) + x(656)) / 2 - 7, yt - 46, on0);
    place(F.short, L.edge, f.y + f.h + 14, on0); place(F.long, W - L.edge - L.wide, f.y + f.h + 14, on0);
    const on1 = ramp(p, .198, .220) * (1 - ramp(p, .312, .328)), h = L.band, gd = [];
    LINES.forEach(l => { for (let i = 0; i < 3; i++) gd.push(`M${X(l, i).toFixed(1)} ${y(i) + h + 4}L${X(l, i + 1).toFixed(1)} ${y(i + 1) - h - 4}`) }); line(F.guide, gd.join(''), on1 * .66);
    place(F.home, L.x0, y(0) - h - 25, on1);
    line(F.moved, [1, 2, 3].map(i => `M${X(656, 0)} ${y(i) + h + 7}H${X(656, i)}`).join(''), on1 * shift); line(F.rest, `M${X(656, 0)} ${y(0) + h + 4}V${y(3) + h + 7}`, on1 * shift * .6);
    const side = glide < .5 ? 0 : 1, turn = clamp(Math.abs(glide - .5) * 5 - 1), end = 1 - ramp(p, .672, .690);
    for (let i = 0; i < 4; i++) {
      const [px, py, z, o] = pos[i], e = F['t' + i], k = i ? ramp(p, .175 + i * .010, .20 + i * .010) : ramp(p, .39, .42), at = ramp(p, .335, .375), from = 1 - ramp(p, .318, .334);
      say(e.firstChild, NOTE[side][i]); say(e.lastChild, SPEED[side][i]); e.lastChild.style.opacity = ramp(p, .40, .43);
      if (at < .5) place(e, L.gx - 24, y(i) + L.icon * .40, k * from); else place(e, px + (Math.abs(i - 2 * side) < .1 ? L.ring + 9 : z * .62 + 9), py - (SPEED[side][i] ? L.tag : L.tag / 2), ramp(p, .375, .41) * o * turn * end * (ok ? 1 : 0));
    }
    line(F.here, `M${C[0] - L.ring} ${C[1]}a${L.ring} ${L.ring} 0 1 0 ${2 * L.ring} 0a${L.ring} ${L.ring} 0 1 0 ${-2 * L.ring} 0`, ramp(p, .40, .425) * end * .85 * (ok ? 1 : 0));
    /* 計數：先是宇宙的年齡，再是光的溫度 */
    const hot = ramp(p, .822, .834), gz = hot || num, cold = p > .815; gauge.style.opacity = gz.toFixed(3); gauge.style.visibility = gz < .01 ? 'hidden' : 'visible'; gauge.classList.toggle('cosmos-lit', cold && K > L.flip);
    say(GL, cold ? '溫度' : '宇宙年齡'); say(GB, '' + (cold ? K > 300 ? Math.round(K / 10) * 10 : Math.round(K) : Math.round(age))); say(GI, cold ? 'K' : '億年'); GI.style.opacity = !cold && age < .5 ? 0 : 1;
    place(F.sky, L.map[0] - F.sky.w / 2, L.map[1] + L.map[2] / 2 + 14, ramp(p, .948, .972));
  }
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
