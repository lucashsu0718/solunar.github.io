"""題目的附圖：全部重新計算、重新繪製，沒有掃描圖。圖說留空字串。

題目靠這些圖作答：甲乙丙丁、A～E、方位、角度、線的顏色（「藍線是磁力線」「綠線是地平面」）都不能移動或改掉。
"""
from ._draw import *
from .concept import *

# ---------------------------------------------------------------- 2 磁層的剖面。地球不畫晝夜，不然就說出太陽在哪邊了
def f_magq():
    W,H=420,250; ex,ey=224,125; s=field(ex,ey,11.5,True)+C(ex,ey,11,EARTH,'#cfe0f2',1)+T(ex,ey+41,'地球',NI,13)
    for t,x,y,ln in (('甲',ex,21,(ex,29,ex,52)),('丙',ex,243,(ex,224,ex,201)),('乙',20,ey+6,(33,ey,62,ey)),('丁',400,ey+6,(387,ey,358,ey))): s+=T(x,y,t,NI,17,'middle',True)+A(*ln,NI,2)
    return svg(W,H,s,'地球磁層剖面，四個方向標示甲乙丙丁',True)
F['magq']=(f_magq,'')

# ---------------------------------------------------------------- 5 銀河系、兩個星系
def f_galaxyq():
    cx,cy,r=196,128,142; s=halo(cx,cy,118)+side_view(cx,cy,r,8,32,20); rn=random.Random(31); k=0
    while k<60:
        q=abs(rn.gauss(0,52)); a=rn.uniform(0,2*pi); x,y=cx+q*cos(a),cy+q*sin(a)
        if q<113 and abs(y-cy)>12: s+=C(x,y,1.9,'#ffd27a'); k+=1
    for t,x,y,X,Y,dx,dy in (('甲',cx-58,cy-62,cx-96,cy-98,-10,3),('乙',cx+4,cy+4,cx+26,cy+76,5,18),('丙',cx+r*.52,cy,cx+r*.52+26,cy+56,5,18),('丁',372,64,372,64,0,25)):
        if t!='丁': s+=L(x,y,X,Y,NI,1.4)
        s+=spot(x,y)+T(X+dx,Y+dy,t,NI,17,'middle',True)
    return svg(420,256,s,'銀河系側面示意圖，標示甲乙丙丁四個位置',True,34,4)
F['galaxyq']=(f_galaxyq,'')
def f_twogalq():
    rn=random.Random(77); far=''; near=''
    for _ in range(95):
        x,y,r,o=rn.uniform(5,415),rn.uniform(5,225),rn.choice([.7,.9,1.2,1.7]),rn.choice([.5,.75,.95]); near+=(glow(x,y,5.5,'#dfe9f8',.35) if r>1.5 else '')+C(x,y,r,('#ffe6c4','#ffffff','#d3e2ff','#ffffff')[round(x)%4],o=o)
    def gal(x,y,a,b,rot,k):
        d,f=grad([(0,'#ffe9c4',.95),(.16,'#e4dccf',.72),(.45,'#a9bbd2',.42),(.8,'#7f97b8',.2),(1,'#6d86aa',0)],'radial'); q=d+E(x,y,a*1.12,b*1.12,f)
        for j in range(2):
            for off,w,o in ((0,k*1.5,.16),(0,k*.8,.3),(.7,k*.7,.16)):
                p=[]
                for i in range(50):
                    th=i/49*3.7; rr=.16*math.exp(.47*th)
                    if rr>1: break
                    p.append((x+a*rr*cos(th+j*pi+off),y+b*rr*sin(th+j*pi+off)))
                q+=P(p,'#d5e2f4',round(w,1),o=o)
        d,f=grad([(0,'#fffaf0'),(.4,'#ffedcc',.9),(1,'#ffdca4',0)],'radial'); return f'<g transform="rotate({rot} {x} {y})">{q}{d}{E(x,y,a*.32,b*.42,f)}</g>'
    s=gal(140,128,70,34,16,6)+gal(318,112,30,9,-64,3)+near+L(62,54,110,102,NI,1.4)+T(50,50,'甲',NI,18,'middle',True)+L(370,54,334,92,NI,1.4)+T(382,50,'乙',NI,18,'middle',True)
    return svg(420,230,s,'甲、乙兩個星系與許多恆星',True)
F['twogalq']=(f_twogalq,'依原題重繪。')

# ---------------------------------------------------------------- 8 星跡的照片
def trails(lat,az,hours,W,H,seed,alt,count,polaris=False,gap=.115,over=''):
    enu,pr,hy=cam(lat,az,W,H,alt); s=''
    for i,(ha,d,_,_) in enumerate(pick(enu,pr,hy,W,hours,seed,count,gap,6000)):
        p=[q for q in (pr(enu(ha+R(15*hours*j/16),d)) for j in range(17)) if q and q[1]<hy]
        if len(p)>2: s+=P(p,'#dbe2ea',1.6,o=FAINT[i%6])
    if polaris: s+=P([pr(enu(R(40)+R(15*hours*j/6),R(89.33))) for j in range(7)],'#fff',4)
    return night_photo(W,H,hy,s+over)
def two_ways(x1,y1,x2,y2,a,b):
    """兩個可能的移動方向：兩頭都是箭頭"""
    t=atan2(y2-y1,x2-x1); mx,my=(x1+x2)/2,(y1+y2)/2; w=lambda x,y,k,c:T(x+13*k*cos(t),y+13*k*sin(t)+5,c,GOLD,16,'middle',True,NIGHT)
    return A(mx,my,x2,y2,GOLD,2.6,s=10)+A(mx,my,x1,y1,GOLD,2.6,s=10)+w(x1,y1,-1,a)+w(x2,y2,1,b)
def f_trailq4():
    s=''; W,H=200,138
    for i,(nm,az,al,sd,pol) in enumerate((('甲',270,26,21,False),('乙',0,30,8,True),('丙',180,26,33,False),('丁',90,26,14,False))):
        x,y=5+(i%2)*210,22+(i//2)*170; over=two_ways(66,22,104,82,'a','b') if nm=='甲' else two_ways(66,30,134,30,'c','d') if nm=='丙' else ''
        s+=T(x+W/2,y-6,f'（{nm}）',INK,15,'middle',True)+f'<g transform="translate({x},{y})">{trails(30,az,1.7,W,H,sd,al,30,pol,over=over)}</g>'
    return svg(420,364,s,'同一地點往四個方向拍的星跡，甲丙兩圖標示兩個可能的移動方向')
F['trailq4']=(f_trailq4,'')
F['north96q']=(lambda:svg(420,262,trails(36,0,2.35,420,262,5,33,52,True,.085),'面向北方長時間曝光的星跡，圓弧的圓心角約三十五度').replace('class="fig"','class="fig photo"'),'依原題重繪。')

def f_arcq():
    cx,cy,k=196,176,3.25; hy=cy+25*k; s=''
    for t,rad,a0 in (('甲',20,152),('丙',30,92),('乙',40,18)):
        q=rad*k; m=R(a0+22.5); s+=''.join(L(cx,cy,cx+q*cos(R(a)),cy-q*sin(R(a)),NL,1.4,DASH) for a in (a0,a0+45))+P(arc(cx,cy,q,a0,a0+45),'#fff',3.2)
        s+=T(cx+(q+16)*cos(m),cy-(q+16)*sin(m)+6,t,NI,17,'middle',True)+T(cx+q*(.62 if rad<25 else .56)*cos(m),cy-q*(.62 if rad<25 else .56)*sin(m)+5,'45°',ND,13)
    s+=star(cx,cy,9,'#fff')+T(cx+12,cy+19,'丁',NI,17,'start',True)+L(cx,cy+12,cx,hy,NAXIS,2,DASH)+T(cx-9,cy+55,'25°',NAXIS,15,'end',True)
    return svg(420,290,stars(420,hy,40,6,s)+night_photo(420,290,hy,s,((18,'西',0,'start'),(cx,'北',1,'middle'),(402,'東',0,'end')),False),'面向北方的星跡，三條弧線對丁都張開四十五度').replace('class="fig"','class="fig photo"')
F['arcq']=(f_arcq,'')

# ---------------------------------------------------------------- 8、9 仙后座：五顆星的（赤經, 赤緯, 星等），愈亮畫愈大
CAS=((0.153,59.15,2.28),(0.675,56.54,2.24),(0.945,60.72,2.15),(1.43,60.24,2.68),(1.907,63.67,3.35))
def cass(cx,cy,k,th):
    """繞著天極 (cx,cy)。th：中間那顆星的方位角，從右邊逆時針算"""
    H0=R(th-90); p=[]
    for ra,de,m in CAS: h=H0-R(15*(ra-0.945)); q=(90-de)*k; p.append((cx-q*sin(h),cy-q*cos(h),m))
    return P([q[:2] for q in p],GOLD,1.4,o=.65)+''.join(C(x,y,round(3.7-.55*(m-2.15),1),GOLD) for x,y,m in p)
def f_cassq():
    cx,cy,k=210,168,3.75; s=C(cx,cy,29.3*k,'none',NL,1.4,DOTS)+star(cx,cy,10,'#fff')+T(cx,cy+27,'北極星',NI,14,'middle',True)
    for i,t in enumerate('甲乙丙丁戊己'): a=R(60*i); q=29.3*k+38; s+=cass(cx,cy,k,60*i)+T(cx+q*cos(a),cy-q*sin(a)+6,t,NI,17,'middle',True)
    s+=T(24,330,'西',ND,14,'middle',True)+T(cx,330,'面向北方',GOLD,14,'middle',True)+T(396,330,'東',ND,14,'middle',True)
    return svg(420,342,s,'仙后座繞著北極星的六個位置',True,40,15)
F['cassq']=(f_cassq,'')
def f_shipsq():
    s=''; k=2.15; H=214; W=200
    for i,(nm,al,th) in enumerate((('甲',40,46),('乙',20,91))):
        x0=6+i*208; hy=H-58; px=W/2; py=hy-al*k; g=star(px,py,9,'#fff')+T(px+13,py+18,'北極星',NI,13,'start')+cass(px,py,k,th)
        g+=L(px,py+11,px,hy,NAXIS,2,DASH)+T(px-8,(py+hy)/2+8,f'{al}°',NAXIS,15,'end',True); g=stars(W,hy,16,40+i,g)+g
        s+=T(x0+W/2,17,nm,INK,17,'middle',True)+f'<g transform="translate({x0},24)">{night_photo(W,H-24,hy,g,((W/2,"北方海平面",0,"middle"),),False)}</g>'
    return svg(420,H,s,'甲、乙兩人同時面向北方拍到的北極星與仙后座')
F['shipsq']=(f_shipsq,'')
def f_altq():
    X=lambda t:46+(t-18)*354/12; Y=lambda h:186-h*150/90; s=''
    for h in (0,30,60,90): s+=(L(46,Y(h),400,Y(h),RULE,1) if h else '')+T(39,Y(h)+5,f'{h}°',INK2,13,'end')
    for t in range(18,31,2): s+=T(X(t),205,str(t%24),INK2,13)+L(X(t),186,X(t),191,INK,1.2)
    ph,d=R(40),R(60); p=[(X(18+i/20),Y(DG(asin(sin(ph)*sin(d)+cos(ph)*cos(d)*cos(R(15*(i/20-12))))))) for i in range(241)]
    s+=L(46,186,400,186,INK,1.4)+L(46,186,46,28,INK,1.4)+L(46,Y(60),400,Y(60),BLUE,2.4,'7 6')+P(p,PATH,2.6)+T(X(19.4),Y(60)-9,'ⓐ',BLUE,18,'middle',True)+T(X(23.2),Y(45)+14,'ⓑ',PATH,18,'middle',True)
    s+=C(X(18),Y(10),4.2,PATH)+T(X(18)+9,Y(10)-10,'10°',PATH,14,'start',True)+C(X(30),Y(70),4.2,PATH)+T(X(30)-6,Y(70)-10,'70°',PATH,14,'end',True)
    return svg(420,232,s+T(46,18,'仰角',INK2,13,'start')+T(222,225,'時刻（時）',INK2,13),'同一顆星在兩個地點的仰角變化')
F['altq']=(f_altq,'')

# ---------------------------------------------------------------- 9、10 天空的半球：北在右、東在前
def dome(lat,cx,cy,r,tracks,e=20,body=None,poles=True,names='南北東西',arrow=True,west=(0,-6)):
    pr=lambda E_,N,U:(cx+r*N,cy-r*(U*cos(R(e))-E_*sin(R(e)))); ph=R(lat)
    v=lambda d,ha:(-cos(d)*sin(ha),cos(ph)*sin(d)-sin(ph)*cos(d)*cos(ha),sin(ph)*sin(d)+cos(ph)*cos(d)*cos(ha))
    d,f=grad([(0,PAPER),(1,SOFT)],'radial',' cx=".42" cy=".7" r=".8"'); s=d+P(arc(cx,cy,r,0,180),INK2,1.4,f=f)
    hz=[pr(sin(R(t)),cos(R(t)),0) for t in range(0,361,6)]; s+=P(hz,None,0,PAPER,close=True)+P(hz,GROUND,2,f=GROUND,close=True).replace('<path','<path fill-opacity=".2"',1)
    s+=L(*pr(0,-1,0),*pr(0,1,0),GROUND,1,o=.6)+L(*pr(-1,0,0),*pr(1,0,0),GROUND,1,o=.6)
    if poles and abs(lat)>.5: s+=L(cx,cy,*(pr(0,cos(ph),sin(ph)) if lat>0 else pr(0,-cos(ph),-sin(ph))),AXIS,2,DASH)
    for dec,c in tracks:
        d=R(dec); run=[]; runs=[]
        for t in range(-180,181,3):
            w=v(d,R(t))
            if w[2]>=-1e-6: run.append(pr(*w))
            elif run: runs.append(run); run=[]
        if run: runs.append(run)
        s+=''.join(P(u,c,2.4) for u in runs if len(u)>1)
        for t in (-48,55) if arrow else ():
            a,b=v(d,R(t-2)),v(d,R(t+2))
            if a[2]>.03 and b[2]>.03: p,q=pr(*a),pr(*b); s+=head(q[0],q[1],atan2(q[1]-p[1],q[0]-p[0]),c,10)
    if body is not None: q=pr(*v(R(body),0)); s+=sun(q[0],q[1],8)
    s+=person(cx,cy,90,INK,.85)
    for ch,(E_,N),(dx,dy) in zip(names or '',((0,-1),(0,1),(1,0),(-1,0)),((-12,5),(12 if not poles or abs(lat)>.5 else 21,5),(0,17),west)): x,y=pr(E_,N,0); s+=T(x+dx,y+dy,ch,INK,14,'middle',True)
    return s,pr,v
def f_domeq():
    s=''; r=78
    for i,(nm,la,de) in enumerate((('甲',90,(18,48)),('乙',0,(-42,0,42)),('丙',40,(-22,0,28,66)),('丁',-35,(24,0,-26,-66)))):
        cx,cy=106+(i%2)*208,112+(i//2)*160; g,pr,v=dome(la,cx,cy,r,[(d,PATH) for d in de],names='南北' if la!=90 else None); s+=g+T(cx-95,cy-80,nm,INK,17,'middle',True)
        ph=R(la); x,y=pr(0,cos(ph),sin(ph)) if la>=0 else pr(0,-cos(ph),-sin(ph)); s+=star(x,y,9,AXIS); lx,ly={'甲':(x,y-13),'乙':(x+4,y-60),'丙':(x+6,y-26),'丁':(x-1,y-26)}[nm]
        s+=T(lx,ly,'天北極' if la>=0 else '天南極',AXIS,13,'middle',True)+(L(lx-1,ly+6,x+.5,y-8,AXIS,1.2) if nm=='乙' else '')
    return svg(420,318,s,'四個不同緯度看到的星星視運動軌跡')
F['domeq']=(f_domeq,'')
def f_troyq():
    s=''; r=80
    for i,(nm,la,de,t,west) in enumerate((('(A)',40.7,0,'40.7°',(13,-1)),('(B)',40.7,23.5,'17.2°',(-13,-1)),('(C)',-40.7,0,'40.7°',(-13,-1)),('(D)',-40.7,-23.5,'17.2°',(13,-1)))):
        cx,cy=106+(i%2)*208,118+(i//2)*166; k=1 if la>0 else -1
        g,pr,v=dome(la,cx,cy,r,[(de,PATH)],poles=False,arrow=False,west=west); z=pr(0,0,1); q=pr(*v(R(de),0))
        s+=g+L(cx,cy-20,*z,INK2,1.4,DASH)+L(cx,cy-20,*q,INK2,1.4,DASH)+T(z[0]+17*k,z[1]-10,'天頂',INK2,13)
        s+=T((z[0]+q[0])/2-4*k,(min(z[1],q[1]) if de==0 else z[1])-10,t,PATH,14,'end' if la>0 else 'start',True)+T(cx-90,cy-84,nm,INK,15,'middle',True)
    return svg(420,320,s,'四種太陽軌跡，標示正午天頂角')
F['troyq']=(f_troyq,'依原題重繪。')
def f_sunpathq():
    g,pr,v=dome(-35,210,178,140,[(-23.4,PATH)],e=21,body=-23.4,poles=False,west=(-22,-6)); z=pr(0,0,1)
    return svg(420,250,g+T(z[0],z[1]-17,'天頂',INK2,13,'middle',True)+C(z[0],z[1],3,INK2),'某地某日的太陽視運動軌跡')
F['sunpathq']=(f_sunpathq,'')

# ---------------------------------------------------------------- 10 太陽
def f_altyearq():
    X=lambda d:50+d*350/365; Y=lambda h:192-(h-45)*150/47; dec=lambda d:23.44*sin(2*pi*(d-80)/365.25); f=lambda d:90-abs(15-dec(d)); s=''
    for h in (50,60,70,80,90): s+=L(50,Y(h),400,Y(h),RULE,1)+T(43,Y(h)+5,f'{h}°',INK2,13,'end')
    s+=L(50,192,400,192,INK,1.4)+L(50,192,50,28,INK,1.4)+P([(X(d),Y(f(d))) for d in range(0,366,2)],PATH,2.6)
    for d,t,x,y,a in ((172,'81.5°',0,24,'middle'),(355,'？',-4,-13,'end')): s+=C(X(d),Y(f(d)),4.5,PATH)+T(X(d)+x,Y(f(d))+y,t,PATH,15,a,True)
    for m,d in ((1,0),(3,59),(5,120),(7,181),(9,243),(11,304)): s+=T(X(d)+8,211,f'{m} 月',INK2,13)
    return svg(420,222,s+T(50,18,'正午太陽仰角',INK2,13,'start'),'某地正午太陽仰角的全年變化')
F['altyearq']=(f_altyearq,'')
def f_parkingq():
    s=A(48,120,48,40,INK,2.4,s=12)+T(48,30,'北',INK,16,'middle',True)+box(104,138,176,46,SOFT,7,INK2,1.4)+box(334,22,46,160,SOFT,7,INK2,1.4)
    s+=''.join(L(104+i*22,138,104+i*22,184,INK2,1.2) for i in range(1,8))+''.join(L(334,22+i*20,380,22+i*20,INK2,1.2) for i in range(1,8))
    for t,x,y in (('甲',115,167),('乙',269,167),('丙',357,177.5),('丁',357,37.5)): s+=T(x,y,t,PATH,16,'middle',True)
    return svg(420,196,s,'停車場俯視圖，甲乙在東西向車棚的西端與東端，丙丁在南北向車棚的南端與北端')
F['parkingq']=(f_parkingq,'依原題重繪。方格是有遮棚的停車格。')
def f_sunset97q():
    W,H=420,236; enu,pr,hy=cam(25,270,W,H,20,80); hy=min(hy,H-30); s=dusk(W,H,hy); w=''
    for dec,t in ((-20,'第一次'),(-6,'第二次')): g,(x,_)=suns(enu,pr,hy,25,dec,.4,7,.96,.07,7,5); s+=g; w+=T(x,hy+20,t,'#ffe2b8',14,'middle',True)
    return svg(W,H,s+box(0,hy,W,H-hy,LAND)+w,'同一地點兩次日落的重疊照片，第二次的位置在右邊').replace('class="fig"','class="fig photo"')
F['sunset97q']=(f_sunset97q,'依原題重繪。')

# ---------------------------------------------------------------- 11 黃道十二星座
def f_zodiacq():
    Z=['室女','天秤','天蠍','人馬','摩羯','寶瓶','雙魚','白羊','金牛','雙子','巨蟹','獅子']; cx,cy,ro,rz=210,196,80,164; s=C(cx,cy,rz,'none',RULE,1.4)+C(cx,cy,ro,'none',BLUE,1.6)+sun(cx,cy,14)
    for i,z in enumerate(Z): a=R(90+30*i); x,y=cx+rz*cos(a),cy-rz*sin(a); s+=C(x,y,21,PAPER,RULE,1.4)+T(x,y+5,z,INK,15,'middle',True)
    for a,t,dx,dy in ((90,'3 月 21 日',0,-22),(180,'6 月|21 日',-35,-4),(270,'9 月 23 日',0,33),(0,'12 月|22 日',36,-4)):
        x,y=cx+ro*cos(R(a)),cy-ro*sin(R(a)); s+=earth(x,y,13,a+180,1.2)+''.join(T(x+dx,y+dy+18*j,q,INK,13,'middle',True) for j,q in enumerate(t.split('|')))
    return svg(420,392,s+PA(arc(cx,cy,ro,112,142),BLUE,2.4,s=10),'地球公轉軌道與黃道十二星座的俯視圖')
F['zodiacq']=(f_zodiacq,'')

# ---------------------------------------------------------------- 15 雙星拱月
def f_smileq():
    W,H=420,330; hy=H-34; s=dusk(W,H,hy)+star(128,92,13,'#fff6dc','#fff')+T(128,72,'金星',NI,15,'middle',True)+star(270,66,10.5,'#ffefd2','#fff')+T(270,47,'木星',NI,15,'middle',True)
    s+=moon(214,196,24,38,'#2b323b','#fff6e2',58)+box(0,hy,W,H-hy,LAND)+T(210,H-12,'西方低空',GOLD,14,'middle',True)
    return svg(W,H,s,'傍晚西方低空，金星在左上、木星在右上，眉月在下方').replace('class="fig"','class="fig photo"')
F['smileq']=(f_smileq,'依原題重繪。')

# ---------------------------------------------------------------- 18 光譜與哈伯圖
def f_redshiftq():
    s=''
    for i,(t,z) in enumerate((('實驗室',1.0),('甲',1.02),('乙',1.085),('丙',.985),('丁',1.05))): y=22+i*48; s+=T(12,y-6,t,INK if i else INK2,16 if i else 13,'start',True)+spec(12,y,396,22,H_LINES,z)
    for l in H_LINES:
        X=at_nm(l); s+=L(X,47,X,238,INK2,1.4,DOTS)+''.join(L(X,y+1,X,y+21,'#fff',1.4,DOTS) for y in (70,118,166,214))      # 虛線壓在光譜上的部分用白的，才看得見
    return svg(420,264,s+T(12,257,'短波（藍）',INK2,13,'start')+T(408,257,'長波（紅）',INK2,13,'end'),'實驗室的氫吸收線與四個星系的光譜，虛線是原本的位置')
F['redshiftq']=(f_redshiftq,'')
def f_hubbleq():
    X=lambda d:58+d*330/210; Y=lambda v:204-v*170/15400; s=''; rn=random.Random(5)
    for v in (3500,7000,10500,14000): s+=T(51,Y(v)+5,str(v),INK2,13,'end')+L(58,Y(v),404,Y(v),RULE,1)
    for d in (0,50,100,150,200): s+=T(X(d),223,str(d),INK2,13)+L(X(d),204,X(d),209,INK,1.2)
    s+=L(58,204,404,204,INK,1.4)+L(58,204,58,24,INK,1.4)+L(X(0),Y(0),X(208),Y(208*70),ECL,2.4)
    for d in (14,27,39,52,61,78,90,104,117,131,143,158,171,186,198): s+=C(X(d),Y(70*d*(1+rn.uniform(-.09,.09))),4,PATH,PAPER,1.2)
    return svg(420,250,s+T(231,243,'距離（Mpc）',INK2,13)+T(58,15,'遠離速度（km/s）',INK2,13,'start'),'星系的遠離速度與距離，成一直線')
F['hubbleq']=(f_hubbleq,'')
