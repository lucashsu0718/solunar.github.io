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
  const wander = curve([.29, LAT], [.375, 90], [.405, 90], [.462, 0], [.485, 0], [.53, LAT]);

  /* 今晚 8 點的日月。月亮在天上又很亮的時候，銀河會被月光蓋過去 */
  const tonight = skyAt(TODAY), GLARE = tonight.moon.alt > 0 ? .8 * (1 - cos(tonight.e * rad)) / 2 : 0;

  /* ---------- 進度 p 時的一切 ---------- */
  function state(p) {
    const h = spin(p), turned = min(45, h), s = { p, turned, th: START + h, len: turned * (1 - ramp(p, .665, .70)), lat: wander(p), az: 180 * ramp(p, .535, .635), k: G.k(p), hy: G.y(p) }, off = FIG.map(f => h - NEW - f.on);      /* off：離那個星座的 20 日還差幾度，1 天是 1° */
    s.k *= off.reduce((k, d, i) => k + (G.zoom[i] - 1) * (1 - ramp(abs(d), 16, 45)), 1);
    s.lit = off.map(d => ramp(d, -14, -8) * (1 - ramp(d, 7.2, 10.3)));      /* 只在那個月的 6 日到 30 日亮著，名字才會和月份對得上 */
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
  /* 字幕和 Solunar.captions 一樣從下面浮上來，但是離開時留在原地淡出：上面就是方位的字，往上滑會疊在一起 */
  const subs = beats.map(e => { const [a, z] = e.dataset.at.split(' ').map(Number); return { e, a, z, w: min(.045, (z - a) * .28) } });
  const cap = p => subs.forEach(c => { const i = c.a <= 0 ? 1 : ramp(p, c.a, c.a + c.w), v = +(i * (c.z >= 1 ? 1 : 1 - ramp(p, c.z - c.w, c.z))).toFixed(3); if (v === c.on) return; c.on = v; c.e.style.opacity = v; c.e.style.transform = `translate3d(0,${((1 - i) * 34).toFixed(1)}px,0)`; c.e.style.visibility = v < .01 ? 'hidden' : 'visible' });
  let G, gl, W, H;
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; const bar = document.querySelector('.bar')?.offsetHeight || 48, wide = W >= 700, flatly = H < 480, tops = beats.map(b => b.offsetTop), end = tops.pop(), room = flatly ? 42 : wide ? 76 : 60, hy = Math.round(min(tops[0] - room * .55, ...tops.slice(1).map(y => y - room))), low = min(hy, Math.round(end - room)), sky = hy - bar;
    /* 一個單位多大：前兩幕天北極放在中間偏下；換緯度時，天頂要留在畫面裡；看四季時，頭頂的獅子座和飛馬座也要看得到 */
    const near = min(sky * .95, max(sky * .62, W * .95)), dome = f => (hy - bar - sky * f) / 2, a = dome(.15), b = dome(.20), c = min(b, (low - bar) * .42);
    const box = (t, x, y) => { const [n, i] = read.children; say(n, t); say(i.children[0], x); say(i.children[1], y); const l = read.offsetLeft, u = read.offsetTop; return [l, u + 10, l + read.offsetWidth, u + read.offsetHeight - 10] };
    G = { cx: W / 2, hy, bar, wide, big: W >= 960 ? 1.25 : 1, foot: flatly ? 21 : wide ? 36 : 26, y: curve([.895, hy], [.935, low]), k: curve([0, dome(.06)], [.06, dome(.04)], [.24, near], [.28, near], [.36, a], [.49, a], [.55, b], [.89, b], [.95, c], [1, c]), read: [box('25°', '緯度', '臺北'), box('10\u00a0月', '每晚 9 點', '面向南方')] };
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
    if (s.read) { const [b, i] = read.children, [x, y] = i.children; if (p < .6) { say(b, Math.round(s.lat) + '°'); say(x, '緯度'); say(y, s.lat > 87 ? '北極' : s.lat < 3 ? '赤道' : abs(s.lat - LAT) < 2 ? '臺北' : '\u00a0') } else { say(b, month(s.th) + '\u00a0月'); say(x, '每晚 9 點'); say(y, '面向南方') } }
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
      const d = p > .69 && p < .93 && !Solunar.still.matches && was !== undefined ? min(12, max(0, abs(s.th - was) * 2.5 - .6)) : 0; was = s.th; if (d) { s.len = max(s.len, d); me.redraw() }
      gl.draw(s, dt); paint(s, lens(s));
    }
  });
});
