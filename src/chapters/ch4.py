"""第 4 章　深藍的脈動。這一章的網站叫 Tides，外觀寫在 src/tides/（首頁是一頁往下滑的介紹）。"""
import sys
from tides import page

ID, CHAR, NAME = '4', '潮', '深藍的脈動'
PATH, BASE, KEY = 'ch4/', '../', 'solunar-4'          # KEY 上線後不能改：作答紀錄存在這個名字底下
TITLE = 'Tides｜深藍的脈動'
FILES = ['4-1a', '4-1b', '4-2a', '4-2b', '4-2c', '4-3', '4-appendix']
UNITS = {
    '4-1': ('海洋的結構', '海水有多鹹、多冷？'), '4-2a': ('波浪與海岸', '浪把什麼送到岸邊？'), '4-2b': ('潮汐', '海面為什麼天天漲退？'),
    '4-2c': ('海流', '海水往哪裡流？'), '4-3': ('海洋與氣候', '海洋怎麼牽動天氣？'), '附錄': ('考前與查閱', '考前翻這裡')}
FIGS = 'figs4'
SCRIPTS, STYLES = ('sims.js', 'sims4.js', 'tides.js'), ('tides.css',)
BASE_FILES = ('tides-sans.woff2', 'tides-tc.woff2')   # 不用全站的 style.css 和明體
IMAGES = ('earth.webp', 'earth-h.webp')
SHARE, FIND = 'share4.jpg', '湧升流'

def gauge(i): return f'<i class="lv pg" data-n="{i}" role="img"></i>'

def desc(n, total): return f'學測地球科學第 4 章總複習：{n} 節觀念、{total} 題練習，每個選項都有詳解。往下滑，從潮汐一路看到聖嬰。'

prepare, fonts, home, opener = page.bundle, page.headline_font, page.home, page.opener
def frame(**k): return page.frame(sys.modules[__name__], **k)
