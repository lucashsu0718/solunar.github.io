/* 行星的視運動：和太陽夾幾度、亮面、大小 */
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
