/* 開場：日全食，再到第三次接觸，太陽從右邊露出來，光漫成下一段的底色。
   面向南方看：上北、左東、右西。月亮往東（左）走，所以太陽的右緣先出來。
   座標以太陽圓心為原點、太陽半徑為 1，y 朝上；亮度是線性的，最後才用 film() 壓進螢幕。 */
Solunar.add(() => {
  const el = document.querySelector('.hero'), { ramp, mix, clamp } = Solunar; if (!el) return;
  const RM = 1.035;      /* 月亮的視半徑，比太陽大一點才會全食 */
  const FRAG = `
#define RM ${RM}
uniform vec3 S,BG,G;uniform vec2 M;uniform vec4 E,V,B[7];uniform vec3 K[9];uniform sampler2D moon;
/* S：太陽圓心與半徑（畫面高度為 1）　M：月亮圓心　E：日冕多亮、光球露出來多少、光點多散、淡到底色多少
   V：（沒用到）、漫開的光多亮、往外衰減的快慢、暗部壓多深　B：露出來的光點（位置、光點的亮度、漫開的光各分多少）　K：星星　G：光暗下來的顏色 */
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy)*2.4-1.2;}
/* 梯度雜訊。角度方向每 n 格接回起點，繞一圈就沒有接縫 */
float pn(vec2 p,float n){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float a=mod(i.x,n),b=mod(i.x+1.,n);
  return mix(mix(dot(h2(vec2(a,i.y)),f),dot(h2(vec2(b,i.y)),f-vec2(1.,0.)),u.x),mix(dot(h2(vec2(a,i.y+1.)),f-vec2(0.,1.)),dot(h2(vec2(b,i.y+1.)),f-1.),u.x),u.y);}
float turn(float a){return mod(a+3.14159,6.28318)-3.14159;}
/* 一束冕流：底部寬，往外收成一條細絲。A 軸心的方向、w 底寬、e 收尖的高度、n 往外變暗的快慢 */
float petal(float th,float r,float A,float w,float e,float n){float d=turn(th-A),k=clamp((e-r)/(e-1.),0.,1.);w*=mix(.17*min(1.,pow(e/r,.8)),1.,k*k*(1.6-.6*k));return exp(-d*d/(w*w))*pow(r,-n);}
/* 沿著磁力線的細絲，粗細三層。c 是這裡一圈有幾個像素，比像素還細的就不畫 */
float rays(float u,float l,float c,float z){
  float f=pn(vec2(u*37.,l*1.1+z),37.)+pn(vec2(u*101.,l*1.6+z*3.),101.)*.8*smoothstep(1.5,5.,c/101.);
  return f+(.25-1.43*abs(pn(vec2(u*223.,l*1.3+z*7.),223.)))*smoothstep(1.5,5.,c/223.);}
vec3 corona(vec2 q,float r,float px){
  /* 太陽的赤道和月亮走的方向差不多平行，所以整個日冕也斜著。角度從太陽的北極量起 */
  vec2 k=mat2(.961,-.276,.276,.961)*q;float th=atan(k.x,k.y),l=log(r),g=1.-1./(r*r),pole=k.y*k.y/(r*r);
  /* 磁力線從兩極往赤道彎，越高彎得越多。前後兩層彎的程度不同，交錯起來才有深度 */
  float u=(th-.36*sin(2.*th)*g)/6.28318,v=(th-.20*sin(2.*th)*g)/6.28318,w=pn(vec2(u*9.,l*1.4+T*.004),9.)*(.2+g);u+=.009*w;v-=.007*w;
  float c=6.28318*r/px,f=(.6*rays(u,l,c,T*.005)+.5*rays(v,l,c,5.3-T*.004))*mix(1.,.62,smoothstep(1.3,3.2,r));
  float s=petal(th,r,1.60,.58,3.4,2.1)+petal(th,r,-1.52,.54,4.0,2.0)+.40*petal(th,r,.80,.32,2.2,3.4)+.30*petal(th,r,-.70,.28,2.0,3.6)+.36*petal(th,r,-2.40,.42,2.6,4.8)+.28*petal(th,r,2.36,.36,2.4,5.0);
  float I=8.*pow(r,-38.)+.72*pow(r,-9.)+.05*pow(r,-4.)+.62*s*exp(.95*f)+.5*pole*pow(r,-6.8)*exp(1.9*f);
  return I*smoothstep(7.5,1.8,r)*mix(vec3(.90,.95,1.02),vec3(1.,.99,.97),exp(-(r-1.)*3.));}
/* 日珥：太陽邊緣上小小的玫瑰色火焰。從太陽表面算起，底下 0.035 被月亮遮住。A 位置、w 寬、h 高 */
float flame(float th,float r,float A,float w,float h){vec2 p=vec2(turn(th-A)/w,(r-1.)/h);if(abs(p.x)>1.5||p.y>1.5)return 0.;
  p.x+=.5*(p.y-.4)*sin(A*9.);return smoothstep(.0,.55,1.05-length(p*vec2(1.,.86))+.34*(noise(p*vec2(2.2,1.6)+A*17.)-.5));}
void main(){
  if(E.w>.999){gl_FragColor=vec4(BG,1.);return;}
  vec2 q=(gl_FragCoord.xy/R.y-S.xy)/S.z,d=q-M;float px=1./(S.z*R.y),r=length(q),dm=length(d)-RM,on=smoothstep(-px,px,dm);
  if(abs(dm)<.03)dm+=.006*pn(vec2(atan(d.y,d.x)*23.873,7.5),150.);                      /* 月緣高低不平 */
  /* 月亮外面（far）和月亮的臉（near）分開算、分開壓進螢幕，再依覆蓋的面積混合，邊緣才不會有鋸齒 */
  vec3 far=vec3(0.),near=vec3(0.);
  if(E.x>.002){
    if(on>0.){
      far=corona(q,max(r,1.),px);
      if(r>1.4)for(int i=0;i<9;i++){float k=distance(q,K[i].xy)/px,w=.62+.0005*R.y;far+=vec3(.86,.93,1.)*K[i].z*exp(-k*k/(w*w));}
      if(r<1.12){float th=atan(q.x,q.y),f=max(max(flame(th,r,1.00,.062,.088),flame(th,r,2.04,.040,.072)),max(max(flame(th,r,-2.18,.070,.084),flame(th,r,-1.33,.034,.068)),flame(th,r,-.40,.044,.070)));
        far=mix(far,vec3(1.25,.115,.165),min(1.,f+.75*smoothstep(1.018,1.004,r)));}
    }
    if(on<1.){near=pow(texture2D(moon,d/RM*.5+.5).rgb,vec3(2.2))*vec3(.80,.93,1.10)*.0052+vec3(.95,.97,1.)*.09*exp(min(dm,0.)*26.);}      /* 地球照，和滲進邊緣的一點光 */
    far*=E.x;near*=E.x;
  }
  /* 光暈：每個光點各自散開。暗的地方是金色，亮到底就是白 */
  float b=0.,h=0.;for(int i=0;i<7;i++){vec2 z=q-B[i].xy;float k=dot(z,z)+E.z;b+=B[i].z*pow(k,-.85);h+=B[i].w*exp(-sqrt(k)*V.z);}
  b*=.06;h*=V.y;vec2 a=vec2(b+h*mix(.42,1.,smoothstep(2.,30.,V.y)),b+h);a*=a/(a+V.w);
  near+=a.x*mix(G,vec3(1.),a.x/(a.x+1.2));far+=a.y*mix(G,vec3(1.),a.y/(a.y+1.2));
  vec3 o=mix(film(near,gl_FragCoord.xy),film(far,gl_FragCoord.xy),on);
  o=mix(o,vec3(1.),clamp(.5+min(1.-r,dm)/px,0.,1.)*E.y);                                /* 光球：月亮外面、太陽裡面 */
  gl_FragColor=vec4(mix(o,BG,E.w),1.);}`;

  /* 跟著捲動改變的量：[進度, 值]，中間平滑接起來 */
  const key = (p, k) => { let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++; return mix(k[i][1], k[i + 1][1], ramp(p, k[i][0], k[i + 1][0])) };
  const SEE = [[.11, 2.2], [.2, .8], [.28, .36], [.46, 0]];                            /* 日冕：眼睛適應亮光，就看不見了 */
  const SPOT = [[.15, 0], [.185, .12], [.27, 1.6], [.31, 1.5], [.42, .06], [.5, 0]], PEARL = [[.15, 0], [.19, .11], [.23, .1], [.3, 0]];      /* 鑽石、旁邊的珠子 */
  const LONG = [[.3, .22], [.46, .36], [.76, .7]], flood = p => p < .27 ? 0 : Math.exp(p < .46 ? key(p, [[.27, -4], [.36, 0], [.46, .7]]) : .7 + 11.3 * Math.pow((p - .46) / .32, 1.12));      /* 漫開的光：往外衰減的長度、亮度 */
  /* 月緣的谷地：離接觸點幾度、多深。太陽先從谷地透出來，就是貝利珠；中間那顆最深，後來變成鑽石。露出彎月形以後，光照弧長分配 */
  const RAD = Math.PI / 180, TILT = 20 * RAD, VALE = [[0, .0060], [-7, .0036], [6.5, .0040], [-12.5, .0030], [13.5, .0022], [-19, .0024], [21, .0018]], FAT = [.28, .2, .2, .11, .11, .05, .05], bead = new Array(28).fill(0);
  const STAR = [-1.9, 2.7, .5, 1.7, 2.9, .35, -3.6, .5, .4, 4.3, 1.9, .55, -5, 1.6, .3, 3.1, -1.5, .3, -.9, 3.4, .28, 5.4, .2, .4, -4.4, -1.2, .25];      /* 幾顆淡淡的星：位置、亮度 */

  let g, me, geo = null, night = false, day = null; const cap = Solunar.captions(el), $ = s => el.querySelector(s), copy = $('.copy'), word = $('.hero-word'), sun = $('.hero-sun'), pin = $('.pin');
  const hex = s => { const m = s.length < 5 ? s.replace(/\w/g, '$&$&') : s; return [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16) / 255) };
  const tone = () => { night = getComputedStyle(document.documentElement).colorScheme.includes('dark'); if (g) g.set({ BG: hex(Solunar.css('--bg')) }) };
  /* 太陽在哪裡、多大，由樣式表決定（.hero-sun），這裡量一次；視窗改變大小才重量 */
  const measure = () => { const a = pin.getBoundingClientRect(), b = sun.getBoundingClientRect(); geo = [(b.left + b.width / 2 - a.left) / a.height, 1 - (b.top + b.height / 2 - a.top) / a.height, b.width / 2 / a.height] };
  me = Solunar.scene(el, {
    live: true,
    start() {
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.4e6 : 9e5 }); tone(); Solunar.theme(() => { tone(); me.redraw() }); if (!g) return;
      new ResizeObserver(() => { geo = null; me.redraw() }).observe(pin); g.onload = () => me.redraw(); g.set({ K: STAR }).texture('moon', Solunar.asset('moon.webp'));
    },
    frame(p, t, dt) {
      cap(p); copy.style.opacity = (1 - ramp(p, .27, .37)).toFixed(3); copy.style.visibility = p > .37 ? 'hidden' : 'visible'; word.style.setProperty('--hero-i', (1 - .78 * ramp(p, .13, .27)).toFixed(3)); word.style.setProperty('--hero-k', (ramp(p, .16, .27) - .8 * ramp(p, .28, .37)).toFixed(3));
      const bright = !night && p > .56; if (bright !== day) { day = bright; el.classList.toggle('dark', !bright); Solunar.bar(bright ? 'light' : 'dark') }
      if (!g) return; if (!geo) measure();
      const m = .003 + .19 * p + .55 * Math.max(0, p - .2) ** 2, wide = ramp(p, .27, .42);
      VALE.forEach(([a, deep], i) => {
        const on = clamp((m * Math.cos(a * RAD) - (RM - 1) + deep) / .0035), t = TILT + mix(a, a * 3, wide) * RAD;
        bead[i * 4] = Math.cos(t); bead[i * 4 + 1] = Math.sin(t); bead[i * 4 + 2] = on * mix(key(p, i ? PEARL : SPOT), key(p, SPOT) * FAT[i], wide); bead[i * 4 + 3] = FAT[i];
      });
      g.set({ S: geo, M: [-m * Math.cos(TILT), -m * Math.sin(TILT)], B: bead, G: [1, .64, .25], E: [key(p, SEE), ramp(p, .15, .19), .0006 + .012 * wide, ramp(p, .7, .82)], V: [0, flood(p), 1 / key(p, LONG), mix(.4, .06, wide)] }).draw(t, dt);
    }
  });
});
