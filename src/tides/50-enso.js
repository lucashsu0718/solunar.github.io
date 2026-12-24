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
