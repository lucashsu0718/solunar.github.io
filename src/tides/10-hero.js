/* 開場：月光下的海，Tides 五個字母立在海平面上。往下滑，潮水漲過字母，鏡頭跟著沉進海裡。 */
Tides.add(() => {
  const el = document.querySelector('.hero'), { ramp, mix } = Tides; if (!el) return;
  const FRAG = `
uniform float rise,dive,hz,FILL;uniform vec3 M;uniform vec4 B;uniform sampler2D moon,title;
vec4 word(vec2 q,float soft){vec2 u=(q-vec2(B.x-B.z*.5,B.y))/B.zw;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);float a=texture2D(title,vec2(u.x,u.y*FILL),soft*5.).a;
  vec3 c=mix(vec3(.10,.14,.20),vec3(.93,.97,1.04),pow(smoothstep(-.1,.95,u.y),1.1));return vec4(c,a*(1.-soft*.35));}
vec3 sky(vec2 q,float soft){
  float h=max(0.,q.y-hz),d=distance(q,M.xy);vec3 tint=vec3(.60,.76,.98);
  vec3 c=mix(vec3(.0058,.0145,.0275),vec3(.0003,.0008,.0028),smoothstep(0.,.36,h));
  c+=tint*(.0055*exp(-d*3.2)+.060*exp(-max(0.,d-M.z)*19.));
  float w=fbm(vec2(q.x*2.1+T*.006,q.y*9.+3.));c+=tint*smoothstep(.44,.95,w)*(.004+.07*exp(-d*4.6))*smoothstep(0.,.07,h);
  if(soft<.01){vec2 s=q*R.y/2.6,id=floor(s/9.);float k=hash(id);if(k>.968){vec2 o=(vec2(hash(id+3.1),hash(id+7.7))*.7+.15)*9.;float z=length(s-id*9.-o);c+=vec3(.8,.9,1.)*exp(-z*z*1.6)*(k-.968)*9.*(.65+.35*sin(T*1.3+k*900.))*smoothstep(.02,.2,h)*(1.-exp(-max(0.,d-M.z)*9.));}}
  if(d<M.z*(1.+soft)){vec2 u=(q-M.xy)/M.z*.5+.5;vec4 m=texture2D(moon,u,soft*4.);float e=smoothstep(M.z*(1.+soft*.5),M.z*(.985-soft*.6),d);c=mix(c,pow(m.rgb,vec3(2.3))*vec3(1.62,1.66,1.72)+.004,e*max(m.a,soft));}
  vec4 t=word(q,soft);return mix(c,t.rgb*t.rgb*1.15,t.a);}
vec3 sea(vec2 p){
  float dy=max(hz-p.y,.0012),z=.62/dy;vec2 w=vec2(p.x*z,z+T*.16);float fp=z*z/(.62*R.y);
  vec2 s=vec2(0.);float f=2.6,a=.030,lost=0.;vec2 dir=vec2(.30,.95);
  for(int i=0;i<8;i++){float k=1./(1.+pow(f*fp*1.6,2.));float n=noise(w*f*.31+float(i)*7.3)*5.5;float ph=dot(dir,w)*f+T*sqrt(f)*.95+n;s+=dir*cos(ph)*a*k;lost+=a*(1.-k);f*=1.66;a*=.93;dir=mat2(.52,.855,-.855,.52)*dir;if(dir.y<0.)dir=-dir;}
  s.x*=.7;s.y*=1.12;
  vec3 v=vec3(p.x,-dy,1.),n=normalize(vec3(-s.x,1.,-s.y)),r=reflect(v,n);r.y=abs(r.y);vec2 q=vec2(r.x,r.y)/max(r.z,.2)+vec2(0.,hz);
  float ct=clamp(dot(normalize(-v),n),0.,1.),F=.03+.97*pow(1.-ct,4.);
  vec3 c=vec3(.0003,.0022,.0052)+vec3(.0,.0042,.0072)*max(0.,s.y+.05)*4.;
  c+=sky(q,.16+.3*smoothstep(0.,.5,dy))*F*1.25;
  /* 遠方看不清一個個的波，用平均的波面傾斜算出整條月光 */
  vec2 need=vec2((M.x-p.x)*.5,(M.y-hz-dy)*.5);float g=exp(-dot(need*need,vec2(1./.0022,1./.034)));float sp=pow(noise(vec2(w.x*10.,w.y*3.6)+T*.7),4.);
  c+=vec3(.78,.92,1.10)*g*(.018+.62*sp)*smoothstep(0.,.3,lost*2.4)*(1.-.8*word(vec2(p.x,2.*hz-p.y),.1).a);
  return c;}
vec3 under(vec2 p,float top){
  float d=max(0.,top-p.y);vec3 c=mix(vec3(.0006,.017,.050),vec3(.0001,.0012,.0050),smoothstep(0.,.9,d));
  vec2 o=p-vec2(M.x*.5,top+.5);float a=atan(o.x,-o.y);float ray=noise(vec2(a*5.+T*.05,T*.06))*noise(vec2(a*11.-T*.07,3.7));c+=vec3(.012,.085,.14)*smoothstep(.12,.6,ray)*exp(-d*2.6);
  vec2 g=(p+vec2(T*.004,T*.011))*R.y/9.;vec2 id=floor(g);float k=hash(id);if(k>.986)c+=vec3(.10,.22,.28)*exp(-dot(fract(g)-.5,fract(g)-.5)*30.)*.06*exp(-d*1.5);
  return c;}
void main(){
  vec2 p=vec2(gl_FragCoord.x-.5*R.x,gl_FragCoord.y)/R.y;
  float l=mix(-.14,1.34,dive)+.010*sin(p.x*7.+T*1.5)+.005*sin(p.x*17.-T*2.1)+.018*(noise(vec2(p.x*4.,T*.7))-.5);
  vec3 c;
  if(p.y>l){c=p.y>hz?sky(p,0.):sea(p);float e=p.y-l;c=mix(c,vec3(.02,.07,.11),exp(-e*120.)*step(.001,dive));}
  else{c=under(p,l);float e=l-p.y;c+=vec3(.10,.30,.42)*exp(-e*260.)+vec3(.0,.02,.04)*exp(-e*30.);}
  c*=1.-smoothstep(.70,1.,dive);
  gl_FragColor=vec4(film(c*1.9,gl_FragCoord.xy),1.);}`;
  /* 字母先畫在一張透明的畫布上，再當成立在海上的看板 */
  function title() {
    const c = document.createElement('canvas'), x = c.getContext('2d'), set = s => { x.font = `600 ${s}px "Tides Sans"`; if ('letterSpacing' in x) x.letterSpacing = -.036 * s + 'px'; x.fillStyle = '#fff' };
    c.width = 1024; c.height = 512; set(300); let m = x.measureText('Tides'); const s = 300 * 1012 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft); set(s); m = x.measureText('Tides'); const h = m.actualBoundingBoxAscent + 3;
    x.fillText('Tides', m.actualBoundingBoxLeft + 6, 512 - 1); return { c, h: h / 1024, fill: h / 512 };
  }
  let g, asp = .4, me; const cap = Tides.captions(el), copy = el.querySelector('.copy'), pin = el.querySelector('.pin');
  me = Tides.scene(el, {
    live: true,
    async start() {
      g = Tides.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.5e6 : 8.5e5 }); if (!g) return; g.onload = () => me.redraw();
      await document.fonts.load('600 260px "Tides Sans"', 'Tides').catch(() => { }); const t = title(); asp = t.h; g.set({ FILL: t.fill }).texture('title', t.c, { mip: true }); g.texture('moon', Tides.asset('moon.webp')).then(() => el.classList.add('lit'));
    },
    frame(p, t, dt) {
      cap(p); copy.style.opacity = (1 - ramp(p, .03, .16)).toFixed(3); copy.style.visibility = p > .16 ? 'hidden' : 'visible'; if (!g) return;
      const a = pin.clientWidth / pin.clientHeight, tall = a < .9, wide = tall ? a * .86 : Math.min(a * .56, .95), high = wide * asp, hz = tall ? .47 : .40;
      const rise = ramp(p, .05, .55), dive = ramp(p, .5, 1), up = ramp(p, 0, .6);
      const r = tall ? a * .27 : .115, y = tall ? .775 : .845;
      g.set({ hz: hz + dive * .06, rise, dive, M: [tall ? a * .10 : a * .355, y + up * .02, r * (1 + up * .10)], B: [0, hz + dive * .06 - rise * high * 1.12, wide, high] }).draw(t, dt);
    }
  });
});
