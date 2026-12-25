#!/usr/bin/env python3
"""把星表壓成 src/ui/01-stars.js：首頁星空用的真實星星（5 等以內）、星座連線和亮星的中文名。

用法：python3 src/stars.py 資料夾      平常不用跑。資料夾裡要有 d3-celestial 的 stars.6.json 和 constellations.lines.json
資料：Hipparcos 星表，由 Olaf Frohn 整理成 d3-celestial（BSD 3-Clause，https://github.com/ofrohn/d3-celestial）
"""
import base64, json, struct, sys
from pathlib import Path

LIMIT = 5.0
NAMES = {11767: '北極星', 32349: '天狼星', 30438: '老人星', 69673: '大角星', 91262: '織女星', 24608: '五車二', 24436: '參宿七', 37279: '南河三', 27989: '參宿四', 97649: '牛郎星',
         21421: '畢宿五', 80763: '心宿二', 65474: '角宿一', 37826: '北河三', 113368: '北落師門', 102098: '天津四', 49669: '軒轅十四', 54061: '天樞', 53910: '天璇'}
turn = lambda ra: round((ra % 360) / 360 * 65536) % 65536          # 赤經 0–360° → 0–65535
tilt = lambda dec: round((dec + 90) / 180 * 65535)                 # 赤緯 −90–90° → 0–65535

def main(folder):
    stars = json.loads((folder / 'stars.6.json').read_text('utf8'))['features']; pick = sorted((s for s in stars if s['properties']['mag'] <= LIMIT), key=lambda s: s['properties']['mag'])
    data, names = b'', {}
    for i, s in enumerate(pick):
        (ra, dec), p = s['geometry']['coordinates'], s['properties']; bv = float(p['bv'] or .6)
        data += struct.pack('>HHBB', turn(ra), tilt(dec), round((p['mag'] + 1.5) / 6.5 * 255), round(min(max(bv, -.4), 2.1) * 100 + 40))
        if s['id'] in NAMES: names[i] = NAMES[s['id']]
    assert len(names) == len(NAMES), ('有亮星找不到', set(NAMES.values()) - set(names.values()))
    lines, runs = b'', []
    for f in json.loads((folder / 'constellations.lines.json').read_text('utf8'))['features']:
        for run in f['geometry']['coordinates']: runs.append(len(run)); lines += b''.join(struct.pack('>HH', turn(a), tilt(d)) for a, d in run)
    b64 = lambda b: base64.b64encode(b).decode()
    out = f"""/* 真實的星空，由 src/stars.py 產生，不要直接改。資料：Hipparcos 星表（d3-celestial，BSD 3-Clause）。座標是 J2000。
   Solunar.stars()  [{{ra, dec, mag, bv, name}}…]，由亮到暗，{len(pick)} 顆，5 等以內；ra、dec 是度，bv 是色指數
   Solunar.lines()  星座連線 [[[ra, dec]…]…]      Solunar.tint(bv)  色指數 → [r, g, b]，0–1 */
(() => {{
  const once = f => {{ let v; return () => v ??= f() }}, bytes = s => {{ const b = atob(s); return i => b.charCodeAt(i) }}, two = (b, i) => b(i) * 256 + b(i + 1), ra = v => v / 65536 * 360, dec = v => v / 65535 * 180 - 90;
  const NAME = {json.dumps(names, ensure_ascii=False, separators=(',', ':'))}, RUN = {json.dumps(runs, separators=(',', ':'))};
  Solunar.stars = once(() => {{ const b = bytes('{b64(data)}'); return Array.from({{ length: {len(pick)} }}, (_, i) => ({{ ra: ra(two(b, i * 6)), dec: dec(two(b, i * 6 + 2)), mag: b(i * 6 + 4) / 255 * 6.5 - 1.5, bv: (b(i * 6 + 5) - 40) / 100, name: NAME[i] }})) }});
  Solunar.lines = once(() => {{ const b = bytes('{b64(lines)}'); let k = 0; return RUN.map(n => Array.from({{ length: n }}, () => {{ const p = [ra(two(b, k)), dec(two(b, k + 2))]; k += 4; return p }})) }});
  /* 色指數換成溫度（Ballesteros 2012），再換成偏淡的顏色：人眼看星星，顏色本來就很淡 */
  Solunar.tint = bv => {{ const t = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), k = Solunar.clamp((t - 3000) / 9000); return k < .33 ? [1, .74 + k * .72, .5 + k * 1.4] : [1 - (k - .33) * .42, .98 - (k - .33) * .18, 1] }};
}})();
"""
    to = Path(__file__).resolve().parent / 'ui/01-stars.js'; to.write_text(out, 'utf8'); print(f'{len(pick)} 顆星，{len(runs)} 段連線，{to.stat().st_size // 1024} KB')

if __name__ == '__main__': main(Path(sys.argv[1]))
