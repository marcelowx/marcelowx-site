"""National map of highs and lows (section #national on both home pages), EN + ES.
The live part is in js/site.js. Each state takes the color of its own capital's forecast; the
capitals in "cities" also show their number. Everything is in tools/us_map.json (U.S. Census Bureau
shapes, Albers projection; the Puerto Rico inset is not to scale). One NWS request covers the 48
connected states: /national-temps.xml, a proxy rule that write_proxy() keeps in _redirects in the
same order as "capitals". Alaska, Hawaii and Puerto Rico are asked for one by one."""
import html
import json
import os

MAP = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "us_map.json"), encoding="utf-8"))
TEXT = {
    "h2": ("🇺🇸 Highs and Lows Across the Country", "🇺🇸 Máximas y mínimas en todo el país"),
    "intro": ("Coast to coast, plus San Juan. Each state takes the color of the temperature in its capital, and it changes over the next two days.", "De costa a costa, más San Juan. Cada estado toma el color de la temperatura en su capital, y cambia con los próximos dos días."),
    "map": ("Map of the United States and Puerto Rico with forecast temperatures for state capitals. The same numbers are in the list below.", "Mapa de Estados Unidos y Puerto Rico con las temperaturas pronosticadas en capitales. Los mismos números están en la lista."),
    "loading": ("Loading temperatures…", "Cargando temperaturas…"),
    "pick": ("Choose a time", "Elige un momento"),
    "pause": ("Pause", "Pausar"),
    "list": ("See the list", "Ver la lista"),
    "nojs": ("See forecasts at weather.gov", "Ver pronósticos en weather.gov"),
}


PROXY = "/national-temps.xml"


def write_proxy(site):
    points = "%20".join(f"{lat:.2f},{lon:.2f}" for _, _, lat, lon in MAP["capitals"])
    rule = (f"{PROXY}  https://digital.weather.gov/xml/sample_products/browser_interface/ndfdXMLclient.php"
            f"?whichClient=NDFDgenLatLonList&listLatLon={points}&product=time-series&Unit=e&maxt=maxt&mint=mint  200\n")
    path = os.path.join(site, "_redirects")
    lines = [l for l in open(path, encoding="utf-8").read().splitlines(True) if not l.startswith((PROXY, "# National map"))]
    open(path, "w", encoding="utf-8").write("".join(lines).rstrip("\n") + "\n# National map: official NWS highs and lows for 48 capitals (tools/national_map.py)\n" + rule)


def section(lang):
    i = 0 if lang == "en" else 1
    t = lambda k: html.escape(TEXT[k][i], quote=True)
    badges = "\n".join(
        f'            <div class="us-city" data-at="{lat},{lon}" data-state="{c}" style="left:{x / 9.75:.2f}%;top:{y / 6.1:.2f}%"><b>–</b><span class="us-name">{n}</span><span class="us-code">{c}</span></div>'
        for n, c, lat, lon, x, y in MAP["cities"])
    states = "".join(f'<path data-s="{c}" d="{d}"/>' for c, d in MAP["states"].items())
    order = " ".join(c for c, *_ in MAP["capitals"])
    return f"""<!-- NATIONAL MAP START (tools/national_map.py) -->
    <section id="national">
      <h2>{t('h2')}</h2>
      <p class="section-intro">{t('intro')}</p>
      <div class="us-card" data-kind="high" data-order="{order}">
        <div class="us-bar"><span class="us-brand"><i aria-hidden="true">///</i> MarceloWXTV</span><strong class="us-when">{t('loading')}</strong></div>
        <div class="us-map" role="img" aria-label="{t('map')}">
          <svg viewBox="0 0 975 610" aria-hidden="true" focusable="false">
{states}
          </svg>
          <div class="us-cities" aria-hidden="true">
{badges}
          </div>
        </div>
        <div class="us-scale" aria-hidden="true"><span>0°</span><i></i><span>100°</span></div>
        <div class="us-controls"><button type="button" class="us-play" aria-label="{t('pause')}" hidden>❚❚</button><div class="us-steps" role="group" aria-label="{t('pick')}"></div></div>
      </div>
      <details class="us-list" hidden><summary>{t('list')}</summary><div class="us-scroll"></div></details>
      <p class="fc-stamp us-stamp"><a href="https://www.weather.gov/">{t('nojs')}</a></p>
    </section>
    <!-- NATIONAL MAP END -->"""
