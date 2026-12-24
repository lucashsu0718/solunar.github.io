/* 黃道星座與四季星空 */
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
