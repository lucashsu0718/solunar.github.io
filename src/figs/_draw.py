"""畫圖的基本工具：線、箭頭、文字、日月星、人，全部輸出成 SVG。寬度固定 420，手機上字才夠大。

顏色：黑、白、銀、石墨，加一個日光金。金是日，銀是月。
  紙上的圖用主題變數（ui/00-base.css），日間、夜間自動換色。夜空裡的圖固定是夜色，兩種配色看起來一樣。
  同一件事永遠同一個顏色：走過的路 PATH 紅、自轉軸 AXIS 青、地平面 GROUND 綠、天球赤道 EQ 紫、黃道 ECL 褐、地球和它的軌道 BLUE 藍。
  圖說和題目會用顏色指名某一條線（「青色虛線是自轉軸」），改顏色前先搜尋 content/。有顏色的線旁邊都有字，不能只靠顏色分辨。
字：主要 14、次要 13、題目的代號 17，不要更小，也不要壓在線上。線：主角 2.4、配角 1.5、格線 1。
"""
import math, random, re
from math import sin, cos, tan, asin, acos, atan2, sqrt, pi, radians as R, degrees as DG

INK='var(--ink)'; INK2='var(--ink2)'; RULE='var(--rule)'; PAPER='var(--paper)'; SOFT='var(--soft)'; ACC='var(--accent)'
SUN='var(--sun)'; PATH='var(--path)'; AXIS='var(--axis)'; GROUND='var(--ground)'; EQ='var(--eq)'; ECL='var(--ecl)'; BLUE='var(--blue)'
# 夜空（固定色）：底、亮一階的底、地面的剪影；字、次要的字、細線；和上面同一套意思的線
NIGHT='#0b0e13'; NIGHT2='#171c24'; LAND='#04060a'
NI='#e9edf2'; ND='#9ba6b2'; NL='#5c6773'
GOLD='#ffc061'; NPATH='#ff8a6b'; NAXIS='#6fd3c6'; NBLUE='#8dbcf0'; NGREEN='#8fc79a'; NORANGE='#ff9d57'
# 被太陽照到的那一面、月面的亮與暗、地球（夜空裡）。轉動的箭頭會同時壓在晝和夜上面，用兩邊都看得清楚的紅
LIT='#f3e2b6'; MLIT='#e9edf2'; MDARK='#39424d'; VLIT='#ffe3a3'; VDARK='#4d4536'; EARTH='#5f93cf'; SPIN='#dc5530'
DASH='4.5 5'; DOTS='.1 5'                  # 虛線、點線（線頭都是圓的）
F={}                                       # 圖的登記簿：名稱 → (函式, 圖說)。題目附圖的圖說留空字串
_uid=[0]
def uid(p='g'):
    _uid[0]+=1; return f'{p}{_uid[0]}'
def n(v):
    s=f'{v:.1f}'; return s[:-2] if s.endswith('.0') else s

# ---------------------------------------------------------------- 畫布
def boxes(body):
    """每個字占的範圍（估計值）：星空要避開"""
    out=[]
    for x,y,sz,a,t in re.findall(r'<text x="([-\d.]+)" y="([-\d.]+)" fill="[^"]*" font-size="([\d.]+)" text-anchor="(\w+)"[^>]*>(.*?)</text>',body):
        x,y,sz=float(x),float(y),float(sz); w=sum(1 if c>'\u2e7f' else .58 for c in t)*sz; x0={'start':x,'middle':x-w/2,'end':x-w}[a]; out.append((x0-5,y-sz-3,x0+w+5,y+6))
    return out
def stars(w,h,k,seed,body='',top=0):
    """背景的星：暗的多、亮的少，愈亮愈大，不壓到字"""
    rn=random.Random(seed); keep=boxes(body); out={}; i=0
    while i<k:
        x,y,u,c=rn.uniform(3,w-3),rn.uniform(top+3,h-3),rn.random(),rn.random()
        if any(a<x<c2 and b<y<d for a,b,c2,d in keep): continue
        i+=1; out.setdefault('#ffe6c4' if c<.14 else '#d3e2ff' if c>.84 else NI,[]).append(C(x,y,.42+.85*u**5,o=round(.2+.6*u*u,2)).replace(' fill="none"',''))
    return ''.join(f'<g fill="{c}">{"".join(v)}</g>' for c,v in out.items())
def svg(w,h,body,label,night=False,sky=0,seed=1,top=0):
    """night：整張都是夜空，外面的卡片也會變成夜色，圖貼滿到邊（ui/90-read.css）。sky：背景要撒幾顆星。top：上面多留多少夜空，字才不會貼著卡片的邊"""
    bg=f'<rect{f" y=\"{-top}\"" if top else ""} width="{w}" height="{h+top}" fill="{NIGHT}"/>'+(stars(w,h,sky,seed,body,-top) if sky else '') if night else ''
    return f'<svg viewBox="0 {-top} {w} {h+top}" class="fig{" night" if night else ""}" role="img" aria-label="{label}">{bg}{body}</svg>'
def grad(stops,kind='linear',extra=''):
    """漸層。stops：[(位置, 顏色, 不透明度), …]。傳回 (定義, 填色)"""
    g=uid(); s=''.join(f'<stop offset="{a}" stop-color="{c}"{f" stop-opacity=\"{o[0]}\"" if o else ""}/>' for a,c,*o in stops)
    return f'<{kind}Gradient id="{g}"{extra}>{s}</{kind}Gradient>',f'url(#{g})'
def fade(x,y,w,h,down=False):
    """夜空的圖：線畫到邊緣時慢慢淡掉（往右，或往下），不要像被剪斷。蓋在線的上面、字的下面"""
    d,f=grad([(0,NIGHT,0),(1,NIGHT)],extra=' x1="0" y1="0" x2="0" y2="1"' if down else ''); return d+f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" fill="{f}"/>'
def box(x,y,w,h,f,r=0,s=None,sw=1.4,o=None):
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"{f" rx=\"{r}\"" if r else ""} fill="{f}"{f" stroke=\"{s}\" stroke-width=\"{sw}\"" if s else ""}{f" opacity=\"{o}\"" if o else ""}/>'

# ---------------------------------------------------------------- 線與字
def T(x,y,s,c=INK,sz=14,a='middle',b=False,halo=None,extra=''):
    h=f' stroke="{halo}" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round"' if halo else ''
    return f'<text x="{n(x)}" y="{n(y)}" fill="{c}" font-size="{sz}" text-anchor="{a}"{" font-weight=\"600\"" if b else ""}{h}{extra}>{s}</text>'
def L(x1,y1,x2,y2,c=INK,w=1.5,d=None,o=None):
    return f'<line x1="{n(x1)}" y1="{n(y1)}" x2="{n(x2)}" y2="{n(y2)}" stroke="{c}" stroke-width="{w}" stroke-linecap="round"{f" stroke-dasharray=\"{d}\"" if d else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def head(x,y,ang,c,s=8):
    """箭頭：尖端在 (x,y)，三個角都是圓的"""
    x-=1.5*cos(ang); y-=1.5*sin(ang); s-=1.8; p=[(x,y),(x-s*cos(ang-.45),y-s*sin(ang-.45)),(x-s*cos(ang+.45),y-s*sin(ang+.45))]
    return f'<polygon points="{" ".join(f"{n(u)},{n(v)}" for u,v in p)}" fill="{c}" stroke="{c}" stroke-width="1.6" stroke-linejoin="round"/>'
def A(x1,y1,x2,y2,c=INK,w=1.8,d=None,s=9):
    a=atan2(y2-y1,x2-x1); return L(x1,y1,x2-s*.7*cos(a),y2-s*.7*sin(a),c,w,d)+head(x2,y2,a,c,s)
def C(x,y,r,f='none',s=None,w=1.5,d=None,o=None):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r) if r>=2 else round(r,2)}" fill="{f}"{f" stroke=\"{s}\" stroke-width=\"{w}\"" if s else ""}{f" stroke-dasharray=\"{d}\" stroke-linecap=\"round\"" if d else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def E(x,y,rx,ry,f='none',s=None,w=1.5,rot=0,o=None):
    return f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="{n(rx)}" ry="{n(ry)}" fill="{f}"{f" stroke=\"{s}\" stroke-width=\"{w}\"" if s else ""}{f" transform=\"rotate({n(rot)} {n(x)} {n(y)})\"" if rot else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def P(pts,c=INK,w=1.8,f='none',d=None,close=False,o=None,cap='round'):
    q='M'+'L'.join(f'{n(x)} {n(y)}' for x,y in pts)+('Z' if close else '')
    st=f' stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round"' if c else ''
    return f'<path d="{q}" fill="{f}"{st}{f" stroke-dasharray=\"{d}\"" if d else ""}{f" opacity=\"{o}\"" if o else ""}/>'
def PA(pts,c=INK,w=1.8,d=None,s=9,o=None):
    """折線加箭頭。線停在箭頭裡面，粗線的圓頭才不會從箭尖凸出來"""
    x2,y2=pts[-1]; i=len(pts)-2
    while i>0 and math.hypot(pts[i][0]-x2,pts[i][1]-y2)<s*.75: i-=1
    a=atan2(y2-pts[i][1],x2-pts[i][0]); q=P([*pts[:i+1],(x2-s*.7*cos(a),y2-s*.7*sin(a))],c,w,d=d)+head(x2+1.5*cos(a),y2+1.5*sin(a),a,c,s)
    return f'<g opacity="{o}">{q}</g>' if o else q
def arc(cx,cy,r,a0,a1,k=40):
    """圓弧上的點。角度用度，從 +x 逆時針算，y 向上"""
    return [(cx+r*cos(R(a0+(a1-a0)*i/k)),cy-r*sin(R(a0+(a1-a0)*i/k))) for i in range(k+1)]

# ---------------------------------------------------------------- 日、月、星、地球、人
def glow(x,y,r,c=GOLD,o=.5,core=0):
    """光暈：從 core（亮著的那一塊占半徑的幾成）往外平滑變淡，到 r 剛好是 0"""
    m=lambda t:round(core+(1-core)*t,3); d,f=grad([(m(t),c,round(o*k,3)) for t,k in ((0,1),(.18,.66),(.38,.36),(.6,.14),(.8,.04),(1,0))],'radial'); return d+C(x,y,r,f)
def sun(x,y,r=14,c=SUN,k=2.3,o=.55):
    """發光的圓盤，沒有尖角"""
    d,f=grad([(0,'#fff',.8),(.45,'#fff',.42),(1,'#fff',0)],'radial'); return glow(x,y,r*k,c,o,1/k*.9)+C(x,y,r,c)+d+C(x,y,r,f)
def star(x,y,r=6,c=GOLD,core=None):
    """一顆亮星：小小的亮核加柔和的光。r 愈大愈亮"""
    return glow(x,y,r*1.7,c,.6)+C(x,y,r*.5,core or c)
def person(x,y,ang,c=PATH,s=1.0):
    """站在 (x,y) 的人，頭朝 ang（從 +x 逆時針算的度數）"""
    a=R(ang); ux,uy=cos(a),-sin(a); px,py=-uy,ux; q=lambda u,v:f'{n(x+s*(u*ux+v*px))} {n(y+s*(u*uy+v*py))}'
    return f'<path d="M{q(1.2,-1.5)}L{q(1.2,1.5)}L{q(10,2.9)}Q{q(12.4,2.9)} {q(12.4,0)}Q{q(12.4,-2.9)} {q(10,-2.9)}Z" fill="{c}" stroke="{c}" stroke-width="{n(2.2*s)}" stroke-linejoin="round"/>'+C(x+17.6*s*ux,y+17.6*s*uy,3.3*s,c)
def moon(x,y,r,e,dark=MDARK,lit=MLIT,rot=0,edge=None):
    """北半球看到的月相，北在上。e：月球在太陽東邊幾度（0 新月、90 上弦、180 滿月、270 下弦）。明暗的分界是半個橢圓"""
    e%=360; k=cos(R(e)); wax=e<180; s=C(x,y,r,dark)
    if 4<e<356:
        rx=r*abs(k); t=(0 if k>0 else 1) if wax else (1 if k>0 else 0)
        s+=f'<path d="M{n(x)} {n(y-r)}A{n(r)} {n(r)} 0 0 {1 if wax else 0} {n(x)} {n(y+r)}A{n(rx)} {n(r)} 0 0 {t} {n(x)} {n(y-r)}Z" fill="{lit}"/>'
    if edge: s+=C(x,y,r,'none',edge,1)
    return f'<g transform="rotate({n(rot)} {n(x)} {n(y)})">{s}</g>' if rot else s
def halfball(x,y,r,litdir=0,lit=MLIT,dark=MDARK,edge=None,w=1):
    """俯視的球：朝 litdir（度，逆時針）的那一半被照亮"""
    a=R(litdir); p1=(x+r*cos(a+pi/2),y-r*sin(a+pi/2)); p2=(x+r*cos(a-pi/2),y-r*sin(a-pi/2))
    return C(x,y,r,dark)+f'<path d="M{n(p1[0])} {n(p1[1])}A{n(r)} {n(r)} 0 0 1 {n(p2[0])} {n(p2[1])}Z" fill="{lit}"/>'+(C(x,y,r,'none',edge,w) if edge else '')
def earth(x,y,r,litdir=0,w=1.4): return halfball(x,y,r,litdir,LIT,NIGHT,INK,w)
def sunlight(x1,x2,ys,c=SUN): return ''.join(A(x1,y,x2,y,c,2.4,s=10) for y in ys)

# ---------------------------------------------------------------- 夜晚的照片：天空、地面的剪影
def night_photo(w,h,hy,body,names=(),hill=True):
    """天空到地平線微微發亮，地面是黑的。hy：地平線的高度；names：地面上的字 [(x, 字, 是不是主要的方位, 對齊), …]"""
    d,f=grad([(0,NIGHT),(.55,'#131820'),(1,'#2a323d')],extra=f' gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="{n(hy)}"'); g=uid('c')
    top=''.join(f'L{n(w*i/8)} {n(hy+((3 if i%2 else -2) if hill else 0))}' for i in range(9))
    lab=''.join(T(x,(hy+h)/2+(6.5 if hill else 5),t,GOLD if main else NI,14 if main else 13,a,True) for x,t,main,a in names)
    return f'<clipPath id="{g}"><rect width="{n(w)}" height="{n(h)}" rx="8"/></clipPath>{d}<g clip-path="url(#{g})"><rect width="{n(w)}" height="{n(h)}" fill="{f}"/>{body}<path d="M0 {n(h)}{top}L{n(w)} {n(h)}Z" fill="{LAND}"/>{lab}</g>'

# ---------------------------------------------------------------- 可見光的顏色：波長（奈米）→ 顏色
HUE=((390,'#3a2a86'),(420,'#4340c4'),(450,'#2f62e2'),(480,'#1f9be0'),(500,'#1cb4a4'),(525,'#3cb653'),(560,'#a9c937'),(583,'#f2cd36'),(605,'#f0962e'),(640,'#dd4a34'),(680,'#b02a2a'),(720,'#7d1f22'))
def rainbow(lo=390,hi=720,o=None):
    mix=lambda a,b,t:'#'+''.join(f'{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}' for i in (1,3,5))
    def at(l):
        for (a,p),(b,q) in zip(HUE,HUE[1:]):
            if a<=l<=b: return mix(p,q,(l-a)/(b-a))
    ls=[lo,*(l for l,_ in HUE if lo<l<hi),hi]; return grad([(round((l-lo)/(hi-lo),3),at(l),*([o] if o else [])) for l in ls])
