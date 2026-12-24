/* 黃道星座與四季星空。畫法和第 11 節題目的俯視圖一樣 */
SIM.zodiac=function(el,o){const Z=['室女','天秤','天蠍','人馬','摩羯','寶瓶','雙魚','白羊','金牛','雙子','巨蟹','獅子'];let doy=o.doy??80,t=o.t??0;const{st,rd,ct}=shell(el);
 const near=a=>Z[mod(Math.round((mod(a,360)-90)/30),12)];
 function draw(){const al=90+(doy-80)/365.25*360,cx=210,cy=214,ro=82,rz=164,x=cx+ro*Co(al),y=cy-ro*S(al),zen=al+15*t,pa=V('paper');
  let s=G.C(cx,cy,rz,'none',V('rule'),1.4)+G.C(cx,cy,ro,'none',V('blue'),1.6)+G.L(x,y,cx+(rz-23)*Co(al+180),cy-(rz-23)*S(al+180),V('sun'),1.8,DASH);
  /* 每個星座現在扮演什麼角色。清晨和傍晚，太陽和地平線上的星座是同一個，兩件事都要寫 */
  Z.forEach((n,i)=>{const a=90+i*30,p=[cx+rz*Co(a),cy-rz*S(a)],sun=near(al+180)===n,role=near(zen)===n?'中天':near(zen+90)===n?'東方地平':near(zen-90)===n?'西方地平':sun?'太陽在此':'',c=role==='中天'?V('path'):role==='東方地平'?V('axis'):role==='西方地平'?V('eq'):role?V('ecl'):V('ink');
   s+=G.C(p[0],p[1],role?23:20,pa,role?c:V('rule'),role?2.6:1.4)+G.T(p[0],p[1]+5,n,c,15,'middle',1);
   if(role){const tx=role+(sun&&role!=='太陽在此'?'，太陽在此':''),w=[...tx].length*6.5+3,sd=Math.abs(Co(a))>.6,q=sd?[p[0],p[1]+(S(a)>-.1?-31:41)]:[p[0],p[1]+(S(a)>0?-31:41)];s+=G.T(Math.max(w,Math.min(420-w,q[0])),q[1],tx,c,13,'middle',1,pa)}});
  s+=G.sun(cx,cy,14)+G.half(x,y,18,al+180,LIT,NIGHT,V('ink'),1.4);
  [[zen,V('path'),54],[zen+90,V('axis'),42],[zen-90,V('eq'),42]].forEach(([a,c,l])=>{s+=G.A(x+20*Co(a),y-20*S(a),x+(20+l)*Co(a),y-(20+l)*S(a),c,2.4,null,10)});
  s+=G.man(x+18*Co(zen),y-18*S(zen),zen,V('path'),.9)+G.PA(G.arc(cx,cy,ro,al+24,al+48),V('blue'),2.4,null,10);
  st.innerHTML=svgWrap(420,428,s,'地球公轉與黃道星座');
  const day=Math.abs(mod(15*t+180,360)-180)>90;
  rd.innerHTML=`<p><b>${md(doy)} ${hName(t)} ${hhmm(t)}</b>。太陽在<b>${near(al+180)}座</b>方向，這個星座今天看不到。${day?'現在是白天，天空太亮，但星座的位置照樣可以推：':''}中天是<b>${near(zen)}座</b>，東方地平線是<b>${near(zen+90)}座</b>（正要升起），西方地平線是<b>${near(zen-90)}座</b>（正要落下）。</p>`}
 const s1=slider(ct,'日期',1,365,1,doy,md,v=>{doy=v;c.mark(null);draw()});const c=chips(ct,[['春分',80],['夏至',172],['秋分',266],['冬至',356]],v=>{doy=v;s1.set(v);draw()});c.mark(doy);
 slider(ct,'時刻（從子夜往前後拉）',-6,6,.5,t,v=>`${hName(v)} ${hhmm(v)}`,v=>{t=v;draw()});draw()};
