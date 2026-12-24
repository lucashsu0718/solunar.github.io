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
