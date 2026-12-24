/* 行星的視運動：和太陽夾幾度、亮面、大小。軌道的畫法和圖 14-1 一樣，內行星的軌道是金色 */
SIM.planet=function(el,o){let pl=o.p??'venus',a=o.a??130;const D={venus:{n:'金星',r:.723,d:.723,c:VLIT,k:VDARK,o:'sun'},mars:{n:'火星',r:1.42,d:1.524,c:'#f2a07a',k:'#4a3029',o:'ink2'},jupiter:{n:'木星',r:1.62,d:5.2,c:'#ead2b0',k:'#463c30',o:'ink2'}};const{st,rd,ct}=shell(el);
 function draw(){const p=D[pl],k=pl==='venus'?116:86,cx=150,cy=pl==='venus'?164:170,ex=cx,ey=cy+k;/* k：1 AU 畫多長；金星的軌道小，畫大一點。角度從太陽的另一側開始，逆時針算 */const th=90+a,X=cx+p.r*k*Co(th),Y=cy-p.r*k*S(th);
  /* 真正的距離，單位 AU，地球在 (0,−1) */const px=p.d*Co(th),py=p.d*S(th),vx=px,vy=py+1,dist=Math.hypot(vx,vy);let el0=Math.atan2(vx,vy)/RAD; /* 0 是太陽的方向，正的在右邊（西） */const E=-el0, east=E>0, ab=Math.abs(E);
  const cosph=(px*px+py*py+dist*dist-1)/(2*Math.hypot(px,py)*dist),lit=(1+cosph)/2,ph=Math.acos(Math.max(-1,Math.min(1,cosph)))/RAD;
  let s=G.C(cx,cy,p.r*k,'none',V(p.o),p.o==='sun'?1.8:1.4)+G.C(cx,cy,k,'none',V('blue'),1.6)+G.L(ex,ey,cx,cy,V('sun'),1.8,DASH)+G.L(ex,ey,X,Y,V('path'),1.8);
  const a0=90,a1=90+E,turn=G.arc(ex,ey,32,Math.min(a0,a1),Math.max(a0,a1));s+=G.P(turn,V('path'),2.4)+G.sun(cx,cy,12)+G.C(ex,ey,9,V('blue'),V('paper'),1.6);
  const sd=Math.atan2(-(cy-Y),cx-X)/RAD;s+=G.half(X,Y,9,sd,p.c,p.k,V('ink'),1.2);
  /* 地球、行星的名字要避開軌道和連線 */
  const pts=[...dots(ex,ey,cx,cy),...dots(ex,ey,X,Y),...turn,...G.arc(cx,cy,k,0,360,180),...G.arc(cx,cy,p.r*k,0,360,260),...G.arc(cx,cy,14,0,360,30),...G.arc(X,Y,10,0,360,20),...G.arc(ex,ey,10,0,360,20)],used=[[4,4,68,42],[232,4,296,42]],put=(at,t)=>label(at,t,V('ink'),14,1,pts,used,V('paper'),[2,1,300,330]);
  const about=(x,y,r)=>[[x+r,y+5,'start'],[x-r,y+5,'end'],[x,y-r],[x,y+r+10],[x+r-3,y-r+6,'start'],[x-r+3,y-r+6,'end'],[x+r-3,y+r+3,'start'],[x-r+3,y+r+3,'end'],[x+r+13,y+5,'start'],[x-r-13,y+5,'end'],[x,y-r-12],[x,y+r+22]];
  s+=put(about(X,Y,14),p.n)+put([[ex+13,ey+20,'start'],[ex-13,ey+20,'end'],[ex,ey+27],[ex+16,ey+5,'start'],[ex-16,ey+5,'end']],'地球');
  s+=G.T(6,20,'太陽東側',V('axis'),15,'start',1)+G.T(6,39,'傍晚看',V('ink2'),13,'start')+G.T(294,20,'西側',V('axis'),15,'end',1)+G.T(294,39,'清晨看',V('ink2'),13,'end');
  /* 望遠鏡裡看到的大小和相位 */const tx=363,ty=112,sz=pl==='venus'?Math.max(9,Math.min(44,12/dist)):pl==='mars'?Math.max(7,Math.min(30,11.5/dist)):Math.max(20,130/dist);
  s+=G.T(tx,39,'望遠鏡裡',V('ink'),14,'middle',1)+G.C(tx,ty,53,NIGHT,V('ink2'),1.6)+(dist?G.moon(tx,ty,sz,east?180-ph:180+ph,0,p.k,p.c):'')+G.T(tx,190,`亮面 ${Math.round(lit*100)}%`,V('ink'),14,'middle',1)+G.T(tx,210,`距離 ${dist.toFixed(2)} AU`,V('ink2'),13);
  st.innerHTML=svgWrap(420,322,s,'行星相對太陽的位置');
  const tr=Math.round((12+E/15)*6)/6;let m='';
  if(pl==='venus'){m=ab<9?(dist<1?'在<b>下合</b>附近，夾在日地之間，暗面朝向我們，又被陽光蓋住':'在<b>上合</b>附近，躲在太陽後面，看不到'):east?`在太陽<b>東側</b> ${Math.round(ab)}°，是<b>昏星</b>：日落後在<b>西方</b>低空，約 ${f1(ab/15)} 小時後落下`:`在太陽<b>西側</b> ${Math.round(ab)}°，是<b>晨星</b>：日出前約 ${f1(ab/15)} 小時從<b>東方</b>升起`;if(ab>45.3)m+='。這就是<b>大距</b>，離太陽最遠'}
  else{m=ab>172?'在<b>衝</b>的位置，和太陽反方向：日落升起、子夜中天、日出落下，整夜可見，也最近最亮':ab<8?'在<b>合</b>的位置，和太陽同方向，看不到':Math.abs(ab-90)<5?(east?'在<b>東方照</b>：日落時剛好在中天，子夜落下':'在<b>西方照</b>：子夜升起，日出時剛好在中天'):`在太陽${east?'東':'西'}側 ${Math.round(ab)}°`}
  rd.innerHTML=`<p><b>${p.n}</b>${m}。</p><p>約 ${hhmm(tr-6)} 升起、${hhmm(tr)} 中天、${hhmm(tr+6)} 落下。</p>`}
 const c=chips(ct,[['金星','venus'],['火星','mars'],['木星','jupiter']],v=>{pl=v;draw()});c.mark(pl);
 const s1=slider(ct,'行星在軌道上的位置',0,360,1,a,v=>v+'°',v=>{a=v;draw()});playBtn(ct,dt=>{a=mod(a+dt*28*(pl==='venus'?1:-1),360);s1.set(a);draw()});draw()};
