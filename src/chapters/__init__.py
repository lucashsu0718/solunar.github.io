"""每一章一個檔。build.py 需要這些名稱：

ID, CHAR, NAME   章次、代表這一章的一個字、章名
PATH, BASE       網頁放在哪個資料夾（結尾要有 /，根目錄是空字串），以及從那裡回到根目錄的路徑
KEY              作答紀錄在 localStorage 的鑰匙。上線後不要改，改了紀錄就找不到
FILES, UNITS     內容檔與單元：（名稱，這個單元回答的問題）。單元代號結尾的小寫字母不會顯示
FIGS             載入時會把圖登記到 figs.F 的模組
SCRIPTS, STYLES  這一章額外需要的程式與樣式（在 assets/）
SHARE, FIND      分享預覽圖的檔名、搜尋框的例子
gauge(i)         首頁目次上，第 i 節的進度
desc(n, total)   網頁說明；home(...) 首頁
"""
from . import ch2, ch4

CHAPTERS = [ch2, ch4]
