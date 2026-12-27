#!/usr/bin/env python3
"""solunar 建置程式：把 src/content/*.txt 組成 index.html，把 src/ui/ 和 src/sims/ 接成 assets/ 裡的樣式與程式。

用法：python3 src/build.py
只需要 Python 3。標題出現新的字時，會用 fonttools 重做標題字型（pip install fonttools brotli）；
沒有 fonttools 或下載不到完整字型時會跳過，新字先用系統字型顯示。

  --no-font        不檢查標題字型
  --no-prerender   模擬器不放預先畫好的第一張畫面（prerender.js 量圖時用）
  --dump 檔名      把所有題目另存成 JSON
"""
import hashlib, html, json, re, sys
from pathlib import Path
import config, figs, layout

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
ASSETS = ROOT / 'assets'
CN = ['', *'一二三四五六七八九十', *('十' + c for c in '一二三四五六七八九'), '二十']
esc = lambda s: html.escape(s, quote=False)
split = lambda x: [c.strip() for c in x.split('|')]
load_json = lambda name: json.loads((SRC / name).read_text('utf8')) if (SRC / name).exists() else {}
label = lambda u: re.sub(r'(?<=\d)[a-z]$', '', u)     # 同一節拆成幾個單元時（4-2a、4-2b），畫面上只寫 4-2
VIEWBOX = load_json('viewbox.json')        # 圖的上下留白裁切，由 prerender.js 量出來
PRERENDERED = {} if '--no-prerender' in sys.argv else load_json('prerendered.json')   # 模擬器的第一張畫面，沒有 JavaScript 時也看得到

# ---------------------------------------------------------------- 文字與圖
def fig(name):
    svg, cap = figs.render(name)
    svg = svg.replace('<svg ', f'<svg data-f="{name}" ', 1)
    if name in VIEWBOX: svg = re.sub(r'viewBox="[^"]+"', f'viewBox="{VIEWBOX[name]}"', svg, count=1)
    return svg, cap

def link(n, text=None): return f'<a href="#s{n}" data-go="{n}">{text or f"第 {n} 節"}</a>'

def inl(s):
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', esc(s)).replace(' ‰', '\u00a0‰')      # 單位不要自己掉到下一行
    s = re.sub(r'\{s(\w+)(?::(.+?))?\}', lambda m: link(m[1], m[2]), s)      # {s15} 或 {s15:自訂文字}
    return re.sub(r'\[\[(.+?)\|(\S+?)\]\]', r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)

def brk(s):
    """標題與篇首的一句話只在標點後面、「 前面和 ~ 的地方換行，不會把詞切開（樣式表另外設了 keep-all）"""
    s = re.sub(r'(?<=[，：、；。])(?=[^<」）])|(?<=[^「（>，：、；。])(?=「)', '<wbr>', s); return s.replace('~', '<wbr>')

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

def block(r, x, S):
    """一個非題目的區塊：段落、清單、公式、表、圖、模擬器、提示框……"""
    if x.startswith('## '):
        S['h'] += 1; return f'<h2><b>{CN[S["h"]]}</b><span>{brk(inl(x[3:]))}</span></h2>'
    if x.startswith('>'): S['hook'] = brk(inl(x[1:].strip())); return ''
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
        if arg: S['t'] += 1; cap = f'<b>表 {S["id"]}-{S["t"]}</b>{inl(arg)}'
        return table(rows, cap)
    if k == 'fig':
        svg, cap = fig(arg); S['f'] += 1
        return f'<figure>{svg}<figcaption><b>圖 {S["id"]}-{S["f"]}</b>{inl(cap)}</figcaption></figure>'
    if k == 'sim':
        n, rest = arg.split(' ', 1); o, cap = rest.split('}|', 1); o += '}'; json.loads(o); S['f'] += 1
        first = PRERENDERED.get(f'{n}:{o}', '')
        return f'<figure class="sim" data-sim="{n}" data-o=\'{o}\'>{first}<figcaption><b>圖 {S["id"]}-{S["f"]}（可操作）</b>{inl(cap)}</figcaption></figure>'
    if k == 'chain':
        return '<dl class="chain">' + ''.join(f'<div><dt>{a}</dt><dd>{inl(b)}</dd></div>' for a, b in (q.split('|', 1) for q in r.until('chain'))) + '</dl>'
    if k == 'steps':
        return f'<div class="steps"><h3>{inl(arg)}</h3><ol>' + ''.join(f'<li><div>{inl(q)}</div></li>' for q in r.until('steps')) + '</ol></div>'
    if k == 'box':
        typ, ti = arg.split('|', 1); L = r.until('box'); assert typ in ('trap', 'note', 'key', 'teacher'), arg
        li = [q[2:] for q in L if q.startswith('- ')]; ps = [q for q in L if not q.startswith('- ')]; assert not (li and ps), ti
        body = '<ul>' + ''.join(f'<li>{inl(q)}</li>' for q in li) + '</ul>' if li else ''.join(f'<p>{inl(q)}</p>' for q in ps)
        if typ == 'teacher': S['tb'].append((inl(ti), body)); return f'<aside class="box teacher"><h3><b>老師強調</b><span>{inl(ti)}</span></h3>{body}</aside>'
        return f'<aside class="box {typ}"><h3>{inl(ti)}</h3>{body}</aside>'
    if k == 'check':
        out = f'<h2><span>{inl(arg)}</span></h2><ul class="chk-list">'
        for q in r.until('check'):
            a, n = q.rsplit('|', 1); S['ck'] += 1
            out += f'<li><label><input type="checkbox" id="ck{S["ck"]}"><span>{inl(a)}</span></label>{link(n.strip())}</li>'
        return out + '</ul>'
    if k == 'list':
        return f'<h2><span>{inl(arg)}</span></h2><ul class="refs">' + ''.join(f'<li>{inl(q)}</li>' for q in r.until('list')) + '</ul>'
    if k == 'teacher': return TEACHER                 # 讀完整章之後才換成老師強調的重點與題目，見 teacher_index()
    if k == 'licenses': return f'<details class="lic"><summary>{inl(arg)}</summary><pre></pre></details>'
    raise SystemExit(('不認得的標記', x))

TEACHER = '<!--teacher-->'
def teacher_index(secs):
    """把各節「老師強調」的內容和老師講義上的題目收在同一頁，考前可以只看這一頁"""
    out = ''
    for u, name, _, group in grouped(secs):
        inner = ''
        for S in group:
            qs = [q for i in S['items'] for q in i['qs'] if '老師講義' in q['src']]
            if not (S['tb'] or qs): continue
            inner += f'<section class="ti"><h3><a href="#s{S["id"]}" data-go="{S["id"]}">第 {S["id"]} 節　{S["h1"]}</a></h3>'
            inner += ''.join(f'<h4>{ti}</h4>{b}' for ti, b in S['tb'])
            if qs: inner += '<p class="tqs"><span>老師的題目</span>' + ''.join(f'<a class="tq" href="#q{q["id"]}" data-go="{S["id"]}" data-q="{q["id"]}" data-u="{q["uid"]}">第 {q["id"].split("-")[1]} 題</a>' for q in sorted(qs, key=lambda q: int(q['id'].split('-')[1]))) + '</p>'
            inner += '</section>'
        if inner: out += f'<h2><span>{label(u)}　{name}</span></h2>{inner}'
    return out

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
        h += '<ul class="ops">' + ''.join(f'<li data-k="{k}"><button type="button" class="op" aria-pressed="false"><span class="k" data-l="{k}">({k})</span><span>{inl(t)}</span></button><p class="why"><span class="tag">{"應選" if k in q["ans"] else ""}</span>{inl(w)}</p></li>' for k, t, w in q['ops']) + '</ul>'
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
    # #S 節次|標題（~ 是可以換行的地方）|單元|近三年學測考過的年度
    p = split(lines[0][3:]); S = dict(id=p[0], title=p[1].replace('~', ''), h1=brk(esc(p[1])), unit=p[2], year=p[3] if len(p) > 3 else '', h=0, t=0, f=0, ck=0, hook='', items=[], tb=[])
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
    for f in config.FILES:
        cur = None
        for x in (SRC / 'content' / f'{f}.txt').read_text('utf8').split('\n') + ['#S ']:
            if x.startswith('#S '):
                if cur: S = parse_section(cur); assert S['id'] not in secs; secs[S['id']] = S
                cur = [x]
            elif cur: cur.append(x)
    uids = [q['uid'] for S in secs.values() for i in S['items'] for q in i['qs']]; assert len(set(uids)) == len(uids), '有兩題內容完全相同'
    return secs

# ---------------------------------------------------------------- 頁面
def grouped(secs): return [(u, name, ask, [S for S in secs.values() if S['unit'] == u]) for u, (name, ask) in config.UNITS.items()]

def body(secs, groups, n, total):
    """首頁，加上每一節各一個 <section>。app.js 一次只顯示一個"""
    seq = list(secs); done = {i: practice(S) for i, S in secs.items()}; out = layout.home(n, total, secs, groups, label)
    name = lambda j: '回首頁' if j == '0' else '錯題本' if j == 'W' else secs[j]['h1']
    for k, (i, S) in enumerate(secs.items()):
        pv = seq[k - 1] if k else '0'; nx = seq[k + 1] if k + 1 < len(seq) else 'W'
        nav = f'<nav class="pn" aria-label="前後節"><a href="#s{pv}" data-go="{pv}"><span>上一節</span>{name(pv)}</a><a class="nx" href="#s{nx}" data-go="{nx}"><span>下一節</span>{name(nx)}</a></nav>'
        out += f'<section id="s{i}" data-t="{esc(S["title"])}">{layout.opener(i, label(S["unit"]) + "　" + config.UNITS[S["unit"]][0], S["h1"], S["hook"])}<div class="text">{S["body"]}{done[i]}{nav}</div></section>'
    out += '<section id="sW" data-t="錯題本">' + layout.opener('W', '附錄　考前與查閱', '錯題本', brk('答錯的題目會自動收進來。重做答對之後，它就會離開這裡。')) + '<div class="text"><div id="wl"></div><div id="clr" class="clr"></div></div></section>'
    out = out.replace(TEACHER, teacher_index(secs))
    known = set(secs) | {'0', 'W'}; dead = sorted({x for x in re.findall(r'data-go="(\w+)"', out) if x not in known}); assert not dead, ('連到不存在的節', dead)
    ids = re.findall(r'\sid="([^"]+)"', out); twice = sorted({x for x in ids if ids.count(x) > 1}); assert not twice, ('id 重複', twice)
    return out

ver = lambda name: hashlib.sha1((ASSETS / name).read_bytes()).hexdigest()[:8]
url = lambda name: f'assets/{name}?v={ver(name)}'

def join(name, folder, ext):
    """src/ 裡依主題分開寫的檔案，照檔名順序接成 assets/ 裡的一個"""
    (ASSETS / name).write_text(''.join(p.read_text('utf8').rstrip() + '\n' for p in sorted((SRC / folder).glob(f'*.{ext}'))), 'utf8')

def main():
    join('sims.js', 'sims', 'js'); join('solunar.js', 'ui', 'js'); join('solunar.css', 'ui', 'css')
    secs = load(); groups = grouped(secs); qs = [q for S in secs.values() for i in S['items'] for q in i['qs']]
    n = sum(1 for i in secs if i.isdigit()); content = body(secs, groups, n, len(qs)); toc = layout.toc(groups, label)
    count = '、'.join(f'{i}:{sum(len(x["qs"]) for x in S["items"])}' for i, S in secs.items() if S['items'])
    print(f'{n} 節，{len(qs)} 題（{count}）')
    if '--no-font' not in sys.argv: layout.headline_font(content + toc)
    page = layout.frame(content, toc, config.desc(n, len(qs)), url); (ROOT / 'index.html').write_text(page, 'utf8')
    # 離線要用的檔案：樣式與程式的網址帶版本號，內容變了才會重新下載
    versioned = ('solunar.css', 'solunar-sans.woff2', 'solunar-tc.woff2', 'sims.js', 'solunar.js', 'app.js'); plain = ('moon.webp', 'phases.webp', 'earth.webp', 'icon.svg', 'licenses.txt')
    files = ['./', *map(url, versioned), *(f'assets/{x}' for x in plain), 'manifest.webmanifest']
    sw = (SRC / 'sw.js').read_text('utf8'); stamp = hashlib.sha1((page + sw + ''.join(map(ver, plain))).encode()).hexdigest()[:10]
    (ROOT / 'sw.js').write_text(sw.replace('__VERSION__', stamp).replace('__FILES__', json.dumps(files)), 'utf8')
    if '--dump' in sys.argv: Path(sys.argv[sys.argv.index('--dump') + 1]).write_text(json.dumps([{k: q[k] for k in ('id', 'uid', 'src', 'typ', 'ans', 'core', 'ops', 'stem', 'notes')} for q in qs], ensure_ascii=False), 'utf8')
    print(f'index.html {len(page.encode()) // 1024} KB，版本 {stamp}')

if __name__ == '__main__': main()
