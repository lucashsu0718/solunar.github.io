/* 俯視圖加上地面看到的天空：星星、太陽、月亮在什麼時刻、什麼方位。俯視圖的畫法和圖 6-1、圖 12-1 一樣 */
SIM.sky=function(el,o){
 const moonMode=o.mode==='moon';let t=o.t??18,day=o.day??8,dir=o.dir??90,hide=false,exact=null;/* exact：公布答案時，用題目的準確角度 */const{st,rd,ct}=shell(el);
 const W=420,Y0=258,BY=408,HH=436;/* 上半是俯視圖；Y0～BY 是面向南方的天空，再下面是地面 */
 /* 從北極上空往下看，太陽光從右邊來。th：人站在地球的哪裡；e：天體在哪個方向（都從右邊逆時針算） */
 function above(th,e){
  const cx=182,cy=134,r=42,orb=112,at=(k,m=0)=>[cx+(r+k)*Co(th)-m*S(th),cy-(r+k)*S(th)-m*Co(th)],[px,py]=at(0);/* at：從腳底往頭頂 k、往東 m；low：天體在地平線下時，箭頭穿過地球的那一段有多長 */
  const c=moonMode?V('blue'):V('eq'),far=k=>[px+k*Co(e),py-k*S(e)],low=Math.max(0,-Co(e-th))*2*r,tip=far(moonMode?Math.max(52,low+14):Math.max(58,low+12)),q=moonMode?[cx+orb*Co(e),cy-orb*S(e)]:far(Math.max(75,low+29)),g1=at(0,-70),g2=at(0,70),z1=at(27),z2=at(47),orbit=moonMode?G.arc(cx,cy,orb,0,360,230):[];
  let s='';for(let i=0;i<5;i++)s+=G.A(412,cy-72+i*36,366,cy-72+i*36,V('sun'),2.4,null,10);
  if(moonMode)s+=G.C(cx,cy,orb,'none',V('ink2'),1.2,DOTS);
  s+=G.half(cx,cy,r,0,LIT,NIGHT,V('ink'),1.4)+G.PA(G.arc(cx,cy,18,200,490),SPIN,2.2,null,8)+G.C(cx,cy,2.4,SPIN)+G.L(...g1,...g2,V('ground'),2.4)+G.L(...z1,...z2,V('ink2'),1.4,DASH);
  s+=(low>3?`<g opacity=".55">${G.A(px,py,...tip,c,2.6,DASH,10)}</g>`:G.A(px,py,...tip,c,2.6,null,10))+G.man(px,py,th,V('path'),1.15)+(moonMode?G.half(...q,11,0,MLIT,MDARK,V('ink2'),1.2):G.star(...q,10,V('eq')));
  const used=[[4,4,94,46],[364,32,416,216]],pts=[...dots(...g1,...g2),...dots(px,py,...tip),...dots(...z1,...z2),...G.arc(cx,cy,r,0,360,90),...orbit,...G.arc(...q,moonMode?12:6,0,360,20)],pa=V('paper');
  const by=l=>l.map(([k,m])=>{const[a,b]=at(k,m);return[a,b+5]}),name=(m,x,col)=>label(by([[15,m],[-13,m],[15,m*.62]]),x,col,15,1,pts,used,pa),near=(p,d)=>[[p[0],p[1]-d],[p[0]+d,p[1]+5,'start'],[p[0]-d,p[1]+5,'end'],[p[0]+d-1,p[1]-2,'start'],[p[0]-d+1,p[1]-2,'end'],[p[0]+d-1,p[1]+12,'start'],[p[0]-d+1,p[1]+12,'end'],[p[0],p[1]+d+10],[p[0]+d-4,p[1]-d+6,'start'],[p[0]-d+4,p[1]-d+6,'end'],[p[0]+d-4,p[1]+d+4,'start'],[p[0]-d+4,p[1]+d+4,'end']];
  s+=name(61,'東',V('axis'))+name(-61,'西',V('ink2'));
  s+=label(near(q,moonMode?17:13),moonMode?'月亮':'X 星',moonMode?V('blue'):V('eq'),13,1,pts,used,pa);
  s+=label(by(moonMode?[[36,22],[36,-22],[27,24],[27,-24],[60,0]]:[[58,0],[40,22],[40,-22],[30,24],[30,-24]]),'天頂',V('ink2'),13,1,pts,used,pa);
  return s+G.T(389,cy-90,'太陽光',V('ink'),14,'middle',1)+G.T(8,20,'俯視圖',V('ink'),14,'start',1)+G.T(8,38,'從北極上空看',V('ink2'),13,'start');
 }
 /* 站在地上面向南方：左邊是東。H：時角，0 在正南方，−90 剛升起，90 剛落下 */
 function facing(Hs,Ho,e,alt){
  const k=sky(alt),pos=H=>[210+176*S(H),BY-116*Co(H)],tone=y=>skyAtY(k,(y-Y0)/(BY-Y0)),lite=clamp01((alt+10)/14),[d,f]=G.grad(k,'linear',` gradientUnits="userSpaceOnUse" x1="0" y1="${Y0}" x2="0" y2="${BY}"`),up=Co(Ho)>=-.02,p=pos(Ho),bg=tone(p[1]);
  let z=d+`<rect y="${Y0}" width="${W}" height="${BY-Y0}" fill="${f}"/>`;
  if(alt<-6)z+=`<g transform="translate(0 ${Y0})" opacity="${f1(clamp01((-6-alt)/8))}">${starry(W,BY-Y0-4,64,7)}</g>`;
  const way=Array.from({length:61},(_,i)=>pos(-90+i*3));z+=G.P(way,inkOn(k[1][1]),1.4,DASH,undefined,.45);
  if(Co(Hs)>-.06)z+=G.sun(...pos(Hs),12,GOLD,2.6,.6);
  if(up&&hide)z+=G.C(...p,16,NIGHT,NI,1.5)+G.T(p[0],p[1]+6,'?',NI,18,'middle',1);
  else if(up&&moonMode)z+=G.moon(...p,15,e,Ho,e<14||e>346?'none':mix(MDARK,bg,lite),mix(MLIT,'#ffffff',lite),mix(NL,mix(bg,'#04060a',.4),lite));/* 白天看不到月亮的暗面，只剩天空的顏色 */
  else if(up)z+=(alt>-4?G.C(...p,4.5,'#fff',inkOn(bg),1.3):G.star(...p,11,NI,'#fff'))+label([[p[0],p[1]-14],[p[0]+13,p[1]-3,'start'],[p[0]-13,p[1]-3,'end'],[p[0]+13,p[1]+5,'start'],[p[0]-13,p[1]+5,'end']],'X 星',inkOn(bg),14,1,way,[],bg,[4,Y0+3,416,BY]);
  return z+land(W,BY,HH-BY,[[14,'東',0,'start'],[210,'南（面向南方）',1],[406,'西',0,'end']])+G.T(10,Y0+20,'地平視角',inkOn(tone(Y0+15)),13,'start',1);
 }
 function draw(){
  const th=(t-12)*15,e=moonMode?(exact??(day-1)/29.53*360):dir,Hs=th,Ho=mod(th-e+180,360)-180,alt=Math.asin(Co(Hs)*Co(25))/RAD,up=Co(Ho)>=-.02;
  st.innerHTML=svgWrap(W,HH,(hide?G.C(182,134,42,'none',V('rule'),1.6,DASH)+G.T(210,216,'先在心裡（或紙上）畫出俯視圖，再選答案',V('ink2'),14):above(th,e))+facing(Hs,Ho,e,alt),'俯視圖與地平視角對照');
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
  const qz=quizBox(ct);
  const ph=[[45,4],[90,8],[135,12],[180,16],[225,19],[270,23],[315,27]];
  const start=()=>{let q;for(;;){const a=ph[Math.floor(Math.random()*ph.length)],tt=[18,21,0,3,6][Math.floor(Math.random()*5)],H=mod((tt-12)*15-a[0]+180,360)-180;if([-90,-45,0,45,90].includes(H)){q={a,tt,H};break}}
   t=q.tt;day=q.a[1];exact=q.a[0];hide=true;s1.set(t);const w={'-90':'東方地平線附近','-45':'東南方天空','0':'正南方中天','45':'西南方天空','90':'西方地平線附近'}[q.H];
   const nm=[...new Set([phaseName(q.a[0]),...ph.map(p=>phaseName(p[0])).sort(()=>Math.random()-.5)])].slice(0,4).sort(()=>Math.random()-.5);
   s1.el.hidden=s2.el.hidden=true;draw();refill(qz,()=>{qz.innerHTML=`<p><b>${hName(t)} ${t} 時</b>，月亮在<b>${w}</b>。今天是什麼月相？</p>`;
    const row=document.createElement('div');row.className='chips';nm.forEach(m=>{const b=document.createElement('button');b.type='button';b.textContent=m;b.onclick=()=>{const ok=m===phaseName(q.a[0]);hide=false;s1.el.hidden=s2.el.hidden=false;s2.set(day);draw();refill(qz,()=>{qz.innerHTML=`<p class="${ok?'ok':'no'}"><b>${ok?'答對了':'不是'+m+'，是'+phaseName(q.a[0])}</b>。${t} 時的人在俯視圖的${{18:'正上方',21:'左上方',0:'左方',3:'左下方',6:'正下方'}[t]}，月亮在${w}，和太陽夾 ${q.a[0]<=180?q.a[0]:360-q.a[0]}°（太陽${q.a[0]<180?'東':'西'}側）。</p>`;more()})};row.append(b)});qz.append(row)})};
  const more=()=>{const b=document.createElement('button');b.type='button';b.className='go';b.textContent='再出一題';b.onclick=start;qz.append(b)};
  qz.innerHTML='<p>看懂了就隨機考考自己：</p>';const b=document.createElement('button');b.type='button';b.className='go';b.textContent='出一題月相判斷';b.onclick=start;qz.append(b);
 }
 draw();
};
