# solunar

「從地球看宇宙」：學測地球科學第 2 章總複習網站。20 節觀念、156 題練習、8 個模擬器，每個選項都有詳解，附一台邊看題目邊算的科學計算機。

首頁是一頁往下滑的介紹：日全食開場、整片星空在頭上轉、太陽四季走的路、月相與日月食、宇宙膨脹，滑一下一頁，每一頁的動畫自己慢慢播，播完可以左右拖、點按鈕自己玩。下面的月曆排出到學測那天的每一個月亮，點一天就看得到月亮幾點升起、幾點落下；每做完一節的題目，那一節的月亮就圓。全站沒有外部服務，開過一次之後，離線也能用。

第 4 章「深藍的脈動」在另一個儲存庫：[tides](https://github.com/lucashsu0718/tides)。

## 打開網站

網址是 <https://lucashsu0718.github.io/solunar.github.io/>。推上 `main` 之後，大約一分鐘就會更新。

用手機的瀏覽器打開後，選「加到主畫面」，就會像 App 一樣有自己的圖示。

把儲存庫改名成 `solunar`，網址就會變短：`https://lucashsu0718.github.io/solunar/`。`solunar.github.io` 這個網址只有名叫 solunar 的帳號能用，已經有人註冊了。

## 改內容

文字和題目都在 `src/content/`。改完執行下面這行，再把變動推上 GitHub：

```
python3 src/build.py
```

只需要 Python 3。`index.html`、`sw.js`、`assets/solunar.css`、`assets/solunar.js`、`assets/sims.js` 是產生出來的，不要直接改。標題出現新的字時，程式會重做標題字型，需要 `pip install fonttools brotli`；沒裝也能用，新字會先用系統字型顯示。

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

換年度時，改 `src/ui/95-cover.js` 開頭的 `EXAM`（學測第一天），首頁的月曆就會跟著換。

## 改外觀

首頁的每一段、配色、字型都在 `src/ui/`，一段一組檔案。規則寫在 [`src/ui/README.md`](src/ui/README.md)，改之前先看。

## 檔案

| 位置 | 內容 |
|---|---|
| `src/content/` | 各節觀念、題目、附錄 |
| `src/figs/` | 觀念圖和題目附圖，都是用公式算出來再畫 |
| `src/sims/` | 模擬器 |
| `src/ui/` | 首頁的每一段、內頁樣式、共用的動畫程式 |
| `src/config.py` | 網站名稱、網址、單元 |
| `src/build.py`、`src/layout.py` | 組成 `index.html`，挑出標題字型要用的字 |
| `src/prerender.js` | 改了圖、模擬器、圖示或首頁開場才要跑，需要 Node 和 Playwright |
| `src/moon.py`、`src/stars.py` | 做月面影像、星表用，平常不用跑 |
| `src/sw.js` | 離線功能的範本 |
| `assets/app.js` | 換節、作答、錯題本、搜尋 |
| `tests/check.js` | 整站檢查 |

## 檢查

```
node tests/check.js
```

一分多鐘，會真的打開瀏覽器：每一題都作答一次、每個模擬器都動一次、每個連結都走一次，首頁用觸控、滾輪一頁一頁翻，計算機算六十幾個算式，也檢查四種螢幕寬度、日間和夜間的對比、離線、列印，以及關掉 JavaScript、從電腦直接打開檔案的樣子。第一次用要先裝：`npm i -g playwright && npx playwright install chromium`。

## 來源與授權

- 標示「學測」的題目出自大考中心歷屆試題，部分附圖依原題重繪；標示「新編」的題目與其他圖表為自製。
- 月面影像由 Ruslan Kabatsayev 用 NASA LROC 資料製作，取自 [Stellarium](https://github.com/Stellarium/stellarium/blob/master/CREDITS.md)，本站投影、裁切、打上日光，同樣以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant) 授權。
- 地球影像是 NASA 的 Blue Marble。
- 首頁的星空用依巴谷（Hipparcos）星表，取自 [d3-celestial](https://github.com/ofrohn/d3-celestial)，授權是 BSD 3-Clause。
- 標題字型是 [Inter](https://github.com/rsms/inter) 和 [Noto Sans TC](https://github.com/notofonts/noto-cjk) 的子集，授權都是 SIL Open Font License。
- 授權全文在 `assets/licenses.txt`，各項資料的出處在網站附錄的「資料來源」。
