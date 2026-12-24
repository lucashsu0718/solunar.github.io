/* 開場：日全食，再到第三次接觸，太陽從右邊露出來，光漫成下一段的底色。
   面向南方看：上北、左東、右西。月亮往東（左）走，所以太陽的右緣先出來。
   長度都以太陽半徑為 1，圓心在太陽；亮度是線性的，最後才用 film() 壓進螢幕。 */
Solunar.add(() => {
  const el = document.querySelector('.hero'), { ramp, mix, clamp, still } = Solunar; if (!el) return;
  const RM = 1.035;      /* 月亮的視半徑，比太陽大一點才會全食 */
  const FRAG = `
#define RM ${RM}
uniform vec3 S,BG,G;uniform vec2 M;uniform vec4 E;uniform vec3 B[7];uniform sampler2D moon;
/* S：太陽圓心與半徑（畫面高度為 1）　M：月亮圓心　E：日冕、光球、地球照的曝光、淡到底色　B：露出來的光點（位置、光量）　G：光的顏色 */
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/* 梯度雜訊，角度方向每 n 格接回起點，atan 的 ±π 就沒有接縫 */
float pn(vec2 p,float n){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float a=mod(i.x,n),b=mod(i.x+1.,n);
  vec4 h=6.2832*vec4(h1(vec2(a,i.y)),h1(vec2(b,i.y)),h1(vec2(a,i.y+1.)),h1(vec2(b,i.y+1.)));
  return mix(mix(cos(h.x)*f.x+sin(h.x)*f.y,cos(h.y)*(f.x-1.)+sin(h.y)*f.y,u.x),mix(cos(h.z)*f.x+sin(h.z)*(f.y-1.),cos(h.w)*(f.x-1.)+sin(h.w)*(f.y-1.),u.x),u.y);}
vec3 corona(vec2 q,float r,float px){
  vec2 k=mat2(.94,.342,-.342,.94)*q;float th=atan(k.x,k.y),l=log(r),g=1.-1./(r*r),lat=asin(clamp(k.y/r,-1.,1.)),w=step(0.,k.x);
  float u=(th-.30*sin(2.*th)*g)/6.2832;u+=.010*pn(vec2(u*11.,l*1.6+T*.004),11.)*(.2+g);
  float c=6.2832*r/px,f=pn(vec2(u*31.,l*1.2+T*.006),31.)*1.0;
  f+=pn(vec2(u*83.,l*1.7+9.),83.)*.9*smoothstep(1.5,5.,c/83.);f+=pn(vec2(u*197.,l*2.2+4.),197.)*.7*smoothstep(1.5,5.,c/197.);f+=pn(vec2(u*431.,l*2.6+2.),431.)*.5*smoothstep(1.5,5.,c/431.);
  float s=exp(-pow((lat-mix(-.10,.07,w))/mix(.62,.17,smoothstep(1.,3.2,r)),2.))+.45*exp(-pow((lat-mix(.62,-.52,w))/mix(.30,.10,smoothstep(1.,2.6,r)),2.));
  float I=3.2*pow(r,-20.)+(.50+.50*s)*.95*pow(r,-5.5)+.42*s*pow(r,-2.4);
  I*=exp(1.5*f*smoothstep(.98,1.25,r));I*=smoothstep(9.,2.,r);
  return I*mix(vec3(.90,.95,1.02),vec3(1.,.99,.97),exp(-(r-1.)*3.));}
void main(){
  vec2 q=(gl_FragCoord.xy/R.y-S.xy)/S.z;float px=1./(S.z*R.y),r=length(q);
  if(E.w>.999){gl_FragColor=vec4(BG,1.);return;}
  vec2 d=q-M;float dm=length(d)-RM,on=smoothstep(-px,px,dm);vec3 c=vec3(0.);
  if(on>0.&&E.x>.002)c+=corona(q,max(r,1.),px)*E.x*on;
  if(dm<0.){vec4 m=texture2D(moon,d/RM*.5+.5);c+=pow(m.rgb,vec3(2.2))*vec3(.80,.93,1.10)*E.z*(1.-on);}
  /* 光球：月亮外面、太陽裡面 */
  float t=clamp(.5+min(1.-r,dm)/px,0.,1.);c+=G*t*E.y*30.;
  /* 光暈：每個光點各自散開，近處很亮、遠處慢慢變暗 */
  float b=0.;for(int i=0;i<7;i++){vec2 z=q-B[i].xy;float z2=dot(z,z);b+=B[i].z*(.004/(z2+.0008)+.0012/pow(z2+.0012,1.5));}
  c+=G*b;
  vec3 o=film(c,gl_FragCoord.xy);gl_FragColor=vec4(mix(o,BG,E.w),1.);}`;
  const ANG = [20, 14, 25, 8.5, 31, 2, 38].map(a => a * Math.PI / 180), DEEP = [.0050, .0032, .0028, .0024, .0022, .0014, .0012], bead = new Array(21).fill(0);      /* 月緣的谷地：角度和深度 */
  let g, me, geo = null, night = false; const cap = Solunar.captions(el), copy = el.querySelector('.copy'), word = el.querySelector('.hero-word'), sun = el.querySelector('.hero-sun'), pin = el.querySelector('.pin');
  const hex = s => { const m = s.match(/^#(\w)(\w)(\w)$/) ? s.replace(/\w/g, '$&$&') : s; return [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16) / 255) };
  const measure = () => { const a = pin.getBoundingClientRect(), b = sun.getBoundingClientRect(); geo = [(b.left + b.width / 2 - a.left) / a.height, 1 - (b.top + b.height / 2 - a.top) / a.height, b.width / 2 / a.height] };
  const tone = () => { night = getComputedStyle(document.documentElement).colorScheme.includes('dark'); if (g) g.set({ BG: hex(Solunar.css('--bg')) }) };
  let day = null;
  me = Solunar.scene(el, {
    live: true,
    start() { g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.4e6 : 9e5 }); tone(); Solunar.theme(() => { tone(); me.redraw() }); new ResizeObserver(() => { geo = null; me.redraw() }).observe(pin); if (g) { g.onload = () => me.redraw(); g.texture('moon', Solunar.asset('moon.webp')) } },
    frame(p, t, dt) {
      cap(p); copy.style.opacity = (1 - ramp(p, .24, .38)).toFixed(3); copy.style.visibility = p > .38 ? 'hidden' : 'visible'; word.style.setProperty('--hero-k', ramp(p, .16, .3).toFixed(3));
      const bright = !night && p > .62; if (bright !== day) { day = bright; el.classList.toggle('dark', !bright); Solunar.bar(bright ? 'light' : 'dark') }
      if (!g) return; if (!geo) measure();
      const m = .004 + .19 * p, a = 200 * Math.PI / 180, M = [m * Math.cos(a), m * Math.sin(a)], F = p < .14 ? 0 : (Math.exp((p - .14) * 13) - 1) * .02;
      ANG.forEach((x, i) => { const e = Math.max(0, m * Math.cos(x - ANG[0]) - (RM - 1) + DEEP[i]); bead[i * 3] = Math.cos(x); bead[i * 3 + 1] = Math.sin(x); bead[i * 3 + 2] = e > 0 ? F * Math.min(1, e / .004) * (i ? .35 : 1) : 0 });
      g.set({ S: geo, M, B: bead, G: night ? [1, .8, .5] : [1, .93, .82], E: [2.2 / (1 + F * 6), F > 0 ? 1 : 0, .006 / (1 + F * 6), ramp(p, .72, .9)] }).draw(t, dt);
    }
  });
});
