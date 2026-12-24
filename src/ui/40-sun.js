/* 太陽：一座不存在的儀器。圓盤是地平面，玻璃罩是天空，正中央立一根竿子。捲動就是時間：太陽在哪裡、影子多長，全部由進度 p 算出來。
   座標：x 向東、y 向北、z 向上，玻璃罩的半徑是 1。鏡頭從東邊往西看，所以南在左、北在右，和課本、模擬器的天球圖一樣。
   φ 是緯度，δ 是太陽赤緯，H 是時角（正午 0°，往西為正），角度都用度。 */
Solunar.add(() => {
  const el = document.querySelector('.sun'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { sin, cos, tan, acos, atan2, hypot, sqrt, abs, min, max, sign, PI } = Math, rad = PI / 180;
  const RP = 1.1, TH = .055, RS = .95, HP = .42, RR = .0135, SR = .047, EPS = 23.5, D = 6;       /* 圓盤半徑與厚度、太陽走的半徑、竿子的高與半徑、太陽的半徑、黃赤交角、鏡頭距離 */

  const FRAG = `
uniform vec4 V,W[3];uniform vec3 C,X,Y,Z,S,A,Q,K,B,len;uniform float night,css,day,tau;
const float RP=${RP.toFixed(4)},TH=${TH.toFixed(4)},RS=${RS.toFixed(4)},HP=${HP.toFixed(4)},RR=${RR.toFixed(4)},SR=${SR.toFixed(4)},PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
/* 攝影棚的柔光箱：中心在 c 方向，a 是它的橫向，s 是半寬與半高，k 是邊緣有多軟 */
float box(vec3 r,vec3 c,vec3 a,vec2 s,float k){vec3 b=cross(c,a);float z=dot(r,c);if(z<=0.)return 0.;vec2 u=abs(vec2(dot(r,a),dot(r,b))/z);return smoothstep(s.x+k,s.x-k,u.x)*smoothstep(s.y+k,s.y-k,u.y);}
/* 同心圓髮絲紋的金屬：每一道細紋把光往徑向攤開，所以亮的地方是一把穿過圓心的扇子 */
float fan(vec3 l,vec3 v,vec3 t,float s){float h=dot(l+v,t)/s;return exp(-h*h);}
/* 陽光被竿子擋掉多少：從盤面上的 P 往太陽看，竿子離視線多近；越遠的地方，半影越寬 */
float shade(vec3 P,vec3 l){
  vec2 a=l.xy;float m=dot(a,a),t=m>1e-6?clamp(-dot(P.xy,a)/m,0.,max(0.,HP-P.z)/max(l.z,1e-4)):0.;
  float z=P.z+l.z*t,q=length(P.xy+a*t)-RR+max(0.,z-HP);return smoothstep(-1.,1.,(q+.001)/(.0035+t*.021));}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;float px=1./(V.z*R.y),lw=R.y/css;vec3 d=normalize(Z+X*p.x+Y*p.y),v=-d;
  vec3 bg=pow(B,vec3(2.2)),c=bg,gold=mix(vec3(.86,.44,.02),vec3(1.,.62,.16),night);
  float b=dot(C,d),k=dot(C,C),m=sqrt(max(0.,k-b*b)),h=1.-m*m;
  float t0=d.z<-1e-4?-C.z/d.z:1e4,t1=d.z<-1e-4?(-TH-C.z)/d.z:1e4;vec3 G=C+d*t0;vec2 G1=(C+d*t1).xy;float r=length(G.xy),r1=length(G1);
  vec3 n=vec3(G.xy/max(r,1e-4),0.),tg=vec3(-n.y,n.x,0.);
  float w=t0*px*length(n-vec3(0.,0.,1.)*dot(n,d)/d.z);
  vec3 sunc=mix(vec3(1.,.50,.20),vec3(1.,.93,.82),smoothstep(.02,.55,S.z));
  if(t0<1e3){
    /* 圓盤底下的影子 */
    float o=max(0.,length((C+d*((-TH-.03-C.z)/d.z)).xy-vec2(0.,0.))-RP);
    float sh=(.34*exp(-o*22.)+.16*exp(-o*5.))*smoothstep(1.,.1,o);c*=1.-sh*(1.-night);
    /* 圓盤：上面、倒角、側面 */
    vec2 e=G1-G.xy;float s=clamp(-dot(G.xy,e)/max(dot(e,e),1e-8),0.,1.),rm=length(G.xy+e*s),all=sat(.5+(RP-rm)/w),top=sat(.5+(RP-r)/w);
    if(all>0.){
      float g=.5+.5*fan(K,v,tg,.42),g2=fan(normalize(vec3(-K.y,K.x,K.z)),v,tg,.16),grain=noise(vec2(r*260.,atan(n.y,n.x)*3.))-.5;
      vec3 alb=mix(vec3(.80,.82,.845),vec3(.030,.034,.040),night);
      float amb=mix(.62+.42*g+.10*g2,.40+2.3*(g-.5)+1.5*g2,night)*(1.+grain*.05);
      vec3 col=alb*amb;
      /* 陽光 */
      float vis=shade(G,S),lit=day*(.42+.58*sat(S.z));vec3 hh=normalize(normalize(S*RS-G)+v);
      float ward=exp(-(pow(dot(hh,tg)/.10,2.)+pow(dot(hh,n)/.40,2.))/max(.05,hh.z*hh.z));
      col*=mix(vec3(1.),mix(vec3(.60),vec3(1.06),vis)*mix(vec3(1.),sunc,.35),day*(1.-night));
      col+=night*sunc*lit*vis*(.055+.35*ward);
      col+=(1.-night)*sunc*lit*vis*ward*.16;
      float pool=.02/(.02+dot(S*RS-G,S*RS-G));col+=day*gold*pool*mix(.10,.35,night);
      /* 玻璃罩的溝、刻度、十字線 */
      float an=atan(n.y,n.x),wt=t0*px*length(tg-vec3(0.,0.,1.)*dot(tg,d)/d.z),step5=PI/36.,near=abs(mod(an+step5*.5,step5)-step5*.5)*r,mj=abs(mod(an+PI/4.,PI/2.)-PI/4.)*r;
      float tick=smoothstep(1.,0.,(near-.0022)/wt)*step(1.035,r)*step(r,1.062)*.5,tm=smoothstep(1.,0.,(mj-.0035)/wt)*step(1.03,r)*step(r,1.075);
      float cross_=smoothstep(1.,0.,(min(abs(G.x),abs(G.y))-.0016)/wt)*step(r,.97)*.35;
      vec3 ink=mix(vec3(.18,.20,.23),vec3(.55,.60,.66),night);col=mix(col,ink,max(max(tick,tm),cross_));
      col=mix(col,ink*mix(1.,.5,night),sat(1.-abs(r-1.)/(.006+w))*.6);
      /* 倒角 */
      float ch=smoothstep(RP-.014-w,RP-.014+w,r);vec3 cn=normalize(n+vec3(0.,0.,1.)),cr=reflect(d,cn);
      float cl=.25+.75*box(cr,normalize(vec3(.1,-.2,1.)),vec3(1.,0.,0.),vec2(1.4,1.4),.6);
      col=mix(col,mix(vec3(.75)+.35*cl,vec3(.10)+.8*cl*vec3(.9,.95,1.),night),ch*.9);
      /* 側面 */
      vec3 sr=reflect(d,n);float sl=mix(.32+.5*smoothstep(-.6,.7,dot(sr.xy,K.xy))+.2*fan(K,v,tg,.2),.02+.16*fan(K,v,tg,.3),night);
      col=mix(vec3(.96,.98,1.)*sl,col,top);
      c=mix(c,min(col,1.),all);
    }
  }
  /* 太陽走過的路：玻璃裡的細線。先畫後半圈，再畫前半圈 */
  float hs=RS*RS-m*m,aa=1.2*px*k;vec3 line1=vec3(0.),line2=vec3(0.);float a1=0.,a2=0.;
  if(hs>0.)for(int j=0;j<2;j++){
    float t=-b+(j==0?1.:-1.)*sqrt(hs);vec3 y=(C+d*t)/RS;if(y.z<-.02)continue;float nd=max(abs(dot(y,d)),.09),up=smoothstep(-.004,.004,y.z);
    float al=0.;vec3 cl=vec3(0.);
    for(int i=0;i<3;i++){
      vec4 z=W[i];float f=dot(y,A)-z.x,g=t*px*length(A-y*dot(A,d)/(dot(y,d)<0.?-nd:nd))/RS,u=abs(f)/g/lw;
      float hx=atan(-y.x,dot(y,Q)),a=mod(z.z-hx,2.*PI),on=step(a,len[i])*exp(-a/tau)*z.w;
      float thin=1.-smoothstep(.35,1.15,u),fat=1.-smoothstep(.75,1.55,u);
      vec3 old=mix(vec3(.50,.42,.30),vec3(.42,.36,.27),night);
      float x=max(thin*z.y,fat*on);if(x>al){cl=mix(old,gold*mix(1.,1.6,night),sat(on*1.5));}al=max(al,x);
      cl+=night*gold*on*.10*exp(-u*.35);
    }
    if(j==0){a1=al*up;line1=cl*up;}else{a2=al*up;line2=cl*up;}
  }
  /* 玻璃罩 */
  float in1=0.,in2=0.;vec3 gl1=vec3(0.),gl2=vec3(0.);float F=0.;
  if(h>0.){
    float sq=sqrt(h);vec3 N1=C+d*(-b-sq),N2=C+d*(-b+sq);float ct=sq,ed=sat(.5+(1.-m)/(px*sqrt(k)));
    F=.04+.96*pow(1.-ct,5.);in1=smoothstep(-.004,.004,N1.z)*ed;in2=smoothstep(-.004,.004,N2.z)*ed;
    vec3 r1_=reflect(d,N1),r2_=reflect(d,N2),lc=normalize(vec3(.45,-.75,.62)),la=normalize(cross(vec3(0.,0.,1.),lc));
    vec3 rc=normalize(vec3(.25,.95,.35)),ra=normalize(cross(vec3(0.,0.,1.),rc));
    float e1=1.5*box(r1_,lc,la,vec2(.30,.42),.05)+1.1*box(r1_,rc,ra,vec2(.10,.9),.05),e2=.8*box(r2_,lc,la,vec2(.30,.42),.05);
    gl1=vec3(.9,.95,1.)*e1;gl2=vec3(.9,.95,1.)*e2;
  }
  vec3 tint=mix(vec3(.55,.62,.70),vec3(1.),night);float dark=mix(.55,0.,night)*pow(1.-sqrt(max(h,0.)),2.6);
  c=mix(c,c*tint,dark*in2);c+=in2*(gl2*.10+vec3(.75,.85,1.)*F*.22)*mix(.25,1.,night);
  c=mix(c,line1,a1)+night*line1*(1.-a1)*0.;
  /* 太陽與竿子，遠的先畫 */
  vec3 sp=S*RS;float ts=dot(sp-C,d),ds=length(C+d*ts-sp),as=sat(.5+(SR-ds)/(ts*px));vec3 hit=C+d*(ts-sqrt(max(0.,SR*SR-ds*ds)));
  as*=smoothstep(-.002,.004,hit.z);float lim=ds/SR;vec3 ball=mix(mix(vec3(1.,.80,.30),vec3(1.,.93,.66),night)*1.1,mix(vec3(.95,.50,.02),vec3(1.,.62,.12),night),smoothstep(.2,1.,lim));
  vec3 u3=cross(d,vec3(0.,0.,1.));float ul=length(u3);u3/=ul;float off=dot(C,u3);vec3 ax=cross(u3,d);     /* 視線到竿子（z 軸）的最短距離 */
  float zt=clamp((dot(C,ax)*-1.)/ax.z*-1.,0.,1.);
  vec3 w0=C;float dd=d.z,e0=dot(d,w0),f0=w0.z,den=1.-dd*dd,sc=(dd*f0-e0)/den,tc=clamp(f0+dd*sc,0.,HP);sc=tc*dd-e0;vec3 cp=C+d*sc-vec3(0.,0.,tc);float dp=length(cp),ap=sat(.5+(RR-dp)/(sc*px));
  float sd=dot(cp,X)/RR,pl=mix(.05+.32*smoothstep(-1.,-.1,sd)*smoothstep(.5,-.1,sd)+.10*smoothstep(.55,.9,sd),.10+.75*smoothstep(-.9,-.2,sd)*smoothstep(.5,-.2,sd)+.25*smoothstep(.5,.9,sd),night);
  vec3 pc=vec3(.95,.98,1.)*pl+sunc*day*mix(.10,.45,night)*pow(sat(dot(normalize(cp+v*sqrt(max(0.,RR*RR-dp*dp))),S)),2.);
  if(ts>sc){c=mix(c,ball,as);c=mix(c,pc,ap);}else{c=mix(c,pc,ap);c=mix(c,ball,as);}
  /* 前面的玻璃與前半圈的路 */
  c=mix(c,c*tint,dark*in1);c+=in1*(gl1*.12+vec3(.75,.85,1.)*F*.28)*mix(.25,1.,night);
  c=mix(c,line2,a2);if(ts<-b)c=mix(c,ball,as);
  /* 太陽的光暈 */
  float s1=max(0.,ds-SR*.6),gl=day*(.42*exp(-s1*26.)+.16*exp(-s1*8.)+.05*exp(-s1*3.))*smoothstep(1.1,.2,ds);
  c=mix(c*mix(vec3(1.),vec3(1.,.80,.42),gl*1.6),c+gold*gl*1.5,night);
  c=mix(min(c,1.),1.-exp(-c*1.25),night);c=pow(max(c,0.),vec3(1./2.2));
  float mk=sat(length(c-B)*60.);c+=(hash(gl_FragCoord.xy)-.5)/200.*mk;
  gl_FragColor=vec4(c,1.);}`;

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; if (!n) return v; const t = ramp(p, a, n[0]); return Array.isArray(v) ? v.map((x, j) => mix(x, n[1][j], t)) : mix(v, n[1], t) };

  const dir = (f, d, H) => [-cos(d * rad) * sin(H * rad), cos(f * rad) * sin(d * rad) - sin(f * rad) * cos(d * rad) * cos(H * rad), sin(f * rad) * sin(d * rad) + cos(f * rad) * cos(d * rad) * cos(H * rad)];
  const half = (f, d) => { const c = -tan(f * rad) * tan(d * rad); return c <= -1 ? 180 : c >= 1 ? 0 : acos(c) / rad };      /* 半個白天是幾度時角 */
  const DAYS = [[.122, .328, 0], [.332, .528, EPS], [.532, .708, -EPS]];      /* 三天的起迄與赤緯：春秋分、夏至、冬至 */
  const NOON = .772, POLAR = .885;

  /* 進度 p 時的天空 */
  function sky(p, run) {
    const f = key(p, [.70, 25], [.735, 23.5], [.845, 23.5], [.90, 75]);
    let d = 0, H = -120, gold = [0, 0, 0], n = -1;
    const noon = v => sign(v) * Math.pow(abs(v), 2.5);        /* 正午前後慢下來，看得清楚角度 */
    DAYS.forEach(([a, b, dec], i) => { if (p >= a && p < b) { n = i; d = dec; H = half(f, dec) * noon(((p - a) / (b - a) * 2 - 1) * 1.07) } gold[i] = ramp(p, a, a + .008) * (1 - ramp(p, b, b + .03)) });
    let tau = 1e3;
    if (p >= DAYS[2][1]) { d = EPS; n = 3; const x = clamp((p - POLAR) / (1 - POLAR)); H = p < NOON ? half(f, d) * noon(clamp((p - .708) / (NOON - .708)) * 1.07 - 1.07) : 330 * (1 - cos(x * PI / 2)) + run; gold[1] = ramp(p, .708, .716); tau = key(p, [.86, 60], [.93, 2.4]) }
    const pale = [ramp(p, .32, .35), ramp(p, .52, .55), ramp(p, .70, .73)], h1 = half(f, d);
    const len = [0, 1, 2].map(i => n === i || (n === 3 && i === 1) ? (f > 66.5 ? 360 : H + h1 + 1) : 360);
    return { p, f, d, H, n, gold, pale, tau, len, S: dir(f, d, H), az: key(p, [0, 128], [.12, 124], [.225, 110], [.62, 106], [.78, 108], [.90, 112], [1, 104]), e: key(p, [0, 13], [.12, 18], [.225, 15], [.43, 16], [.68, 18], [.775, 73], [.845, 73], [.905, 23], [1, 21]) };
  }

  const pin = el.querySelector('.pin'), safe = el.querySelector('.safe'), hud = el.querySelector('.sun-hud'), beats = [...el.querySelectorAll('.beat')], cap = Solunar.captions(el), place = el.querySelector('.sun-place');
  const g_ = k => hud.querySelector(`[data-g=${k}]`), ang = g_('angle'), names = [...g_('names').children], terms = [...g_('terms').children];
  let W = 0, H = 0, BAR = 48, wide = false, big = 1, top = 0, right = 0, g, B = [1, 1, 1], night = 0;
  function measure() { W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; big = W >= 960 ? 1.4 : 1; top = min(...beats.map(b => b.offsetTop)); right = max(...beats.map(b => b.offsetLeft + b.offsetWidth)) }
  function colors() { const m = Solunar.css('--bg').match(/^#(\w\w?)(\w\w?)(\w\w?)$/); B = m ? m.slice(1).map(x => parseInt(x.length < 2 ? x + x : x, 16) / 255) : [1, 1, 1]; night = B[0] < .5 ? 1 : 0 }

  /* 取景：圓盤、玻璃罩和四周的字剛好放進字幕讓出來的地方 */
  function view(s) {
    const a = s.az * rad, e = s.e * rad, X = [-cos(a), sin(a), 0], Y = [-sin(e) * sin(a), -sin(e) * cos(a), cos(e)], Z = [-cos(e) * sin(a), -cos(e) * cos(a), -sin(e)], C = Z.map(v => -v * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const at1 = P => { const q = P.map((v, i) => v - C[i]), z = dot(q, Z); return [D * dot(q, X) / z, D * dot(q, Y) / z] };
    const rho = D / sqrt(D * D - 1); let x1 = 0, y0 = 0, y1 = rho; for (let i = 0; i < 24; i++) { const t = i * PI / 12, P = [RP * cos(t), RP * sin(t)]; const u = at1([...P, 0]), l = at1([...P, -TH]); x1 = max(x1, abs(u[0]), abs(l[0])); y0 = min(y0, l[1]); y1 = max(y1, u[1]) }
    const x = wide ? [right - 60, W - 30] : [0, W], y = wide ? [BAR + 10, H - 20] : [BAR + 50, top - 6], m = 27 * big, mt = 44 * big, mb = 30 * big;
    const uw = (x[1] - x[0] - 2 * m) / 2 / x1, uh = (y[1] - y[0] - mt - mb) / (y1 - y0), u = Math.pow(Math.pow(uw, -14) + Math.pow(uh, -14), -1 / 14);
    const ox = (x[0] + x[1]) / 2, oy = (y[0] + mt + y[1] - mb) / 2 + u * (y1 + y0) / 2;
    return { u, ox, oy, C, X, Y, Z, rho: rho * u, at: P => { const [a, b] = at1(P); return [ox + a * u, oy - b * u] } };
  }

  const set = (e, o) => { for (const k in o) e.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]) }, show = (e, v) => { v = v.toFixed(3); if (e.style.opacity !== v) e.style.opacity = v }, path = (a, z = '') => 'M' + a.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + z;
  function paint(s, v) {
    /* 方位：排在圓盤外緣再往外一點 */
    show(g_('names'), 1); [[1, 0], [0, -1], [-1, 0], [0, 1]].forEach(([x, y], i) => { const q = v.at([x * RP, y * RP, 0]), dx = q[0] - v.ox, dy = q[1] - v.oy, r = 15 * big, l = hypot(dx, dy * 1.4) || 1; set(names[i], { x: q[0] + dx / l * r, y: q[1] + dy * 1.4 / l * r + (dy > 0 ? 4 : 0) }) });
    /* 正午的仰角 */
    const n = s.n < 0 || s.n > 2 ? null : s.n, d = n === null ? 0 : DAYS[n][2], on = n === null ? 0 : 1 - ramp(abs(s.H), 9, 22); show(ang, on);
    if (on) {
      const alt = 90 - abs(s.f - d), P = (r, a) => v.at([0, -r * cos(a * rad), r * sin(a * rad)]), arc = Array.from({ length: 25 }, (_, i) => P(.5, alt * i / 24)), o = v.at([0, 0, 0]);
      const [fill, line, bow, deg] = ang.children; set(fill, { d: path([o, ...arc], 'Z') }); set(line, { d: path([P(RP, 0), o, P(RS - SR * 1.6, alt)]) }); set(bow, { d: path(arc) }); const q = P(.72, alt * .5); set(deg, { x: q[0], y: q[1] }); deg.textContent = (Math.round(alt * 10) / 10) + '°';
    }
    /* 節氣名：排在玻璃罩外面，對著那條路的最高點 */
    show(g_('terms'), 1); DAYS.forEach(([a, b, d], i) => {
      const q = v.at(dir(s.f, d, 0).map(x => x * RS)), t = atan2(v.oy - q[1], q[0] - v.ox), r = v.rho + 12, x = v.ox + r * cos(t), y = v.oy - r * sin(t), [u, w] = terms[i].children, on = ramp(s.p, a + .02, a + .05) * (1 - ramp(s.p, .72, .745)), side = clamp((-cos(t) - .06) / .25);
      show(terms[i], on); const lx = x - side * 4, w1 = [5, 2, 2][i] * 14.4 * (big > 1 ? 1.18 : 1); set(u, { x: lx - side * w1 / 2, y: y - 17 - (1 - side) * 4 }); set(w, { x: lx - side * w1 / 2, y: y + 1 - (1 - side) * 4 });
    });
    const t = s.f > 24.9 ? '臺北 25°' : s.f < 23.6 ? '嘉義 23.5°' : `北緯 ${s.f.toFixed(1)}°`, b = place.firstElementChild; if (b.textContent !== t) b.textContent = t; show(place, ramp(s.p, .12, .15));
  }

  let run = 0; const me = Solunar.scene(el, {
    start() { colors(); document.fonts.ready.then(() => { W = 0; me.redraw() }); g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (g) g.onload = () => me.redraw() },
    frame(p, t, dt) {
      cap(p); if (pin.clientWidth !== W || pin.clientHeight !== H) measure();
      const s = sky(p, run), v = view(s); paint(s, v); if (!g) return;
      const k = key(p, [0, -40], [.12, 60], [.5, 70], [1, 60]) * rad;
      g.set({ V: [v.ox / H, 1 - v.oy / H, v.u * D / H, D], C: v.C, X: v.X, Y: v.Y, Z: v.Z, S: s.S, A: [0, cos(s.f * rad), sin(s.f * rad)], Q: [0, -sin(s.f * rad), cos(s.f * rad)], K: [cos(k) * .8, -sin(k) * .8, .6], B, night, css: H, day: ramp(s.S[2], -.03, .10), tau: s.tau, len: s.len.map(x => x * rad),
        W: [0, 1, 2].flatMap(i => [sin(DAYS[i][2] * rad), s.pale[i], s.H * rad, s.gold[i]]) }).draw(t, dt);
    }
  });
  Solunar.theme(() => { colors(); me?.redraw() });
});
