"""畫圖的基本工具：線、箭頭、文字、圓、曲線，全部輸出成 SVG。寬度固定 420，手機上字才夠大。"""
import math, random
from math import sin, cos, tan, asin, acos, atan2, sqrt, pi, radians as R, degrees as DG

INK='var(--ink)'; INK2='var(--ink2)'; RULE='var(--rule)'; PAPER='var(--paper)'
SUN='var(--sun)'; PATH='var(--path)'; AXIS='var(--axis)'; GROUND='var(--ground)'; EQ='var(--eq)'; BLUE='var(--blue)'
NI='#eef1ff'; ND='#a9b4e0'; NIGHT='#172048'; NIGHT2='#2b377a'
F={}                                       # 圖的登記簿：名稱 → (函式, 圖說)。題目附圖的圖說留空字串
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
    """折線加箭頭。線停在箭頭裡面，粗線的圓頭才不會從箭尖凸出來"""
    x2,y2=pts[-1]; i=len(pts)-2
    while i>0 and math.hypot(pts[i][0]-x2,pts[i][1]-y2)<s*.75: i-=1
    a=atan2(y2-pts[i][1],x2-pts[i][0]); return P([*pts[:i+1],(x2-s*.7*cos(a),y2-s*.7*sin(a))],c,w,d=d,cap='butt' if d else 'round')+head(x2+1.5*cos(a),y2+1.5*sin(a),a,c,s)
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
