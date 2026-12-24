"""Tides：第四章的外觀。首頁是一頁往下滑的介紹，各節內頁共用同一套樣式。

這個資料夾裡的檔案依檔名順序接起來：
  *.html  首頁的每一段（{{n}} 節數、{{total}} 題數、{{sims}} 模擬器數、{{index}} 目次、{{chapters}} 換章）
  *.css   → assets/tides.css      *.js → assets/tides.js
寫法與規則見 README.md。
"""
import hashlib, re, subprocess, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parent
ASSETS = SRC.parent / 'assets'
NOTO = 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf'
CN = ['', *'一二三四五六七八九十', *('十' + c for c in '一二三四五六七八九'), '二十']

def bundle():
    for ext in ('css', 'js'):
        (ASSETS / f'tides.{ext}').write_text(''.join(p.read_text('utf8').rstrip() + '\n' for p in sorted(HERE.glob(f'*.{ext}'))), 'utf8')

# ---------------------------------------------------------------- 字型
def display_text(page):
    """大標題用的中文字：h1～h4 與 class 裡有 d 的元素。只有這些字會收進 tides-tc.woff2"""
    out = ''.join(m[2] for m in re.finditer(r'<(h[1-4])\b[^>]*>(.*?)</\1>', page, re.S))
    out += ''.join(m[2] for m in re.finditer(r'<(\w+)\b[^>]*\bclass="(?:[^"]* )?d(?: [^"]*)?"[^>]*>(.*?)</\1>', page, re.S))
    out += ''.join(re.findall(r'data-d="([^"]*)"', page))
    return {c for c in re.sub(r'<[^>]+>', '', out) if c > '\u2e7f'}

def headline_font(page):
    """標題的粗體中文字。許多 Android 手機只有一種粗細的中文字型，所以把用到的字做成一個小檔。出現新字才重做"""
    need = display_text(page); seen = HERE / 'tc.chars'; old = set(seen.read_text('utf8')) if seen.exists() else set()
    if need <= old and (ASSETS / 'tides-tc.woff2').exists(): return
    full = SRC / 'NotoSansTC-wght.ttf'; bold = SRC / 'NotoSansTC-700.ttf'
    try:
        if not bold.exists():
            if not full.exists(): print('下載 Noto Sans TC（約 12 MB，只有標題出現新字時需要）……'); urllib.request.urlretrieve(NOTO, full)
            subprocess.run(['fonttools', 'varLib.instancer', str(full), 'wght=700', '-o', str(bold)], check=True, stdout=subprocess.DEVNULL)
        chars = HERE / 'tc.new'; chars.write_text(''.join(sorted(need | old)), 'utf8')
        subprocess.run(['pyftsubset', str(bold), f'--text-file={chars}', '--flavor=woff2', f'--output-file={ASSETS / "tides-tc.woff2"}', '--layout-features=kern,palt', '--no-hinting', '--desubroutinize'], check=True)
        chars.replace(seen)
    except (OSError, subprocess.CalledProcessError) as e:
        (HERE / 'tc.new').unlink(missing_ok=True); print('標題字型沒有更新，這些新字會用系統字型顯示：', ''.join(sorted(need - old)), e)

# ---------------------------------------------------------------- 首頁
def index(grouped, label):
    """目次：像規格表，一個單元一欄。做過的題數由 app.js 填進 .pg"""
    out = ''
    for u, name, ask, group in grouped:
        if not group: continue
        out += f'<section class="idx-u rise"><header><b>{label(u)}</b><h3>{name}</h3><p>{ask}</p></header><ol>'
        for S in group:
            i = S['id']; year = f'<em>{S["year"]} 考過</em>' if S['year'] else ''
            pg = f'<i class="lv pg" data-n="{i}" role="img"></i>' if S['items'] else '<i></i>'
            out += f'<li><a href="#s{i}" data-go="{i}"><span class="n">{i if i.isdigit() else ""}</span><span class="t">{S["h1"]}{year}</span>{pg}</a></li>'
        if u == '附錄': out += '<li><a href="#sW" data-go="W"><span class="n"></span><span class="t">錯題本</span><span class="wn pg" data-n="W"></span></a></li>'
        out += '</ol></section>'
    return out

def home(n, total, chapters, secs, grouped, label, **_):
    parts = ''.join(p.read_text('utf8').strip() + '\n' for p in sorted(HERE.glob('*.html')))
    sims = sum(S['body'].count('data-sim=') for S in secs.values())
    for k, v in dict(n=n, total=total, sims=sims, index=index(grouped, label), chapters=chapters).items(): parts = parts.replace('{{%s}}' % k, str(v))
    left = re.findall(r'\{\{\w+\}\}', parts); assert not left, ('首頁有不認得的欄位', left)
    return f'<section id="s0" class="on home" data-t="首頁">\n{parts}</section>'

def opener(i, unit, title, hook):
    """各節開頭：單元、節次、標題、一句話，右邊是這一節的進度（由 tides.js 填）"""
    no = f'<span>第 {i} 節</span>' if i.isdigit() else ''
    return f'<header class="open"><p class="run"><span>{unit}</span>{no}</p><h1>{title}</h1><p class="hook">{hook}</p><div class="art" aria-live="polite"></div></header>'

# ---------------------------------------------------------------- 外框
def frame(ch, content, toc, nav, title, desc, url, share):
    css = ''.join(f'\n<link rel="stylesheet" href="{url(x)}">' for x in ch.STYLES)
    js = ''.join(f'<script defer src="{url(x)}"></script>\n' for x in ch.SCRIPTS)
    return f"""<!DOCTYPE html>
<html lang="zh-Hant-TW" class="nojs" data-base="{ch.BASE}" data-key="{ch.KEY}" data-drawer data-tc="#ffffff,#000000">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tides">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{share}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme:dark)">
<link rel="icon" href="{ch.BASE}assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{ch.BASE}assets/icon-180.png">
<link rel="manifest" href="{ch.BASE}manifest.webmanifest">
<link rel="preload" href="{url("tides-sans.woff2")}" as="font" type="font/woff2" crossorigin>
<style>@font-face{{font-family:"Tides Sans";src:url({url("tides-sans.woff2")}) format("woff2");font-weight:100 900;font-display:swap}}@font-face{{font-family:"Tides TC";src:url({url("tides-tc.woff2")}) format("woff2");font-weight:600 900;font-display:swap}}</style>{css}
<script>document.documentElement.className='js';try{{const t=JSON.parse(localStorage.getItem('solunar')||'{{}}').theme;if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
{js}<script defer src="{url("app.js")}" onerror="document.documentElement.className='nojs'"></script>
</head>
<body class="at-home">
<header class="bar"><div class="bar-in"><a class="brand" href="#s0" data-go="0" aria-label="Tides 首頁">Tides</a><span class="now-at"></span><button type="button" id="btnTheme">夜間</button><button type="button" id="btnToc">目錄</button><a class="pill" href="#s1" data-go="1" id="barGo">開始讀</a></div><div class="read" aria-hidden="true"><i></i></div></header>
<nav id="toc" class="toc" aria-label="目錄" hidden><div class="toc-top"><a class="brand" href="#s0" data-go="0" aria-label="Tides 首頁">Tides</a><b>目錄</b><button type="button" id="tocX">關閉</button></div>
<div class="find"><input type="search" id="find" placeholder="搜尋觀念，例如 {ch.FIND}" aria-label="搜尋觀念" autocomplete="off" enterkeyhint="search"></div><div id="hits" role="status" hidden></div>
<div id="tocList"><ol><li><a href="#s0" data-go="0"><span class="n"></span><span class="t">首頁</span><span></span></a></li></ol>{toc}{nav}</div></nav><div class="shade" aria-hidden="true"></div>
<main>{content}</main>
</body></html>
"""
