"""Temperature maps of the Rio Grande Valley and Puerto Rico (section #current-weather on both home
pages, and one on each forecast page), in the style of the national map. The live part is in js/site.js. Outlines (U.S. Census Bureau
counties and municipalities, true to scale) and places: tools/local_maps.json. "extra" places have no
label: they only help color the towns between the cities. After a change: python3 tools/build_blog.py"""
import html
import json
import os

MAPS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "local_maps.json"), encoding="utf-8"))
NAMES = {"rgv": ("Rio Grande Valley", "Valle del Río Grande"), "pr": ("Puerto Rico", "Puerto Rico")}
SHORT = {"South Padre Island": "S. Padre"}
T = {
    "map": ("Temperature map of {}. The same numbers are in the list below.", "Mapa de temperaturas de {}. Los mismos números están en la lista."),
    "loading": ("Loading temperatures…", "Cargando temperaturas…"), "pick": ("Choose a time", "Elige un momento"),
    "pause": ("Pause", "Pausar"), "list": ("See the list", "Ver la lista"), "refresh": ("Refresh", "Actualizar"),
    "nojs": ("See forecasts at weather.gov", "Ver pronósticos en weather.gov"),
}


def card(area, lang, title=True):
    i, m = (0 if lang == "en" else 1), MAPS[area]
    t = lambda k: html.escape(T[k][i], quote=True)
    name = NAMES[area][i]
    shapes = "".join(f'<path data-c="{la},{lo}" d="{d}"/>' for _, la, lo, d in m["shapes"])
    dots = "".join(f'<i class="us-dot" style="left:{x}%;top:{y}%"></i>' for _, _, _, x, y, _ in m["cities"])
    cities = "\n".join(
        f'            <div class="us-city is-local {side}" data-at="{la},{lo}" data-name="{n}" style="left:{x}%;top:{y}%"><b>–</b><span class="us-name">{n}</span><span class="us-code">{SHORT.get(n, n)}</span></div>'
        for n, la, lo, x, y, side in m["cities"])
    extra = " ".join(f"{la},{lo}" for _, la, lo in m["extra"])
    heading = f'      <h3 class="us-title">{name}</h3>\n' if title else ""
    return f"""{heading}      <div class="us-local" data-map="{area}" data-extra="{extra}">
        <div class="us-card" data-kind="now">
          <div class="us-bar"><span class="us-brand"><i aria-hidden="true">///</i> MarceloWXTV</span><strong class="us-when">{t('loading')}</strong></div>
          <div class="us-map" style="aspect-ratio:{m['w']} / {m['h']}" role="img" aria-label="{t('map').format(name)}">
            <svg viewBox="0 0 {m['w']} {m['h']}" aria-hidden="true" focusable="false">{shapes}</svg>
            <div class="us-cities" aria-hidden="true">{dots}
{cities}
            </div>
          </div>
          <div class="us-scale" aria-hidden="true"><span>0°</span><i></i><span>100°</span></div>
          <div class="us-controls"><button type="button" class="us-play" aria-label="{t('pause')}" hidden>❚❚</button><div class="us-steps" role="group" aria-label="{t('pick')}"></div></div>
        </div>
        <div class="us-foot"><details class="us-list" hidden><summary>{t('list')}</summary><div class="us-scroll"></div></details>
        <button type="button" class="us-refresh" hidden><span aria-hidden="true">↻</span> {t('refresh')}</button></div>
        <p class="fc-stamp us-stamp"><a href="https://www.weather.gov/">{t('nojs')}</a></p>
      </div>"""


def section(lang):
    return "<!-- LOCAL MAPS START (tools/local_maps.py) -->\n" + card("rgv", lang) + "\n" + card("pr", lang) + "\n      <!-- LOCAL MAPS END -->"
