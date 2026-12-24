"""觀念圖與題目附圖，一個主題一個檔。每個檔把圖登記到 F[名稱] = (函式, 圖說)，題目附圖的圖說留空字串。

位置都用公式或資料算出來再畫，不是描圖。共用的工具在 _draw.py（基本圖形）和 _base.py（海的顏色、座標軸、地圖）。
"""
import importlib, pkgutil
from ._draw import F

for m in sorted(x.name for x in pkgutil.iter_modules(__path__) if not x.name.startswith('_')):
    before = dict(F); importlib.import_module(f'{__name__}.{m}')
    again = [k for k in before if F.get(k) is not before[k]]; assert not again, ('圖的名稱重複', m, again)

def render(name):
    make, caption = F[name]; return make(), caption
