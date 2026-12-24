# 外觀：首頁的每一段與內頁的樣式

首頁是一頁往下滑的介紹，像手機的產品介紹頁：一段只講一件事，畫面跟著捲動變化。各節內頁由 `assets/app.js` 一次顯示一節。

## 檔案

這個資料夾的檔案依**檔名順序**接起來（`src/build.py`、`src/layout.py`）：

| 檔案 | 變成 |
|---|---|
| `NN-名稱.html` | 首頁的一段，依序接在 `<section id="s0" class="home">` 裡 |
| `NN-名稱.css` | `assets/solunar.css` |
| `NN-名稱.js` | `assets/solunar.js`（`00-core.js` 最前，`95-cover.js` 最後） |
| `tc.chars` | 標題字型收了哪些字，建置時自動更新 |

一段首頁內容＝同一個編號的 `.html`＋`.css`＋`.js`。HTML 裡可以用 `{{n}}`（節數）、`{{total}}`（題數）、`{{sims}}`（模擬器數）、`{{index}}`（目次）。
內頁的樣式是 `90-read.css`（文章）、`91-quiz.css`（題目）、`92-sims.css`（模擬器）、`93-toc.css`（目錄抽屜）、`94-print.css`（列印）。

## 設計

- **顏色**只用 `00-base.css` 的變數：`--bg --bg2 --bg3 --card --fg --fg2 --fg3 --line --hair`、強調色 `--accent`（日光金）、
  `--hot`（紅移、低溫）`--cool`（藍移、高溫）`--ok --bad`，各有淡底色 `-s`。銀是月，金是日。黑、白、銀、石墨為主，一個畫面最多一個強調色。
  `class="dark"` 的區塊永遠是深色；沒有的跟著日間／夜間配色走。
- **字**：`--display`（標題）、`--sans`（內文）。h1～h4 與 `class="d"` 的元素是「標題字」，中文用粗體的 Solunar TC；
  建置時只會把這些元素裡的字收進字型，所以粗體大字一定要放在 h1～h4 或加 `class="d"`。JavaScript 產生的標題字，把用到的字寫在任一元素的 `data-d="…"`。
  字級用 `.h-xl .h-l .h-m .eyebrow .lead .note`，數字用 `.num`。標題不會自動斷詞（`word-break:keep-all`），要換行的地方放 `<wbr>`。
- **版面**：`.band`（一段，上下留白很大）＞`.wrap`（寬 61rem；`.wrap.w` 76rem）。`.band.alt` 是淺灰底。圓角 `--r`，卡片用 `--card`＋`--shadow`。
- **按鈕**：`.btn`（實心膠囊）、`.btn.ghost`、文字連結 `<a class="more">`（後面自動帶箭頭）。
- **進場**：加 `class="rise"` 的元素捲進畫面時浮上來，`style="--i:1"` 可以錯開。動畫只動 `opacity` 和 `transform`，緩動用 `var(--ease)`。
- 手機優先：先在 390×844 做好，再放大到 1440×900。觸控目標至少 44px。文字對比至少 4.5:1。
- `prefers-reduced-motion`：不做自動播放的動畫；跟著捲動的畫面可以保留，但不要有持續晃動的東西（`Solunar.still.matches`）。
- 每一段自己的 class、id、CSS 變數都用那一段的名字開頭（`moon-…`、`hl-…`），才不會互相影響。

## 跟著捲動的場景

```html
<section class="scene dark sky" style="--len:420vh" aria-labelledby="sky-h">
  <div class="pin">                       <!-- 黏在畫面上，高度是整個畫面 -->
    <canvas aria-hidden="true"></canvas>  <!-- 或 <div class="stage">…SVG…</div> -->
    <div class="safe">                    <!-- 手機網址列收起時也一定看得到的範圍；字都放這裡 -->
      <div class="beat" data-at="0 .22"><h2 id="sky-h">…</h2><p>…</p></div>
      <div class="beat" data-at=".26 .48"><h3>…</h3><p>…</p></div>
    </div>
  </div>
</section>
```

- `--len` 是這一段要捲多長；`.pin` 黏住的期間，進度 `p` 從 0 走到 1。沒有 `.pin` 的段落，`p` 是從畫面下緣進來（0）到上緣離開（1）。
- `.beat` 是字幕，`data-at="起 迄"`（進度）。預設在左下，`.top` 在上面，`.mid` 置中，`.r` 靠右（寬螢幕）。
- 沒有 JavaScript 時場景不黏住、字幕依序排下來；所以字幕的文字本身要讀得懂，重要的知識不能只在畫面裡。
- 沒有 WebGL 時 `.scene` 會加上 `no-gl`：畫布隱藏，`class="still"` 的元素顯示。每個場景都要有一張靜態的替代畫面（SVG 或漸層）。

```js
Solunar.add(() => {                                   // 首頁第一次顯示時才執行
  const el = document.querySelector('.sky'); if (!el) return;
  const cap = Solunar.captions(el); let g;
  const me = Solunar.scene(el, {
    live: true,                                     // 畫面自己會動；只跟捲動走的場景不要設
    start() { g = Solunar.stage(el, FRAG); if (g) g.onload = () => me.redraw() },   // 快捲到時才建立
    frame(p, t, dt) { cap(p); if (g) g.set({ k: Solunar.ramp(p, .2, .5) }).draw(t, dt) },   // p 已經做過平滑
    rest() {}                                       // 離開畫面很遠時
  });
});
```

- `Solunar.ramp(p, a, b)`：p 從 a 到 b 時由 0 平滑變成 1。`Solunar.clamp`、`Solunar.mix`、`Solunar.css('--accent')`。
- `Solunar.stage(el, frag, {pixels})`：在 `el` 裡的 `<canvas>` 上跑一段片段著色器，回傳 `{set, texture, draw, fit, onload}`；沒有 WebGL 回傳 `null`。
  著色器已內建 `uniform vec2 R`（畫布像素）、`uniform float T`（秒）、`hash noise fbm`、`film(c, gl_FragCoord.xy)`（色調映射＋抖色）。
  `g.set({名字: 數字或陣列})`、`g.texture('名字', Solunar.asset('earth.webp'), {mip:true, wrap:true})`。畫布解析度會自動依裝置調整，慢的裝置會自動降。
- 圖片路徑一律用 `Solunar.asset('檔名')`（`assets/` 底下）。
- 跟著日間／夜間變色的畫布：`Solunar.theme(() => { 重讀 Solunar.css('--bg')…; me.redraw() })`。
- 真實的星空：`Solunar.stars()`（5 等以內的 1,627 顆：`ra dec mag bv name`，角度都是度）、`Solunar.lines()`（星座連線）、`Solunar.tint(bv)`（星星的顏色），資料在 `01-stars.js`，由 `src/stars.py` 產生。
- 日、月的真實位置：`skyAt(J)`、`skyNow(date)`、`phaseName(e)`（`src/sims/00-core.js`）。月亮：`<i class="ph" style="--k:7;--s:3rem"></i>`，`--k` 0 新月、7 上弦、15 滿月、22 下弦。
- 只在看得到的時候畫；不要自己開 `requestAnimationFrame` 迴圈、不要攔截捲動。
- 導覽列的深淺自動跟著段落走。段落中途換深淺時，自己呼叫 `Solunar.bar('dark')` 或 `Solunar.bar('light')`。
- 開發時在網址加 `?only=sky`，就只跑 `.sky` 那一個場景（其他場景不啟動，截圖比較快）。
- 連到某一節：`<a href="#s9" data-go="9">`；捲到首頁的某一段：`<button data-to="idx">`。不要用其他 `#` 網址。

## 不能動的

- 作答紀錄的鑰匙 `solunar`、題目文字（紀錄綁在題目內容上）。
- `assets/app.js` 需要的 id 與 class（`#toc #tocX #btnToc #btnTheme #find #hits #tocList .now-at .read .q .ops .op .why .act …`）。
- 內容的正確性：數字與說法以 `src/content/` 為準（課本為標準），首頁的文案不可以出現內容檔沒有的數字。
