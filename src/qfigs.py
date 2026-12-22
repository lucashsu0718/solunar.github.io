# -*- coding: utf-8 -*-
"""練習題的附圖。全部重新計算、重新繪製，沒有掃描圖。"""
import math, random
from math import sin, cos, tan, asin, acos, atan2, sqrt, pi, radians as R, degrees as DG
import figs
from figs import *
from figs import _uid

# ---------------------------------------------------------------- shared: camera star trails
def cam(lat,az,W,H,alt,fov=88):
    phi=R(lat); a0=R(az); h0=R(alt)
    f=(sin(a0)*cos(h0),cos(a0)*cos(h0),sin(h0)); rt=(cos(a0),-sin(a0),0); up=(-sin(a0)*sin(h0),-cos(a0)*sin(h0),cos(h0))
    k=(W/2)/tan(R(fov/2)); dot=lambda u,v:sum(p*q for p,q in zip(u,v)); oy=H*.5; hy=oy+k*tan(h0)
    if hy>H-16: oy-=hy-(H-16); hy=H-16
    enu=lambda ha,d:(-cos(d)*sin(ha),cos(phi)*sin(d)-sin(phi)*cos(d)*cos(ha),sin(phi)*sin(d)+cos(phi)*cos(d)*cos(ha))
    def pr(v):
        z=dot(v,f); return None if z<.12 else (W/2+k*dot(v,rt)/z,oy-k*dot(v,up)/z)
    return enu,pr,hy
def trail_photo(lat,az,hours,W,H,seed,alt,count,polaris=False,gap=.115):
    enu,pr,hy=cam(lat,az,W,H,alt); rn=random.Random(seed); s=''; c=[]; t=0
    while len(c)<count and t<6000:
        t+=1; d=asin(rn.uniform(-1,1)); ha=rn.uniform(-pi,pi); m=pr(enu(ha+R(7.5*hours),d))
        if not m or not(-10<m[0]<W+10 and -10<m[1]<hy-4) or any(math.hypot(m[0]-q[2],m[1]-q[3])<W*gap for q in c): continue
        c.append((ha,d,m[0],m[1]))
    for ha,d,_,_ in c:
        p=[pr(enu(ha+R(15*hours*j/16),d)) for j in range(17)]; p=[q for q in p if q and q[1]<hy]
        if len(p)>2: s+=P(p,'#dfe5ff',1.6)
    if polaris:
        p=[pr(enu(R(40)+R(15*hours*j/6),R(89.33))) for j in range(7)]; s+=P(p,'#fff',4)
    g=uid('q'); hill=''.join(f'L{n(W*i/8)} {n(hy+(3 if i%2 else -2))}' for i in range(9))
    return f'<defs><clipPath id="{g}"><rect width="{n(W)}" height="{n(H)}" rx="4"/></clipPath></defs><g clip-path="url(#{g})"><rect width="{n(W)}" height="{n(H)}" fill="{NIGHT}"/>{s}<path d="M0 {n(H)}{hill}L{n(W)} {n(H)}Z" fill="#4c5b3a"/></g>'
def dbl(x1,y1,x2,y2,a,b):
    t=atan2(y2-y1,x2-x1); q=12
    return A((x1+x2)/2,(y1+y2)/2,x2,y2,'#ffd95a',2,s=8)+A((x1+x2)/2,(y1+y2)/2,x1,y1,'#ffd95a',2,s=8)+T(x1-q*cos(t),y1-q*sin(t)+5,a,'#ffd95a',15,'middle',True,NIGHT)+T(x2+q*cos(t),y2+q*sin(t)+5,b,'#ffd95a',15,'middle',True,NIGHT)
def f_trailq4():
    s=''; W,H=200,138
    for i,(nm,az,al,sd,pol) in enumerate((('甲',270,26,21,False),('乙',0,30,8,True),('丙',180,26,33,False),('丁',90,26,14,False))):
        x,y=5+(i%2)*210,22+(i//2)*170; s+=T(x+W/2,y-6,f'（{nm}）',INK,14.5,'middle',True)+f'<g transform="translate({x},{y})">{trail_photo(30,az,1.7,W,H,sd,al,30,pol)}'
        if nm=='甲': s+=dbl(66,22,104,82,'a','b')
        if nm=='丙': s+=dbl(66,30,134,30,'c','d')
        s+='</g>'
    return svg(420,364,s,'同一地點往四個方向拍的星跡，甲丙兩圖標示兩個可能的移動方向')
F['trailq4']=(f_trailq4,'')
F['north96q']=(lambda:svg(420,262,trail_photo(36,0,2.35,420,262,5,33,52,True,.085),'面向北方長時間曝光的星跡，圓弧的圓心角約三十五度'),'依原題重繪。')

# ---------------------------------------------------------------- shared: sky dome, north on the right, east in front
def dome(lat,cx,cy,r,tracks,e=20,body=None,poles=True,names='南北東西',arrow=True,wx=0):
    pr=lambda E,N,U:(cx+r*N,cy-r*(U*cos(R(e))-E*sin(R(e)))); ph=R(lat)
    v=lambda d,ha:(-cos(d)*sin(ha),cos(ph)*sin(d)-sin(ph)*cos(d)*cos(ha),sin(ph)*sin(d)+cos(ph)*cos(d)*cos(ha))
    s=P(arc(cx,cy,r,0,180),'var(--dusk2)',1.4,f='var(--soft)')
    hz=[pr(sin(R(t)),cos(R(t)),0) for t in range(0,361,6)]; s+=P(hz,GROUND,1.8,f=GROUND,close=True).replace('<path','<path fill-opacity=".26"',1)
    s+=L(*pr(0,-1,0),*pr(0,1,0),GROUND,1)+L(*pr(-1,0,0),*pr(1,0,0),GROUND,1)
    if poles and abs(lat)>0.5:
        q=pr(0,cos(ph),sin(ph)) if lat>0 else pr(0,-cos(ph),-sin(ph)); s+=L(cx,cy,*q,AXIS,1.8,'5 4')
    for dec,c in tracks:
        d=R(dec); run=[]; runs=[]
        for t in range(-180,181,3):
            w=v(d,R(t))
            if w[2]>=-1e-6: run.append((t,pr(*w)))
            elif run: runs.append(run); run=[]
        if run: runs.append(run)
        for u in runs:
            if len(u)>1: s+=P([q for _,q in u],c,2.4)
        if arrow:
            for t in (-48,55):
                a,b=v(d,R(t-2)),v(d,R(t+2))
                if a[2]>.03 and b[2]>.03: p,q=pr(*a),pr(*b); s+=head(q[0],q[1],atan2(q[1]-p[1],q[0]-p[0]),c,9)
    if body is not None:
        w=v(R(body),0); q=pr(*w); s+=sun(q[0],q[1],7)
    s+=person(cx,cy,90,INK,.85)
    if names:
        for ch,(E,N),(dx,dy) in zip(names,((0,-1),(0,1),(1,0),(-1,0)),((-11,5),(21 if poles and abs(lat)<.5 else 11,5),(0,16),(wx,-6))):
            x,y=pr(E,N,0); s+=T(x+dx,y+dy,ch,INK,14,'middle',True,PAPER)
    return s,pr,v
def f_domeq():
    s=''; r=78
    for i,(nm,la,de) in enumerate((('甲',90,(18,48)),('乙',0,(-42,0,42)),('丙',40,(-22,0,28,66)),('丁',-35,(24,0,-26,-66)))):
        cx,cy=106+(i%2)*208,112+(i//2)*160
        g,pr,v=dome(la,cx,cy,r,[(d,PATH) for d in de],names='南北' if la!=90 else None); s+=g+T(cx-95,cy-80,nm,INK,17,'middle',True)
        ph=R(la); q=pr(0,cos(ph),sin(ph)) if la>=0 else pr(0,-cos(ph),-sin(ph)); s+=star(q[0],q[1],7,'var(--axis)')
        lab='天北極' if la>=0 else '天南極'; s+=T(q[0]+(0 if la==90 else 8 if la<0 else -6),q[1]-13,lab,AXIS,13,'middle',True,PAPER)
    return svg(420,318,s,'四個不同緯度看到的星星視運動軌跡')
F['domeq']=(f_domeq,'')
def f_troyq():
    s=''; r=80
    for i,(nm,la,de,t) in enumerate((('(A)',40.7,0,'40.7°'),('(B)',40.7,23.5,'17.2°'),('(C)',-40.7,0,'40.7°'),('(D)',-40.7,-23.5,'17.2°'))):
        cx,cy=106+(i%2)*208,118+(i//2)*166
        g,pr,v=dome(la,cx,cy,r,[(de,PATH)],poles=False,arrow=False); s+=g; z=pr(0,0,1); w=v(R(de),0); q=pr(*w)
        s+=L(cx,cy-16,z[0],z[1],INK2,1.2,'4 4')+L(cx,cy-16,q[0],q[1],INK2,1.2,'4 4')+T(z[0]+(16 if la>0 else -16),z[1]-7,'天頂',INK2,12.5,'middle',False,PAPER)
        s+=T((z[0]+q[0])/2+(-4 if la>0 else 4),min(z[1],q[1])-7 if de==0 else z[1]-7-0,t,PATH,13,'end' if la>0 else 'start',True,PAPER)+T(cx-90,cy-84,nm,INK,15,'middle',True)
    return svg(420,316,s,'四種太陽軌跡，標示正午天頂角')
F['troyq']=(f_troyq,'依原題重繪。')
def f_sunpathq():
    g,pr,v=dome(-35,210,178,140,[(-23.4,PATH)],e=21,body=-23.4,poles=False,wx=-22); z=pr(0,0,1)
    return svg(420,250,g+T(z[0],z[1]-9,'天頂',INK2,13,'middle',True,PAPER)+C(z[0],z[1],2.6,INK2),'某地某日的太陽視運動軌跡')
F['sunpathq']=(f_sunpathq,'')

# ---------------------------------------------------------------- 2 magnetosphere, mirrored and unlabelled
def f_magq():
    W,H=420,250; ex,ey=224,125; u=11.5; s=''
    def warp(x,y,Lv):
        x=-7.2*(1-math.exp(x/7.2)) if x<0 else x*(1+(Lv/5.2)**2*.75); y=y*(1.0 if x<0 else 1+.02*Lv); return ex-x*u,ey-y*u
    for Lv in (2,3.1,4.6,6.6,9):
        lm=acos(sqrt(1/Lv))
        for sg in (-1,1):
            p=[]
            for i in range(61):
                la=-lm+2*lm*i/60; q=Lv*cos(la)**2; X,Y=warp(sg*q*cos(la),q*sin(la),Lv); p.append((max(X,-30),Y))
            s+=P(p,'#6fb7ff',1.5,o=.95)
    s+=C(ex,ey,11,'#2f8f7f')+C(ex,ey,11,'none','#d8fff6',1)+T(ex,ey+28,'地球',NI,12.5,'middle',False,NIGHT)
    for t,x,y,(x1,y1,x2,y2) in (('甲',ex,20,(ex,28,ex,50)),('丙',ex,244,(ex,226,ex,204)),('乙',20,ey+6,(32,ey,62,ey)),('丁',402,ey+6,(390,ey,356,ey))):
        s+=T(x,y,t,'#ffd95a',17,'middle',True,NIGHT)+A(x1,y1,x2,y2,'#ffd95a',1.8,s=8)
    return svg(W,H,s,'地球磁層剖面，四個方向標示甲乙丙丁',True)
F['magq']=(f_magq,'')

# ---------------------------------------------------------------- 5 galaxy, two galaxies
def f_galaxyq():
    cx,cy,r=196,128,142; s=stars(420,256,40,4,.22)+C(cx,cy,118,'#24306a',None,o=.6)
    g=uid(); s+=f'<defs><radialGradient id="{g}"><stop offset="0" stop-color="#ffe7a6"/><stop offset=".5" stop-color="#ffb866"/><stop offset="1" stop-color="#8fa4ff" stop-opacity=".55"/></radialGradient></defs><ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="8" fill="url(#{g})"/><ellipse cx="{cx}" cy="{cy}" rx="32" ry="20" fill="#ffe0a0"/>'
    rn=random.Random(31); k=0
    while k<60:
        q=abs(rn.gauss(0,52)); a=rn.uniform(0,2*pi); x,y=cx+q*cos(a),cy+q*sin(a)
        if q<113 and abs(y-cy)>12: s+=C(x,y,1.8,'#ffd95a'); k+=1
    for t,x,y,X,Y in (('甲',cx-58,cy-62,cx-96,cy-98),('乙',cx+4,cy+4,cx+26,cy+76),('丙',cx+r*.52,cy,cx+r*.52+26,cy+56),('丁',372,64,372,64)):
        if t!='丁': s+=L(x,y,X,Y,NI,1.2)+C(x,y,3,'#ff5a3c','#fff',1)
        else: s+=C(x,y,3,'#ff5a3c','#fff',1)
        s+=T(X+(-8 if t=='甲' else 8 if t!='丁' else 0),Y+(4 if t=='甲' else 16 if t!='丁' else 24),t,NI,17,'middle',True,NIGHT)
    return svg(420,256,s,'銀河系側面示意圖，標示甲乙丙丁四個位置',True)
F['galaxyq']=(f_galaxyq,'')
def f_twogalq():
    s=stars(420,230,0,1); rn=random.Random(77)
    for _ in range(95): s+=C(rn.uniform(5,415),rn.uniform(5,225),rn.choice([.7,.9,1.2,1.7]),'#fff',o=rn.choice([.5,.75,.95]))
    def gal(x,y,a,b,rot,k):
        q=''
        for j in range(2):
            p=[]
            for i in range(50):
                th=i/49*3.7; rr=.16*math.exp(.47*th)
                if rr>1: break
                p.append((x+a*rr*cos(th+j*pi),y+b*rr*sin(th+j*pi)))
            q+=P(p,'#dfe6ff',k,o=.55)
        return f'<g transform="rotate({rot} {x} {y})"><ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="#9db0f0" opacity=".34"/><ellipse cx="{x}" cy="{y}" rx="{a*.62}" ry="{b*.62}" fill="#c9d4ff" opacity=".35"/>{q}<ellipse cx="{x}" cy="{y}" rx="{a*.24}" ry="{b*.3}" fill="#fff6dc"/></g>'
    s+=gal(140,128,70,34,16,6)+gal(318,112,30,9,-64,3)
    s+=L(60,52,112,104,NI,1.2)+T(50,48,'甲',NI,18,'middle',True,NIGHT)+L(372,52,332,94,NI,1.2)+T(382,48,'乙',NI,18,'middle',True,NIGHT)
    return svg(420,230,s,'甲、乙兩個星系與許多恆星',True)
F['twogalq']=(f_twogalq,'依原題重繪。')

# ---------------------------------------------------------------- 8, 9 northern sky
def f_arcq():
    cx,cy,k=196,176,3.25; hy=cy+25*k; s=stars(420,290,50,6,.35)
    for t,rad,a0,c in (('甲',20,152,'#ffd9cf'),('丙',30,92,'#ffd9cf'),('乙',40,18,'#ffd9cf')):
        q=rad*k; s+=P(arc(cx,cy,q,a0,a0+45),c,3)
        for a in (a0,a0+45): s+=L(cx,cy,cx+q*cos(R(a)),cy-q*sin(R(a)),'#8b97cf',1,'3 4')
        m=R(a0+22.5); s+=T(cx+(q+15)*cos(m),cy-(q+15)*sin(m)+5,t,NI,17,'middle',True,NIGHT)+T(cx+q*.55*cos(m),cy-q*.55*sin(m)+4,'45°',ND,12)
    s+=C(cx,cy,4,'#fff')+T(cx+11,cy+17,'丁',NI,17,'start',True,NIGHT)+L(cx,cy+8,cx,hy,'#5fe0cd',1.6,'5 4')+T(cx-9,cy+58,'25°','#5fe0cd',14,'end',True,NIGHT)
    s+=f'<rect x="0" y="{n(hy)}" width="420" height="{n(290-hy)}" fill="#4c5b3a"/>'+T(cx,hy+19,'北','#ffd95a',14.5,'middle',True)+T(18,hy+19,'西','#fff',14,'middle',True)+T(402,hy+19,'東','#fff',14,'middle',True)
    return svg(420,290,f'<clipPath id="aq"><rect width="420" height="290" rx="6"/></clipPath><g clip-path="url(#aq)">{s}</g>','面向北方的星跡，三條弧線對丁都張開四十五度',True)
F['arcq']=(f_arcq,'')
CAS=((0.153,59.15),(0.675,56.54),(0.945,60.72),(1.43,60.24),(1.907,63.67))
def cass(cx,cy,k,th,c='#ffd95a',r=2.6):
    """Cassiopeia around the pole at (cx,cy); th = position angle of its middle star, ccw from the right"""
    H0=R(th-90); p=[]
    for ra,de in CAS:
        h=H0-R(15*(ra-0.945)); q=(90-de)*k; p.append((cx-q*sin(h),cy-q*cos(h)))
    return P(p,c,1.7)+''.join(C(x,y,r,c) for x,y in p),p
def f_cassq():
    cx,cy,k=210,168,3.75; s=stars(420,340,46,15,.3)+C(cx,cy,29.3*k,'none','#8b97cf',1,'3 5')+star(cx,cy,8,'#fff')+T(cx,cy+24,'北極星',NI,13.5,'middle',True,NIGHT)
    for i,t in enumerate('甲乙丙丁戊己'):
        g,p=cass(cx,cy,k,60*i); s+=g; a=R(60*i); q=29.3*k+38; s+=T(cx+q*cos(a),cy-q*sin(a)+6,t,NI,17,'middle',True,NIGHT)
    s+=T(24,328,'西',ND,14,'middle',True)+T(cx,334,'面向北方','#ffd95a',14,'middle',True)+T(396,328,'東',ND,14,'middle',True)
    return svg(420,342,s,'仙后座繞著北極星的六個位置',True)
F['cassq']=(f_cassq,'')
def f_shipsq():
    s=''; k=2.15; H=214
    for i,(nm,al,th) in enumerate((('甲',40,46),('乙',20,91))):
        x0=6+i*208; W=200; hy=H-34; px=x0+W/2; py=hy-al*k; g=uid('s')
        q=f'<rect x="{x0}" y="24" width="{W}" height="{H-24}" fill="{NIGHT}"/>'+star(px,py,7,'#fff')+T(px+12,py+16,'北極星',NI,12.5,'start',False,NIGHT)+cass(px,py,k,th)[0]
        q+=L(px,py+9,px,hy,'#5fe0cd',1.6,'5 4')+T(px-7,(py+hy)/2+6,f'{al}°','#5fe0cd',14,'end',True,NIGHT)+f'<rect x="{x0}" y="{hy}" width="{W}" height="34" fill="#33507a"/>'+T(px,hy+22,'北方海平面','#fff',12.5)
        s+=f'<defs><clipPath id="{g}"><rect x="{x0}" y="24" width="{W}" height="{H-24}" rx="4"/></clipPath></defs>'+T(px,17,nm,INK,16,'middle',True)+f'<g clip-path="url(#{g})">{q}</g>'
    return svg(420,H,s,'甲、乙兩人同時面向北方拍到的北極星與仙后座')
F['shipsq']=(f_shipsq,'')
def f_altq():
    X=lambda t:46+(t-18)*354/12; Y=lambda h:186-h*150/90; s=''
    for h in (0,30,60,90): s+=L(46,Y(h),400,Y(h),RULE,1)+T(40,Y(h)+4,f'{h}°',INK2,11.5,'end')
    for t in range(18,31,2): s+=T(X(t),203,str(t%24),INK2,11.5)
    ph,d=R(40),R(60); p=[(X(18+i/20),Y(DG(asin(sin(ph)*sin(d)+cos(ph)*cos(d)*cos(R(15*(i/20-12))))))) for i in range(241)]
    s+=P(p,PATH,2.6)+L(46,Y(60),400,Y(60),BLUE,2.4,'6 5')+T(X(19.4),Y(60)-9,'ⓐ',BLUE,17,'middle',True,PAPER)+T(X(23.2),Y(45)+2,'ⓑ',PATH,17,'middle',True,PAPER)
    s+=C(X(18),Y(10),3.6,PATH)+T(X(18)+7,Y(10)-9,'10°',PATH,13,'start',True,PAPER)+C(X(30),Y(70),3.6,PATH)+T(X(30)-4,Y(70)-10,'70°',PATH,13,'end',True,PAPER)
    return svg(420,230,s+L(46,186,400,186,INK,1.3)+L(46,186,46,26,INK,1.3)+T(50,18,'仰角',INK2,12.5,'start')+T(222,222,'時刻（時）',INK2,12.5),'同一顆星在兩個地點的仰角變化')
F['altq']=(f_altq,'')

# ---------------------------------------------------------------- 10 sun
def f_altyearq():
    X=lambda d:50+d*350/365; Y=lambda h:192-(h-45)*150/47; s=''; dec=lambda d:23.44*sin(2*pi*(d-80)/365.25); f=lambda d:90-abs(15-dec(d))
    for h in (50,60,70,80,90): s+=L(50,Y(h),400,Y(h),RULE,1)+T(44,Y(h)+4,f'{h}°',INK2,11.5,'end')
    s+=P([(X(d),Y(f(d))) for d in range(0,366,2)],PATH,2.6)
    for d,t,o in ((172,'81.5°',22),(355,'？',24)): s+=C(X(d),Y(f(d)),4,PATH)+T(X(d)-(0 if d==172 else 4),Y(f(d))+(o if d==172 else -12),t,PATH,14,'middle' if d==172 else 'end',True,PAPER)
    for m,d in ((1,0),(3,59),(5,120),(7,181),(9,243),(11,304)): s+=T(X(d)+8,210,f'{m} 月',INK2,11.5)
    return svg(420,222,s+L(50,192,400,192,INK,1.3)+L(50,192,50,28,INK,1.3)+T(54,20,'正午太陽仰角',INK2,12.5,'start'),'某地正午太陽仰角的全年變化')
F['altyearq']=(f_altyearq,'')
def f_parkingq():
    s=A(48,120,48,40,INK,2.2,s=11)+T(48,30,'北',INK,15,'middle',True)
    for i in range(8): s+=f'<rect x="{104+i*22}" y="138" width="22" height="46" fill="var(--soft)" stroke="{INK}" stroke-width="1.2"/>'
    for i in range(8): s+=f'<rect x="334" y="{22+i*20}" width="46" height="20" fill="var(--soft)" stroke="{INK}" stroke-width="1.2"/>'
    for t,x,y in (('甲',115,166),('乙',269,166),('丙',357,177),('丁',357,37)): s+=T(x,y,t,PATH,15.5,'middle',True)
    return svg(420,196,s,'停車場俯視圖，甲乙在東西向車棚的西端與東端，丙丁在南北向車棚的南端與北端')
F['parkingq']=(f_parkingq,'依原題重繪。方格是有遮棚的停車格。')
def f_sunset97q():
    W,H=420,236; enu,pr,hy=cam(25,270,W,H,20,80); hy=min(hy,H-30); g=uid()
    s=f'<defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3a63"/><stop offset=".5" stop-color="#d8693f"/><stop offset=".86" stop-color="#ffc067"/></linearGradient></defs><rect width="{W}" height="{H}" rx="6" fill="url(#{g})"/>'
    for dec in (-20,-6):
        H0=acos(-tan(R(25))*tan(R(dec)))
        for i in range(1,8):
            q=pr(enu(H0-R(15*.4*i),R(dec)))
            if q and q[1]<hy-5: s+=C(q[0],q[1],7,'#fff4cf',o=.96-.07*i)
    s+=f'<rect x="0" y="{n(hy)}" width="{W}" height="{n(H-hy)}" fill="#2a2230"/>'
    for dec,t in ((-20,'第一次'),(-6,'第二次')):
        H0=acos(-tan(R(25))*tan(R(dec))); q=pr(enu(H0,R(dec))); s+=T(q[0],hy+20,t,'#ffe9c9',13.5,'middle',True)
    return svg(W,H,s,'同一地點兩次日落的重疊照片，第二次的位置在右邊')
F['sunset97q']=(f_sunset97q,'依原題重繪。')

# ---------------------------------------------------------------- 11 zodiac ring
def f_zodiacq():
    Z=['室女','天秤','天蠍','人馬','摩羯','寶瓶','雙魚','白羊','金牛','雙子','巨蟹','獅子']; cx,cy,ro,rz=210,196,80,164
    s=C(cx,cy,ro,'none',BLUE,1.4)+C(cx,cy,rz,'none',RULE,1.2)+sun(cx,cy,14)
    for i,z in enumerate(Z):
        a=R(90+30*i); x,y=cx+rz*cos(a),cy-rz*sin(a); s+=C(x,y,20,PAPER,RULE,1.4)+T(x,y+5,z,INK,14.5,'middle',True)
    for a,t,dx,dy,an in ((90,'3 月 21 日',0,-22,'middle'),(180,'6 月 21 日',-4,34,'middle'),(270,'9 月 23 日',0,32,'middle'),(0,'12 月 22 日',4,34,'middle')):
        x,y=cx+ro*cos(R(a)),cy-ro*sin(R(a)); s+=halfball(x,y,13,a+180,'#ffe9a6',NIGHT,INK)+T(x+dx,y+dy,t,INK,13,an,True,PAPER)
    return svg(420,392,s+PA(arc(cx,cy,ro,112,142),BLUE,2.2,s=9),'地球公轉軌道與黃道十二星座的俯視圖')
F['zodiacq']=(f_zodiacq,'')

# ---------------------------------------------------------------- 15 moon with two planets
def f_smileq():
    W,H=300,330; g=uid(); s=f'<defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2a5e"/><stop offset=".7" stop-color="#5a5a92"/><stop offset="1" stop-color="#d99a78"/></linearGradient></defs><rect x="60" width="{W}" height="{H}" rx="6" fill="url(#{g})"/>'
    s+=C(128,92,4.4,'#fffbe0')+T(128,76,'金星','#fff',15,'middle',True)+C(270,66,3.6,'#fff3d0')+T(270,50,'木星','#fff',15,'middle',True)+moon(214,196,24,38,'#33406f','#fff9df',58)
    s+=f'<rect x="60" y="{H-34}" width="{W}" height="34" fill="#2a2f45"/>'+T(210,H-12,'西方低空','#ffd95a',14,'middle',True)
    return svg(420,H,s,'傍晚西方低空，金星在左上、木星在右上，眉月在下方')
F['smileq']=(f_smileq,'依原題重繪。')

# ---------------------------------------------------------------- 18 spectra and Hubble diagram
def f_redshiftq():
    Hy=[410,434,486,656]; s=''
    for i,(t,z) in enumerate((('實驗室',1.0),('甲',1.02),('乙',1.085),('丙',.985),('丁',1.05))):
        y=22+i*48; s+=T(12,y-6,t,INK if i else INK2,15 if i else 13.5,'start',True)+spec(12,y,396,22,Hy,z)
    for l in Hy: X=12+(l-390)/330*396; s+=L(X,46,X,238,INK2,1,'2 5',.75)
    return svg(420,262,s+T(12,256,'短波（藍）',INK2,12.5,'start')+T(408,256,'長波（紅）',INK2,12.5,'end'),'實驗室的氫吸收線與四個星系的光譜，虛線是原本的位置')
F['redshiftq']=(f_redshiftq,'')
def f_hubbleq():
    X=lambda d:58+d*330/210; Y=lambda v:204-v*170/15400; s=L(58,204,404,204,INK,1.4)+L(58,204,58,22,INK,1.4); rn=random.Random(5)
    for d in (0,50,100,150,200): s+=T(X(d),221,str(d),INK2,11.5)
    for v in (3500,7000,10500,14000): s+=T(53,Y(v)+4,str(v),INK2,11,'end')+L(58,Y(v),404,Y(v),RULE,1)
    s+=L(X(0),Y(0),X(208),Y(208*70),'var(--ecl)',2.4)
    for d in (14,27,39,52,61,78,90,104,117,131,143,158,171,186,198): s+=C(X(d),Y(70*d*(1+rn.uniform(-.09,.09))),3.6,PATH)
    return svg(420,246,s+T(231,240,'距離（Mpc）',INK2,12.5)+T(60,14,'遠離速度（km/s）',INK2,12.5,'start'),'星系的遠離速度與距離，成一直線')
F['hubbleq']=(f_hubbleq,'')
