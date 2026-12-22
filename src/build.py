#!/usr/bin/env python3
"""solunar 建置程式：把 src/content/*.txt 組成網站根目錄的 index.html。

用法：python3 src/build.py
只需要 Python 3。標題用到新的字時，會用 fonttools 重做標題字型；
電腦沒有 fonttools 或思源宋體時會跳過，新字改用系統字型顯示。
"""
import hashlib, html, json, re, subprocess, sys
from pathlib import Path
import figs, qfigs                # qfigs 載入時會把題目附圖登記到 figs.F
from brand import wordmark

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
ASSETS = ROOT / 'assets'
SITE = 'https://lucashsu0718.github.io/solunar.github.io/'   # 換網址時改這一行（只影響分享預覽圖）
FILES = ['2-1', '2-2', '2-x', '2-3', '2-4', '3-appendix']
UNITS = {'2-1': '地球外的太空', '2-2': '從地球看星空', '專題': '月球與行星', '2-3': '恆星亮度與顏色', '2-4': '膨脹中的宇宙', '附錄': '考前與查閱'}
CN = '一二三四五六七八九十'
esc = lambda s: html.escape(s, quote=False)
split = lambda x: [c.strip() for c in x.split('|')]
load_json = lambda name: json.loads((SRC / name).read_text('utf8')) if (SRC / name).exists() else {}
VIEWBOX = load_json('viewbox.json')        # 圖的上下留白裁切，由 prerender.py 量出來

# ---------------------------------------------------------------- 文字與圖
def fig(name):
    svg, cap = figs.render(name)
    svg = svg.replace('<svg ', f'<svg data-f="{name}" ', 1)
    if name in VIEWBOX: svg = re.sub(r'viewBox="[^"]+"', f'viewBox="{VIEWBOX[name]}"', svg, count=1)
    return svg, cap

def link(n, text=None): return f'<a href="#s{n}" data-go="{n}">{text or f"第 {n} 節"}</a>'

def inl(s):
    s = esc(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'\{s(\w+)(?::(.+?))?\}', lambda m: link(m[1], m[2]), s)      # {s15} 或 {s15:自訂文字}
    return re.sub(r'\[\[(.+?)\|(\S+?)\]\]', r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)

def table(rows, cap=None):
    head, body = rows[0], rows[1:]; nc = len(head)
    assert body, ('表格沒有內容', cap)
    plain = lambda c: re.sub(r'\*\*|\{s(\w+)\}', r'\1', c)
    lim = 2 if nc >= 6 else 4 if nc == 5 else 5
    def nw(c):                             # 短詞與數字不換行
        p = plain(c)
        keep = 0 < len(p) <= lim or (len(p) <= 6 and re.search(r'[\dA-Za-z]', c)) or (len(p) <= 12 and re.fullmatch(r'[x＜＞＝φ°\d−.～約 ]+', p))
        return ' class="nw"' if keep else ''
    h = ''.join(f'<th scope="col"{nw(c)}>{inl(c)}</th>' for c in head); b = ''
    for r in body:
        assert len(r) == nc, ('表格欄數不一致', cap, r)
        b += '<tr>' + f'<th scope="row"{nw(r[0])}>{inl(r[0])}</th>' + ''.join(f'<td{nw(c)}>{inl(c)}</td>' for c in r[1:]) + '</tr>'
    many = ' class="many"' if nc >= 6 else ''
    return (f'<p class="tcap">{cap}</p>' if cap else '') + f'<div class="tw"><table{many}><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'

class Lines:
    def __init__(s, lines): s.l = lines; s.i = 0
    def peek(s): return s.l[s.i] if s.i < len(s.l) else None
    def next(s): s.i += 1; return s.l[s.i - 1]
    def until(s, tag):
        out = []
        while True:
            x = s.next()
            if x.strip() == f'[/{tag}]': return out
            if x.strip(): out.append(x)

WARN = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" class="warn"><path d="M8 1.2 15.3 14H.7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 6v3.6M8 11.3v1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'

def block(r, x, S):
    """一個非題目的區塊：段落、清單、公式、表、圖、模擬器、提示框……"""
    if x.startswith('## '):
        S['h'] += 1; return f'<h2><b>{CN[S["h"] - 1]}</b><span>{inl(x[3:])}</span></h2>'
    if x.startswith('>'): S['hook'] = inl(x[1:].strip()); return ''
    e = re.match(r'^\[eq\](.*)\[/eq\]$', x)
    if e: return '<p class="eq">' + '<wbr>'.join(f'<span>{inl(p)}</span>' for p in e[1].split('　') if p) + '</p>'
    if x.startswith('- '):
        li = [x[2:]]
        while r.peek() and r.peek().startswith('- '): li.append(r.next()[2:])
        return '<ul>' + ''.join(f'<li>{inl(q)}</li>' for q in li) + '</ul>'
    m = re.match(r'^\[(\w+)(?: (.*))?\]$', x) if not x.startswith('[[') else None
    if not m:
        assert not x.startswith('['), x
        return f'<p>{inl(x)}</p>'
    k, arg = m[1], m[2]
    if k == 'table':
        rows = [split(q) for q in r.until('table')]; cap = None
        if arg: S['t'] += 1; cap = f'<b>▼表 {S["id"]}-{S["t"]}</b>{inl(arg)}'
        return table(rows, cap)
    if k == 'fig':
        svg, cap = fig(arg); S['f'] += 1
        return f'<figure>{svg}<figcaption><b>▲圖 {S["id"]}-{S["f"]}</b>{inl(cap)}</figcaption></figure>'
    if k == 'sim':
        n, rest = arg.split(' ', 1); o, cap = rest.split('}|', 1); o += '}'; json.loads(o); S['f'] += 1
        first = PRERENDERED.get(f'{n}:{o}', '')
        return f'<figure class="sim" data-sim="{n}" data-o=\'{o}\'>{first}<figcaption><b>▲圖 {S["id"]}-{S["f"]}（可操作）</b>{inl(cap)}</figcaption></figure>'
    if k == 'chain':
        return '<dl class="chain">' + ''.join(f'<div><dt>{a}</dt><dd>{inl(b)}</dd></div>' for a, b in (q.split('|', 1) for q in r.until('chain'))) + '</dl>'
    if k == 'steps':
        return f'<div class="steps"><h3>{inl(arg)}</h3><ol>' + ''.join(f'<li>{inl(q)}</li>' for q in r.until('steps')) + '</ol></div>'
    if k == 'box':
        typ, ti = arg.split('|', 1); L = r.until('box'); assert typ in ('trap', 'note', 'key'), arg
        li = [q[2:] for q in L if q.startswith('- ')]; ps = [q for q in L if not q.startswith('- ')]; assert not (li and ps), ti
        body = '<ul>' + ''.join(f'<li>{inl(q)}</li>' for q in li) + '</ul>' if li else ''.join(f'<p>{inl(q)}</p>' for q in ps)
        return f'<aside class="box {typ}"><h3>{WARN if typ == "trap" else ""}{inl(ti)}</h3>{body}</aside>'
    if k == 'check':
        out = f'<h2><span>{inl(arg)}</span></h2><ul class="chk-list">'
        for q in r.until('check'):
            a, n = q.rsplit('|', 1); S['ck'] += 1
            out += f'<li><label><input type="checkbox" id="ck{S["ck"]}"><span>{inl(a)}</span></label>{link(n.strip())}</li>'
        return out + '</ul>'
    if k == 'list':
        return f'<h2><span>{inl(arg)}</span></h2><ul class="refs">' + ''.join(f'<li>{inl(q)}</li>' for q in r.until('list')) + '</ul>'
    raise SystemExit(('不認得的標記', x))

# ---------------------------------------------------------------- 題目
def parse_question(head, lines, sid):
    p = split(head[3:]); q = dict(src=p[0], typ=p[1], ans=p[2], flags=p[3:], core='core' in p[3:], stem=[], ops=[], notes=[])
    assert q['typ'] in ('single', 'multi', 'open'), head
    for x in lines:
        m = re.match(r'^([A-G])\. (.*)$', x)
        if m:
            t, sep, w = m[2].partition(' :: '); assert sep and w.strip(), ('選項沒有說明', sid, x)
            q['ops'].append((m[1], t.strip(), w.strip()))
        elif x.startswith('= '): q['notes'].append(x[2:])
        else: q['stem'].append(x)
    ks, ans, text = ''.join(o[0] for o in q['ops']), q['ans'], ' '.join(q['stem'])
    if q['typ'] == 'open': assert not ks and q['notes'] and not ans, (sid, head)
    else:
        assert ks == 'ABCDEFG'[:len(ks)] and len(ks) >= 4, (sid, text[:30], ks)
        assert ans and set(ans) <= set(ks) and ''.join(sorted(ans)) == ans, (sid, text[:30], ans)
        assert (q['typ'] == 'single') == (len(ans) == 1), (sid, head)
        m = re.search(r'應選 (\d) 項', text)
        if m: assert int(m[1]) == len(ans), (sid, text[:30], m[1], ans)
    # 作答紀錄用題目內容的雜湊值當鑰匙，之後增刪題目也不會對錯題
    q['uid'] = hashlib.sha1((text + '|'.join(o[1] for o in q['ops'])).encode()).hexdigest()[:7]
    return q

def stem_parts(lines):
    r = Lines(lines); out = []
    while r.peek() is not None:
        x = r.next()
        out.append(('t', table([split(q) for q in r.until('table')])) if x == '[table]' else ('p', inl(x)))
    return out

def media(flags):
    out = ''
    for f in flags:
        if f.startswith('fig:'):
            svg, cap = fig(f[4:]); out += f'<figure>{svg}' + (f'<figcaption>{esc(cap)}</figcaption>' if cap else '') + '</figure>'
        else: assert f == 'core', ('不認得的旗標', f)
    return out

def render_question(q, sid, no):
    b = stem_parts(q['stem']); assert b and b[0][0] == 'p', (sid, q['stem'])
    last = 0
    while last + 1 < len(b) and b[last + 1][0] == 'p': last += 1     # 出處放在開頭那幾段的最後
    br = '' if q['typ'] == 'open' else f'<span class="br">（<i data-a="{q["ans"]}">　</i>）</span>'; h = ''
    for i, (k, t) in enumerate(b):
        if k == 't': h += t; continue
        pre = f'{br}<span class="no">{no}.</span>' if i == 0 else ''
        post = f' <span class="from">【{esc(q["src"])}】</span>' if i == last else ''
        h += f'<p class="stem">{pre}<span class="tx">{t}</span>{post}</p>' + (media(q['flags']) if i == last else '')
    if q['ops']:
        h += '<ul class="ops">' + ''.join(f'<li data-k="{k}"><button type="button" class="op" aria-pressed="false"><span class="k">({k})</span><span>{inl(t)}</span></button><p class="why"><span class="tag">{"應選" if k in q["ans"] else ""}</span>{inl(w)}</p></li>' for k, t, w in q['ops']) + '</ul>'
    if q['notes']: h += '<div class="rev">' + ''.join(f'<p>{inl(x)}</p>' for x in q['notes']) + '</div>'
    return f'<article class="q" id="q{sid}-{no}" data-u="{q["uid"]}" data-a="{q["ans"]}" data-y="{q["typ"]}">{h}<div class="act"></div></article>'

def practice(S):
    """核心題在前；延伸題很多時收進「加練」。題號依顯示順序編。"""
    if not S['items']: return ''
    n = lambda items: sum(len(i['qs']) for i in items)
    core, ext = [i for i in S['items'] if i['core']], [i for i in S['items'] if not i['core']]
    allin = n(ext) <= 2 or n(S['items']) <= 9
    no = 0
    def draw(items):
        nonlocal no; out = ''
        for it in items:
            if it['label'] is not None:
                a = no + 1; out += f'<div class="grp"><p class="gt">第 {a}～{a + len(it["qs"]) - 1} 題為題組<span class="from">{esc(it["label"])}</span></p>'
                for k, t in stem_parts(it['stem']): out += t if k == 't' else f'<p class="stem">{t}</p>'
                out += media(it['flags']) + '</div>'
            for q in it['qs']: no += 1; q['id'] = f'{S["id"]}-{no}'; out += render_question(q, S['id'], no)
        return out
    if allin: first, more, intro = draw(S['items']), '', f'共 {n(S["items"])} 題。選了答案，每個選項的說明會直接出現在選項下面。'
    else:
        first = draw(core); more = f'<details class="more"><summary>加練 {n(ext)} 題</summary>{draw(ext)}</details>'
        intro = f'先做這 {n(core)} 題核心題，有餘力再做後面 {n(ext)} 題。選了答案，每個選項的說明會直接出現在選項下面。'
    return f'<section class="ex"><h2><span>練習</span></h2><p class="exs">{intro}</p>{first}{more}<p class="score" role="status"></p></section>'

# ---------------------------------------------------------------- 讀檔
def parse_section(lines):
    p = split(lines[0][3:]); S = dict(id=p[0], title=p[1], unit=p[2], weak='weak' in p, h=0, t=0, f=0, ck=0, hook='', items=[])
    r = Lines([x.rstrip() for x in lines[1:]]); out = []
    isq = lambda x: x.startswith(('#Q ', '#G '))
    def take():
        head, L = r.next(), []
        while r.peek() is not None and not isq(r.peek()): L.append(r.next())
        return head, [x for x in L if x]
    while r.peek() is not None and not isq(r.peek()):
        x = r.next()
        if x: out.append(block(r, x, S))
    S['body'] = ''.join(out)
    while r.peek() is not None:
        head, L = take()
        if head.startswith('#Q '):
            q = parse_question(head, L, S['id']); S['items'].append(dict(label=None, qs=[q], core=q['core'])); continue
        g = split(head[3:]); qs = []
        for _ in range(int(g[0])):
            h2, l2 = take(); assert h2.startswith('#Q '), ('題組題數不對', S['id'], h2); qs.append(parse_question(h2, l2, S['id']))
        S['items'].append(dict(label=g[1], flags=g[2:], stem=L, qs=qs, core=any(q['core'] for q in qs)))
    return S

def load():
    secs = {}
    for f in FILES:
        cur = None
        for x in (SRC / 'content' / f'{f}.txt').read_text('utf8').split('\n') + ['#S ']:
            if x.startswith('#S '):
                if cur: S = parse_section(cur); assert S['id'] not in secs; secs[S['id']] = S
                cur = [x]
            elif cur: cur.append(x)
    uids = [q['uid'] for S in secs.values() for i in S['items'] for q in i['qs']]; assert len(set(uids)) == len(uids), '有兩題內容完全相同'
    return secs

# ---------------------------------------------------------------- 頁面
def toc(secs):
    out = ''
    for u, name in UNITS.items():
        out += f'<h3>{u}　{name}</h3><ol>'
        for i, S in secs.items():
            if S['unit'] != u: continue
            pg = f'<span class="pg" data-n="{i}"></span>' if S['items'] else '<span></span>'
            out += f'<li{" class=weak" if S["weak"] else ""}><a href="#s{i}" data-go="{i}"><span class="n">{i if i.isdigit() else ""}</span><span class="t">{esc(S["title"])}</span>{pg}</a></li>'
        if u == '附錄': out += '<li><a href="#sW" data-go="W"><span class="n"></span><span class="t">錯題本</span><span class="pg" data-n="W"></span></a></li>'
        out += '</ol>'
    return out

ROUTE = {'6': '把上帝視角的圖換成你站的位置', '7': '用座標說出天體在哪裡', '8': '看懂星跡照片', '9': '換一個緯度，天空怎麼變', '10': '把太陽當成一顆會移動的星', '11': '換日期、換時刻，星座跑到哪裡', '12': '月亮多了一個往東的動作', '13': '三個天體連成一線', '14': '金星為什麼只在傍晚和清晨', '15': '把前面全部合起來用'}

def home(secs, total):
    route = ''.join(f'<li><a href="#s{n}" data-go="{n}"><span class="n">{n}</span><span>{esc(secs[n]["title"])}<small>{esc(t)}</small></span></a></li>' for n, t in ROUTE.items())
    five = table([['單元', '回答的問題'], ['2-1 地球外的太空', '我們住在哪裡？太陽系、銀河系、宇宙各有多大，誰在裡面？'], ['2-2 從地球看星空', '抬頭看到什麼？自轉和公轉讓天空每天、每年怎麼變？'], ['專題 月球與行星', '月相、日月食、行星、月掩金星怎麼判斷？'], ['2-3 恆星亮度與顏色', '一點星光透露了什麼？多亮、多遠、多熱。'], ['2-4 膨脹中的宇宙', '宇宙往哪裡去？紅移、多波段、背景輻射。']], '<b>▼表 0-1</b>這一章的五個問題')
    exams = table([['年度', '考了什麼', '看哪裡'], ['113', '無線電波與大氣窗、望遠鏡口徑、紅外線與臭氧', '第 {s19:19} 節'], ['114', '矮行星、電磁波、日食、木星與土星的亮度', '第 {s3:3}、{s13:13}、{s14:14}、{s16:16}、{s17:17} 節'], ['115', '光傳播的時間、光年與天體年齡、多波段與大氣、都卜勒效應、隕石坑與大氣', '第 {s1:1}、{s2:2}、{s18:18}、{s19:19} 節']], '<b>▼表 0-2</b>近三年學測的天文考點')
    nsec = sum(1 for i in secs if i.isdigit())
    return f'''<section id="s0" class="on" data-t="首頁"><header class="cover"><div class="cover-t"><h1>從地球看宇宙</h1><p class="hook">學測地球科學第 2 章總複習。{nsec} 節觀念，{total} 題練習，每個選項都有詳解。</p></div>
<figure class="now" data-sim="now"></figure></header>
<p class="nojs-msg">這個瀏覽器沒有啟動互動功能，題目詳解會全部攤開。用 Chrome 或 Safari 開啟，就能作答、操作模擬器和收錯題。</p>
<div class="now-read"></div>
<p class="start"><a class="cta" href="#s6" data-go="6">從第 6 節開始</a><a class="cta two" id="resume" href="#s1" data-go="1" hidden></a><span id="total"></span></p>
<h2><b>一</b><span>先練「從地球看天空」</span></h2><p>月掩金星難，是因為它一次用到五種能力：方位、亮面、遠近、自轉、公轉。這十節把它們拆開，前一節是後一節的工具，建議照順序走。</p><ol class="route">{route}</ol>
<h2><b>二</b><span>整章在回答五個問題</span></h2>{five}
<h2><b>三</b><span>近三年學測考了什麼</span></h2>{exams}<p>115 學測沒有直接考恆星和太陽的視運動，但它是歷屆最多人失分的地方：96 學測的星跡題得分率只有 6%，97 學測的日落題 24%。沒考的年份不代表不會考，值得先補起來。</p>
<div id="homeToc"><h2><b>四</b><span>全部章節</span></h2><nav class="toc" aria-label="全部章節">{toc(secs)}</nav></div>
<footer class="foot"><p>太陽和月亮的位置在你的瀏覽器裡即時計算。作答紀錄只存在這台裝置，不會上傳。開過一次之後，沒有網路也能用。</p><p>「學測」題出自大考中心歷屆試題，部分附圖重繪；「新編」題與其他圖表為自製。{link("C", "資料來源")}</p></footer></section>'''

def body(secs):
    seq = list(secs); done = {i: practice(S) for i, S in secs.items()}
    qs = [q for S in secs.values() for i in S['items'] for q in i['qs']]; out = home(secs, len(qs))
    name = lambda j: '回首頁' if j == '0' else '錯題本' if j == 'W' else secs[j]['title']
    for k, (i, S) in enumerate(secs.items()):
        pv = seq[k - 1] if k else '0'; nx = seq[k + 1] if k + 1 < len(seq) else 'W'
        run = f'<p class="run"><span>{S["unit"]}　{UNITS[S["unit"]]}</span><span>{"第 " + i + " 節" if i.isdigit() else ""}</span></p>'
        nav = f'<nav class="pn" aria-label="前後節"><a href="#s{pv}" data-go="{pv}"><span>上一節</span>{esc(name(pv))}</a><a class="nx" href="#s{nx}" data-go="{nx}"><span>下一節</span>{esc(name(nx))}</a></nav>'
        out += f'<section id="s{i}" data-t="{esc(S["title"])}">{run}<h1>{esc(S["title"])}</h1><p class="hook">{S["hook"]}</p>{S["body"]}{done[i]}{nav}</section>'
    out += '<section id="sW" data-t="錯題本"><p class="run"><span>附錄　考前與查閱</span><span></span></p><h1>錯題本</h1><p class="hook">答錯的題目會自動收進來。重做答對之後，它就會離開這裡。</p><div id="wl"></div><div id="clr" class="clr"></div></section>'
    return out, qs

def heading_font(page):
    """標題字型只收標題用到的字，檔案才會小"""
    heads = ''.join(re.findall(r'<h[123][^>]*>(.*?)</h[123]>', page, flags=re.S)) + ''.join(re.findall(r'class="eq">(.*?)</p>', page, flags=re.S))
    chars = ''.join(sorted(set(re.sub(r'<[^>]+>', '', html.unescape(heads))) - {'\n'}))
    seen = SRC / 'head.chars'; old = seen.read_text('utf8') if seen.exists() else ''
    if set(chars) <= set(old): return
    try:
        seen.write_text(chars, 'utf8')
        subprocess.run(['pyftsubset', '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc', '--font-number=3', f'--text-file={seen}', '--flavor=woff2', f'--output-file={ASSETS / "head.woff2"}', '--layout-features=', '--no-hinting', '--desubroutinize'], check=True)
    except (OSError, subprocess.CalledProcessError) as e:
        seen.write_text(old, 'utf8'); print('標題字型沒有更新，新字會用系統字型顯示：', ''.join(sorted(set(chars) - set(old))), e)

def main():
    secs = load(); content, qs = body(secs); heading_font(content)
    ver = lambda name: hashlib.sha1((ASSETS / name).read_bytes()).hexdigest()[:8]
    url = lambda name: f'assets/{name}?v={ver(name)}'
    title = 'solunar｜從地球看宇宙'; desc = f'學測地球科學第 2 章總複習：{sum(1 for i in secs if i.isdigit())} 節觀念、{len(qs)} 題練習、每個選項都有詳解。首頁看得到今天臺北的太陽和月亮。'
    page = f'''<!DOCTYPE html>
<html lang="zh-Hant-TW" class="nojs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="solunar">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{SITE}assets/share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)">
<meta name="theme-color" content="#141a33" media="(prefers-color-scheme:dark)">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/icon-180.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="preload" href="{url("head.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{url("style.css")}">
<style>@font-face{{font-family:"Solunar Ming";src:url({url("head.woff2")}) format("woff2");font-weight:700;font-display:swap}}</style>
<script>document.documentElement.className='js';try{{const t=JSON.parse(localStorage.getItem('solunar')||'{{}}').theme;if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<script defer src="{url("sims.js")}"></script>
<script defer src="{url("app.js")}" onerror="document.documentElement.className='nojs'"></script>
</head>
<body><div class="layout">
<nav id="toc" class="toc" aria-label="目錄" hidden><div class="toc-top"><a class="brand" href="#s0" data-go="0" aria-label="solunar 首頁">{wordmark()}</a><b class="serif">目錄</b><button type="button" id="tocX">關閉</button></div>
<div class="find"><input type="search" id="find" placeholder="搜尋觀念，例如 大距" aria-label="搜尋觀念" autocomplete="off" enterkeyhint="search"></div><div id="hits" role="status" hidden></div>
<div id="tocList"><ol><li><a href="#s0" data-go="0"><span class="n"></span><span class="t">首頁</span><span></span></a></li></ol>{toc(secs)}</div></nav>
<div class="page"><header class="bar"><div class="bar-in"><a class="brand" href="#s0" data-go="0" aria-label="solunar 首頁">{wordmark()}</a><span class="now-at"></span><button type="button" id="btnToc">目錄</button><button type="button" id="btnTheme">夜間</button></div><div class="sky" aria-hidden="true"><i></i></div></header>
<main>{content}</main></div>
</div></body></html>
'''
    (ROOT / 'index.html').write_text(page, 'utf8')
    sw = (SRC / 'sw.js').read_text('utf8'); core = ['./', url('style.css'), url('sims.js'), url('app.js'), url('head.woff2'), 'assets/icon.svg', 'manifest.webmanifest']
    stamp = hashlib.sha1((page + sw).encode()).hexdigest()[:10]
    (ROOT / 'sw.js').write_text(sw.replace('__VERSION__', stamp).replace('__FILES__', json.dumps(core)), 'utf8')
    if '--dump' in sys.argv: Path(sys.argv[sys.argv.index('--dump') + 1]).write_text(json.dumps([{k: q[k] for k in ('id', 'uid', 'src', 'typ', 'ans', 'core', 'ops', 'stem')} for q in qs], ensure_ascii=False), 'utf8')
    print(f'index.html {len(page.encode()) // 1024} KB，{len(qs)} 題，版本 {stamp}')
    for i, S in secs.items():
        if S['items']: print(f'  第 {i} 節 {S["title"]}：{sum(len(x["qs"]) for x in S["items"])} 題')

PRERENDERED = {} if '--no-prerender' in sys.argv else load_json('prerendered.json')   # 模擬器的第一張畫面，沒有 JavaScript 時也看得到
if __name__ == '__main__': main()
