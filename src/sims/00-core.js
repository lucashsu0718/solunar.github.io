/* 互動圖。位置都用球面幾何算出來，畫面是即時產生的 SVG。
   樣子和 src/figs/_draw.py 畫的圖一樣：同一組顏色、線的粗細、發光的太陽、灰色的月亮。改了一邊，另一邊也要改。
   紙上的圖用主題變數 V('ink')…，日間、夜間自動換色；夜空用下面這些固定的顏色。字最小 13。 */
const RAD=Math.PI/180, S=d=>Math.sin(d*RAD), Co=d=>Math.cos(d*RAD), Tn=d=>Math.tan(d*RAD);
const NIGHT='#0b0e13', LAND='#04060a', NI='#e9edf2', ND='#9ba6b2', NL='#5c6773', GOLD='#ffc061', NAXIS='#6fd3c6';      /* 夜空的底、地面；字、次要的字、細線；日光、自轉軸 */
const LIT='#f3e2b6', MLIT='#e9edf2', MDARK='#39424d', VLIT='#ffe3a3', VDARK='#4d4536', SPIN='#dc5530';                 /* 地球受光的那一面；月亮、金星的亮與暗；自轉的箭頭 */
const DASH='4.5 5', DOTS='.1 5';                                                                                     /* 虛線、點線（線頭都是圓的） */
const f1=v=>(Math.round(v*10)/10).toString();
const mod=(a,n)=>((a%n)+n)%n, clamp01=v=>Math.max(0,Math.min(1,v));
const V=n=>`var(--${n})`;
let UID=0;const uid=()=>(window.__UID0?'sp':'sl')+(++UID);      /* 預先存下來的畫面（prerender.js）用另一個字頭，才不會和正在操作的重複 */
const G={
 T:(x,y,s,c,z=14,a='middle',b=0,h)=>`<text x="${f1(x)}" y="${f1(y)}" fill="${c}" font-size="${z}" text-anchor="${a}"${b?' font-weight="600"':''}${h?` stroke="${h}" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round"`:''}>${s}</text>`,
 L:(x1,y1,x2,y2,c,w=1.5,d,o)=>`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${d?` stroke-dasharray="${d}"`:''}${o?` opacity="${o}"`:''}/>`,
 /* 箭頭：尖端在 (x,y)，三個角都是圓的。a 是弧度，y 向下 */
 H:(x,y,a,c,s=8)=>{x-=1.5*Math.cos(a);y-=1.5*Math.sin(a);s-=1.8;const q=k=>f1(x-s*Math.cos(a+k))+','+f1(y-s*Math.sin(a+k));return`<polygon points="${f1(x)},${f1(y)} ${q(-.45)} ${q(.45)}" fill="${c}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>`},
 A:(x1,y1,x2,y2,c,w=1.8,d,s=9)=>{const a=Math.atan2(y2-y1,x2-x1);return G.L(x1,y1,x2-s*.7*Math.cos(a),y2-s*.7*Math.sin(a),c,w,d)+G.H(x2,y2,a,c,s)},
 C:(x,y,r,f='none',s,w=1.5,d,o)=>`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${f}"${s?` stroke="${s}" stroke-width="${w}"`:''}${d?` stroke-dasharray="${d}" stroke-linecap="round"`:''}${o?` opacity="${o}"`:''}/>`,
 P:(p,c,w=1.8,d,f='none',o,cl)=>`<path d="M${p.map(q=>f1(q[0])+' '+f1(q[1])).join('L')}${cl?'Z':''}" fill="${f}"${c?` stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`:''}${d?` stroke-dasharray="${d}"`:''}${o?` opacity="${o}"`:''}/>`,
 /* 折線加箭頭。線停在箭頭裡面，粗線的圓頭才不會從箭尖凸出來 */
 PA:(p,c,w=1.8,d,s=9)=>{const n=p.length,e=p[n-1];let i=n-2;while(i>0&&Math.hypot(p[i][0]-e[0],p[i][1]-e[1])<s*.75)i--;const a=Math.atan2(e[1]-p[i][1],e[0]-p[i][0]);return G.P([...p.slice(0,i+1),[e[0]-s*.7*Math.cos(a),e[1]-s*.7*Math.sin(a)]],c,w,d)+G.H(e[0]+1.5*Math.cos(a),e[1]+1.5*Math.sin(a),a,c,s)},
 arc:(x,y,r,a,b,k=40)=>Array.from({length:k+1},(_,i)=>{const t=a+(b-a)*i/k;return[x+r*Co(t),y-r*S(t)]}),
 /* 漸層。st：[[位置, 顏色, 不透明度], …]。傳回 [定義, 填色] */
 grad:(st,kind='linear',more='')=>{const id=uid();return[`<${kind}Gradient id="${id}"${more}>${st.map(([a,c,o])=>`<stop offset="${Math.round(a*1e3)/1e3}" stop-color="${c}"${o==null?'':` stop-opacity="${Math.round(o*1e3)/1e3}"`}/>`).join('')}</${kind}Gradient>`,`url(#${id})`]},
 /* 光暈：從 core（亮著的那一塊占半徑的幾成）往外平滑變淡，到 r 剛好是 0 */
 glow:(x,y,r,c=GOLD,o=.5,core=0)=>{const[d,f]=G.grad([[0,1],[.18,.66],[.38,.36],[.6,.14],[.8,.04],[1,0]].map(([t,k])=>[core+(1-core)*t,c,o*k]),'radial');return d+G.C(x,y,r,f)},
 /* 太陽是發光的圓盤，沒有尖角；亮星是小小的亮核加一圈光，r 愈大愈亮 */
 sun:(x,y,r=13,c=V('sun'),k=2.3,o=.55)=>{const[d,f]=G.grad([[0,'#fff',.8],[.45,'#fff',.42],[1,'#fff',0]],'radial');return G.glow(x,y,r*k,c,o,.9/k)+G.C(x,y,r,c)+d+G.C(x,y,r,f)},
 star:(x,y,r=6,c=GOLD,core)=>G.glow(x,y,r*1.7,c,.6)+G.C(x,y,r*.5,core||c),
 /* 俯視的球：朝 dir（度，逆時針）的那一半被照亮 */
 half:(x,y,r,dir,lit=MLIT,dark=MDARK,edge,w=1)=>{const a=[x+r*Co(dir+90),y-r*S(dir+90)],b=[x+r*Co(dir-90),y-r*S(dir-90)];return G.C(x,y,r,dark)+`<path d="M${f1(a[0])} ${f1(a[1])}A${r} ${r} 0 0 1 ${f1(b[0])} ${f1(b[1])}Z" fill="${lit}"/>`+(edge?G.C(x,y,r,'none',edge,w):'')},
 /* 月相：0<e<180 時亮的是右邊，明暗的分界是半個橢圓，最後再轉 rot 度 */
 moon:(x,y,r,e,rot=0,dark=MDARK,lit=MLIT,edge)=>{e=mod(e,360);const k=Co(e),w=e<180;let s=G.C(x,y,r,dark);if(e>3&&e<357){const rx=r*Math.abs(k);s+=`<path d="M${f1(x)} ${f1(y-r)}A${f1(r)} ${f1(r)} 0 0 ${w?1:0} ${f1(x)} ${f1(y+r)}A${f1(rx)} ${f1(r)} 0 0 ${w?(k>0?0:1):(k>0?1:0)} ${f1(x)} ${f1(y-r)}Z" fill="${lit}"/>`}if(edge)s+=G.C(x,y,r,'none',edge,1);return`<g transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})">${s}</g>`},
 /* 站在 (x,y) 的人，頭朝 a 度（從右邊逆時針算） */
 man:(x,y,a,c,s=1)=>{const X=Co(a),Y=-S(a),q=(u,v)=>f1(x+s*(u*X-v*Y))+' '+f1(y+s*(u*Y+v*X));return`<path d="M${q(1.2,-1.5)}L${q(1.2,1.5)}L${q(10,2.9)}Q${q(12.4,2.9)} ${q(12.4,0)}Q${q(12.4,-2.9)} ${q(10,-2.9)}Z" fill="${c}" stroke="${c}" stroke-width="${f1(2.2*s)}" stroke-linejoin="round"/>`+G.C(x+17.6*s*X,y+17.6*s*Y,3.3*s,c)}
};
const svgWrap=(w,h,b,l)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${l}">${b}</svg>`;

/* ---------- 天空 ---------- */
/* 顏色看太陽的仰角，由上到下五個色：入夜和 _draw.py 的 night_photo 一樣，日落和 dusk 一樣，白天是銀藍；中間的仰角按比例混 */
const SKY=[[-15,'#0b0e13','#11161d','#1a2029','#232a34','#2a323d'],[-7,'#10151c','#1f252d','#3a3d43','#6a5a51','#97755d'],[-1,'#161c24','#39404a','#80685a','#cf9160','#ffc27a'],[7,'#62788c','#93a4b1','#bfc0ba','#dccdb0','#ecd6ab'],[20,'#8da7bd','#a6bccd','#bfcfdb','#d3dee6','#e2e9ee']];
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function sky(alt){let i=0;while(i<SKY.length-2&&alt>SKY[i+1][0])i++;const a=SKY[i],b=SKY[i+1],t=clamp01((alt-a[0])/(b[0]-a[0]));return[0,.42,.7,.88,1].map((p,j)=>[p,mix(a[j+1],b[j+1],t)])}
/* 天空在高度 y（0 最上面、1 地平線）的顏色；疊在一個顏色上，用白字還是黑字才看得清楚 */
const skyAtY=(st,y)=>{let i=0;while(i<st.length-2&&y>st[i+1][0])i++;return mix(st[i][1],st[i+1][1],clamp01((y-st[i][0])/(st[i+1][0]-st[i][0])))};
const inkOn=c=>{const[r,g,b]=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b>.18?'#04060a':'#fff'};
/* 背景的星：暗的多、亮的少，愈亮愈大。每次都一樣，所以算一次就好 */
const starry=(w,h,k,seed)=>{const id=[w,h,k,seed].join();if(!starry[id]){let q=seed*7919,s='';const rn=()=>(q=(q*1103515245+12345)%2147483648)/2147483648;for(let i=0;i<k;i++){const x=3+rn()*(w-6),y=3+rn()*(h-6),u=rn();s+=`<circle cx="${f1(x)}" cy="${f1(y)}" r="${(.42+.85*u**5).toFixed(2)}" opacity="${(.2+.6*u*u).toFixed(2)}"/>`}starry[id]=`<g fill="${NI}">${s}</g>`}return starry[id]};
/* 地面的剪影和上面的方位。names：[[x, 字, 是不是主要的方位, 對齊], …] */
const land=(w,y,h,names,hill)=>(hill?`<path d="M0 ${y+h}${Array.from({length:9},(_,i)=>`L${f1(w*i/8)} ${f1(y+(i%2?3:-2))}`).join('')}L${w} ${y+h}Z" fill="${LAND}"/>`:`<rect y="${y}" width="${w}" height="${h}" fill="${LAND}"/>`)+names.map(([x,t,main,a])=>G.T(x,y+h/2+(hill?6:5),t,main?GOLD:NI,14,a||'middle',1)).join('');

/* ---------- 會動的字自己找位置 ----------
   at：幾個候選 [x, y, 對齊]，愈前面愈想要。pts：線和圖形經過的點；used：已經放好的字占的範圍，放好之後會加進去。選壓到最少的那個 */
const dots=(x1,y1,x2,y2)=>{const n=Math.ceil(Math.hypot(x2-x1,y2-y1)/3)||1;return Array.from({length:n+1},(_,i)=>[x1+(x2-x1)*i/n,y1+(y2-y1)*i/n])};
const boxOf=(x,y,s,z,a)=>{const w=[...s].reduce((q,c)=>q+(c>'\u2e7f'?1:.58),0)*z,l=a==='middle'?x-w/2:a==='end'?x-w:x;return[l,y-z*.86,l+w,y+z*.16]};
function label(at,s,c,z,b,pts,used,halo,area=[2,1,418,1e4]){let best,low=1e9;at.forEach(([x,y,a='middle'],i)=>{const q=boxOf(x,y,s,z,a);let k=i*.5+(q[0]<area[0]||q[1]<area[1]||q[2]>area[2]||q[3]>area[3]?400:0);for(const[u,v]of pts)if(u>q[0]-2&&u<q[2]+2&&v>q[1]-1&&v<q[3]+1)k+=3;for(const u of used){const w=Math.min(q[2],u[2])-Math.max(q[0],u[0])+8,h=Math.min(q[3],u[3])-Math.max(q[1],u[1])+1;if(w>0&&h>0)k+=60+w*h}if(k<low){low=k;best=[x,y,a,q]}});used.push(best[3]);return G.T(best[0],best[1],s,c,z,best[2],b,halo)}

const hhmm=t=>{t=mod(Math.round(t*60),1440);const h=Math.floor(t/60),m=t%60;return h+':'+String(m).padStart(2,'0')};
const hName=t=>{t=mod(t,24);return t<4.5?'深夜':t<7?'清晨':t<11?'上午':t<13.5?'中午':t<17?'下午':t<19.5?'傍晚':'晚上'};
const LUN=['','初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
const phaseName=e=>{e=mod(e,360);return e<8||e>352?'新月':e<78?'眉月':e<102?'上弦月':e<168?'盈凸月':e<192?'滿月':e<258?'虧凸月':e<282?'下弦月':'殘月'};

/* ---------- 滑桿、選項、播放鈕 ---------- */
function shell(el){el.querySelectorAll('.stage,.readout,.ctl').forEach(x=>x.remove());const st=document.createElement('div');st.className='stage';const rd=document.createElement('div');rd.className='readout';rd.setAttribute('aria-live','polite');const ct=document.createElement('div');ct.className='ctl';const cap=el.querySelector('figcaption');el.insertBefore(st,cap);el.insertBefore(rd,cap);el.insertBefore(ct,cap);return{st,rd,ct}}
function slider(ct,label,min,max,step,val,fmt,on){const w=document.createElement('label');w.className='sl';w.innerHTML=`<span class="sl-t">${label}</span><output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;const i=w.querySelector('input'),o=w.querySelector('output');const u=()=>{o.textContent=fmt(+i.value)};i.addEventListener('input',()=>{u();on(+i.value)});u();ct.append(w);return{set(v){i.value=v;u()},get:()=>+i.value,el:w}}
function chips(ct,items,on,label){const w=document.createElement('div');w.className='chips';if(label)w.innerHTML=`<span class="chips-t">${label}</span>`;const bs=items.map(([t,v])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',()=>{on(v);mark(v)});b._v=v;w.append(b);return b});const mark=v=>bs.forEach(b=>b.setAttribute('aria-pressed',String(b._v===v)));ct.append(w);return{mark,el:w}}
function playBtn(ct,tick,stopAt){const b=document.createElement('button');b.type='button';b.className='play';let on=false,raf,last;const lab=()=>b.textContent=on?'暫停':'播放';const loop=ts=>{if(!on)return;if(!b.offsetParent){on=false;lab();live();return}if(last&&ts-last<30){raf=requestAnimationFrame(loop);return}const dt=Math.min(60,ts-(last||ts));last=ts;if(tick(dt/1000)===false){on=false;lab();return}raf=requestAnimationFrame(loop)};const live=()=>ct.parentNode?.querySelector('.readout')?.setAttribute('aria-live',on?'off':'polite');b.addEventListener('click',()=>{on=!on;last=0;lab();live();if(on)raf=requestAnimationFrame(loop)});lab();ct.append(b);return{stop(){on=false;lab()}}}

/* 考考自己：換題目、公布答案時會換掉裡面的按鈕，用鍵盤操作的人焦點要留在這裡，報讀軟體也要唸出來 */
function quizBox(ct){const q=document.createElement('div');q.className='quiz';q.setAttribute('aria-live','polite');ct.append(q);return q}
function refill(q,fn){const had=q.contains(document.activeElement);fn();if(had)q.querySelector('button')?.focus({preventScroll:true})}

const SIM={};

/* ---------- 日月的位置：首頁的月曆、開場和場景都用這裡 ---------- */
function ephem(J){const g=357.529+.98560028*J,L=280.459+.98564736*J+1.915*S(g)+.02*S(2*g);const M=134.963+13.064993*J,D=297.850+12.190749*J,F=93.272+13.22935*J;
 const lam=218.316+13.176396*J+6.289*S(M)+1.274*S(2*D-M)+.658*S(2*D)+.214*S(2*M)-.186*S(g)-.114*S(2*F),bet=5.128*S(F)+.281*S(M+F)+.278*S(M-F)+.173*S(2*D-F);
 const eq=(l,b)=>{const o=23.437;return{ra:Math.atan2(S(l)*Co(o)-Tn(b)*S(o),Co(l))/RAD,dec:Math.asin(S(b)*Co(o)+Co(b)*S(o)*S(l))/RAD}};
 return{sun:eq(L,0),moon:eq(lam,bet),e:mod(lam-L,360)}}
function skyNow(d=new Date()){const J=d.getTime()/864e5+2440587.5-2451545,lat=25.04,lon=121.56;
 /* lunar date: whole days (UTC+8) since the last new moon */const dn=x=>Math.floor(x+.5+8/24+.00001),end=dn(J)+.5-8/24;let j=end-ephem(end).e/12.19;for(let i=0;i<4;i++)j-=(mod(ephem(j).e+180,360)-180)/12.19;
 /* rise, transit, set during today's calendar day in Taipei */const J0=dn(J)-.5-8/24,out={sun:{},moon:{}};
 for(const k of['sun','moon']){const h0=k==='sun'?-.833:.12;let pa=null,ph=null;for(let m=0;m<=1440;m+=2){const Jt=J0+m/1440,q=ephem(Jt)[k],H=mod(280.4606+360.9856474*Jt+lon-q.ra+180,360)-180,a=Math.asin(S(lat)*S(q.dec)+Co(lat)*Co(q.dec)*Co(H))/RAD;
   if(pa!==null){if(pa<h0&&a>=h0)out[k].rise=m/60;if(pa>=h0&&a<h0)out[k].set=m/60;if(ph<0&&H>=0&&H-ph<90){out[k].noon=m/60;out[k].dec=q.dec}}pa=a;ph=H}}
 return{e:ephem(J).e,lunar:Math.max(1,Math.min(30,dn(J)-dn(j)+1)),...out}}
/* 任一時刻（儒略日，從 J2000 起算）太陽和月亮在臺北天空的位置；v 是（東, 北, 上）單位向量 */
function skyAt(J,lat=25.04,lon=121.56){const q=ephem(J),g=280.4606+360.9856474*J+lon;const b=k=>{const H=mod(g-q[k].ra+180,360)-180,d=q[k].dec,v=[-Co(d)*S(H),Co(lat)*S(d)-S(lat)*Co(d)*Co(H),S(lat)*S(d)+Co(lat)*Co(d)*Co(H)];return{H,dec:d,v,alt:Math.asin(v[2])/RAD,az:mod(Math.atan2(v[0],v[1])/RAD,360)}};return{e:q.e,sun:b('sun'),moon:b('moon')}}
/* 站在地上看，月亮亮面朝哪個方向（以畫面右方為 0°、逆時針為正） */
function litAngle(m,s){const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],h=Math.hypot(m[0],m[1])||1e-9,up=[-m[2]*m[0]/h,-m[2]*m[1]/h,h],rt=[m[1]/h,-m[0]/h,0];return Math.atan2(dot(s,up),dot(s,rt))/RAD}
function mountSims(root){root.querySelectorAll('[data-sim]:not([data-on])').forEach(el=>{el.dataset.on=1;try{SIM[el.dataset.sim](el,JSON.parse(el.dataset.o||'{}'))}catch(err){console.error(el.dataset.sim,err)}})}
