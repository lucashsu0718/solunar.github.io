/* 星跡：換方位、換緯度。畫面和圖 8-1 一樣：黑的地面、有亮有暗的星跡、青色的自轉軸 */
const FAINT=[.55,.85,.65,1,.5,.75];
function trails(lat,az,hours,o={}){const W=420,Hh=250,al=o.alt??27,f=[S(az)*Co(al),Co(az)*Co(al),S(al)],rt=[Co(az),-S(az),0],up=[-S(az)*S(al),-Co(az)*S(al),Co(al)],k=(W/2)/Tn(44),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const enu=(h,d)=>[-Co(d)*S(h),Co(lat)*S(d)-S(lat)*Co(d)*Co(h),S(lat)*S(d)+Co(lat)*Co(d)*Co(h)];let oy=Hh*.5;const hy=Math.min(Hh-30,oy+k*Tn(al));oy=hy-k*Tn(al);
 const pr=v=>{const z=dot(v,f);return z<.12?null:[W/2+k*dot(v,rt)/z,oy-k*dot(v,up)/z]};let seed=(o.seed||11)*7919+Math.round(lat*3)+az;const rn=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 let s='',c=[],n=0;while(c.length<44&&n++<6000){const d=Math.asin(rn()*2-1)/RAD,h=rn()*360-180,m=pr(enu(h+7.5*hours,d));if(!m||m[0]<-10||m[0]>W+10||m[1]<-10||m[1]>hy-5)continue;if(c.some(q=>Math.hypot(m[0]-q[2],m[1]-q[3])<40))continue;c.push([h,d,m[0],m[1]])}
 c.forEach((q,i)=>{const p=[];for(let j=0;j<=18;j++){const m=pr(enu(q[0]+15*hours*j/18,q[1]));if(m&&m[1]<hy)p.push(m)}if(p.length<3)return;const l=Math.hypot(p[p.length-1][0]-p[0][0],p[p.length-1][1]-p[0][1]);s+=i%2&&l>18?G.PA(p,'#fff',1.9,null,8.5):G.P(p,'#b9c3cf',1.6,null,undefined,FAINT[i%6])});
 /* 天極畫十字；面向東、西時天極不在畫面裡，畫出自轉軸往哪邊倒 */
 let axis='';const pole=lat>=0?[0,Co(lat),S(lat)]:[0,-Co(lat),-S(lat)],[x,y]=pr(pole)||[-1,-1];
 if(o.axis!==false){if(y>8&&y<hy&&x>0&&x<W&&Math.abs(lat)>1)axis=G.L(x-8,y,x+8,y,NAXIS,2.4)+G.L(x,y-8,x,y+8,NAXIS,2.4)+G.T(x+14,Math.min(y+5,hy-9),lat>=0?'天北極':'天南極',NAXIS,14,'start',1,NIGHT);
  if(az===90||az===270){let u=dot(pole,rt),v=pole[2];const m=Math.hypot(u,v),X=W/2+140*u/m,Y=hy-140*v/m,a=u<0?'end':'start',q=u<0?-6:6;axis+=G.A(W/2,hy,X,Y,NAXIS,2.6,DASH,11)+G.T(X+q,Math.min(Y-5,hy-9),'自轉軸',NAXIS,14,a,1,NIGHT)}}
 const nm={0:['西','北','東'],90:['北','東','南'],180:['東','南','西'],270:['南','西','北']}[az],[d,g]=G.grad([[0,NIGHT],[.55,'#131820'],[1,'#2a323d']],'linear',` gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${f1(hy)}"`);
 return svgWrap(W,Hh,d+`<rect width="${W}" height="${Hh}" fill="${g}"/>${s}`+land(W,hy,Hh-hy,o.hide?[[W/2,'面向哪裡？',1]]:[[14,nm[0],0,'start'],[W/2,'面向'+nm[1]+'方',1],[W-14,nm[2],0,'end']],true)+axis,'星跡圖')}
SIM.trails=function(el,o){let lat=o.lat??25,az=o.az??90,hr=2,seed=11,hide=false;const{st,rd,ct}=shell(el);
 const why=(la,a)=>{const n=la>0;if(a===0)return n?'圓心（天北極）露在地平線上方，星星逆時針轉':'弧線的圓心在地平線下，星星由右（東）往左（西）走';if(a===180)return n?'弧線的圓心在地平線下，星星由左（東）往右（西）走':'圓心（天南極）露在地平線上方，星星順時針轉，圓心附近沒有亮星';if(a===90)return`星星正在升起，往${n?'右（南）':'左（北）'}上方斜，自轉軸倒向${n?'左邊的北方':'右邊的南方'}`;return`星星正在落下，往${n?'右（北）':'左（南）'}下方斜，自轉軸倒向${n?'右邊的北方':'左邊的南方'}`};
 function draw(){st.innerHTML=trails(lat,az,hr,{seed,hide,axis:!hide});if(hide)return;rd.innerHTML=`<p><b>${latName(lat)}，面向${{0:'北',90:'東',180:'南',270:'西'}[az]}方</b>：${Math.abs(lat)<1?'兩極都在地平線上，東西方的星跡幾乎垂直地面':why(lat,az)}。曝光 ${hr} 小時，圓心角 ${15*hr}°。${(az===90||az===270)&&Math.abs(lat)>=1?`星跡和鉛直線夾約 ${f1(Math.abs(lat))}°，等於緯度。`:''}</p>`}
 const c1=chips(ct,[['北',0],['東',90],['南',180],['西',270]],v=>{az=v;draw()},'面向');c1.mark(az);
 const s1=slider(ct,'所在緯度',-60,60,1,lat,latName,v=>{lat=v;draw()}),s2=slider(ct,'曝光時間',.5,6,.5,hr,v=>v+' 小時',v=>{hr=v;draw()});
 const qz=quizBox(ct),ctl=[c1.el,s1.el,s2.el];
 const go=(t)=>{const b=document.createElement('button');b.type='button';b.className='go';b.textContent=t;b.onclick=start;qz.append(b)};
 function start(){lat=(Math.random()<.5?-1:1)*(18+Math.floor(Math.random()*30));az=[0,90,180,270][Math.floor(Math.random()*4)];hr=1.5;seed=1+Math.floor(Math.random()*900);hide=true;draw();rd.innerHTML='';ctl.forEach(x=>x.hidden=true);let a={};
  refill(qz,()=>{qz.innerHTML='<p>箭頭是星星移動的方向。這張照片在哪個半球、面向哪一方拍的？</p>';
   const r1=document.createElement('div'),r2=document.createElement('div');r1.className=r2.className='chips';const mk=(row,key,items)=>items.forEach(([t,v])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>{a[key]=v;[...row.children].forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if('h'in a&&'z'in a)done()};row.append(b)});
   mk(r1,'h',[['北半球',1],['南半球',-1]]);mk(r2,'z',[['面北',0],['面東',90],['面南',180],['面西',270]]);qz.append(r1,r2)});
  const done=()=>{const ok=a.h===Math.sign(lat)&&a.z===az;hide=false;ctl.forEach(x=>x.hidden=false);c1.mark(az);s1.set(lat);s2.set(hr);draw();refill(qz,()=>{qz.innerHTML=`<p class="${ok?'ok':'no'}"><b>${ok?'答對了':'答案是'+(lat>0?'北':'南')+'半球、面'+{0:'北',90:'東',180:'南',270:'西'}[az]}</b>。${why(lat,az)}。</p>`;go('再出一題')})}}
 qz.innerHTML='<p>拉一拉滑桿，再來考考自己：</p>';go('隨機出一張星跡圖');draw()};
