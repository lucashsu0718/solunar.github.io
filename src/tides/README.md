# Tides：第四章的外觀

第四章的網站叫 **Tides**。首頁是一頁往下滑的介紹（像手機的產品介紹頁：一段只講一件事，畫面跟著捲動變化），
各節內頁沿用全站的閱讀器（`assets/app.js`），只換樣式。內容仍然寫在 `src/content/4-*.txt`。

## 檔案

這個資料夾的檔案依**檔名順序**接起來（`page.py` 的 `bundle()`、`home()`）：

| 檔案 | 變成 |
|---|---|
| `NN-名稱.html` | 首頁的一段，依序接在 `<section id="s0" class="home">` 裡 |
| `NN-名稱.css` | `assets/tides.css` |
| `NN-名稱.js` | `assets/tides.js`（`00-core.js` 最前，`95-cover.js` 最後） |
| `page.py` | 外框（`<head>`、導覽列、目錄）、各節開頭、目次、標題字型 |

一段首頁內容＝同一個編號的 `.html`＋`.css`＋`.js`。HTML 裡可以用 `{{n}}`（節數）、`{{total}}`（題數）、`{{sims}}`（模擬器數）。
內頁的樣式是 `9x-*.css`。

建置：`python3 src/build.py`（加 `--no-font` 可以不重做字型）。

## 設計

- **顏色**只用 `00-base.css` 的變數：`--bg --bg2 --bg3 --card --fg --fg2 --fg3 --line --hair`、強調色 `--tide`（潮水藍）、
  `--hot`（聖嬰、暖）`--cool`（反聖嬰、冷）`--ok --bad`，各有淡底色 `-s`。黑、白、銀、石墨為主，一個畫面最多一個強調色。
  `class="dark"` 的區塊永遠是深色；沒有的跟著日間／夜間配色走。
- **字**：`--display`（標題）、`--sans`（內文）。h1～h4 與 `class="d"` 的元素是「標題字」，中文用粗體的 Tides TC；
  建置時只會把這些元素裡的字收進字型，所以粗體大字一定要放在 h1～h4 或加 `class="d"`。JS 產生的標題字，把用到的字寫在任一元素的 `data-d="…"`。
  字級用 `.h-xl .h-l .h-m .eyebrow .lead .note`，數字用 `.num`。標題不會自動斷詞（`word-break:keep-all`），要換行的地方放 `<wbr>`。
- **版面**：`.band`（一段，上下留白很大）＞`.wrap`（寬 61rem；`.wrap.w` 76rem）。`.band.alt` 是淺灰底。圓角 `--r`，卡片用 `--card`＋`--shadow`。
- **按鈕**：`.btn`（實心膠囊）、`.btn.ghost`、`.btn.blue`、文字連結 `.more`（後面自動帶箭頭）。
- **進場**：加 `class="rise"` 的元素捲進畫面時浮上來，`style="--i:1"` 可以錯開。動畫只動 `opacity` 和 `transform`，緩動用 `var(--ease)`。
- 手機優先：先在 390×844 做好，再放大到 1440×900。觸控目標至少 44px。文字對比至少 4.5:1。
- `prefers-reduced-motion`：不做自動播放的動畫；跟著捲動的畫面可以保留，但不要有持續晃動的東西（`Tides.still.matches`）。

## 跟著捲動的場景

```html
<section class="scene dark tide" style="--len:420vh" aria-labelledby="tide-h">
  <div class="pin">                       <!-- 黏在畫面上，高度是整個畫面 -->
    <canvas aria-hidden="true"></canvas>  <!-- 或 <div class="stage">…SVG…</div> -->
    <div class="safe">                    <!-- 手機網址列收起時也一定看得到的範圍；字都放這裡 -->
      <div class="beat" data-at="0 .22"><h2 id="tide-h">…</h2><p>…</p></div>
      <div class="beat" data-at=".26 .48"><h3>…</h3><p>…</p></div>
    </div>
  </div>
</section>
```

- `--len` 是這一段要捲多長；`.pin` 黏住的期間，進度 `p` 從 0 走到 1。
- `.beat` 是字幕，`data-at="起 迄"`（進度）。預設在左下，`.top` 在上面，`.mid` 置中，`.r` 靠右（寬螢幕）。
- 沒有 JavaScript 時場景不黏住、字幕依序排下來；所以字幕的文字本身要讀得懂，重要的知識不能只在畫面裡。
- 沒有 WebGL 時 `.scene` 會加上 `no-gl`：畫布隱藏，`<div class="still">` 顯示。每個場景都要有一張靜態的替代畫面（SVG 或漸層）。

```js
Tides.add(() => {                                   // 首頁第一次顯示時才執行
  const el = document.querySelector('.tide'); if (!el) return;
  const cap = Tides.captions(el); let g;
  const me = Tides.scene(el, {
    live: true,                                     // 畫面自己會動（海浪、雲）；只跟捲動走的場景不要設
    start() { g = Tides.stage(el, FRAG); if (g) g.onload = () => me.redraw() },   // 快捲到時才建立
    frame(p, t, dt) { cap(p); if (g) g.set({ k: Tides.ramp(p, .2, .5) }).draw(t, dt) },   // p 已經做過平滑
    rest() {}                                       // 離開畫面很遠時
  });
});
```

- `Tides.ramp(p, a, b)`：p 從 a 到 b 時由 0 平滑變成 1。`Tides.clamp`、`Tides.mix`、`Tides.css('--tide')`。
- `Tides.stage(el, frag, {pixels})`：在 `el` 裡的 `<canvas>` 上跑一段片段著色器，回傳 `{set, texture, draw, fit, onload}`；沒有 WebGL 回傳 `null`。
  著色器已內建 `uniform vec2 R`（畫布像素）、`uniform float T`（秒）、`hash noise fbm`、`film(c, gl_FragCoord.xy)`（色調映射＋抖色）。
  `g.set({名字: 數字或陣列})`、`g.texture('名字', Tides.asset('earth.webp'), {mip:true, wrap:true})`。畫布解析度會自動依裝置調整，慢的裝置會自動降。
- 圖片路徑一律用 `Tides.asset('檔名')`（`assets/` 底下）。
- 只在看得到的時候畫；不要自己開 `requestAnimationFrame` 迴圈、不要攔截捲動。
- 開發時在網址加 `?only=tide`，就只跑 `.tide` 那一個場景（其他場景不啟動，截圖比較快）。
- 連到某一節：`<a href="#s9" data-go="9">`；捲到首頁的某一段：`<button data-to="idx">`。不要用其他 `#` 網址。

## 不能動的

- 作答紀錄的鑰匙 `solunar-4`、題目文字（紀錄綁在題目內容上）。
- `assets/app.js` 需要的 id 與 class（`#toc #tocX #btnToc #btnTheme #find #hits #tocList .now-at .read .q .ops .op .why .act …`）。
- 內容的正確性：數字與說法以 `src/content/4-*.txt` 為準（課本為標準），首頁的文案不可以出現內容檔沒有的數字。
