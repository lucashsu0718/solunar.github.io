/* 月亮：一趟不中斷的飛行。從月球的臉往後退，升到北極上空看它繞地球，落進臺灣的黃昏，再回到太空看月影和地影。
   座標：地心是原點，長度以地球半徑為 1，z 軸指向北極，太陽在 +x 的無窮遠處，所以陽光永遠從畫面右邊來。
   月球在軌道上的方位 θ 從 +x 起逆時針算：0° 新月、90° 上弦、180° 滿月、270° 下弦，剛好就是月球和太陽的夾角。
   從北極往下看，地球的最上緣正好是傍晚 6 點，太陽在右邊的地平線上。往那裡落下去，就是面向南方的黃昏，左東右西，鏡頭不必轉向；
   軌道也跟著變成橫過天空的一道弧，月亮每天往左上方走一格。 */
Solunar.add(() => {
  const el = document.querySelector('.moon'); if (!el) return;
  const { ramp, mix, clamp } = Solunar, { sin, cos, hypot, sqrt, min, max, exp, log, floor, PI } = Math, rad = PI / 180;

  const FRAG = `
uniform vec4 V,M,O,P,E,D,Z,G,X;uniform vec3 C,B[3],F,Q,PL,U;uniform vec4 K[7],J[7];uniform sampler2D moon,relief,earth,dust;
/* V：目標在畫面上的位置、焦距、曝光　　C、B：鏡頭的位置與右、上、前　　M：月球中心與半徑　　F：月球正面朝哪裡
   O：軌道半徑、底色、尾巴亮度、尾巴長度　U：軌道的圓心　Q：軌道面的法線　P、PL：從臺灣看的月亮（位置、半徑、濃淡）與照在上面的陽光
   E：地球自轉、亮度、星星亮度、右邊的日光　D：黃昏的濃度、地球在畫面上的半徑、空氣厚度、西方在哪裡　Z：光霧濃度、月影的張角、地影的張角、地影裡紅光的亮度
   G：月面起伏、月食、弧線橫向縮成幾分之一（取倒數）、光霧的寬窄　X：字幕的右緣與上緣、日光的高度　K、J：黃昏的月亮（位置、半徑、濃淡；陽光、傾斜） */
const float TAU=6.28318531;const vec3 L=vec3(1.,0.,0.);
vec3 stars(vec3 d,float s,float m){
  vec3 a=abs(d);vec2 u;float f;if(a.z>a.x&&a.z>a.y){u=d.xy/a.z;f=sign(d.z);}else if(a.x>a.y){u=d.yz/a.x;f=3.+sign(d.x)*.5;}else{u=d.xz/a.y;f=5.+sign(d.y)*.5;}
  u=u*m+f*41.;vec2 i=floor(u);float k=hash(i);if(k<.84)return vec3(0.);
  vec2 o=vec2(hash(i+3.1),hash(i+7.7))*.8+.1;float z=length(u-i-o)/(m*s);
  return mix(vec3(.72,.84,1.),vec3(1.,.95,.88),hash(i+1.7))*exp(-z*z*1.3)*pow((k-.84)/.16,4.)*1.3;}
/* 月面。n：月面座標的法線（x 往右、y 往北、z 朝地球），l：陽光，v：鏡頭，fine：起伏有多明顯。
   起伏的斜率存在貼圖裡，陽光愈斜，同樣的坡看起來愈清楚，所以明暗交界最崎嶇，往受光的邊緣很快就平了 */
vec3 regolith(vec3 n,vec3 l,vec3 v,float fine){
  vec2 u=n.xy*.4965+.5;vec3 a=pow(texture2D(moon,u,-.6).rgb,vec3(2.2));float back=smoothstep(.05,-.3,n.z),sun=smoothstep(-.13,-.05,dot(n,l));
  a=mix(vec3(dot(a,vec3(.3333))),a,.2)*vec3(1.03,1.,.945);a=mix(a,vec3(.41,.40,.38),back*.75);      /* 月球幾乎沒有顏色，只留一點暖 */
  if(fine>0.){vec3 t=texture2D(relief,u,-.5).xyz,g=vec3((t.xy-.502)*2.,0.);n=normalize(n-(g-n*dot(g,n))*fine);sun*=mix(1.,t.z,smoothstep(.93,.99,l.x));}      /* 影子是照著「太陽在正東方」算的，只有上弦月能用 */
  float i=max(0.,dot(n,l))*sun,e=max(.04,dot(n,v));
  return a*(1.75*(2.*i/(i+e)*.62+i*.38))+a*vec3(.0042,.0060,.0086);}
vec4 ground(vec3 n){
  float z=clamp(n.z,-1.,1.),b=max(log2(sqrt(max(1e-4,1.-z*z))),-4.)-.5,v=asin(z)/3.14159265+.5;
  vec3 r=texture2D(earth,vec2((atan(n.y,n.x)-E.x)/TAU+.5,v),b).rgb,l=texture2D(earth,vec2((atan(-n.y,-n.x)-E.x)/TAU+1.,v),b).rgb,c=n.x>0.?r:l;
  float sea=smoothstep(.02,.09,c.b-c.r);c=pow(c,vec3(2.2));c=mix(c,vec3(.006,.026,.070)+c*vec3(.30,.42,.50),sea);return vec4(mix(vec3(dot(c,vec3(.3,.6,.1))),c,.88),sea);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 r=texture2D(dust,(vec2(i.x+37.*i.z+f.x,mod(i.y+17.*i.z,255.)+f.y)+.5)/256.).xy;return mix(r.x,r.y,f.z);}
/* 雲：立體的雜訊，跟著地球轉 */
float cloud(vec3 n){
  float c=cos(E.x),s=sin(E.x);vec3 p=vec3(n.x*c+n.y*s,n.y*c-n.x*s,n.z*1.55)*2.5+3.7;p+=1.5*(vec3(n3(p*1.3),n3(p*1.3+17.3),n3(p*1.3+31.1))-.5);
  float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*n3(p);p=p*2.13+1.7;a*=.52;}return smoothstep(.50,.80,v+.05*cos(n.z*9.));}
/* 太陽是一個圓面，影子才有漸層：x 從 0（全被遮住）到 1（完全沒被遮）時，照得到幾成陽光 */
float seen(float x){x=clamp(x,0.,1.);float a=1.-2.*x;return (acos(a)-a*sqrt(max(0.,1.-a*a)))/3.14159265;}
/* 視線穿過影錐走了多長（本影、半影），以及在多遠的地方穿過。影錐從 o 往 −x 延伸，起頭半徑 r，本影每走 1 收窄 s、半影放寬 s */
vec3 cone(vec3 d,vec3 o,float r,float s){
  vec3 w=C-o;float b=-d.x,q=max(1e-3,1.-b*b),k=dot(d,w),a=(-w.x-b*k)/q,t=(-b*w.x-k)/q,h=length(w+d*t+vec3(a,0.,0.));
  float on=smoothstep(-.02,.05,a),u=r-a*s,p=r+a*s;return vec3(on*vec2(sqrt(max(0.,u*abs(u)-h*h)),sqrt(max(0.,p*p-h*h)))/sqrt(q),t);}
void main(){
  vec2 q=gl_FragCoord.xy/R.y,p=(q-V.xy)/V.z;float px=1./(V.z*R.y),A=R.x/R.y,quiet=mix(.10,1.,max(smoothstep(X.x,X.x+.09,q.x),smoothstep(X.y,X.y+.05,q.y)));      /* 字幕後面的星星調暗，字才乾淨 */
  vec3 e=B[2]+p.x*B[0]+p.y*B[1],d=normalize(e),c=stars(d,px,34.)*E.z*quiet;if(E.z>1.)c+=stars(d.yzx,px,84.)*(E.z-1.)*.36*quiet;
  /* 右邊看不到的太陽，只透進來一點光 */
  if(E.w>0.){vec2 o=q-vec2(A+.10,X.z);float r=dot(o,o);c+=E.w*(vec3(1.,.72,.38)*.11*exp(-r*24.)+vec3(1.,.78,.50)*.015*exp(-r*10.));}
  /* 光霧：陽光經過的地方有一層薄光，影子才看得見 */
  vec3 sc=vec3(0.);
  if(Z.x>0.){
    vec3 a=cone(d,M.xyz,M.w,Z.y),b=cone(d,vec3(0.),1.,Z.z);sc=a;float s=dot(C.yz,d.yz)/max(1e-4,dot(d.yz,d.yz)),r=length(C.yz-d.yz*s),x=C.x-d.x*s;
    c+=vec3(1.,.88,.70)*Z.x*(.037*exp(-r*r*G.w)+.006*exp(-r*r*.30))*smoothstep(-7.,4.,x)*exp(-a.x*11.-a.y*1.1)*exp(-b.x*7.-b.y*.6);
  }
  /* 軌道：亮的一段拖在月球後面，看得出往哪個方向走 */
  float tr=1e9;vec3 ring=vec3(0.);float en=dot(e,Q);
  if(O.y+O.z>0.&&abs(en)>1e-4){vec3 w=C-U;float t=-dot(w,Q)/en;vec3 fl=vec3(G.z,1.,1.),S=(w+e*t)*fl;float r=length(S);if(t>0.&&r<O.x*1.5){vec3 m=S/r,gx=(B[0]-e*dot(B[0],Q)/en)*t*fl,gy=(B[1]-e*dot(B[1],Q)/en)*t*fl;
    float g=abs(r-O.x)/(length(vec2(dot(m,gx),dot(m,gy)))*px);if(g<2.){vec3 u=normalize((M.xyz-U)*fl),v=cross(Q,u);float a=mod(-atan(dot(m,v),dot(m,u)),TAU);
      ring=vec3(.82,.89,1.)*(1.-smoothstep(.4,1.4,g))*(O.y+O.z*max(0.,exp(-a/O.w)-.03));tr=t*length(e);}}}
  /* 地球 */
  float b=dot(C,d),h=length(cross(C,d)),te=1e9,ce=0.;vec3 land=vec3(0.),halo=vec3(0.);
  if(E.y>0.&&b<0.){
    float aa=-1.2*b*px,x=max(0.,h-1.);vec3 k=normalize(C-d*b);float day=smoothstep(-.30,.75,dot(k,L));
    halo=(vec3(.20,.46,1.)*.42*exp(-x*62.)+vec3(.12,.32,.85)*.030*exp(-x*12.))*(.012+day)*E.y;
    ce=smoothstep(aa,-aa,h-1.);
    if(ce>0.){te=-b-sqrt(max(0.,1.-h*h));vec3 n=normalize(C+d*te);vec4 g=ground(n);float i=dot(n,L),v=max(0.,-dot(n,d)),lit=smoothstep(-.05,1.05,i),cl=cloud(n)*(1.-.85*smoothstep(.16,.34,g.r)),sh=1.;
      vec3 w=n-M.xyz;if(Z.x>0.&&w.x<0.){float s=-w.x,u=max(.004,M.w-s*Z.y),o=M.w+s*Z.y,k=(length(w.yz)-u)/(o-u);sh=1.-pow(1.-seen(k),2.4);}      /* 月影落在地面：中間全黑的一點，外圍漸漸變亮 */
      land=mix(g.rgb*1.9,vec3(.78,.80,.83),cl*.92)*lit;
      float sp=max(0.,dot(n,normalize(L-d)));land+=vec3(1.,.93,.82)*g.a*(1.-cl)*(.30*pow(sp,90.)+.035*pow(sp,14.))*lit;
      float f=pow(1.-v,3.4);land=mix(land,vec3(.24,.48,.95)*.70*smoothstep(-.16,.55,i),.05+.72*f);
      land+=vec3(.95,.36,.13)*.010*exp(-pow((i-.03)*12.,2.));land*=mix(.012,1.,sh)*E.y;
      if(Z.x>0.)land*=exp(-(sc.x*.9+sc.y*.10)*smoothstep(.12,-.12,sc.z-te)*Z.x);}      /* 影錐在地球前面的那一段，隔著它看過去也暗一點，才看得出影子是從月球來的 */
  }
  /* 月球 */
  vec3 m=M.xyz-C;float tm=dot(m,d),hm=length(m-d*tm),am=tm*px,cm=0.;vec3 lunar=vec3(0.);
  if(tm>0.&&hm<M.w+am){
    cm=smoothstep(am,-am,hm-M.w);vec3 n=(d*(tm-sqrt(max(0.,M.w*M.w-hm*hm)))-m)/M.w,x=vec3(-F.y,F.x,0.),S=M.xyz+n*M.w;
    lunar=regolith(vec3(dot(n,x),n.z,dot(n,F)),vec3(x.x,0.,F.x),vec3(dot(-d,x),-d.z,dot(-d,F)),G.x);
    /* 地影：本影裡沒有直射的陽光，只有穿過地球大氣、折進來的紅光，越靠近邊緣越亮，最外圈帶一點藍白。
       剛開始曝光跟著亮的那一半走，影子裡只看得出灰紅；整個月面都進去以後曝光拉長，才看得到銅紅。半影收緊一點，影子的圓邊才看得清楚 */
    if(G.y>0.&&S.x<0.){float u=1.+S.x*Z.z,o=1.-S.x*Z.z,r=length(S.yz),k=1.-pow(1.-seen((r-u)/(o-u)),4.),z=r/u;
      vec3 red=mix(vec3(.055,.005,.002),vec3(.50,.088,.024),smoothstep(.12,.84,z));red=mix(red,vec3(1.35,.52,.18),smoothstep(.56,.90,z));red=mix(red,vec3(1.45,1.25,1.22),smoothstep(.84,1.,z)*.85);
      red*=mix(1.,.42+.58*smoothstep(0.,.62,-dot(n,d)),1.-smoothstep(.42,.80,z));
      lunar=mix(lunar,lunar*(k+mix(vec3(.0150,.0080,.0072)*(.6+.8*z*z),red*.92,Z.w)*(1.-k)),G.y);}
  }
  if(tr<1e8)c+=ring*(te<tr?1.-ce:1.)*(1.-cm);
  c+=halo*(1.-ce);
  if(tm>te){c=mix(c,lunar,cm);c=mix(c,land,ce);}else{c=mix(c,land,ce);c=mix(c,lunar,cm);}
  /* 黃昏：離地面多高、離西方多遠，決定天空的顏色。遠山是剪影 */
  if(D.x>0.){
    float y=length(q-V.xy)-D.y,far=(.010+.016*noise(vec2(q.x*5.1,1.7))+.006*noise(vec2(q.x*17.,4.1)))*D.x,near=.007*noise(vec2(q.x*7.3+4.,8.))*D.x,h=max(0.,y)/D.z,w=(q.x-D.w)/(.42+.30*A),g=exp(-w*w);
    vec3 s=vec3(.0011,.0036,.0125)+vec3(.0065,.023,.060)*exp(-h*1.9)+vec3(.018,.040,.058)*exp(-h*5.);
    s+=g*(vec3(1.,.46,.11)*.50*exp(-h*15.)+vec3(.95,.62,.25)*.20*exp(-h*6.5)+vec3(.22,.30,.27)*.17*exp(-h*3.2));
    float a=.7/R.y;s=mix(s*.10+vec3(.002,.004,.008),s,smoothstep(-a,a,y-far));s=mix(vec3(.0009,.0013,.0021),s,smoothstep(-a,a,y-near));
    c=mix(c,s+c*step(far,y),D.x);
  }
  /* 貼在畫面上的月亮：從臺灣看的那一顆，和黃昏天空裡一晚一晚的 */
  vec3 n=vec3(0.),l=vec3(0.);float al=0.,rim=0.,fi=0.;
  {vec2 o=(q-P.xy)/P.z;float r=length(o),w=1.5/(P.z*R.y);if(P.w>0.&&r<1.+w){al=P.w*smoothstep(w*.5,-w*.5,r-1.);n=vec3(o,sqrt(max(0.,1.-r*r)));l=PL;fi=G.x;rim=P.w*.050*(1.-smoothstep(0.,w*1.1,abs(r-1.+w*.6)));}}
  for(int i=0;i<7;i++){vec4 k=K[i];vec2 o=(q-k.xy)/max(k.z,1e-4);float r=length(o),w=1.5/(k.z*R.y);if(k.w>0.&&r<1.+w){vec4 j=J[i];o=vec2(o.x*j.z+o.y*j.w,o.y*j.z-o.x*j.w);al=k.w*smoothstep(w*.5,-w*.5,r-1.)*(i==6?1.-ce:1.);fi=0.;n=vec3(o,sqrt(max(0.,1.-r*r)));l=vec3(j.x,0.,j.y);}}
  if(al>0.){vec3 a=regolith(n,l,vec3(0.,0.,1.),fi);c=mix(c,a+c*D.x,al);}c+=rim*vec3(.8,.88,1.);
  gl_FragColor=vec4(film(c*V.w,gl_FragCoord.xy),1.);}`;

  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /* 月球正面 233 個真正的環形山：緯度、經度（0.1 度，北和東是正的）、直徑（公里），f 是底部被熔岩填平的 */
  const CRATERS = '516 -94 101f,297 -40 83f,339 12 55,307 15 39,402 46 57f,443 163 67,502 174 87,450 282 40,467 391 69,467 444 87,539 570 123f,318 299 95f,298 317 51,266 306 61f,277 560 126f,345 567 86,392 605 124f,213 460 64,388 477 56,311 565 57,359 791 177f,736 188 122f,713 77 93,654 45 156f,732 -38 113f,734 -101 50,675 -46 55,587 50 31,668 359 95f,591 346 102f,623 350 39,619 543 55,591 523 134f,764 313 62,631 261 54f,632 173 38,145 91 39,163 160 27,154 237 43,176 313 30,90 154 90f,98 111 46f,41 105 44,18 102 34,42 36 26,55 -16 46f,51 -1 57f,145 -113 58,0 49 45f,-24 7 52f,-34 -37 74f,-7 -59 24,62 214 26,20 192 29,14 201 30,22 301 23,56 465 56f,45 611 53f,-51 52 144f,-40 59 30,-80 57 36,-79 74 29,-117 43 131f,-120 26 44,-93 -19 153f,-57 -21 41,-137 -32 111f,-160 -45 39,-182 -19 97,-255 -23 115f,-220 -40 57,-283 -10 118f,-331 10 132f,-280 33 70,-306 52 80,-254 25 68f,-238 11 68f,-235 84 48,-269 79 63,-262 59 47,-145 33 70f,-181 57 37,-165 58 34,-207 52 36,-214 39 37,-222 25 46,-138 139 62f,-168 152 49,-194 139 45,-221 127 48,-210 119 42,-237 167 98,-284 144 58,-104 124 35,-117 157 48,-53 167 42,-19 175 52,-80 189 47,-106 201 33,-114 264 104,-132 241 98,-181 234 104f,-110 298 28,-180 288 53f,-215 332 112f,-162 190 40,-226 198 39,-224 256 41,-75 350 49,-80 335 42,-86 412 74f,-100 450 60,-151 458 76,-175 489 47f,-209 440 64,-89 611 132,-164 616 131f,-251 604 177,-239 568 57,-293 557 83,-325 542 75,-303 480 71,-360 606 125,-371 472 70,-403 433 88,-429 420 78,-454 403 190f,-313 399 50,-297 322 87,-344 320 44,-308 277 42,-323 249 53,-320 221 84,-347 236 81,-294 196 57,-369 265 71,-342 133 88,-327 141 46,-304 106 42,-365 65 52,-348 38 70,-381 49 65,-411 60 126f,-424 87 70,-420 140 114,-449 168 82,-477 139 75,-482 183 50,-388 177 54,-380 200 52,-424 259 42,-510 191 70,-551 254 43,-503 99 75,-492 62 90,-471 67 75,-545 62 61,-567 114 68,-609 53 71,-672 44 95,-646 115 56,-730 152 70,-677 268 98,-636 301 78,-729 432 97,-702 546 142,-547 338 126,-504 309 82,-533 388 89,-554 431 95,-585 391 75,-598 466 76,-549 513 76,-495 486 66,-486 465 67,-331 -48 235f,-324 -78 33,-358 -42 62,-359 -84 41,-406 -46 105,-434 -38 54,-411 -14 65,-410 2 52,-393 8 61,-464 -51 52,-505 -63 163f,-433 -114 85,-588 -141 225f,-706 -58 111,-669 -100 94,-550 -28 47,-436 -74 62,-465 -105 58,-339 -159 88,-299 -135 97f,96 -201 96,33 -229 43,-3 -266 39,81 -380 30,237 -474 40,22 -676 106f,-33 -746 146f,-55 -683 172f,-108 -425 118f,-176 -401 111f,-215 -492 84f,-247 -653 87,-202 -695 120f,-292 -563 87,-207 -222 61,-61 -170 97f,-118 -81 35,-444 -546 206f,-496 -602 84f,-527 -570 121f,-437 -353 126f,-496 -218 157f,-434 -204 101,-605 -275 110f,-638 -214 117,-698 -260 119f,-728 -295 108f,-665 -691 287,-366 -679 134,725 -445 80,620 -420 165f,597 -571 143f,635 -630 142,651 -105 92f,487 -343 38,416 -434 40,267 -131 33,233 -292 27';
  /* 月面的起伏，和照片用同一個座標。先用照片的明暗墊底：亮的高地真的比暗的月海高。再把環形山由大到小蓋上去，最後在高地撒上小坑，愈小愈多；月海年輕，幾乎沒有。
     紅、綠存往東、往北的斜率，藍存上弦月時照不照得到太陽：每一列從東往西掃，被前面的山擋住的就是影子（太陽算高了 3 度，暗的那一側才看得到幾圈先亮起來的山頂，和真的上弦月一樣）。分段做，捲動才不會卡 */
  const N = 1024, EDGE = .052, FACE = .4965 * N, MOON = 1737.4, KM = FACE / MOON, rest = () => new Promise(f => setTimeout(f));
  const canvas = n => { const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = n; x.imageSmoothingQuality = 'high'; return [c, x] };
  async function relief(photo) {
    /* 照片一次縮一半，縮到 128 見方看得出高地和月海，縮到 16 見方只剩大片的明暗 */
    const mini = {}; for (let n = N, c = photo; n > 16;) { const [k, x] = canvas(n /= 2); x.drawImage(c, 0, 0, n, n); c = k; if (n === 128 || n === 16) mini[n] = x.getImageData(0, 0, n, n).data }
    const soft = (n, j, out) => { const d = mini[n], y = clamp((j + .5) * n / N - .5, 0, n - 1.001), v = floor(y), f = y - v, up = v * n * 4 + 1, dn = up + n * 4; for (let i = 0; i < N; i++) { const x = clamp((i + .5) * n / N - .5, 0, n - 1.001), u = floor(x), g = x - u, k = u * 4; out[i] = ((d[up + k] * (1 - g) + d[up + k + 4] * g) * (1 - f) + (d[dn + k] * (1 - g) + d[dn + k + 4] * g) * f) / 255 } return out };
    const land = v => ramp(v, .46, .62), lum = photo.getContext('2d').getImageData(0, 0, N, N).data, h = new Float32Array(N * N), z = new Float32Array(N * N), low = new Float32Array(N), wide = new Float32Array(N), list = [];
    for (let j = 0; j < N; j++) {
      if (j % 256 === 0) await rest(); soft(128, j, low); soft(16, j, wide); const y = (N / 2 - j - .5) / FACE;
      for (let i = 0; i < N; i++) { const x = (i + .5 - N / 2) / FACE, q = 1 - x * x - y * y, at = j * N + i; if (q > 0) { z[at] = sqrt(q); h[at] = (1.1 * land(low[i]) + 9 * (low[i] - wide[i]) + 6 * (lum[at * 4 + 1] / 255 - low[i])) * KM * min(1, q * 4) } }      /* 照片的邊緣拉得很扁，明暗不能當高低 */
    }
    for (const c of CRATERS.split(',')) { const [a, o, d] = c.split(' ').map(parseFloat); list.push([cos(a * rad / 10) * sin(o * rad / 10), sin(a * rad / 10), d, c.endsWith('f'), .8]) }
    for (let k = 0; k < 7500; k++) { const x = rnd() * 2 - 1, y = rnd() * 2 - 1; if (hypot(x, y) > .985) continue; const up = land(mini[128][(floor((.5 - y * .4965) * 128) * 128 + floor((.5 + x * .4965) * 128)) * 4 + 1] / 255); if (rnd() < .05 + .95 * up) list.push([x, y, min(60, (up > .5 ? 8 : 6) * rnd() ** -.52), false, .12 + .75 * rnd() ** 3]) }
    list.sort((a, b) => b[2] - a[2]);
    for (let n = 0, work = 0; n < list.length; n++) {
      const [X, Y, D, flat, fresh] = list[n], Q = sqrt(1 - X * X - Y * Y), c = D / 2 / MOON, far = (c * 1.8) ** 2, w = c * 1.75 * FACE + 1; if ((work += w * w) > 3e4) { work = 0; await rest() }
      const px = N / 2 + X * FACE, py = N / 2 - Y * FACE, ph = rnd() * 7;
      const deep = (D < 15 ? .2 * D : 1.044 * D ** .301) * fresh * (flat ? .6 : 1) * KM, lip = (D < 21 ? .036 * D : .236 * D ** .399) * fresh * KM, bed = flat ? .8 : clamp(.3 * log(D / 14), 0, .68), peak = D > 40 && !flat ? deep * .4 : 0, hold = flat ? .2 : .45;
      for (let j = max(0, floor(py - w)); j <= min(N - 1, py + w); j++) for (let i = max(0, floor(px - w)), row = j * N, dy = (N / 2 - j - .5) / FACE - Y; i <= min(N - 1, px + w); i++) {
        const q = z[row + i]; if (!q) continue; const dx = (i + .5 - N / 2) / FACE - X, dz = q - Q, dd = dx * dx + dy * dy + dz * dz; if (dd > far) continue; let t = sqrt(dd) / c;
        if (D > 30) { const a = Math.atan2(dy, dx); t *= 1 + .028 * sin(3 * a + ph) + .02 * sin(5 * a + ph * 2.3) + .014 * sin(9 * a + ph * 4.1) }      /* 真的坑不是正圓 */
        if (t < 1) { const k = t > bed ? (t - bed) / (1 - bed) : 0, s = k * k * (2 - k); h[row + i] = h[row + i] * (hold + (1 - hold) * s) - deep + (deep + lip) * s; if (peak && t < .35) h[row + i] += peak * exp(-t * t * 60) } else if (t < 1.75) h[row + i] += lip * exp((1 - t) * 4.5) * (1.75 - t) / .75;
      }
    }
    const [c, g] = canvas(N), img = g.createImageData(N, N), px = img.data;
    for (let j = 0; j < N; j++) {
      if (j % 256 === 0) await rest(); const row = j * N, up = max(0, j - 1) * N, dn = min(N - 1, j + 1) * N; let top = 0;
      for (let i = N - 1; i >= 0; i--) {
        const o = (row + i) * 4, v = z[row + i] && (z[row + i] - (i + .5 - N / 2) / FACE * EDGE) * (FACE + h[row + i]); if (v > top) top = v; seed = Math.imul(seed, 48271) & 2147483647;      /* 只有 256 階，斜率加一點雜訊，平緩的地方才不會出現等高線 */
        px[o] = 127.5 + (h[row + min(N - 1, i + 1)] - h[row + max(0, i - 1)]) * 63.5 + (seed & 255) / 256; px[o + 1] = 127.5 + (h[up + i] - h[dn + i]) * 63.5 + (seed >> 8 & 255) / 256;
        px[o + 2] = v ? 255 - (top - v) * 850 : 255; px[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0); return c;
  }
  /* 立體雜訊用的亂數表：綠色頻道是紅色頻道平移 (37, 17)，一次取樣就拿到上下兩層。貼圖上下不能重複，所以最後一列和第一列相同 */
  const dust = () => { const [c, x] = canvas(256), img = x.createImageData(256, 256), px = img.data, v = Array.from({ length: 255 }, () => Array.from({ length: 256 }, () => rnd() * 255)); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const at = ((255 - j) * 256 + i) * 4; px[at] = v[j % 255][i]; px[at + 1] = v[(j + 17) % 255][i + 37 & 255]; px[at + 3] = 255 } x.putImageData(img, 0, 0); return c };

  /* 一個（或一組）數值在捲動途中怎麼變：[進度, 值] 一組一組排，中間平滑地接起來 */
  const key = (p, ...k) => { let i = 0; while (i < k.length - 1 && p > k[i + 1][0]) i++; const [a, v] = k[i], n = k[i + 1]; return n ? mix(v, n[1], ramp(p, a, n[0])) : v };
  const geo = (a, b, t) => exp(mix(log(a), log(b), t));       /* 放大縮小要用比例來平分，快慢才均勻 */
  const disc = o => o.f / sqrt((o.f / o.u) ** 2 - 1);         /* 地球在畫面上的半徑。鏡頭有透視，看到的輪廓比 u 大一點點 */

  const pin = el.querySelector('.pin'), beats = [...el.querySelectorAll('.beat')], at = beats.map(b => b.dataset.at.split(' ').map(Number)), note = el.querySelector('.moon-note'), tag = {}, set = {};
  el.querySelectorAll('.moon-map [data-k]').forEach(e => tag[e.dataset.k] = e); el.querySelectorAll('.moon-map [data-g]').forEach(e => set[e.dataset.g] = e);
  let W = 0, H = 0, BAR = 48, wide = false, tops = [], left = 0, right = 0, S;
  /* 一段字幕真正寫到哪裡（方塊比字寬，不能用方塊的寬） */
  const edge = b => { const w = document.createTreeWalker(b, 4), r = document.createRange(); let x = 0; while (w.nextNode()) { r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) x = max(x, q.right) } return x - pin.getBoundingClientRect().left };

  /* 每一幕鏡頭擺在哪裡。t：看著地球（0）還是月球（1），e：俯角，a：往太陽那一側轉幾度，f：焦距，u：一個地球半徑有幾像素，x、y：目標在畫面上的位置 */
  function measure() {
    W = pin.clientWidth; H = pin.clientHeight; BAR = document.querySelector('.bar')?.offsetHeight || 48; wide = W >= 960 || W > H * 1.25; tops = beats.map(b => b.offsetTop); left = beats[0].offsetLeft; const ends = beats.map(edge); right = max(...ends);
    const y0 = BAR + 10, low = i => tops[i] - 16, near = (r, f, x, y) => ({ t: 1, e: 0, a: 0, f, u: f / (.27 * sqrt(1 + (f / r) ** 2)), x, y });
    if (wide) {
      const x0 = max(...ends.slice(1, 5)) + 28, x1 = W - 28, cy = (BAR + H) / 2, u = min(x1 - x0, H - BAR - 40) / 2 / 3.98, ra = H * .66, rv = min((low(1) - y0 - 30) / 2, 200), dy = min(H * .66, tops[5] - 46), dr = min(H * .50, W * .34, dy - y0 - 34), dk = clamp(W * .19 / dr, 1, 1.6), s0 = ends[6] + 28, su = min((W - 44 - s0) / 3.5, (H - BAR - 40) / 2.3), rr = min(H * .37, (W - ends[8]) * .52);
      S = { face: near(ra, ra * 4.5, W * .655, H * .53), orbit: { t: 0, e: 90, a: 0, f: H * 1.6, u, x: (x0 + x1) / 2, y: cy }, view: { x: left + rv, y: y0 + rv + 4, r: rv }, dusk: { x: W * .5, y: dy, r: dr, k: dk, m: dr * dk * .078 },      /* 手機橫放時很矮，弧線就拉寬一點，月亮才夠大 */
        sun: { t: 0, e: 17, a: 58, f: su * 16, u: su, x: s0 + su, y: cy - su * .06 }, tilt: { t: 0, e: 3, a: 0, f: H * 2.4, u: min((W - 90) / 8.75, (tops[7] - 24 - y0) / 3.6), x: W / 2, y: (y0 + tops[7] - 14) / 2 }, red: near(rr, rr * 8, max(W * .67, ends[8] + rr * .8), H * .53) };
    } else {
      const ra = min(W * .70, (low(0) - y0) / 2), hh = low(1) - y0, rv = min(hh * .175, W * .30), oy = y0 + 6 + rv * 2 + 26, room = low(1) - oy, u = min((W - 26) / 7.96, room / 6.9), rf = min(W * .44, (low(8) - y0) / 2 - 8), dy = tops[5] - 58, da = W / 2 - 30, dr = min(H * .42, dy - y0 - 64, da * 2.2), su = (W - 28) / 3.5;
      S = { face: near(ra, ra * 4.5, W * .46, y0 + ra), view: { x: W / 2, y: y0 + 6 + rv, r: rv }, orbit: { t: 0, e: Math.asin(clamp((room - .7 * u) / (7.3 * u), .5, .95)) / rad, a: 0, f: H * 1.6, u, x: W / 2, y: (oy + low(1)) / 2 },
        dusk: { x: W / 2, y: dy, r: dr, k: da / dr, m: min(W * .045, dr * .075) }, sun: { t: 0, e: 17, a: 58, f: su * 16, u: su, x: 14 + su, y: (y0 + low(6)) / 2 - su * .06 }, tilt: { t: 0, e: 3, a: 0, f: H * 2.4, u: (W - 20) / 8.75, x: W / 2, y: (y0 + low(7)) / 2 }, red: near(rf, rf * 8, W / 2, (y0 + low(8)) / 2) };
    }
    S.land = { t: 0, e: 90, a: 0, f: H * 360, u: H * 6, x: S.dusk.x, y: 0 }; S.land.y = S.dusk.y + disc(S.land); S.red.a = 90;
    label();
  }
  /* 畫面上的標籤擺在哪裡 */
  function label() {
    const put = (k, x, y, a = 'start') => { const e = tag[k]; e.setAttribute('x', x.toFixed(1)); e.setAttribute('y', y.toFixed(1)); e.setAttribute('text-anchor', a) }, o = S.orbit, v = S.view, d = S.dusk, rx = ORBIT * o.u, ry = rx * sin(o.e * rad) , sx = min(W - 20, o.x + rx + 12), y = o.y - ry * .93;
    v.r < 110 && wide ? put('here', v.x + v.r + 14, v.y + 5) : put('here', left, v.y - v.r * .84); wide ? put('pole', o.x - rx * .56, y, 'end') : put('pole', left, y); put('sun', sx, y, 'end'); tag.ray.setAttribute('d', [14, 21, 28].map(k => `M${sx - 40} ${y + k}h40`).join(''));
    const big = disc(S.land), low = q => d.y + big - sqrt(big * big - q * q) + 27; put('six', left, BAR + 34); put('south', d.x, low(0), 'middle'); for (const [k, i] of [['east', -1], ['west', 1]]) put(k, d.x + i * d.r * d.k, low(d.r * d.k), 'middle');      /* 地平線有一點彎，兩端的字跟著低一點 */
    /* 沿著弧線往外（正）或往內（負）離開 off 像素的一點，e 是和太陽差幾度 */
    const spot = (e, off) => { const c = cos(e * rad), s = sin(e * rad), nx = c, ny = s * d.k, l = hypot(nx, ny); return [d.x + d.r * d.k * c + nx / l * off, d.y - d.r * s - ny / l * off] }, day = i => 90 - (5 - i) * STEP, off = d.m + 9, [x1, y1] = spot(day(0), -d.m - 20), [x2, y2] = spot(90, -d.m - 13), [x3, y3] = spot(day(2.5), off + 8);
    put('d3', x1, y1 + 5, 'middle'); put('d8', x2, y2 + 5, 'middle'); put('deg', x3, y3 + 2);
    const line = []; for (let i = 0; i <= 12; i++) line.push(spot(day(2 + i / 12), off)); tag.arc.setAttribute('d', 'M' + [spot(day(2), off - 5), ...line, spot(day(3), off - 5)].map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'));
  }
  const fade = (e, v) => { v = v < .01 ? 0 : +v.toFixed(3); if (e.on === v) return; e.on = v; e.style.opacity = v; e.style.visibility = v ? 'visible' : 'hidden' };

  const slow = k => k - .8 * sin(2 * PI * k) / (2 * PI);      /* 走到新月、上弦、滿月、下弦時慢下來 */
  const STEP = 360 / 29.5, ORBIT = 3.62;                      /* 月球一天和太陽拉開幾度；俯視圖的軌道半徑（示意） */
  /* 從 a 飛到 b。z：縮放走到哪，q：其他的走到哪。limb：讓地球的上緣（不是球心）走直線，落到地平線時才接得起來 */
  const fly = (a, b, z, q = z, limb) => { const o = {}; for (const k in a) o[k] = k === 'f' || k === 'u' ? geo(a[k], b[k], z) : mix(a[k], b[k], q); if (limb) o.y = mix(a.y - disc(a), b.y - disc(b), q) + disc(o); return o };
  function flight(p) {
    if (p < .10) { const k = 1.3 ** (1 - ramp(p, 0, .10)), o = { ...S.face }; o.f *= k; o.u *= k; o.y += S.face.u * .30 * (1 - k); o.x += S.face.u * .05 * (1 - k); return o }      /* 開場從南邊的環形山慢慢往後退，看到整個月亮 */
    if (p < .16) { const o = fly(S.face, S.orbit, ramp(p, .105, .16), ramp(p, .115, .16)); o.e = mix(0, S.orbit.e, ramp(p, .105, .158)); return o }
    if (p < .55) return fly(S.orbit, S.land, ramp(p, .46, .508), ramp(p, .46, .503), true);
    if (p < .69) return fly(S.land, S.sun, ramp(p, .61, .65), ramp(p, .61, .65), true);
    if (p < .80) return fly(S.sun, S.tilt, ramp(p, .735, .77));
    const o = fly(S.tilt, S.red, ramp(p, .852, .89), ramp(p, .845, .885)); o.a = 90 * ramp(p, .845, .878); o.e = mix(S.tilt.e, 0, ramp(p, .845, .885)) + 26 * ramp(p, .845, .868) * (1 - ramp(p, .866, .888)); return o;
  }

  function world(p, s) {
    const th = p < .425 ? 90 * slow(clamp((p - .185) / .08, -1, 3)) : key(p, [.425, 270], [.51, 450 - 5 * STEP], [.612, 450], [.622, 708], [.735, 725], [.765, 720], [.845, 720], [.88, 880]);
    let RO = key(p, [.10, 5], [.16, ORBIT], [.605, ORBIT], [.62, 3], [.735, 3], [.77, 4.3], [.845, 4.3], [.88, 3.4]), RM = key(p, [.10, .27], [.16, .33], [.605, .33], [.62, .27]), O = [0, 0, 0], flat = 1;
    /* 落下時，軌道在畫面上只放大一點點，圓心從地心移到地平線上的觀察者；手機的畫面窄，弧線左右縮一點，東南西才都看得到 */
    if (p > .46 && p < .617) { const l = ramp(p, .46, .503), a = mix(ORBIT * S.orbit.u, S.dusk.r, l); O = [0, 1 - S.orbit.u * (1 - l) / s.u, 0]; RO = a / s.u; RM = .33 * S.orbit.u / s.u; flat = mix(ORBIT * S.orbit.u, S.dusk.r * S.dusk.k, l) / a }
    /* 白道面真正只斜 5°，照畫的話影子差多少看不出來，所以斜了 19.5°（畫面上有註明） */
    const tilt = key(p, [.735, 0], [.77, 19.5], [.845, 19.5], [.88, 0]) * rad, psi = key(p, [.782, 180], [.828, 0]) * rad, n = [sin(tilt) * cos(psi), sin(tilt) * sin(psi), cos(tilt)];
    /* 月球在傾斜的軌道面上：先走到方位 θ，再補上那裡的高度。日食那一幕抬高一點，影子才會落在北半球，由西往東掃 */
    const x = cos(th * rad), y = sin(th * rad), z = -(n[0] * x + n[1] * y) / n[2], r = hypot(x, y, z), lift = .4 * ramp(p, .61, .625) * (1 - ramp(p, .735, .765)); let m = [x * flat, y, z].map((v, i) => v / r * RO + O[i]); m[2] += lift;
    /* 月食：月球由右往左（往東）走進地影，所以左緣先暗。Y、h 是離影子中心多遠，以月球半徑為單位；本影的半徑是 2.7，離中心不到 1.7 就整個進去了 */
    if (p > .84) { const k = ramp(p, .85, .882), Y = .27 * mix(4.3, 1.2, 1 - (1 - clamp((p - .885) / .1)) ** 1.6), h = .27 * .78, b = [-sqrt(RO * RO - Y * Y - h * h), Y, h]; m = m.map((v, i) => mix(v, b[i], k)) }
    return { th, RO, RM, O, n, m, flat };
  }

  let g;
  function camera(s, w) {
    const ce = cos(s.e * rad), se = sin(s.e * rad), ca = cos(s.a * rad), sa = sin(s.a * rad), D = s.f / s.u, r = [ca, sa, 0], u = [-sa * se, ca * se, ce], f = [-sa * ce, ca * ce, -se], C = w.m.map((v, i) => v * s.t - f[i] * D), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return { C, B: [...r, ...u, ...f], at(P) { const v = P.map((x, i) => x - C[i]), z = dot(v, f); return [s.x + s.f * dot(v, r) / z, s.y - s.f * dot(v, u) / z, s.f / z] } };
  }
  let born = 0;      /* 月面的起伏是什麼時候算好的；算好時人已經在看，就花半秒淡進來 */
  function draw(p) {
    const s = flight(p), w = world(p, s), c = camera(s, w), h = v => v / H, th = w.th * rad, eve = (d => floor(d) + ramp(d % 1, .12, .88))(clamp((p - .516) / .052) * 5);
    const sky = ramp(p, .468, .503) * (1 - ramp(p, .61, .637)), on = p > .462 && p < .63, gone = 1 - ramp(p, .604, .616);
    const map = 1 - ramp(p, .455, .47), solid = ramp(p, .645, .66) * (1 - ramp(p, .845, .858)), quit = 1 - ramp(p, .584, .598);      /* 黃昏的標籤要在字幕往上收之前先退場 */
    fade(note, max(ramp(p, .145, .16) * map, solid)); fade(set.orbit, ramp(p, .155, .172) * map); fade(set.dusk, ramp(p, .503, .515) * quit); fade(set.first, ramp(p, .514, .522) * quit); fade(set.step, ramp(eve, 3, 3.5) * quit); fade(set.last, ramp(eve, 4.7, 5) * quit);
    if (!g) return; const ready = !born ? 0 : Solunar.still.matches ? 1 : clamp((performance.now() - born) / 500); if (born && ready < 1) me.redraw();
    /* 月球的正面平常朝著地球；開場和結尾朝著鏡頭 */
    const face = p < .17 ? key(p, [.118, -90], [.165, -180]) * rad : p > .85 ? 0 : Math.atan2(w.O[1] - w.m[1], w.O[0] - w.m[0]);
    /* 黃昏的月亮：每一晚留一顆；第 7 顆是正在走的，從軌道上接過來，陽光的方向從俯視慢慢轉成我們看到的樣子：亮的那一側朝著剛下山的太陽 */
    const K = [], J = [], a = c.at(w.m), X = S.dusk;
    for (let i = 0; i < 7; i++) {
      const cur = i === 6, day = cur ? eve : i, land = cur ? ramp(p, .47, .514) : 1, t = cur && p < .516 ? th : (90 - (5 - day) * STEP) * rad, pos = cur && p < .516 ? a : [X.x + X.r * X.k * cos(t), X.y - X.r * sin(t)], r = cur ? mix(w.RM * a[2], X.m, land) : X.m;
      const al = !on ? 0 : cur ? ramp(p, .462, .466) * gone : i > eve + .02 || p < .514 ? 0 : gone, lx = mix(1, sin(t), land), lz = mix(0, -cos(t), land), l = hypot(lx, lz), q = -Math.atan2(cos(t), X.k * sin(t)) * land;
      K.push(h(pos[0]), 1 - h(pos[1]), h(r), al); J.push(lx / l, lz / l, cos(q), sin(q));
    }
    const orb = ramp(p, .13, .165) * (1 - ramp(p, .46, .50)), arc = ramp(p, .47, .505) * (1 - ramp(p, .598, .61)), tip = ramp(p, .745, .77) * (1 - ramp(p, .845, .86)), hide = p > .464 && p < .622;
    /* 地球自轉：數字是臺灣在哪個方位（太陽在 0°，傍晚 6 點是 90°）。一直往前轉，日食那一幕剛好轉到非洲：影子落在沒有雲的沙漠上最清楚 */
    const spin = (key(p, [0, 60], [.46, 330], [.505, 450], [.64, 446], [.735, 455], [.845, 480], [.89, 520]) - 121) * rad, beat = beats.findIndex((b, i) => p < at[i][1] + .012), top = 1 - h(tops[beat < 0 ? beats.length - 1 : beat]);
    g.set({
      V: [h(s.x), 1 - h(s.y), h(s.f), key(p, [0, 1.5], [.89, 1.5], [.905, 1.8], [.95, 1.8], [.985, 1.5])], C: c.C, B: c.B, M: [...w.m, hide ? 1e-5 : w.RM], F: [cos(face), sin(face), 0], Q: w.n, U: w.O,
      O: [w.RO, .10 * orb + .045 * arc + .13 * tip, .55 * orb + .16 * arc + .30 * tip, .6], P: [h(S.view.x), 1 - h(S.view.y), h(S.view.r), ramp(p, .15, .175) * (1 - ramp(p, .455, .475))], PL: [sin(th), 0, -cos(th)],
      E: [spin, p < .105 || p > .895 ? 0 : 1 - ramp(p, .885, .895), (1 - .95 * sky) * key(p, [.95, 1], [.99, 2.2]), orb], D: [sky, h(disc(s)), mix(.10, .62, sky), h(X.x + X.r * X.k * 1.04)], X: [wide ? h(right) : 9, top, 1 - h(S.orbit.y), 0],
      Z: [ramp(p, .63, .655) * (1 - ramp(p, .845, .866)), key(p, [.735, .084], [.77, .035]), .27 / w.RO, key(p, [.952, 0], [.986, 1])], G: [ready * key(p, [.85, .9], [.885, .2]), ramp(p, .85, .87), 1 / w.flat, key(p, [.735, 1.15], [.77, .5])], K, J
    }).draw(0);
  }
  /* 月面照片放進 1024 見方的畫布才能做縮圖（mipmap）；先墊一張放大一點的，邊緣縮小時才不會混進透明的黑。只做一次 */
  let face; const prepare = () => face ??= new Promise(ok => { const i = new Image(); i.onload = () => { const [c, x] = canvas(N); x.fillStyle = '#8c8a86'; x.fillRect(0, 0, N, N); x.drawImage(i, -24, -24, N + 48, N + 48); x.drawImage(i, 0, 0, N, N); ok([c, relief(c)]) }; i.src = Solunar.asset('moon.webp') });
  const me = Solunar.scene(el, {
    start() {
      document.fonts.ready.then(() => { W = 0; me.redraw() });
      g = Solunar.stage(el, FRAG, { pixels: innerWidth > 900 ? 1.6e6 : 1.1e6 }); if (!g) return false; g.onload = () => me.redraw();
      g.texture('dust', dust(), { wrap: true }); g.texture('earth', Solunar.asset('earth.webp'), { mip: true, wrap: true });
      prepare().then(async ([c, r]) => { g.texture('moon', c, { mip: true }); const m = await r; born = performance.now(); g.texture('relief', m, { mip: true }) });
    },
    frame(p) { if (pin.clientWidth !== W || pin.clientHeight !== H) measure(); draw(p) }
  });
  /* 起伏要算零點幾秒，比場景早兩個畫面開始算，捲到時月面才不會還是平的。從電腦直接打開時讀不到圖片的內容，也不會有 WebGL，就不算 */
  if (me && self.WebGLRenderingContext && self.origin !== 'null' && location.protocol !== 'file:') { const early = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { early.disconnect(); prepare() } }, { rootMargin: '200% 0px' }); early.observe(el) }
});
