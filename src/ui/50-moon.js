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
