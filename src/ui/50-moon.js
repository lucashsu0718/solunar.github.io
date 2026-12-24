/* 月亮：一趟不中斷的飛行。從月球的臉往後退，升到北極上空看它繞地球，落進臺灣的黃昏，再回到太空看月影和地影。
   座標：地心是原點，長度以地球半徑為 1，z 軸指向北極，太陽在 +x 的無窮遠處，所以陽光永遠從畫面右邊來。
   月球在軌道上的方位 θ 從 +x 起逆時針算：0° 新月、90° 上弦、180° 滿月、270° 下弦，剛好就是月球和太陽的夾角。
   從北極往下看，地球的最上緣正好是傍晚 6 點，太陽在右邊的地平線上。往那裡落下去，就是面向南方的黃昏，左東右西，鏡頭不必轉向。 */
Solunar.add(() => {
  const el = document.querySelector('.moon'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { sin, cos, hypot, sqrt, min, max, abs, exp, log, PI } = Math, rad = PI / 180;

  const FRAG = `
uniform vec4 V,M,O,P,E,D,Z,G;uniform vec3 C,B[3],F,Q,PL;uniform vec4 K[7],J[7];uniform sampler2D moon,rough,earth;
/* V：目標在畫面上的位置、焦距、曝光　M：月球中心與半徑　O：軌道半徑、底色、尾巴亮度、尾巴長度　P：從臺灣看的月亮（位置、半徑、濃淡）
   E：地球自轉、亮度、星星亮度、空氣感　D：黃昏的濃度、地平線高度、天空厚度、正南方在哪裡　Z：光霧濃度、月影的張角、地影的張角、地影裡的紅光　G：月面細節、落下途中的俯角 */
const float TAU=6.28318531;const vec3 L=vec3(1.,0.,0.);
vec3 stars(vec3 d,float s){
  vec3 a=abs(d);vec2 u;float f;if(a.z>a.x&&a.z>a.y){u=d.xy/a.z;f=sign(d.z);}else if(a.x>a.y){u=d.yz/a.x;f=3.+sign(d.x)*.5;}else{u=d.xz/a.y;f=5.+sign(d.y)*.5;}
  u=u*30.+f*41.;vec2 i=floor(u);float k=hash(i);if(k<.86)return vec3(0.);
  vec2 o=vec2(hash(i+3.1),hash(i+7.7))*.8+.1;float z=length(u-i-o)/(30.*s);
  return mix(vec3(.72,.84,1.),vec3(1.,.96,.9),hash(i+1.7))*exp(-z*z)*pow((k-.86)/.14,4.);}
/* 月面。n：月面座標的法線（x 往右、y 往北、z 朝地球），l：陽光，v：鏡頭 */
vec3 regolith(vec3 n,vec3 l,vec3 v,float fine){
  vec2 u=n.xy*.4965+.5;vec3 a=pow(texture2D(moon,u,-.6).rgb,vec3(2.2));float back=smoothstep(.05,-.3,n.z);
  a=mix(a,vec3(.40,.39,.375),back*.75);
  if(fine>0.){
    vec2 q=n.xy*sqrt(2./(1.+max(n.z,0.)));float rock=mix(.30,1.,smoothstep(.10,.34,pow(texture2D(moon,u,4.).g,2.2)));
    vec2 k=(texture2D(rough,q*1.21).xy-.5)*1.+(texture2D(rough,mat2(1.9,1.7,-1.7,1.9)*q+.37).xy-.5)*.7;
    vec3 x=normalize(vec3(n.z+.001,0.,-n.x)),y=cross(n,x);n=normalize(n-(x*k.x+y*k.y)*rock*fine);
  }
  float i=max(0.,dot(n,l)),e=max(.04,dot(n,v));
  return a*vec3(1.02,1.,.97)*(1.9*(2.*i/(i+e)*.62+i*.38))+a*vec3(.0045,.0062,.0085);}
vec4 ground(vec3 n){
  float z=clamp(n.z,-1.,1.),b=max(log2(sqrt(max(1e-4,1.-z*z))),-4.)-.5,v=asin(z)/3.14159265+.5;
  vec3 r=texture2D(earth,vec2((atan(n.y,n.x)-E.x)/TAU+.5,v),b).rgb,l=texture2D(earth,vec2((atan(-n.y,-n.x)-E.x)/TAU+1.,v),b).rgb,c=n.x>0.?r:l;
  float sea=smoothstep(.02,.09,c.b-c.r);c=pow(c,vec3(2.2));return vec4(mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86),sea);}
/* 被球遮住多少陽光：r 是離影子軸心多遠，u、p 是那裡本影與半影的半徑 */
float shade(float r,float u,float p){return smoothstep(u,p,r);}
/* 視線穿過影錐，走了多長的路。影錐從 o 往 −x 延伸，起頭半徑 r、每走 1 收窄 s */
vec2 cone(vec3 d,vec3 o,float r,float s){
  vec3 w=C-o;float b=-d.x,q=max(1e-3,1.-b*b),a=(-w.x-b*dot(d,w))/q,t=(b*-w.x-dot(d,w))/q,h=length(w+d*t+vec3(a,0.,0.));
  float on=smoothstep(-.02,.05,a),u=r-a*s,p=r+a*s;return on*vec2(sqrt(max(0.,u*abs(u)-h*h)),sqrt(max(0.,p*p-h*h)))/sqrt(q);}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;float px=1./(V.z*R.y),A=R.x/R.y;
  vec3 e=B[2]+p.x*B[0]+p.y*B[1],d=normalize(e),c=stars(d,px)*E.z;
  /* 光霧：讓影子看得見的一層薄光 */
  if(Z.x>0.){
    vec2 a=cone(d,M.xyz,M.w,Z.y),b=cone(d,vec3(0.),1.,Z.z);float y=dot(vec3(0.)-C,d),far=length(C+d*y);
    vec3 w=C;float s=(d.y*w.y+d.z*w.z)/max(1e-4,d.y*d.y+d.z*d.z),r=length(w.yz-d.yz*s),x=w.x-d.x*s;
    float g=exp(-r*r*.30)*smoothstep(-6.,3.5,x)*.055*Z.x;
    c+=vec3(1.,.90,.76)*g*exp(-a.x*9.-a.y*.9)*exp(-b.x*6.-b.y*.5);
  }
  /* 軌道：亮的一段拖在月球後面，看得出往哪個方向走 */
  float tr=1e9;vec3 ring=vec3(0.);float en=dot(e,Q);
  if(O.y+O.z>0.&&abs(en)>1e-4){float t=-dot(C,Q)/en;if(t>0.){vec3 S=C+e*t,m=S/length(S);vec3 gx=(B[0]-e*dot(B[0],Q)/en)*t,gy=(B[1]-e*dot(B[1],Q)/en)*t;
    float w=abs(length(S)-O.x)/(length(vec2(dot(m,gx),dot(m,gy)))*px);if(w<2.){vec3 u=normalize(M.xyz),v=cross(Q,u);float a=mod(-atan(dot(m,v),dot(m,u)),TAU);
      ring=vec3(.80,.88,1.)*(1.-smoothstep(.45,1.5,w))*(O.y+O.z*max(0.,exp(-a/O.w)-.03));tr=t*length(e);}}}
  /* 地球 */
  float b=dot(C,d),h2=dot(C,C)-b*b,te=1e9,ce=0.;vec3 land=vec3(0.),halo=vec3(0.);
  if(E.y>0.&&b<0.){
    float h=sqrt(max(0.,h2)),aa=1.2*-b*px,x=max(0.,h-1.);vec3 k=normalize(C-d*b);float day=smoothstep(-.35,.7,dot(k,L));
    halo=(vec3(.16,.42,.95)*.40*exp(-x*46.)+vec3(.10,.28,.80)*.04*exp(-x*9.))*(.015+day)*E.y;
    ce=smoothstep(aa,-aa,h-1.);
    if(ce>0.){te=-b-sqrt(max(0.,1.-h2));vec3 n=normalize(C+d*te);vec4 g=ground(n);float i=dot(n,L),v=max(0.,-dot(n,d)),lit=smoothstep(-.06,1.02,i);
      vec3 w=n-M.xyz;float s=-w.x,sh=s>0.?0.:1.;if(-w.x>0.){sh=shade(length(w.yz),max(.004,M.w-s*Z.y),M.w+s*Z.y);}
      land=g.rgb*vec3(1.05,1.02,1.)*1.7*lit;
      float sp=max(0.,dot(n,normalize(L-d)));land+=vec3(1.,.93,.82)*(g.a*(.22*pow(sp,60.)+.05*pow(sp,12.)))*lit;
      float f=pow(1.-v,3.2);land=mix(land,vec3(.20,.42,.85)*.62*smoothstep(-.18,.6,i),.10+.62*f);
      land+=vec3(.9,.30,.08)*.05*exp(-pow((i+.02)*9.,2.));
      land*=mix(.03,1.,sh)*E.y;}
  }
  /* 月球 */
  vec3 m=M.xyz-C;float tm=dot(m,d),hm=length(m-d*tm),am=tm*px,cm=0.;vec3 lunar=vec3(0.);
  if(tm>0.&&hm<M.w+am){
    cm=smoothstep(am,-am,hm-M.w);vec3 n=(d*(tm-sqrt(max(0.,M.w*M.w-hm*hm)))-m)/M.w,X=cross(vec3(0.,0.,1.),F),S=M.xyz+n*M.w;
    lunar=regolith(vec3(dot(n,X),n.z,dot(n,F)),vec3(X.x,0.,F.x),vec3(dot(-d,X),-d.z,dot(-d,F)),G.x);
    if(S.x<0.){float s=-S.x,r=length(S.yz),u=1.-s*Z.z,w=1.+s*Z.z,k=shade(r,u,w),z=r/u;
      vec3 red=mix(vec3(.26,.040,.010),vec3(.95,.26,.075),smoothstep(.15,.95,z));red=mix(red,vec3(.95,.85,.95),smoothstep(.86,1.06,z)*.7);
      lunar=lunar*k+lunar*red*Z.w*(1.-k);}
  }
  float glow=exp(-max(0.,hm-M.w)/M.w*3.)*step(0.,tm);c+=vec3(.70,.80,1.)*.012*glow*O.y*8.;
  if(tr<1e8)c+=ring*(te<tr?0.:1.)*(1.-cm);
  c+=halo*(1.-ce);
  if(tm>te){c=mix(c,lunar,cm);c=mix(c,land,ce);}else{c=mix(c,land,ce);c=mix(c,lunar,cm);}
  /* 黃昏的天空與地平線 */
  if(D.x>0.){
    float hz=D.y+.004*(noise(vec2(q.x*9.,3.))-.5)*D.x,h=(q.y-hz)/D.z,w=exp(-pow((q.x-A*1.02)/(A*.62+.25),2.));
    vec3 s=vec3(.012,.034,.085)*exp(-max(h,0.)*2.2)*1.5+vec3(.0020,.0050,.0145);
    s+=w*(vec3(1.,.40,.10)*.62*exp(-max(h,0.)*11.)+vec3(.95,.62,.30)*.30*exp(-max(h,0.)*5.4)+vec3(.30,.38,.42)*.12*exp(-max(h,0.)*2.8));
    c=mix(c,mix(vec3(.0012,.0018,.0028),s+c*.15,smoothstep(-.6/R.y,.6/R.y,q.y-hz)),D.x);
  }
  /* 貼在畫面上的月亮：從臺灣看的那一顆，和黃昏天空裡一晚一晚的 */
  vec3 n=vec3(0.),l=vec3(0.);float al=0.,rr=0.,rim=0.;
  {vec2 o=(q-P.xy)/P.z;float r=length(o),w=1.5/(P.z*R.y);if(P.w>0.&&r<1.+w){al=P.w*smoothstep(w*.5,-w*.5,r-1.);n=vec3(o,sqrt(max(0.,1.-r*r)));l=PL;rim=P.w*.055*(1.-smoothstep(0.,w*1.1,abs(r-1.+w*.6)));}}
  for(int i=0;i<7;i++){vec4 k=K[i];vec2 o=(q-k.xy)/max(k.z,1e-4);float r=length(o),w=1.5/(k.z*R.y);if(k.w>0.&&r<1.+w){vec4 j=J[i];o=vec2(o.x*j.z+o.y*j.w,o.y*j.z-o.x*j.w);al=k.w*smoothstep(w*.5,-w*.5,r-1.);n=vec3(o,sqrt(max(0.,1.-r*r)));l=vec3(j.x,0.,j.y);}}
  if(al>0.){vec3 a=regolith(n,l,vec3(0.,0.,1.),0.);c=mix(c,a+c*D.x,al);}c+=rim*vec3(.8,.88,1.);
  gl_FragColor=vec4(film(c*V.w,gl_FragCoord.xy),1.);}`;

  /* 月面的細節：照片放到整個螢幕會糊，所以補上許多小坑，存成一張「往哪邊傾斜」的圖。大坑先、小坑後，小坑蓋在大坑上，數量隨大小遞減，和真的月面一樣 */
  function craters(n = 512) {
    const h = new Float32Array(n * n), c = document.createElement('canvas'), x = c.getContext('2d'), img = x.createImageData(n, n); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let r = 17; r > 1.1; r *= .93) for (let k = Math.ceil(n * n * .0105 / (r * r)); k--;) {
      const cx = rnd() * n, cy = rnd() * n, z = r * (.85 + rnd() * .3), w = Math.ceil(z * 1.7), dep = .16 + .3 * rnd() * rnd(), X = Math.floor(cx), Y = Math.floor(cy);
      for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) {
        const d = hypot(X + i - cx, Y + j - cy) / z; if (d > 1.7) continue; const at = ((Y + j) & n - 1) * n + ((X + i) & n - 1);
        if (d < 1) h[at] = h[at] * (.45 + .55 * d * d) - dep * z * (1 - d * d * (1.6 - .6 * d * d)) + dep * z * .32 * d * d * d * d; else h[at] += dep * z * .32 * exp(-(d - 1) * 4.5) * (1.7 - d) / .7;
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const at = j * n + i, gx = h[j * n + (i + 1 & n - 1)] - h[j * n + (i - 1 & n - 1)], gy = h[(j - 1 & n - 1) * n + i] - h[(j + 1 & n - 1) * n + i];
      img.data[at * 4] = clamp(128 + gx * 110, 0, 255); img.data[at * 4 + 1] = clamp(128 + gy * 110, 0, 255); img.data[at * 4 + 2] = 128; img.data[at * 4 + 3] = 255;
    }
    c.width = c.height = n; x.putImageData(img, 0, 0); return c;
  }

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; if (!n) return v; const t = ramp(p, a, n[0]); return Array.isArray(v) ? v.map((x, j) => mix(x, n[1][j], t)) : mix(v, n[1], t) };

  const pin = el.querySelector('.pin'), safe = el.querySelector('.safe'), beats = [...el.querySelectorAll('.beat')], cap = Solunar.captions(el);
  let W = 0, H = 0, BAR = 48, wide = false, tops = [], left = 0, right = 0, S = null;

  /* 每一幕鏡頭擺在哪裡。t：看著地球（0）還是月球（1），e：俯角，a：往太陽那一側轉幾度，f：焦距，u：一個地球半徑有幾像素，x、y：目標在畫面上的位置 */
  function measure() {
    W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; tops = beats.map(b => b.offsetTop); left = beats[0].offsetLeft; right = max(...beats.map(b => b.offsetLeft + b.offsetWidth));
    const y0 = BAR + 10, low = i => tops[i] - 16, near = (r, f, x, y, RM) => { const D = RM * sqrt(1 + (f / r) ** 2); return { t: 1, e: 0, a: 0, f, u: f / D, x, y } };
    S = {};
    if (wide) {
      const x0 = right + 24, x1 = W - 28, cy = (BAR + H) / 2, rr = min((x1 - x0) / 2, (H - BAR - 40) / 2), ra = H * .66;
      S.face = near(ra, ra * 4.5, W * .655, H * .53, .27); S.orbit = { t: 0, e: 90, a: 0, f: H * 1.6, u: rr / 3.95, x: (x0 + x1) / 2, y: cy };
      const rv = min((low(1) - y0 - 30) / 2, 200); S.view = { x: left + rv, y: y0 + rv + 4, r: rv };
      S.dusk = { x: W * .5, y: H * .64, r: min(H * .47, W * .34) }; S.sun = { t: 0, e: 12, a: 35, f: H * 2.2, u: (x1 - x0) * .285, x: x0 + (x1 - x0) * .27, y: cy - H * .03 };
      S.tilt = { t: 0, e: 3, a: 0, f: H * 2.4, u: (W - 120) / 11.4, x: W / 2, y: H * .40 }; S.red = near(H * .36, H * 2.9, W * .67, H * .52, .27);
    } else {
      const ra = min(W * .70, (low(0) - y0) / 2), hh = low(1) - y0, rv = hh * .175, oy0 = y0 + 6 + rv * 2 + 34, u = (W - 20) / 2 / 3.95, avail = low(1) - oy0;
      S.face = near(ra, ra * 4.5, W * .46, y0 + ra, .27); S.view = { x: W / 2, y: y0 + 6 + rv, r: rv };
      S.orbit = { t: 0, e: Math.asin(clamp((avail - .7 * u) / (7.3 * u), .5, .95)) / rad, a: 0, f: H * 1.6, u, x: W / 2, y: (oy0 + low(1)) / 2 };
      S.dusk = { x: W * .17, y: tops[5] - 52, r: min(W * .78, tops[5] - 52 - y0 - 40) }; S.sun = { t: 0, e: 12, a: 35, f: H * 2.2, u: W * .32, x: W * .17, y: (y0 + low(6)) / 2 };
      S.tilt = { t: 0, e: 3, a: 0, f: H * 2.4, u: (W - 16) / 11.4, x: W / 2, y: (y0 + low(7)) / 2 }; const rf = min(W * .44, (low(8) - y0) / 2 - 8); S.red = near(rf, rf * 8, W / 2, (y0 + low(8)) / 2, .27);
    }
    const land = { ...S.orbit, e: 90, u: H * 6, f: H * 36, x: S.dusk.x, y: S.dusk.y + H * 6 }; S.land = land;
  }
  const shot = (a, b, t) => { const o = {}; for (const k in a) o[k] = k === 'f' || k === 'u' ? exp(mix(log(a[k]), log(b[k]), t)) : mix(a[k], b[k], t); return o };
  const chain = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const n = k[i + 1]; return n ? shot(k[i][1], n[1], ramp(p, k[i][0], n[0])) : k[i][1] };

  const slow = k => k - .8 * sin(2 * PI * k) / (2 * PI);      /* 走到新月、上弦、滿月、下弦時慢下來 */
  const STEP = 360 / 29.5;                                    /* 月球一天和太陽拉開幾度 */
  function world(p) {
    const k = clamp((p - .185) / .08, -1, 3), day = clamp((p - .52) / .065) * 5, eve = Math.floor(day) + ramp(day % 1, .1, .9);
    const th = p < .425 ? 90 * slow(k) : key(p, [.425, 270], [.51, 360 + 90 - 5 * STEP], [.60, 450], [.62, 697], [.735, 722], [.765, 720], [.845, 720], [.885, 872], [.985, 893]);
    const RO = key(p, [.10, 5], [.16, 3.62], [.60, 3.62], [.635, 2.2], [.735, 2.2], [.77, 5.4], [.845, 5.4], [.885, 3.4]), RM = key(p, [.10, .27], [.16, .33], [.60, .33], [.63, .27]);
    const tilt = key(p, [.735, 0], [.77, 15.5], [.845, 15.5], [.88, 0]) * rad, psi = key(p, [.775, 180], [.835, 0], [.88, 0]) * rad, n = [sin(tilt) * cos(psi), sin(tilt) * sin(psi), cos(tilt)];
    /* 月球在傾斜的軌道面上：先走到方位 θ，再補上那裡的高度 */
    const c = cos(th * rad), s = sin(th * rad), z = -(n[0] * c + n[1] * s) / n[2], r = hypot(c, s, z), m = [c / r * RO, s / r * RO, z / r * RO];
    return { p, th, eve, RO, RM, n, m };
  }

  let g, me;
  function camera(p, w) {
    const s = chain(p, [.105, S.face], [.155, S.orbit], [.46, S.orbit], [.505, S.land], [.60, S.land], [.645, S.sun], [.735, S.sun], [.77, S.tilt], [.845, S.tilt], [.89, { ...S.red, a: 90 }]);
    s.e += 26 * (ramp(p, .845, .872) - ramp(p, .872, .89)); const ce = cos(s.e * rad), se = sin(s.e * rad), ca = cos(s.a * rad), sa = sin(s.a * rad), D = s.f / s.u;
    const r = [ca, sa, 0], u = [-sa * se, ca * se, ce], f = [-sa * ce, ca * ce, -se], T = w.m.map(v => v * s.t), C = T.map((v, i) => v - f[i] * D);
    return { ...s, D, r, u: u, px: s.u, fwd: f, C, at(P) { const v = P.map((x, i) => x - C[i]), dot = b => v[0] * b[0] + v[1] * b[1] + v[2] * b[2], z = dot(f); return [s.x + s.f * dot(r) / z, s.y - s.f * dot(u) / z, s.f / z] } };
  }
  const flat = [];
  function draw(p) {
    const w = world(p), c = camera(p, w), h = v => v / H, th = w.th * rad;
    const down = ramp(p, .463, .505), up = ramp(p, .605, .64), sky = down * (1 - up), on = p > .463 && p < .64;
    /* 月球的正面平常朝著地球；開場和結尾朝著鏡頭 */
    const face = key(p, [.115, -90], [.16, 180], [.86, 180], [.89, 360]) * rad, lock = Math.atan2(-w.m[1], -w.m[0]), fa = p < .16 ? key(p, [.115, -90 * rad], [.16, -180 * rad]) : p > .85 ? 0 : lock;
    /* 從臺灣看的月亮 */
    const see = ramp(p, .14, .165) * (1 - ramp(p, .455, .478));
    /* 黃昏的月亮：每一晚留一顆，正在走的那一顆從軌道上接過來 */
    const K = [], J = [], a0 = c.at(w.m), DX = S.dusk, rs = DX.r * (wide ? .083 : .073);
    for (let i = 0; i < 7; i++) {
      const cur = i === 6, d = cur ? w.eve : i, el = (90 - (5 - d) * STEP) * rad, land = cur ? ramp(p, .478, .512) : 1, x = mix(a0[0], DX.x + DX.r * cos(el), land), y = mix(a0[1], DX.y - DX.r * sin(el), land), r = cur ? mix(w.RM * a0[2], rs, land) : rs;
      const al = !on ? 0 : cur ? ramp(p, .463, .47) * (1 - ramp(p, .605, .622)) : i > w.eve + .02 || p < .51 ? 0 : .62 * (1 - ramp(p, .602, .618)), lx = mix(1, sin(el), land), lz = mix(0, -cos(el), land), l = hypot(lx, lz), q = (el - PI / 2) * land;
      K.push(h(x), 1 - h(y), h(r), al); J.push(lx / l, lz / l, cos(q), sin(q));
    }
    const Zx = ramp(p, .62, .66) * (1 - ramp(p, .85, .875)), ts = .23 / (w.RO - 1), te = .27 / w.RO, moonOn = p > .47 && p < .625 ? 0 : 1;
    const spin = (key(p, [0, 60], [.46, 330], [.505, 90], [.60, 90], [.645, 20], [.735, 50], [.89, 90]) - 121) * rad;
    if (!g) return;
    g.set({ V: [h(c.x), 1 - h(c.y), h(c.f), key(p, [0, 1.5], [.10, 1.5], [.16, 1.6], [.86, 1.6], [.90, 1.5])], C: c.C, B: [...c.r, ...c.u, ...c.fwd], M: [...w.m, w.RM * moonOn + 1e-5], F: [cos(fa), sin(fa), 0], Q: w.n,
      O: [w.RO, .10 * ramp(p, .13, .165) * (1 - ramp(p, .46, .485)) + .12 * ramp(p, .74, .77) * (1 - ramp(p, .845, .87)), .55 * ramp(p, .13, .165) * (1 - ramp(p, .46, .485)), .6], P: [h(S.view.x), 1 - h(S.view.y), h(S.view.r), see], PL: [sin(th), 0, -cos(th)],
      E: [spin, p < .105 ? 0 : 1 - ramp(p, .885, .895), 1 - .9 * sky, 1], D: [sky, 1 - h(DX.y), mix(.06, .62, sky), h(DX.x)], Z: [Zx, ts, te, key(p, [.92, .10], [.975, .55])], G: [1 - ramp(p, .13, .16) + ramp(p, .87, .89), 0, 0, 0], K, J }).draw(0);
  }
  me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (!g) return; g.onload = () => me.redraw();
      g.texture('rough', craters(), { mip: true, wrap: true }); g.texture('earth', Solunar.asset('earth.webp'), { mip: true, wrap: true });
      /* 月面照片放進 1024 見方的畫布才能做縮圖（mipmap）；先墊一張放大一點的，邊緣縮小時才不會混進透明的黑 */
      const i = new Image(); i.onload = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1024; x.imageSmoothingQuality = 'high'; x.fillStyle = '#8c8a86'; x.fillRect(0, 0, 1024, 1024); x.drawImage(i, -24, -24, 1072, 1072); x.drawImage(i, 0, 0, 1024, 1024); g.texture('moon', c, { mip: true }) }; i.src = Solunar.asset('moon.webp');
    },
    frame(p) { cap(p); if (pin.clientWidth !== W || pin.clientHeight !== H) measure(); draw(p) }
  });
});
