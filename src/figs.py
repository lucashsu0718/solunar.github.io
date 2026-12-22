# -*- coding: utf-8 -*-
"""觀念圖。全部用幾何或物理公式算出來，再畫成 SVG。寬度固定 420，手機上字才夠大。"""
import math, random
from math import sin, cos, tan, asin, acos, atan2, sqrt, pi, radians as R, degrees as DG

INK='var(--ink)'; INK2='var(--ink2)'; RULE='var(--rule)'; PAPER='var(--paper)'
SUN='var(--sun)'; PATH='var(--path)'; AXIS='var(--axis)'; GROUND='var(--ground)'; EQ='var(--eq)'; BLUE='var(--blue)'
NI='#eef1ff'; ND='#a9b4e0'; NIGHT='#172048'; NIGHT2='#2b377a'
F={}
_uid=[0]
def uid(p='g'):
    _uid[0]+=1; return f'{p}{_uid[0]}'
def n(v):
    s=f'{v:.1f}'; return s[:-2] if s.endswith('.0') else s
def svg(w,h,body,label,night=False):
    bg=f'<rect width="{w}" height="{h}" rx="6" fill="{NIGHT}"/>' if night else ''
    return f'<svg viewBox="0 0 {w} {h}" class="fig{" night" if night else ""}" role="img" aria-label="{label}">{bg}{body}</svg>'
def T(x,y,s,c=INK,sz=14,a='middle',b=False,halo=None,extra=''):
    h=f' stroke="{halo}" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round"' if halo else ''
    return f'<text x="{n(x)}" y="{n(y)}" fill="{c}" font-size="{sz}" text-anchor="{a}"{" font-weight=\"700\"" if b else ""}{h}{extra}>{s}</text>'
def L(x1,y1,x2,y2,c=INK,w=1.5,d=None,o=None):
    return f'<line x1="{n(x1)}" y1="{n(y1)}" x2="{n(x2)}" y2="{n(y2)}" stroke="{c}" stroke-width="{w}"{f" stroke-dasharray=\"{d}\"" if d else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def head(x,y,ang,c,s=8):
    a=ang; p=[(x,y),(x-s*cos(a-0.42),y-s*sin(a-0.42)),(x-s*cos(a+0.42),y-s*sin(a+0.42))]
    return f'<polygon points="{" ".join(f"{n(u)},{n(v)}" for u,v in p)}" fill="{c}"/>'
def A(x1,y1,x2,y2,c=INK,w=1.8,d=None,s=8):
    a=atan2(y2-y1,x2-x1); return L(x1,y1,x2-s*.7*cos(a),y2-s*.7*sin(a),c,w,d)+head(x2,y2,a,c,s)
def C(x,y,r,f='none',s=None,w=1.5,d=None,o=None):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{f}"{f" stroke=\"{s}\" stroke-width=\"{w}\"" if s else ""}{f" stroke-dasharray=\"{d}\"" if d else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def P(pts,c=INK,w=1.8,f='none',d=None,close=False,o=None,cap='round'):
    q='M'+'L'.join(f'{n(x)} {n(y)}' for x,y in pts)+('Z' if close else '')
    st=f' stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round"' if c else ''
    return f'<path d="{q}" fill="{f}"{st}{f" stroke-dasharray=\"{d}\"" if d else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def PA(pts,c=INK,w=1.8,d=None,s=8):
    (x1,y1),(x2,y2)=pts[-2],pts[-1]
    i=len(pts)-2
    while i>0 and math.hypot(pts[i][0]-x2,pts[i][1]-y2)<s*.6: i-=1
    a=atan2(y2-pts[i][1],x2-pts[i][0]); return P(pts,c,w,d=d,cap='butt' if d else 'round')+head(x2+1.5*cos(a),y2+1.5*sin(a),a,c,s)
def arc(cx,cy,r,a0,a1,k=40):
    """angles in degrees, counter-clockwise from +x, y up"""
    return [(cx+r*cos(R(a0+(a1-a0)*i/k)),cy-r*sin(R(a0+(a1-a0)*i/k))) for i in range(k+1)]
def sun(x,y,r=14,rays=True):
    s=C(x,y,r,SUN)
    if rays:
        for i in range(12):
            a=i*pi/6; s+=L(x+(r+3)*cos(a),y+(r+3)*sin(a),x+(r+7)*cos(a),y+(r+7)*sin(a),SUN,2)
    return s
def star(x,y,r=6,c='#ffd95a'):
    p=[]
    for i in range(10):
        a=-pi/2+i*pi/5; q=r if i%2==0 else r*.45; p.append((x+q*cos(a),y+q*sin(a)))
    return f'<polygon points="{" ".join(f"{n(u)},{n(v)}" for u,v in p)}" fill="{c}"/>'
def stars(w,h,k,seed,o=.55):
    rn=random.Random(seed); return ''.join(C(rn.uniform(4,w-4),rn.uniform(4,h-4),rn.choice([.5,.7,.9]),'#fff',o=o) for _ in range(k))
def person(x,y,ang,c=PATH,s=1.0):
    """little figure standing at x,y with the head toward ang (deg ccw from +x)"""
    a=R(ang); ux,uy=cos(a),-sin(a); px,py=-uy,ux
    q=lambda u,v:(x+s*(u*ux+v*px),y+s*(u*uy+v*py))
    f=lambda p1,p2:L(*p1,*p2,c,2.4*s)
    hx,hy=q(17,0)
    return f(q(0,-3.2),q(6,0))+f(q(0,3.2),q(6,0))+f(q(6,0),q(12.5,0))+f(q(9.5,-4.5),q(9.5,4.5))+C(hx,hy,3.6*s,c)
def moon(x,y,r,e,dark='#3a4470',lit='#f4f1e0',rot=0,edge=None):
    """phase as seen from the northern hemisphere, north up. e = elongation 0..360 (0 new, 90 first quarter)"""
    e%=360; k=cos(R(e)); wax=e<180
    # lit limb on the right for waxing. terminator is a half ellipse with x-radius r*|k|
    sg=1 if wax else -1
    s=C(x,y,r,dark)
    if 4<e<356:
        top=(x,y-r); bot=(x,y+r)
        rx=r*abs(k)
        # outer limb arc, then terminator back to top
        o_sw=1 if wax else 0
        t_sw=(0 if k>0 else 1) if wax else (1 if k>0 else 0)
        s+=f'<path d="M{n(top[0])} {n(top[1])}A{n(r)} {n(r)} 0 0 {o_sw} {n(bot[0])} {n(bot[1])}A{n(rx)} {n(r)} 0 0 {t_sw} {n(top[0])} {n(top[1])}Z" fill="{lit}"/>'
    if edge: s+=C(x,y,r,'none',edge,1)
    return f'<g transform="rotate({n(rot)} {n(x)} {n(y)})">{s}</g>' if rot else s
def halfball(x,y,r,litdir=0,lit='#f4f1e0',dark='#3a4470',edge=None):
    """top-down ball, lit half toward litdir (deg ccw)"""
    a=R(litdir); p1=(x+r*cos(a+pi/2),y-r*sin(a+pi/2)); p2=(x+r*cos(a-pi/2),y-r*sin(a-pi/2))
    return C(x,y,r,dark)+f'<path d="M{n(p1[0])} {n(p1[1])}A{n(r)} {n(r)} 0 0 1 {n(p2[0])} {n(p2[1])}Z" fill="{lit}"/>'+(C(x,y,r,'none',edge,1) if edge else '')

# ------------------------------------------------------------------ 1 scale of the solar system
def f_scale():
    x=lambda au:24+(math.log10(au)+1)*372/7
    y=104; s=L(18,y,404,y,INK,1.5)
    for p in range(0,6):
        X=x(10**p); s+=L(X,y+8,X,y+14,INK2,1)+T(X,y+27,['1 AU','10','100','1000','1 萬','10 萬'][p],INK2,11.5)
    def band(a,b,c,o=1): return f'<rect x="{n(x(a))}" y="{y-8}" width="{n(x(b)-x(a))}" height="16" fill="{c}" opacity="{o}"/>'
    s+=band(.39,1.52,BLUE)+band(2.1,3.3,GROUND)+band(5.2,30,PATH)+band(30,50,EQ)
    g=uid(); s+=f'<defs><linearGradient id="{g}"><stop offset="0" stop-color="{BLUE}" stop-opacity=".1"/><stop offset=".45" stop-color="{BLUE}" stop-opacity=".55"/><stop offset="1" stop-color="{BLUE}" stop-opacity=".3"/></linearGradient></defs><rect x="{n(x(2000))}" y="{y-8}" width="{n(x(1e5)-x(2000))}" height="16" fill="url(#{g})"/>'
    s+=L(x(120),y-14,x(120),y+8,SUN,2.5)
    def up(X,t,ty,c,tx=None,a='middle'): return L(X,y-10,X,ty+5,c,1.2)+T(tx if tx is not None else X,ty,t,INK,13.5,a,True)
    def dn(X,t,ty,c): return L(X,y+10,X,ty-13,c,1.2)+T(X,ty,t,INK,13.5,'middle',True)
    s+=up(x(.78),'類地行星',72,BLUE)+up(x(12.5),'類木行星',72,PATH)+up(x(120),'太陽風邊界',48,SUN,x(120)-10,'start')
    s+=dn(x(2.63),'小行星帶',158,GROUND)+dn(x(38.7),'古柏帶',158,EQ)+dn(x(3.2e4),'歐特雲',158,BLUE)
    s+=star(x(2.72e5),y,9,SUN)+L(x(2.72e5),y-12,x(2.72e5),77,SUN,1.2)+T(402,72,'最近的恆星',INK,13.5,'end',True)
    s+=T(402,48,'4.3 光年',INK2,12,'end')
    s+=T(x(1),188,'光走 500 秒',INK2,12)+T(x(1e5),188,'光走 1.6 年',INK2,12)
    return svg(420,200,s,'太陽系的距離尺度，橫軸每格 10 倍')
F['scale']=(f_scale,'從太陽往外的距離尺度。橫軸每往右一格，距離就變成 10 倍；所有行星只占了最左邊一小段。')

def f_parallax():
    sx,sy=210,246; nx,ny=210,118; e1,e2=(92,246),(328,246); s=''
    s+=f'<ellipse cx="{sx}" cy="{sy}" rx="118" ry="22" fill="none" stroke="{BLUE}" stroke-width="1.6"/>'
    def ext(e,t): return (e[0]+(nx-e[0])*t,e[1]+(ny-e[1])*t)
    a=ext(e1,1.66); b=ext(e2,1.66)
    s+=L(*e1,*a,INK2,1.3)+L(*e2,*b,INK2,1.3)+L(sx,sy,nx,ny,INK,1.3,'5 4')
    rn=random.Random(5)
    for i in range(20): s+=C(rn.uniform(60,360),rn.uniform(14,52),1.5,INK2)
    s+=star(*a,7,PATH)+star(*b,7,PATH)
    s+=T(a[0]+10,a[1]+5,'一月看到的位置',INK,13,'start',halo=PAPER)+T(b[0]-10,b[1]+5,'七月看到的位置',INK,13,'end',halo=PAPER)
    s+=star(nx,ny,9,SUN)+T(nx+16,ny+5,'鄰近的恆星',INK,13.5,'start',True)
    ang=DG(atan2(sy-ny,sx-e1[0]))
    s+=P(arc(nx,ny,38,-90,-90-(90-ang)),PATH,2)+T(nx-15,ny+58,'p',PATH,18,'middle',True)
    s+=sun(sx,sy,11)+C(*e1,8,BLUE)+C(*e2,8,BLUE)+T(e1[0],e1[1]+30,'一月的地球',INK,13)+T(e2[0],e2[1]+30,'七月的地球',INK,13)
    s+=A(sx-16,sy+34,e1[0]+2,sy+34,INK,0) if False else ''
    s+=T(151,sy-6,'1 AU',INK,13.5,'middle',True,PAPER)+T(sx+8,190,'距離 d',INK2,13,'start')
    return svg(420,286,s,'三角視差示意圖')
F['parallax']=(f_parallax,'視差角 p 以 1 AU 為底邊。半年內看到的總位移是 2p，不是 p。')

def f_magneto():
    W,H=420,236; ex,ey=196,118; u=11.5; s=stars(W,H,40,2,.35)
    g=uid(); s+=f'<defs><radialGradient id="{g}" cx="0" cy=".5" r="1"><stop offset="0" stop-color="#ffb52e"/><stop offset="1" stop-color="#e8622a" stop-opacity="0"/></radialGradient></defs><rect x="0" y="0" width="120" height="{H}" fill="url(#{g})" opacity=".55"/>'
    s+=f'<path d="M0 34A92 92 0 0 1 0 202Z" fill="#ffb52e"/>'
    def warp(x,y,Lv):
        if x<0: x=-7.2*(1-math.exp(x/7.2))*1.0
        else: x=x*(1+(Lv/5.2)**2*.75)
        y=y*(1.0 if x<0 else 1+.02*Lv); return ex+x*u,ey-y*u
    for Lv in (2,3.1,4.6,6.6,9):
        lm=acos(sqrt(1/Lv))
        for sg in (-1,1):
            pts=[]
            for i in range(61):
                la=-lm+2*lm*i/60; r=Lv*cos(la)**2
                X,Y=warp(sg*r*cos(la),r*sin(la),Lv); pts.append((min(X,W+30),Y))
            s+=P(pts,'#6fb7ff',1.4,o=.9)
    # magnetopause
    mp=[(ex-6.6*u+ (t*t)*2.35,ey-t*13.2) for t in [i/6 for i in range(-46,47)]]
    mp=[p for p in mp if -20<p[1]<H+20 and p[0]<W+20]
    s+=P(mp,'#9fd3ff',1.6,d='5 4',o=.8)
    for y0,gap in ((14,8),(32,20),(52,33)):
        for sg in (-1,1):
            pts=[]
            for X in range(48,300,3):
                g=sqrt(max(0,X-108)/.0135)*.98+gap if X>108 else 0
                dy=(y0**5+g**5)**.2; Y=ey+sg*dy
                if 7<Y<H-7: pts.append((X,Y))
            s+=PA(pts,'#ff9a4d',1.7,s=8)
    s+=C(ex,ey,u*.98,'#2f8f7f')+C(ex,ey,u*.98,'none','#d8fff6',1)
    s+=T(8,122,'太陽','#5a2500',14,'start',True)+T(56,ey+5,'太陽風','#ffd2a8',13,'start',True,NIGHT)
    s+=T(328,30,'向陽面被壓扁、背陽面被拉長',NI,13,'middle',True,NIGHT)
    s+=T(ex+2,ey+30,'地球',NI,12.5,'middle',False,NIGHT)
    return svg(W,H,s,'地球磁層示意圖',True)
F['magneto']=(f_magneto,'太陽風把磁層壓成「前扁後長」。藍線是磁力線，橘色箭頭是帶電粒子被磁層撥開的路徑。')

def f_window():
    x=lambda l:34+(l+10)*362/12; y0,y1=176,44; y=lambda p:y0-(y0-y1)*p/100
    pts=[(-10,100),(-6.56,100),(-6.5,62),(-6.42,18),(-6.3,10),(-6.15,10),(-6.02,24),(-5.92,62),(-5.8,30),(-5.72,72),(-5.65,34),(-5.5,92),(-5.4,48),(-5.3,96),(-5.12,86),(-5.0,38),(-4.9,44),(-4.8,86),(-4.68,100),(-3.3,100),(-3,82),(-2.55,46),(-2.1,8),(-1.6,2),(1.0,2),(1.22,40),(1.4,100),(2,100)]
    s=P([(x(-10),y0)]+[(x(a),y(b)) for a,b in pts]+[(x(2),y0)],None,0,'var(--soft)',close=True)
    s+=P([(x(a),y(b)) for a,b in pts],BLUE,2)
    g=uid(); s=f'<defs><linearGradient id="{g}"><stop offset="0" stop-color="#6a3fd0"/><stop offset=".25" stop-color="#2f6fe0"/><stop offset=".5" stop-color="#2fa84f"/><stop offset=".72" stop-color="#f2c40f"/><stop offset="1" stop-color="#d8321f"/></linearGradient></defs>'+s
    s+=f'<rect x="{n(x(-6.4))}" y="{n(y(94))}" width="{n(x(-6.15)-x(-6.4))}" height="{n(y(10)-y(94))}" fill="url(#{g})"/>'
    s+=L(x(-10),y0,x(2),y0,INK,1.4)+L(x(-10),y0,x(-10),y1-8,INK,1.4)
    s+=T(8,y1-16,'大氣吸收率',INK2,12,'start')+T(30,y1+5,'100%',INK2,10.5,'end')+T(30,y0+1,'0',INK2,10.5,'end')
    for l,t in ((-10,'0.1 nm'),(-8,'10 nm'),(-6,'1 μm'),(-4,'0.1 mm'),(-2,'1 cm'),(0,'1 m'),(2,'100 m')):
        s+=L(x(l),y0,x(l),y0+5,INK,1)+T(x(l),y0+17,t,INK2,10.5)
    for a,b,t in ((-10,-8,'γ、X 射線'),(-8,-6.4,'紫外線'),(-6.05,-3.2,'紅外線'),(-3.1,-.6,'微波'),(-.6,2,'無線電波')):
        s+=T((x(a)+x(b))/2,y0+38,t,INK,12.5)
    s+=T(x(-6.28),y1-6,'可見光窗',PATH,13.5,'middle',True)+T(x(-.35),y1+66,'無線電窗',PATH,13.5,'middle',True)+T(x(-5.35),y1-22,'',INK2,11)
    s+=T(x(-.35),y1+84,'幾乎完全透明',INK2,12)
    return svg(420,222,s,'大氣對各波段電磁波的吸收率')
F['window']=(f_window,'只有可見光、無線電波（和一小部分紅外線、微波）能穿過大氣到達地面，這些缺口叫「大氣窗」。')

def f_classify():
    s=''; bx=126
    def q(y,t): return f'<rect x="{bx-112}" y="{y}" width="224" height="38" rx="3" fill="none" stroke="{INK}" stroke-width="1.5"/>'+T(bx,y+24,t,INK,14,'middle',True)
    def out(y,t,ex): return A(bx+112,y+19,bx+152,y+19,PATH,1.8)+T(bx+130,y+12,'否',PATH,13,'middle',True)+T(bx+158,y+17,t,INK,14.5,'start',True)+T(bx+158,y+35,ex,INK2,12,'start')
    def yes(y): return A(bx,y+38,bx,y+68,AXIS,1.8)+T(bx+12,y+58,'是',AXIS,13,'start',True)
    s+=q(8,'繞著太陽公轉？')+out(8,'衛星','繞著行星轉')+yes(8)
    s+=q(78,'自己的重力拉成球形？')+out(78,'太陽系小天體','小行星、彗星')+yes(78)
    s+=q(148,'清空軌道附近的小天體？')+out(148,'矮行星','冥王星、穀神星')+yes(148)
    s+=T(bx,236,'行星',AXIS,17,'middle',True)
    return svg(420,248,s,'太陽系天體分類流程')
F['classify']=(f_classify,'三個問題依序問下去就能分類。冥王星卡在第三題，所以是矮行星。')

def comet_geom(cx,cy,a,b,mir,Es,tl,s0=''):
    c=sqrt(a*a-b*b); m=-1 if mir else 1; sx=cx-m*c; sy=cy; s=''
    pos=lambda E:(cx-m*a*cos(E),cy+b*sin(E)); vel=lambda E:(m*a*sin(E),b*cos(E))
    s+=f'<ellipse cx="{cx}" cy="{cy}" rx="{a}" ry="{b}" fill="none" stroke="#8b97cf" stroke-width="1.4"/>'
    pts=[]
    for d in Es:
        E=R(d); x,y=pos(E); r=math.hypot(x-sx,y-sy); ax,ay=(x-sx)/r,(y-sy)/r; vx,vy=vel(E); v=math.hypot(vx,vy); vx/=v; vy/=v
        ln=min(tl,tl*46/r)
        if ln<9: s+=C(x,y,3,'#cfd6f5'); pts.append((x,y,ax,ay,ln)); continue
        ex,ey=x+ln*ax,y+ln*ay; px,py=-ay,ax
        # dust tail: wide, curved to the trailing side
        q1=(x+.55*ln*ax-.10*ln*vx,y+.55*ln*ay-.10*ln*vy); e1=(x+ln*(.86*ax-.34*vx),y+ln*(.86*ay-.34*vy)); e2=(x+ln*(.66*ax-.62*vx),y+ln*(.66*ay-.62*vy)); q2=(x+.42*ln*ax-.22*ln*vx,y+.42*ln*ay-.22*ln*vy)
        s+=f'<path d="M{n(x)} {n(y)}Q{n(q1[0])} {n(q1[1])} {n(e1[0])} {n(e1[1])}L{n(e2[0])} {n(e2[1])}Q{n(q2[0])} {n(q2[1])} {n(x)} {n(y)}Z" fill="#ffe9a8" opacity=".72"/>'
        w=ln*.045+1; s+=f'<path d="M{n(x)} {n(y)}L{n(ex+w*px)} {n(ey+w*py)}L{n(ex-w*px)} {n(ey-w*py)}Z" fill="#63b8ff"/>'
        s+=C(x,y,3.6,'#fff'); pts.append((x,y,ax,ay,ln))
    return s,(sx,sy),pts
def f_comet():
    g,(sx,sy),p=comet_geom(262,150,148,84,False,[-128,-88,-52,-14,30,66,112],92)
    s=stars(420,300,50,9,.35)+g+sun(sx,sy,13)
    s+=PA([(262-148*cos(R(e)),150+84*sin(R(e))-10) for e in range(-150,-133,2)],'#ffb52e',2.2)+PA([(262-148*cos(R(e)),150+84*sin(R(e))+11) for e in range(134,151,2)],'#ffb52e',2.2)
    s+=T(sx+22,sy+5,'太陽',NI,13.5,'start',True)
    s+=T(278,122,'離子尾','#8fccff',14.5,'middle',True)+T(278,139,'藍、筆直、背離太陽',NI,12.5)
    s+=T(278,168,'塵埃尾','#ffe9a8',14.5,'middle',True)+T(278,185,'黃白、較寬、彎向來時路',NI,12.5)
    s+=T(408,34,'接近中',ND,12.5,'end')+T(408,276,'離開中，尾巴在前面',ND,12.5,'end')
    return svg(420,300,s,'彗星軌道與兩條彗尾的方向',True)
F['comet']=(f_comet,'彗星沿箭頭方向繞日。離子尾永遠背離太陽，所以離開太陽時尾巴反而跑在前面。')
def f_cometq():
    g,(sx,sy),p=comet_geom(168,170,142,80,True,[-140,-104,-72,-44,-10,38,72,104,140],84)
    s=stars(420,304,40,19,.3)+g+C(sx,sy,46,'none','#6fd3a8',1.4)+sun(sx,sy,10)
    s+=T(sx+36,sy+62,'地球軌道','#8fe3bd',12.5,'start')
    top=[(168+142*cos(R(e)),170+80*sin(R(e))-11) for e in range(-128,-111,2)]; s+=PA(top,'#ffb52e',2.2)+T(top[0][0]-9,top[0][1]+2,'X','#ffb52e',16,'middle',True)
    bot=[(168+142*cos(R(e)),170+80*sin(R(e))+12) for e in range(128,111,-2)]; s+=PA(bot,'#ffb52e',2.2)+T(bot[0][0]-9,bot[0][1]+8,'Y','#ffb52e',16,'middle',True)
    x,y,ax,ay,ln=p[3]
    s+=L(x+ln*.92*ax,y+ln*.92*ay,x+ln*.92*ax+34,y+ln*.92*ay-6,NI,1)+T(x+ln*.92*ax+44,y+ln*.92*ay-2,'乙',NI,16,'middle',True)
    E=R(-44); vx,vy=-142*sin(E)*1.0,80*cos(E); v=math.hypot(vx,vy); vx/=v; vy/=v
    dx,dy=x+ln*(.72*ax-.5*vx),y+ln*(.72*ay-.5*vy); s+=L(dx,dy,dx-26,dy-14,NI,1)+T(dx-35,dy-12,'甲',NI,16,'middle',True)
    s+=T(34,174,'遠日點',ND,12.5,'start')
    return svg(420,304,s,'題圖：彗星軌道與甲、乙兩條彗尾',True)
F['cometq']=(f_cometq,'')

def f_galaxy():
    cx,cy,r=140,142,104; s=stars(420,284,36,4,.25)
    s+=C(cx,cy,118,'#24306a',None,o=.75)+C(cx,cy,118,'none','#8b97cf',1.2,'4 4')
    g=uid(); s+=f'<defs><radialGradient id="{g}"><stop offset="0" stop-color="#ffe7a6"/><stop offset=".5" stop-color="#ffb866"/><stop offset="1" stop-color="#8fa4ff" stop-opacity=".55"/></radialGradient></defs>'
    s+=f'<ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="7" fill="url(#{g})"/><ellipse cx="{cx}" cy="{cy}" rx="24" ry="15" fill="#ffe0a0"/>'
    rn=random.Random(12)
    for _ in range(58):
        while True:
            q=abs(rn.gauss(0,48)); a=rn.uniform(0,2*pi)
            x,y=cx+q*cos(a),cy+q*sin(a)
            if q<112 and abs(y-cy)>10: break
        s+=C(x,y,1.7,'#ffd95a')
    sx=cx+r*.52; s+=C(sx,cy,3.6,'#ff5a3c','#fff',1)
    s+=L(sx,cy+5,sx+14,cy+44,NI,1)+T(sx+14,cy+58,'太陽',NI,13,'middle',True,NIGHT)
    s+=T(cx,16,'側視圖',ND,12.5)+T(cx,cy-86,'銀暈：球狀星團','#ffd95a',13.5,'middle',True,'#24306a')
    s+=T(cx-60,cy+30,'銀盤：疏散星團',NI,12.5,'middle',True,'#24306a')+T(cx,cy-22,'核球',NI,12.5,'middle',False,'#24306a')
    s+=L(cx-r,cy+124,cx+r,cy+124,NI,1)+L(cx-r,cy+119,cx-r,cy+129,NI,1)+L(cx+r,cy+119,cx+r,cy+129,NI,1)+T(cx,cy+139,'直徑約 10 萬光年',NI,12.5,'middle',False,NIGHT)
    # top view: barred spiral
    X,Y,Q=336,142,70
    for k in range(2):
        for off,w,o in ((0,7,.5),(.55,5,.35)):
            pts=[]
            for i in range(60):
                th=i/59*4.1; rr=20*math.exp(.305*th)
                if rr>Q: break
                a=th+k*pi+off+.35; pts.append((X+rr*cos(a),Y+rr*sin(a)))
            s+=P(pts,'#9db4ff',w,o=o)
    s+=f'<ellipse cx="{X}" cy="{Y}" rx="24" ry="8" fill="#ffe0a0" transform="rotate(20 {X} {Y})"/>'
    s+=C(X,Y,Q,'none','#8b97cf',1,'3 4'); a=R(118); s+=C(X+.52*Q*cos(a),Y+.52*Q*sin(a),3.4,'#ff5a3c','#fff',1)
    s+=T(X,16,'俯視圖',ND,12.5)+T(X,Y+90,'棒旋星系',NI,13,'middle',True)+T(X,Y+108,'太陽離中心約',ND,12)+T(X,Y+124,'2.6 萬光年',ND,12)
    return svg(420,288,s,'銀河系側視與俯視示意圖',True)
F['galaxy']=(f_galaxy,'銀河系的結構。黃點是球狀星團，像蜂群一樣圍在四周；疏散星團則留在扁平的銀盤上。')

# ------------------------------------------------------------------ 6 top-down clock
def topdown(times=True,q=False):
    cx,cy,r=176,182,70; s=''
    for i in range(5): s+=A(412,cy-88+i*44,362,cy-88+i*44,SUN,2.4,s=9)
    s+=T(386,cy-104,'太陽光',INK,13.5,'middle',True)
    s+=C(cx,cy,r,'var(--day)')+f'<path d="M{cx} {cy-r}A{r} {r} 0 0 0 {cx} {cy+r}Z" fill="{NIGHT}"/>'+C(cx,cy,r,'none',INK,1.4)
    s+=PA(arc(cx,cy,26,200,500),PATH,2.2)+C(cx,cy,3,PATH)+T(cx+1,cy+45,'北極',INK,12,'middle',True,'var(--day)')
    data=[(0,'12 時','正午','甲'),(90,'18 時','黃昏','乙'),(180,'0 時','子夜','丙'),(270,'6 時','清晨','丁')]
    for a,t,nm,qn in data:
        px,py=cx+r*cos(R(a)),cy-r*sin(R(a)); s+=person(px,py,a,PATH,1.25)
        ux,uy=cos(R(a)),-sin(R(a)); ex,ey=cos(R(a+90)),-sin(R(a+90))  # east = ccw tangent
        hx,hy=px+uy*0,py
        # horizon line
        s+=L(px-44*ex,py-44*ey,px+44*ex,py+44*ey,GROUND,2)
        if not q:
            s+=T(px+46*ex+12*ux,py+46*ey+5+12*uy,'東',AXIS,15,'middle',True,PAPER)+T(px-46*ex+12*ux,py-46*ey+5+12*uy,'西',INK2,15,'middle',True,PAPER)
        tx,ty=px+58*ux,py+58*uy
        if q: s+=T(px+38*ux,py+38*uy+6,qn,INK,17,'middle',True,PAPER)
        else:
            if a==0: s+=T(px+30,py-8,t,INK,15,'start',True,PAPER)+T(px+30,py+12,nm,INK2,13,'start',False,PAPER)
            elif a==180: s+=T(px-30,py-8,t,INK,15,'end',True,PAPER)+T(px-30,py+12,nm,INK2,13,'end',False,PAPER)
            elif a==90: s+=T(px,py-34,f'{t}　{nm}',INK,15,'middle',True,PAPER)
            else: s+=T(px,py+48,f'{t}　{nm}',INK,15,'middle',True,PAPER)
    if q:
        s+=A(40,130,40,34,EQ,2.2)+star(40,20,9,EQ)+T(54,54,'恆星 X',INK,13.5,'start',True)+T(54,72,'的方向',INK,13.5,'start',True)
    return s
F['topdown']=(lambda:svg(420,330,topdown(),'從北極上空俯視地球，四個時刻與東西方位'),'從北極上空往下看，地球逆時針自轉。綠線是每個人腳下的地平面，「東」永遠在他逆時針那一側。')
F['topdownq']=(lambda:svg(420,330,topdown(q=True),'題圖：俯視地球上甲乙丙丁四人與恆星 X 的方向'),'')

# ------------------------------------------------------------------ 7 celestial sphere
def sphere(mode='main'):
    cx,cy,r=210,186,142; e=R(17); eps=R(23.5); s=''
    pr=lambda v:(cx+r*v[0],cy-r*(v[2]*cos(e)+v[1]*sin(e)))
    eqv=lambda a:(sin(a),-cos(a),0); ecv=lambda l:(sin(l)*cos(eps),-cos(l),sin(l)*sin(eps))
    s+=C(cx,cy,r,'var(--soft)',INK,1.4)
    pl=[pr(eqv(2*pi*i/90)) for i in range(91)]
    s+=P(pl,None,0,EQ,close=True,o=.10)
    def ring(fn,c,w):
        o=''
        for front in (False,True):
            seg=[]
            for i in range(121):
                a=2*pi*i/120; v=fn(a); f=v[1]<=0.001
                if f==front: seg.append(pr(v))
                else:
                    if len(seg)>1: o+=P(seg,c,w,d=None if front else '5 5',cap='butt')
                    seg=[]
            if len(seg)>1: o+=P(seg,c,w,d=None if front else '5 5',cap='butt')
        return o
    s+=ring(eqv,EQ,2)+ring(ecv,SUN,2.6)
    N,S=pr((0,0,1)),pr((0,0,-1)); s+=L(N[0],N[1]-16,S[0],S[1]+16,AXIS,2)
    s+=C(cx,cy,12,BLUE)+T(cx+17,cy+18,'地球',INK,12.5,'start',False,PAPER)
    pts={k:pr(ecv(R(l))) for k,l in (('sp',0),('su',90),('au',180),('wi',270))}
    if mode=='main':
        s+=T(N[0]+8,N[1]-6,'天北極',AXIS,14,'start',True,PAPER)+T(S[0]+8,S[1]+18,'天南極',AXIS,14,'start',True,PAPER)
        for k in pts: s+=C(*pts[k],5,PATH,'#fff',1.2)
        s+=T(pts['sp'][0]+7,pts['sp'][1]+21,'春分點 (0h, 0°)',INK,13.5,'start',True,PAPER)
        s+=T(pts['au'][0]-6,pts['au'][1]-12,'秋分點 (12h, 0°)',INK,13.5,'middle',True,PAPER)
        s+=T(414,pts['su'][1]-26,'夏至點',INK,13.5,'end',True,PAPER)+T(414,pts['su'][1]-10,'(6h, +23.5°)',INK,13,'end',True,PAPER)
        s+=T(6,pts['wi'][1]+20,'冬至點',INK,13.5,'start',True,PAPER)+T(6,pts['wi'][1]+36,'(18h, −23.5°)',INK,13,'start',True,PAPER)
        q=pr(eqv(R(118))); s+=T(96,cy-34,'天球赤道',EQ,13.5,'middle',True,PAPER)
        s+=T(132,cy+62,'黃道','var(--ecl)',14.5,'middle',True,PAPER)
        z=pr(ecv(R(42))); s+=sun(*z,9)
        s+=PA([pr([1.10*c for c in ecv(R(l))]) for l in range(50,76,3)],PATH,2.2)+T(z[0]+4,z[1]+88,'太陽每天往東約 1°',PATH,13,'middle',True,PAPER)
    else:
        s+=T(N[0]+8,N[1]-6,'天北極',INK,13.5,'start',False,PAPER)
        B,D=pr(eqv(R(90))),pr(eqv(R(270)))
        for k,(p,dx,dy) in {'A':(pts['sp'],4,20),'C':(pts['au'],-2,-10),'E':(pts['su'],14,-4),'F':(pts['wi'],-14,14),'B':(B,12,16),'D':(D,-12,-8)}.items():
            s+=C(*p,4.5,PATH,'#fff',1.2)+T(p[0]+dx,p[1]+dy,k,INK,17,'middle',True,PAPER)
        s+=T(338,cy-22,'天球赤道',EQ,13,'middle',True,PAPER)+T(112,cy+52,'黃道','var(--ecl)',13.5,'middle',True,PAPER)
    return svg(420,374,s,'天球、天球赤道與黃道')
F['sphere']=(lambda:sphere('main'),'天球示意圖（前側畫實線、後側畫虛線）。括號內是（赤經, 赤緯）。')
F['sphereq']=(lambda:sphere('q'),'')

# ------------------------------------------------------------------ 8 star trails (gnomonic camera)
def trail_panel(lat,az,hours,W,H,seed=3,alt=None,fov=88,arrows=True,axis=True,labels=True,hint=None,count=34):
    phi=R(lat); a0=R(az)
    if alt is None: alt=26
    h0=R(alt); f=(sin(a0)*cos(h0),cos(a0)*cos(h0),sin(h0)); rt=(cos(a0),-sin(a0),0); up=(-sin(a0)*sin(h0),-cos(a0)*sin(h0),cos(h0))
    k=(W/2)/tan(R(fov/2)); dot=lambda u,v:sum(p*q for p,q in zip(u,v))
    def enu(H_,d): return (-cos(d)*sin(H_),cos(phi)*sin(d)-sin(phi)*cos(d)*cos(H_),sin(phi)*sin(d)+cos(phi)*cos(d)*cos(H_))
    oy=H*.5
    def pr(v):
        z=dot(v,f)
        return None if z<.12 else (W/2+k*dot(v,rt)/z,oy-k*dot(v,up)/z)
    hy=oy+k*tan(h0)
    if hy>H-16: oy-=hy-(H-16); hy=H-16
    rn=random.Random(seed); s=''; cand=[]
    # choose stars with blue-noise spacing in the picture at mid exposure
    tries=0
    while len(cand)<count and tries<4000:
        tries+=1; d=asin(rn.uniform(-1,1)); H_=rn.uniform(-pi,pi); m=pr(enu(H_+R(15*hours/2),d))
        if not m or not(-10<m[0]<W+10 and -10<m[1]<hy-4): continue
        if any(math.hypot(m[0]-c[2],m[1]-c[3])<W*.115 for c in cand): continue
        cand.append((H_,d,m[0],m[1]))
    for i,(H_,d,mx,my) in enumerate(cand):
        pts=[pr(enu(H_+R(15*hours*j/14),d)) for j in range(15)]; pts=[p for p in pts if p]
        pts=[p for p in pts if p[1]<hy]
        if len(pts)<3: continue
        ln=math.hypot(pts[-1][0]-pts[0][0],pts[-1][1]-pts[0][1])
        if arrows and ln>16 and i%2==0: s+=PA(pts,'#ffd9cf',1.7,s=6.5)
        else: s+=P(pts,'#dfe5ff',1.5)
    pole=(0,cos(phi),sin(phi)) if lat>=0 else (0,-cos(phi),-sin(phi))
    z=dot(pole,f); pp=pr(pole)
    if pp and 0<pp[0]<W and 0<pp[1]<hy: s+=L(pp[0]-5,pp[1],pp[0]+5,pp[1],'#5fe0cd',2)+L(pp[0],pp[1]-5,pp[0],pp[1]+5,'#5fe0cd',2)
    ax=''
    if axis and abs(z)<.45:
        dx,dy=dot(pole,rt),dot(pole,(0,0,1)); m=math.hypot(dx,dy); dx/=m; dy/=m; ln=W*.36
        ax=A(W/2,hy,W/2+ln*dx,hy-ln*dy,'#5fe0cd',2.2,'6 4',9)
    g=uid('c'); names={0:('西','北','東'),90:('北','東','南'),180:('東','南','西'),270:('南','西','北')}[az]
    hill=''.join(f'L{n(W*i/8)} {n(hy+(3 if i%2 else -2))}' for i in range(9))
    body=f'<defs><clipPath id="{g}"><rect width="{n(W)}" height="{n(H)}" rx="4"/></clipPath></defs><g clip-path="url(#{g})"><rect width="{n(W)}" height="{n(H)}" fill="{NIGHT}"/>{s}{ax}<path d="M0 {n(H)}{hill}L{n(W)} {n(H)}Z" fill="#4c5b3a"/>'
    if labels:
        body+=T(12,H-4,names[0],'#fff',12.5,'start',True)+T(W/2,H-4,names[1],'#ffd95a',13,'middle',True)+T(W-12,H-4,names[2],'#fff',12.5,'end',True)
    return body+'</g>'
def f_trails8():
    s=T(105,16,'在北半球（25°N）',INK,14,'middle',True)+T(315,16,'在南半球（25°S）',INK,14,'middle',True); y=26; PH=128
    for az,al in ((0,24),(90,26),(180,24),(270,26)):
        for j,lat in enumerate((25,-25)):
            s+=f'<g transform="translate({4+j*210},{y})">{trail_panel(lat,az,1.7,202,PH,seed=7+az+j,alt=al)}</g>'
        y+=PH+10
    return svg(420,y,s,'南北半球面向四個方位看到的星跡')
F['trails8']=(f_trails8,'同一張表看懂八種星跡（曝光約 1.7 小時，箭頭是移動方向）。青色虛線是自轉軸，十字是天極，星跡永遠和軸垂直。')

# ------------------------------------------------------------------ 9 latitude
def f_latproof():
    cx,cy,r=168,186,92; p=R(38); s=C(cx,cy,r,'var(--soft)',INK,1.4)
    s+=L(cx,cy-r-20,cx,cy+r+14,AXIS,2)+L(cx-r,cy,cx+r+56,cy,EQ,2)
    ox,oy=cx+r*cos(p),cy-r*sin(p); zx,zy=cos(p),-sin(p); s+=L(cx,cy,ox,oy,INK,1.4,'5 4')+A(ox,oy,ox+92*zx,oy+92*zy,INK,1.6,'5 4')
    nx,ny=-sin(p),-cos(p); s+=L(ox-66*nx,oy-66*ny,ox+112*nx,oy+112*ny,GROUND,2.4)
    s+=A(ox,oy,ox,oy-112,AXIS,2.2)+person(ox,oy,38,PATH,1.1)
    s+=P(arc(cx,cy,34,0,38),PATH,2.2)+T(cx+48,cy-11,'緯度 φ',PATH,14,'start',True,PAPER)
    s+=P(arc(ox,oy,56,90,128),PATH,2.2)+T(ox-26,oy-64,'φ',PATH,17,'middle',True,PAPER)
    s+=T(cx-8,cy-r-24,'自轉軸',AXIS,13,'middle',True,PAPER)+T(ox+8,oy-104,'天北極方向',AXIS,13.5,'start',True,PAPER)+T(ox+92*zx+8,oy+92*zy+2,'天頂',INK,13.5,'start',True)
    s+=T(ox+112*nx-6,oy+112*ny+14,'北方地平',GROUND,13,'end',True,PAPER)+T(cx+r+58,cy+18,'赤道',EQ,13,'end',True,PAPER)
    s+=T(8,268,'天北極非常遠，',INK2,12.5,'start')+T(8,285,'所以兩條青線平行。',INK2,12.5,'start')
    return svg(420,296,s,'天北極仰角等於緯度的證明')
F['latproof']=(f_latproof,'天北極的仰角等於緯度。地平面和鉛直線垂直、赤道和自轉軸垂直，所以兩個 φ 相等。')

def f_noon():
    s=''
    def one(ox,ph,de,t1,t2):
        cx,cy,r=ox,112,56; q=C(cx,cy,r,'var(--soft)',INK,1.3)+L(cx,cy-r-12,cx,cy+r+12,AXIS,1.6)+L(cx-r,cy,cx+r,cy,EQ,1.8)
        a,b=R(ph),R(de); px,py=cx+r*cos(a),cy-r*sin(a)
        q+=L(cx,cy,cx+(r+44)*cos(a),cy-(r+44)*sin(a),INK,1.4,'5 4')
        q+=A(cx+(r+66)*cos(b),cy-(r+66)*sin(b),cx+r*cos(b),cy-r*sin(b),SUN,2.2)+L(cx,cy,cx+r*cos(b),cy-r*sin(b),SUN,1.6)
        q+=A(px+66*cos(b),py-66*sin(b),px,py,SUN,2.2)
        q+=P(arc(cx,cy,26,de,ph),PATH,2.2)+P(arc(px,py,26,de,ph),PATH,2.2)+C(px,py,4.5,PATH)
        q+=T(cx+(r+48)*cos(a)-4,cy-(r+48)*sin(a)-4,'天頂',INK,12.5,'middle',True,PAPER)
        return q+T(cx+10,212,t1,INK,13.5,'middle',True)+T(cx+10,230,t2,PATH,13.5,'middle',True)
    s+=one(84,45,18,'直射與觀察者在同半球','天頂角＝兩緯度相減')+one(300,45,-20,'直射在另一個半球','天頂角＝兩緯度相加')
    return svg(420,238,s,'正午太陽天頂角的算法')
F['noon']=(f_noon,'正午太陽的天頂角（紅色）就是「所在緯度」和「直射緯度」的差。')

def f_terminator():
    cx,cy,r=176,156,116; t=R(23.5); nx,ny=sin(t),-cos(t); tx,ty=cos(t),sin(t); s=''
    for i in range(5): s+=A(416,cy-88+i*44,344,cy-88+i*44,SUN,2.4,s=9)
    s+=C(cx,cy,r,'var(--day)')+f'<path d="M{cx} {cy-r}A{r} {r} 0 0 0 {cx} {cy+r}Z" fill="{NIGHT}"/>'
    s+=L(cx-(r+22)*nx,cy-(r+22)*ny,cx+(r+22)*nx,cy+(r+22)*ny,AXIS,2.2)
    for la,nm in ((66.5,'北極圈：永晝'),(23.5,'北回歸線：正午直射'),(0,'赤道：晝夜各 12 小時'),(-23.5,'南回歸線'),(-66.5,'南極圈：永夜')):
        a=R(la); X,Y=cx+r*sin(a)*nx,cy+r*sin(a)*ny; h=r*cos(a); p1=(X-h*tx,Y-h*ty); p2=(X+h*tx,Y+h*ty)
        k=(cx-p1[0])/(p2[0]-p1[0]); k=max(0,min(1,k)); m=(p1[0]+k*(p2[0]-p1[0]),p1[1]+k*(p2[1]-p1[1]))
        if k>0.01: s+=L(*p1,*m,'#8fa4ff',3.4)
        if k<.99: s+=L(*m,*p2,PATH,3.4)
    s+=C(cx,cy,r,'none',INK,1.4)
    s+=T(cx+(r+30)*nx,cy+(r+30)*ny+2,'北極',AXIS,13.5,'middle',True)
    s+=T(254,38,'北極圈：全天在亮面',INK,12.5,'start',True,PAPER)+T(cx-64,cy-6,'夜',NI,15,'middle',True)+T(cx+58,cy-52,'晝','var(--onday)',15,'middle',True)
    s+=T(8,300,'紅線＝白天走的路，藍線＝夜晚走的路',INK2,13,'start')
    return svg(420,308,s,'夏至日的晝夜分布')
F['terminator']=(f_terminator,'夏至（6/21）的地球。愈往北紅線占的比例愈大，白天愈長；北極圈內整圈都是紅線。')

def sunpts(lat,dec,a=0.0):
    ph,d=R(lat),R(dec); c=-tan(ph)*tan(d); H0=acos(max(-1,min(1,c))); return ph,d,H0
def f_sunsets():
    # facing west at 25N, gnomonic, last hours of the day for three dates
    lat,W,H=25,420,218; h0=R(18); a0=R(270); f=(sin(a0)*cos(h0),cos(a0)*cos(h0),sin(h0)); rt=(cos(a0),-sin(a0),0); up=(-sin(a0)*sin(h0),-cos(a0)*sin(h0),cos(h0)); k=210/tan(R(42)); dot=lambda u,v:sum(p*q for p,q in zip(u,v)); oy=92
    pr=lambda v:(W/2+k*dot(v,rt)/dot(v,f),oy-k*dot(v,up)/dot(v,f)); hy=oy+k*tan(h0); hy=min(hy,H-30);
    g=uid(); s=f'<defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b377a"/><stop offset=".55" stop-color="#a8557a"/><stop offset=".84" stop-color="#ffb35c"/></linearGradient></defs><rect width="{W}" height="{H}" rx="6" fill="url(#{g})"/>'
    y_h=oy+k*tan(h0)
    for dec,nm,c in ((-23.5,'冬至','#bfe0ff'),(0,'春分、秋分','#ffffff'),(23.5,'夏至','#ffe27a')):
        ph,d,H0=sunpts(lat,dec)
        pts=[]
        for i in range(8):
            Hh=H0-R(15*.42*i); v=(-cos(d)*sin(Hh),cos(ph)*sin(d)-sin(ph)*cos(d)*cos(Hh),sin(ph)*sin(d)+cos(ph)*cos(d)*cos(Hh)); pts.append(pr(v))
        for i,(x,y) in enumerate(pts[1:]): s+=C(x,y,6.2,c,o=.95-.08*i)
    s+=f'<rect x="0" y="{n(y_h)}" width="{W}" height="{n(H-y_h)}" fill="#2a2230"/>'
    for dec,nm in ((-23.5,'冬至'),(0,'春秋分'),(23.5,'夏至')):
        ph,d,H0=sunpts(lat,dec); v=(-cos(d)*sin(H0),cos(ph)*sin(d)-sin(ph)*cos(d)*cos(H0),0); x,y=pr(v); s+=T(x,y_h+17,nm,'#ffe9c9',13,'middle',True)
    s+=T(10,H-7,'南','#fff',14,'start',True)+T(W/2,H-7,'正西','#ffd95a',14,'middle',True)+T(W-10,H-7,'北','#fff',14,'end',True)
    return svg(W,H,s,'在臺灣面向西方看三個節氣的日落')
F['sunsets']=(f_sunsets,'在臺灣面向西方看日落。軌跡都往右下（北）斜；落下的位置，冬至最偏南、夏至最偏北。')

# ------------------------------------------------------------------ 11 sidereal day
def f_sidereal():
    s=''; X=150; y1,y2=60,176; Sx,Sy=392,60; r=26; a=DG(atan2(y2-Sy,Sx-X))  # exaggerated
    s+=P([(X+18*sin(pi*i/20),y1-34+(y2-y1+72)*i/20) for i in range(21)],BLUE,1.4,d='5 5',cap='butt')
    s+=sun(Sx,Sy,17)+L(X,y1,Sx-22,y1,SUN,1.6)+L(X,y2,Sx-18,Sy+12,SUN,1.6)
    for y,d in ((y1,0),(y2,a)):
        s+=C(X,y,r,'var(--day)')
        p1=(X+r*cos(R(d+90)),y-r*sin(R(d+90))); p2=(X+r*cos(R(d-90)),y-r*sin(R(d-90)))
        s+=f'<path d="M{n(p1[0])} {n(p1[1])}A{r} {r} 0 0 0 {n(p2[0])} {n(p2[1])}Z" fill="{NIGHT}"/>'+C(X,y,r,'none',INK,1.2)
        s+=A(X-r-26,y,20,y,EQ,1.7)
    s+=star(10,y1,8,EQ)+star(10,y2,8,EQ)
    s+=person(X-r,y1,180,PATH,1.05)+person(X-r,y2,180,PATH,1.05)
    q=(X-r*cos(R(a)),y2+r*sin(R(a))); s+=person(*q,180+a,AXIS,1.05)
    s+=P(arc(X,y2,r+34,180,180+a),AXIS,2)+T(X-88,y2+34,'多轉約 1°',AXIS,13,'middle',True,PAPER)
    s+=T(X+34,y1-22,'第一天 0 時',INK,13.5,'start',True)+T(X+34,y2+8,'第二天',INK,13.5,'start',True)
    s+=T(206,y2+46,'紅：轉 360°，恆星回到中天',PATH,13,'start',True)+T(206,y2+64,'（23 時 56 分，恆星日）',PATH,12.5,'start')
    s+=T(8,y2+64,'青：轉 361°，再到子夜',AXIS,13,'start',True)+T(8,y2+82,'（24 小時，太陽日）',AXIS,12.5,'start')
    s+=T(60,y1-14,'遠方恆星',EQ,13,'middle',True)
    return svg(420,266,s,'恆星日與太陽日的差別（公轉角度已誇大）')
F['sidereal']=(f_sidereal,'恆星日比太陽日短 4 分鐘（公轉角度畫得很誇張，實際一天只有約 1°）。')

# ------------------------------------------------------------------ 12 moon phases
def f_phases():
    cx,cy=204,212; s=''
    for i in range(5): s+=A(416,cy-96+i*48,376,cy-96+i*48,SUN,2.2,s=8)
    s+=C(cx,cy,92,'none',INK2,1.2,'4 4')+C(cx,cy,24,'var(--day)')+f'<path d="M{cx} {cy-24}A24 24 0 0 0 {cx} {cy+24}Z" fill="{NIGHT}"/>'+C(cx,cy,24,'none',INK,1.2)
    s+=PA(arc(cx,cy,34,28,70),PATH,2,s=7)
    for a,t in ((0,'12'),(90,'18'),(180,'0'),(270,'6')):
        s+=T(cx+46*cos(R(a)),cy-46*sin(R(a))+5,t+' 時',AXIS,13.5,'middle',True,PAPER)
    names=[('新月','初一'),('眉月','初四'),('上弦月','初八'),('盈凸月','十二'),('滿月','十五'),('虧凸月','十九'),('下弦月','廿三'),('殘月','廿六')]
    for i,(nm,d) in enumerate(names):
        e=i*45; a=R(e); x,y=cx+92*cos(a),cy-92*sin(a); s+=halfball(x,y,10,0,edge=INK2)
        q=150 if e%90 else 146; X,Y=cx+q*cos(a),cy-q*sin(a)
        if e==0: X,Y=cx+136,cy
        if e==180: X=cx-140
        s+=moon(X,Y,17,e,edge=INK2)
        ty=Y+34 if e in (0,180,225,270,315,45,135) else Y-24
        if e==90: ty=Y-24
        s+=T(X,ty,f'{nm}',INK,13.5,'middle',True,PAPER)
        s+=T(X,ty+15 if e!=90 else ty-15,d,INK2,12,'middle',False,PAPER)
    s+=PA(arc(cx,cy,92,8,34),PATH,2.2)
    return svg(420,424,s,'月相成因：從北極上空俯視')
F['phases']=(f_phases,'內圈是月球在軌道上的位置（永遠是朝太陽的右半邊亮），外圈是從臺灣看到的樣子。青色數字就是該月相的「中天時刻」。')

def f_eclipse():
    s=stars(420,322,40,8,.3)
    def tang(xs,rs,xo,ro,xe): # half widths of umbra and penumbra at xe
        u=ro-(rs-ro)*(xe-xo)/(xo-xs); p=ro+(rs+ro)*(xe-xo)/(xo-xs); return u,p
    # solar
    y=86; Sx,Sr,Mx,Mr,Ex,Er=34,36,268,11,352,25
    u,p=tang(Sx,Sr,Mx,Mr,Ex-Er*.9); s+=f'<polygon points="{Mx},{y-Mr} {n(Ex-Er*.9)},{n(y-p)} {n(Ex-Er*.9)},{n(y+p)} {Mx},{y+Mr}" fill="#9aa6d6" opacity=".30"/>'
    s+=f'<polygon points="{Mx},{y-Mr} {n(Ex-Er*.9)},{n(y-u)} {n(Ex-Er*.9)},{n(y+u)} {Mx},{y+Mr}" fill="#000" opacity=".85"/>'
    s+=L(Sx,y-Sr,Mx,y-Mr,'#ffb52e',.8,o=.6)+L(Sx,y+Sr,Mx,y+Mr,'#ffb52e',.8,o=.6)
    s+=sun(Sx,y,Sr,False)+C(Ex,y,Er,'#3f86d8')+f'<path d="M{Ex} {y-Er}A{Er} {Er} 0 0 1 {Ex} {y+Er}Z" fill="#0f1738" opacity=".7"/>'
    s+=halfball(Mx,y,Mr,180,edge='#cfd6f5')
    s+=T(10,20,'日食：日－月－地（新月，初一）',NI,14.5,'start',True)+T(Mx,y+30,'月球',NI,12.5)+T(Ex+8,y+44,'地球',NI,12.5)+T(Sx,y+5,'太陽','#5a2500',13,'middle',True)
    s+=T(212,y-36,'半影掃過：日偏食',ND,12.5,'middle')+L(262,y-32,300,y-15,ND,1)+T(204,y+48,'本影掃過：日全食',NI,12.5,'middle')+L(256,y+42,310,y+2,NI,1)
    # lunar
    y=244; Ex2,Mx2,Mr2=248,356,10
    X2=412; u,p=tang(Sx,Sr,Ex2,Er,X2); s+=f'<polygon points="{Ex2},{y-Er} {X2},{n(y-p)} {X2},{n(y+p)} {Ex2},{y+Er}" fill="#9aa6d6" opacity=".22"/>'
    s+=f'<polygon points="{Ex2},{y-Er} {X2},{n(y-u)} {X2},{n(y+u)} {Ex2},{y+Er}" fill="#000" opacity=".8"/>'
    s+=sun(Sx,y,Sr,False)+C(Ex2,y,Er,'#3f86d8')+f'<path d="M{Ex2} {y-Er}A{Er} {Er} 0 0 1 {Ex2} {y+Er}Z" fill="#0f1738" opacity=".7"/>'
    s+=C(Mx2,y,Mr2,'#b5502f','#e8a287',1)
    s+=T(10,180,'月食：日－地－月（滿月，十五、十六）',NI,14.5,'start',True)+T(Ex2,y+44,'地球',NI,12.5)+T(Mx2,y+50,'月球走進本影',NI,12.5)+T(Sx,y+5,'太陽','#5a2500',13,'middle',True)
    return svg(420,308,s,'日食與月食的排列',True)
F['eclipse']=(f_eclipse,'日食時月影很小，只掃過地表一小塊；月食時整個夜半球都看得到月球變暗。（未依比例）')

def f_config():
    cx,cy=210,176; Re,Rv,Ro=96,69,152; Ex,Ey=cx,cy+Re; s=''
    s+=C(cx,cy,Ro,'none',INK2,1.2)+C(cx,cy,Re,'none',BLUE,1.4)+C(cx,cy,Rv,'none',SUN,1.6)
    s+=sun(cx,cy,12); d=sqrt(Re*Re-Rv*Rv); a=asin(Rv/Re)
    el=(Ex-d*sin(a),Ey-d*cos(a)); wl=(Ex+d*sin(a),Ey-d*cos(a))
    s+=L(Ex,Ey,cx,cy-Ro,INK2,1,'4 4')+L(Ex,Ey,*el,SUN,1.4)+L(Ex,Ey,*wl,SUN,1.4)
    q=sqrt(Ro*Ro-Re*Re); s+=L(Ex-q,Ey,Ex+q,Ey,INK2,1,'4 4')
    for p,l,dx,dy,an in ((el,'東大距',-10,-6,'end'),(wl,'西大距',10,-6,'start'),((cx,cy-Rv),'上合',10,-8,'start'),((cx,cy+Rv),'下合',10,-4,'start')):
        s+=C(*p,6,SUN,INK,1)+T(p[0]+dx,p[1]+dy,l,INK,13.5,an,True,PAPER)
    for p,l,dx,dy,an in (((cx,cy+Ro),'衝',14,18,'start'),((cx,cy-Ro),'合',12,-4,'start'),((Ex-q,Ey),'東方照',6,20,'middle'),((Ex+q,Ey),'西方照',-6,20,'middle')):
        s+=C(*p,6.5,PATH,INK,1)+T(p[0]+dx,p[1]+dy,l,INK,13.5,an,True,PAPER)
    s+=C(Ex,Ey,9,BLUE,INK,1)+T(Ex+14,Ey+22,'地球',INK,13.5,'start',True,PAPER)
    s+=T(6,40,'東側',AXIS,16,'start',True)+T(6,58,'日落後看得到',INK2,12.5,'start')+T(414,40,'西側',AXIS,16,'end',True)+T(414,58,'日出前看得到',INK2,12.5,'end')
    s+=PA(arc(cx,cy,Rv,118,146),PATH,2)+C(14,364,6,SUN,INK,1)+T(26,369,'內行星（金星、水星）',INK,13,'start')+C(206,364,6,PATH,INK,1)+T(218,369,'外行星（火、木、土星等）',INK,13,'start')
    return svg(420,380,s,'行星與太陽、地球的相對位置名稱')
F['config']=(f_config,'從北極上空俯視，行星都逆時針公轉。站在地球面向太陽，左手邊是太陽的東側、右手邊是西側。')

def f_occult():
    k=110; Ex,Ey=190,292; Sx,Sy=190,292-k; el=R(35.5); d=1.24*k; Vx,Vy=Ex-d*sin(el),Ey-d*cos(el); s=stars(420,330,46,21,.3)
    s+=C(Sx,Sy,k,'none','#5b8fe0',1.2,o=.8)+C(Sx,Sy,.72*k,'none','#ffcf5a',1.2,o=.8)+sun(Sx,Sy,13)
    m=46; Mx,My=Ex-m*sin(el),Ey-m*cos(el); s+=L(Ex,Ey,Vx,Vy,NI,1.2,'5 4')+L(Ex,Ey,Sx,Sy,'#ffb52e',1.2,'5 4')
    s+=halfball(Mx,My,7,DG(atan2(-(Sy-My),Sx-Mx)),edge='#cfd6f5')+halfball(Vx,Vy,9,DG(atan2(-(Sy-Vy),Sx-Vx)),'#fff0b8','#6b5a2a','#ffe9a8')
    s+=C(Ex,Ey,10,'#3f86d8','#fff',1)+P(arc(Ex,Ey,64,90,125.5),'#ff8a6b',2)+T(Ex-15,Ey-72,'36°','#ffb09a',13,'middle',True,NIGHT)
    s+=T(Ex+16,Ey+6,'地球',NI,13.5,'start',True)+T(Mx-14,My+10,'月球',NI,13.5,'end',True)+T(Vx-14,Vy-4,'金星',NI,13.5,'end',True)+T(Sx+20,Sy+5,'太陽',NI,13.5,'start',True)
    s+=T(364,30,'從地球看',ND,13)+moon(364,64,20,36,'#2f3a6c')+T(364,104,'月球：眉月',NI,13.5,'middle',True)+T(364,121,'約 10% 亮',ND,12.5)
    s+=moon(364,166,13,126,'#5d5230','#fff0b8')+T(364,200,'金星：盈凸',NI,13.5,'middle',True)+T(364,217,'約 80% 亮',ND,12.5)
    return svg(420,318,s,'2023 年 3 月 24 日月掩金星時的俯視圖',True)
F['occult']=(f_occult,'2023/3/24 的俯視圖（地球、金星、太陽依比例，月球離地球的距離已放大）。兩者方向相同，相位卻不同。')

# ------------------------------------------------------------------ 16-17 light
def f_invsq():
    s=stars(420,190,20,31,.25); ox,oy=26,94; s+=star(ox,oy,13)
    for k,(X,nm) in enumerate(((110,'距離 1'),(214,'距離 2'),(352,'距離 3')),1):
        h=20*k; sk=.42; q=[(X-h*sk*.5,oy-h*.62-h*.2),(X+h*sk*.5,oy-h*.62+h*.2-h*.2),(X+h*sk*.5,oy+h*.62+h*.2),(X-h*sk*.5,oy+h*.62)]
        x0,x1=X-h*.32,X+h*.32; y0,y1=oy-h*.62,oy+h*.62; dy=h*.2
        s+=f'<polygon points="{n(x0)},{n(y0-dy)} {n(x1)},{n(y0+dy)} {n(x1)},{n(y1+dy)} {n(x0)},{n(y1-dy)}" fill="#6fb7ff" opacity="{.78 if k==1 else .42 if k==2 else .24}" stroke="#fff" stroke-width="1.2"/>'
        for j in range(1,k):
            t=j/k; s+=L(x0+(x1-x0)*t,y0-dy+2*dy*t,x0+(x1-x0)*t,y1-dy+2*dy*t,'#fff',.9)+L(x0,y0-dy+(y1-y0)*t,x1,y0+dy+(y1-y0)*t,'#fff',.9)
        s+=T(X,176,nm,NI,13)
    s+=L(ox+10,oy-4,341,oy-49,'#ffd95a',.9,'4 4',.8)+L(ox+10,oy+4,341,oy+25,'#ffd95a',.9,'4 4',.8)
    s+=T(110,40,'1 倍',NI,14,'middle',True)+T(214,30,'1/4 倍',NI,14,'middle',True)+T(372,20,'1/9 倍',NI,14,'middle',True)
    return svg(420,188,s,'亮度與距離平方成反比',True)
F['invsq']=(f_invsq,'同樣多的光，距離 3 倍時要鋪滿 9 格，所以每一格只剩 1/9。')

def f_tenpc():
    x=lambda ly:396-(math.log10(ly/3.26)+0.6)*118; s=stars(420,262,30,17,.25)
    X10=x(32.6); s+=L(X10,30,X10,238,'#5fe0cd',2,'6 5')+T(X10,22,'10 秒差距（32.6 光年）','#5fe0cd',13,'middle',True)
    rows=[('天津四',1400,'#fff',1.3,-7.2),('參宿四',643,'#ff7a5c',.4,-6.1),('織女星',25,'#dfe8ff',0.0,0.6),('天狼星',8.6,'#cfe0ff',-1.5,1.4)]
    for i,(nm,ly,c,m,M) in enumerate(rows):
        y=62+i*46; X=x(ly); s+=C(X,y,6,c)
        s+=A(X+(9 if X<X10 else -9),y,X10-(8 if X<X10 else -8),y,'#ffb09a',2)
        s+=C(X10,y,4,c,None,o=.7)
        if X<X10: s+=T(X+2,y-12,f'{nm}　{ly} 光年',NI,12.5,'start',True)
        else: s+=T(X10+14,y-12,f'{nm}　{ly} 光年',NI,12.5,'start',True)
        s+=T(X10+14 if X<X10 else 12,y+(5 if X<X10 else 5),f'm {m:g}，M {M:g}'.replace('-','−'),ND,12.5,'start')
    s+=T(396,254,'地球在右邊',ND,12,'end')+T(12,254,'距離每格 10 倍',ND,12,'start')
    return svg(420,264,s,'把恆星搬到 10 秒差距來比較發光能力',True)
F['tenpc']=(f_tenpc,'絕對星等 M 就是「搬到 32.6 光年」時看到的星等。從遠處搬近會變亮（M 比 m 小），從近處推遠會變暗（M 比 m 大）。')

def planck(l_nm,Tm):
    l=l_nm*1e-9; return 1/(l**5*(math.exp(1.4388e-2/(l*Tm))-1))
def f_blackbody():
    X=lambda l:40+l*360/2000; top=planck(2.898e6/8000,8000); Y=lambda v:206-v/top*168; s=''
    g=uid(); s+=f'<defs><linearGradient id="{g}"><stop offset="0" stop-color="#6a3fd0"/><stop offset=".25" stop-color="#2f6fe0"/><stop offset=".5" stop-color="#2fa84f"/><stop offset=".72" stop-color="#f2c40f"/><stop offset="1" stop-color="#d8321f"/></linearGradient></defs><rect x="{n(X(400))}" y="26" width="{n(X(700)-X(400))}" height="180" fill="url(#{g})" opacity=".38"/>'
    s+=T(X(550),20,'可見光',INK2,12.5)
    for Tm,c,lx in ((8000,BLUE,0),(6000,'var(--ecl)',0),(4000,PATH,0)):
        s+=P([(X(l),Y(planck(l,Tm))) for l in range(110,2001,15)],c,2.6)
        pk=2.898e6/Tm; s+=C(X(pk),Y(planck(pk,Tm)),4.5,c)+L(X(pk),Y(planck(pk,Tm)),X(pk),206,c,1.2,'3 4')
    s+=T(X(600),52,'8000 K　偏藍、總能量最多',BLUE,13,'start',True,PAPER)+T(X(760),126,'6000 K　黃（太陽）','var(--ecl)',13,'start',True,PAPER)+T(X(1000),180,'4000 K　偏紅、總能量最少',PATH,13,'start',True,PAPER)
    s+=L(40,206,404,206,INK,1.4)+L(40,206,40,24,INK,1.4)+T(16,120,'輻射強度',INK2,12.5,'middle',extra=' transform="rotate(-90 16 120)"')
    for l in (0,400,700,1000,1500,2000): s+=L(X(l),206,X(l),211,INK,1)+T(X(l),224,str(l),INK2,11.5)
    s+=T(222,242,'波長（nm）',INK2,12.5)
    return svg(420,250,s,'不同溫度的黑體輻射曲線')
F['blackbody']=(f_blackbody,'三種溫度的黑體輻射曲線（依普朗克公式計算）。高溫的曲線在每個波長都比較高，峰值也往短波移。')

def spec(x,y,w,h,lines,shift=1.0,emis=False,dim=1.0):
    l2x=lambda l:x+(l-390)/(720-390)*w
    g=uid(); s=''
    if emis: s+=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#0b1026" stroke="#8b97cf" stroke-width="1"/>'
    else: s+=f'<defs><linearGradient id="{g}"><stop offset="0" stop-color="#4b2aa8"/><stop offset=".2" stop-color="#2f5fe0"/><stop offset=".36" stop-color="#23a6d5"/><stop offset=".5" stop-color="#2fae4f"/><stop offset=".62" stop-color="#e9d21a"/><stop offset=".75" stop-color="#f08a1c"/><stop offset="1" stop-color="#c81f1f"/></linearGradient></defs><rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#{g})"/>'
    col={410:'#7a4df0',434:'#4a63ff',486:'#2fc3e0',656:'#ff4a3a'}
    for l in lines:
        X=l2x(l*shift)
        if x<X<x+w: s+=L(X,y,X,y+h,col[l] if emis else '#05081a',2.6 if emis else 2.4)
    return s
def f_redshift():
    H=[410,434,486,656]; s=''
    rows=[('實驗室裡的氫',1.0,'靜止'),('較近的星系',1.035,'紅移小'),('較遠的星系',1.085,'紅移大，退得快')]
    for i,(a,z,b) in enumerate(rows):
        y=26+i*58; s+=T(12,y-7,a,INK,13.5,'start',True)+T(408,y-7,b,INK2,12.5,'end')+spec(12,y,396,26,H,z)
    X=lambda l:12+(l-390)/330*396
    for l in (434,486,656):
        s+=P([(X(l),52),(X(l*1.035),84),(X(l*1.035),110),(X(l*1.085),142)],PATH,1.3,d='3 3',cap='butt') if l<656 else P([(X(l),52),(X(l*1.035),84)],PATH,1.3,d='3 3',cap='butt')
    s+=T(12,186,'短波（藍）',INK2,12.5,'start')+T(408,186,'長波（紅）',INK2,12.5,'end')
    return svg(420,194,s,'光譜紅移示意')
F['redshift']=(f_redshift,'同一組吸收線，愈遠的星系整組往長波（紅端）移得愈多。看的是「線的位置」，不是整體變紅。')

def f_hubble():
    X=lambda d:52+d*340/200; Y=lambda v:204-v*172/14000; s=L(52,204,400,204,INK,1.4)+L(52,204,52,24,INK,1.4)
    for d in (0,50,100,150,200): s+=T(X(d),221,str(d),INK2,11.5)
    for v in (4000,8000,12000): s+=T(48,Y(v)+4,str(v),INK2,11,'end')+L(52,Y(v),400,Y(v),RULE,1)
    for h,c,e in ((100,PATH,136),(70,'var(--ecl)',196),(50,BLUE,200)):
        s+=L(X(0),Y(0),X(e),Y(h*e),c,2.6)
    s+=T(X(128),Y(13600)+2,'H₀＝100',PATH,13.5,'end',True,PAPER)+T(X(160),Y(12900),'H₀＝70','var(--ecl)',13.5,'middle',True,PAPER)+T(X(176),Y(7300),'H₀＝50',BLUE,13.5,'middle',True,PAPER)
    s+=T(226,240,'距離 D（Mpc）',INK2,12.5)+T(56,16,'遠離速度 V（km/s）',INK2,12.5,'start')
    s+=T(X(70),Y(1500),'斜率愈大，宇宙年齡愈小',INK,13,'start',True,PAPER)
    return svg(420,248,s,'哈伯定律的速度距離關係')
F['hubble']=(f_hubble,'哈伯定律 V＝H₀×D，斜率就是哈伯常數。目前測得的值約 70 km/s/Mpc。')

def f_spectra3():
    H=[410,434,486,656]; s=''
    rows=[('連續光譜','高溫熾熱的光源直接看',None,False),('吸收光譜','光穿過較冷的氣體，特定顏色被吃掉',H,False),('發射光譜','只看發光的稀薄氣體，剩幾條亮線',H,True)]
    for i,(a,b,l,e) in enumerate(rows):
        y=28+i*62; s+=spec(12,y,396,28,l or [],1,e)
    X=lambda l:12+(l-390)/330*396
    for l in H: s+=L(X(l),118,X(l),152,PATH,1.2,'3 3')
    for i,(a,b,l,e) in enumerate(rows):
        y=28+i*62; s+=T(12,y-8,a,INK,14,'start',True,PAPER)+T(82,y-8,b,INK2,12.5,'start',False,PAPER)
    return svg(420,190,s,'三種光譜')
F['spectra3']=(f_spectra3,'以氫為例，暗線和亮線的位置完全對齊，因為是同一組能階差。看線的位置就能知道元素。')

def f_timeline():
    s=''; X=lambda g:30+g*358/13.8; y=70
    s+=L(30,y,392,y,INK,2)+head(400,y,0,INK,10)
    for g,t,u,c,up in ((0,'大霹靂','138 億年前',PATH,1),(9.2,'太陽系形成','46 億年前',AXIS,1),(13.8,'現在','約 3 K',INK,1)):
        s+=C(X(g),y,6,c)+T(X(g) if 0<g<13 else (18 if g==0 else 408),y-32,t,c,13.5,'middle' if 0<g<13 else ('start' if g==0 else 'end'),True)+T(X(g) if 0<g<13 else (18 if g==0 else 408),y-16,u,INK2,12,'middle' if 0<g<13 else ('start' if g==0 else 'end'))
    s+=C(X(.12)+4,y,5,SUN,INK,1)+P([(X(.12)+4,y+6),(X(.12)+4,y+26),(X(.12)+18,y+26)],INK2,1.2)
    s+=T(X(.12)+24,y+31,'38 萬年：約 3000 K，光開始能直線前進',INK,13,'start',True)+T(X(.12)+24,y+49,'這批光被膨脹拉長約 1100 倍，就是今天的微波背景輻射',INK2,12,'start')
    return svg(420,132,s,'宇宙演化時間軸')
F['timeline']=(f_timeline,'宇宙的時間軸（依比例）。背景輻射是 38 萬歲時發出的光，在圖上幾乎貼著大霹靂。')

# ------------------------------------------------------------------ question charts
def f_venusq():
    cx,cy,Re,Rv=210,150,112,80; Ex,Ey=cx,cy+Re; s=C(cx,cy,Re,'none',BLUE,1.3)+C(cx,cy,Rv,'none',SUN,1.5)+sun(cx,cy,12); d=sqrt(Re*Re-Rv*Rv); a=asin(Rv/Re)
    pts={'甲':(cx,cy-Rv),'乙':(Ex-d*sin(a),Ey-d*cos(a)),'丙':(cx,cy+Rv),'丁':(Ex+d*sin(a),Ey-d*cos(a))}
    for k,(x,y) in pts.items():
        s+=halfball(x,y,8,DG(atan2(-(cy-y),cx-x)),'#ffe39a','#6b5a2a',INK); dx,dy={'甲':(0,-14),'乙':(-17,5),'丙':(18,-6),'丁':(17,5)}[k]; s+=T(x+dx,y+dy,k,INK,16,'middle',True,PAPER)
    s+=C(Ex,Ey,9,BLUE,INK,1)+T(Ex+16,Ey+8,'地球',INK,13.5,'start',True)+PA(arc(cx,cy,Re,150,172),BLUE,2)+T(66,60,'公轉方向',BLUE,12.5,'middle',True)
    s+=T(cx+20,cy+5,'太陽',INK,13,'start')
    return svg(420,284,s,'題圖：金星在軌道上的四個位置')
F['venusq']=(f_venusq,'')

def render(name):
    fn,cap=F[name]; return fn(),cap
