/* 互動圖。位置都用球面幾何算出來，畫面是即時產生的 SVG。 */
const RAD=Math.PI/180, S=d=>Math.sin(d*RAD), Co=d=>Math.cos(d*RAD), Tn=d=>Math.tan(d*RAD);
const NI='#eef1ff', ND='#a9b4e0', NIGHT='#172048';
const f1=v=>(Math.round(v*10)/10).toString();
const mod=(a,n)=>((a%n)+n)%n;
const V=n=>`var(--${n})`;
const G={
 T:(x,y,s,c,z=14,a='middle',b=0,h)=>`<text x="${f1(x)}" y="${f1(y)}" fill="${c}" font-size="${z}" text-anchor="${a}"${b?' font-weight="700"':''}${h?` stroke="${h}" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round"`:''}>${s}</text>`,
 L:(x1,y1,x2,y2,c,w=1.5,d,o)=>`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}"${d?` stroke-dasharray="${d}"`:''}${o?` opacity="${o}"`:''}/>`,
 H:(x,y,a,c,s=8)=>`<polygon points="${f1(x)},${f1(y)} ${f1(x-s*Math.cos(a-.42))},${f1(y-s*Math.sin(a-.42))} ${f1(x-s*Math.cos(a+.42))},${f1(y-s*Math.sin(a+.42))}" fill="${c}"/>`,
 A:(x1,y1,x2,y2,c,w=1.8,d,s=8)=>{const a=Math.atan2(y2-y1,x2-x1);return G.L(x1,y1,x2-s*.7*Math.cos(a),y2-s*.7*Math.sin(a),c,w,d)+G.H(x2,y2,a,c,s)},
 C:(x,y,r,f='none',s,w=1.5,d,o)=>`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${f}"${s?` stroke="${s}" stroke-width="${w}"`:''}${d?` stroke-dasharray="${d}"`:''}${o?` opacity="${o}"`:''}/>`,
 P:(p,c,w=1.8,d,f='none',o,cl)=>`<path d="M${p.map(q=>f1(q[0])+' '+f1(q[1])).join('L')}${cl?'Z':''}" fill="${f}"${c?` stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="${d?'butt':'round'}"`:''}${d?` stroke-dasharray="${d}"`:''}${o?` opacity="${o}"`:''}/>`,
 /* 折線加箭頭。線停在箭頭裡面，粗線的圓頭才不會從箭尖凸出來 */
 PA:(p,c,w=1.8,d,s=8)=>{const n=p.length,e=p[n-1];let i=n-2;while(i>0&&Math.hypot(p[i][0]-e[0],p[i][1]-e[1])<s*.75)i--;const a=Math.atan2(e[1]-p[i][1],e[0]-p[i][0]);return G.P([...p.slice(0,i+1),[e[0]-s*.7*Math.cos(a),e[1]-s*.7*Math.sin(a)]],c,w,d)+G.H(e[0]+1.5*Math.cos(a),e[1]+1.5*Math.sin(a),a,c,s)},
 arc:(x,y,r,a,b,k=40)=>Array.from({length:k+1},(_,i)=>{const t=a+(b-a)*i/k;return[x+r*Co(t),y-r*S(t)]}),
 sun:(x,y,r=13)=>{let s=G.C(x,y,r,'#f7b22a');for(let i=0;i<12;i++)s+=G.L(x+(r+3)*Co(i*30),y+(r+3)*S(i*30),x+(r+6.5)*Co(i*30),y+(r+6.5)*S(i*30),'#f7b22a',2);return s},
 star:(x,y,r=7,c='#ffd95a')=>{let p='';for(let i=0;i<10;i++){const q=i%2?r*.45:r;p+=`${f1(x+q*Co(i*36-90))},${f1(y+q*S(i*36-90))} `}return`<polygon points="${p}" fill="${c}"/>`},
 half:(x,y,r,dir,lit='#f4f1e0',dark='#3a4470',edge)=>{const a=[x+r*Co(dir+90),y-r*S(dir+90)],b=[x+r*Co(dir-90),y-r*S(dir-90)];return G.C(x,y,r,dark)+`<path d="M${f1(a[0])} ${f1(a[1])}A${r} ${r} 0 0 1 ${f1(b[0])} ${f1(b[1])}Z" fill="${lit}"/>`+(edge?G.C(x,y,r,'none',edge,1):'')},
 /* phase drawn with the lit limb on the right for 0<e<180, then rotated */
 moon:(x,y,r,e,rot=0,dark='#39436f',lit='#f6f2de',edge)=>{e=mod(e,360);const k=Co(e),w=e<180;let s=G.C(x,y,r,dark);if(e>3&&e<357){const rx=r*Math.abs(k);s+=`<path d="M${f1(x)} ${f1(y-r)}A${f1(r)} ${f1(r)} 0 0 ${w?1:0} ${f1(x)} ${f1(y+r)}A${f1(rx)} ${f1(r)} 0 0 ${w?(k>0?0:1):(k>0?1:0)} ${f1(x)} ${f1(y-r)}Z" fill="${lit}"/>`}if(edge)s+=G.C(x,y,r,'none',edge,1);return`<g transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})">${s}</g>`},
 man:(x,y,a,c,s=1.2)=>{const u=[Co(a),-S(a)],p=[-u[1],u[0]],q=(i,j)=>[x+s*(i*u[0]+j*p[0]),y+s*(i*u[1]+j*p[1])],l=(m,n)=>G.L(m[0],m[1],n[0],n[1],c,2.4*s),h=q(17,0);return l(q(0,-3.2),q(6,0))+l(q(0,3.2),q(6,0))+l(q(6,0),q(12.5,0))+l(q(9.5,-4.5),q(9.5,4.5))+G.C(h[0],h[1],3.6*s,c)}
};
let UID=window.__UID0||0;
const svgWrap=(w,h,b,l)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${l}">${b}</svg>`;
const hhmm=t=>{t=mod(Math.round(t*60),1440);const h=Math.floor(t/60),m=t%60;return h+':'+String(m).padStart(2,'0')};
const hName=t=>{t=mod(t,24);return t<4.5?'深夜':t<7?'清晨':t<11?'上午':t<13.5?'中午':t<17?'下午':t<19.5?'傍晚':'晚上'};
const LUN=['','初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
const phaseName=e=>{e=mod(e,360);return e<8||e>352?'新月':e<78?'眉月':e<102?'上弦月':e<168?'盈凸月':e<192?'滿月':e<258?'虧凸月':e<282?'下弦月':'殘月'};

/* ---------- small UI kit ---------- */
function shell(el){el.querySelectorAll('.stage,.readout,.ctl').forEach(x=>x.remove());const st=document.createElement('div');st.className='stage';const rd=document.createElement('div');rd.className='readout';rd.setAttribute('aria-live','polite');const ct=document.createElement('div');ct.className='ctl';const cap=el.querySelector('figcaption');el.insertBefore(st,cap);el.insertBefore(rd,cap);el.insertBefore(ct,cap);return{st,rd,ct}}
function slider(ct,label,min,max,step,val,fmt,on){const w=document.createElement('label');w.className='sl';w.innerHTML=`<span class="sl-t">${label}</span><output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;const i=w.querySelector('input'),o=w.querySelector('output');const u=()=>{o.textContent=fmt(+i.value)};i.addEventListener('input',()=>{u();on(+i.value)});u();ct.append(w);return{set(v){i.value=v;u()},get:()=>+i.value,el:w}}
function chips(ct,items,on,label){const w=document.createElement('div');w.className='chips';if(label)w.innerHTML=`<span class="chips-t">${label}</span>`;const bs=items.map(([t,v])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',()=>{on(v);mark(v)});b._v=v;w.append(b);return b});const mark=v=>bs.forEach(b=>b.setAttribute('aria-pressed',String(b._v===v)));ct.append(w);return{mark,el:w}}
function playBtn(ct,tick,stopAt){const b=document.createElement('button');b.type='button';b.className='play';let on=false,raf,last;const lab=()=>b.textContent=on?'暫停':'播放';const loop=ts=>{if(!on)return;if(last&&ts-last<30){raf=requestAnimationFrame(loop);return}const dt=Math.min(60,ts-(last||ts));last=ts;if(tick(dt/1000)===false){on=false;lab();return}raf=requestAnimationFrame(loop)};const live=()=>ct.parentNode?.querySelector('.readout')?.setAttribute('aria-live',on?'off':'polite');b.addEventListener('click',()=>{on=!on;last=0;lab();live();if(on)raf=requestAnimationFrame(loop)});lab();ct.append(b);return{stop(){on=false;lab()}}}

const SIM={};

/* ---------- 日月的位置：首頁的月曆、開場和場景都用這裡 ---------- */
function ephem(J){const g=357.529+.98560028*J,L=280.459+.98564736*J+1.915*S(g)+.02*S(2*g);const M=134.963+13.064993*J,D=297.850+12.190749*J,F=93.272+13.22935*J;
 const lam=218.316+13.176396*J+6.289*S(M)+1.274*S(2*D-M)+.658*S(2*D)+.214*S(2*M)-.186*S(g)-.114*S(2*F),bet=5.128*S(F)+.281*S(M+F)+.278*S(M-F)+.173*S(2*D-F);
 const eq=(l,b)=>{const o=23.437;return{ra:Math.atan2(S(l)*Co(o)-Tn(b)*S(o),Co(l))/RAD,dec:Math.asin(S(b)*Co(o)+Co(b)*S(o)*S(l))/RAD}};
 return{sun:eq(L,0),moon:eq(lam,bet),e:mod(lam-L,360)}}
function skyNow(d=new Date()){const J=d.getTime()/864e5+2440587.5-2451545,lat=25.04,lon=121.56;
 /* lunar date: whole days (UTC+8) since the last new moon */const dn=x=>Math.floor(x+.5+8/24+.00001),end=dn(J)+.5-8/24;let j=end-ephem(end).e/12.19;for(let i=0;i<4;i++)j-=(mod(ephem(j).e+180,360)-180)/12.19;
 /* rise, transit, set during today's calendar day in Taipei */const J0=dn(J)-.5-8/24,out={sun:{},moon:{}};
 for(const k of['sun','moon']){const h0=k==='sun'?-.833:.12;let pa=null,ph=null;for(let m=0;m<=1440;m+=2){const Jt=J0+m/1440,q=ephem(Jt)[k],H=mod(280.4606+360.9856474*Jt+lon-q.ra+180,360)-180,a=Math.asin(S(lat)*S(q.dec)+Co(lat)*Co(q.dec)*Co(H))/RAD;
   if(pa!==null){if(pa<h0&&a>=h0)out[k].rise=m/60;if(pa>=h0&&a<h0)out[k].set=m/60;if(ph<0&&H>=0&&H-ph<90){out[k].noon=m/60;out[k].dec=q.dec}}pa=a;ph=H}}
 return{e:ephem(J).e,lunar:Math.max(1,Math.min(30,dn(J)-dn(j)+1)),...out}}
/* 任一時刻（儒略日，從 J2000 起算）太陽和月亮在臺北天空的位置；v 是（東, 北, 上）單位向量 */
function skyAt(J,lat=25.04,lon=121.56){const q=ephem(J),g=280.4606+360.9856474*J+lon;const b=k=>{const H=mod(g-q[k].ra+180,360)-180,d=q[k].dec,v=[-Co(d)*S(H),Co(lat)*S(d)-S(lat)*Co(d)*Co(H),S(lat)*S(d)+Co(lat)*Co(d)*Co(H)];return{H,dec:d,v,alt:Math.asin(v[2])/RAD,az:mod(Math.atan2(v[0],v[1])/RAD,360)}};return{e:q.e,sun:b('sun'),moon:b('moon')}}
/* 站在地上看，月亮亮面朝哪個方向（以畫面右方為 0°、逆時針為正） */
function litAngle(m,s){const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],h=Math.hypot(m[0],m[1])||1e-9,up=[-m[2]*m[0]/h,-m[2]*m[1]/h,h],rt=[m[1]/h,-m[0]/h,0];return Math.atan2(dot(s,up),dot(s,rt))/RAD}
function mountSims(root){root.querySelectorAll('[data-sim]:not([data-on])').forEach(el=>{el.dataset.on=1;try{SIM[el.dataset.sim](el,JSON.parse(el.dataset.o||'{}'))}catch(err){console.error(el.dataset.sim,err)}})}
