"""第 4 章　深藍的脈動：水遇上日和月，合起來是「潮」。"""
ID, CHAR, NAME = '4', '潮', '深藍的脈動'
PATH, BASE, KEY = 'ch4/', '../', 'solunar-4'
FILES = ['4-1a', '4-1b', '4-2a', '4-2b', '4-2c', '4-3', '4-appendix']
UNITS = {
    '4-1': ('海洋的結構', '海水有多鹹、多冷？'), '4-2a': ('波浪與海岸', '浪把什麼送到岸邊？'), '4-2b': ('潮汐', '海面為什麼天天漲退？'),
    '4-2c': ('海流', '海水往哪裡流？'), '4-3': ('海洋與氣候', '海洋怎麼牽動天氣？'), '附錄': ('考前與查閱', '考前翻這裡')}
FIGS = 'figs4'
SCRIPTS, STYLES = ('sims.js', 'sims4.js', 'tide.js'), ('ocean.css',)
SHARE, FIND = 'share4.jpg', '湧升流'

def gauge(i): return f'<i class="lv pg" data-n="{i}" role="img"></i>'

def desc(n, total): return f'學測地球科學第 4 章總複習：{n} 節觀念、{total} 題練習，每個選項都有詳解。做完一節的題目，那一節就滿潮。'

def home(n, total, book, chapters, link):
    return f"""<section id="s0" class="on" data-t="首頁">
<header class="hero sea"><div class="sky"><span class="sun"></span><canvas class="moon" width="480" height="480"></canvas></div><div class="deep"><span>混合層</span><span>斜溫層</span><span>深水層</span></div><p class="ming" aria-hidden="true"><span>潮</span><span>潮</span></p><h1>深藍的脈動</h1></header>
<p class="nojs-msg">這個瀏覽器沒有啟動互動功能，題目詳解會全部攤開。用 Chrome 或 Safari 開啟，就能作答、操作模擬器和收錯題。</p>
<div class="say"><p class="big">水遇上日和月，就是潮。</p><p>月亮拉動海面，風推動洋流，冷和鹹讓海水下沉。學測地球科學第 4 章，{n} 節觀念、{total} 題練習，每個選項都有詳解。</p></div>
{chapters}
<div class="until"><p class="big"></p><div class="tides"></div><p class="now"></p></div>
<div class="start"><p>近三年的學測，潮汐考了兩次（113、115），聖嬰和洋流考了一次（114）。時間不多，先練這兩塊。正常、聖嬰、反聖嬰三種年份，各地的天氣、氣壓、風向、海溫差在哪裡，{link("18", "第 18 節")}一個地方一個地方對照。</p><a class="cta" href="#s17" data-go="17">先練聖嬰</a><a class="cta" href="#s9" data-go="9">先練潮汐</a><a class="cta two" id="resume" href="#s1" data-go="1" hidden></a><span id="total"></span></div>
{book}
<footer class="foot"><p>作答紀錄只存在這台裝置，不會上傳。開過一次之後，沒有網路也能用。</p><p>「學測」題出自大考中心歷屆試題，附圖重繪；標「老師講義」的是上課講義裡的題目；「課本改編」「學測改編」「新編」的文字與圖表為自製。{link("D", "資料來源")}</p></footer></section>"""
