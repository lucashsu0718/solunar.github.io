# solunar

「從地球看宇宙」：學測地球科學第 2 章總複習網站。20 節觀念、156 題練習，每個選項都有詳解。

左日右月，合起來是「明」。首頁的月亮是今天的月相，下面排出到學測那天的每一個月亮；每做完一節的題目，那一節的月亮就圓。全站沒有外部服務，開過一次之後，離線也能用。

## 打開網站

GitHub 免費方案要公開的儲存庫才能用 GitHub Pages。用瀏覽器操作一次就好：

1. **Settings → General**，最下面 Danger Zone，**Change visibility** 改成 public。
2. **Settings → Pages**，Branch 選 `main`、資料夾選 `/ (root)`，按 **Save**。
3. 等幾分鐘，打開 <https://lucashsu0718.github.io/solunar.github.io/>。

把儲存庫改名成 `solunar`，網址就會變短：`https://lucashsu0718.github.io/solunar/`。`solunar.github.io` 這個網址只有名叫 solunar 的帳號能用，已經有人註冊了。

## 改內容

文字和題目都在 `src/content/`。改完執行下面這行，再把變動推上 GitHub：

```
python3 src/build.py
```

只需要 Python 3。`index.html` 和 `sw.js` 是產生出來的，不要直接改。內容出現新的字時，程式會重做字型，需要 `pip install fonttools brotli`；沒裝也能用，新字會先用系統字型顯示。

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
- 作答紀錄認的是題目內容，新增或刪除題目，不會弄亂已經做過的紀錄。

換年度時，改 `assets/moon.js` 開頭的 `EXAM`（學測第一天），首頁的月曆就會跟著換。

## 檔案

| 位置 | 內容 |
|---|---|
| `src/content/` | 各節觀念、題目、附錄 |
| `src/figs.py`、`src/qfigs.py` | 觀念圖、題目附圖（都是用公式算出來再畫） |
| `src/build.py` | 組成 `index.html`，挑出字型要用的字 |
| `src/prerender.py` | 改了圖、模擬器或圖示才要跑，需要 Playwright 和 Chrome |
| `src/moon.py` | 做月面影像用，平常不用跑 |
| `assets/moon.js` | 首頁的月亮與月曆、各節開頭的月亮 |
| `assets/sims.js` | 模擬器 |
| `assets/app.js`、`assets/style.css` | 作答、錯題本、搜尋、排版 |

## 來源與授權

- 標示「學測」的題目出自大考中心歷屆試題，部分附圖依原題重繪；標示「新編」的題目與其他圖表為自製。
- 月面影像由 Ruslan Kabatsayev 用 NASA LROC 資料製作，取自 [Stellarium](https://github.com/Stellarium/stellarium/blob/master/CREDITS.md)，本站投影、裁切、打上日光，同樣以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant) 授權。
- 字型是[仙人掌明體](https://github.com/MoonlitOwen/CactusSerif)的子集，字標的字母取自 [Jost](https://github.com/indestructible-type/Jost)，授權都是 SIL Open Font License。全文在 `assets/licenses.txt`。
