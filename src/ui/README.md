# 外觀：首頁的每一段與內頁的樣式

首頁像手機的產品介紹頁：滑一下到下一頁，一頁只講一件事，到了那一頁，動畫自己播完，再換讀的人動手。各節內頁由 `assets/app.js` 一次顯示一節。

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
- `prefers-reduced-motion`：什麼都不自動播，每一頁直接是播完的樣子，還是可以自己拖；不要有持續晃動的東西（`Solunar.still.matches`）。
- 每一段自己的 class、id、CSS 變數都用那一段的名字開頭（`moon-…`、`hl-…`），才不會互相影響。

## 一頁一頁的場景

滑一下只到下一頁；到了以後，動畫照自己的速度播完，不跟手指；播完，控制列亮起來，換讀的人動手。這三件事都在 `02-pages.js`，場景只要寫「進度是 p 的時候，畫面長什麼樣子」。

```html
<section class="scene dark sky" aria-labelledby="sky-h">
  <div class="pin">                       <!-- 黏在畫面上，高度是整個畫面 -->
    <canvas aria-hidden="true"></canvas>  <!-- 或 <div class="stage">…SVG…</div> -->
    <div class="safe">                    <!-- 手機網址列收起時也一定看得到的範圍；字都放這裡 -->
      <div class="beat" data-at="0 .10" data-s="0 5"><h2 id="sky-h">…</h2><p>…</p></div>
      <div class="beat" data-at=".16 .37" data-s="1.6 7" data-ask="左右拖，讓星星轉"><h3>…</h3><p>…</p></div>
    </div>
  </div>
</section>
```

每一個 `.beat` 是一頁，也是那一頁的字幕。整個場景的畫面由一個進度 `p`（0 到 1）決定，`p` 由時間推著走：

| 寫在 `.beat` 上 | 意思 |
|---|---|
| `data-at="起 迄"` | 這一頁的動畫從 p 的哪裡播到哪裡。上一頁的迄到這一頁的起，是鏡頭飛過來的路。可以多寫第三個數字：那一段路前面畫面不動時，直接從那裡開始飛 |
| `data-s="飛 播"` | 飛過來幾秒、播幾秒。大多是飛 0.6～3 秒、播 3～10 秒：看得清楚，又不用等。要讀三、四樣東西的才更長 |
| `data-ask="…"` | 播完以後控制列上的字。有寫才可以拖。寫成 `早上｜傍晚`，兩個詞就分在把手的兩邊 |
| `data-flip` | 畫面是往左走的，手指往左拖才是往前。手指往哪裡，東西就要往哪裡走；做完兩個方向都拖拖看 |
| `data-rest="p"` | 播完再慢慢走回 p 停著。最後一格不是最好看的那一格時用，例如太陽下山了，要回到正午 |
| `data-late=".6"` | 飛了六成，字幕才出現。上一頁的東西還沒退場時用，字才不會疊在畫面上 |
| `data-quiet` | 控制列縮成右下角一顆圓鈕（開場用） |

字幕預設在左下，`.top` 在上面，`.mid` 置中，`.r` 靠右（寬螢幕）。控制列、頁碼點、停靠點都由程式加進去。

```js
Solunar.add(() => {                                   // 首頁第一次顯示時才執行
  const el = document.querySelector('.sky'); if (!el) return; let g;
  const me = Solunar.scene(el, {
    live: true,                                     // 畫面自己還會動（日冕）；不會動的不要設。停下來五秒就慢慢靜止，不搶注意力，也不耗電
    start() {                                       // 快看到時叫一次。傳回 false：沒有會動的畫面，控制列就不叫人拖
      g = Solunar.stage(el, FRAG); if (!g) return false; g.onload = () => me.redraw();
    },
    frame(p, t, dt) { if (g) g.set({ k: Solunar.ramp(p, .2, .5) }).draw(t, dt) },
    rest() {}                                       // 離開畫面時
  });
});
```

- 同一個 p 一定要畫出同一個畫面：重播、往回拖、直接換頁都靠這一點。
- 場景裡自己的按鈕：`me.to(p)` 停下自動播放、走到 p（`me.to(p, true)` 直接換過去）；`me.page(i)` 換到第 i 頁（從 0 算）。
- 不在場景裡、只播一次的動畫：`Solunar.play(el, 秒, k => …)`，露出一半時從 0 播到 1，不要超過 5 秒。例：開場之後那段話，一句一句亮起來。
- 一張一張輪流播：`Solunar.reel(el, 放播放鈕的元素, 每張幾秒, {next, tick, again})`，附播放／暫停鈕；讀的人自己動手時叫 `.stop()`。例：重點卡片、月曆一天一天播。
- 沒有 JavaScript 時場景不黏住、字幕依序排下來；所以字幕的文字本身要讀得懂，重要的知識不能只在畫面裡。
- 沒有 WebGL 時 `.scene` 會加上 `no-gl`：畫布隱藏，`class="still"` 的元素顯示。每個場景都要有一張靜態的替代畫面（SVG 或漸層）。

### 告訴讀的人「這裡可以動」

一種樣子只有一個意思，亮三下就停（不到 5 秒）：

- **發亮的框**：這裡可以拖、可以選。控制列播完自己會亮；其他地方用 `Solunar.hint(el, {…})`，場景裡的按鈕加 `page: i`，那一頁播完才亮。動過手就不再亮。
- **往外盪開的圓圈箭頭**：點下去會到別的地方（重點卡片、小格子）。
- **往下的箭頭**（`<button class="down" data-next>`）：往下滑。
- 字只在需要時加，寫「動作，會怎樣」：「左右拖，換緯度」「點一天，看月亮幾點升、幾點落」。控制列上的字十個字以內，橫放的手機才放得下。

### 翻頁

手指碰著的時候由瀏覽器捲，程式不攔截；放手以後由 `02-pages.js` 接手，順著手指的速度慢下來，停在下一頁。這樣再用力也只翻一頁，輕輕滑也翻得過去。
只靠瀏覽器的 scroll-snap 不夠：很用力時會衝過兩頁，滑得慢又會彈回去（iPhone 停得準，就交給它）。滾輪、觸控板、鍵盤也是一次一頁。
兩指放大來看、或開了「減少動態」的時候也要對：放大時不翻頁，減少動態時直接到。
比畫面高的段落（`.tall`，自動加上）裡照平常捲，到頭或到尾先停住，再滑一下才翻頁。所以一段 `.band` 最好剛好一個畫面高。

做法參考：[捲動不要被搶走](https://www.nngroup.com/articles/scrolljacking-101/)、[怎麼提示看不見的手勢](https://m1.material.io/growth-communications/gesture-education.html)、[超過 5 秒的動畫要能暫停](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide)。

### 科學計算機

`03-calc.js`、`03-calc.css`，按導覽列的圖示打開（圖示在 `src/layout.py`）。Tides 和 solunar 兩個網站要一模一樣，只差 `Tides`／`Solunar` 這個名字，改了一邊就要改另一邊。

- 面板不蓋住整頁：手機開著的時候，上面的題目照樣能捲、能作答；往下拖只留答案，再往下拖就關掉。打開目錄時會自動關上。
- 算式怎麼存、先算什麼，寫在 `03-calc.js` 開頭。`×10ⁿ` 和前面的數字黏成一個數，所以 6×10³÷2×10³ 是 3；`√` 只管緊跟在後面的那個數。看得出來的算式和真的在算的要一致：會看錯的地方（3² 再平方）自動加括號。
- 「常數」清單在 `CONST`，數字要和各章內容檔一樣。
- 紀錄和角度單位存在 `localStorage` 的「鑰匙-calc」，和作答紀錄分開。
- 改完跑 `node tests/check.js calc`。

### 其他工具

- `Solunar.ramp(p, a, b)`：p 從 a 到 b 時由 0 平滑變成 1。`Solunar.clamp`、`Solunar.mix`、`Solunar.css('--accent')`。
- `Solunar.stage(el, frag, {pixels})`：在 `el` 裡的 `<canvas>` 上跑一段片段著色器，回傳 `{set, texture, draw, fit, onload}`；沒有 WebGL 回傳 `null`。
  著色器已內建 `uniform vec2 R`（畫布像素）、`uniform float T`（秒）、`hash noise fbm`、`film(c, gl_FragCoord.xy)`（色調映射＋抖色）。
  `g.set({名字: 數字或陣列})`、`g.texture('名字', Solunar.asset('earth.webp'), {mip:true, wrap:true})`。畫布解析度會自動依裝置調整，慢的裝置會自動降。
- 圖片路徑一律用 `Solunar.asset('檔名')`（`assets/` 底下）。
- 跟著日間／夜間變色的畫布：`Solunar.theme(() => { 重讀 Solunar.css('--bg')…; me.redraw() })`。
- 真實的星空：`Solunar.stars()`（5 等以內的 1,627 顆：`ra dec mag bv name`，角度都是度）、`Solunar.lines()`（星座連線）、`Solunar.tint(bv)`（星星的顏色），資料在 `01-stars.js`，由 `src/stars.py` 產生。
- 日、月的真實位置：`skyAt(J)`、`skyNow(date)`、`phaseName(e)`（`src/sims/00-core.js`）。月亮：`<i class="ph" style="--k:7;--s:3rem"></i>`，`--k` 0 新月、7 上弦、15 滿月、22 下弦。
- 只在看得到的時候畫；不要自己開 `requestAnimationFrame` 迴圈。
- 導覽列的深淺自動跟著段落走。段落中途換深淺時，自己呼叫 `Solunar.bar('dark')` 或 `Solunar.bar('light')`。
- 開發時在網址加 `?only=sky`，就只跑 `.sky` 那一個場景；再加 `&at=.25`，畫面就停在進度 .25（`src/prerender.js` 拍照用）。
- 連到某一節：`<a href="#s9" data-go="9">`；捲到首頁的某一段：`<button data-to="idx">`。不要用其他 `#` 網址。

## 不能動的

- 作答紀錄的鑰匙 `solunar`、題目文字（紀錄綁在題目內容上）。
- `assets/app.js` 需要的 id 與 class（`#toc #tocX #btnToc #btnTheme #find #hits #tocList .now-at .read .q .ops .op .why .act …`）。
- 內容的正確性：數字與說法以 `src/content/` 為準（課本為標準），首頁的文案不可以出現內容檔沒有的數字。
