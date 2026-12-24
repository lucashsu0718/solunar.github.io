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
  /* 宇宙的大小隨年齡怎麼變（現在是 1）：物質占 31%、暗能量占 69% 的平坦宇宙。t 是億年；when 反過來，由大小算年齡 */
  const SH = Math.sinh(1.187), size = t => (Math.sinh(1.187 * t / 138) / SH) ** (2 / 3), when = a => 138 / 1.187 * Math.asinh(a ** 1.5 * SH);
  /* 最後一段（倒轉、第一道光、冷卻）多給四分之一的捲動距離，前面照原本的節奏。字幕的 data-at 和下面所有的時間點都用換算後的進度 */
  const pace = p => p < .6512 ? p / .9302 : .7 + (p - .6512) * .86;

  /* ---------- 底層：光譜、光、背景輻射 ---------- */
  const FRAG = `
uniform vec4 A[4],B[4],map,lum,pal;uniform vec3 star;uniform float K;uniform sampler2D sky;
/* A：384 奈米的位置、每奈米幾像素、中心高度、半高　B：波長被拉長幾倍、亮度、暗線多深、完全散開時每奈米幾像素
   star：位置、亮度　map：整片天空的中心、半寬、邊緣多柔　lum：光的強度、往外散開的範圍（像素）、斑紋多明顯、冷卻後的底色　pal：綠、藍跟著光的強度怎麼變　K：一個 CSS 像素有幾個畫布像素 */
const vec2 N=vec2(1024.,512.);
float lobe(float x,float m,float s,float a,float b){float v=s*s+b*b;x-=m;return a*s/sqrt(v)*exp(-.5*x*x/v);}
/* 單色光的顏色，拆成幾個高斯函數。b 是模糊的程度（奈米）：光還沒散開時每個像素混著所有波長，加起來是白的 */
vec3 hue(float l,float b){vec3 c=vec3(lobe(l,597.,28.,.685,b)+lobe(l,657.,33.,.237,b)+lobe(l,579.,52.,.031,b)+lobe(l,425.,18.,.024,b),lobe(l,558.,46.,.322,b)-lobe(l,600.,32.,.115,b)+lobe(l,486.,18.,.022,b),lobe(l,455.,23.,.322,b)+lobe(l,472.,26.,.171,b)+lobe(l,414.,12.,.044,b)+lobe(l,544.,71.,.014,b));
  return c*mix(vec3(1.),vec3(.70,1.52,1.24),smoothstep(25.,160.,b));}
void main(){
  vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K;vec3 c=vec3(0.);
  if(map.z>1.){                                        /* 整片天空攤成一個橢圓；放得很大時，就是充滿畫面的光 */
    vec2 o=q-map.xy,m=o/map.z;float e=sqrt(m.x*m.x+4.*m.y*m.y),a=smoothstep(0.,max(map.w,2./(map.z*K)),1.-e);
    if(a>0.){
      vec2 u=(vec2(m.x,-m.y*2.)*.5+.5)*N+.5,f=fract(u);if(map.z*K>700.)u=floor(u)+f*f*(3.-2.*f);      /* 放大時把貼圖的格子抹平 */
      float t=texture2D(sky,(u-.5)/N).r,r=length(o)/lum.y,I=lum.x*exp(-2.13*(sqrt(1.+r*r)-1.)+lum.z*(t-.5))*a*a;
      c+=vec3(I,pal.x*pow(I,pal.y),pal.z*pow(I,pal.w));
      if(lum.w>.002){vec3 g=mix(vec3(.004,.005,.007),vec3(.036,.035,.036),smoothstep(.12,.47,t))*mix(vec3(1.,.6,.4),vec3(1.),lum.w);g=mix(g,vec3(.27,.165,.066),smoothstep(.44,.73,t));g=mix(g,vec3(1.35,.80,.30),smoothstep(.67,.95,t));c+=g*lum.w*a*(1.-.42*e*e*e*e);}}
  }
  for(int i=0;i<4;i++){vec4 a=A[i],b=B[i];if(b.y<.002)continue;float d=abs(q.y-a.z)-a.w;if(d>130.)continue;
    float s=max(a.y,.0015),l=384.+(q.x-a.x)/s,bl=1.35/s,w=sqrt(pow(1.0/s+.12,2.)+bl*bl*.3),dark=1.;
    for(int k=0;k<4;k++){float x=(l-(k==0?410.:k==1?434.:k==2?486.:656.)*b.x)/w;dark*=1.-b.z*(.93*exp(-.5*x*x)+.12*exp(-.04*x*x));}
    float e=d<0.?1.:exp(-d*d/3.6),z=clamp(1.+d/max(a.w,1.),0.,1.),x0=l/b.x;z*=z;z*=z;
    float grain=1.+b.z*(.13*(noise(vec2(x0*.27,2.5))-.5)+.10*smoothstep(1.2,3.,s)*(noise(vec2(x0*.8,7.5))-.5))+.07*(noise(vec2(q.y*.8,float(i)*7.+.5))-.5);      /* 照片裡的細紋：直的跟著波長走，橫的是狹縫上的灰塵 */
    if(e>.002)c+=hue(l,bl)*dark*b.y*b.w/s*e*grain*(1.-.12*z*z*smoothstep(4.,14.,a.w));
    c+=hue(l,sqrt(bl*bl+1600.+480./(s*s)))*b.y*b.w/s*mix(.045,.005,b.z)*exp(-max(d,0.)/17.)*smoothstep(.02,.35,s/b.w);}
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
attribute vec3 a;attribute vec4 b,d;uniform vec4 V,Y,N,G,H[4],J[4],Q[6];uniform vec3 C;uniform mat3 M;uniform vec2 S,A;uniform float trail,warm;varying vec4 uv;varying vec3 col;
/* V：C 在畫面上的位置、1 單位幾像素、鏡頭多遠　A：宇宙現在、和拖光尾端那時的大小　C：站在哪裡看
   Y、N：字幕（下）和計數（上）要保持黑暗的範圍：右緣、上緣或下緣、漸層多寬、多暗　G：星系的亮度、縮到幾倍大、主角的拖光、其他的拖光　H：主角的位置、大小、亮度　J：主角拖光的頭尾　Q：六個標示的中心、半寬、半高，星系和拖光都避開 */
vec3 put(float s){vec3 q=M*(a-C)*s;float w=(V.w-q.z)/V.w;return vec3(V.xy+q.xy*V.z/max(w,.04),w);}
/* 從 h 到 t 的線，走到幾分之幾會碰到角落留給字的那一塊（兩個座標都小於 0 的地方） */
float meet(vec2 h,vec2 t){float x=h.x<0.?0.:t.x<0.?h.x/(h.x-t.x):1.,y=h.y<0.?0.:t.y<0.?h.y/(h.y-t.y):1.;return max(x,y);}
void main(){
  vec2 k=d.zw,p,h,t;float r,on=b.w,w=1.,wd;bool hero=b.x<0.;vec3 tint=mix(vec3(.86,.94,1.10),vec3(1.10,.96,.80),d.x)*mix(vec3(1.),vec3(1.,.90,.70),warm);
  if(hero){int i=int(a.x+.5);p=H[i].xy;r=H[i].z;on=H[i].w;tint=vec3(1.);h=J[i].xy;t=J[i].zw;wd=1.3;}
  else{vec3 s=put(A.x),e=put(A.y);p=s.xy;w=s.z;r=b.x*G.y*V.z/max(w,.04)*.5;on*=G.x*smoothstep(.18,.5,w)*(.12+.88/(1.+.09*w*w));h=p;t=mix(h,e.xy,mix(1.,meet(vec2(h.x-Y.x,Y.y-h.y),vec2(e.x-Y.x,Y.y-e.y)),Y.w)*mix(1.,meet(h-N.xy,e.xy-N.xy),N.w));wd=.55;
    on*=(1.-Y.w*(1.-smoothstep(0.,Y.z,length(max(vec2(p.x-Y.x,Y.y-p.y),0.)))))*(1.-N.w*(1.-smoothstep(0.,N.z,length(max(p-N.xy,0.)))));
    for(int i=0;i<6;i++)on*=smoothstep(.7,1.2,length((p-Q[i].xy)/(Q[i].zw+(Q[i].z>1.?r*.7:0.))));}
  if(r<1.1){on*=r*r/1.21;r=1.1;}
  if(trail>.5){vec2 g=t-h;float l=length(g);if(hero)on*=G.z;else on*=G.w*step(d.y,.7)*smoothstep(3.,16.,l)*smoothstep(5.,1.4,w);
    g/=max(l,.01);p=mix(h,t,k.y*.5+.5)+vec2(-g.y,g.x)*k.x*(wd+.9);uv=vec4(0.,0.,k.x,k.y*.5+.5);tint=hero?vec3(1.,.70,.30):mix(vec3(.80,.88,1.),vec3(1.,.88,.66),warm);
  }else{float c=cos(b.z),s=sin(b.z);p+=mat2(c,s,-s,c)*k*r;float i=b.y;vec4 f=i<15.5?vec4((mod(i,4.)+.5)/8.,(floor(i/4.)+.5)/4.,.0625,.125):vec4(.5+(mod(i,2.)+.5)/4.,(floor((i-16.)/2.)+.5)/2.,.125,.25);uv=vec4(f.xy+k*f.zw*.985,k);}
  col=tint*on;gl_Position=on<.003||w<.18?vec4(2.,2.,0.,1.):vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0.,1.);}`;
  const INK = `precision highp float;uniform sampler2D atlas;uniform float trail,px;uniform vec4 Q[6];uniform vec2 S;varying vec4 uv;varying vec3 col;
void main(){vec3 c;if(trail>.5){float e=1.-uv.z*uv.z;e*=e*pow(1.-uv.w,1.3);vec2 at=vec2(gl_FragCoord.x,S.y*px-gl_FragCoord.y)/px;for(int i=0;i<6;i++)e*=smoothstep(.7,1.,length((at-Q[i].xy)/Q[i].zw));c=vec3(e);}else c=texture2D(atlas,uv.xy).rgb;gl_FragColor=vec4(c*col,1.);}`;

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
      const stamp = async (t, prog, x, y, w, h, set, strip) => {
        if (g.isContextLost()) return; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(x, y, w, h); g.useProgram(prog.P); g.bindBuffer(g.ARRAY_BUFFER, tri); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 0, 0);
        set?.((n, ...v) => g.uniform4f(prog.U[n], ...v)); if (strip) { g.enable(g.SCISSOR_TEST); g.scissor(...strip) } g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.useProgram(base); await new Promise(r => setTimeout(r, 12));
      };
      const mip = t => { g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR) };
      blank(tex, W, H);
      for (let i = 0; i < 20; i++) { const t = TILES[i], z = i < 16 ? 256 : 512; await stamp(tex, one, i < 16 ? i % 4 * 256 : 1024 + i % 2 * 512, i < 16 ? (i >> 2) * 256 : (i - 16 >> 1) * 512, z, z, u => { u('P', t[0], Math.sqrt(1 - t[0] * t[0]), t[1], t[2]); u('Q', ...t.slice(3, 7)); u('S', ...t.slice(7, 11)); u('D', ...t.slice(11)) }) }
      mip(tex); ready = true; me.redraw();
      g.activeTexture(g.TEXTURE1); blank(sky, 1024, 512); for (let k = 0; k < 4; k++) { await stamp(sky, map, 0, 0, 1024, 512, null, [0, k * 128, 1024, 128]); g.activeTexture(g.TEXTURE1) } mip(sky); g.activeTexture(g.TEXTURE0); me.redraw();
    }
    paint();
    const U = draw.U, V4 = ['V', 'Y', 'N', 'G', 'H', 'J', 'Q'], attr = (i, k, o) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, 44, o) }, go = (t, from, to) => { g.uniform1f(U.trail, t); g.drawElements(g.TRIANGLES, (to - from) * 6, g.UNSIGNED_SHORT, from * 12) };
    return s => {      /* 最多 4 次繪製：拖光、星系，主角的拖光、主角 */
      if (!ready) return false; if (s.G[0] < .003 && s.H[3] < .003 && s.H[7] < .003) return true; g.useProgram(draw.P); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR);      /* 濾色：光疊光，不會爆掉 */
      g.bindBuffer(g.ARRAY_BUFFER, vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); attr(1, 3, 0); attr(2, 4, 12); attr(3, 4, 28);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(U.atlas, 0); for (let i = 0; i < 7; i++) g.uniform4fv(U[V4[i]], s[V4[i]]); g.uniform3fv(U.C, s.C); g.uniform1f(U.warm, s.warm); g.uniform1f(U.px, floor.K); g.uniform2fv(U.A, s.A); g.uniform2fv(U.S, s.S); g.uniformMatrix3fv(U.M, false, s.M);
      if (s.G[0] > .003) { if (s.G[3] > .003) go(1, 0, n); go(0, 0, n) } if (s.G[2] > .003) go(1, n, n + 4); go(0, n, n + 4);
      g.disable(g.BLEND); g.useProgram(base); return true;
    };
  }

  /* ---------- 版面：手機上圖在字幕上面，寬螢幕圖在右邊 ---------- */
  const FAR = [[0, 1, 2, 3], [2, 1, 0, 1]];      /* 四個主角的距離，速度也是同一個數字（V = H₀ D）：站在我們這裡看、站在第三個星系看 */
  const ICON = [0, 1, .78, .60], SIZE = [.60, .48, .54, .46], tags = [F.t0, F.t1, F.t2, F.t3], cap6 = beats[5], tail6 = cap6.lastElementChild;      /* 主角的大小（光譜旁邊、星系之間） */
  let W = 0, H = 0, PH = 0, wide, L;
  /* 一句字幕的字，最右邊到哪裡 */
  const reach = b => { const r = document.createRange(); let x = 0; for (const e of b.children) { r.selectNodeContents(e); x = Math.max(x, r.getBoundingClientRect().right) } return x };
  function measure() {
    W = pin.clientWidth; H = safe.clientHeight; PH = pin.clientHeight; wide = WIDE.matches; const gut = beats[0].offsetLeft, top = Math.min(...beats.slice(1).map(b => b.offsetTop)), t = 48 + clamp(H * .03, 12, 34);
    const z = wide ? { l: W * .45, r: W - Math.max(gut, W / 2 - 640), t, b: H - clamp(H * .07, 14, 70) } : { l: gut, r: W - gut, t, b: top - clamp(H * .03, 12, 34) }, w = z.r - z.l, h = z.b - z.t;
    const pitch = Math.min(h / 4, 176), icon = clamp(w * .2, 58, 132), x0 = z.l + icon, s = (z.r - x0) / (L1 - L0), y0 = z.t + (h - pitch * 4) / 2 + pitch * .5, e = wide ? [.80, .60] : [.45, .893];
    /* U：1 倍距離幾像素。從我們看時膨脹到最遠（.85）、站在別的星系看時膨脹到 1，四個星系和標示都要留在畫面裡 */
    const cx = z.l + w * (wide ? .34 : .33), U = Math.min((W - 26 - F.t3.offsetWidth - 9 - cx) / (3 * .85 * e[0] + .143), (h - 16) / (3 * e[1] + .53), wide ? Math.max(200, W * .139) : 230), c1 = clamp(z.t + h * .52, 60 + (2 * e[1] + .3) * U, z.b - (e[1] + .23) * U);
    const C1 = [z.l + w * .5, c1], words = cap6.offsetLeft + 7 * parseFloat(getComputedStyle(cap6.firstElementChild).fontSize), fh = clamp(H * .078, 34, 78);
    L = { ...z, edge: gut, wide: F.long.offsetWidth, num: [gauge.offsetLeft + gauge.offsetWidth, gauge.offsetTop + gauge.offsetHeight], ring: U * .27, row: F.we.offsetHeight, tag: F.t1.offsetWidth, eye: F.eye.offsetWidth, w, h, pitch, icon, x0, s, y0, e, U, band: pitch * .25, gx: z.l + icon * .40, full: { x: wide ? -W * .015 : -12, s: (W + (wide ? W * .03 : 24)) / (L1 - L0), y: wide ? Math.max(fh + 94, Math.min(H * .36, beats[0].offsetTop - fh - 46)) : z.t + h * .42, h: fh }, C0: [cx, Math.max(z.t + U * .27 + 8, z.t + h * (wide ? .38 : .30))], C1, map: Math.min(w * .5, h * .92, wide ? C1[0] - words - 28 : W), top: wide ? H : top, sky: F.sky.offsetWidth,
      far: Math.hypot(Math.max(C1[0], W - C1[0]), Math.max(C1[1], PH - C1[1])), text: [Math.max(z.l - 20, reach(beats[2]) + 12, reach(beats[3]) + 12, reach(beats[4]) + 12), Math.min(beats[2].offsetTop, beats[3].offsetTop, beats[4].offsetTop) - 14], at: [clamp(C1[0], cap6.offsetLeft, words), cap6.offsetTop + 8], meter: { x: gauge.offsetLeft, y: gauge.offsetTop + GL.offsetHeight, h: gauge.offsetHeight - GL.offsetHeight, dw: GB.offsetWidth / GB.textContent.length } };
    art.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  /* 沒有變的就不寫，看不見的就不排版 */
  const say = (e, t) => { if (e.said !== t) e.textContent = e.said = t }, fade = (e, o) => { const v = o < .003 ? 0 : o; if (e.was !== v) { e.was = v; e.style.opacity = v.toFixed(3) } return v }, place = (e, x, y, o) => { if (fade(e, o)) e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` };
  const [GL, GB, GI] = gauge.children, rowY = i => L.y0 + i * L.pitch, lineX = (l, i, k) => L.x0 + (l * (1 + Z * i * k) - L0) * L.s;      /* 第 i 個光譜的高度；波長 l 的暗線移了 k 之後的位置 */

  /* 每一格都重複用同一組陣列，捲動時不會一直配置記憶體 */
  const A = Array(16).fill(0), B = Array(16).fill(0), floor = { K: 1, A, B, star: [0, 0, 0], map: [0, 0, 0, 0], lum: [0, 1, 0, 0], pal: [0, 1, 0, 1] }, vec = n => new Float32Array(n);
  const deck = { S: vec(2), V: vec(4), A: vec(2), C: vec(3), M: vec(9), Y: vec(4), N: vec(4), G: vec(4), H: vec(16), J: vec(16), Q: vec(24).fill(.01), warm: 0 }, set = (v, i, a, b, c, d) => { v[i] = a; v[i + 1] = b; if (c !== undefined) v[i + 2] = c; if (d !== undefined) v[i + 3] = d };
  /* 畫面上某一點的光有多亮（相對亮度），和著色器同一個算式。字和導覽列照它決定用深色還是淺色 */
  function bright(at) {
    const m = floor.map, l = floor.lum; if (m[2] < 1 || l[0] < .01) return 0; const x = at[0] - m[0], y = at[1] - m[1], r = Math.hypot(x, y) / l[1], a = ramp(1 - Math.hypot(x, 2 * y) / m[2], 0, Math.max(m[3], .01)), pal = floor.pal, I = l[0] * Math.exp(-2.13 * (Math.sqrt(1 + r * r) - 1)) * a * a;
    return 1 - .2126 * Math.exp(-I) - .7152 * Math.exp(-pal[0] * I ** pal[1]) - .0722 * Math.exp(-pal[2] * I ** pal[3]);
  }

  let g, field, drawn = 0, under = false; const spot = [0, 0];
  const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() }); const ro = new ResizeObserver(() => { W = 0; me.redraw() }); ro.observe(pin); ro.observe(safe);
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.7e6 : 1.1e6 }); if (!g) return;
      field = galaxies(); canvas.addEventListener('webglcontextrestored', () => { field = galaxies(); me.redraw() });
    },
    frame(p0, t, dt) {
      if (!W) measure(); const p = pace(p0); cap(p); if (!g) return;
      const open = ramp(p, .010, .062), tall = ramp(p, .050, .094), move = ramp(p, .128, .19), shift = ramp(p, .212, .272), fold = ramp(p, .326, .368), fly = ramp(p, .335, .42), glide = ramp(p, .512, .60);
      /* 倒轉：起步之後，每一段距離都等速縮小，所有的星系同時回到一點。past 是拖光另一頭的大小：往前時是以前，倒轉時是 16 億年後 */
      const back = p > .69, u = clamp((p - .702) / .100), a = back ? 1 - (u < .3 ? u * u / .6 : u - .15) / .85 : mix(.60, 1, ramp(p, .31, .69)), age = back ? when(a) : 138;
      const run = back ? ramp(p, .705, .735) : ramp(p, .385, .425) * (1 - ramp(p, .655, .685)), past = back ? mix(a, size(age + 16), run) : a * (1 - .28 * run), tail = Math.abs(a - past) * L.U, dir = back ? -1 : 1;
      const quiet = 1 - ramp(p, .786, .800), num = ramp(p, .692, .71) * (1 - ramp(p, .799, .809)), melt = 1 - ramp(p, .792, .806), small = back ? mix(.34, 1, ramp(a, .04, .62)) : 1;

      /* 主角：先排在光譜左邊，再飛到星系之間的位置。星系自己不會變大，變大的是彼此的距離 */
      const c = 2 * glide, cx = mix(L.C0[0], L.C1[0], glide), cy = mix(L.C0[1], L.C1[1], glide), ex = L.e[0], ey = L.e[1], P = deck.H, J = deck.J;
      for (let i = 0; i < 4; i++) {
        const v = (i - c) * a * L.U, x = mix(L.gx, cx + v * ex, fly), y = mix(rowY(i), cy + v * ey, fly), r = mix(ICON[i] * L.icon, L.U * SIZE[i], fly) * .5 * small;
        const calm = (wide ? 1 : 1 - ramp(y, L.b - 26, L.b + 20) * quiet) * (1 - num * (1 - ramp(Math.hypot(Math.max(x - L.num[0], 0), Math.max(y - L.num[1], 0)), 0, 90)));
        const len = Math.abs(i - c) * tail, way = Math.sign(i - c) * dir, rim = r * .66; set(P, i * 4, x, y, r, (i ? ramp(p, .14 + i * .010, .165 + i * .010) * mix(1.08 - .16 * i, 1.08, fly) : ramp(p, .36, .41)) * melt * calm);
        set(J, i * 4, x - way * rim * ex, y - way * rim * ey, x - way * (rim + len) * ex, y - way * (rim + len) * ey);
      }
      /* 光譜：A 是位置，B 是樣子。先從一個點拉成一條線，再打開；收的時候收回各自的星系裡，跟著它飛走 */
      const f = L.full;
      for (let i = 0; i < 4; i++) {
        const late = i * .010, o = (i ? ramp(p, .150 + late, .195 + late) : open) * (1 - fold), up = (i ? ramp(p, .165 + late, .205 + late) : tall) * (1 - ramp(fold, 0, .7)), m = i ? 1 : move, sx = i || fold ? P[i * 4] : mix(W / 2, L.gx, move), k = Math.max(o, .0004), s = mix(f.s, L.s, m), y = rowY(i);
        set(A, i * 4, mix(sx, mix(f.x, L.x0, m), k), s * k, mix(mix(f.y, y, m), P[i * 4 + 1], fold), mix(f.h, L.band, m) * up);
        set(B, i * 4, 1 + Z * i * shift, 2.2 * (1 + 1.6 * (1 - up)) * (i ? ramp(p, .150 + late, .165 + late) * (1 - .10 * i) : 1) * (1 - ramp(p, .354, .368)), up, s);
      }
      /* 光：星系愈擠愈亮，亮的範圍從中間往外漫開，直到充滿畫面；放出來以後，照溫度一路冷下來，從 3000 K 冷到 3 K，先慢後快 */
      const cool = clamp((p - .852) / .1), K = 3000 * 10 ** (-3 * cool ** 3.4), out = ramp(p, .862, .942), z = Math.exp(mix(Math.log(Math.max(W, PH) * 5), Math.log(L.map), out));
      const rise = clamp((p - .745) / .052), I = mix(Math.exp(5.1 * rise - 3.2) * ramp(p, .745, .758), Math.exp(3.776 - 6380 / K), ramp(p, .832, .858)), wideAs = L.far * Math.exp(mix(-2.8, -.16, ramp(p, .755, .83)) - .42 * ramp(p, .856, .898));
      /* 顏色：一開始是星光加起來的暖白；後來照黑體的樣子，愈強愈白，弱下去先變金、變橙，最後只剩暗紅 */
      const ember = ramp(p, .775, .82); set(floor.pal, 0, .62 * (.234 / .62) ** ember, mix(1.10, 1.566, ember), .30 * (.0245 / .30) ** ember, mix(1.25, 2.335, ember));
      set(floor.map, 0, cx, cy, p > .744 ? z : 0, mix(.5, 0, ramp(p, .885, .945))); set(floor.lum, 0, I, p > .86 ? Math.min(wideAs, z * .85) : wideAs, mix(.03, .08, ramp(p, .866, .895)) + 2.3 * ramp(p, .897, .919), ramp(p, .906, .942));
      if (p < .12) set(floor.star, 0, W / 2, f.y, 1 - ramp(p, .012, .040)); else set(floor.star, 0, P[0], P[1], ramp(p, .172, .20) * (1 - ramp(p, .38, .415)) * .62);
      g.fit(); floor.K = canvas.width / W; g.set(floor).draw(t, dt);
      /* 星系：鏡頭繞著主角那條線慢慢轉，主角留在原位，前後的星系錯開，才看得出遠近 */
      const turn = mix(-.42, .42, ramp(p, .33, .70)) + (back ? (1 - a) * .25 : 0), co = Math.cos(turn), si = Math.sin(turn), M = deck.M;
      set(deck.S, 0, W, PH); set(deck.V, 0, cx, cy, L.U, 6 * mix(2.2, 1, ramp(p, .33, .43))); set(deck.A, 0, a, past); deck.C[0] = c; set(M, 0, ex, ey, 0, -ey * co); set(M, 4, ex * co, si, ey * si, -ex * si); M[8] = co;
      if (wide) set(deck.Y, 0, L.text[0], L.text[1], 90, quiet); else set(deck.Y, 0, 9999, L.b + 20, 80, quiet); set(deck.N, 0, L.num[0], L.num[1], 90, ramp(p, .692, .71));
      set(deck.G, 0, ramp(p, .34, .42) * melt * mix(1, .66, ramp(p, .52, .56) * (1 - ramp(p, .68, .72))), small, run, run * (back ? mix(.26, .62, ramp(a, .05, .5)) : .62)); deck.warm = ramp(p, .765, .797);
      marks(p, shift, glide, fly, cx, cy, age, K, num); const ok = field(deck) ? 1 : 0; if (ok !== drawn) { drawn = ok; me.redraw() }
      if (under) { spot[0] = W / 2; spot[1] = 24; Solunar.bar(bright(spot) > .33 ? 'light' : 'dark') }
    }
  });

  /* ---------- 標示 ---------- */
  function marks(p, shift, glide, fly, cx, cy, age, K, num) {
    const f = L.full, on0 = ramp(p, .078, .094) * (1 - ramp(p, .112, .128)), on1 = ramp(p, .198, .220) * (1 - ramp(p, .298, .316)), h = L.band, x656 = lineX(656, 0, 0);
    if (fade(F.comb, on0 * .7)) { const x = l => f.x + (l - L0) * f.s, yt = f.y - f.h; F.comb.setAttribute('d', LINES.map(l => `M${x(l)} ${yt - 6}V${yt - 18}`).join('') + `M${x(410)} ${yt - 18}H${x(656)}`); place(F.h, (x(410) + x(656)) / 2 - 7, yt - 46, on0) } else fade(F.h, 0);
    place(F.short, L.edge, f.y + f.h + 14, on0); place(F.long, W - L.edge - L.wide, f.y + f.h + 14, on0); place(F.home, L.x0, rowY(0) - h - 25, on1);
    if (fade(F.guide, on1 * .66)) { let d = ''; for (const l of LINES) for (let i = 0; i < 3; i++) d += `M${lineX(l, i, shift).toFixed(1)} ${rowY(i) + h + 4}L${lineX(l, i + 1, shift).toFixed(1)} ${rowY(i + 1) - h - 4}`; F.guide.setAttribute('d', d) }
    if (fade(F.moved, on1 * shift)) { let d = ''; for (let i = 1; i < 4; i++) d += `M${x656} ${rowY(i) + h + 7}H${lineX(656, i, shift)}`; F.moved.setAttribute('d', d) }
    if (fade(F.rest, on1 * shift * .6)) F.rest.setAttribute('d', `M${x656} ${rowY(0) + h + 4}V${rowY(3) + h + 7}`);
    /* 圈和「從這裡看」是觀測者，跟著鏡頭走；「我們」一直跟著我們的星系。換了地方，距離和速度先淡出，換好數字再出現 */
    const side = glide < .5 ? 0 : 1, turn = clamp(Math.abs(glide - .5) * 6 - 1.6), end = 1 - ramp(p, .672, .690), on = ramp(p, .375, .41) * end * drawn, P = deck.H, home = 1 - ramp(glide, .12, .5), lift = wide ? .9 : 0;
    for (let i = 0; i < 4; i++) {
      const e = tags[i], n = FAR[side][i], r = P[i * 4 + 2] * .62 + 9; if (i && p < .354) { say(e.firstChild, '距離 ' + i); fade(e.lastChild, 0); place(e, L.gx - 24, rowY(i) + L.icon * .40, ramp(p, .175 + i * .010, .20 + i * .010) * (1 - ramp(p, .298, .316))); set(deck.Q, i * 4 + 8, 0, 0, .01, .01); continue }
      if (n) { say(e.firstChild, '距離 ' + n); say(e.lastChild, '速度 ' + n) } fade(e.lastChild, ramp(p, .40, .43)); inside(e, P[i * 4] + r, P[i * 4 + 1] - L.row * (i ? side && i < 2 ? 1 + lift : 1 : .5 + lift), L.tag, L.row * 2, n ? on * turn * Math.min(1, P[i * 4 + 3]) : 0, i + 2);
    }
    inside(F.we, P[0] + mix(P[2] * .62, L.ring, home) + 9, P[1] - L.row * mix(1.5 + lift, 1, home), L.row * 1.6, L.row, on * Math.min(1, P[3]), 0); inside(F.eye, cx + L.ring + 9, cy - L.row * mix(.5, 0, home), L.eye, L.row, on * ramp(p, .40, .425), 1);
    if (fade(F.here, ramp(p, .40, .425) * end * .85 * drawn)) F.here.setAttribute('d', `M${cx - L.ring} ${cy}a${L.ring} ${L.ring} 0 1 0 ${2 * L.ring} 0a${L.ring} ${L.ring} 0 1 0 ${-2 * L.ring} 0`);
    /* 計數：先是宇宙的年齡，再是光的溫度。底下的光很亮時，字換成深色 */
    const cold = p > .82, show = cold ? ramp(p, .832, .848) : num, n = cold ? K > 300 ? Math.round(K / 10) * 10 : Math.round(K) : Math.round(age); if (gauge.was !== show) gauge.style.visibility = show < .01 ? 'hidden' : 'visible'; fade(gauge, show);
    say(GL, cold ? '溫度' : '宇宙年齡'); if (GB.n !== n) { GB.n = n; GB.textContent = n } say(GI, cold ? 'K' : '億年'); fade(GI, !cold && !n ? 0 : 1);
    const m = L.meter, end6 = m.x + m.dw * (n > 999 ? 4 : n > 99 ? 3 : n > 9 ? 2 : 1); tint(GL, m.x + 30, m.y - 11, .18); tint(GB, (m.x + end6) / 2, m.y + m.h / 2, .22); tint(GI, end6 + 16, m.y + m.h - 14, .18); tint(cap6, L.at[0], L.at[1], .265); fade(tail6, ramp(p, .918, .94));
    place(F.sky, cx - L.sky / 2, cy + L.map / 2 + 14, ramp(p, .950, .972));
  }
  /* 標示離畫面邊緣不到 12 像素之前就先淡掉，不會被切到一半 */
  function inside(e, x, y, w, h, o, k) { o = o && o * ramp(W - x - w, 12, 26) * ramp(x, 12, 26) * ramp(y, 52, 64) * ramp(L.top - y - h, 2, 18); place(e, x, y, o); set(deck.Q, k * 4, x + w / 2, y + h / 2, o < .01 ? .01 : (w * .62 + 8) * o, o < .01 ? .01 : (h * .62 + 7) * o) }
  /* 字的顏色：暗底用原本的銀，中間亮度用純白，亮底換成深色。flip 是白字和深色字對比一樣高的那個亮度 */
  function tint(e, x, y, flip) { spot[0] = x; spot[1] = y; const l = bright(spot), k = l > flip ? 'lit' : l > .05 ? 'mid' : ''; if (e.tone !== k) e.dataset.on = e.tone = k }

  /* 導覽列：黏住的這段期間，由照到那裡的光決定深淺。上下兩端任何一端進了畫面就放手，先還原成這一段本來的深色，下一段進來時會自己設定 */
  if (!me) return; const held = [false, false];
  ['0px 0px -99.9% 0px', '-99.9% 0px 0px 0px'].forEach((m, k) => new IntersectionObserver(es => {
    held[k] = es[es.length - 1].isIntersecting; const on = held[0] && held[1]; if (on === under) return; under = on; if (on) return me.redraw();
    const r = el.getBoundingClientRect(); if (r.top < 25 && r.bottom > innerHeight * .04) Solunar.bar('dark');
  }, { rootMargin: m }).observe(el)); addEventListener('bartone', () => { if (under) me.redraw() });
});
