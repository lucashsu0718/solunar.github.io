/* 閱讀器：一次顯示一節、批改題目、錯題本、搜尋。紀錄存在這台裝置的 localStorage，關掉也能照常閱讀。 */
(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement,BASE=root.dataset.base||'',KEY=root.dataset.key||'solunar';/* 每一章一把鑰匙；配色全站共用，記在 solunar 裡 */
const mem={q:{},c:{},last:'',theme:''},read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return{}}},write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
Object.assign(mem,read(KEY));if(KEY!=='solunar')mem.theme=read('solunar').theme||'';
const save=()=>write(KEY,mem),saveTheme=()=>KEY==='solunar'?save():write('solunar',{...read('solunar'),theme:mem.theme});
const secs=$$('main>section'),ids=secs.map(s=>s.id.slice(1)),title=Object.fromEntries(secs.map(s=>[s.id.slice(1),s.dataset.t]));
const key=q=>q.dataset.u;/* 題目的固定代號，增刪題目也不會對錯題 */
let cur='0';const left={};/* 每一節離開時捲到哪裡；按上一頁會回到那裡 */
/* 捲到某個元素：自己算位置，不影響外層容器 */
const goTo=(el,mid)=>{const r=el.getBoundingClientRect(),top=scrollY+r.top;scrollTo(0,Math.max(0,mid?top-(innerHeight-r.height)/2:top-84))};

/* ---------- navigation ---------- */
const toc=$('#toc'),wide=()=>!('drawer'in root.dataset)&&matchMedia('(min-width:68rem)').matches;/* data-drawer：目錄在寬螢幕也是抽屜 */
function openToc(v){if(wide()){toc.hidden=false;return}toc.hidden=!v;document.body.style.overflow=v?'hidden':'';if(v){if(find.value){find.value='';search()}{const c=$('#tocList a[aria-current]');if(c)toc.scrollTop=Math.max(0,c.offsetTop-innerHeight/2)}$('#tocX').focus({preventScroll:true})}else $('#btnToc').focus({preventScroll:true})}
function show(id,o={}){
 if(!ids.includes(id))id='0';left[cur]=scrollY;cur=id;if(id==='W')wrongBook();
 secs.forEach(s=>s.classList.toggle('on',s.id==='s'+id));document.body.classList.toggle('at-home',id==='0');
 const s=$('#s'+id);mountSims(s);
 $$('.toc a').forEach(a=>a.dataset.go===id?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('.bar .now-at').textContent=id==='0'?'':(/^\d+$/.test(id)?id+'　':'')+title[id];
 if(o.push!==false)try{history.pushState({id},'',id==='0'?location.pathname+location.search:'#s'+id)}catch(e){}
 if(/^\d+$/.test(id)&&id!=='0'){mem.last=id;save()}
 if(!toc.hidden&&!wide())openToc(false);
 if(o.el){const d=o.el.closest('details');if(d)d.open=true;goTo(o.el,true);o.el.classList.remove('found');void o.el.offsetWidth;o.el.classList.add('found')}
 else if(o.q){const q=document.getElementById('q'+o.q);if(q){const d=q.closest('details');if(d)d.open=true;goTo(q);q.querySelector('.op,button')?.focus({preventScroll:true})}}
 else scrollTo(0,o.back?left[id]||0:0);
 resume();line();if(id==='0'){COVER.home();turnTo(mem.last)}else COVER.opener(id,count)}
document.addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(!a)return;e.preventDefault();show(a.dataset.go,{q:a.dataset.q})});
/* 網址可以指到某一節（#s15）或某一題（#q15-3） */
const fromHash=()=>{const m=location.hash.match(/^#([sq])(\w+)(-\d+)?$/);return m?[m[2],{push:false,q:m[1]==='q'&&m[3]?m[2]+m[3]:undefined}]:['0',{push:false}]};
addEventListener('popstate',e=>{if(e.state)show(e.state.id,{push:false,back:true});else{const[id,o]=fromHash();show(id,{...o,back:!o.q})}});
/* 首頁的直排目次翻到上次讀的那一節 */
function turnTo(id){const b=$('.book'),a=b&&id&&$(`a[data-go="${id}"]`,b);if(!a||b.dataset.on===id)return;b.dataset.on=id;const r=a.getBoundingClientRect(),q=b.getBoundingClientRect();if(q.width)b.scrollLeft+=(r.left+r.right-q.left-q.right)/2}
$('#btnToc').addEventListener('click',()=>openToc(true));$('#tocX').addEventListener('click',()=>openToc(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!toc.hidden&&!wide())openToc(false)});
matchMedia('(min-width:68rem)').addEventListener('change',e=>{toc.hidden=!e.matches;document.body.style.overflow=''});

/* ---------- 上方那條紅線：這一節讀到哪裡 ---------- */
const strip=$('.read');let tick=0;
function line(){const h=document.documentElement.scrollHeight-innerHeight;strip.style.setProperty('--p',(h>0?Math.min(1,Math.max(0,scrollY/h)):0).toFixed(4));tick=0}
addEventListener('scroll',()=>{if(!tick)tick=requestAnimationFrame(line)},{passive:true});addEventListener('resize',line);

/* ---------- theme ---------- */
const TC=(root.dataset.tc||'#e6edee,#131a2b').split(','),bt=$('#btnTheme'),dark=()=>{const t=mem.theme||root.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
function theme(){if(mem.theme)root.dataset.theme=mem.theme;$$('meta[name=theme-color]').forEach((m,i)=>{m.content=TC[+(mem.theme?mem.theme==='dark':!!i)]});bt.textContent=dark()?'日間':'夜間';bt.setAttribute('aria-label',dark()?'切換成日間配色':'切換成夜間配色')}
bt.addEventListener('click',()=>{mem.theme=dark()?'light':'dark';saveTheme();theme()});theme();
{const e=skyNow().e;/* 夜間的字標，o 是今天的月相 */$$('.o-moon').forEach(g=>{const c=$('circle',g);g.innerHTML=G.moon(+c.getAttribute('cx'),+c.getAttribute('cy'),+c.getAttribute('r'),e,0,'#3d4a68','#e9edf2')})}

/* ---------- questions ---------- */
const L=s=>[...s].map(c=>`(${c})`).join('');
function paint(q){const r=mem.q[key(q)],ans=q.dataset.a,type=q.dataset.y,act=$('.act',q);const done=!!r;
 q.classList.toggle('done',done);q.classList.toggle('right',done&&r.r===1);q.classList.toggle('wrong',done&&r.r===0);
 const br=$('.br i',q);if(br)br.textContent=done?ans:'　';
 $$('.ops>li',q).forEach(li=>{const k=li.dataset.k,A=ans.includes(k),P=done&&(r.s||'').includes(k),b=$('.op',li);li.classList.toggle('a',done&&A);li.classList.toggle('p',P);$('.tag',li).textContent=done?(A?'應選'+(P?'，你選對了':''):P?'你選了這個':''):'';b.setAttribute('aria-pressed',String(P));b.disabled=false});
 act.innerHTML='';const btn=(t,c,f)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.className=c;b.addEventListener('click',f);act.append(b);return b};
 const say=t=>{const s=document.createElement('span');s.className='res';s.setAttribute('role','status');s.textContent=t;act.append(s)};
 if(!done){if(type==='multi')btn('對答案','chk',()=>grade(q,pick(q))).disabled=true;btn(type==='open'?'看答案':'直接看詳解','see',()=>grade(q,null));return}
 if(r.r===1)say('答對了');
 else if(r.r===0){if(type==='open')say('已收進錯題本');else{const s=r.s||'',mi=[...ans].filter(k=>!s.includes(k)).join(''),ex=[...s].filter(k=>!ans.includes(k)).join('');say(type==='multi'?[mi&&'漏選 '+L(mi),ex&&'多選 '+L(ex)].filter(Boolean).join('，'):'答案是 '+L(ans))}}
 else if(type==='open'){btn('我答對了','',()=>mark(q,1));btn('我答錯了','',()=>mark(q,0))}
 else say('答案是 '+L(ans));
 btn('重做','redo',()=>{delete mem.q[key(q)];save();paint(q);tally()})}
const pick=q=>$$('.op[aria-pressed=true]',q).map(b=>b.parentNode.dataset.k).sort().join('');
function mark(q,r){mem.q[key(q)]={s:'',r};save();paint(q);tally()}
function grade(q,sel){mem.q[key(q)]=sel===null?{s:'',r:2}:{s:sel,r:sel===q.dataset.a?1:0};save();paint(q);tally()}
$$('.q').forEach(q=>{$$('.op',q).forEach(b=>b.addEventListener('click',()=>{if(q.classList.contains('done'))return;const k=b.parentNode.dataset.k;if(q.dataset.y==='multi'){b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));$('.chk',q).disabled=!pick(q)}else grade(q,k)}));paint(q)});

/* ---------- progress ---------- */
const byS={},count={};$$('.q').forEach(q=>{const n=q.id.slice(1).split('-')[0];(byS[n]??=[]).push(q)});
function tally(){let done=0,all=0,bad=0;for(const n in byS){const a=byS[n],d=a.filter(q=>mem.q[key(q)]),r=a.filter(q=>mem.q[key(q)]?.r===1);count[n]=[d.length,a.length];done+=d.length;all+=a.length;bad+=a.filter(q=>mem.q[key(q)]?.r===0).length;
  $$(`.pg[data-n="${n}"]`).forEach(x=>{if(x.classList.contains('ph'))x.style.setProperty('--k',Math.round(d.length/a.length*15));else if(x.classList.contains('lv'))x.style.setProperty('--f',(d.length/a.length).toFixed(3));else x.textContent=`${d.length}/${a.length}`;x.setAttribute('aria-label',`已練 ${d.length} 題，共 ${a.length} 題`)});
  const sc=$(`#s${n} .score`);if(sc){const w=a.filter(q=>mem.q[key(q)]?.r===0);sc.innerHTML=d.length?`這一節做了 ${d.length} 題，答對 ${r.length} 題。`:'';if(w.length){const b=document.createElement('button');b.type='button';b.textContent=`重做答錯的 ${w.length} 題`;b.addEventListener('click',()=>{w.forEach(q=>{delete mem.q[key(q)];paint(q)});save();tally();show(n,{q:w[0].id.slice(1),push:false})});sc.append(b)}}}
 $$('.tq').forEach(x=>{const r=mem.q[x.dataset.u];x.classList.toggle('ok',r?.r===1);x.classList.toggle('no',r?.r===0)});
 count.wrong=bad;$$('.pg[data-n="W"]').forEach(x=>x.textContent=bad?bad+' 題':'');
 const t=$('#total');if(t)t.textContent=done?`做了 ${done} 題，共 ${all} 題。`:'';if(cur!=='0')COVER.opener(cur,count)}
function resume(){const b=$('#resume');if(!b)return;if(mem.last&&title[mem.last]){b.hidden=false;b.dataset.go=mem.last;b.href='#s'+mem.last;b.textContent=`回到第 ${mem.last} 節`}else b.hidden=true}

/* ---------- notebook of mistakes ---------- */
function wrongBook(){const w=$$('.q').filter(q=>mem.q[key(q)]?.r===0),box=$('#wl');box.innerHTML='';
 if(!w.length){box.innerHTML='<p>還沒有錯題。做題時答錯的會自動收進來，可以在這裡直接跳回去重做。</p>'}
 else{const ul=document.createElement('ul');ul.className='wl';w.forEach(q=>{const id=q.id.slice(1),n=id.split('-')[0],li=document.createElement('li'),tx=$('.stem .tx',q).textContent.trim();li.innerHTML=`<small>第 ${n} 節 ${title[n]}，第 ${id.split('-')[1]} 題</small>`;const p=document.createElement('span');p.textContent=tx.length>68?tx.slice(0,68)+'…':tx;const b=document.createElement('button');b.type='button';b.textContent='再做一次';b.addEventListener('click',()=>{delete mem.q[key(q)];save();paint(q);tally();show(n,{q:id})});li.append(p,b);ul.append(li)});box.append(ul)}
 const c=$('#clr');c.innerHTML='';if(!Object.keys(mem.q).length)return;const b=document.createElement('button');b.type='button';b.textContent='清除所有作答紀錄';b.addEventListener('click',()=>{c.innerHTML='<p>清除後，每一節的作答和錯題都會歸零。</p>';const y=document.createElement('button');y.type='button';y.textContent='確定清除';y.addEventListener('click',()=>{mem.q={};save();$$('.q').forEach(paint);tally();wrongBook()});const x=document.createElement('button');x.type='button';x.textContent='先不要';x.addEventListener('click',wrongBook);c.append(y,x)});c.append(b)}

/* ---------- search ---------- */
const find=$('#find'),hits=$('#hits'),list=$('#tocList');let index;
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
function build(){index=[];secs.forEach(s=>{const n=s.id.slice(1);if(n==='0'||n==='W')return;const add=(el,t,k)=>{t=t.replace(/\s+/g,' ').trim();if(t)index.push({n,el,t,k,z:norm(t)})};add($('h1',s),title[n],'標題');
 $$('.hook,h2,p:not(.run):not(.hook):not(.tcap):not(.exs):not(.score):not(.stem):not(.why):not(.gt),li,tbody tr,figcaption,.chain div,.box h3,.steps h3',s).forEach(el=>{if(el.closest('.ex,.readout,.ctl,.chk-list,.ti')||(el.matches('p')&&el.closest('li,.chain')))return;add(el,el.matches('tr')?[...el.cells].map(c=>c.textContent).join('｜'):el.matches('.chain div')?$('dt',el).textContent+'：'+$('dd',el).textContent:el.matches('h2')?$('span',el).textContent:el.textContent,el.matches('h2')?'標題':'')});
 $$('.q',s).forEach(q=>add(q,$$('.stem .tx',q).map(x=>x.textContent).join(' '),`練習第 ${q.id.split('-')[1]} 題`))})}
function search(){const v=norm(find.value);hits.hidden=!v;list.hidden=!!v;if(!wide())toc.scrollTop=0;if(!v)return;if(!index)build();
 const r=index.filter(i=>i.z.includes(v)).sort((a,b)=>(b.k==='標題')-(a.k==='標題'));hits.innerHTML=`<p>${r.length?`找到 ${r.length} 筆${r.length>40?'，先列 40 筆':''}`:'找不到，換個短一點的詞試試'}</p>`;
 r.slice(0,40).forEach(i=>{const b=document.createElement('button');b.type='button';const h=document.createElement('small');h.textContent=(/^\d+$/.test(i.n)?i.n+'　':'')+title[i.n]+(i.k&&i.k!=='標題'?'　'+i.k:'');
  let p=i.t.toLowerCase().indexOf(find.value.trim().toLowerCase()),from=p>24?p-16:0;const s=document.createElement('span');const cut=i.t.slice(from,from+64);
  if(p<0)s.textContent=cut;else{const m=document.createElement('mark'),L=find.value.trim().length;m.textContent=i.t.slice(p,p+L);s.append((from?'…':'')+i.t.slice(from,p),m,i.t.slice(p+L,Math.max(p+L,from+64)))}
  if(i.t.length>from+64)s.append('…');b.append(h,s);b.addEventListener('click',()=>show(i.n,{el:i.el}));hits.append(b)})}
find.addEventListener('input',search);find.addEventListener('keydown',e=>{if(e.key==='Escape'&&find.value){e.stopPropagation();find.value='';search()}});

/* ---------- checklist ---------- */
$$('.chk-list input').forEach(i=>{i.checked=!!mem.c[i.id];i.addEventListener('change',()=>{if(i.checked)mem.c[i.id]=1;else delete mem.c[i.id];save()})});

/* 授權全文放在另一個檔案，點開才讀 */
{const d=$('.lic');if(d)d.addEventListener('toggle',()=>{const p=$('pre',d);if(d.open&&!p.textContent)fetch(BASE+'assets/licenses.txt').then(r=>r.ok?r.text():Promise.reject()).then(t=>{p.textContent=t}).catch(()=>{p.textContent='讀不到授權檔，請重新整理再試一次。'})})}

addEventListener('beforeprint',()=>$$('.on details:not(.lic)').forEach(d=>d.open=true));
toc.hidden=!wide();tally();show(...fromHash());
if(/^#s/.test(location.hash))addEventListener('load',()=>{if(scrollY<200)scrollTo(0,0)});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))addEventListener('load',()=>{try{navigator.serviceWorker.register(BASE+'sw.js').catch(()=>{})}catch(e){}});
})();
