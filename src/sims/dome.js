/* 天球：換緯度、換赤緯或日期，看天體的軌跡。北在右、東在前，畫法和第 9、10 節的圖一樣 */
const sunDec=d=>23.44*S((d-80)/365.25*360);
const md=d=>{const x=new Date(Date.UTC(2025,0,1+Math.round(d)-1));return`${x.getUTCMonth()+1} 月 ${x.getUTCDate()} 日`};
function domeInfo(phi,dec){const c=-Tn(phi)*Tn(dec);const alt=90-Math.abs(phi-dec);let r={alt,dir:Math.abs(phi-dec)<.6?'頭頂（天頂）':dec<phi?'天頂偏南':'天頂偏北'};
 if(Math.abs(phi)>89.4){r.k=dec*phi>0.2?'up':dec*phi<-0.2?'down':'edge';r.alt=Math.abs(dec);return r}
 if(c<=-1)r.k='up';else if(c>=1)r.k='down';else{r.k='rs';r.H=Math.acos(c)/RAD;const A=Math.acos(Math.max(-1,Math.min(1,S(dec)/Co(phi))))/RAD;r.off=90-A}return r}
function domeSVG(phi,dec,H,o={}){const cx=210,cy=180,R0=146,e=21;const pr=(E,N,U)=>[cx+R0*N,cy-R0*(U*Co(e)-E*S(e))];
 const body=(d,h)=>[-Co(d)*S(h),Co(phi)*S(d)-S(phi)*Co(d)*Co(h),S(phi)*S(d)+Co(phi)*Co(d)*Co(h)];
 const pts=[],used=[],line=(a,b,c,w,d,op)=>{pts.push(...dots(...a,...b));return G.L(...a,...b,c,w,d,op)};
 /* 上半球是天空，下半球在腳底下，只留輪廓 */
 const[df,fill]=G.grad([[0,V('paper')],[1,V('soft')]],'radial',' cx=".42" cy=".7" r=".8"'),hz=Array.from({length:73},(_,i)=>pr(S(i*5),Co(i*5),0));
 let s=df+G.P(G.arc(cx,cy,R0,180,360,60),V('rule'),1.4)+G.P(G.arc(cx,cy,R0,0,180,60),V('ink2'),1.4,null,fill)+G.P(hz,null,0,null,V('paper'),null,1)+G.P(hz,V('ground'),2,null,V('ground'),null,1).replace('<path','<path fill-opacity=".2"');
 pts.push(...hz,...G.arc(cx,cy,R0,0,360,300));s+=line(pr(0,-1,0),pr(0,1,0),V('ground'),1,null,.6)+line(pr(-1,0,0),pr(1,0,0),V('ground'),1,null,.6)+G.P(Array.from({length:37},(_,i)=>pr(0,Co(i*5),S(i*5))),V('ink2'),1,DASH,undefined,.6);
 /* 一條軌跡：地平線上畫實線（參考用的畫虛線），地平線下畫點線 */
 const track=(d,c,w,main)=>{let up=[],dn=[],out='';const fl=(a,u)=>{if(a.length>1){pts.push(...a);out+=u?G.P(a,c,w,main?null:DASH):G.P(a,c,main?2:1.6,DOTS,undefined,main?.7:.5)}};let cur=null;for(let h=-180;h<=180;h+=3){const v=body(d,h),u=v[2]>=-.001;if(cur===null)cur=u;const q=pr(...v);if(u!==cur){(cur?up:dn).push(q);fl(cur?up:dn,cur);up=[];dn=[];cur=u}(u?up:dn).push(q)}fl(cur?up:dn,cur);return out};
 (o.refs||[]).forEach(r=>{s+=track(r[0],r[1],1.6,false)});
 s+=track(dec,V('path'),2.6,true);
 const n=phi>=0,pole=n?[0,Co(phi),S(phi)]:[0,-Co(phi),-S(phi)],pp=pr(...pole),tip=[cx+(pp[0]-cx)*1.08,cy+(pp[1]-cy)*1.08],k=n?1:-1,side=n?['start','end']:['end','start'];
 s+=line([cx,cy],tip,V('axis'),2.2)+G.C(...pp,3.2,V('axis'));
 if(Math.abs(dec)<83)[-1,1].forEach(q=>{const h=q*42,a=body(dec,h-1.5),b=body(dec,h+1.5);if(a[2]>.02&&b[2]>.02){const u=pr(...a),w=pr(...b);s+=G.H(w[0],w[1],Math.atan2(w[1]-u[1],w[0]-u[0]),V('path'),11)}});
 s+=G.man(cx,cy,90,V('ink'),.95);
 const v=body(dec,H),q=pr(...v);s+=v[2]<-.02?G.C(...q,4.5,V('paper'),V('ink2'),1.6):o.sun?G.sun(...q,10):G.star(...q,12,V('sun'));
 const put=(at,t,c,z=14)=>label(at,t,c,z,1,pts,used,V('paper')),near=(p,...d)=>d.map(([x,y,a])=>[p[0]+x,p[1]+y,a]);
 s+=put(near(pr(0,-1,0),[-14,5],[-12,21],[-12,-9]),'南',V('ink'),15)+put(near(pr(0,1,0),[14,5],[12,21],[12,-9]),'北',V('ink'),15);
 s+=put(near(tip,[7*k,4,side[0]],[7*k,-5,side[0]],[7*k,13,side[0]],[-9*k,1,side[1]],[0,-9]),n?'天北極':'天南極',V('axis'));
 s+=put([[cx,24],[cx-22*k,24],[cx+22*k,24],[cx-22*k,38],[cx+22*k,38]],'天頂',V('ink2'),13);
 s+=put(near(pr(1,0,0),[0,20],[-18,19],[18,19],[-30,17],[30,17]),'東',V('ink'),15)+put(near(pr(-1,0,0),[0,-8],[-18,-7],[18,-7],[-30,-5],[30,-5]),'西',V('ink'),15);
 return svgWrap(420,332,s,'天球與天體的視運動軌跡')}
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
