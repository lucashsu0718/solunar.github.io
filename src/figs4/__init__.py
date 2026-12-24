"""第四章的圖，按主題分檔。每個檔把圖登記到 figs.F[名稱] = (函式, 圖說)，題目附圖的圖說留空字串。"""
import importlib, pkgutil
import figs

for m in sorted(x.name for x in pkgutil.iter_modules(__path__)):
    before = dict(figs.F); importlib.import_module(f'{__name__}.{m}')
    again = [k for k in before if figs.F.get(k) is not before[k]]; assert not again, ('圖的名稱重複', m, again)
