"""第 2 章　從地球看宇宙：左日右月，合起來是「明」。"""
ID, CHAR, NAME = '2', '明', '從地球看宇宙'
PATH, BASE, KEY = '', '', 'solunar'
FILES = ['2-1', '2-2', '2-x', '2-3', '2-4', '3-appendix']
UNITS = {
    '2-1': ('地球外的太空', '我們住在哪裡？'), '2-2': ('從地球看星空', '抬頭看到什麼？'), '專題': ('月球與行星', '月亮和行星什麼時候看得到？'),
    '2-3': ('恆星亮度與顏色', '一點星光透露了什麼？'), '2-4': ('膨脹中的宇宙', '宇宙往哪裡去？'), '附錄': ('考前與查閱', '考前翻這裡')}
FIGS = 'qfigs'
SCRIPTS, STYLES = ('sims.js', 'moon.js'), ()
SHARE, FIND = 'share.jpg', '大距'

def gauge(i): return f'<i class="ph pg" data-n="{i}" role="img"></i>'

def desc(n, total): return f'學測地球科學第 2 章總複習：{n} 節觀念、{total} 題練習，每個選項都有詳解。做完一節的題目，那一節的月亮就圓。'

def home(n, total, book, chapters, link, **_):
    return f"""<section id="s0" class="on" data-t="首頁">
<header class="hero"><div class="day"><span class="sun"></span></div><div class="night"><canvas class="moon" width="720" height="720"></canvas></div><p class="ming" aria-hidden="true"><span>明</span><span>明</span></p><h1>從地球看宇宙</h1></header>
<p class="nojs-msg">這個瀏覽器沒有啟動互動功能，題目詳解會全部攤開。用 Chrome 或 Safari 開啟，就能作答、操作模擬器和收錯題。</p>
<div class="say"><p class="big">日和月，合起來是明。</p><p>看懂太陽和月亮怎麼走，這一章就明白了。學測地球科學第 2 章，{n} 節觀念、{total} 題練習，每個選項都有詳解。</p></div>
{chapters}
<div class="until"><p class="big"></p><ol class="moons"></ol><p class="now"></p></div>
<div class="start"><p>建議先練第 6 到 15 節「從地球看天空」。前一節是後一節的工具，照順序走最省力。</p><a class="cta" href="#s6" data-go="6">從第 6 節開始</a><a class="cta two" id="resume" href="#s1" data-go="1" hidden></a><span id="total"></span></div>
{book}
<footer class="foot"><p>太陽和月亮的位置在你的瀏覽器裡即時計算。作答紀錄只存在這台裝置，不會上傳。開過一次之後，沒有網路也能用。</p><p>「學測」題出自大考中心歷屆試題，部分附圖重繪；「新編」題與其他圖表為自製。月面影像由 Ruslan Kabatsayev 用 NASA LROC 資料製作（取自 Stellarium），本站裁切並打光，以 <a class="nw" href="https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant">CC BY-SA 4.0</a> 授權。{link("C", "資料來源")}</p></footer></section>"""
