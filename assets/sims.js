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
 PA:(p,c,w=1.8,d,s=8)=>{const n=p.length,e=p[n-1];let i=n-2;while(i>0&&Math.hypot(p[i][0]-e[0],p[i][1]-e[1])<s*.6)i--;const a=Math.atan2(e[1]-p[i][1],e[0]-p[i][0]);return G.P(p,c,w,d)+G.H(e[0]+1.5*Math.cos(a),e[1]+1.5*Math.sin(a),a,c,s)},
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
/* ================= 1. top-down view + horizon view ================= */
SIM.sky=function(el,o){
 const moonMode=o.mode==='moon';let t=o.t??18,day=o.day??8,dir=o.dir??90,hide=false,exact=null;/* exact: exact elongation while a quiz answer is shown */const {st,rd,ct}=shell(el);
 function skyc(a){return a>6?['#7db9ea','#dcefFB','#17305c']:a>-6?['#3a4a92','#ffb870','#fff']:a>-14?['#1d2757','#5a4a7a','#fff']:['#121a3d','#27336b','#fff']}
 function draw(){
  const th=(t-12)*15, e=moonMode?(exact??(day-1)/29.53*360):dir, cx=170,cy=136,r=38,orb=112; let s='';
  for(let i=0;i<4;i++)s+=G.A(412,cy-66+i*44,366,cy-66+i*44,V('sun'),2.2);
  s+=G.T(388,cy-80,'太陽光',V('ink'),13,'middle',1);
  if(moonMode)s+=G.C(cx,cy,orb,'none',V('ink2'),1.1,'4 4');
  s+=G.C(cx,cy,r,V('day'))+`<path d="M${cx} ${cy-r}A${r} ${r} 0 0 0 ${cx} ${cy+r}Z" fill="${NIGHT}"/>`+G.C(cx,cy,r,'none',V('ink'),1.2);
  s+=G.PA(G.arc(cx,cy,17,200,490),V('path'),1.8,null,7);
  const px=cx+r*Co(th),py=cy-r*S(th),ex=Co(th+90),ey=-S(th+90);
  s+=G.L(px-72*ex,py-72*ey,px+72*ex,py+72*ey,V('ground'),2.4);
  s+=G.L(px,py,px+46*Co(th),py-46*S(th),V('ink2'),1.3,'3 4');
  s+=G.man(px,py,th,V('path'),1.25);
  s+=G.T(px+62*ex+11*Co(th),py+62*ey-11*S(th)+5,'東',V('axis'),15,'middle',1,V('paper'))+G.T(px-62*ex+11*Co(th),py-62*ey-11*S(th)+5,'西',V('ink2'),15,'middle',1,V('paper'));
  const Hs=th, Ho=mod(th-e+180,360)-180;
  const col=moonMode?V('blue'):V('eq'),Lx=moonMode?58:70,tip=[px+Lx*Co(e),py-Lx*S(e)];
  s+=G.A(px+(moonMode?0:0),py,tip[0],tip[1],col,2.6,null,10);
  s+=G.T(px+57*Co(th),py-57*S(th)+5,'天頂',V('ink2'),12.5,'middle',0,V('paper'));
  if(moonMode){const mx=cx+orb*Co(e),my=cy-orb*S(e);s+=G.half(mx,my,11,0,'#f6f2de','#39436f',V('ink'));}
  else{const q=[px+81*Co(e),py-81*S(e)];s+=G.star(q[0],q[1],8,V('eq'));const w=Math.abs(Co(e))<.55,side=q[0]>cx+40?-1:1;s+=G.T(q[0]+(w?side*13:0),q[1]+(w?5:(q[1]<40?24:-13)),'X 星',V('eq'),13,w?(side>0?'start':'end'):'middle',1,V('paper'))}
  s+=G.T(8,20,'俯視圖（北極上空）',V('ink2'),12.5,'start');
  /* horizon view, facing south */
  const alt=Math.asin(Math.max(-1,Math.min(1,Co(Hs)*Co(25))))/RAD,k=skyc(alt),y0=280,bh=150,by=y0+bh,g='sk'+(++UID);
  let z=`<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k[0]}"/><stop offset="1" stop-color="${k[1]}"/></linearGradient><clipPath id="${g}c"><rect x="0" y="${y0}" width="420" height="${bh}"/></clipPath></defs><rect x="0" y="${y0}" width="420" height="${bh}" fill="url(#${g})"/>`;
  const pos=H=>[210+176*S(H),by-116*Co(H)];
  z+=`<g clip-path="url(#${g}c)">`;
  if(alt<-6){let q=7;for(let i=0;i<46;i++){q=(q*73+41)%997;const a=q%420;q=(q*73+41)%997;z+=G.C(a,y0+q%bh,.9,'#fff',null,0,null,.6)}}
  z+=G.P(Array.from({length:37},(_,i)=>pos(-90+i*5)),alt>6?'#2b4a7a':'#dfe5ff',1.2,'4 5',undefined,.7);
  const hal=alt>6?null:'#1a2350';
  if(Co(Hs)>-.06){const p=pos(Hs);z+=G.sun(p[0],p[1],12)}
  const up=Co(Ho)>=-.02,p=pos(Ho);
  if(up){if(moonMode){z+=hide?G.C(p[0],p[1],15,'#8b93b8','#fff',1.4)+G.T(p[0],p[1]+6,'?','#fff',18,'middle',1):G.moon(p[0],p[1],15,e,Ho,alt>6?'#9cc3e6':'#39436f','#fffbe8',alt>6?'#5b86b5':'#aab4dd')}else z+=G.star(p[0],p[1],10,'#ffd95a')+G.T(p[0],p[1]-14,'X 星',alt>6?'#17305c':'#fff',13,'middle',1,hal)}
  z+='</g>'+`<rect x="0" y="${by}" width="420" height="28" fill="#4c5b3a"/>`+G.T(30,by+19,'東','#fff',14.5,'middle',1)+G.T(210,by+19,'南（面向南方）','#fff',13.5,'middle',1)+G.T(390,by+19,'西','#fff',14.5,'middle',1);
  z+=G.T(8,y0+18,'地平視角',k[2],12.5,'start');
  st.innerHTML=svgWrap(420,by+28,(hide?`<g opacity=".0">${s}</g>`+G.T(210,140,'先在心裡（或紙上）畫出俯視圖，再選答案',V('ink2'),14):s)+z,'俯視圖與地平視角對照');
  if(hide){rd.innerHTML='';return}
  const wh=!up?'在地平線下，現在看不到':Math.abs(Ho)<8?'在正南方中天':Ho<-78?'在東方地平線附近，正在升起':Ho>78?'在西方地平線附近，快要落下':Ho<0?'在東南方天空，還在往上爬':'在西南方天空，正在往下落';
  const tr=Math.round((12+e/15)*6)/6;
  if(moonMode){const near=e<14||e>346;rd.innerHTML=`<b>農曆${LUN[day]}${exact===null?'':'前後'}，${phaseName(e)}</b>。${hName(t)} ${hhmm(t)}，月亮${near&&up?'和太陽幾乎同方向，被陽光蓋住看不到':wh}。<br>這一天的月亮：約 ${hhmm(tr-6)} 升起、${hhmm(tr)} 中天、${hhmm(tr+6)} 落下。`}
  else rd.innerHTML=`<b>${hName(t)} ${hhmm(t)}</b>，太陽${Co(Hs)>.05?(Math.abs(Hs)<8?'在中天':S(Hs)<0?'在東邊天空':'在西邊天空'):Co(Hs)>-.05?(S(Hs)<0?'正從東方升起':'正從西方落下'):'在地平線下'}；X 星${wh}${up&&alt>-6?'（但天太亮，看不見）':''}。`;
 }
 const s1=slider(ct,'當地時刻',0,24,.5,t,v=>`${hName(v)} ${hhmm(v)}`,v=>{t=v;exact=null;draw()});
 let s2;
 if(moonMode)s2=slider(ct,'農曆日期',1,30,1,day,v=>LUN[v]+'　'+phaseName((v-1)/29.53*360),v=>{day=v;exact=null;draw()});
 else s2=slider(ct,'X 星的方向（與太陽夾角）',0,350,10,dir,v=>v===0?'和太陽同方向':v<=180?`太陽東側 ${v}°`:`太陽西側 ${360-v}°`,v=>{dir=v;draw()});
 if(moonMode){
  const qz=document.createElement('div');qz.className='quiz';ct.append(qz);
  const ph=[[45,4],[90,8],[135,12],[180,16],[225,19],[270,23],[315,27]];
  const start=()=>{let q;for(;;){const a=ph[Math.floor(Math.random()*ph.length)],tt=[18,21,0,3,6][Math.floor(Math.random()*5)],H=mod((tt-12)*15-a[0]+180,360)-180;if([-90,-45,0,45,90].includes(H)){q={a,tt,H};break}}
   t=q.tt;day=q.a[1];exact=q.a[0];hide=true;s1.set(t);const w={'-90':'東方地平線附近','-45':'東南方天空','0':'正南方中天','45':'西南方天空','90':'西方地平線附近'}[q.H];
   const nm=[...new Set([phaseName(q.a[0]),...ph.map(p=>phaseName(p[0])).sort(()=>Math.random()-.5)])].slice(0,4).sort(()=>Math.random()-.5);
   qz.innerHTML=`<p><b>${hName(t)} ${t} 時</b>，月亮在<b>${w}</b>。今天是什麼月相？</p>`;s1.el.hidden=s2.el.hidden=true;
   const row=document.createElement('div');row.className='chips';nm.forEach(m=>{const b=document.createElement('button');b.type='button';b.textContent=m;b.onclick=()=>{const ok=m===phaseName(q.a[0]);hide=false;s1.el.hidden=s2.el.hidden=false;s2.set(day);draw();qz.innerHTML=`<p class="${ok?'ok':'no'}"><b>${ok?'答對了':'不是'+m+'，是'+phaseName(q.a[0])}</b>。${t} 時的人在俯視圖的${{18:'正上方',21:'左上方',0:'左方',3:'左下方',6:'正下方'}[t]}，月亮在${w}，和太陽夾 ${q.a[0]<=180?q.a[0]:360-q.a[0]}°（太陽${q.a[0]<180?'東':'西'}側）。</p>`;more()};row.append(b)});qz.append(row);draw()};
  const more=()=>{const b=document.createElement('button');b.type='button';b.className='go';b.textContent='再出一題';b.onclick=start;qz.append(b)};
  qz.innerHTML='<p>看懂了就隨機考考自己：</p>';const b=document.createElement('button');b.type='button';b.className='go';b.textContent='出一題月相判斷';b.onclick=start;qz.append(b);
 }
 draw();
};

/* ================= 2. celestial dome ================= */
const sunDec=d=>23.44*S((d-80)/365.25*360);
const md=d=>{const x=new Date(Date.UTC(2025,0,1+Math.round(d)-1));return`${x.getUTCMonth()+1} 月 ${x.getUTCDate()} 日`};
function domeInfo(phi,dec){const c=-Tn(phi)*Tn(dec);const alt=90-Math.abs(phi-dec);let r={alt,dir:Math.abs(phi-dec)<.6?'頭頂（天頂）':dec<phi?'天頂偏南':'天頂偏北'};
 if(Math.abs(phi)>89.4){r.k=dec*phi>0.2?'up':dec*phi<-0.2?'down':'edge';r.alt=Math.abs(dec);return r}
 if(c<=-1)r.k='up';else if(c>=1)r.k='down';else{r.k='rs';r.H=Math.acos(c)/RAD;const A=Math.acos(Math.max(-1,Math.min(1,S(dec)/Co(phi))))/RAD;r.off=90-A}return r}
function domeSVG(phi,dec,H,o={}){const cx=210,cy=178,R0=146,e=21;const pr=(E,N,U)=>[cx+R0*N,cy-R0*(U*Co(e)-E*S(e))];
 const body=(d,h)=>[-Co(d)*S(h),Co(phi)*S(d)-S(phi)*Co(d)*Co(h),S(phi)*S(d)+Co(phi)*Co(d)*Co(h)];
 let s=G.C(cx,cy,R0,V('soft'),V('rule'),1.2);const hz=Array.from({length:73},(_,i)=>pr(S(i*5),Co(i*5),0));
 const track=(d,c,w,main)=>{let up=[],dn=[],out='';const fl=(a,u)=>{if(a.length>1)out+=u?G.P(a,c,w,main?null:'5 5'):G.P(a,c,Math.max(1,w-1),'2 5',undefined,.55)};let cur=null;for(let h=-180;h<=180;h+=3){const v=body(d,h),u=v[2]>=-.001;if(cur===null)cur=u;const q=pr(...v);if(u!==cur){(cur?up:dn).push(q);fl(cur?up:dn,cur);up=[];dn=[];cur=u}(u?up:dn).push(q)}fl(cur?up:dn,cur);return out};
 let below='',above='';
 s+=G.P(hz,V('ground'),2,null,V('ground'),null,1).replace('<path','<path fill-opacity=".28"');
 s+=G.L(...pr(0,-1,0),...pr(0,1,0),V('ground'),1.2)+G.L(...pr(-1,0,0),...pr(1,0,0),V('ground'),1.2);
 s+=G.P(Array.from({length:37},(_,i)=>pr(0,Co(i*5),S(i*5))),V('ink2'),1,'3 5',undefined,.7);
 (o.refs||[]).forEach(r=>{s+=track(r[0],r[1],1.5,false)});
 s+=track(dec,V('path'),3.2,true);
 const pole=phi>=0?[0,Co(phi),S(phi)]:[0,-Co(phi),-S(phi)],pp=pr(...pole);
 s+=G.L(cx,cy,pp[0]+(pp[0]-cx)*.1,pp[1]+(pp[1]-cy)*.1,V('axis'),2.4);
 const lx=phi>=0?Math.min(414,pp[0]+12):Math.max(6,pp[0]-12);
 s+=G.T(Math.abs(phi)>66?pp[0]+(phi>=0?10:-10):lx,pp[1]-10,phi>=0?'天北極':'天南極',V('axis'),14,phi>=0?(lx>360?'end':'start'):(lx<60?'start':'end'),1,V('paper'));
 [-1,1].forEach(q=>{const h=q*42,a=body(dec,h-1.5),b=body(dec,h+1.5);if(a[2]>.02&&b[2]>.02){const u=pr(...a),w=pr(...b);s+=G.H(w[0],w[1],Math.atan2(w[1]-u[1],w[0]-u[0]),V('path'),11)}});
 const v=body(dec,H),q=pr(...v);if(v[2]>=-.02)s+=o.sun?G.sun(q[0],q[1],9):G.star(q[0],q[1],10,V('sun'));else s+=G.C(q[0],q[1],5,V('ink2'),null,0,null,.6);
 s+=G.man(cx,cy,90,V('ink'),1.05);
 s+=G.T(cx,cy-R0*Co(e)-8,'天頂',V('ink2'),13,'middle',1,V('paper'));
 const lab=(p,t,dx,dy)=>G.T(p[0]+dx,p[1]+dy,t,V('ink'),16,'middle',1,V('paper'));
 s+=lab(pr(0,-1,0),'南',-15,6)+lab(pr(0,1,0),'北',15,6)+lab(pr(1,0,0),'東',0,20)+lab(pr(-1,0,0),'西',0,-8);
 return svgWrap(420,338,s,'天球與天體的視運動軌跡')}
function domeText(i,isSun){if(i.k==='up')return['永不落下','—',`${f1(i.alt)}°，${i.dir}`,isSun?'24 小時（永晝）':'24 小時'];if(i.k==='down')return['永不升起','—','在地平線下',isSun?'0 小時（永夜）':'0 小時'];if(i.k==='edge')return['貼著地平線','—','0°','—'];
 const o=Math.abs(i.off)<.6?['正東','正西']:i.off>0?[`東偏北 ${f1(i.off)}°`,`西偏北 ${f1(i.off)}°`]:[`東偏南 ${f1(-i.off)}°`,`西偏南 ${f1(-i.off)}°`];const m=Math.round(i.H*2/15*60);return[o[0],o[1],`${f1(i.alt)}°，${i.dir}`,`${Math.floor(m/60)} 小時 ${m%60} 分`]}
const latName=p=>Math.abs(p)<.3?'赤道 0°':(p>0?'北緯 ':'南緯 ')+f1(Math.abs(p))+'°';
SIM.dome=function(el,o){const sun=o.mode==='sun';let phi=o.lat??25,dec=o.dec??40,doy=o.doy??172,H=0;const{st,rd,ct}=shell(el);
 function draw(){const d=sun?sunDec(doy):dec;const refs=sun?[[23.44,V('ecl')],[0,V('ink2')],[-23.44,V('blue')]]:[[0,V('eq')]];st.innerHTML=domeSVG(phi,d,H,{sun,refs});const i=domeInfo(phi,d),t=domeText(i,sun);
  rd.innerHTML=`<table class="ro"><tr><th>升起</th><th>中天</th><th>落下</th><th>${sun?'白天長度':'在地平線上'}</th></tr><tr><td>${t[0]}</td><td>${t[2]}</td><td>${t[1]}</td><td>${t[3]}</td></tr></table>`+(sun?`<p>${md(doy)}，太陽直射${Math.abs(d)<.4?'赤道':(d>0?'北緯 ':'南緯 ')+f1(Math.abs(d))+'°'}。虛線由北到南是夏至、春秋分、冬至的路線。</p>`:`<p>與天${phi>=0?'北':'南'}極的夾角是 ${f1(phi>=0?90-d:90+d)}°；紫色虛線是天球赤道。</p>`)}
 const s1=slider(ct,'所在緯度',-90,90,.5,phi,latName,v=>{phi=v;c.mark(null);draw()});
 const c=chips(ct,[['北極',90],['北極圈',66.5],['臺北',25],['赤道',0],['雪梨',-34],['南極',-90]],v=>{phi=v;s1.set(v);draw()});c.mark(phi);
 if(sun){const s2=slider(ct,'日期',1,365,1,doy,md,v=>{doy=v;c2.mark(null);draw()});const c2=chips(ct,[['春分',80],['夏至',172],['秋分',266],['冬至',356]],v=>{doy=v;s2.set(v);draw()});c2.mark(doy)}
 else slider(ct,'天體的赤緯',-90,90,1,dec,v=>v===0?'0°（天球赤道上）':(v>0?'+':'−')+Math.abs(v)+'°',v=>{dec=v;draw()});
 playBtn(ct,dt=>{H=mod(H+dt*45+180,360)-180;draw()});draw()};

/* ================= 3. star trails camera ================= */
function trails(lat,az,hours,o={}){const W=420,Hh=250,al=o.alt??27,f=[S(az)*Co(al),Co(az)*Co(al),S(al)],rt=[Co(az),-S(az),0],up=[-S(az)*S(al),-Co(az)*S(al),Co(al)],k=(W/2)/Tn(44),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const enu=(h,d)=>[-Co(d)*S(h),Co(lat)*S(d)-S(lat)*Co(d)*Co(h),S(lat)*S(d)+Co(lat)*Co(d)*Co(h)];let oy=Hh*.5;const hy=Math.min(Hh-30,oy+k*Tn(al));oy=hy-k*Tn(al);
 const pr=v=>{const z=dot(v,f);return z<.12?null:[W/2+k*dot(v,rt)/z,oy-k*dot(v,up)/z]};let seed=(o.seed||11)*7919+Math.round(lat*3)+az;const rn=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 let s='',c=[],n=0;while(c.length<44&&n++<6000){const d=Math.asin(rn()*2-1)/RAD,h=rn()*360-180,m=pr(enu(h+7.5*hours,d));if(!m||m[0]<-10||m[0]>W+10||m[1]<-10||m[1]>hy-5)continue;if(c.some(q=>Math.hypot(m[0]-q[2],m[1]-q[3])<40))continue;c.push([h,d,m[0],m[1]])}
 c.forEach((q,i)=>{const p=[];for(let j=0;j<=18;j++){const m=pr(enu(q[0]+15*hours*j/18,q[1]));if(m&&m[1]<hy)p.push(m)}if(p.length<3)return;const l=Math.hypot(p[p.length-1][0]-p[0][0],p[p.length-1][1]-p[0][1]);s+=i%2&&l>18?G.PA(p,'#ffd9cf',2,null,8):G.P(p,'#dfe5ff',1.7)});
 const pole=lat>=0?[0,Co(lat),S(lat)]:[0,-Co(lat),-S(lat)],pp=pr(pole);
 if(o.axis!==false){if(pp&&pp[1]<hy&&pp[0]>0&&pp[0]<W&&Math.abs(lat)>1)s+=G.L(pp[0]-7,pp[1],pp[0]+7,pp[1],'#5fe0cd',2.4)+G.L(pp[0],pp[1]-7,pp[0],pp[1]+7,'#5fe0cd',2.4)+G.T(pp[0]+12,pp[1]-8,lat>=0?'天北極':'天南極','#8ff0e2',13,'start',1,NIGHT);
  if(az===90||az===270){let x=dot(pole,rt),y=pole[2];const m=Math.hypot(x,y);x/=m;y/=m;s+=G.A(W/2,hy,W/2+140*x,hy-140*y,'#5fe0cd',2.6,'7 5',11)+G.T(W/2+140*x+(x<0?-4:4),hy-140*y-8,'自轉軸','#8ff0e2',13,x<0?'end':'start',1,NIGHT)}}
 const nm={0:['西','北','東'],90:['北','東','南'],180:['東','南','西'],270:['南','西','北']}[az],g='tr'+(++UID);let hill='';for(let i=0;i<=10;i++)hill+=`L${f1(W*i/10)} ${f1(hy+(i%2?4:-3))}`;
 return svgWrap(W,Hh,`<defs><clipPath id="${g}"><rect width="${W}" height="${Hh}" rx="6"/></clipPath></defs><g clip-path="url(#${g})"><rect width="${W}" height="${Hh}" fill="${NIGHT}"/>${s}<path d="M0 ${Hh}${hill}L${W} ${Hh}Z" fill="#4c5b3a"/>${o.hide?G.T(W/2,Hh-9,'面向哪裡？','#fff',14,'middle',1):G.T(22,Hh-9,nm[0],'#fff',14.5,'middle',1)+G.T(W/2,Hh-9,'面向'+nm[1]+'方','#ffd95a',14.5,'middle',1)+G.T(W-22,Hh-9,nm[2],'#fff',14.5,'middle',1)}</g>`,'星跡圖')}
SIM.trails=function(el,o){let lat=o.lat??25,az=o.az??90,hr=2,seed=11,hide=false;const{st,rd,ct}=shell(el);
 const why=(la,a)=>{const n=la>0;if(a===0)return n?'圓心（天北極）露在地平線上方，星星逆時針轉':'弧線的圓心在地平線下，星星由右（東）往左（西）走';if(a===180)return n?'弧線的圓心在地平線下，星星由左（東）往右（西）走':'圓心（天南極）露在地平線上方，星星順時針轉，圓心附近沒有亮星';if(a===90)return`星星正在升起，往${n?'右（南）':'左（北）'}上方斜，自轉軸倒向${n?'左邊的北方':'右邊的南方'}`;return`星星正在落下，往${n?'右（北）':'左（南）'}下方斜，自轉軸倒向${n?'右邊的北方':'左邊的南方'}`};
 function draw(){st.innerHTML=trails(lat,az,hr,{seed,hide,axis:!hide});if(hide)return;rd.innerHTML=`<p><b>${latName(lat)}，面向${{0:'北',90:'東',180:'南',270:'西'}[az]}方</b>：${Math.abs(lat)<1?'兩極都在地平線上，東西方的星跡幾乎垂直地面':why(lat,az)}。曝光 ${hr} 小時，圓心角 ${15*hr}°。${(az===90||az===270)&&Math.abs(lat)>=1?`星跡和鉛直線夾約 ${f1(Math.abs(lat))}°，等於緯度。`:''}</p>`}
 const c1=chips(ct,[['北',0],['東',90],['南',180],['西',270]],v=>{az=v;draw()},'面向');c1.mark(az);
 const s1=slider(ct,'所在緯度',-60,60,1,lat,latName,v=>{lat=v;draw()}),s2=slider(ct,'曝光時間',.5,6,.5,hr,v=>v+' 小時',v=>{hr=v;draw()});
 const qz=document.createElement('div');qz.className='quiz';ct.append(qz);const ctl=[c1.el,s1.el,s2.el];
 const go=(t)=>{const b=document.createElement('button');b.type='button';b.className='go';b.textContent=t;b.onclick=start;qz.append(b)};
 function start(){lat=(Math.random()<.5?-1:1)*(18+Math.floor(Math.random()*30));az=[0,90,180,270][Math.floor(Math.random()*4)];hr=1.5;seed=1+Math.floor(Math.random()*900);hide=true;draw();rd.innerHTML='';ctl.forEach(x=>x.hidden=true);let a={};qz.innerHTML='<p>箭頭是星星移動的方向。這張照片在哪個半球、面向哪一方拍的？</p>';
  const r1=document.createElement('div'),r2=document.createElement('div');r1.className=r2.className='chips';const mk=(row,key,items)=>items.forEach(([t,v])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>{a[key]=v;[...row.children].forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if('h'in a&&'z'in a)done()};row.append(b)});
  mk(r1,'h',[['北半球',1],['南半球',-1]]);mk(r2,'z',[['面北',0],['面東',90],['面南',180],['面西',270]]);qz.append(r1,r2);
  const done=()=>{const ok=a.h===Math.sign(lat)&&a.z===az;hide=false;ctl.forEach(x=>x.hidden=false);c1.mark(az);s1.set(lat);s2.set(hr);draw();qz.innerHTML=`<p class="${ok?'ok':'no'}"><b>${ok?'答對了':'答案是'+(lat>0?'北':'南')+'半球、面'+{0:'北',90:'東',180:'南',270:'西'}[az]}</b>。${why(lat,az)}。</p>`;go('再出一題')}}
 qz.innerHTML='<p>拉一拉滑桿，再來考考自己：</p>';go('隨機出一張星跡圖');draw()};

/* ================= 4. zodiac clock ================= */
SIM.zodiac=function(el,o){const Z=['室女','天秤','天蠍','人馬','摩羯','寶瓶','雙魚','白羊','金牛','雙子','巨蟹','獅子'];let doy=o.doy??80,t=o.t??0;const{st,rd,ct}=shell(el);
 const near=a=>Z[mod(Math.round((mod(a,360)-90)/30),12)];
 function draw(){const al=90+(doy-80)/365.25*360,cx=210,cy=212,ro=82,rz=166,x=cx+ro*Co(al),y=cy-ro*S(al),zen=al+15*t;let s=G.C(cx,cy,ro,'none',V('blue'),1.3)+G.C(cx,cy,rz,'none',V('rule'),1.2);
  s+=G.L(x,y,cx+(rz-20)*Co(al+180),cy-(rz-20)*S(al+180),V('sun'),1.6,'5 4');
  Z.forEach((n,i)=>{const a=90+i*30,p=[cx+rz*Co(a),cy-rz*S(a)],role=near(zen)===n?'中天':near(zen+90)===n?'東方地平':near(zen-90)===n?'西方地平':near(al+180)===n?'太陽在此':'';const col=role==='中天'?V('path'):role==='東方地平'?V('axis'):role==='西方地平'?V('eq'):role?V('ecl'):V('ink2');
   s+=G.C(p[0],p[1],role?23:19,V('paper'),role?col:V('rule'),role?2.6:1.2)+G.T(p[0],p[1]+5,n,role?col:V('ink'),14.5,'middle',role?1:0);if(role){const sd=Math.abs(Co(a))>.6,q=sd?[p[0],p[1]+(S(a)>-.1?-33:35)]:[cx+(rz+36)*Co(a),cy-(rz+36)*S(a)];s+=G.T(Math.max(33,Math.min(387,q[0])),q[1]+4,role,col,12.5,'middle',1,V('paper'))}});
  s+=G.sun(cx,cy,14);
  const dd=al+180;s+=G.half(x,y,19,dd,'#ffe9a6',NIGHT,V('ink'));
  [[zen,V('path'),52],[zen+90,V('axis'),44],[zen-90,V('eq'),44]].forEach(([a,c,l])=>{s+=G.A(x+19*Co(a),y-19*S(a),x+(19+l)*Co(a),y-(19+l)*S(a),c,2.4,null,9)});
  s+=G.man(x+19*Co(zen),y-19*S(zen),zen,V('path'),.85);
  s+=G.PA(G.arc(cx,cy,ro,al+24,al+44),V('blue'),1.8,null,8);
  st.innerHTML=svgWrap(420,424,s,'地球公轉與黃道星座');
  const day=Math.abs(mod(15*t+180,360)-180)>90;
  rd.innerHTML=`<p><b>${md(doy)} ${hName(t)} ${hhmm(t)}</b>。太陽在<b>${near(al+180)}座</b>方向，這個星座今天看不到。${day?'現在是白天，天空太亮，但星座的位置照樣可以推：':''}中天是<b>${near(zen)}座</b>，東方地平線是<b>${near(zen+90)}座</b>（正要升起），西方地平線是<b>${near(zen-90)}座</b>（正要落下）。</p>`}
 const s1=slider(ct,'日期',1,365,1,doy,md,v=>{doy=v;c.mark(null);draw()});const c=chips(ct,[['春分',80],['夏至',172],['秋分',266],['冬至',356]],v=>{doy=v;s1.set(v);draw()});c.mark(doy);
 slider(ct,'時刻（從子夜往前後拉）',-6,6,.5,t,v=>`${hName(v)} ${hhmm(v)}`,v=>{t=v;draw()});draw()};

/* ================= 5. planets ================= */
SIM.planet=function(el,o){let pl=o.p??'venus',a=o.a??130;const D={venus:{n:'金星',r:.723,d:.723,c:'#ffe39a'},mars:{n:'火星',r:1.42,d:1.524,c:'#ff9a6b'},jupiter:{n:'木星',r:1.62,d:5.2,c:'#f1cfa6'}};const{st,rd,ct}=shell(el);
 function draw(){const p=D[pl],k=86,cx=150,cy=168,ex=cx,ey=cy+k;/* angle measured ccw from the far side of the sun */const th=90+a,X=cx+p.r*k*Co(th),Y=cy-p.r*k*S(th);
  /* real geometry in AU, earth at (0,-1) */const px=p.d*Co(th),py=p.d*S(th),vx=px,vy=py+1,dist=Math.hypot(vx,vy);let el0=Math.atan2(vx,vy)/RAD; /* 0 = toward sun, + = right(west) */const E=-el0, east=E>0, ab=Math.abs(E);
  const cosph=(px*px+py*py+dist*dist-1)/(2*Math.hypot(px,py)*dist),lit=(1+cosph)/2,ph=Math.acos(Math.max(-1,Math.min(1,cosph)))/RAD;
  let s=G.C(cx,cy,k,'none',V('blue'),1.3)+G.C(cx,cy,p.r*k,'none',V('ink2'),1.2);s+=G.L(ex,ey,cx,cy,V('sun'),1.4,'4 4')+G.L(ex,ey,X,Y,V('path'),1.6);
  const a0=90,a1=90+E;s+=G.P(G.arc(ex,ey,30,Math.min(a0,a1),Math.max(a0,a1)),V('path'),2.4);
  s+=G.sun(cx,cy,13)+G.C(ex,ey,10,V('blue'),V('ink'),1)+G.T(ex-15,ey+6,'地球',V('ink'),13.5,'end',1,V('paper'));
  const sd=Math.atan2(-(cy-Y),cx-X)/RAD;s+=G.half(X,Y,9,sd,p.c,'#4d4436',V('ink'))+G.T(X+(X<cx-2?-15:15),Y+(Y>ey?6:-9),p.n,V('ink'),14,X<cx-2?'end':'start',1,V('paper'));
  s+=G.T(4,15,'太陽東側（傍晚看）',V('axis'),12.5,'start',1)+G.T(300,15,'西側（清晨看）',V('axis'),12.5,'end',1);
  /* telescope */const sz=pl==='venus'?Math.max(9,Math.min(44,12/dist)):pl==='mars'?Math.max(7,Math.min(30,11.5/dist)):Math.max(20,130/dist);
  s+=`<rect x="312" y="40" width="102" height="118" rx="6" fill="${NIGHT}"/>`+G.T(363,30,'望遠鏡裡',V('ink'),13,'middle',1)+(dist?G.moon(363,99,sz,east?180-ph:180+ph,0,'#4d4436',p.c):'');
  s+=G.T(363,180,`亮面 ${Math.round(lit*100)}%`,V('ink'),13)+G.T(363,199,`距離 ${dist.toFixed(2)} AU`,V('ink2'),12.5);
  st.innerHTML=svgWrap(420,326,s,'行星相對太陽的位置');
  const tr=Math.round((12+E/15)*6)/6;let m='';
  if(pl==='venus'){m=ab<9?(dist<1?'在<b>下合</b>附近，夾在日地之間，暗面朝向我們，又被陽光蓋住':'在<b>上合</b>附近，躲在太陽後面，看不到'):east?`在太陽<b>東側</b> ${Math.round(ab)}°，是<b>昏星</b>：日落後在<b>西方</b>低空，約 ${f1(ab/15)} 小時後落下`:`在太陽<b>西側</b> ${Math.round(ab)}°，是<b>晨星</b>：日出前約 ${f1(ab/15)} 小時從<b>東方</b>升起`;if(ab>45.3)m+='。這就是<b>大距</b>，離太陽最遠'}
  else{m=ab>172?'在<b>衝</b>的位置，和太陽反方向：日落升起、子夜中天、日出落下，整夜可見，也最近最亮':ab<8?'在<b>合</b>的位置，和太陽同方向，看不到':Math.abs(ab-90)<5?(east?'在<b>東方照</b>：日落時剛好在中天，子夜落下':'在<b>西方照</b>：子夜升起，日出時剛好在中天'):`在太陽${east?'東':'西'}側 ${Math.round(ab)}°`}
  rd.innerHTML=`<p><b>${p.n}</b>${m}。</p><p>約 ${hhmm(tr-6)} 升起、${hhmm(tr)} 中天、${hhmm(tr+6)} 落下。</p>`}
 const c=chips(ct,[['金星','venus'],['火星','mars'],['木星','jupiter']],v=>{pl=v;draw()});c.mark(pl);
 const s1=slider(ct,'行星在軌道上的位置',0,360,1,a,v=>v+'°',v=>{a=v;draw()});playBtn(ct,dt=>{a=mod(a+dt*28*(pl==='venus'?1:-1),360);s1.set(a);draw()});draw()};

/* ================= 6. 2023-03-24 occultation, real ephemeris =================
   每 3 分鐘一筆：[18:00 起的分鐘, 月球仰角, 方位角, 金星相對月球的 x, y（度）, 亮面方位, 太陽仰角, 月球視半徑] */
const OCC=[[0,35.03,270.6,0.115,1.056,178.8,0.6,0.2661],[3,34.37,270.91,0.113,1.037,178.8,-0.1,0.266],[6,33.71,271.22,0.111,1.017,178.8,-0.7,0.266],[9,33.06,271.53,0.11,0.998,178.8,-1.4,0.2659],[12,32.4,271.84,0.108,0.978,178.8,-2.1,0.2659],[15,31.74,272.14,0.106,0.958,178.8,-2.8,0.2658],[18,31.08,272.45,0.104,0.938,178.7,-3.5,0.2658],[21,30.42,272.75,0.103,0.918,178.7,-4.1,0.2657],[24,29.76,273.05,0.101,0.898,178.7,-4.8,0.2657],[27,29.11,273.35,0.1,0.877,178.6,-5.5,0.2656],[30,28.45,273.64,0.098,0.857,178.6,-6.2,0.2656],[33,27.79,273.94,0.096,0.837,178.5,-6.9,0.2655],[36,27.14,274.23,0.095,0.816,178.5,-7.5,0.2655],[39,26.48,274.52,0.093,0.795,178.4,-8.2,0.2654],[42,25.82,274.82,0.092,0.774,178.4,-8.9,0.2653],[45,25.17,275.11,0.091,0.754,178.3,-9.6,0.2653],[48,24.51,275.4,0.09,0.733,178.2,-10.2,0.2652],[51,23.86,275.69,0.088,0.711,178.2,-10.9,0.2652],[54,23.2,275.97,0.087,0.69,178.1,-11.6,0.2651],[57,22.55,276.26,0.086,0.669,178.0,-12.3,0.2651],[60,21.9,276.55,0.085,0.647,177.9,-12.9,0.265],[63,21.25,276.83,0.085,0.626,177.8,-13.6,0.265],[66,20.59,277.12,0.084,0.604,177.8,-14.3,0.2649],[69,19.94,277.41,0.083,0.582,177.7,-14.9,0.2649],[72,19.29,277.69,0.083,0.56,177.6,-15.6,0.2648],[75,18.64,277.98,0.082,0.538,177.5,-16.3,0.2647],[78,17.99,278.26,0.082,0.516,177.4,-17.0,0.2647],[81,17.34,278.55,0.082,0.493,177.3,-17.6,0.2646],[84,16.69,278.84,0.081,0.471,177.2,-18.3,0.2646],[87,16.05,279.12,0.082,0.448,177.1,-19.0,0.2645],[90,15.4,279.41,0.082,0.426,176.9,-19.6,0.2645],[93,14.75,279.69,0.082,0.403,176.8,-20.3,0.2644],[96,14.11,279.98,0.082,0.38,176.7,-21.0,0.2643],[99,13.46,280.27,0.083,0.357,176.6,-21.6,0.2643],[102,12.82,280.56,0.084,0.334,176.5,-22.3,0.2642],[105,12.17,280.85,0.085,0.311,176.3,-22.9,0.2642],[108,11.53,281.13,0.086,0.287,176.2,-23.6,0.2641],[111,10.89,281.42,0.087,0.264,176.1,-24.3,0.2641],[114,10.25,281.72,0.088,0.24,175.9,-24.9,0.264],[117,9.61,282.01,0.09,0.216,175.8,-25.6,0.2639],[120,8.97,282.3,0.091,0.193,175.6,-26.2,0.2639],[123,8.33,282.59,0.093,0.169,175.5,-26.9,0.2638],[126,7.69,282.89,0.095,0.145,175.3,-27.6,0.2638],[129,7.05,283.18,0.097,0.121,175.2,-28.2,0.2637],[132,6.42,283.48,0.1,0.096,175.0,-28.9,0.2637],[135,5.78,283.78,0.102,0.072,174.8,-29.5,0.2636],[138,5.15,284.08,0.105,0.048,174.7,-30.2,0.2635],[141,4.52,284.38,0.108,0.023,174.5,-30.8,0.2635],[144,3.88,284.68,0.111,-0.002,174.3,-31.4,0.2634],[147,3.25,284.98,0.114,-0.026,174.2,-32.1,0.2634],[150,2.62,285.29,0.118,-0.051,174.0,-32.7,0.2633],[153,1.99,285.6,0.122,-0.076,173.8,-33.4,0.2633],[156,1.36,285.91,0.126,-0.101,173.6,-34.0,0.2632],[159,0.74,286.22,0.13,-0.126,173.4,-34.6,0.2631],[162,0.11,286.53,0.135,-0.152,173.2,-35.3,0.2631],[165,-0.51,286.84,0.139,-0.177,173.0,-35.9,0.263],[168,-1.14,287.16,0.144,-0.202,172.8,-36.5,0.263],[171,-1.76,287.48,0.15,-0.228,172.6,-37.2,0.2629],[174,-2.38,287.8,0.155,-0.253,172.4,-37.8,0.2629],[177,-3.0,288.12,0.161,-0.279,172.2,-38.4,0.2628],[180,-3.62,288.45,0.167,-0.305,172.0,-39.0,0.2628],[183,-4.23,288.78,0.173,-0.33,171.8,-39.6,0.2627]];
SIM.occult=function(el){const Q=OCC;let m=5;const{st,rd,ct}=shell(el);const at=x=>{const i=Math.max(0,Math.min(Q.length-2,Math.floor(x/3))),f=(x-Q[i][0])/3;return Q[i].map((v,j)=>v+(Q[i+1][j]-v)*f)};
 function draw(){const[, ma,mz,dx,dy,bl,sa,mr]=at(m),hid=Math.hypot(dx,dy)<mr;const g='oc'+(++UID),sky=sa>-4?['#33458f','#ffb36b']:sa>-12?['#1b2658','#7a4d78']:['#10183a','#26326a'];
  /* wide view: west */const hy=286,X=a=>40+(a-268)*13,Y=h=>hy-h*6.2;let s=`<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient><clipPath id="${g}t"><circle cx="317" cy="140" r="93"/></clipPath><clipPath id="${g}h"><rect width="420" height="${hy}"/></clipPath></defs><rect width="420" height="${hy}" fill="url(#${g})"/>`;
  s+=`<g clip-path="url(#${g}h)">`+G.P(Q.filter(q=>q[1]>-1).map(q=>[X(q[2]),Y(q[1])]),'#ffffff',1.2,'3 5',undefined,.45);
  const mx=X(mz),my=Y(ma),k=11/mr;const rot=bl-90;/* moon() lit side is +x; bl clockwise from up */
  if(!hid)s+=G.C(mx+dx*k,my-dy*k,3.4,'#fffbe0');s+=G.moon(mx,my,11,36,rot,'#39436f','#fffbe8','#8f9bd0')+'</g>';
  if(!hid&&my-dy*k<hy)s+=G.L(mx+dx*k-6,my-dy*k-3,mx-14,my-dy*k-8,'#fff',1)+G.T(mx-17,my-dy*k-5,'金星','#fff',13,'end',1,'#26326a');
  s+=`<rect y="${hy}" width="420" height="30" fill="#3f4a33"/>`+G.T(60,hy+20,'偏南','#fff',12.5)+G.T(X(270),hy+20,'',"#fff")+G.T(130,hy+20,'面向西方','#ffd95a',14,'middle',1)+G.T(200,hy+20,'偏北','#fff',12.5);
  /* telescope */const C=[317,140],kk=58/mr;s+=G.C(C[0],C[1],96,'#0a1030','#cfd6f5',3)+`<g clip-path="url(#${g}t)">`;
  const vx=C[0]+dx*kk,vy=C[1]+34-dy*kk,ux=C[0],uy=C[1]+34;
  if(!hid)s+=G.moon(vx,vy,6,126,rot,'#6b5a2a','#fff3bf');
  s+=G.moon(ux,uy,58,36,rot,'#1d2650','#fffbe8','#56639f');s+='</g>'+G.T(C[0],34,'望遠鏡（跟著月球）','#fff',13.5,'middle',1,'#26326a');
  s+=G.T(ux,uy-18,'暗面','#97a4dc',13,'middle')+G.T(ux,uy-1,'（東側）','#97a4dc',11.5,'middle');
  st.innerHTML=svgWrap(420,316,s,'月掩金星的地平視角與望遠鏡視角');
  const T0=18+m/60;const ev=m<8?'太陽剛下山。金星在眉月正上方約 1°，兩個都還很高。':m<112?`整個畫面往西落（周日運動）；同時月球相對金星往東（往上）移，間距剩 ${Math.hypot(dx,dy).toFixed(2)}°。`:m<115?'金星碰到月球的<b>暗緣</b>，十幾秒內消失。這就是「掩入」。':ma>-.9?'金星躲在月球後面，看不到。':m<170?'月球已經沉到地平線下，臺灣看不到了。望遠鏡視角仍照計算繼續畫。':'金星從<b>亮緣</b>露出來，這叫「復出」。這時臺灣的月亮已經下山，看不到。';
  rd.innerHTML=`<p><b>臺北 ${hhmm(T0)}</b>，月球${ma>0?'仰角 '+Math.round(ma)+'°':'在地平線下'}。${ev}</p>`}
 const s1=slider(ct,'時間（2023 年 3 月 24 日）',5,180,1,m,v=>hName(18+v/60)+' '+hhmm(18+v/60),v=>{m=v;c.mark(null);draw()});const c=chips(ct,[['日落 18:07',7],['掩入 19:53',113],['月落 20:47',167],['復出 20:50',171]],v=>{m=v;s1.set(v);draw()});
 playBtn(ct,dt=>{m+=dt*14;if(m>=180){m=180;s1.set(m);draw();return false}s1.set(m);c.mark(null);draw()});draw()};

/* ================= the live sky over Taipei (home page) ================= */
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
const moonIcon=(e,rot=0,r=22)=>`<svg viewBox="0 0 48 48" aria-hidden="true">${G.moon(24,24,r,e>180?360-e:e,rot,'#39436f','#f6f2de','#8f9bd0')}</svg>`;
const sunIcon='<svg viewBox="0 0 48 48" aria-hidden="true">'+G.sun(24,24,13)+'</svg>';
const SKY=[[-18,[16,24,60],[30,42,92]],[-12,[23,34,82],[62,64,128]],[-6,[38,50,111],[176,96,110]],[0,[56,80,150],[255,164,96]],[8,[42,109,176],[132,186,226]],[90,[34,96,164],[110,170,216]]];
function skyRGB(a){let i=0;while(i<SKY.length-2&&a>SKY[i+1][0])i++;const f=Math.max(0,Math.min(1,(a-SKY[i][0])/(SKY[i+1][0]-SKY[i][0])));return[1,2].map(k=>'rgb('+SKY[i][k].map((c,j)=>Math.round(c+(SKY[i+1][k][j]-c)*f)).join(',')+')')}
SIM.now=function(el){const TW=288e5,DAY=864e5,read=document.querySelector('.now-read');
 el.innerHTML=`<div class="now-dome"></div><div class="deck"><div class="deck-t"><p><b class="clock"></b><span class="date"></span></p><div class="deck-b"><button type="button" class="live" hidden>回到現在</button><button type="button" class="day">播放一天</button></div></div>
<div class="tl"><div class="lane sun"></div><div class="lane moon"></div><u><i></i></u><input type="range" min="0" max="1440" step="5" aria-label="今天的時刻"></div><div class="ticks" aria-hidden="true">${[0,6,12,18,24].map(h=>`<span style="left:${h/.24}%">${h}</span>`).join('')}</div></div>`;
 const $=c=>el.querySelector(c),dome=$('.now-dome'),tl=$('.tl'),inp=$('input'),live=$('.live'),run=$('.day'),knob=$('u');
 let base,J0,day,t,on=true,raf=0,last=0;
 const clock=()=>{const n=new Date(Date.now()+TW);return[Math.floor(n/DAY),n.getUTCHours()*60+n.getUTCMinutes()]};
 function newDay(d){base=d;const noon=new Date(d*DAY-TW+DAY/2);J0=(d*DAY-TW)/DAY+2440587.5-2451545;day=skyNow(noon);const pct=h=>(h/.24).toFixed(2);
  const bar=(k,name)=>{const r=day[k].rise,s=day[k].set,seg=r===undefined&&s===undefined?[]:r===undefined?[[0,s]]:s===undefined?[[r,24]]:r<s?[[r,s]]:[[0,s],[r,24]];const big=seg.reduce((a,b)=>b[1]-b[0]>a[1]-a[0]?b:a,seg[0]||[0,0]);
   return seg.map(q=>{const w=q[1]-q[0],a=q[0]>0?hhmm(q[0]):'',b=q[1]<24?hhmm(q[1]):'';return`<i style="left:${pct(q[0])}%;width:${pct(w)}%">${w>2.6?`<span>${a}</span>`:''}${q===big&&w>5?`<b>${name}</b>`:''}${w>2.6||(!a&&w>1.6)?`<span>${b}</span>`:''}</i>`}).join('')};
  $('.lane.sun').innerHTML=bar('sun','太陽');$('.lane.moon').innerHTML=bar('moon','月亮')}
 const where=(b,k)=>{if(b.alt<(k==='sun'?-.8:.1))return'在地平線下';const a=Math.max(0,Math.round(b.alt-(k==='moon'?.95*Co(b.alt):0)));return a>82?`接近頭頂，仰角 ${a}°`:`在${['北','東北','東','東南','南','西南','西','西北'][Math.round(b.az/45)%8]}方，仰角 ${a}°`};
 function draw(){const q=skyAt(J0+t/1440),c=skyRGB(q.sun.alt),cover=el.closest('.cover');cover.style.setProperty('--s1',c[0]);cover.style.setProperty('--s2',c[1]);
  dome.innerHTML=nowDome(q);inp.value=t;inp.setAttribute('aria-valuetext',`${hName(t/60)} ${hhmm(t/60)}`);knob.style.left=t/14.4+'%';
  const dt=new Date(base*DAY);$('.clock').textContent=t===1440?'24:00':hhmm(t/60);$('.date').textContent=`${dt.getUTCMonth()+1} 月 ${dt.getUTCDate()} 日，臺北`;
  const o=domeText(domeInfo(25.04,day.sun.dec),true),up=q.moon.alt>=.1,ph=phaseName(q.e),dayTime=q.sun.alt>-.8,sep=Math.min(q.e,360-q.e);
  const mo=[[day.moon.rise,'升起'],[day.moon.noon,'中天'],[day.moon.set,'落下']].filter(x=>x[0]!==undefined).sort((a,b)=>a[0]-b[0]).map(x=>hhmm(x[0])+' '+x[1]).join('、');
  read.innerHTML=`<div>${sunIcon}<p><b>太陽</b>${where(q.sun,'sun')}。<br>今天 ${hhmm(day.sun.rise)} 從${o[0]}升起，正午仰角 ${f1(90-Math.abs(25.04-day.sun.dec))}°，${hhmm(day.sun.set)} 落下。</p></div><div>${moonIcon(q.e,up?-litAngle(q.moon.v,q.sun.v):q.e>180?180:0)}<p><b>月亮</b>${where(q.moon,'moon')}${up&&dayTime?sep<20?'，被陽光蓋住':'，白天也看得到':''}。<br>農曆${LUN[day.lunar]}的${ph}，今天 ${mo}。</p></div>`}
 const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;run.textContent='播放一天'};
 const set=v=>{t=Math.max(0,Math.min(1440,v));on=false;live.hidden=false;draw()};
 const now=()=>{stop();const[d,m]=clock();if(d!==base)newDay(d);t=m;on=true;live.hidden=true;draw()};
 inp.addEventListener('input',()=>{stop();set(+inp.value)});
 const at=e=>{const r=tl.getBoundingClientRect();set(Math.round((e.clientX-r.left)/r.width*288)*5)};let drag=false;
 tl.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();stop();drag=true;try{tl.setPointerCapture(e.pointerId)}catch(x){}at(e);inp.focus({preventScroll:true})});
 tl.addEventListener('pointermove',e=>{if(drag)at(e)});['pointerup','pointercancel'].forEach(n=>tl.addEventListener(n,()=>{drag=false}));
 run.addEventListener('click',()=>{if(raf){stop();return}run.textContent='暫停';last=0;if(on||t>=1440)set(on?t:0);let left=1440;const step=ts=>{if(last&&ts-last<30){raf=requestAnimationFrame(step);return}const d=last?Math.min(80,ts-last)*.1:0;last=ts;left-=d;if(left<=0){now();return}set((t+d)%1440);raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)});
 live.addEventListener('click',now);now();setInterval(()=>{if(on&&!document.hidden)now()},3e4);document.addEventListener('visibilitychange',()=>{if(on&&!document.hidden)now()})};
/* 首頁的天球：從東邊往西看，左邊是南、右邊是北 */
function nowDome(q){const halo='rgba(16,26,66,.5)',cx=210,cy=170,R0=152,e=21,phi=25.04,W='#fff',pr=v=>[cx+R0*v[1],cy-R0*(v[2]*Co(e)-v[0]*S(e))],bd=(d,h)=>[-Co(d)*S(h),Co(phi)*S(d)-S(phi)*Co(d)*Co(h),S(phi)*S(d)+Co(phi)*Co(d)*Co(h)];
 let s=G.C(cx,cy,R0,'rgba(255,255,255,.07)','rgba(255,255,255,.55)',1.2);
 const ring=Array.from({length:73},(_,i)=>pr([S(i*5),Co(i*5),0]));s+=G.P(ring,'#c3d69a',1.8,null,'#50663a',null,1).replace('<path','<path fill-opacity=".72"');
 s+=G.L(...pr([0,-1,0]),...pr([0,1,0]),'rgba(255,255,255,.45)',1)+G.L(...pr([-1,0,0]),...pr([1,0,0]),'rgba(255,255,255,.45)',1);
 const p=pr([0,Co(phi),S(phi)]);s+=G.L(cx,cy,p[0],p[1],'#8ff0e2',1.8,'5 4')+G.C(p[0],p[1],2.6,'#8ff0e2');
 const track=(d,c,w)=>{let run=[],cur=null,o='';const fl=()=>{if(run.length>1)o+=cur?G.P(run,c,w):G.P(run,c,1.4,'2 5','none',.7)};for(let h=-180;h<=180;h+=3){const v=bd(d,h),u=v[2]>=-.001,m=pr(v);if(cur===null)cur=u;run.push(m);if(u!==cur){fl();run=[m];cur=u}}fl();return o};
 s+=track(q.moon.dec,'#e4e9ff',2.4)+track(q.sun.dec,'#ffcf4a',3);
 s+=G.man(cx,cy,90,W,1.05);
 const lab=(v,t,dx,dy)=>{const m=pr(v);return G.T(m[0]+dx,m[1]+dy,t,W,17,'middle',1,halo)};
 s+=lab([0,-1,0],'南',-17,6)+lab([0,1,0],'北',17,6)+lab([1,0,0],'東',0,21)+lab([-1,0,0],'西',0,-8)+G.T(p[0]+10,p[1]-7,'天北極','#a9f5e9',13.5,'start',1,halo);
 const body=(b,dr,name,c)=>{const m=pr(b.v),up=b.alt>-.8,side=m[0]>300?-1:1;return`<g${up?'':' opacity=".5"'}>${dr(m[0],m[1])}${G.T(m[0]+side*17,m[1]+(m[1]<40?16:-9),name,c,14.5,side>0?'start':'end',1,halo)}</g>`};
 const order=[[q.sun,(x,y)=>G.sun(x,y,9.5),'太陽','#ffe08a'],[q.moon,(x,y)=>G.C(x,y,9.5,'#f6f2de','#172048',1.4),'月亮','#fff']];
 if(Math.hypot(pr(q.sun.v)[0]-pr(q.moon.v)[0],pr(q.sun.v)[1]-pr(q.moon.v)[1])<34)order[1][2]='';
 order.forEach(a=>{s+=body(...a)});
 return`<svg viewBox="0 0 420 340" role="img" aria-label="臺北天空中太陽與月亮的位置和一天的路徑">${s}</svg>`}

function mountSims(root){root.querySelectorAll('[data-sim]:not([data-on])').forEach(el=>{el.dataset.on=1;try{SIM[el.dataset.sim](el,JSON.parse(el.dataset.o||'{}'))}catch(err){console.error(el.dataset.sim,err)}})}
