#!/usr/bin/env python3
"""改了圖或模擬器之後才需要跑：量出每張圖上下的空白、存下模擬器的第一張畫面、重畫圖示與分享預覽圖。

用法：python3 src/prerender.py（需要 playwright 和 Chrome；環境變數 CHROME 可指定瀏覽器位置）
"""
import asyncio, functools, http.server, json, os, subprocess, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright
from brand import mark, wordmark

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
        await pg.goto(f'http://127.0.0.1:{port}/'); await pg.add_style_tag(content='.js main>section{display:block!important}')
        (SRC / 'viewbox.json').write_text(json.dumps(await pg.evaluate(MEASURE), indent=0) + '\n')
        await pg.evaluate('mountSims(document)')
        (SRC / 'prerendered.json').write_text(json.dumps(await pg.evaluate(FIRST), ensure_ascii=False, indent=0) + '\n', 'utf8')
        # 圖示
        (ASSETS / 'icon.svg').write_text(mark())
        for name, size, svg in (('icon-180', 180, mark(0, .9)), ('icon-192', 192, mark()), ('icon-512', 512, mark()), ('icon-maskable', 512, mark(0, .74))):
            q = await b.new_page(viewport={'width': size, 'height': size}); await q.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px}}</style>{svg}')
            await q.screenshot(path=ASSETS / f'{name}.png', omit_background=True); await q.close()
        # 分享預覽圖：太陽在西邊、月亮在南邊的一個傍晚，兩個在圖上剛好分開
        q = await b.new_page(viewport={'width': 1200, 'height': 630}); await q.goto(f'http://127.0.0.1:{port}/')
        dome = await q.evaluate('nowDome(skyAt(10053.906))')
        await q.evaluate(SHARE, [wordmark(), dome]); await q.evaluate('document.fonts.ready'); await q.screenshot(path=ASSETS / 'share.png')
        await b.close(); print('錯誤：', errs or '無')
    build()

SHARE = '''([wm,dome])=>{document.head.insertAdjacentHTML('beforeend','<style>body{margin:0;background:linear-gradient(#38508f,#c67a6c 96%);color:#fff;height:630px;overflow:hidden;position:relative}.t{position:absolute;left:76px;top:150px}.t .wm{height:104px;color:#fff}.o-sun{fill:#ffc53d;display:inline!important}.o-moon{display:none!important}.t h1{font-size:62px;margin:54px 0 14px}.t p{font-size:31px;line-height:1.6;margin:0}.d{position:absolute;right:16px;top:44px;width:640px}</style>');document.body.innerHTML='<div class="t">'+wm+'<h1>從地球看宇宙</h1><p>學測地球科學<br>第 2 章總複習</p></div><div class="d">'+dome+'</div>'}'''
if __name__ == '__main__': asyncio.run(main())
