"""solunar 的設定：網址、單元、內容檔、考試日期以外的文字。版面在 layout.py 和 ui/，內容在 content/。"""
NAME = '從地球看宇宙'
TITLE = f'solunar｜{NAME}'
URL = 'https://lucashsu0718.github.io/solunar.github.io/'      # 儲存庫改名的話，這裡跟著改
SHARE = 'https://raw.githubusercontent.com/lucashsu0718/solunar.github.io/main/assets/share.jpg'      # 分享預覽圖要寫完整網址；儲存庫改名後這個網址仍然有效
KEY = 'solunar'                                     # 作答紀錄與配色在 localStorage 的鑰匙。不要改，改了紀錄就找不到
FILES = ['2-1', '2-2', '2-x', '2-3', '2-4', '3-appendix']      # src/content/ 裡的檔案，依序
# 單元：代號 →（名稱，這個單元回答的問題）
UNITS = {
    '2-1': ('地球外的太空', '我們住在哪裡？'), '2-2': ('從地球看星空', '抬頭看到什麼？'), '專題': ('月球與行星', '月亮和行星什麼時候看得到？'),
    '2-3': ('恆星亮度與顏色', '一點星光透露了什麼？'), '2-4': ('膨脹中的宇宙', '宇宙往哪裡去？'), '附錄': ('考前與查閱', '考前翻這裡')}
FIND = '滿月'                                       # 搜尋框裡的例子

def desc(n, total): return f'學測地球科學第 2 章總複習：{n} 節觀念、{total} 題練習，每個選項都有詳解。往下滑，從頭頂的星空一路看到宇宙的第一道光。'
