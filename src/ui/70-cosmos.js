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
