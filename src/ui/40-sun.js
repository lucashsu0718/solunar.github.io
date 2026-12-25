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
  t0=d.z<0.?-C.z/d.z:1e4;bool down=t0<12.;      /* 圓盤和它的影子都在 12 以內；再遠就接近水平線，算出來的像素大小沒有意義 */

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
  function sky(p) {
    const f = key(p, [.682, 25], [.72, 23.5], [.838, 23.5], [.895, 75]), slow = v => sign(v) * pow(max(0, (abs(v) - .2) / .8), 1.5);        /* slow：正午停一下，看得清楚角度和影子 */
    let d = 0, H = -120, n = -1, tau = 1e3; const gold = [0, 0, 0];
    DAYS.forEach(([a, b, dec], i) => { if (p >= a && p < b) { n = i; d = dec; H = half(f, dec) * slow(((p - a) / (b - a) * 2 - 1) * 1.07) } gold[i] = ramp(p, a, a + .008) * (1 - ramp(p, b, b + .025)) });
    if (p >= DAYS[2][1]) { d = EPS; n = 3; const x = clamp((p - POLAR) / (1 - POLAR)); H = p < NOON ? half(f, d) * slow(clamp((p - DAWN) / (NOON - DAWN)) * 1.07 - 1.07) : 330 * (1 - cos(x * PI / 2)); gold[1] = ramp(p, DAWN, DAWN + .008); tau = key(p, [.85, 60], [.92, 5]) }
    return { p, f, d, H, n, gold, tau, pale: DAYS.map((x, i) => ramp(p, x[1] - .008, x[1] + .02) * (i === 1 ? 1 : 1 - ramp(p, .84, .87))), len: [0, 1, 2].map(i => n === i || (n === 3 && i === 1) ? (f > 66.5 ? 360 : H + half(f, d) + 1) : 360), S: dir(f, d, H),
      mark: DAYS.map(([a, b]) => ramp(p, (a + b) / 2 - .008, (a + b) / 2 + .012) * (1 - ramp(p, .682, .71))),
      az: key(p, [0, 38], [.08, 46], [.155, 68], [.218, 70], [.606, 72], [.905, 72], [1, 69]), e: key(p, [0, 15], [.12, 23], [.218, 26], [.66, 26], [.755, 62], [.838, 62], [.905, 11], [1, 9.5]) };
  }

  const pin = el.querySelector('.pin'), hud = el.querySelector('.sun-hud'), beats = [...el.querySelectorAll('.beat')], read = el.querySelector('.sun-high'), where = el.querySelector('.sun-where'), height = [...read.children], place = [...where.children];
  const part = k => hud.querySelector(`[data-g=${k}]`), ang = part('angle'), names = [...part('names').children], terms = [...part('terms').children];
  /* 字幕和 Solunar.captions 一樣從下面浮上來，但是離開時留在原地淡出，小螢幕上才不會碰到「東」 */
  const subs = beats.map(e => { const [a, z] = e.dataset.at.split(' ').map(Number); return { e, a, z, w: min(.045, (z - a) * .28) } });
  const cap = p => subs.forEach(c => { const i = c.a <= 0 ? 1 : ramp(p, c.a, c.a + c.w), v = +(i * (c.z >= 1 ? 1 : 1 - ramp(p, c.z - c.w, c.z))).toFixed(3); if (v === c.on) return; c.on = v; c.e.style.opacity = v; c.e.style.transform = `translate3d(0,${((1 - i) * 34).toFixed(1)}px,0)`; c.e.style.visibility = v < .01 ? 'hidden' : 'visible' });
  let W = 0, H = 0, BAR = 48, wide = false, big = 1, top = 0, right = 0, roof = 0, g, B = [1, 1, 1], night = 0;
  function measure() { W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; big = W >= 960 ? 1.4 : 1; top = min(...beats.map(b => b.offsetTop)); right = max(...beats.map(b => b.offsetLeft + b.offsetWidth));
    say(place[1], '北緯 23.5°'); roof = wide && (right - 60 + W - 30) / 2 + 45 * big > where.offsetLeft - 16 ? where.offsetTop + where.offsetHeight + 53 * big - BAR - 10 : 0 }      /* roof：「夏至」就在玻璃罩頂上，右上角的讀數如果也在那裡，玻璃罩要往下讓多少 */
  function colors() { const m = Solunar.css('--bg').match(/^#(\w\w?)(\w\w?)(\w\w?)$/); B = m ? m.slice(1).map(x => parseInt(x.length < 2 ? x + x : x, 16) / 255) : [1, 1, 1]; night = B[0] < .5 ? 1 : 0 }

  /* 取景：圓盤、玻璃罩和四周的字剛好放進字幕讓出來的地方 */
  function view(s) {
    const a = s.az * rad, e = s.e * rad, X = [-cos(a), sin(a), 0], Y = [-sin(e) * sin(a), -sin(e) * cos(a), cos(e)], Z = [-cos(e) * sin(a), -cos(e) * cos(a), -sin(e)], C = Z.map(v => -v * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const at1 = P => { const q = P.map((v, i) => v - C[i]), z = dot(q, Z); return [D * dot(q, X) / z, D * dot(q, Y) / z] };
    const rho = D / sqrt(D * D - 1); let x1 = 0, y0 = 0, y1 = rho; for (let i = 0; i < 24; i++) { const t = i * PI / 12, P = [RP * cos(t), RP * sin(t)], u = at1([...P, 0]), l = at1([...P, -TH]); x1 = max(x1, abs(u[0]), abs(l[0])); y0 = min(y0, l[1]); y1 = max(y1, u[1]) }
    /* 東南西北：沿著圓盤邊緣的法線往外退 r 個像素，字不會壓到圓盤；往下退的還要讓開圓盤的厚度。
       字也不能壓在玻璃罩的輪廓上：靠近輪廓時就沿著半徑推到外面，最少離 3 像素；t 是離輪廓多遠，比 −1 更裡面的（隔著玻璃看到的）留在原地；從高處俯看時玻璃罩的後緣很擠，−3 以外的都推出去 */
    const rim = (t, z = 0) => at1([RP * sin(t * rad), RP * cos(t * rad), z]), hw = 8.5 * big;
    const tags = [90, 180, 270, 0].map(t => { const q = rim(t), a = rim(t - 2), b = rim(t + 2); let nx = a[1] - b[1], ny = b[0] - a[0]; const l = hypot(nx, ny) * (q[0] * nx + q[1] * ny < 0 ? -1 : 1); nx /= l; ny /= l; const r = 7 * big + hw * (abs(nx) + abs(ny)); return [q[0], ny < 0 ? mix(q[1], rim(t, -TH)[1], -ny) : q[1], nx * r, ny * r] });
    const spot = ([a, b, c, d], u) => { const x = a * u + c, y = b * u + d, l = hypot(x, y), m = hw * (abs(x) + abs(y)) / l + 3 * big, t = (l - rho * u) / m, k = y > 0 && t < 1 ? (rho * u + m * mix(t, 1, ramp(t + 2 * ramp(s.e, 45, 60), -1.15, -.85))) / l : 1; return [x * k, y * k] };
    /* 左右各要留多寬：圓盤離邊 20 像素，和字幕對齊；字離邊至少 13 像素。留白和大小互相影響，算三次就穩定了 */
    const x = wide ? [right - 60, W - 30] : [0, W], y = wide ? [BAR + 10, H - 20] : [BAR + 96, top - 6], edge = wide ? 0 : 13, mt = max(roof, (52 + (wide ? 36 * ramp(s.e, 30, 60) : 0)) * big), mb = 30 * big, uh = (y[1] - y[0] - mt - mb) / (y1 - y0); let u = uh, pl = 20, pr = 20;
    for (let i = 0; i < 3; i++) { const uw = (x[1] - x[0] - pl - pr) / 2 / x1; u = pow(pow(uw, -14) + pow(uh, -14), -1 / 14); pl = pr = 20; for (const g of tags) { const n = spot(g, u)[0]; pr = max(pr, n + hw + edge - x1 * u); pl = max(pl, hw + edge - n - x1 * u) } }
    const l = x[0] + pl + x1 * u, r = x[1] - pr - x1 * u, ox = l < r ? clamp((x[0] + x[1]) / 2, l, r) : (l + r) / 2, oy = (y[0] + mt + y[1] - mb) / 2 + u * (y1 + y0) / 2;
    return { u, ox, oy, C, X, Y, Z, tags: tags.map(g => { const [x, y] = spot(g, u); return [ox + x, oy - y] }), rho: rho * u, at: P => { const [a, b] = at1(P); return [ox + a * u, oy - b * u] } };
  }

  const say = (e, t) => { if (e.textContent !== t) e.textContent = t }, set = (e, o) => { for (const k in o) e.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]) }, show = (e, v) => { v = v.toFixed(3); if (e.style.opacity !== v) e.style.opacity = v }, path = (a, z = '') => 'M' + a.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + z;
  function paint(s, v) {
    show(part('names'), 1); v.tags.forEach(([x, y], i) => set(names[i], { x, y }));
    /* 仰角：從盤面往上量到太陽。正午量的是那一天最高的位置；永晝時跟著太陽繞一圈，看得到它從來沒有降到 0 */
    const alt = Math.asin(clamp(s.S[2], -1, 1)) / rad, peak = 90 - abs(s.f - s.d), polar = ramp(s.p, .895, .915), side = abs(s.S[0] * cos(s.az * rad) - s.S[1] * sin(s.az * rad)) / (hypot(s.S[0], s.S[1]) || 1), seen = max(polar * ramp(side, .1, .4), s.n < 0 ? 0 : (1 - ramp(abs(s.H), 7, 20)) * (1 - ramp(s.p, .83, .845))); show(ang, seen);
    if (seen) {
      const a = polar ? alt : peak, l = hypot(s.S[0], s.S[1]) || 1, w = polar ? [s.S[0] / l, s.S[1] / l] : [0, -1], P = (r, a) => v.at([r * cos(a * rad) * w[0], r * cos(a * rad) * w[1], r * sin(a * rad)]), arc = Array.from({ length: 25 }, (_, i) => P(.36, a * i / 24)), o = v.at([0, 0, 0]), [fill, line, bow] = ang.children;
      set(fill, { d: path([o, ...arc], 'Z') }); set(line, { d: path([P(.97, 0), o]) + path([P(a > 80 ? HP + .03 : 0, a), P(RS - SR * 1.7, a)]) }); set(bow, { d: path(arc) });
    }
    /* 節氣名與正午仰角：排在玻璃罩外面，對著那條路的最高點。正午那一刻數字放大 */
    show(part('terms'), 1); DAYS.forEach(([a, b, d], i) => {
      const q = v.at(dir(s.f, d, 0).map(x => x * RS)), t = atan2(v.oy - q[1], q[0] - v.ox), r = v.rho + 9 * big, side = clamp((-cos(t) - .06) / .25), [u, w] = terms[i].children;
      show(terms[i], ramp(s.p, a + .012, a + .04) * (1 - ramp(s.p, .663, .688)));
      const x = v.ox + r * cos(t), y = v.oy - r * sin(t); u.style.textAnchor = w.style.textAnchor = side > .5 ? 'end' : 'middle'; set(w, { x, y: y - 8 * big }); set(u, { x, y: y - 27 * big }); w.style.opacity = s.mark[i] > 0 || s.p > b ? 1 : 0;
    });
    /* 兩個讀數：太陽多高，和人在哪裡。太陽在走的時候，數字是「太陽仰角」，灰色、整數；快到正午就換成黑色的「正午仰角」，寫那一天真正的數字（65、88.5、41.5、90），兩種不會混在一起 */
    const noon = s.n >= 0 && alt > peak - 1.5; say(height[0], noon ? '正午仰角' : '太陽仰角'); say(height[1], (noon ? Math.round(peak * 2) / 2 : Math.round(alt)) + '°'); read.classList.toggle('sun-noon', noon); read.classList.toggle('sun-on', noon || s.f > 66.5); show(read, ramp(alt, -.5, 2.5));
    say(place[0], s.p < .69 ? '臺北' : s.p < .845 ? '嘉義' : s.f < 66.5 ? '往北走' : '北極圈內'); say(place[1], `北緯 ${s.p < .69 ? 25 : s.p < .845 ? 23.5 : Math.round(s.f)}°`); show(where, ramp(s.p, .10, .13));
  }

  /* 沒有 WebGL：同一個時刻、同一個鏡頭，改用 SVG 畫。只少了玻璃和金屬的光。沒有 JavaScript 時，看到的是 40-sun.html 裡事先畫好的一張 */
  const kit = {}; hud.querySelectorAll('.still [class]').forEach(e => kit[e.getAttribute('class').slice(4)] = e);
  function plain(s, v) {
    const ring = (r, z = 0) => Array.from({ length: 61 }, (_, i) => v.at([r * sin(i * 6 * rad), r * cos(i * 6 * rad), z])), a = s.az * rad, day = ramp(s.S[2], -.03, .10), sp = v.at(s.S.map(x => x * RS));
    const track = (d, h0, h1) => { const q = []; for (let i = 0; i <= 40; i++) { const P = dir(s.f, d, mix(h0, h1, i / 40)); if (P[2] > -.004) q.push(v.at(P.map(x => x * RS))) } return q.length > 1 ? path(q) : '' };
    set(kit.rim, { d: path(Array.from({ length: 61 }, (_, i) => { const x = sin(i * 6 * rad), y = cos(i * 6 * rad); return v.at([RP * x, RP * y, x * sin(a) + y * cos(a) > 0 ? -TH : 0]) }), 'Z') }); set(kit.top, { d: path(ring(RP), 'Z') });
    set(kit.axes, { d: path(ring(1), 'Z') + [[1, 0], [0, 1]].map(([x, y]) => path([v.at([RP * x, RP * y, 0]), v.at([-RP * x, -RP * y, 0])])).join('') });
    const l = hypot(s.S[0], s.S[1]) || 1, far = min(RP - .02, HP * l / max(s.S[2], .01)); set(kit.shade, { d: path([v.at([0, 0, 0]), v.at([-s.S[0] / l * far, -s.S[1] / l * far, 0])]), 'stroke-width': 2 * RR * v.u }); show(kit.shade, day);
    set(kit.old, { d: DAYS.map((x, i) => s.pale[i] > .02 ? track(x[2], -half(s.f, x[2]), half(s.f, x[2])) : '').join('') }); const h = half(s.f, s.d); set(kit.now, { d: s.n < 0 ? '' : track(s.d, h > 179 ? s.H - 360 : -h, s.H) });
    set(kit.pole, { d: path([v.at([0, 0, 0]), v.at([0, 0, HP])]), 'stroke-width': 2 * RR * v.u }); for (const k of ['halo', 'ball']) { set(kit[k], { cx: sp[0], cy: sp[1], r: SR * v.u * (k === 'halo' ? 3.4 : 1) }); show(kit[k], day) }
    const t = Array.from({ length: 41 }, (_, i) => [v.ox - v.rho * cos(i * 4.5 * rad), v.oy - v.rho * sin(i * 4.5 * rad)]); set(kit.dome, { d: path(t) });
  }

  const me = Solunar.scene(el, {
    start() { colors(); hud.removeAttribute('viewBox'); document.fonts.ready.then(() => { W = 0; me.redraw() }); g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (g) g.onload = () => me.redraw() },
    frame(p, t, dt) {
      cap(p); if (pin.clientWidth !== W || pin.clientHeight !== H) measure();
      const s = sky(p), v = view(s); paint(s, v); if (!g) return plain(s, v);
      const k = key(p, [0, -40], [.12, 60], [.5, 70], [1, 60]) * rad, f = s.f * rad;
      g.set({ V: [v.ox / H, 1 - v.oy / H, v.u * D / H, D], C: v.C, X: v.X, Y: v.Y, Z: v.Z, S: s.S, A: [0, cos(f), sin(f)], Q: [0, -sin(f), cos(f)], K: [cos(k) * .8, -sin(k) * .8, .6], B, night, css: H, day: ramp(s.S[2], -.03, .10), tau: s.tau, len: s.len.map(x => x * rad),
        at: DAYS.map(x => HP * tan((s.f - x[2]) * rad)), mark: s.mark, W: [0, 1, 2].flatMap(i => [sin(DAYS[i][2] * rad), s.pale[i], s.H * rad, s.gold[i]]) }).draw(t, dt);
    }
  });
  Solunar.theme(() => { colors(); me?.redraw() });
});
