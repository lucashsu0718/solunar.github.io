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
  const heat = T => key(T, [450, [0, 0, 0]], [800, [.035, .0012, 0]], [1100, [.20, .015, 0]], [1500, [.62, .11, .008]], [2000, [1.5, .46, .06]], [2500, [2.9, 1.3, .32]], [3000, [5.4, 3.3, 1.35]], [3400, [8, 5.6, 2.9]]);

  /* ---------- 底層：光譜、光、背景輻射 ---------- */
  const FRAG = `
uniform vec4 A[4],B[4],map;uniform vec3 star,glow;uniform float K,tone;
/* A：384 奈米的位置、每奈米幾像素、中心高度、半高　B：波長被拉長幾倍、亮度、暗線多深、完全散開時每奈米幾像素
   star：位置、亮度　map：整片天空的中心、半寬、濃淡　K：一個 CSS 像素有幾個畫布像素 */
float lobe(float x,float m,float s,float a,float b){float v=s*s+b*b;x-=m;return a*s/sqrt(v)*exp(-.5*x*x/v);}
/* 單色光的顏色，拆成幾個高斯函數。b 是模糊的程度（奈米）：光還沒散開時每個像素混著很多波長，所以是白的 */
vec3 hue(float l,float b){vec3 c=vec3(lobe(l,604.,24.,.60,b)+lobe(l,654.,37.,.72,b)+lobe(l,418.,17.,.16,b),lobe(l,534.,30.,.60,b)+lobe(l,566.,26.,.20,b),lobe(l,452.,24.,.90,b)+lobe(l,478.,20.,.24,b)+lobe(l,414.,16.,.26,b));return mix(c,vec3(dot(c,vec3(.36,.44,.2))),.10);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);
  return mix(mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y),mix(mix(hash(b),hash(b+vec2(1,0)),f.x),mix(hash(b+vec2(0,1)),hash(b+vec2(1,1)),f.x),f.y),f.z);}
void main(){
  vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K;vec3 c=vec3(0.);
  if(map.z>1.){                                        /* 整片天空攤成一個橢圓（摩爾魏特投影）；放得很大時就是充滿畫面的光 */
    vec2 m=(q-map.xy)/map.z;float y=m.y*2.,e=m.x*m.x+y*y;
    if(e<1.){float th=asin(y),la=asin(clamp((2.*th+sin(2.*th))/3.14159265,-1.,1.)),lo=3.14159265*m.x/max(cos(th),.001);vec3 n=vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la));
      float v=0.,f=3.1,u=map.z/3.14159;
      for(int i=0;i<7;i++){float d=u/f;if(d<1.)break;float w=(i<2?.42:i<4?.55:.72)*smoothstep(1.,2.4,d)*smoothstep(420.,120.,d);if(w>.004)v+=w*(n3(n*f+f*1.7)*2.-1.);f*=2.03;}
      float a=smoothstep(0.,1.,(1.-sqrt(e))*map.z*K*.5),t=clamp(.5+v*.62,0.,1.);
      c+=glow*(1.+.30*v)*a;
      if(tone>.002){vec3 g=mix(vec3(.004,.005,.007),vec3(.055,.050,.046),smoothstep(0.,.5,t));g=mix(g,vec3(.62,.40,.17),smoothstep(.45,1.,t));c+=g*tone*a;}}
  }
  for(int i=0;i<4;i++){vec4 a=A[i],b=B[i];if(b.y<.002)continue;float d=abs(q.y-a.z)-a.w;if(d>120.)continue;
    float s=max(a.y,.0015),l=384.+(q.x-a.x)/s,bl=1.35/s,w=sqrt(pow(1.0/s+.12,2.)+bl*bl*.3),dark=1.;
    for(int k=0;k<4;k++){float x=(l-(k==0?410.:k==1?434.:k==2?486.:656.)*b.x)/w;dark*=1.-b.z*(.93*exp(-.5*x*x)+.12*exp(-.04*x*x));}
    float e=d<0.?1.:exp(-d*d/3.6);
    if(e>.002)c+=hue(l,bl)*dark*b.y*b.w/s*e*(1.+.07*(noise(vec2(q.y*.9,float(i)*7.+.5))-.5))*(1.-.10*pow(clamp(1.+d/max(a.w,1.),0.,1.),2.));
    c+=hue(l,bl+46.)*b.y*b.w/s*.035*exp(-max(d,0.)/15.);}
  if(star.z>.002){vec2 o=abs(q-star.xy);float r=length(o);c+=vec3(1.,.96,.90)*star.z*(9.*exp(-r*r*.34)+.20*exp(-r/6.)+.030*exp(-r/30.)+.5*(exp(-o.x*1.5-o.y/15.)+exp(-o.y*1.5-o.x/15.)));}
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
attribute vec3 a;attribute vec4 b,d;uniform vec4 V,Y,G,H[4],J[4];uniform vec3 C;uniform mat3 M;uniform vec2 S,A;uniform float trail;varying vec4 uv;varying vec3 col;
/* V：C 在畫面上的位置、1 單位幾像素、鏡頭多遠　A：宇宙現在、和拖光尾端那時的大小　C：站在哪裡看　Y：字幕的範圍（右緣、上緣、漸層多寬）、尾巴亮度
   G：亮度、融化、主角拖光的亮度、星系的大小　H：主角的位置、大小、亮度　J：主角拖光的頭尾 */
vec3 put(float s){vec3 q=M*(a-C)*s;float w=(V.w-q.z)/V.w;return vec3(V.xy+q.xy*V.z/max(w,.04),w);}
void main(){
  vec2 k=d.zw,p,h,t;float r,on=b.w,w=1.,wd;bool hero=b.x<0.;vec3 tint=mix(vec3(.86,.94,1.10),vec3(1.10,.96,.80),d.x);
  if(hero){int i=int(a.x+.5);p=H[i].xy;r=H[i].z;on=H[i].w;tint=vec3(1.);h=J[i].xy;t=J[i].zw;wd=1.7;}
  else{vec3 s=put(A.x),e=put(A.y);p=s.xy;w=s.z;r=b.x*G.w*V.z/max(w,.04)*.5;on*=G.x*smoothstep(.18,.5,w)*(.10+.90/(1.+.10*w*w));h=p;t=e.xy;wd=.9;
    on*=1.-(1.-smoothstep(-Y.z,Y.z*.3,p.x-Y.x))*smoothstep(-Y.z,0.,p.y-Y.y);}
  if(r<1.1){on*=r*r/1.21;r=1.1;}
  if(trail>.5){vec2 g=t-h;float l=length(g);if(hero)on*=G.z;else on*=Y.w*step(d.y,.62)*smoothstep(2.,14.,l)*smoothstep(4.5,1.2,w);
    g/=max(l,.01);p=mix(h,t,k.y*.5+.5)+vec2(-g.y,g.x)*k.x*(wd+.8);uv=vec4(0.,0.,k.x,k.y*.5+.5);tint=hero?vec3(1.,.72,.34):vec3(.80,.88,1.);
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
      if (x > -.9 && x < 3.9 && (Math.hypot(y, z) < .6 || z > 0 && Math.abs(y) < .55 + .3 * z)) continue;
      const g = rnd(), big = .10 + .52 * g ** 3.2; push(x, y, z, big, Math.floor(rnd() * 16), rnd() * 6.2832, .42 + .58 * g + .1 * rnd(), rnd(), rnd()); n++;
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
    const tex = g.createTexture(); let ready = false;
    async function paint() {
      const one = make('attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}', TILE, ['a']), fb = g.createFramebuffer(), tri = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, tri); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
      g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      for (let i = 0; i < 20; i++) {                    /* 一次一張，中間讓出時間，捲動才不會頓 */
        if (g.isContextLost()) return; const t = TILES[i], z = i < 16 ? 256 : 512, x = i < 16 ? i % 4 * 256 : 1024 + i % 2 * 512, y = i < 16 ? (i >> 2) * 256 : (i - 16 >> 1) * 512, u = (n, ...v) => g.uniform4f(one.U[n], ...v);
        g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); g.viewport(x, y, z, z); g.useProgram(one.P); g.bindBuffer(g.ARRAY_BUFFER, tri); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 0, 0);
        u('P', t[0], Math.sqrt(1 - t[0] * t[0]), t[1], t[2]); u('Q', ...t.slice(3, 7)); u('S', ...t.slice(7, 11)); u('D', ...t.slice(11)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.useProgram(base); await new Promise(r => setTimeout(r, 12));
      }
      g.bindTexture(g.TEXTURE_2D, tex); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); ready = true; me.redraw();
    }
    paint();
    return s => {
      if (!ready || s.G[0] + s.H[7] + s.H[3] < .003) return; const U = draw.U; g.useProgram(draw.P); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR);      /* 濾色：光疊光，不會爆掉 */
      g.bindBuffer(g.ARRAY_BUFFER, vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);[[1, 3, 0], [2, 4, 12], [3, 4, 28]].forEach(([i, k, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, 44, o) });
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(U.atlas, 0); for (const k of ['V', 'Y', 'G', 'H', 'J']) g.uniform4fv(U[k], s[k]); g.uniform3fv(U.C, s.C); g.uniform2fv(U.A, s.A); g.uniform2fv(U.S, s.S); g.uniformMatrix3fv(U.M, false, s.M);
      const go = (t, from, to) => { g.uniform1f(U.trail, t); g.drawElements(g.TRIANGLES, (to - from) * 6, g.UNSIGNED_SHORT, from * 12) };
      if (s.G[0] > .003) { if (s.Y[3] > .003) go(1, 0, n); go(0, 0, n) } if (s.G[2] > .003) go(1, n, n + 4); go(0, n, n + 4);
      g.disable(g.BLEND); g.useProgram(base);
    };
  }

  /* ---------- 版面：手機上圖在字幕上面，寬螢幕圖在右邊 ---------- */
  let W = 0, H = 0, PH = 0, wide, L;
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; PH = pin.clientHeight; wide = WIDE.matches; const gut = beats[0].offsetLeft, top = Math.min(...beats.slice(1).map(b => b.offsetTop)), t = 48 + clamp(H * .03, 12, 34);
    const z = wide ? { l: W * .45, r: W - Math.max(gut, W / 2 - 640), t, b: H - clamp(H * .07, 14, 70) } : { l: gut, r: W - gut, t, b: top - clamp(H * .03, 12, 34) }, w = z.r - z.l, h = z.b - z.t;
    const pitch = Math.min(h / 4, 176), icon = clamp(w * .2, 58, 132), x0 = z.l + icon, s = (z.r - x0) / (L1 - L0), y0 = z.t + (h - pitch * 4) / 2 + pitch * .5, e = wide ? [.80, .60] : [.5, .866];
    const U = Math.min((w - 90) / (3 * e[0]), (h - 90) / (3 * e[1]), 200);
    L = { ...z, w, h, pitch, icon, x0, s, y0, e, U, band: pitch * .25, gx: z.l + icon * .40, full: { x: wide ? -W * .015 : -12, s: (W + (wide ? W * .03 : 24)) / (L1 - L0), y: wide ? H * .36 : z.t + h * .42, h: Math.min(H * .13, 104) }, C0: [z.l + w * (wide ? .36 : .46), z.t + h * .40], C1: [z.l + w * .5, z.t + h * .52], map: [wide ? z.l + w * .5 : W / 2, z.t + h * .5, Math.min(w * .5, h * .92)] };
    art.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  const place = (e, x, y, o) => { e.style.opacity = o.toFixed(3); if (o > .003) e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` }, say = (e, t) => { if (e.textContent !== t) e.textContent = t }, line = (e, d, o) => { e.style.opacity = o.toFixed(3); if (o > .003) e.setAttribute('d', d) };
  const GB = gauge.querySelector('b'), GI = gauge.querySelector('i');

  let g, field; const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.7e6 : 1.1e6 }); if (!g) return;
      field = galaxies(); canvas.addEventListener('webglcontextrestored', () => { field = galaxies(); me.redraw() });
    },
    frame(p, t, dt) {
      if (pin.clientWidth !== W || safe.clientHeight !== H) measure(); cap(p); if (!g) return;
      const open = ramp(p, .012, .088), move = ramp(p, .135, .198), shift = ramp(p, .225, .305), fold = ramp(p, .336, .378), fly = ramp(p, .345, .43), glide = ramp(p, .525, .605);
      const back = ramp(p, .70, .818), age = 138 * (1 - back), a = p < .69 ? mix(.60, 1, ramp(p, .32, .69)) : size(age), seen = ramp(p, .35, .43) * (1 - ramp(p, .825, .842)), run = p < .69 ? ramp(p, .39, .43) * (1 - ramp(p, .65, .685)) : -ramp(p, .71, .74), tail = .28;

      /* 光譜：A 是位置，B 是樣子。從一個點拉開，收的時候也收回那個點 */
      const f = L.full, A = [], B = [], y = i => L.y0 + i * L.pitch, X = (l, i) => L.x0 + (l * (1 + Z * i * shift) - L0) * L.s;
      for (let i = 0; i < 4; i++) {
        const o = (i ? ramp(p, .158 + i * .009, .208 + i * .009) : open) * (1 - fold), m = i ? 1 : move, sx = i ? L.gx : mix(wide ? W * .5 : W / 2, L.gx, move), x = mix(f.x, L.x0, m), s = mix(f.s, L.s, m), k = Math.max(o, .0004);
        A.push(mix(sx, x, k), s * k, mix(f.y, y(i), m), mix(f.h, L.band, m) * ramp(o, .30, 1)); B.push(1 + Z * i * shift, 2.3 * (i ? ramp(p, .155 + i * .009, .175 + i * .009) * (1 - .12 * i) : 1) * (1 - ramp(p, .362, .378)), ramp(o, .45, .95), s);
      }
      /* 主角：先排在光譜左邊，再飛到星系之間的位置 */
      const c = 2 * glide, C = [mix(L.C0[0], L.C1[0], glide), mix(L.C0[1], L.C1[1], glide)], Hs = [], J = [], pos = [];
      for (let i = 0; i < 4; i++) {
        const u = (i - c) * a * L.U, x = mix(L.gx, C[0] + u * L.e[0], fly), yy = mix(y(i), C[1] + u * L.e[1], fly), near = [0, 1, .78, .58][i] * L.icon * .92, z = mix(near, L.U * a * [.62, .50, .56, .46][i] * (.55 + .45 / a), fly);
        const lit = (i ? ramp(p, .148 + i * .009, .172 + i * .009) * mix(1.05 - .15 * i, 1.05, fly) : ramp(p, .368, .42)) * (1 - ramp(p, .825, .842)), hide = wide ? 1 : 1 - ramp(yy, L.b - 10, L.b + 40), len = Math.abs(u) * tail * Math.abs(run), way = Math.sign(run * u), rim = z * .30;
        Hs.push(x, yy, z, lit * hide); J.push(x - way * rim * L.e[0], yy - way * rim * L.e[1], x - way * (rim + len) * L.e[0], yy - way * (rim + len) * L.e[1]); pos.push([x, yy, z, lit * hide]);
      }
      /* 光：時間倒轉時愈來愈熱，過了起點又一路冷下來 */
      const T = p < .845 ? mix(450, 3400, ramp(p, .775, .84)) : Math.exp(mix(Math.log(3400), Math.log(450), ramp(p, .85, .925))), glow = heat(T), big = Math.exp(mix(Math.log(Math.max(W, PH) * 6), Math.log(L.map[2]), ramp(p, .85, .95)));
      g.fit(); g.set({ K: canvas.width / W, A, B, star: [mix(W / 2, L.gx, move), mix(f.y, y(0), move), p < .12 ? 1 - ramp(p, .02, .06) : ramp(p, .15, .19) * (1 - ramp(p, .385, .42)) * .62], glow, tone: ramp(p, .90, .955), map: [mix(W / 2, L.map[0], ramp(p, .85, .95)), mix(PH / 2, L.map[1], ramp(p, .85, .95)), p > .77 ? big : 0, 1] }).draw(t, dt);
      if (p > .345 && p < .345) return;
      /* 星系：鏡頭繞著主角那條線慢慢轉，主角留在原位，前後的星系錯開，才看得出遠近 */
      const turn = mix(-.42, .42, ramp(p, .34, .70)) + back * .25, [ex, ey] = L.e, co = Math.cos(turn), si = Math.sin(turn);
      field({ S: [W, PH], V: [...C, L.U, 6 * mix(2.2, 1, ramp(p, .34, .44))], A: [a, a * (1 - tail * run)], C: [c, 0, 0], M: [ex, ey, 0, -ey * co, ex * co, si, ey * si, -ex * si, co], Y: [wide ? L.l - 10 : 9999, wide ? beats[2].offsetTop - 40 : L.b + 20, wide ? 90 : 70, .30 * Math.abs(run)], G: [seen * mix(1, .62, ramp(p, .53, .57) * (1 - ramp(p, .68, .72))), ramp(a, .30, .06), Math.abs(run), 1], H: Hs, J });
      marks(p, { X, y, shift, fold, open, pos, C, glide, run, age, back, fly });
    }
  });

  /* ---------- 標示 ---------- */
  function marks(p, { X, y, shift, fold, open, pos, C, glide, run, age, back, fly }) {
    const f = L.full, on0 = ramp(p, .075, .10) * (1 - ramp(p, .125, .145)), x = l => f.x + (l - L0) * f.s, yt = f.y - f.h;
    line(F.comb, LINES.map(l => `M${x(l)} ${yt - 6}V${yt - 18}`).join('') + `M${x(410)} ${yt - 18}H${x(656)}`, on0 * .7); place(F.h, (x(410) + x(656)) / 2 - 7, yt - 46, on0);
    place(F.short, L.l, f.y + f.h + 14, on0); place(F.long, W - L.l - F.long.offsetWidth * 1, f.y + f.h + 14, on0);
    const on1 = ramp(p, .205, .235) * (1 - ramp(p, .325, .345)), h = L.band, gd = [];
    LINES.forEach(l => { for (let i = 0; i < 3; i++) gd.push(`M${X(l, i).toFixed(1)} ${y(i) + h + 3}L${X(l, i + 1).toFixed(1)} ${y(i + 1) - h - 3}`) }); line(F.guide, gd.join(''), on1 * .62);
    place(F.home, L.x0, y(0) - h - 24, on1);
    line(F.moved, [1, 2, 3].map(i => `M${X(656, 0)} ${y(i) + h + 6}H${X(656, i)}`).join(''), on1 * shift); line(F.rest, `M${X(656, 0)} ${y(0) + h + 3}V${y(3) + h + 6}`, on1 * shift * .6);
    for (let i = 0; i < 4; i++) { const [px, py, z, o] = pos[i], e = F['t' + i], v = Math.abs(i - 2 * glide), k = i ? ramp(p, .175 + i * .009, .20 + i * .009) : ramp(p, .40, .43); place(e, mix(px - 24, px + z * .36 + 8, fly), mix(py + L.icon * .42, py - 14, fly), k * Math.min(1, o) * (1 - ramp(p, .69, .71))); }
    F.here.style.opacity = (ramp(p, .40, .43) * (1 - ramp(p, .69, .715)) * .8).toFixed(3); F.here.setAttribute('cx', C[0] + (0) * 1); F.here.setAttribute('cy', C[1]); F.here.setAttribute('r', L.U * .30);
    const gz = ramp(p, .695, .715) * (1 - ramp(p, .822, .838)); gauge.style.opacity = gz.toFixed(3); gauge.style.visibility = gz < .01 ? 'hidden' : 'visible'; say(GB, '' + Math.round(age)); GI.style.opacity = age < .5 ? 0 : 1;
    place(F.sky, L.map[0] - 26, L.map[1] + L.map[2] / 2 + 14, ramp(p, .95, .975));
  }
});
