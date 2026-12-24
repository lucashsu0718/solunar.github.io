/* ===== 波浪靠岸。線性波色散關係 ω²＝gk·tanh(kh) 算波長與波速；波高用能量通量守恆 H²·cg＝定值；波高超過 0.78 倍水深就碎。
   海嘯週期取 18 分鐘（深 4000 m 時波長約 213 km）。畫面的水深取 1/p 次方壓縮，海底才會是一條直線；波高也放大過。 ===== */
SIM.wavebeach=function(el,o){
 const g=9.8,K={wind:{n:'風浪',T:8,H:1,hm:80,p:2,N:5.2,a:19,q:1.5},swell:{n:'湧浪',T:14,H:1,hm:200,p:2,N:4.6,a:19,q:1.5},tsu:{n:'海嘯',T:1080,H:.5,hm:4000,p:3,N:3.6,a:9,q:.85}};
 let kind=o.kind??'swell',u=o.u??.7,t=0,memo={};const{st,rd,ct}=shell(el);
 const W=420,X0=0,X1=404,y0=86,D=116;
 const wn=(T,h)=>{const w=2*Math.PI/T;let k=Math.max(w*w/g,w/Math.sqrt(g*h));for(let i=0;i<30;i++){const q=Math.tanh(k*h);k-=(g*k*q-w*w)/(g*(q+k*h*(1-q*q)))}return k};
 const at=(m,h)=>{const k=wn(m.T,h),c=2*Math.PI/m.T/k,x=2*k*h,cg=c/2*(1+(x>300?0:x/Math.sinh(x)));return{k,c,cg,L:2*Math.PI/k}};
 const dep=(m,v)=>m.hm*(1-v)**m.p;
 /* 一種波浪只要算一次：每半個像素的相位與波高倍率、開始碎的位置 */
 function prep(key){if(memo[key])return memo[key];const m=K[key],ref=at(m,m.hm),n=(X1-X0)*2-8,ph=[0],r=[1];let sum=0,ib=null;for(let i=1;i<=n;i++){const v=i/((X1-X0)*2),h=dep(m,v),a=at(m,h);sum+=a.k;ph.push(sum);r.push(Math.sqrt(ref.cg/a.cg));if(ib===null&&m.H*r[i]>=.78*h)ib=i}const s=m.N*2*Math.PI/ph[ib];return memo[key]={m,ref,ph:ph.map(q=>q*s),r,ib,n}}
 const num=v=>v>=100?Math.round(v).toString():v>=10?(Math.round(v*10)/10).toString():(Math.round(v*100)/100).toString();
 const dm=v=>v>=10?Math.round(v).toString():f1(v);
 const len=L=>L>=1000?num(L/1000)+' km':num(L)+' m';
 function draw(){
  const q=prep(kind),{m,ref}=q,top=[],Hp=i=>{const j=Math.min(i,q.ib);let H=m.a*q.r[j]**m.q;if(i>q.ib)H*=(1-i/((X1-X0)*2))/(1-q.ib/((X1-X0)*2))*.8;return H};
  const eta=i=>{const rr=Math.max(0,Math.min(1,(i/q.ib-.45)/.55)),e=((1+Math.cos(q.ph[i]-t*2*Math.PI))/2)**(1+rr*1.6),mean=.5/(1+rr*1.6)**.62;return Hp(i)*(e-mean)};
  for(let i=0;i<=q.n;i++)top.push([X0+i/2,y0-eta(i)]);
  const bed=v=>y0+D*(1-v),cs=[[0,y0+D],[X1,y0],[W,y0-6]];
  let s=G.P([...top,[X1,y0],[0,y0+D]],null,0,null,V('w2'),null,1)+G.P([...cs,[W,y0+D+14],[0,y0+D+14]],null,0,null,V('sand'),null,1)+G.P(top,V('sea'),2.2);
  const xb=X0+q.ib/2;s+=G.L(xb,24,xb,y0-26,V('path'),1.4,'4 3')+G.T(xb,18,'碎浪',V('path'),13.5,'middle',1);
  if(kind!=='tsu'){const vd=1-(ref.L/2/m.hm)**(1/m.p),xd=vd*X1;s+=G.L(xd,y0+22,xd,bed(vd),V('ink2'),1.2,'4 4')+G.T(xd+6,y0+D+6,'由此往右，海底開始影響波浪',V('ink'),12.5,'start')}
  else s+=G.T(14,y0+D+6,'波長遠大於水深，整段都受海底影響',V('ink'),12.5,'start');
  s+=G.A(12,24,72,24,V('sea'),2.4,null,10)+G.T(80,29,'波浪前進',V('sea'),13.5,'start',1);
  /* 觀察點 */
  const i=Math.round(u*(X1-X0)*2),x=X0+i/2,h=dep(m,u),a=at(m,h),br=i>=q.ib,H=br?.78*h:m.H*q.r[i],yy=y0-eta(i);
  s+=G.L(x,56,x,bed(u),V('ink'),1.5)+G.C(x,yy,5,V('path'),V('paper'),1.5);const lab='水深 '+dm(h)+' m',by=Math.abs(x-xb)<46,lx=by?Math.min(x,xb)-6:Math.max(48,x);s+=G.T(lx,yy<62?40:50,lab,V('ink'),13.5,by?'end':'middle',1,V('paper'));
  /* 和外海比較 */
  const Y=y0+D+42,rows=[['波速',a.c/ref.c,num(a.c*3.6)+' km/h'],['波長',a.L/ref.L,len(a.L)],['波高',H/m.H,num(H)+' m'],['週期',1,kind==='tsu'?'18 分鐘':m.T+' 秒']];
  s+=G.T(48,Y-10,'和外海比',V('ink2'),12.5,'start')+G.L(118,Y-4,118,Y+92,V('ink2'),1.1,'3 3')+G.T(118,Y-10,'100%',V('ink2'),12);
  rows.forEach(([n,v,x2],j)=>{const yb=Y+4+j*23,w=Math.min(170,70*v);s+=G.T(6,yb+13,n,V('ink'),14,'start',1)+`<rect x="48" y="${yb+2}" width="${f1(w)}" height="13" fill="${n==='波高'?V('path'):n==='週期'?V('ink2'):V('sea')}"/>`+(70*v>170?G.L(204,yb-1,210,yb+18,V('paper'),3):'')+G.T(236,yb+13,x2,V('ink'),14,'start')+G.T(414,yb+13,Math.round(v*100)+'%',V('ink'),14,'end')});
  st.innerHTML=svgWrap(W,Y+98,s,'波浪由外海傳到岸邊的剖面，以及觀察點的波速、波長、波高、週期');
  const deep=kind!=='tsu'&&h>ref.L/2,pc=v=>Math.round(v*100)+'%';
  rd.innerHTML=`<p><b>${m.n}，水深 ${dm(h)} m</b>。${br?'波高已經接近水深，波峰衝得比底部快，浪碎掉了，能量在這裡放出來。':deep?`水深大於半個波長（${num(ref.L/2)} m），海底影響不到它，各項都和外海一樣。`:`${kind==='tsu'?'':'水深小於外海波長的一半，海底已經影響到它。'}波速剩外海的 ${pc(a.c/ref.c)}，波長也剩 ${pc(a.L/ref.L)}，${H>m.H*1.03?`波高變成 <b>${num(H/m.H)} 倍</b>`:H<m.H*.97?`波高是 ${num(H/m.H)} 倍（剛進淺水時會先略降，靠近岸邊才明顯變高）`:'波高和外海差不多'}。`}週期一直是 ${kind==='tsu'?'18 分鐘':m.T+' 秒'}。</p>`;
 }
 const c=chips(ct,[['風浪 8 秒','wind'],['湧浪 14 秒','swell'],['海嘯 18 分鐘','tsu']],v=>{kind=v;s1.set(u);draw()});c.mark(kind);
 const s1=slider(ct,'觀察點（往右愈靠岸）',0,.96,.01,u,v=>'水深 '+dm(dep(K[kind],v))+' m',v=>{u=v;draw()});
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)playBtn(ct,dt=>{t=mod(t+dt/2.6,1);draw()});
 draw();
};

/* ===== 折射。波速 c＝√(gh)，外海以週期 10 秒的深水波速 15.6 m/s 為上限；沿波向線積分 dθ/dt＝−(∂c/∂x·cosθ＋∂c/∂y·sinθ)。
   畫面 1 px 相當於水深加 0.11 m。波峰線是「同一時刻」各波向線走到的位置連起來。 ===== */
SIM.refract=function(el,o){
 let kind=o.kind??'cape',th=o.th??0;const{st,rd,ct}=shell(el),W=420,Hh=300,ys=74,c0=15.6,hp=c0*c0/9.8/ .11;/* 超過 hp 像素就是深水 */
 const cst=x=>ys+(kind==='cape'?36*Math.cos(2*Math.PI*(x-210)/260):0);
 const dp=(x,y)=>Math.max(.8,y-ys-(kind==='cape'?36*Math.cos(2*Math.PI*(x-210)/260)*Math.exp(-Math.max(0,y-ys)/95):0));
 const cc=(x,y)=>Math.sqrt(9.8*.11*Math.min(hp,dp(x,y)));
 function ray(x,y,a){const p=[[x,y]],dt=.55;for(let i=0;i<520&&dp(x,y)>1.6&&x>-600&&x<1000;i++){const v=cc(x,y),cx=(cc(x+1,y)-cc(x-1,y))/2,cy=(cc(x,y+1)-cc(x,y-1))/2;x+=dt*v*Math.sin(a);y-=dt*v*Math.cos(a);a-=dt*(cx*Math.cos(a)+cy*Math.sin(a));p.push([x,y])}return{p,a,dt,hit:dp(x,y)<=1.6}}
 function draw(){
  const a0=th*RAD,gap=26,sub=4,yb=304,rays=[];for(let i=-80;i<=145;i++){const x=i*gap/sub+(210%(gap/sub));const r=ray(x,yb,a0);r.t0=x*Math.sin(a0)/c0;r.main=mod(i,sub)===0;rays.push(r)}
  let s=`<rect width="${W}" height="${Hh}" fill="${V('w1')}"/>`;const cl='rf'+(++UID),shal=[];for(let x=0;x<=W;x+=6){let y=30;while(y<299&&dp(x,y)<60)y++;shal.push([x,y])}
  s+=G.P([...shal,[W,0],[0,0]],null,0,null,V('w2'),null,1);
  const T0=Math.min(...rays.map(r=>r.t0)),step=4.2;for(let k=0;k<80;k++){const tm=T0+k*step;let ln=[];const fl=()=>{if(ln.length>1)s+=G.P(ln,V('sea'),1.3,null,'none',.75);ln=[]};rays.forEach(r=>{const j=(tm-r.t0)/r.dt;if(j>=0&&j<r.p.length-1){const f=Math.floor(j),e=j-f,q=[r.p[f][0]+(r.p[f+1][0]-r.p[f][0])*e,r.p[f][1]+(r.p[f+1][1]-r.p[f][1])*e];if(q[0]>-40&&q[0]<W+40)ln.push(q);else fl()}else fl()});fl()}
  const g=[];for(let x=0;x<=W;x+=5)g.push([x,cst(x)]);s+=G.P([...g,[W,0],[0,0]],null,0,null,V('land'),null,1)+G.P(g,V('ink'),1.8);
  rays.filter(r=>r.main&&r.p.some(q=>q[0]>0&&q[0]<W&&q[1]<Hh)).forEach(r=>{const p=r.p.filter((q,i)=>i%3===0);p.push(r.p[r.p.length-1]);s+=r.hit?G.PA(p,V('path'),1.7,null,8):G.P(p,V('path'),1.7)});
  s=`<defs><clipPath id="${cl}"><rect width="${W}" height="${Hh}"/></clipPath></defs><g clip-path="url(#${cl})">${s}</g>`;
  if(kind==='cape')s+=G.T(210,58,'岬角',V('ink'),15,'middle',1)+G.T(80,22,'海灣',V('ink'),15,'middle',1)+G.T(340,22,'海灣',V('ink'),15,'middle',1);else s+=G.T(210,44,'平直海岸',V('ink'),15,'middle',1);
  s+=G.T(8,290,'藍線：波峰線',V('sea'),13,'start',1,V('w1'))+G.T(412,290,'紅線：波浪前進方向',V('path'),13,'end',1,V('w1'));
  st.innerHTML=svgWrap(W,Hh,s,'波浪折射的俯視圖，陸地在上、海在下');
  const side=th>0?'左':'右';
  if(kind==='flat'){const near=Math.asin(Math.sqrt(9.8*2)/c0*Math.sin(Math.abs(a0)))/RAD;rd.innerHTML=th===0?'<p><b>波浪正對著海岸來</b>。前進方向本來就垂直海岸，所以一路不轉彎。</p>':`<p>外海的波浪從<b>${side}前方</b>來，和海岸的垂直線夾 ${Math.abs(th)}°；到了水深 2 公尺的地方，只剩約 <b>${Math.round(near)}°</b>。前進方向愈來愈接近垂直海岸，波峰線愈來愈接近平行海岸。</p>`}
  else{const arc=(a,b)=>{let L=0;for(let x=a;x<b;x+=2)L+=Math.hypot(2,cst(x+2)-cst(x));return L},cnt=(a,b)=>rays.filter(r=>{const e=r.p[r.p.length-1];return r.hit&&e[0]>=a&&e[0]<b}).length/arc(a,b),cape=cnt(170,250),bay=(cnt(40,120)+cnt(300,380))/2;rd.innerHTML=`<p>紅線在外海間隔相等，代表能量平均分布。靠岸後紅線往<b>岬角</b>擠，在<b>海灣</b>散開：同樣長的一段海岸，岬角前端收到的能量大約是海灣的 <b>${f1(cape/bay)} 倍</b>${th===0?'':`。就算波浪從${side}前方來，岬角還是最集中`}。</p>`}
 }
 const c=chips(ct,[['岬角與海灣','cape'],['平直海岸','flat']],v=>{kind=v;draw()});c.mark(kind);
 slider(ct,'外海波浪從哪裡來',-50,50,5,th,v=>v===0?'正前方':(v>0?'左':'右')+`前方 ${Math.abs(v)}°`,v=>{th=v;draw()});
 draw();
};

/* ===== 突堤效應。單線模型：沿岸輸沙 Q＝E·(a0＋繞射角−∂y/∂x)，海岸線 ∂y/∂t＝−∂Q/∂x；連岸的堤擋住沙，Q＝0。
   離岸堤後方波浪變弱（E 變小），波浪由兩端繞進堤後（繞射角）。時間與距離只是示意。 ===== */
SIM.jetty=function(el,o){
 let kind=o.kind??'groin',dir=o.dir??1,yr=o.yr??10,quiz=false;const{st,rd,ct}=shell(el),W=420,Hh=236,base=84,N=211,dx=2;
 function shore(){
  const wall=i=>kind==='groin'?i===105:kind==='river'&&i>=88&&i<=107,off=kind==='off',a0=dir*(off?.32:.6),y=new Array(N).fill(0),E=new Array(N).fill(1),al=new Array(N).fill(0);
  if(off)for(let i=0;i<N;i++){const u=(i*dx+1-210)/56;E[i]=1-.8*Math.exp(-(u**4));al[i]=-.9*u*Math.exp(-u*u)}
  const dt=1.6,n=Math.round(yr*(off?95:62)/dt);for(let k=0;k<n;k++){let p=0;for(let i=0;i<N-1;i++){const q=wall(i)?0:E[i]*(a0+al[i]-(y[i+1]-y[i])/dx);if(i>0)y[i]-=dt*(q-p)/dx;p=q}}
  return y.map((v,i)=>[i*dx,base+v])}
 function draw(){
  const ln=shore(),cl='jt'+(++UID);let s=`<rect width="${W}" height="${Hh}" fill="${V('w1')}"/>`;
  /* 波峰線與前進方向：波浪往上（向岸），dir＝1 時由左前方來 */
  if(!quiz){const a=dir*35*RAD;for(let k=-1;k<9;k++){const x=k*56+20,y=214,ux=Math.cos(a)*26,uy=Math.sin(a)*26;s+=G.L(x-ux,y-uy,x+ux,y+uy,V('sea'),1.5,null,.7)}
   const x=dir===1?52:dir===-1?368:52;s+=G.A(x-Math.sin(a)*30,196+Math.cos(a)*30,x+Math.sin(a)*24,196-Math.cos(a)*24,V('path'),4.5,null,14)+G.T(dir===-1?348:dir?92:64,190,'波浪',V('path'),14,dir===-1?'end':'start',1,V('w1'));
   if(dir)s+=dir===1?G.A(18,130,100,130,V('warm'),5,null,14)+G.T(18,152,'沿岸流',V('warm'),14,'start',1,V('w1')):G.A(402,130,320,130,V('warm'),5,null,14)+G.T(402,152,'沿岸流',V('warm'),14,'end',1,V('w1'))}
  s+=G.P([...ln,[W,0],[0,0]],null,0,null,V('sand'),null,1);
  const lab=[];[[1,'sun','堆積'],[-1,'w3','侵蝕']].forEach(([sg,col,nm])=>{let seg=[],best=null;const fl=()=>{if(seg.length>3){s+=G.P([[seg[0][0],base],...seg,[seg[seg.length-1][0],base]],null,0,null,V(col),null,1);const pk=seg.reduce((a,b)=>Math.abs(b[1]-base)>Math.abs(a[1]-base)?b:a);if(Math.abs(pk[1]-base)>3.5)lab.push([seg.reduce((a,q)=>a+q[0]*Math.abs(q[1]-base),0)/seg.reduce((a,q)=>a+Math.abs(q[1]-base),0),nm])}seg=[]};ln.forEach(q=>{(q[1]-base)*sg>.5?seg.push(q):fl()});fl()});
  if(kind==='river')s+=`<rect x="179" y="0" width="34" height="${base+30}" fill="${V('w2')}"/>`+G.T(196,16,'河',V('ink'),13);
  s+=`<rect width="${kind==='river'?177:W}" height="18" fill="${V('land')}"/>`+(kind==='river'?`<rect x="215" width="205" height="18" fill="${V('land')}"/>`:'');
  const w=p=>G.P(p,V('ink'),8).replace('stroke-linecap="round"','stroke-linecap="butt"');
  const half=kind==='river'?[ln.filter(q=>q[0]<=177),ln.filter(q=>q[0]>=215)]:kind==='groin'?[ln.filter(q=>q[0]<=210),ln.filter(q=>q[0]>=212)]:[ln];half.forEach(q=>s+=G.P(q,V('ink'),1.7));
  s+=G.L(0,base,W,base,V('ink2'),1.3,'5 4');
  if(kind==='groin')s+=w([[211,30],[211,150]]);if(kind==='river')s+=w([[177,52],[177,138]])+w([[215,52],[215,138]]);if(kind==='off')s+=w([[158,150],[262,150]]);
  if(!quiz)lab.forEach(([x,nm])=>{const sd=nm==='堆積'?44:114,wl=kind==='groin'?[211,211]:kind==='river'?[177,215]:null;if(wl)x=x<196&&kind==='river'||x<211&&kind==='groin'?Math.min(x,wl[0]-26):Math.max(x,wl[1]+28);s+=G.T(Math.max(20,Math.min(400,x)),kind==='off'&&nm==='堆積'?56:kind==='off'?66:sd===44?56:118,nm,nm==='堆積'?V('ink'):V('path'),14.5,'middle',1,nm==='堆積'||kind==='off'?V('sand'):V('w1'))});
  s=`<defs><clipPath id="${cl}"><rect width="${W}" height="${Hh}"/></clipPath></defs><g clip-path="url(#${cl})">${s}</g>`;
  st.innerHTML=svgWrap(W,Hh,s,'海岸平面圖，上方是陸地，虛線是原來的海岸線');
  if(quiz){rd.innerHTML='';return}
  const A=dir===1?'左':'右',B=dir===1?'右':'左',nm={groin:'連岸堤',river:'河口堤',off:'離岸堤',none:'沒有堤'}[kind];let m;
  if(kind==='none')m=dir?`沙一路往${B}送。每一段海岸送進來和送出去的沙一樣多，海岸線不變。`:'浪正面來，沒有沿岸流，海岸線不變。';
  else if(yr===0)m='剛蓋好，海岸線還沒有變化。把年數往右拉。';
  else if(kind==='off')m=dir?`堤的後面浪變弱，沙搬不動就堆下來；沿岸流到了${B}側少了沙，那一段開始侵蝕。`:'堤的後面浪變弱，沙從兩側聚過來，海岸往堤的方向長出去；兩旁被抽走沙，稍微後退。';
  else m=dir?`沿岸流往${B}，沙被堤擋在<b>${A}側</b>（來向），所以${A}側堆積；<b>${B}側</b>（去向）等不到沙，持續侵蝕。`:'浪正面來，幾乎沒有沿岸流，兩側海岸線沒什麼變化。突堤效應要有沿岸流才會發生。';
  rd.innerHTML=`<p><b>${nm}${kind==='none'?'':`，蓋好約 ${yr} 年`}</b>。${m}</p>`;
 }
 const c1=chips(ct,[['連岸堤','groin'],['河口堤','river'],['離岸堤','off'],['不蓋堤','none']],v=>{kind=v;draw()},'堤');c1.mark(kind);
 const c2=chips(ct,[['左前方',1],['正前方',0],['右前方',-1]],v=>{dir=v;draw()},'波浪來自');c2.mark(dir);
 const s1=slider(ct,'蓋好之後',0,15,1,yr,v=>v?`約 ${v} 年`:'剛蓋好',v=>{yr=v;draw()});
 const qz=document.createElement('div');qz.className='quiz';ct.append(qz);
 const go=x=>{const b=document.createElement('button');b.type='button';b.className='go';b.textContent=x;b.onclick=start;qz.append(b)};
 function start(){kind=Math.random()<.5?'groin':'river';dir=Math.random()<.5?1:-1;yr=6+Math.floor(Math.random()*10);quiz=true;draw();[c1.el,c2.el,s1.el].forEach(x=>x.hidden=true);
  qz.innerHTML='<p>黃色是新堆的沙，深色是被侵蝕的沙灘。這裡的沿岸流往哪個方向流？</p>';const r=document.createElement('div');r.className='chips';[['往左',-1],['往右',1]].forEach(([x,v])=>{const b=document.createElement('button');b.type='button';b.textContent=x;b.onclick=()=>{quiz=false;[c1.el,c2.el,s1.el].forEach(e=>e.hidden=false);c1.mark(kind);c2.mark(dir);s1.set(yr);draw();const A=dir===1?'左':'右',B=dir===1?'右':'左';qz.innerHTML=`<p class="${v===dir?'ok':'no'}"><b>${v===dir?'答對了':'是往'+B}</b>。${A}側堆積，代表沙從${A}邊來；${B}側侵蝕，是沙要去的方向。所以沿岸流往${B}。</p>`;go('再出一題')};r.append(b)});qz.append(r)}
 qz.innerHTML='<p>反過來想：只看海岸線，猜沿岸流的方向。</p>';go('隨機出題');draw();
};
