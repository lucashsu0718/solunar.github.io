"""solunar 的版面：外框、首頁、各節開頭、目錄，以及標題字型。

src/ui/ 裡的檔案依檔名順序接起來：
  *.html  首頁的每一段（{{n}} 節數、{{total}} 題數、{{sims}} 模擬器數、{{index}} 目次）
  *.css   → assets/solunar.css      *.js → assets/solunar.js
寫法與規則見 src/ui/README.md。
"""
import re, subprocess, urllib.request
from pathlib import Path
import config

SRC = Path(__file__).resolve().parent
UI = SRC / 'ui'
ASSETS = SRC.parent / 'assets'
NOTO = 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf'

# ---------------------------------------------------------------- 標題字型
DISPLAY = 'd|eyebrow|run|gt|cap'      # 用標題字型的 class；h1～h4 不用寫
def display_text(page):
    """標題字型要收的中文字：h1～h4、上面那些 class，以及 data-d="…" 裡列的字（給 JavaScript 產生的標題用）"""
    out = ''.join(m[2] for m in re.finditer(r'<(h[1-4])\b[^>]*>(.*?)</\1>', page, re.S))
    out += ''.join(m[2] for m in re.finditer(rf'<(\w+)\b[^>]*\bclass="(?:[^"]* )?(?:{DISPLAY})(?: [^"]*)?"[^>]*>(.*?)</\1>', page, re.S))
    out += ''.join(re.findall(r'data-d="([^"]*)"', page))
    return {c for c in re.sub(r'<[^>]+>', '', out) if c > '\u2e7f'}

def headline_font(page):
    """標題的粗體中文字。許多 Android 手機只有一種粗細的中文字型，所以把用到的字做成一個小檔。出現新字才重做"""
    need = display_text(page); seen = UI / 'tc.chars'; old = set(seen.read_text('utf8')) if seen.exists() else set()
    if need <= old and (ASSETS / 'solunar-tc.woff2').exists(): return
    full, bold = SRC / 'NotoSansTC-wght.ttf', SRC / 'NotoSansTC-700.ttf'
    try:
        if not bold.exists():
            if not full.exists(): print('下載 Noto Sans TC（約 12 MB，只有標題出現新字時需要）……'); urllib.request.urlretrieve(NOTO, full)
            subprocess.run(['fonttools', 'varLib.instancer', str(full), 'wght=700', '-o', str(bold)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        chars = UI / 'tc.new'; chars.write_text(''.join(sorted(need)), 'utf8')
        subprocess.run(['pyftsubset', str(bold), f'--text-file={chars}', '--flavor=woff2', f'--output-file={ASSETS / "solunar-tc.woff2"}', '--layout-features=kern,palt', '--no-hinting', '--desubroutinize'], check=True)
        chars.replace(seen)
    except (OSError, subprocess.CalledProcessError) as e:
        (UI / 'tc.new').unlink(missing_ok=True); print('標題字型沒有更新，這些新字會用系統字型顯示：', ''.join(sorted(need - old)), e)

# ---------------------------------------------------------------- 首頁
def index(groups, label):
    """目次：像規格表，一個單元一欄。做過幾成由 app.js 填進 .pg"""
    out = ''
    for u, name, ask, group in groups:
        out += f'<section class="idx-u rise"><header><b>{label(u)}</b><h3>{name}</h3><p>{ask}</p></header><ol>'
        for S in group:
            i = S['id']; year = f'<em>{S["year"]} 考過</em>' if S['year'] else ''
            pg = f'<i class="lv pg" data-n="{i}" role="img"></i>' if S['items'] else '<i></i>'
            out += f'<li><a href="#s{i}" data-go="{i}"><span class="n">{i if i.isdigit() else ""}</span><span class="t">{S["h1"]}{year}</span>{pg}</a></li>'
        if u == '附錄': out += '<li><a href="#sW" data-go="W"><span class="n"></span><span class="t">錯題本</span><span class="wn pg" data-n="W"></span></a></li>'
        out += '</ol></section>'
    return out

def home(n, total, secs, groups, label):
    parts = ''.join(p.read_text('utf8').strip() + '\n' for p in sorted(UI.glob('*.html')))
    sims = sum(S['body'].count('data-sim=') for S in secs.values())
    for k, v in dict(n=n, total=total, sims=sims, index=index(groups, label)).items(): parts = parts.replace('{{%s}}' % k, str(v))
    left = re.findall(r'\{\{\w+\}\}', parts); assert not left, ('首頁有不認得的欄位', left)
    return f'<section id="s0" class="on home" data-t="首頁">\n{parts}</section>'

# ---------------------------------------------------------------- 內頁
def opener(i, unit, title, hook):
    """各節開頭：單元、節次、標題、一句話，和這一節的進度（由 95-cover.js 填）"""
    no = f'<span>第 {i} 節</span>' if i.isdigit() else ''
    return f'<header class="open"><p class="run"><span>{unit}</span>{no}</p><h1>{title}</h1><p class="hook">{hook}</p><div class="art" aria-live="polite"></div></header>'

def toc(groups, label):
    """抽屜裡的目錄"""
    out = ''
    for u, name, _, group in groups:
        out += f'<h3>{label(u)}　{name}</h3><ol>'
        for S in group:
            i = S['id']; pg = f'<span class="pg" data-n="{i}"></span>' if S['items'] else '<span></span>'
            out += f'<li><a href="#s{i}" data-go="{i}"><span class="n">{i if i.isdigit() else ""}</span><span class="t">{S["h1"]}</span>{pg}</a></li>'
        if u == '附錄': out += '<li><a href="#sW" data-go="W"><span class="n"></span><span class="t">錯題本</span><span class="pg" data-n="W"></span></a></li>'
        out += '</ol>'
    return out

CALC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="2.8" width="15" height="18.4" rx="3.2"/><path d="M8.3 7.2h7.4M8.4 12h.01M12 12h.01M15.6 12h.01M8.4 16.6h.01M12 16.6h.01M15.6 16.6h.01"/></svg>'      # 計算機的圖示，面板由 ui/03-calc.js 產生
def frame(content, toc, desc, url):
    face = lambda name, file, w: f'@font-face{{font-family:"{name}";src:url({url(file)}) format("woff2");font-weight:{w};font-display:swap}}'
    return f"""<!DOCTYPE html>
<html lang="zh-Hant-TW" class="nojs" data-key="{config.KEY}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{config.TITLE}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="solunar">
<meta property="og:title" content="{config.TITLE}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{config.URL}">
<meta property="og:image" content="{config.SHARE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#000000">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/icon-180.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="preload" href="{url("solunar-sans.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{url("solunar-tc.woff2")}" as="font" type="font/woff2" crossorigin>
<style>{face("Solunar Sans", "solunar-sans.woff2", "100 900")}{face("Solunar TC", "solunar-tc.woff2", "600 900")}</style>
<link rel="stylesheet" href="{url("solunar.css")}">
<script>document.documentElement.className='js';try{{const t=JSON.parse(localStorage.getItem('{config.KEY}')||'{{}}').theme;if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<script defer src="{url("sims.js")}"></script>
<script defer src="{url("solunar.js")}"></script>
<script defer src="{url("app.js")}" onerror="document.documentElement.className='nojs'"></script>
</head>
<body class="at-home" data-bar="dark">
<header class="bar"><div class="bar-in"><a class="brand" href="#s0" data-go="0" aria-label="solunar 首頁">solunar</a><span class="now-at"></span><button type="button" id="btnTheme">夜間</button><button type="button" id="btnCalc" aria-label="科學計算機" title="科學計算機" aria-expanded="false">{CALC}</button><button type="button" id="btnToc" aria-haspopup="dialog">目錄</button><a class="pill" href="#s1" data-go="1" id="barGo">開始讀</a></div><div class="read" aria-hidden="true"><i></i></div></header>
<nav id="toc" class="toc" aria-label="目錄" hidden><div class="toc-top"><a class="brand" href="#s0" data-go="0" aria-label="solunar 首頁">solunar</a><b>目錄</b><button type="button" id="tocX">關閉</button></div>
<div class="find"><input type="search" id="find" placeholder="搜尋觀念，例如 {config.FIND}" aria-label="搜尋觀念" autocomplete="off" enterkeyhint="search"></div><div id="hits" role="status" hidden></div>
<div id="tocList"><ol><li><a href="#s0" data-go="0"><span class="n"></span><span class="t">首頁</span><span></span></a></li></ol>{toc}</div></nav><div class="shade" aria-hidden="true"></div>
<main>{content}</main>
</body></html>
"""
