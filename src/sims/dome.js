/* 天球：換緯度、換赤緯或日期，看天體的軌跡 */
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
