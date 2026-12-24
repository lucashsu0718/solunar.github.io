# solunar

學測地球科學總複習網站，一章一章加上去，每個選項都有詳解。

| 章 | 網址 | 內容 |
|---|---|---|
| 第 2 章　從地球看宇宙 | `/` | 20 節觀念、156 題 |
| 第 4 章　深藍的脈動 | `/ch4/` | 19 節觀念、214 題 |

第 2 章左日右月，合起來是「明」：首頁的月亮是今天的月相，每做完一節的題目，那一節的月亮就圓。第 4 章是水遇上日和月，合起來是「潮」：首頁的水面跟著日、月的引潮力升降，每做完一節，那一節就滿潮。各章的作答紀錄分開存，配色共用。全站沒有外部服務，開過一次之後，離線也能用。

## 打開網站

GitHub 免費方案要公開的儲存庫才能用 GitHub Pages。用瀏覽器操作一次就好：

1. **Settings → General**，最下面 Danger Zone，**Change visibility** 改成 public。
2. **Settings → Pages**，Branch 選 `main`、資料夾選 `/ (root)`，按 **Save**。
3. 等幾分鐘，打開 <https://lucashsu0718.github.io/solunar.github.io/>。

把儲存庫改名成 `solunar`，網址就會變短：`https://lucashsu0718.github.io/solunar/`。`solunar.github.io` 這個網址只有名叫 solunar 的帳號能用，已經有人註冊了。

## 改內容

文字和題目都在 `src/content/`：`2-…` 和 `3-appendix` 是第 2 章，`4-…` 是第 4 章。改完執行下面這行，再把變動推上 GitHub：

```
python3 src/build.py
```

只需要 Python 3。`index.html`、`ch4/index.html`、`assets/sims4.js` 和 `sw.js` 是產生出來的，不要直接改。內容出現新的字時，程式會重做字型，需要 `pip install fonttools brotli`；沒裝也能用，新字會先用系統字型顯示。

一節的第一行：

```
#S 12|月相與~月球的視運動|專題|114
```

依序是節次、標題（`~` 是可以換行的地方）、單元、近三年學測考過的年度（可省略）。

題目的寫法：

```
#Q 新編|single|C|core
題幹
A. 選項 :: 這個選項為什麼對或錯
B. 選項 :: 說明
C. 選項 :: 說明
D. 選項 :: 說明
= 補充說明（可省略）
```

- 第一行依序是出處、題型（`single` 單選、`multi` 多選、`open` 問答）、答案、`core`（核心題，可省略）。要附圖就再加 `|fig:圖名`。
- 少寫一個選項說明、答案和「應選幾項」對不起來，程式會停下來告訴你是哪一題。
- 出處裡有「老師講義」的題目，和 `[box teacher|標題]` 框起來的重點，會自動收進附錄的「老師強調總整理」。
- 作答紀錄認的是題目內容，新增或刪除題目，不會弄亂已經做過的紀錄。

換年度時，改 `assets/moon.js` 和 `assets/tide.js` 開頭的 `EXAM`（學測第一天），首頁的月曆和潮汐就會跟著換。

## 加一章

在 `src/chapters/` 新增一個檔案（照 `ch4.py` 的樣子，欄位的說明在 `src/chapters/__init__.py`），把它加進 `CHAPTERS`，內容放 `src/content/`。還沒寫完時用 `python3 src/build.py --partial`，會跳過還沒有的檔案。

## 檔案

| 位置 | 內容 |
|---|---|
| `src/content/` | 各節觀念、題目、附錄 |
| `src/chapters/` | 每一章的設定：網址、單元、首頁、用到的程式 |
| `src/figs.py`、`src/qfigs.py` | 第 2 章的觀念圖、題目附圖（都是用公式算出來再畫） |
| `src/figs4/` | 第 4 章的圖，一個主題一個檔案；`map.json` 是海岸線 |
| `src/sims4/` | 第 4 章的模擬器，合併成 `assets/sims4.js` |
| `src/build.py` | 組成每一章的網頁，挑出字型要用的字 |
| `src/prerender.py` | 改了圖、模擬器或圖示才要跑，需要 Playwright 和 Chrome |
| `src/moon.py` | 做月面影像用，平常不用跑 |
| `assets/moon.js` | 首頁的月亮與月曆、各節開頭的月亮 |
| `assets/tide.js`、`assets/ocean.css` | 第 4 章首頁的水面與潮汐曲線、各節開頭的水尺 |
| `assets/sims.js` | 第 2 章的模擬器，和各章共用的繪圖工具 |
| `assets/app.js`、`assets/style.css` | 作答、錯題本、搜尋、排版 |

## 來源與授權

- 標示「學測」的題目出自大考中心歷屆試題，附圖依原題重繪；標示「老師講義」的是上課講義裡的題目；標示「課本改編」「學測改編」「新編」的題目與其他圖表為自製。每一章的附錄列出完整的資料來源。
- 海岸線取自 [Natural Earth](https://www.naturalearthdata.com/)（公有領域）。
- 月面影像由 Ruslan Kabatsayev 用 NASA LROC 資料製作，取自 [Stellarium](https://github.com/Stellarium/stellarium/blob/master/CREDITS.md)，本站投影、裁切、打上日光，同樣以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant) 授權。
- 字型是[仙人掌明體](https://github.com/MoonlitOwen/CactusSerif)的子集，字標的字母取自 [Jost](https://github.com/indestructible-type/Jost)，授權都是 SIL Open Font License。全文在 `assets/licenses.txt`。
