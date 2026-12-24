"""觀念圖：照幾何或物理公式算出位置，再畫成 SVG。依節次排列。"""
from ._draw import *

# ------------------------------------------------------------------ 1 太陽系的尺度、視差
def f_scale():
    x=lambda au:24+(math.log10(au)+1)*372/7; y=106; rn=random.Random(8); s=''
    s+=L(18,y,404,y,INK2,1.4)
    for p,t in enumerate(('1 AU','10','100','1000','1 萬','10 萬')): s+=L(x(10**p),y+15,x(10**p),y+20,INK2,1.2)+T(x(10**p),y+34,t,INK2,13)
    # 行星畫在真正的距離上；小天體的帶子用一粒一粒的點
    for au,r in ((.39,2.4),(.72,3.2),(1,3.4),(1.52,2.8),(5.2,6),(9.5,5.4),(19.2,4.3),(30,4.2)): s+=C(x(au),y,r,BLUE)
    def belt(a,b,k,h,flat=0):
        o=''
        for i in range(k):
            u=(i+rn.random())/k; e=1 if flat else min(1,2.6*u,2.2*(1-u)); o+=C(a+(b-a)*u,y+rn.uniform(-1,1)*h*e,rn.uniform(.8,1.35),INK2,o=round(rn.uniform(.5,1) if flat else (.35+.5*e)*rn.uniform(.7,1),2))
        return o
    s+=belt(x(2.1),x(3.3),13,8,1)+belt(x(34),x(50),13,8,1)+belt(x(2000),x(1e5),110,13)
    s+=L(x(120),y-15,x(120),y+9,SUN,2.6)+star(x(2.72e5),y,8,SUN)
    up=lambda X,t,ty:L(X,y-12,X,ty+6,INK2,1)+T(X,ty,t,INK,14,'middle',True); dn=lambda X,t,ty:L(X,y+12,X,ty-14,INK2,1)+T(X,ty,t,INK,14,'middle',True)
    s+=up(x(.78),'類地行星',74)+up(x(12.5),'類木行星',74)+dn(x(2.63),'小行星帶',164)+dn(x(41),'古柏帶',164)+dn(x(2.4e4),'歐特雲',164)
    s+=L(x(120),y-15,x(120),52,INK2,1)+T(x(120)-8,46,'太陽風邊界',INK,14,'start',True)
    s+=L(x(2.72e5),y-13,x(2.72e5),80,INK2,1)+T(404,74,'最近的恆星',INK,14,'end',True)+T(404,55,'4.3 光年',INK2,13,'end')
    s+=T(24,194,'1 AU：光走 500 秒',INK2,13,'start')+T(404,194,'10 萬 AU：光走 1.6 年',INK2,13,'end')
    return svg(420,206,s,'太陽系的距離尺度，橫軸每格 10 倍')
F['scale']=(f_scale,'從太陽往外的距離尺度。橫軸每往右一格，距離就變成 10 倍；所有行星只占了最左邊一小段。')

def f_parallax():
    sx,sy=210,246; nx,ny=210,118; e1,e2=(92,246),(328,246); t=1.66; far=lambda e:(e[0]+(nx-e[0])*t,e[1]+(ny-e[1])*t); a,b=far(e1),far(e2)
    body=E(sx,sy,118,26,'none',BLUE,1.5)+L(*e1,*a,INK2,1.4)+L(*e2,*b,INK2,1.4)+L(sx,sy-16,nx,ny+10,INK,1.4,DASH)+L(e1[0]+10,sy,sx-15,sy,INK,1.4)
    body+=star(*a,8,PATH)+star(*b,8,PATH)+T(a[0]+13,a[1]+5,'一月看到的位置',INK,13,'start')+T(b[0]-13,b[1]+5,'七月看到的位置',INK,13,'end')
    body+=star(nx,ny,11,SUN)+T(nx+17,ny+5,'鄰近的恆星',INK,14,'start',True)
    ang=DG(atan2(sy-ny,sx-e1[0])); body+=P(arc(nx,ny,38,-90,-90-(90-ang)),PATH,2.4)+T(nx-17,ny+59,'p',PATH,18,'middle',True)
    body+=sun(sx,sy,11)+C(*e1,8,BLUE)+C(*e2,8,BLUE)+T(e1[0]-10,e1[1]+34,'一月的地球',INK,13)+T(e2[0]+10,e2[1]+34,'七月的地球',INK,13)
    body+=T(150,sy+15,'1 AU',INK,13,'middle',True)+T(sx+9,194,'距離 d',INK2,13,'start')
    rn=random.Random(5); keep=boxes(body); s=''
    for i in range(26):
        x,y=rn.uniform(16,404),rn.uniform(10,60)
        if not any(p<x<r and q<y<u for p,q,r,u in keep) and math.hypot(x-a[0],y-a[1])>14 and math.hypot(x-b[0],y-b[1])>14: s+=C(x,y,rn.uniform(.8,1.6),INK2,o=.7)
    return svg(420,291,s+body,'三角視差示意圖')
F['parallax']=(f_parallax,'視差角 p 以 1 AU 為底邊。半年內看到的總位移是 2p，不是 p。')

# ------------------------------------------------------------------ 2 磁層、大氣窗
def field(ex,ey,u,mir=False,edge=440):
    """地球的磁力線：偶極磁場，向陽面壓扁、背陽面拉長。mir：太陽在右邊"""
    s=''; m=-1 if mir else 1
    for Lv in (2,3.1,4.6,6.6,9):
        lm=acos(sqrt(1/Lv))
        for sg in (-1,1):
            p=[]
            for i in range(61):
                la=-lm+2*lm*i/60; q=Lv*cos(la)**2; x,y=sg*q*cos(la),q*sin(la)
                x=-7.2*(1-math.exp(x/7.2)) if x<0 else x*(1+(Lv/5.2)**2*.75); y*=1 if x<0 else 1+.02*Lv
                X=ex+m*x*u; p.append((max(-30,min(edge+10,X)),ey-y*u))
            s+=P(p,NBLUE,1.6,o=.95)
    return s
def f_magneto():
    W,H=420,248; ex,ey=196,118; u=11.5; k=.01349; a=sqrt(1/(4*k)); fx=ex-6.6*u+a*a      # 磁層頂 x＝k·y²＋常數，焦點在 fx
    d,f=grad([(0,'#fff6df'),(.55,'#ffdf9c'),(1,'#ffb648')],'radial'); s=glow(-37.5,ey,215,'#ff9d3c',.6,.42)+fade(0,176,240,H-176,True)+d+C(-37.5,ey,92,f)
    s+=field(ex,ey,u)+P([(ex-6.6*u+k*y*y,ey-y) for y in range(-130,131,5)],NBLUE,1.4,d=DASH,o=.6)+fade(360,0,60,H)
    for ps in (12,31,51):                       # 繞過拋物面的流線：x＝ξ²−η²、y＝2ξη，η＝a＋ψ/2ξ
        for sg in (-1,1):
            p=[]
            for i in range(200):
                xi=.55+i*.07; et=a+ps/(2*xi); X,Y=fx+xi*xi-et*et,2*xi*et
                if X>62 and Y<ey-9: p.append((X,ey+sg*Y))
            s+=PA([(62,ey+sg*(p[0][1]-ey)*sg),*p],NORANGE,2,s=9)
    s+=halfball(ex,ey,u,180,EARTH,'#1d3149','#cfe0f2',1)
    s+=T(8,ey+5,'太陽','#5a2f00',14,'start',True)+T(62,ey+5,'太陽風','#ffd3ae',13,'start',True)
    s+=T(410,34,'向陽面被壓扁',NI,13,'end')+T(410,53,'背陽面被拉長',NI,13,'end')+T(ex,ey-28,'地球',NI,13)
    return svg(W,H,s,'地球磁層示意圖',True,46,2)
F['magneto']=(f_magneto,'太陽風把磁層壓成「前扁後長」。藍線是磁力線，橘色箭頭是帶電粒子被磁層撥開的路徑。')

def f_window():
    x=lambda l:46+(l+10)*354/12; y0,y1=172,42; y=lambda p:y0-(y0-y1)*p/100
    pts=[(-10,100),(-6.56,100),(-6.5,62),(-6.42,18),(-6.3,10),(-6.15,10),(-6.02,24),(-5.92,62),(-5.8,30),(-5.72,72),(-5.65,34),(-5.5,92),(-5.4,48),(-5.3,96),(-5.12,86),(-5.0,38),(-4.9,44),(-4.8,86),(-4.68,100),(-3.3,100),(-3,82),(-2.55,46),(-2.1,8),(-1.6,2),(1.0,2),(1.22,40),(1.4,100),(2,100)]
    line=[(x(a),y(b)) for a,b in pts]; d,f=rainbow(400,700); s=P([(x(-10),y0),*line,(x(2),y0)],None,0,SOFT,close=True)
    s+=d+box(x(-6.4),y(97),x(-6.15)-x(-6.4),y(10)-y(97),f)+P(line,BLUE,2.4)+L(x(-10),y0,x(2),y0,INK,1.4)
    s+=T(8,y1-17,'大氣吸收率',INK2,13,'start')+T(40,y1+5,'100%',INK2,13,'end')+T(40,y0+1,'0',INK2,13,'end')
    for l,t in ((-10,'0.1 nm'),(-8,'10 nm'),(-6,'1 μm'),(-4,'0.1 mm'),(-2,'1 cm'),(0,'1 m'),(2,'100 m')): s+=L(x(l),y0,x(l),y0+5,INK,1.2)+T(min(x(l),399),y0+20,t,INK2,13)
    for a,b,t,dx in ((-10,-8,'γ、X 射線',-5),(-8,-6.4,'紫外線',4),(-6.15,-3.2,'紅外線',0),(-3.2,-.6,'微波',0),(-.6,2,'無線電波',0)): s+=box(x(a)+1.5,y0+30,x(b)-x(a)-3,4,RULE,2)+T((x(a)+x(b))/2+dx,y0+51,t,INK,13)
    d,f=rainbow(400,700); s+=d+box(x(-6.4),y0+30,x(-6.15)-x(-6.4),4,f)
    s+=T(x(-6.28),y1-7,'可見光窗',ACC,14,'middle',True)+T(x(-.35),y1+64,'無線電窗',ACC,14,'middle',True)+T(x(-.35),y1+83,'幾乎完全透明',INK2,13)
    return svg(420,232,s,'大氣對各波段電磁波的吸收率')
F['window']=(f_window,'只有可見光、無線電波（和一小部分紅外線、微波）能穿過大氣到達地面，這些缺口叫「大氣窗」。')

# ------------------------------------------------------------------ 3 分類
def f_classify():
    s=''; bx=126
    for i,(q,t,ex) in enumerate((('繞著太陽公轉？','衛星','繞著行星轉'),('自己的重力拉成球形？','太陽系小天體','小行星、彗星'),('清空軌道附近的小天體？','矮行星','冥王星、穀神星'))):
        y=8+i*72; s+=box(bx-112,y,224,42,SOFT,12)+T(bx,y+26,q,INK,14,'middle',True)
        s+=A(bx+118,y+21,bx+158,y+21,PATH,2)+T(bx+136,y+13,'否',PATH,13,'middle',True)+T(bx+166,y+19,t,INK,15,'start',True)+T(bx+166,y+37,ex,INK2,13,'start')
        s+=A(bx,y+46,bx,y+69,AXIS,2)+T(bx+12,y+62,'是',AXIS,13,'start',True)
    s+=box(bx-44,226,88,40,INK,20)+T(bx,252,'行星',PAPER,16,'middle',True)
    return svg(420,274,s,'太陽系天體分類流程')
F['classify']=(f_classify,'三個問題依序問下去就能分類。冥王星卡在第三題，所以是矮行星。')

# ------------------------------------------------------------------ 4 彗星
def comet_geom(cx,cy,a,b,mir,Es,tl,fade=.14):
    """軌道、每個位置的兩條尾巴。離子尾筆直背離太陽；塵埃尾較寬，彎向來時路。fade：尾端剩多少不透明度"""
    c=sqrt(a*a-b*b); m=-1 if mir else 1; sx=cx-m*c; sy=cy; s=E(cx,cy,a,b,'none',NL,1.5); pts=[]
    pos=lambda e:(cx-m*a*cos(e),cy+b*sin(e)); vel=lambda e:(m*a*sin(e),b*cos(e))
    for deg in Es:
        e=R(deg); x,y=pos(e); r=math.hypot(x-sx,y-sy); ax,ay=(x-sx)/r,(y-sy)/r; vx,vy=vel(e); v=math.hypot(vx,vy); vx/=v; vy/=v
        ln=min(tl,tl*46/r); pts.append((x,y,ax,ay,ln))
        if ln<9: s+=C(x,y,3,NI); continue
        ex,ey=x+ln*ax,y+ln*ay; px,py=-ay,ax
        q1=(x+.55*ln*ax-.10*ln*vx,y+.55*ln*ay-.10*ln*vy); e1=(x+ln*(.86*ax-.34*vx),y+ln*(.86*ay-.34*vy)); e2=(x+ln*(.66*ax-.62*vx),y+ln*(.66*ay-.62*vy)); q2=(x+.42*ln*ax-.22*ln*vx,y+.42*ln*ay-.22*ln*vy)
        way=lambda X,Y:f' gradientUnits="userSpaceOnUse" x1="{n(x)}" y1="{n(y)}" x2="{n(X)}" y2="{n(Y)}"'
        d,f=grad([(0,'#fff3d2',.95),(.4,'#ffe3a6',.7),(1,'#ffdf9c',fade)],extra=way((e1[0]+e2[0])/2,(e1[1]+e2[1])/2))
        s+=d+f'<path d="M{n(x)} {n(y)}Q{n(q1[0])} {n(q1[1])} {n(e1[0])} {n(e1[1])}L{n(e2[0])} {n(e2[1])}Q{n(q2[0])} {n(q2[1])} {n(x)} {n(y)}Z" fill="{f}"/>'
        w=ln*.045+1; d,f=grad([(0,'#cfe4ff',1),(.3,'#7db8ff',.95),(1,'#5aa2f5',max(.2,fade))],extra=way(ex,ey))
        s+=d+f'<path d="M{n(x)} {n(y)}L{n(ex+w*px)} {n(ey+w*py)}L{n(ex-w*px)} {n(ey-w*py)}Z" fill="{f}"/>'+glow(x,y,9,'#fff',.55)+C(x,y,3,'#fff')
    return s,(sx,sy),pts
def f_comet():
    g,(sx,sy),p=comet_geom(262,150,148,84,False,[-128,-88,-52,-14,30,66,112],92); at=lambda e,k:(262-148*cos(R(e)),150+84*sin(R(e))+k)
    s=sun(sx,sy,13,GOLD)+g+PA([at(e,-10) for e in range(-150,-133,2)],GOLD,2.4)+PA([at(e,11) for e in range(134,151,2)],GOLD,2.4)
    s+=T(sx+24,sy+5,'太陽',NI,14,'start',True)
    s+=T(284,118,'離子尾',NBLUE,15,'middle',True)+T(284,137,'藍、筆直、背離太陽',NI,13)
    s+=T(284,170,'塵埃尾','#ffe3a6',15,'middle',True)+T(284,189,'黃白、較寬、彎向來時路',NI,13)
    s+=T(408,34,'接近中',ND,13,'end')+T(408,276,'離開中，尾巴在前面',ND,13,'end')
    return svg(420,300,s,'彗星軌道與兩條彗尾的方向',True,60,9)
F['comet']=(f_comet,'彗星沿箭頭方向繞日。離子尾永遠背離太陽，所以離開太陽時尾巴反而跑在前面。')
def f_cometq():
    g,(sx,sy),p=comet_geom(168,170,142,80,True,[-140,-104,-72,-44,-10,38,72,104,140],84,.42)
    s=C(sx,sy,46,'none',NGREEN,1.6)+sun(sx,sy,10,GOLD)+g+T(sx+36,sy+62,'地球軌道',NGREEN,13,'start')
    at=lambda e,k:(168+142*cos(R(e)),170+80*sin(R(e))+k)
    top=[at(e,-11) for e in range(-128,-111,2)]; s+=PA(top,GOLD,2.4)+T(top[0][0]-10,top[0][1]+3,'X',GOLD,16,'middle',True)
    bot=[at(e,12) for e in range(128,111,-2)]; s+=PA(bot,GOLD,2.4)+T(bot[0][0]-10,bot[0][1]+8,'Y',GOLD,16,'middle',True)
    x,y,ax,ay,ln=p[3]; X,Y=x+ln*.92*ax,y+ln*.92*ay; s+=L(X,Y,X+34,Y-6,NI,1.2)+T(X+46,Y-2,'乙',NI,17,'middle',True)
    e=R(-44); vx,vy=-142*sin(e),80*cos(e); v=math.hypot(vx,vy); vx/=v; vy/=v
    X,Y=x+ln*(.72*ax-.5*vx),y+ln*(.72*ay-.5*vy); s+=L(X,Y,X-26,Y-14,NI,1.2)+T(X-37,Y-11,'甲',NI,17,'middle',True)
    s+=T(36,175,'遠日點',ND,13,'start')
    return svg(420,304,s,'題圖：彗星軌道與甲、乙兩條彗尾',True,44,19)
F['cometq']=(f_cometq,'')

# ------------------------------------------------------------------ 5 銀河系
def side_view(cx,cy,r,ry,bx,by):
    """從側面看銀河系：扁平的盤面，中間鼓起來的核球，盤面上有一條塵埃帶"""
    d,f=grad([(0,'#ffe9bd',.98),(.35,'#ffcf85',.92),(.72,'#c9b9a2',.75),(1,'#aebccd',.16)],'radial'); s=d+E(cx,cy,r,ry,f)
    d,f=grad([(0,'#fff8e6'),(.45,'#ffe3aa',.97),(.8,'#ffc66f',.6),(1,'#ffb858',0)],'radial'); s+=d+E(cx,cy,bx*1.25,by*1.25,f)
    d,f=grad([(0,'#2a1e14',0),(.2,'#2a1e14',.5),(.8,'#2a1e14',.5),(1,'#2a1e14',0)]); return s+d+box(cx-r*.9,cy-.8,r*1.8,1.6,f)
def halo(cx,cy,r):
    d,f=grad([(0,'#566271',.6),(.55,'#38414d',.5),(1,'#232a33',.42)],'radial'); return d+C(cx,cy,r,f)
def spot(x,y): return C(x,y,3.6,'#ff6b45','#fff',1.3)
def f_galaxy():
    cx,cy,r=140,142,104; s=halo(cx,cy,118)+C(cx,cy,118,'none',NL,1.2,DOTS)+side_view(cx,cy,r,7,24,15)
    X,Y,Q=336,142,70; sx=cx+r*.52; w=T(cx,16,'側視圖',ND,13)+T(cx,54,'銀暈：球狀星團',GOLD,14,'middle',True)+T(cx-58,cy+31,'銀盤：疏散星團',NI,13,'middle',True)+T(cx,cy-24,'核球',NI,13,'middle',True)
    w+=L(sx+1,cy+6,sx+13,cy+42,NI,1.2)+T(sx+15,cy+58,'太陽',NI,13,'middle',True)
    w+=L(cx-r,cy+126,cx+r,cy+126,ND,1.4)+L(cx-r,cy+121,cx-r,cy+131,ND,1.4)+L(cx+r,cy+121,cx+r,cy+131,ND,1.4)+T(cx,cy+145,'直徑約 10 萬光年',NI,13)
    rn=random.Random(12); keep=boxes(w)
    for _ in range(58):
        while True:
            q=abs(rn.gauss(0,48)); a=rn.uniform(0,2*pi); x,y=cx+q*cos(a),cy+q*sin(a)
            if q<112 and abs(y-cy)>10: break
        if not any(p-1<x<u+1 and t<y<v for p,t,u,v in keep): s+=C(x,y,1.8,'#ffd27a')
    s+=spot(sx,cy)
    # 俯視：從棒子的兩端各伸出一條旋臂
    s+=C(X,Y,Q,'none',NL,1.2,DOTS)+glow(X,Y,Q*.95,'#c8d4e2',.3)
    for k in range(2):
        for off,ws,o in ((0,(11,7,3.4),(.12,.2,.42)),(.55,(8,4.5,2),(.1,.16,.3))):
            p=[]
            for i in range(60):
                th=i/59*4.1; rr=20*math.exp(.305*th)
                if rr>Q: break
                a=th+k*pi+off+.35; p.append((X+rr*cos(a),Y+rr*sin(a)))
            for wd,op in zip(ws,o): s+=P(p,'#c3d2e4',wd,o=op)
    d,f=grad([(0,'#fff8e6'),(.5,'#ffdf9f',.95),(1,'#ffc66f',.1)],'radial'); s+=d+E(X,Y,27,9.5,f,rot=20)
    a=R(118); px,py=X+.52*Q*cos(a),Y+.52*Q*sin(a); s+=L(X,Y,px,py,NI,1.2,DOTS)+spot(px,py)
    w+=T(X,16,'俯視圖',ND,13)+T(X,Y+91,'棒旋星系',NI,14,'middle',True)+T(X,Y+111,'太陽離中心約',ND,13)+T(X,Y+129,'2.6 萬光年',ND,13)
    return svg(420,300,s+w,'銀河系側視與俯視示意圖',True,34,4,12)
F['galaxy']=(f_galaxy,'銀河系的結構。黃點是球狀星團，像蜂群一樣圍在四周；疏散星團則留在扁平的銀盤上。')

# ------------------------------------------------------------------ 6 俯視地球：時刻與方位
def topdown(q=False):
    cx,cy,r=176,182,70; s=sunlight(412,362,[cy-88+i*44 for i in range(5)])+T(387,cy-104,'太陽光',INK,14,'middle',True)
    s+=earth(cx,cy,r)+PA(arc(cx,cy,26,200,500),SPIN,2.4)+C(cx,cy,3,SPIN)+T(cx+25,cy+44,'北極','#3d2b0c',13,'middle',True)
    for a,t,nm,qn in ((0,'12 時','正午','甲'),(90,'18 時','黃昏','乙'),(180,'0 時','子夜','丙'),(270,'6 時','清晨','丁')):
        ux,uy=cos(R(a)),-sin(R(a)); ex,ey=cos(R(a+90)),-sin(R(a+90)); px,py=cx+r*ux,cy+r*uy      # e：逆時針的方向，就是東
        s+=L(px-44*ex,py-44*ey,px+44*ex,py+44*ey,GROUND,2.4)+person(px,py,a,PATH,1.25)
        if q: s+=T(px+38*ux,py+38*uy+6,qn,INK,17,'middle',True); continue
        s+=T(px+46*ex+12*ux,py+46*ey+5+12*uy,'東',AXIS,15,'middle',True)+T(px-46*ex+12*ux,py-46*ey+5+12*uy,'西',INK2,15,'middle',True)
        if a==0: s+=T(px+32,py-3,t,INK,15,'start',True)+T(px+32,py+15,nm,INK2,13,'start')
        elif a==180: s+=T(px-32,py-3,t,INK,15,'end',True)+T(px-32,py+15,nm,INK2,13,'end')
        else: s+=T(px,py-36 if a==90 else py+47,f'{t}　{nm}',INK,15,'middle',True)
    if q: s+=A(40,130,40,36,EQ,2.4)+star(40,20,11,EQ)+T(54,54,'恆星 X',INK,14,'start',True)+T(54,73,'的方向',INK,14,'start',True)
    return s
F['topdown']=(lambda:svg(420,330,topdown(),'從北極上空俯視地球，四個時刻與東西方位'),'從北極上空往下看，地球逆時針自轉。綠線是每個人腳下的地平面，「東」永遠在他逆時針那一側。')
F['topdownq']=(lambda:svg(420,330,topdown(True),'題圖：俯視地球上甲乙丙丁四人與恆星 X 的方向'),'')

# ------------------------------------------------------------------ 7 天球
def sphere(q=False):
    cx,cy,r=210,186,142; e=R(17); eps=R(23.5)
    pr=lambda v:(cx+r*v[0],cy-r*(v[2]*cos(e)+v[1]*sin(e))); eqv=lambda a:(sin(a),-cos(a),0); ecv=lambda l:(sin(l)*cos(eps),-cos(l),sin(l)*sin(eps))
    d,f=grad([(0,PAPER),(1,SOFT)],'radial',' cx=".4" cy=".34" r=".75"'); s=d+C(cx,cy,r,f,INK2,1.4)+P([pr(eqv(2*pi*i/90)) for i in range(91)],None,0,EQ,close=True,o=.09)
    N,S=pr((0,0,1)),pr((0,0,-1)); axis=L(N[0],N[1]-16,S[0],S[1]+16,AXIS,2.2)
    def ring(fn,c,w,front):
        """前側實線、後側虛線"""
        o=''; seg=[]
        for i in range(122):
            v=fn(2*pi*i/120)
            if i<121 and (v[1]<=.001)==front: seg.append(pr(v)); continue
            if len(seg)>1: o+=P(seg,c,w,d=None if front else DASH)
            seg=[]
        return o
    s+=ring(eqv,EQ,1.8,False)+ring(ecv,SUN,2.4,False)+axis+C(cx,cy,12,BLUE)+T(cx+18,cy+19,'地球',INK,13,'start')+ring(eqv,EQ,2,True)+ring(ecv,SUN,2.8,True)
    s+=T(142,cy+22,'天球赤道',EQ,13,'middle',True)+T(114,cy+55,'黃道',ECL,14,'middle',True)+T(N[0]+9,N[1]-13,'天北極',AXIS,14,'start',True)
    dot=lambda p:C(*p,5,PATH,PAPER,1.6); at={k:pr(ecv(R(l))) for k,l in (('sp',0),('su',90),('au',180),('wi',270))}
    if q:
        B,D=pr(eqv(R(90))),pr(eqv(R(270)))
        for k,p,dx,dy in (('A',at['sp'],14,18),('C',at['au'],-14,-5),('E',at['su'],15,-3),('F',at['wi'],-14,14),('B',B,14,16),('D',D,-14,-8)): s+=dot(p)+T(p[0]+dx,p[1]+dy,k,INK,17,'middle',True)
    else:
        s+=T(S[0]+9,S[1]+22,'天南極',AXIS,14,'start',True)+''.join(dot(p) for p in at.values()); (a,b),(c,g)=at['sp'],at['au']
        s+=T(a+9,b+21,'春分點 (0h, 0°)',INK,13,'start',True)+T(c-9,g-9,'秋分點 (12h, 0°)',INK,13,'end',True)
        s+=T(416,at['su'][1]-37,'夏至點',INK,13,'end',True)+T(416,at['su'][1]-20,'(6h, +23.5°)',INK,13,'end',True)+T(4,at['wi'][1]+22,'冬至點',INK,13,'start',True)+T(4,at['wi'][1]+39,'(18h, −23.5°)',INK,13,'start',True)
        s+=sun(*pr(ecv(R(42))),9)+PA([pr([1.08*c for c in ecv(R(l))]) for l in range(51,70,3)],PATH,2.4)+T(255,cy-19,'太陽每天',PATH,13,'middle',True)+T(255,cy-2,'往東約 1°',PATH,13,'middle',True)
    return svg(420,374,s,'天球、天球赤道與黃道')
F['sphere']=(sphere,'天球示意圖（前側畫實線、後側畫虛線）。括號內是（赤經, 赤緯）。')
F['sphereq']=(lambda:sphere(True),'')

# ------------------------------------------------------------------ 8 星跡：把天球投影到相機的底片上
def cam(lat,az,W,H,alt,fov=88,gr=16):
    """面向方位 az、仰角 alt 的相機。gr：地面至少多高。傳回（時角, 赤緯→方向）、（方向→畫面座標）、地平線的高度"""
    ph,a0,h0=R(lat),R(az),R(alt); f=(sin(a0)*cos(h0),cos(a0)*cos(h0),sin(h0)); rt=(cos(a0),-sin(a0),0); up=(-sin(a0)*sin(h0),-cos(a0)*sin(h0),cos(h0))
    k=(W/2)/tan(R(fov/2)); dot=lambda u,v:sum(p*q for p,q in zip(u,v)); oy=H*.5; hy=oy+k*tan(h0)
    if hy>H-gr: oy-=hy-(H-gr); hy=H-gr
    enu=lambda ha,d:(-cos(d)*sin(ha),cos(ph)*sin(d)-sin(ph)*cos(d)*cos(ha),sin(ph)*sin(d)+cos(ph)*cos(d)*cos(ha))
    def pr(v):
        z=dot(v,f); return None if z<.12 else (W/2+k*dot(v,rt)/z,oy-k*dot(v,up)/z)
    return enu,pr,hy
def pick(enu,pr,hy,W,hours,seed,count,gap,tries):
    """挑幾顆星：曝光到一半的位置要散得開"""
    rn=random.Random(seed); c=[]; t=0
    while len(c)<count and t<tries:
        t+=1; d=asin(rn.uniform(-1,1)); ha=rn.uniform(-pi,pi); m=pr(enu(ha+R(7.5*hours),d))
        if not m or not(-10<m[0]<W+10 and -10<m[1]<hy-4) or any(math.hypot(m[0]-q[2],m[1]-q[3])<W*gap for q in c): continue
        c.append((ha,d,m[0],m[1]))
    return c
FAINT=(.55,.85,.65,1,.5,.75)                # 星跡有亮有暗，才像照片
def f_trails8():
    names={0:('西','北','東'),90:('北','東','南'),180:('東','南','西'),270:('南','西','北')}; hours,W,H=1.7,202,136
    s=T(105,16,'在北半球（25°N）',INK,14,'middle',True)+T(315,16,'在南半球（25°S）',INK,14,'middle',True); y=26
    for az,al in ((0,24),(90,26),(180,24),(270,26)):
        for j,lat in enumerate((25,-25)):
            enu,pr,hy=cam(lat,az,W,H,al,gr=24); g=''
            for i,(ha,d,_,_) in enumerate(pick(enu,pr,hy,W,hours,7+az+j,34,.115,4000)):
                p=[q for q in (pr(enu(ha+R(15*hours*k/14),d)) for k in range(15)) if q and q[1]<hy]
                if len(p)<3: continue
                g+=PA(p,'#fff',1.8,s=7.5) if math.hypot(p[-1][0]-p[0][0],p[-1][1]-p[0][1])>16 and i%2==0 else P(p,'#b9c3cf',1.5,o=FAINT[i%6])
            ph=R(lat); pole=(0,cos(ph),sin(ph)) if lat>=0 else (0,-cos(ph),-sin(ph)); z=pr(pole)
            if z and 0<z[0]<W and 0<z[1]<hy: g+=L(z[0]-6,z[1],z[0]+6,z[1],NAXIS,2.2)+L(z[0],z[1]-6,z[0],z[1]+6,NAXIS,2.2)
            if az in (90,270):
                dx,dy=pole[1]*(-1 if az==90 else 1),pole[2]; m=math.hypot(dx,dy); g+=A(W/2,hy,W/2+W*.36*dx/m,hy-W*.36*dy/m,NAXIS,2.4,DASH,10)
            nm=names[az]; s+=f'<g transform="translate({4+j*210},{y})">{night_photo(W,H,hy,g,((12,nm[0],0,"start"),(W/2,nm[1],1,"middle"),(W-12,nm[2],0,"end")))}</g>'
        y+=H+10
    return svg(420,y,s,'南北半球面向四個方位看到的星跡')
F['trails8']=(f_trails8,'同一張表看懂八種星跡（曝光約 1.7 小時，箭頭是移動方向）。青色虛線是自轉軸，十字是天極，星跡永遠和軸垂直。')

# ------------------------------------------------------------------ 9 緯度
def f_latproof():
    cx,cy,r=168,190,92; p=R(38); ox,oy=cx+r*cos(p),cy-r*sin(p); zx,zy=cos(p),-sin(p); nx,ny=-sin(p),-cos(p)
    s=C(cx,cy,r,SOFT,INK2,1.4)+L(cx,cy-r-22,cx,cy+r+14,AXIS,2.4)+L(cx-r,cy,cx+r+58,cy,EQ,2.4)
    s+=L(cx,cy,ox,oy,INK,1.5,DASH)+A(ox+27*zx,oy+27*zy,ox+92*zx,oy+92*zy,INK,1.5,DASH)+L(ox-66*nx,oy-66*ny,ox+112*nx,oy+112*ny,GROUND,2.4)
    s+=A(ox,oy,ox,oy-112,AXIS,2.4)+person(ox,oy,38,PATH,1.1)
    s+=P(arc(cx,cy,34,0,38),PATH,2.4)+T(cx+40,cy-10,'緯度 φ',PATH,14,'start',True)+P(arc(ox,oy,56,90,128),PATH,2.4)+T(ox-27,oy-64,'φ',PATH,18,'middle',True)
    s+=T(cx-9,cy-r-12,'自轉軸',AXIS,13,'end',True)+T(ox+10,oy-101,'天北極方向',AXIS,14,'start',True)+T(ox+92*zx+8,oy+92*zy+4,'天頂',INK,14,'start',True)
    s+=T(ox+112*nx-6,oy+112*ny+1,'北方地平',GROUND,13,'end',True)+T(cx+r+58,cy+19,'赤道',EQ,13,'end',True)
    s+=T(8,286,'天北極非常遠，',INK2,13,'start')+T(8,304,'所以兩條青線平行。',INK2,13,'start')
    return svg(420,316,s,'天北極仰角等於緯度的證明')
F['latproof']=(f_latproof,'天北極的仰角等於緯度。地平面和鉛直線垂直、赤道和自轉軸垂直，所以兩個 φ 相等。')

# ------------------------------------------------------------------ 10 太陽
def f_noon():
    def one(ox,ph,de,t1,t2):
        cx,cy,r=ox,112,56; a,b=R(ph),R(de); px,py=cx+r*cos(a),cy-r*sin(a); q=C(cx,cy,r,SOFT,INK2,1.4)+L(cx,cy-r-12,cx,cy+r+12,AXIS,2)+L(cx-r,cy,cx+r,cy,EQ,2)
        q+=L(cx,cy,cx+(r+44)*cos(a),cy-(r+44)*sin(a),INK,1.5,DASH)+A(cx+(r+66)*cos(b),cy-(r+66)*sin(b),cx+r*cos(b),cy-r*sin(b),SUN,2.4)+L(cx,cy,cx+r*cos(b),cy-r*sin(b),SUN,1.8)
        q+=A(px+66*cos(b),py-66*sin(b),px+3*cos(b),py-3*sin(b),SUN,2.4)+P(arc(cx,cy,26,de,ph),PATH,2.4)+P(arc(px,py,26,de,ph),PATH,2.4)+C(px,py,4.5,PATH)
        return q+T(cx+(r+52)*cos(a)-4,cy-(r+52)*sin(a)-3,'天頂',INK,13,'middle',True)+T(cx+10,208,t1,INK,14,'middle',True)+T(cx+10,228,t2,PATH,14,'middle',True)
    return svg(420,238,one(84,45,18,'直射與觀察者在同半球','天頂角＝兩緯度相減')+one(300,45,-20,'直射在另一個半球','天頂角＝兩緯度相加'),'正午太陽天頂角的算法')
F['noon']=(f_noon,'正午太陽的天頂角（紅色）就是「所在緯度」和「直射緯度」的差。')

def f_terminator():
    cx,cy,r=150,156,116; t=R(23.5); nx,ny=sin(t),-cos(t); tx,ty=cos(t),sin(t); s=sunlight(414,366,[cy-88+i*44 for i in range(5)])+earth(cx,cy,r)
    s+=L(cx-(r+22)*nx,cy-(r+22)*ny,cx-r*nx,cy-r*ny,AXIS,2.4)+L(cx+r*nx,cy+r*ny,cx+(r+22)*nx,cy+(r+22)*ny,AXIS,2.4)+L(cx-r*nx,cy-r*ny,cx+r*nx,cy+r*ny,'#1c9c90',1.6,DASH)
    for la,nm in ((66.5,'北極圈：全天在亮面'),(23.5,'北回歸線'),(0,'赤道'),(-23.5,'南回歸線'),(-66.5,'南極圈')):
        a=R(la); X,Y=cx+r*sin(a)*nx,cy+r*sin(a)*ny; h=r*cos(a); p1=(X-h*tx,Y-h*ty); p2=(X+h*tx,Y+h*ty)
        k=max(0,min(1,(cx-p1[0])/(p2[0]-p1[0]))); m=(p1[0]+k*(p2[0]-p1[0]),p1[1]+k*(p2[1]-p1[1]))      # m：這條緯線跨過晨昏線的地方
        if k>.01: s+=L(*p1,*m,NBLUE,3.2)
        if k<.99: s+=L(*m,*p2,'#cf4420',3.2)
        a,b,*_=(*nm.split('：'),''); s+=T(p2[0]+(18 if b else 9 if la>-60 else 12),p2[1]+(5 if la<60 else -4)+(9 if la<-60 else 0),a,INK,13,'start',True)+(T(p2[0]+18,p2[1]+13,b,INK2,13,'start') if b else '')
    s+=T(cx+(r+30)*nx,cy+(r+30)*ny+2,'北極',AXIS,14,'middle',True)+T(cx-64,cy-6,'夜',NI,16,'middle',True)+T(cx+58,cy-52,'晝','#5a3a06',16,'middle',True)
    s+=T(8,304,'紅線：白天走的路　藍線：夜晚走的路',INK2,13,'start')
    return svg(420,314,s,'夏至日的晝夜分布')
F['terminator']=(f_terminator,'夏至（6/21）的地球。愈往北紅線占的比例愈大，白天愈長；北極圈內整圈都是紅線。')

DUSK=((0,'#161c24'),(.42,'#39404a'),(.7,'#80685a'),(.88,'#cf9160'),(1,'#ffc27a'))      # 日落後的天空：石墨到日光金
def dusk(w,h,hy,x=0):
    d,f=grad(DUSK,extra=f' gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="{n(hy)}"'); return d+box(x,0,w,hy+1,f)
def suns(enu,pr,hy,lat,dec,step,k,o0=.95,do=.08,r=7,gap=0):
    """重複曝光：從日落往回每隔一段時間拍一次"""
    H0=acos(-tan(R(lat))*tan(R(dec))); s=''
    for i in range(1,k+1):
        q=pr(enu(H0-R(15*step*i),R(dec)))
        if q and q[1]<hy-gap: s+=C(q[0],q[1],r,'#fff0cc',o=round(o0-do*(i-1),2))
    return s,pr(enu(H0,R(dec)))
def f_sunsets():
    W,H=420,222; enu,pr,_=cam(25,270,W,400,18,84); y0=pr((-1,0,0))[1]; hy=168; up=lambda v:(lambda q:q and (q[0],q[1]-y0+hy))(pr(v)); s=dusk(W,H,hy); w=''
    for dec,nm in ((-23.5,'冬至'),(0,'春秋分'),(23.5,'夏至')):
        g,(x,_)=suns(enu,up,hy,25,dec,.42,7); s+=g; w+=T(x,hy+20,nm,'#ffe2b8',14,'middle',True)
    s+=box(0,hy,W,H-hy,LAND)+w+T(12,H-10,'南',NI,14,'start',True)+T(W/2,H-10,'正西',GOLD,14,'middle',True)+T(W-12,H-10,'北',NI,14,'end',True)
    return svg(W,H,s,'在臺灣面向西方看三個節氣的日落').replace('class="fig"','class="fig photo"')
F['sunsets']=(f_sunsets,'在臺灣面向西方看日落。軌跡都往右下（北）斜；落下的位置，冬至最偏南、夏至最偏北。')

# ------------------------------------------------------------------ 11 恆星日
def f_sidereal():
    X=150; y1,y2=60,176; Sx,Sy=382,60; r=26; a=DG(atan2(y2-Sy,Sx-X))      # 公轉的角度畫得很誇張
    s=P([(X+18*sin(pi*i/20),y1-34+(y2-y1+72)*i/20) for i in range(21)],BLUE,1.5,d=DASH)+L(X+r+4,y1,Sx-24,y1,SUN,2)+L(X+r+2,y2-13,Sx-20,Sy+11,SUN,2)+sun(Sx,Sy,17)
    for y,d in ((y1,0),(y2,a)): s+=earth(X,y,r,d)+A(X-r-26,y,24,y,EQ,2)+star(12,y,9,EQ)
    s+=person(X-r,y1,180,PATH,1.05)+person(X-r,y2,180,PATH,1.05)+person(X-r*cos(R(a)),y2+r*sin(R(a)),180+a,AXIS,1.05)
    s+=P(arc(X,y2,r+34,181,179+a),AXIS,2.4)+T(X-90,y2+36,'多轉約 1°',AXIS,13,'middle',True)
    s+=T(X+36,y1-24,'第一天 0 時',INK,14,'start',True)+T(X+36,y2+10,'第二天',INK,14,'start',True)+T(62,y1-14,'遠方恆星',EQ,13,'middle',True)
    s+=T(8,y2+70,'青：轉 361°，再到子夜',AXIS,13,'start',True)+T(8,y2+89,'（24 小時，太陽日）',AXIS,13,'start')
    s+=T(204,y2+70,'紅：轉 360°，恆星回到中天',PATH,13,'start',True)+T(204,y2+89,'（23 時 56 分，恆星日）',PATH,13,'start')
    return svg(420,276,s,'恆星日與太陽日的差別（公轉角度已誇大）')
F['sidereal']=(f_sidereal,'恆星日比太陽日短 4 分鐘（公轉角度畫得很誇張，實際一天只有約 1°）。')

# ------------------------------------------------------------------ 12 月相
def f_phases():
    cx,cy=204,214; s=sunlight(416,376,[cy-96+i*48 for i in range(5)])+C(cx,cy,92,'none',INK2,1.2,DOTS)+earth(cx,cy,24)+PA(arc(cx,cy,34,28,70),PATH,2.2,s=8)
    for a,t in ((0,'12'),(90,'18'),(180,'0'),(270,'6')): s+=T(cx+(50 if a%180 else 54)*cos(R(a)),cy-50*sin(R(a))+5,t+' 時',AXIS,14,'middle',True)
    for i,(nm,d) in enumerate((('新月','初一'),('眉月','初四'),('上弦月','初八'),('盈凸月','十二'),('滿月','十五'),('虧凸月','十九'),('下弦月','廿三'),('殘月','廿六'))):
        e=i*45; a=R(e); s+=halfball(cx+92*cos(a),cy-92*sin(a),10,0,edge=INK2); q=150 if e%90 else 146; X,Y=cx+q*cos(a),cy-q*sin(a)
        if e==0: X=cx+136
        if e==180: X=cx-140
        up=e==90; s+=moon(X,Y,18,e,edge=INK2)+T(X,Y-(43 if up else -36),nm if not up else nm,INK,14,'middle',True)+T(X,Y-(26 if up else -53),d,INK2,13)
    s+=PA(arc(cx,cy,92,9,34),PATH,2.4)
    return svg(420,432,s,'月相成因：從北極上空俯視')
F['phases']=(f_phases,'內圈是月球在軌道上的位置（永遠是朝太陽的右半邊亮），外圈是從臺灣看到的樣子。青色數字就是該月相的「中天時刻」。')

# ------------------------------------------------------------------ 13 日食與月食
def f_eclipse():
    Sx,Sr,Er=48,36,25; tri=lambda p,f,o=None:P(p,None,0,f,close=True,o=o)
    def scene(y,xo,ro,xe,x1,h1):
        """太陽照過去的光、物體後面的半影和本影。xo, ro：擋住光的球；xe：影子畫到哪裡；x1, h1：光畫到哪裡、多寬"""
        u=ro-(Sr-ro)*(xe-xo)/(xo-Sx); p=ro+(Sr+ro)*(xe-xo)/(xo-Sx)
        d,f=grad([(0,'#ffc061',.34),(.45,'#ffc061',.17),(1,'#ffc061',.1)]); s=d+tri([(Sx,y-Sr),(x1,y-h1),(x1,y+h1),(Sx,y+Sr)],f)
        d,f=grad([(0,'#0b0e13',.5),(1,'#0b0e13',.62)]); s+=d+tri([(xo,y-ro),(xe,y-p),(xe,y+p),(xo,y+ro)],f)
        return s+tri([(xo,y-ro),(xe,y-u),(xe,y+u),(xo,y+ro)],'#000')
    # 日食
    y=88; Mx,Mr,Ex=268,11,352; s=scene(y,Mx,Mr,Ex-Er*.9,Ex-4,Er)+sun(Sx,y,Sr,GOLD,1.5,.4)+halfball(Ex,y,Er,180,EARTH,'#1d3149')+halfball(Mx,y,Mr,180,edge='#cbd3dc')
    s+=T(12,22,'日食：日－月－地（新月，初一）',NI,14,'start',True)+T(Mx-18,y+5,'月球',NI,13,'end')+T(Ex+8,y+45,'地球',NI,13)+T(Sx,y+5,'太陽','#5a2f00',14,'middle',True)
    s+=T(206,y-38,'半影掃過：日偏食',ND,13)+L(262,y-34,305,y-16,ND,1.2)+T(196,y+52,'本影掃過：日全食',NI,13)+L(252,y+44,312,y+2,NI,1.2)
    # 月食
    y=250; Ex,Mx=248,356; s+=scene(y,Ex,Er,424,424,82)+fade(384,150,36,190)+sun(Sx,y,Sr,GOLD,1.5,.4)+halfball(Ex,y,Er,180,EARTH,'#1d3149')+glow(Mx,y,19,'#c9603a',.5)+C(Mx,y,10,'#c05a37')
    s+=T(12,182,'月食：日－地－月（滿月，十五、十六）',NI,14,'start',True)+T(Ex,y+45,'地球',NI,13)+T(Mx,y+45,'月球走進本影',NI,13)+T(Sx,y+5,'太陽','#5a2f00',14,'middle',True)
    return svg(420,340,s,'日食與月食的排列',True,24,8,8)
F['eclipse']=(f_eclipse,'日食時月影很小，只掃過地表一小塊；月食時整個夜半球都看得到月球變暗。（未依比例）')

# ------------------------------------------------------------------ 14 行星的位置
def f_config():
    cx,cy=210,176; Re,Rv,Ro=96,69,152; Ex,Ey=cx,cy+Re; d=sqrt(Re*Re-Rv*Rv); a=asin(Rv/Re); el=(Ex-d*sin(a),Ey-d*cos(a)); wl=(Ex+d*sin(a),el[1]); q=sqrt(Ro*Ro-Re*Re)
    s=sun(cx,cy,12)+C(cx,cy,Ro,'none',INK2,1.4)+C(cx,cy,Re,'none',BLUE,1.6)+C(cx,cy,Rv,'none',SUN,1.8)+L(Ex,Ey,cx,cy-Ro,INK2,1.2,DASH)+L(Ex-q,Ey,Ex+q,Ey,INK2,1.2,DASH)+L(Ex,Ey,*el,SUN,1.8)+L(Ex,Ey,*wl,SUN,1.8)
    for p,l,lx,ly,an in ((el,'東大距',122,242,'end'),(wl,'西大距',298,242,'start'),((cx,cy-Rv),'上合',cx+11,cy-Rv-5,'start'),((cx,cy+Rv),'下合',cx+10,cy+Rv-16,'start')):
        if '大' in l: s+=L(p[0],p[1],lx+(3 if an=='end' else -3),ly-6,INK2,1)
        s+=C(*p,6,SUN,PAPER,1.6)+T(lx,ly,l,INK,13,an,True)
    for p,l,dx,dy,an in (((cx,cy+Ro),'衝',13,17,'start'),((cx,cy-Ro),'合',12,-4,'start'),((Ex-q,Ey),'東方照',-11,5,'end'),((Ex+q,Ey),'西方照',11,5,'start')): s+=C(*p,6.5,PATH,PAPER,1.6)+T(p[0]+dx,p[1]+dy,l,INK,14,an,True)
    s+=C(Ex,Ey,9,BLUE,PAPER,1.6)+T(Ex+13,Ey+23,'地球',INK,14,'start',True)+PA(arc(cx,cy,Rv,118,146),PATH,2.4)
    s+=T(6,40,'東側',AXIS,16,'start',True)+T(6,59,'日落後看得到',INK2,13,'start')+T(414,40,'西側',AXIS,16,'end',True)+T(414,59,'日出前看得到',INK2,13,'end')
    s+=C(14,366,6,SUN)+T(26,371,'內行星（金星、水星）',INK,13,'start')+C(206,366,6,PATH)+T(218,371,'外行星（火、木、土星等）',INK,13,'start')
    return svg(420,382,s,'行星與太陽、地球的相對位置名稱')
F['config']=(f_config,'從北極上空俯視，行星都逆時針公轉。站在地球面向太陽，左手邊是太陽的東側、右手邊是西側。')

def f_venusq():
    cx,cy,Re,Rv=210,150,112,80; Ex,Ey=cx,cy+Re; s=C(cx,cy,Re,'none',BLUE,1.6)+C(cx,cy,Rv,'none',SUN,1.8)+sun(cx,cy,12); d=sqrt(Re*Re-Rv*Rv); a=asin(Rv/Re)
    for k,(x,y),dx,dy in (('甲',(cx,cy-Rv),0,-14),('乙',(Ex-d*sin(a),Ey-d*cos(a)),-19,2),('丙',(cx,cy+Rv),0,-14),('丁',(Ex+d*sin(a),Ey-d*cos(a)),19,2)):
        s+=halfball(x,y,9,DG(atan2(-(cy-y),cx-x)),VLIT,VDARK,INK,1.2)+T(x+dx,y+dy,k,INK,17,'middle',True)
    s+=C(Ex,Ey,9,BLUE,PAPER,1.6)+T(Ex+16,Ey+13,'地球',INK,14,'start',True)+PA(arc(cx,cy,Re,150,172),BLUE,2.4)+T(64,62,'公轉方向',BLUE,13,'middle',True)+T(cx+21,cy+5,'太陽',INK,13,'start')
    return svg(420,284,s,'題圖：金星在軌道上的四個位置')
F['venusq']=(f_venusq,'')

# ------------------------------------------------------------------ 15 月掩金星
def f_occult():
    k=110; Ex,Ey=190,292; Sx,Sy=190,292-k; el=R(35.5); d=1.24*k; Vx,Vy=Ex-d*sin(el),Ey-d*cos(el); m=46; Mx,My=Ex-m*sin(el),Ey-m*cos(el)
    s=C(Sx,Sy,k,'none',NBLUE,1.4,o=.6)+C(Sx,Sy,.72*k,'none',GOLD,1.4,o=.6)+sun(Sx,Sy,13,GOLD)+L(Ex,Ey,Vx,Vy,NI,1.4,DASH)+L(Ex,Ey,Sx,Sy+18,GOLD,1.4,DASH)
    s+=halfball(Mx,My,7,DG(atan2(-(Sy-My),Sx-Mx)),edge='#cbd3dc')+halfball(Vx,Vy,9,DG(atan2(-(Sy-Vy),Sx-Vx)),VLIT,VDARK,VLIT)
    s+=C(Ex,Ey,10,EARTH)+P(arc(Ex,Ey,64,90,125.5),NPATH,2.4)+T(Ex-15,Ey-72,'36°',NPATH,14,'middle',True)
    s+=T(Ex+17,Ey+5,'地球',NI,14,'start',True)+T(Mx-14,My+10,'月球',NI,14,'end',True)+T(Vx+15,Vy-7,'金星',NI,14,'start',True)+T(Sx+23,Sy+5,'太陽',NI,14,'start',True)
    s+=T(364,28,'從地球看',ND,13)+moon(364,62,20,36,edge=NL)+T(364,103,'月球：眉月',NI,14,'middle',True)+T(364,122,'約 10% 亮',ND,13)
    s+=moon(364,168,13,126,VDARK,VLIT)+T(364,202,'金星：盈凸',NI,14,'middle',True)+T(364,221,'約 80% 亮',ND,13)
    return svg(420,318,s,'2023 年 3 月 24 日月掩金星時的俯視圖',True,50,21)
F['occult']=(f_occult,'2023/3/24 的俯視圖（地球、金星、太陽依比例，月球離地球的距離已放大）。兩者方向相同，相位卻不同。')

# ------------------------------------------------------------------ 16 亮度與距離
def f_invsq():
    ox,oy=28,94; s=''
    d,f=grad([(0,GOLD,.42),(.5,GOLD,.16),(1,GOLD,.05)],extra=f' gradientUnits="userSpaceOnUse" x1="{ox}" y1="0" x2="372" y2="0"'); s+=d+P([(ox,oy),(333,oy-49),(371,oy+49)],None,0,f,close=True)
    for k,X,o in ((1,110,.9),(2,214,.42),(3,352,.2)):
        h=20*k; x0,x1=X-h*.32,X+h*.32; y0,y1=oy-h*.62,oy+h*.62; dy=h*.2; quad=[(x0,y0-dy),(x1,y0+dy),(x1,y1+dy),(x0,y1-dy)]
        s+=P(quad,None,0,NIGHT,close=True)+P(quad,None,0,GOLD,close=True,o=o)+P(quad,NI,1.5,close=True)
        for j in range(1,k): t=j/k; s+=L(x0+(x1-x0)*t,y0-dy+2*dy*t,x0+(x1-x0)*t,y1-dy+2*dy*t,NI,1.1)+L(x0,y0-dy+(y1-y0)*t,x1,y0+dy+(y1-y0)*t,NI,1.1)
        s+=T(X,178,f'距離 {k}',NI,14)
    s+=star(ox,oy,15,GOLD,'#fff')+T(110,46,'1 倍',GOLD,15,'middle',True)+T(214,46,'1/4 倍',GOLD,15,'middle',True)+T(352,26,'1/9 倍',GOLD,15,'middle',True)
    return svg(420,194,s,'亮度與距離平方成反比',True,26,31)
F['invsq']=(f_invsq,'同樣多的光，距離 3 倍時要鋪滿 9 格，所以每一格只剩 1/9。')

def f_tenpc():
    x=lambda ly:396-(math.log10(ly/3.26)+0.6)*118; X10=x(32.6); s=L(X10,32,X10,240,NAXIS,2,DASH)+T(X10,22,'10 秒差距（32.6 光年）',NAXIS,14,'middle',True)
    for i,(nm,ly,c,r,m,M) in enumerate((('天津四',1400,'#eef3fa',9,1.3,-7.2),('參宿四',643,'#ff8f66',11,.4,-6.1),('織女星',25,'#dbe7ff',11,0,.6),('天狼星',8.6,'#cfe0ff',13,-1.5,1.4))):
        y=62+i*46; X=x(ly); far=X<X10; k=1 if far else -1; s+=A(X+11*k,y,X10-9*k,y,GOLD,2)+star(X,y,r,c)+C(X10,y,4.2,NIGHT,c,1.8)
        s+=T(max(14,X-4) if far else X10+16,y-13,f'{nm}　{ly} 光年',NI,13,'start',True)+T(X10+16 if far else 14,y+5,f'm {m:g}，M {M:g}'.replace('-','−'),ND,13,'start')
    s+=T(406,256,'地球在右邊',ND,13,'end')+T(14,256,'距離每格 10 倍',ND,13,'start')
    return svg(420,270,s,'把恆星搬到 10 秒差距來比較發光能力',True,30,17,8)
F['tenpc']=(f_tenpc,'絕對星等 M 就是「搬到 32.6 光年」時看到的星等。從遠處搬近會變亮（M 比 m 小），從近處推遠會變暗（M 比 m 大）。')

# ------------------------------------------------------------------ 17 溫度與顏色
def planck(l_nm,Tm):
    l=l_nm*1e-9; return 1/(l**5*(math.exp(1.4388e-2/(l*Tm))-1))
def f_blackbody():
    X=lambda l:40+l*360/2000; top=planck(2.898e6/8000,8000); Y=lambda v:208-v/top*168; d,f=rainbow(400,700,.4); s=d+box(X(400),28,X(700)-X(400),180,f)+T(X(550),20,'可見光',INK2,13)
    for Tm,c in ((8000,BLUE),(6000,ECL),(4000,PATH)):
        pk=2.898e6/Tm; s+=L(X(pk),Y(planck(pk,Tm)),X(pk),208,c,1.4,DOTS)+P([(X(l),Y(planck(l,Tm))) for l in range(110,2001,15)],c,2.6)+C(X(pk),Y(planck(pk,Tm)),4.8,c,PAPER,1.4)
    s+=T(X(730),62,'8000 K　偏藍、總能量最多',BLUE,13,'start',True)+T(X(900),128,'6000 K　黃（太陽）',ECL,13,'start',True)+T(X(1100),166,'4000 K　偏紅、',PATH,13,'start',True)+T(X(1100)+51,183,'總能量最少',PATH,13,'start',True)
    s+=L(40,208,404,208,INK,1.4)+T(16,120,'輻射強度',INK2,13,'middle',extra=' transform="rotate(-90 16 120)"')
    for l in (0,400,700,1000,1500,2000): s+=L(X(l),208,X(l),213,INK,1.2)+T(X(l),228,str(l),INK2,13)
    return svg(420,254,s+T(222,247,'波長（nm）',INK2,13),'不同溫度的黑體輻射曲線')
F['blackbody']=(f_blackbody,'三種溫度的黑體輻射曲線（依普朗克公式計算）。高溫的曲線在每個波長都比較高，峰值也往短波移。')

# ------------------------------------------------------------------ 18 紅移與哈伯定律
H_LINES=(410,434,486,656); at_nm=lambda l,x=12,w=396:x+(l-390)/330*w
def spec(x,y,w,h,lines,shift=1.0,emis=False):
    """一條光譜（390～720 奈米）。emis：發射光譜，黑底亮線；否則是連續光譜上的暗線"""
    if emis: s=box(x,y,w,h,NIGHT,3); col={410:'#8a63e8',434:'#5f78ff',486:'#2fc6de',656:'#ff5a45'}
    else: d,f=rainbow(); s=d+box(x,y,w,h,f,3)
    for l in lines:
        X=at_nm(l*shift,x,w)
        if x<X<x+w: s+=f'<path d="M{n(X)} {n(y)}v{n(h)}" stroke="{col[l] if emis else NIGHT}" stroke-width="2.6"/>'
    return s
def f_redshift():
    s=''
    for i,(a,z,b) in enumerate((('實驗室裡的氫',1.0,'靜止'),('較近的星系',1.035,'紅移小'),('較遠的星系',1.085,'紅移大，退得快'))): y=28+i*60; s+=T(12,y-8,a,INK,14,'start',True)+T(408,y-8,b,INK2,13,'end')+spec(12,y,396,26,H_LINES,z)
    for l in (486,656):
        s+=L(at_nm(l),58,at_nm(l*1.035),84,PATH,1.8,DOTS)
        if l<656: s+=L(at_nm(l*1.035),118,at_nm(l*1.085),144,PATH,1.8,DOTS)
    return svg(420,202,s+T(12,193,'短波（藍）',INK2,13,'start')+T(408,193,'長波（紅）',INK2,13,'end'),'光譜紅移示意')
F['redshift']=(f_redshift,'同一組吸收線，愈遠的星系整組往長波（紅端）移得愈多。看的是「線的位置」，不是整體變紅。')

def f_hubble():
    X=lambda d:56+d*340/200; Y=lambda v:206-v*172/14000; s=''
    for v in (4000,8000,12000): s+=T(49,Y(v)+5,str(v),INK2,13,'end')+L(56,Y(v),404,Y(v),RULE,1)
    for d in (0,50,100,150,200): s+=T(X(d),225,str(d),INK2,13)+L(X(d),206,X(d),211,INK,1.2)
    s+=L(56,206,404,206,INK,1.4)+L(56,206,56,26,INK,1.4)
    for h,c,e in ((100,PATH,136),(70,ECL,196),(50,BLUE,200)): s+=L(X(0),Y(0),X(e),Y(h*e),c,2.6)
    s+=T(X(118),Y(13250),'H₀＝100',PATH,14,'end',True)+T(X(160),Y(13250),'H₀＝70',ECL,14,'middle',True)+T(X(172),Y(6150),'H₀＝50',BLUE,14,'middle',True)
    s+=T(228,245,'距離 D（Mpc）',INK2,13)+T(56,16,'遠離速度 V（km/s）',INK2,13,'start')+T(X(76),Y(1300),'斜率愈大，宇宙年齡愈小',INK,13,'start',True)
    return svg(420,252,s,'哈伯定律的速度距離關係')
F['hubble']=(f_hubble,'哈伯定律 V＝H₀×D，斜率就是哈伯常數。目前測得的值約 70 km/s/Mpc。')

# ------------------------------------------------------------------ 19 三種光譜
def f_spectra3():
    s=''
    for i,(a,b,l,e) in enumerate((('連續光譜','高溫熾熱的光源直接看',(),False),('吸收光譜','光穿過較冷的氣體，特定顏色被吃掉',H_LINES,False),('發射光譜','只看發光的稀薄氣體，剩幾條亮線',H_LINES,True))):
        y=(30,94,172)[i]; s+=spec(12,y,396,28,l,1,e)+T(12,y-9,a,INK,14,'start',True)+T(80,y-9,b,INK2,13,'start')
    for l in H_LINES: s+=L(at_nm(l),126,at_nm(l),140,INK2,1.4)
    return svg(420,204,s,'三種光譜')
F['spectra3']=(f_spectra3,'以氫為例，暗線和亮線的位置完全對齊，因為是同一組能階差。看線的位置就能知道元素。')

# ------------------------------------------------------------------ 20 宇宙的時間軸
def f_timeline():
    X=lambda g:30+g*358/13.8; y=70; d,f=grad([(0,'#ffb547'),(.1,SUN),(.45,INK2),(1,INK2)],extra=f' gradientUnits="userSpaceOnUse" x1="{X(0)}" y1="0" x2="{X(13.8)}" y2="0"')
    s=glow(X(0),y,34,SUN,.75)+d+box(X(0),y-1.5,X(13.8)-X(0),3,f)+head(406,y,0,INK2,11)
    for g,t,u,c,x,a in ((0,'大霹靂','138 億年前',PATH,18,'start'),(9.2,'太陽系形成','46 億年前',AXIS,X(9.2),'middle'),(13.8,'現在','約 3 K',INK,410,'end')): s+=C(X(g),y,6.5,c,PAPER,1.6)+T(x,y-35,t,c,14,a,True)+T(x,y-18,u,INK2,13,a)
    x=X(.12)+6; s+=C(x,y,5,SUN,PAPER,1.6)+P([(x,y+8),(x,y+30),(x+14,y+30)],INK2,1.3)
    s+=T(x+20,y+35,'38 萬年：約 3000 K，光開始能直線前進',INK,14,'start',True)+T(x+20,y+55,'這批光被膨脹拉長約 1100 倍，就是今天的微波背景輻射',INK2,13,'start')
    return svg(420,136,s,'宇宙演化時間軸')
F['timeline']=(f_timeline,'宇宙的時間軸（依比例）。背景輻射是 38 萬歲時發出的光，在圖上幾乎貼著大霹靂。')
