#!/usr/bin/env python3
"""改了圖或模擬器之後才需要跑：量出每張圖上下的空白、存下模擬器的第一張畫面、重畫圖示與分享預覽圖。

用法：python3 src/prerender.py（需要 playwright 和 Chrome；環境變數 CHROME 可指定瀏覽器位置）
"""
import asyncio, base64, functools, http.server, json, os, subprocess, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright
from brand import mark, wordmark
from chapters import CHAPTERS

SRC = Path(__file__).resolve().parent; ROOT = SRC.parent; ASSETS = ROOT / 'assets'
build = lambda *a: subprocess.run([sys.executable, '-B', str(SRC / 'build.py'), *a], check=True)

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s.server_address[1]

MEASURE = '''()=>{const o={};document.querySelectorAll('svg[data-f]').forEach(s=>{const v=s.getAttribute('viewBox').split(' ').map(Number),b=s.getBBox(),a=Math.max(v[1],Math.floor(b.y-6)),z=Math.min(v[1]+v[3],Math.ceil(b.y+b.height+6));o[s.dataset.f]=[v[0],a,v[2],z-a].join(' ')});return o}'''
FIRST = '''()=>{const o={};document.querySelectorAll('.sim[data-sim]').forEach(e=>{o[e.dataset.sim+':'+e.dataset.o]='<div class="stage">'+e.querySelector('.stage').innerHTML+'</div><div class="readout">'+e.querySelector('.readout').innerHTML+'</div>'});return o}'''

async def main():
    (SRC / 'viewbox.json').unlink(missing_ok=True); build('--no-prerender'); port = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 900, 'height': 900}); await pg.add_init_script('window.__UID0=5000')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        view, first = {}, {}
        for ch in CHAPTERS:
            await pg.goto(f'http://127.0.0.1:{port}/{ch.PATH}'); await pg.add_style_tag(content='.js main>section{display:block!important}'); await pg.evaluate('document.fonts.ready')
            v = await pg.evaluate(MEASURE); await pg.evaluate('mountSims(document)'); f = await pg.evaluate(FIRST)
            assert not (view.keys() & v.keys() or first.keys() & f.keys()), '兩章用了相同的圖名或模擬器名'
            view |= v; first |= f
        (SRC / 'viewbox.json').write_text(json.dumps(view, indent=0) + '\n')
        (SRC / 'prerendered.json').write_text(json.dumps(first, ensure_ascii=False, indent=0) + '\n', 'utf8')
        # 圖示
        (ASSETS / 'icon.svg').write_text(mark())
        photo = 'data:image/webp;base64,' + base64.b64encode((ASSETS / 'moon.webp').read_bytes()).decode()
        for name, size, svg in (('icon-180', 180, mark(0, 1, photo)), ('icon-192', 192, mark(14, 1, photo)), ('icon-512', 512, mark(14, 1, photo)), ('icon-maskable', 512, mark(0, .8, photo))):
            q = await b.new_page(viewport={'width': size, 'height': size}); await q.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px}}</style>{svg}')
            await q.wait_for_timeout(200); await q.screenshot(path=ASSETS / f'{name}.png', omit_background=True); await q.close()
        # 分享預覽圖
        for ch in CHAPTERS:
            q = await b.new_page(viewport={'width': 1200, 'height': 630}); await q.goto(f'http://127.0.0.1:{port}/')
            await q.evaluate(SHARE[ch.ID], wordmark()); await q.evaluate('document.fonts.ready'); await q.wait_for_timeout(300); await q.screenshot(path=ASSETS / ch.SHARE, type='jpeg', quality=88); await q.close()
        await b.close(); print('錯誤：', errs or '無')
    build()

SHARE = {'2': '''wm=>{document.documentElement.dataset.theme='light';document.head.insertAdjacentHTML('beforeend',`<style>body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#e6edee;color:#1b2225}
.n{position:absolute;inset:0 0 0 780px;background:#131a2b;overflow:hidden}.n img{position:absolute;left:96px;top:-150px;width:440px}.s{position:absolute;left:470px;top:84px;width:150px;height:150px;border-radius:50%;background:#c4331a}
.m{position:absolute;inset:0;margin:0;font-size:560px;line-height:1;white-space:nowrap}.m span{position:absolute;inset:0;padding:70px 0 0 525px}.m span:first-child{clip-path:inset(0 420px 0 0)}.m span:last-child{color:#e9edf2;clip-path:inset(0 0 0 780px)}
.t{position:absolute;left:72px;top:70px}.t .wm{height:74px}.b{position:absolute;left:72px;bottom:64px}.b h1{font-size:60px;line-height:1.3;margin:0 0 14px;white-space:pre}.b p{font-size:29px;line-height:1.6;margin:0}</style>`);
document.body.className='';document.body.innerHTML='<div class="n"><img src="assets/moon.webp"></div><i class="s"></i><p class="m"><span>明</span><span>明</span></p><div class="t">'+wm+'</div><div class="b"><h1>從地球\\n看宇宙</h1><p>學測地球科學<br>第 2 章總複習</p></div>'}''',
'4': '''wm=>{document.documentElement.dataset.theme='light';document.head.insertAdjacentHTML('beforeend',`<style>body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#e6edee;color:#1b2225}
.d{position:absolute;inset:0;background:linear-gradient(#2b7489 330px,#175069 420px,#0c2f4b 540px,#071a2e)}.m{position:absolute;inset:0;margin:0;font-size:560px;line-height:1}.m span{position:absolute;inset:0;padding:35px 0 0 560px}
.d,.lo{clip-path:path("M0 336C150 318 300 318 450 334S750 352 900 334S1100 320 1200 332V630H0Z")}.lo{color:#e9edf2}.s{position:absolute;left:470px;top:70px;width:120px;height:120px;border-radius:50%;background:#c4331a}.o{position:absolute;right:40px;top:62px;width:130px}
.t{position:absolute;left:72px;top:70px}.t .wm{height:74px}.b{position:absolute;left:72px;bottom:58px;color:#e9edf2}.b h1{font-size:60px;line-height:1.3;margin:0 0 12px;color:inherit;white-space:pre}.b p{font-size:29px;line-height:1.5;margin:0;color:inherit}</style>`);
document.body.className='';document.body.innerHTML='<i class="s"></i><img class="o" src="assets/moon.webp"><p class="m"><span>潮</span></p><div class="d"></div><p class="m lo"><span>潮</span></p><div class="t">'+wm+'</div><div class="b"><h1>深藍的脈動</h1><p>學測地球科學<br>第 4 章總複習</p></div>'}'''}
if __name__ == '__main__': asyncio.run(main())
