/* 星空：站在山脊上，看 5 等以內的 1,627 顆真實星星。捲動就是時間：恆星時、緯度、鏡頭朝哪裡、曝光多久，全部由進度 p 算出來。
   天上的方向先寫成（東, 北, 上），再轉成鏡頭的（右, 上, 前）。投影用球極投影，中心永遠放在正前方的地平線上：
   天上的圓，畫出來還是圓；地平線永遠是一條水平的直線。所以走到哪個緯度，地面都不動，動的只有天空。
   面向北方時右邊是東，星星逆時針轉；面向南方時右邊是西，星星由左往右走。 */
Solunar.add(() => {
  const el = document.querySelector('.sky'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { cos, sin, hypot, sqrt, abs, min, max, atan2, PI } = Math, rad = PI / 180, $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const LAT = 25.04;                                    /* 臺北的緯度 */

  /* ---------- 時間 ---------- */
  /* 臺北的地方恆星時（度），和 skyAt 同一條式子。J 從 2000 年 1 月 1 日世界時 12 時起算，臺灣的晚上 8 點剛好是整數 */
  const lst = J => 280.4606 + 360.9856474 * J + 121.56, day = Math.floor((Date.now() + 288e5) / 864e5) - 10957, NIGHT = mod(lst(day), 360);
  /* 每晚 9 點看到同一片星空的是哪一天：恆星時每天多 0.98565°，反過來就能從星空推出日期 */
  const month = th => { const d = mod(th - lst(9861 + 1 / 24), 360) / .98564736; return new Date(Date.UTC(2027, 0, 1) + d * 864e5).getUTCMonth() + 1 };
  /* 四季的代表星座：20 日晚上 9 點在正南方附近。n 是 Solunar.lines() 裡的編號，at 是那一刻的恆星時，ra、dec 是名牌的位置 */
  const FIG = [{ m: 1, n: [97, 98, 99, 100] }, { m: 4, n: [76, 77] }, { m: 7, n: [122, 123] }, { m: 10, n: [102, 103] }];
  FIG.forEach(f => { f.run = f.n.map(i => Solunar.lines()[i]); f.at = mod(lst((Date.UTC(2026, f.m - 1, 20, 13) - Date.UTC(2000, 0, 1, 12)) / 864e5), 360) });

  /* 單調三次內插：平滑，又不會衝過頭 */
  const curve = (...k) => {
    const X = k.map(v => v[0]), Y = k.map(v => v[1]), h = X.slice(1).map((v, i) => v - X[i]), d = h.map((w, i) => (Y[i + 1] - Y[i]) / w), m = [0, ...d.slice(1).map((b, i) => d[i] * b <= 0 ? 0 : 2 * d[i] * b / (d[i] + b)), 0];
    return x => { x = clamp(x, X[0], X[X.length - 1]); let i = 0; while (i < h.length - 1 && x > X[i + 1]) i++; const t = (x - X[i]) / h[i]; return Y[i] * (1 + 2 * t) * (1 - t) ** 2 + Y[i + 1] * t * t * (3 - 2 * t) + h[i] * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)) };
  };
  /* 前三幕轉過的角度；之後的一年剛好轉一圈，回到今晚的星空 */
  const hours = curve([.115, -130], [.255, -85], [.5, -48], [.54, -42], [.68, 0]), wander = curve([.29, LAT], [.375, 90], [.405, 90], [.462, 0], [.485, 0], [.53, LAT]);
  /* 一年：經過四個代表星座時放慢。先算每一度要花多少時間，再反過來查表 */
  const YEAR = (() => { let s = 0; const t = [0]; for (let i = 0; i < 360; i++) { let w = 1; for (const f of FIG) { const d = mod(NIGHT + i - f.at + 180, 360) - 180; w += 3.2 * Math.exp(-((d / 9) ** 2)) } t.push(s += w) } return t.map(v => v / s) })();
  const year = u => { let a = 0, b = 360; while (b - a > 1) { const c = (a + b) >> 1; YEAR[c] <= u ? a = c : b = c } return a + (u - YEAR[a]) / (YEAR[b] - YEAR[a] || 1) };

  /* ---------- 進度 p 時的一切 ---------- */
  function state(p) {
    const h = hours(p), u = clamp((p - .69) / .2), len = min(45, h + 130);
    return { p, turned: len, th: NIGHT + h + year(u), u, len: len * (1 - ramp(p, .665, .70)), lat: wander(p), az: 180 * ramp(p, .535, .635), k: G.k(p) };
  }
  const point = (H, dec, lat) => { const c = cos(dec * rad) * cos(H * rad), s = sin(dec * rad), a = cos(lat * rad), b = sin(lat * rad); return [-cos(dec * rad) * sin(H * rad), a * s - b * c, b * s + a * c] };      /* 時角、赤緯 →（東, 北, 上） */
  function lens(s) {
    const a = cos(s.az * rad), b = sin(s.az * rad), on = v => { const z = v[0] * b + v[1] * a, q = 2 * s.k / max(1 + z, .02); return [G.cx + (v[0] * a - v[1] * b) * q, G.hy - v[2] * q, z] };
    return { on, star: (ra, dec) => on(point(s.th - ra, dec, s.lat)), pole: (H, r) => on(point(H, 90 - r, s.lat)) };
  }

  /* ---------- WebGL ---------- */
  const LIB = `precision highp float;
uniform vec2 R,C,A,P;uniform float K,D;
/* R 畫布大小；C 投影中心；A、P 鏡頭方位與緯度的（cos, sin）；K 投影平面上 1 個單位是幾個像素；D 一個 CSS 像素是幾個像素 */
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
  /* 星星和星跡共用的頂點程式。a：赤經、sinδ、cosδ、亮度；c：顏色和屬於哪個星座；b：沿著星跡的位置（1 是現在）、哪一側 */
  const STAR = LIB + `
attribute vec4 a,c;attribute vec2 b;uniform float th,len;uniform vec4 F,M;
varying vec4 q;varying vec3 w;
vec3 look(vec3 v){return vec3(v.x*A.x-v.y*A.y,v.z,v.x*A.y+v.y*A.x);}
vec3 sky(float h){float k=a.z*cos(h);return look(vec3(-a.z*sin(h),P.x*a.y-P.y*k,P.y*a.y+P.x*k));}
vec3 drift(float h){float s=a.z*sin(h);return look(vec3(-a.z*cos(h),P.y*s,-P.x*s));}      /* sky(h) 對 h 的微分：星星往哪裡走 */
vec2 flat2(vec3 v){return K*2.*v.xy/max(1.+v.z,.02);}
float lit(){float n=floor(c.a*255.+.5);return n<.5?0.:n<1.5?F.x:n<2.5?F.y:n<3.5?F.z:F.w;}
float seen(vec3 v,vec2 p){vec2 e=max(M.xy-p,p-M.zw);return step(-.75,v.z)*(1.-exp(-max(v.y,0.)*14.))*mix(.10,1.,smoothstep(0.,46.*D,max(e.x,e.y)));}      /* 靠近地平線會變暗；數字後面的星星調暗，字才乾淨 */
void show(vec2 p){gl_Position=vec4(p/R*2.-1.,0.,1.);}
`;
  const TRAIL = [STAR + `void main(){
  float h=th-a.x-len*(1.-b.x);vec3 v=sky(h),g=drift(h);vec2 t=g.xy*(1.+v.z)-v.xy*g.z;t/=max(length(t),1e-6);
  vec2 p=C+flat2(v);float s=seen(v,p),r=D*mix(.42,1.25,pow(a.w,1.5));
  q=vec4(c.rgb,mix(.17,.92,a.w)*pow(b.x,1.25)*s);float o=(b.y*2.-1.)*(r+1.);w=vec3(o,r,0.);show(p+vec2(-t.y,t.x)*o*step(-.75,v.z));}`,
  `precision highp float;varying vec4 q;varying vec3 w;void main(){gl_FragColor=vec4(q.rgb*q.a*smoothstep(w.y+.7,w.y-.7,abs(w.x)),1.);}`];
  const DOT = [STAR + `void main(){
  vec3 v=sky(th-a.x);vec2 p=C+flat2(v),o=b*2.-1.;float f=lit(),t=min(1.,a.w+f*.10),s=seen(v,p),g=smoothstep(.60,1.,t);
  float r=D*(mix(.72,2.15,pow(t,1.8))+f*.35),e=r*2.6+D*g*17.;w=vec3(o*e,r);q=vec4(c.rgb,mix(.26,1.,pow(t,.85))*s);show(p+o*e);}`,
  `precision highp float;varying vec4 q;varying vec3 w;void main(){float d=length(w.xy),k=exp(-d*d/(w.z*w.z)),e=max(0.,1.-d/(w.z*2.6+1e3));
  gl_FragColor=vec4(mix(q.rgb,vec3(1.),k*.6)*q.a*k,1.);}`];

  /* 天空：越靠近地平線越亮的大氣輝光，加上銀河。銀河先畫成一張銀經×銀緯的圖，每一格只要查一次 */
  const FULL = `attribute vec4 a;void main(){gl_Position=vec4(a.xy,0.,1.);}`;
  const SKY = [FULL, LIB + `
uniform mat3 Q;uniform float milk;uniform sampler2D way;uniform vec4 M;
void main(){
  vec2 p=(gl_FragCoord.xy-C)/K;float s=dot(p,p)*.25;vec3 v=vec3(p,1.-s)/(1.+s);float y=max(v.y,0.);
  vec3 c=mix(vec3(.0011,.0017,.0034),vec3(.0032,.0056,.0088),exp(-y*2.6))+vec3(.0110,.0170,.0185)*exp(-y*8.5)+vec3(.018,.0155,.0110)*exp(-y*26.);
  vec3 g=Q*v;float l=atan(g.y,g.x)/6.2831853;vec4 m=texture2D(way,vec2(l,g.z+.5));
  c+=mix(vec3(.80,.90,1.10),vec3(1.10,.92,.74),m.g)*m.r*m.r*.085*milk*(1.-exp(-y*5.));
  vec2 e=max(M.xy-gl_FragCoord.xy,gl_FragCoord.xy-M.zw);c*=mix(.45,1.,smoothstep(0.,80.*D,max(e.x,e.y)));
  c=pow(1.-exp(-c*1.25),vec3(.4545));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/150.,1.);}`];
  const WAY = [FULL, `precision highp float;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);return mix(mix(hash(vec2(a,i.y)),hash(vec2(b,i.y)),f.x),mix(hash(vec2(a,i.y+1.)),hash(vec2(b,i.y+1.)),f.x),f.y);}
float fbm(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*noise(p,n);p=p*2.+vec2(0.,17.3);n*=2.;a*=.5;}return s;}
float hump(float x,float c,float w){x=mod(x-c+180.,360.)-180.;return exp(-x*x/(w*w));}
void main(){
  vec2 u=gl_FragCoord.xy/vec2(1024.,256.);float l=u.x*360.,b=asin(clamp(u.y-.5,-.5,.5))*57.29578;      /* 銀經從 0 起算，銀緯 ±30° */
  vec2 z=vec2(l/360.*48.,b*.16);vec2 k=vec2(fbm(z+3.,48.),fbm(z+vec2(0.,40.),48.))-.5;float B=b+k.x*7.;
  float core=hump(l,0.,26.),disc=.34+.52*hump(l,0.,72.)+.20*hump(l,76.,16.)+.24*hump(l,287.,20.)+.18*hump(l,28.,9.),wide=mix(5.2,9.5,core);
  float glow=disc*exp(-B*B/(wide*wide))+core*.42*exp(-(b+2.)*(b+2.)/60.);
  float cloud=.45+1.05*fbm(vec2(l/360.*96.,b*.33)+k*2.2,96.);
  float rift=smoothstep(.42,.66,fbm(vec2(l/360.*64.,b*.26+9.)+k*2.6,64.)+.20*exp(-pow((b-1.6-k.y*5.)/2.6,2.))*(hump(l,20.,58.)+.35)-.06*abs(b)*.35);
  float m=glow*cloud*(1.-.86*rift*exp(-B*B/90.));
  gl_FragColor=vec4(sqrt(clamp(m,0.,1.)),clamp(core*1.1+.25*hump(l,20.,50.),0.,1.),0.,1.);}`];
  /* 遠山：起伏用週期剛好一圈的雜訊，鏡頭轉過去才接得起來。北方和南方低，東方和西方高 */
  const HILL = [FULL, LIB + `
float n1(float x,float n){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(hash(vec2(mod(i,n),n)),hash(vec2(mod(i+1.,n),n)),f);}
float peaks(float a,float n){float s=0.,k=.5;for(int i=0;i<5;i++){s+=k*(1.-abs(2.*n1(a*n,n)-1.));n*=2.;k*=.48;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-C)/K;float s=dot(p,p)*.25;vec3 v=vec3(p,1.-s)/(1.+s);float a=fract((atan(v.x,v.z)+atan(A.y,A.x))/6.2831853+1.),px=1./(K*(1.+s)),e=smoothstep(.22,.96,abs(sin(a*6.2831853)));
  float h1=.004+(.012+.078*e)*pow(peaks(a,14.),1.5),h2=.001+(.010+.036*e)*pow(peaks(a+.37,23.),1.4),f1=smoothstep(-px,px,h1-v.y),f2=smoothstep(-px,px,h2-v.y);
  vec3 c=mix(vec3(.034,.045,.054),vec3(.012,.016,.021),clamp(v.y/.05,0.,1.));c=mix(c,vec3(.010,.013,.017)*(1.-smoothstep(.02,-.05,v.y)),f2);
  gl_FragColor=vec4(c*f1,f1);}`];

  function engine(canvas) {
    const g = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!g) return null;
    const stars = Solunar.stars(), SEG = 28, NV = 2 * SEG + 4, ND = 6, N = stars.length; let on, dead = false, scale = 1, slow = 0, seen = 0;
    const prog = ([vs, fs]) => {
      const p = g.createProgram(); [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(x)); g.attachShader(p, x) });
      ['a', 'c', 'b'].forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = g.getActiveUniform(p, i).name; u[k] = g.getUniformLocation(p, k) } return { p, u };
    };
    /* 每顆星：一條星跡（頭尾各重複一點，才能接成一長條），和一個小方塊。內容固定，每一格只換幾個數字 */
    function build() {
      const f = new Float32Array(N * (NV + ND) * 6), u = new Uint8Array(f.buffer); let n = 0;
      const put = (s, x, y) => { f.set(s.a, n * 6); u.set(s.c, n * 24 + 16); u[n * 24 + 20] = x; u[n * 24 + 21] = y; n++ };
      const all = stars.map(s => { const fig = FIG.findIndex(q => q.run.some(r => r.some(([a, d]) => abs(d - s.dec) < .12 && abs(mod(a - s.ra + 180, 360) - 180) < .16))) + 1; return { a: [s.ra * rad, sin(s.dec * rad), cos(s.dec * rad), clamp((5 - s.mag) / 6.5)], c: [...Solunar.tint(s.bv).map((v, i) => Math.round(255 * v ** 1.35)), fig] } });
      all.forEach(s => { put(s, 0, 0); for (let i = 0; i <= SEG; i++) { put(s, i * 255 / SEG, 0); put(s, i * 255 / SEG, 255) } put(s, 255, 255) });
      all.forEach(s => [[0, 0], [0, 0], [255, 0], [0, 255], [255, 255], [255, 255]].forEach(([x, y]) => put(s, x, y))); return f;
    }
    let data;
    function boot() {
      on = { trail: prog(TRAIL), dot: prog(DOT), sky: prog(SKY), hill: prog(HILL) };
      on.quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, on.quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, 3, -1, 0, 1, -1, 3, 0, 1]), g.STATIC_DRAW);
      on.list = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, on.list); g.bufferData(g.ARRAY_BUFFER, data ??= build(), g.STATIC_DRAW); g.enableVertexAttribArray(0);
      const way = prog(WAY), t = g.createTexture(), fb = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1024, 256, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v));
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(0, 0, 1024, 256); g.useProgram(way.p); full(); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(fb); canvas.width = 0;
    }
    function full() { g.disable(g.BLEND); g.bindBuffer(g.ARRAY_BUFFER, on.quad); g.vertexAttribPointer(0, 4, g.FLOAT, false, 16, 0); g.disableVertexAttribArray(1); g.disableVertexAttribArray(2); g.drawArrays(g.TRIANGLES, 0, 3) }
    const use = (o, v) => { g.useProgram(o.p); for (const k in v) if (o.u[k]) { const x = v[k]; Array.isArray(x) ? x.length === 9 ? g.uniformMatrix3fv(o.u[k], false, x) : g[`uniform${x.length}fv`](o.u[k], x) : g.uniform1f(o.u[k], x) } };
    function draw(s, dt) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (dead || !w || !h) return;
      if (dt && dt < .05) { slow = slow * .95 + dt * .05; if (++seen > 45 && slow > .026 && scale > .5) { scale *= .82; seen = 0; slow = .016 } }      /* 慢的裝置自動降低解析度 */
      const cap = (w < 700 ? 1.4e6 : 2.6e6) * scale, d = min(devicePixelRatio || 1, 2, sqrt(cap / (w * h))), W = Math.round(w * d), H = Math.round(h * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
      const a = s.az * rad, b = s.lat * rad, m = s.mask, v = { R: [W, H], C: [G.cx * d, H - G.hy * d], A: [cos(a), sin(a)], P: [cos(b), sin(b)], K: s.k * d, D: d, th: s.th % 360 * rad, len: s.len * rad, F: s.lit, M: [m[0] * d, H - m[3] * d, m[2] * d, H - m[1] * d], Q: galaxy(s), milk: s.milk };
      g.viewport(0, 0, W, H); use(on.sky, v); full();
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.bindBuffer(g.ARRAY_BUFFER, on.list); g.enableVertexAttribArray(1); g.enableVertexAttribArray(2); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.vertexAttribPointer(1, 4, g.UNSIGNED_BYTE, true, 24, 16); g.vertexAttribPointer(2, 2, g.UNSIGNED_BYTE, true, 24, 20);
      if (s.len > .05) { use(on.trail, v); g.drawArrays(g.TRIANGLE_STRIP, 0, N * NV) }
      use(on.dot, v); g.drawArrays(g.TRIANGLE_STRIP, N * NV, N * ND);
      /* 遠山只佔地平線附近窄窄一條 */
      g.enable(g.SCISSOR_TEST); g.scissor(0, 0, W, Math.ceil(H - G.hy * d + s.k * d * .34)); use(on.hill, v); g.bindBuffer(g.ARRAY_BUFFER, on.quad); g.disableVertexAttribArray(1); g.disableVertexAttribArray(2); g.vertexAttribPointer(0, 4, g.FLOAT, false, 16, 0); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.SCISSOR_TEST);
    }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true }); canvas.addEventListener('webglcontextrestored', () => { dead = false; boot(); me.redraw() });
    try { boot() } catch (e) { console.warn(e); return null }
    return { draw };
  }
  /* 鏡頭方向（右, 上, 前）→ 銀河座標的旋轉矩陣（一欄一欄排） */
  const GAL = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.44482963, .7469822445], [-.8676661490, -.1980763734, .4559837762]];
  function galaxy(s) {
    const a = s.az * rad, b = s.lat * rad, t = s.th * rad, out = [];
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(([x, y, z]) => {
      const E = x * cos(a) + z * sin(a), N = -x * sin(a) + z * cos(a), sd = sin(b) * y + cos(b) * N, c = cos(b) * y - sin(b) * N, S = -E, q = [c * cos(t) + S * sin(t), c * sin(t) - S * cos(t), sd];      /* c、S 是 cosδcosH、cosδsinH；赤經＝恆星時−H */
      GAL.forEach(r => out.push(r[0] * q[0] + r[1] * q[1] + r[2] * q[2]));
    });
    return out;
  }

  /* ---------- 版面。字幕全部排在山脊底下的黑色裡，所以先量字幕多高，再決定地平線放哪裡 ---------- */
  const pin = $('.pin'), safe = $('.safe'), beats = $$('.beat'), cap = Solunar.captions(el), hud = $('.sky-hud'), read = $('.sky-read'), T = {}, L = {}; $$('[data-t]').forEach(e => T[e.dataset.t] = e); $$('[data-l]').forEach(e => L[e.dataset.l] = e);
  let G = { k: () => 300 }, gl, W, H;
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; const bar = document.querySelector('.bar')?.offsetHeight || 48, wide = W >= 700, top = min(...beats.map(b => b.offsetTop)), hy = Math.round(top - (wide ? 74 : 58)), sky = hy - bar;
    const dome = y => (hy - y) / 2, a = min(sky * .95, max(sky * .62, W * .95)), b = dome(bar + sky * .13), c = dome(bar + sky * .17);
    G = { cx: W / 2, hy, bar, wide, k: curve([0, a], [.12, a], [.27, a], [.36, b], [.49, b], [.55, c], [1, c]) };
    el.style.setProperty('--sky-hy', hy + 'px');
  }

  /* ---------- 疊在畫面上的字和細線 ---------- */
  const fade = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d)), n1 = x => x.toFixed(1);
  const put = (e, x, y, o) => { o = +o.toFixed(3); if (e._o !== o) { e._o = o; e.style.opacity = o; e.style.visibility = o ? 'visible' : 'hidden' } if (o) e.style.transform = `translate3d(${n1(x)}px,${n1(y)}px,0)` };
  const line = pts => 'M' + pts.map(q => n1(q[0]) + ' ' + n1(q[1])).join('L'), say = (e, t) => { if (e.textContent !== t) e.textContent = t }, show = (e, o) => { o = +o.toFixed(3); if (e._o !== o) { e._o = o; e.style.opacity = o; e.style.display = o ? '' : 'none' } return o > 0 };

  function paint(s, v) {
    const p = s.p, P = v.star(37.95, 89.264);
    /* 北極星的名字 */
    put(T.pole, P[0] + 12, P[1] - 9, fade(p, .10, .135, .515, .535));
    /* 轉了幾度：以天北極為圓心 */
    const o1 = fade(p, .125, .15, .27, .29);
    if (show(L.arc, o1)) {
      const r = 17, H0 = -78, H1 = H0 + s.turned, c = v.pole(0, 0), arc = Array.from({ length: 25 }, (_, i) => v.pole(mix(H0, H1, i / 24), r)), e = arc[24], d = arc[23], a = atan2(e[1] - d[1], e[0] - d[0]);
      const [edge, bow, tip] = L.arc.children; edge.setAttribute('d', line([arc[0], c, e])); bow.setAttribute('d', line(arc)); tip.setAttribute('d', s.turned > 3 ? line([[e[0] - 8 * cos(a - .5), e[1] - 8 * sin(a - .5)], e, [e[0] - 8 * cos(a + .5), e[1] - 8 * sin(a + .5)]]) : '');
      const m = v.pole(H0 + 30, r + 5); put(T.turn, m[0], m[1] - 20, o1); say(T.turn.firstElementChild, (s.turned / 15).toFixed(1).replace('.0', '') + '\u00a0小時'); say(T.turn.lastElementChild, Math.round(s.turned) + '°');
    } else put(T.turn, 0, 0, 0);
    /* 仰角：從地平線量到北極星 */
    const o2 = fade(p, .275, .30, .515, .535);
    if (show(L.alt, o2)) {
      let d = `M${n1(G.cx)} ${G.hy}L${n1(P[0])} ${n1(P[1] + 7)}`; for (let i = 10; i <= s.lat + .5; i += 10) { const y = v.on([0, cos(i * rad), sin(i * rad)])[1]; d += `M${n1(G.cx)} ${n1(y)}h${i % 30 ? -6 : -11}` }
      L.alt.firstElementChild.setAttribute('d', d);
    }
    const y = (P[1] + G.hy) / 2; put(T.alt, G.cx + 14, y - 10, o2 * clamp((G.hy - P[1] - 70) / 30));
    /* 大數字：緯度，後來是月份 */
    const o3 = fade(p, .275, .30, .515, .54), o4 = fade(p, .685, .705, .885, .905); put(read, 0, 0, max(o3, o4));
    if (o3) { say(read.firstElementChild, Math.round(s.lat) + '°'); say(read.lastElementChild, s.lat > 80 ? '北極' : s.lat < 8 ? '赤道' : abs(s.lat - LAT) < 4 ? '臺北' : '北緯') }
    else if (o4) { say(read.firstElementChild, month(s.th) + '\u00a0月'); say(read.lastElementChild, '每晚 9 點') }
    /* 方位：站在地平線上，離開畫面的就停在邊上 */
    const o5 = fade(p, .13, .16, .885, .91); [0, 90, 180, 270].forEach((a, i) => {
      const d = mod(a - s.az + 180, 360) - 180, x = G.cx + 2 * s.k * Math.tan(clamp(d, -170, 170) * rad / 2), m = G.wide ? 40 : 26; put(T['nesw'[i]], clamp(x, m, W - m), G.hy + (G.wide ? 34 : 24), o5 * (1 - ramp(abs(d), 110, 150)));
    });
    /* 四季的星座 */
    FIG.forEach((f, i) => {
      const o = s.lit[i], e = L['f' + i]; if (!show(e, o)) return put(T['f' + i], 0, 0, 0);
      let d = '', lo = [0, -1e9], x0 = 1e9, x1 = -1e9; f.run.forEach(r => { let a; r.forEach(q => { const b = v.star(q[0], q[1]); x0 = min(x0, b[0]); x1 = max(x1, b[0]); if (b[1] > lo[1]) lo = b; if (a) { const l = hypot(b[0] - a[0], b[1] - a[1]), t = min(.4, 5 / l); d += line([[mix(a[0], b[0], t), mix(a[1], b[1], t)], [mix(b[0], a[0], t), mix(b[1], a[1], t)]]) } a = b }) });
      e.setAttribute('d', d); put(T['f' + i], (x0 + x1) / 2, lo[1] + 14, o);
    });
  }

  const me = Solunar.scene(el, {
    start() { measure(); gl = engine($('canvas')); el.classList.toggle('no-gl', !gl); addEventListener('resize', measure); document.fonts?.ready.then(() => { measure(); me.redraw() }) },
    frame(p, t, dt) {
      cap(p); const s = state(p); s.lit = FIG.map(f => { const d = abs(mod(s.th - f.at + 180, 360) - 180); return s.u > 0 && s.u < 1 ? 1 - ramp(d, 9, 20) : 0 });
      const r = read.getBoundingClientRect; s.mask = s.p > .27 ? [0, G.bar, G.wide ? 330 : 190, G.bar + (G.wide ? 150 : 104)] : [-999, -999, -998, -998]; s.milk = 1 - .85 * ramp(s.len, 2, 30);
      if (gl) { gl.draw(s, dt); paint(s, lens(s)) }
    }
  });
});
