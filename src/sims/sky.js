/* 俯視圖加上地面看到的天空：星星、太陽、月亮在什麼時刻、什麼方位 */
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
