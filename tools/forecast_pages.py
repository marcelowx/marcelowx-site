"""Forecast pages: the Rio Grande Valley and Puerto Rico, each in English and Spanish.

The forecast card (Marcelo's weekly text and the list of cities) and the newsletter line are copied
from the home pages, so the weekly text has one home: tools/forecast_take.py changes it there and
rebuilds these pages. js/site.js fills in the live numbers. The rest of the text, and the monthly
averages, are here. After a change: python3 tools/build_blog.py

NORMALS  Average low, average high (F) and total rain (inches) of each month, January to December.
         NOAA NCEI, U.S. Climate Normals 1991-2020: Harlingen Rio Grande airport (USW00012904), San Juan
         L. M. Marin airport (RQW00011641), Ponce 4 E (RQC00667292), Adjuntas substation (RQC00660061).
         check() stops the build if a sentence in FACTS stops matching these numbers."""
import html
import re
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

import radar

UPDATED = "2026-12-23"  # last change to the text or the averages in this file
PATHS = {
    "rgv": {"en": "/rio-grande-valley-forecast/", "es": "/es/pronostico-valle-del-rio-grande/"},
    "pr": {"en": "/puerto-rico-forecast/", "es": "/es/pronostico-puerto-rico/"},
}
MENU = {"rgv": ("Valley Forecast", "Pronóstico del Valle"), "pr": ("Puerto Rico Forecast", "Pronóstico de Puerto Rico")}
PROXY = "/nws/"
NOAA = "https://www.ncei.noaa.gov/access/us-climate-normals/"

NORMALS = {
    "Harlingen": [("49.8", "71.7", "1.05"), ("53.9", "75.9", "0.73"), ("59.4", "81.0", "1.31"), ("65.2", "86.5", "1.46"),
                  ("71.0", "91.4", "2.50"), ("74.6", "95.0", "2.26"), ("75.3", "96.2", "1.76"), ("75.3", "97.2", "1.92"),
                  ("72.5", "92.2", "5.31"), ("65.6", "87.6", "2.71"), ("57.4", "79.3", "1.81"), ("51.6", "73.2", "1.22")],
    "San Juan": [("71.9", "83.2", "4.07"), ("71.8", "83.8", "2.58"), ("72.4", "84.7", "2.18"), ("74.0", "86.2", "4.60"),
                 ("75.7", "87.4", "5.54"), ("77.2", "89.0", "4.66"), ("77.6", "88.7", "6.02"), ("77.8", "89.1", "6.29"),
                 ("77.5", "89.2", "6.50"), ("76.7", "88.6", "5.21"), ("74.9", "86.1", "7.37"), ("73.3", "84.2", "4.85")],
    "Ponce": [("62.5", "87.8", "0.73"), ("62.1", "87.7", "1.21"), ("62.5", "87.6", "1.87"), ("64.6", "88.8", "2.26"),
              ("67.0", "89.5", "4.18"), ("69.2", "91.2", "2.16"), ("69.1", "91.5", "2.84"), ("69.3", "91.8", "4.56"),
              ("68.7", "91.4", "6.94"), ("67.9", "90.8", "5.38"), ("66.0", "89.8", "3.94"), ("63.5", "88.4", "1.45")],
    "Adjuntas": [("56.6", "79.3", "2.62"), ("55.6", "79.8", "2.58"), ("56.7", "80.2", "4.44"), ("59.2", "81.4", "7.23"),
                 ("62.0", "82.6", "9.88"), ("63.3", "84.6", "4.57"), ("63.2", "84.9", "5.74"), ("63.6", "85.1", "9.08"),
                 ("63.3", "84.8", "12.94"), ("62.6", "84.0", "10.85"), ("61.2", "82.0", "6.68"), ("58.3", "79.9", "3.59")],
}
MONTHS = ("January February March April May June July August September October November December".split(),
          "Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre".split())

AREAS = {
    "rgv": {
        "name": ("Rio Grande Valley", "Valle del Río Grande"), "place": "Rio Grande Valley, Texas",
        "city": "Harlingen", "radar": "KBRO", "tz": "America/Chicago",
        "title": ("Rio Grande Valley Weather Forecast", "Pronóstico del tiempo: Valle del Río Grande"),
        "desc": ("7-day forecast for McAllen, Harlingen, Brownsville, Weslaco, Rio Grande City and South Padre Island, with live radar and what's normal each month.",
                 "El tiempo en McAllen, Harlingen, Brownsville, Weslaco, Rio Grande City y South Padre Island: pronóstico de 7 días, radar y lo normal de cada mes."),
        "intro": ("The next 7 days in McAllen, Harlingen, Brownsville, Weslaco, Rio Grande City and South Padre Island, in Deep South Texas. Lows are for that morning.",
                  "Los próximos 7 días en McAllen, Harlingen, Brownsville, Weslaco, Rio Grande City y South Padre Island, en el sur de Texas. Las mínimas son las de esa mañana."),
        "radar_h2": ("📡 Valley Radar", "📡 Radar del Valle"),
        "radar_alt": ("Brownsville and Rio Grande Valley radar loop", "Radar en movimiento de Brownsville y el Valle del Río Grande"),
    },
    "pr": {
        "name": ("Puerto Rico", "Puerto Rico"), "place": "Puerto Rico",
        "city": "San Juan", "radar": "TJUA", "tz": "America/Puerto_Rico",
        "title": ("Puerto Rico Weather Forecast", "Pronóstico del tiempo: Puerto Rico"),
        "desc": ("7-day forecast for San Juan, Ponce, Mayagüez, Caguas and all of Puerto Rico, with live radar, current temperatures and what's normal each month.",
                 "El tiempo en San Juan, Ponce, Mayagüez, Caguas y toda la Isla: pronóstico de 7 días, radar, temperatura de ahora y lo normal de cada mes."),
        "intro": ("The next 7 days in San Juan, Ponce, Mayagüez and Caguas, plus current temperatures around the island. Lows are for that morning.",
                  "Los próximos 7 días en San Juan, Ponce, Mayagüez y Caguas, y la temperatura de ahora en toda la Isla. Las mínimas son las de esa mañana."),
        "radar_h2": ("📡 Puerto Rico Radar", "📡 Radar de Puerto Rico"),
        "radar_alt": ("Puerto Rico radar loop", "Radar en movimiento de Puerto Rico"),
    },
}
FACTS = {
    "rgv": ("In Harlingen, August is usually the hottest month and January the coolest. September brings the most rain, and February the least.",
            "En Harlingen, agosto suele ser el mes más caliente y enero el más fresco. Septiembre es el más lluvioso y febrero el más seco."),
    "pr": ("In San Juan, August is usually the hottest month and January the coolest. November brings the most rain, and March the least. "
           "A short drive changes a lot: Adjuntas, in the mountains, gets more than twice as much rain as Ponce, and its January mornings average 57°, compared with 72° in San Juan.",
           "En San Juan, agosto suele ser el mes más caliente y enero el más fresco. Noviembre es el más lluvioso y marzo el más seco. "
           "Y en poca distancia todo cambia: Adjuntas, en la montaña, recibe más del doble de la lluvia de Ponce, y en enero amanece en 57° en promedio, comparado con 72° en San Juan."),
}
T = {
    "areas": ("Choose an area", "Elige un área"),
    "days": ("Next 7 Days", "Próximos 7 días"),
    "live_radar": ("Open the live radar", "Abrir el radar en vivo"),
    "open_radar": ("Open the interactive radar", "Abrir el radar interactivo"),
    "temps_h2": ("🌡️ Temperatures Now and for 3 Days", "🌡️ Temperaturas ahora y en 3 días"),
    "normal_h2": ("📊 What's Normal in {}, Month by Month", "📊 Lo normal en {}, mes por mes"),
    "normal_intro": ("Is this week warmer or cooler than normal? Compare the forecast with {}'s averages from 1991 to 2020.",
                     "¿Esta semana está más caliente o más fresca de lo normal? Compara el pronóstico con los promedios de {} de 1991 a 2020."),
    "cols": (("Month", "Low", "High", "Rain <small>inches</small>"), ("Mes", "Mínima", "Máxima", "Lluvia <small>pulgadas</small>")),
    "source": ('Source: <a href="{}" target="_blank" rel="noopener">NOAA, U.S. Climate Normals</a>. Rain is the total for the month.',
               'Fuente: <a href="{}" target="_blank" rel="noopener">NOAA, normales climatológicas</a>. La lluvia es el total del mes.'),
}


def rounded(value, places="1"):
    return str(Decimal(value).quantize(Decimal(places), ROUND_HALF_UP))


def check():
    """The sentences in FACTS, against the numbers."""
    def month(city, pick, key):
        values = [key(tuple(map(float, row))) for row in NORMALS[city]]
        return values.index(pick(values)) + 1
    warmth, rain = (lambda r: r[0] + r[1]), (lambda r: r[2])
    for rows in NORMALS.values():
        assert len(rows) == 12 and all(float(lo) < float(hi) for lo, hi, _ in rows)
    assert [month("Harlingen", max, warmth), month("Harlingen", min, warmth), month("Harlingen", max, rain), month("Harlingen", min, rain)] == [8, 1, 9, 2]
    assert [month("San Juan", max, warmth), month("San Juan", min, warmth), month("San Juan", max, rain), month("San Juan", min, rain)] == [8, 1, 11, 3]
    year = lambda city: sum(float(r[2]) for r in NORMALS[city])
    assert year("Adjuntas") > 2 * year("Ponce")
    assert rounded(NORMALS["Adjuntas"][0][0]) == "57" and rounded(NORMALS["San Juan"][0][0]) == "72"


def card(home, area, lang):
    """The forecast card of a home page, as the main card of its own page."""
    found = re.search(rf'        <article class="fc-card" data-region="{area}".*?</article>', home, re.S)
    assert found and f'data-page="{PATHS[area][lang]}"' in found[0], f"forecast card of the home page: {area} {lang}"
    out, links = re.subn(r'\n *<p class="em-home fc-more">.*?</p>', "", found[0], flags=re.S)  # the link that leads here
    assert links == 1, f"link to the forecast page: {area} {lang}"
    days = T["days"][0 if lang == "en" else 1]
    return re.sub(r"<h3>(.*?)</h3>", rf'<h2 data-name="\1">{days}</h2>', out)  # data-name: for the WhatsApp message


def signup(home):
    return re.search(r'      <form class="fc-signup".*?</form>', home, re.S)[0]


def updated(home_en, area):
    """The newer of: this file, or Marcelo's weekly text (its date is in the English byline)."""
    until, month, day = re.search(rf'data-region="{area}".*?data-until="([\d-]+)".*?class="fc-by">Marcelo, (\w+) (\d+)<', home_en, re.S).groups()
    last = date.fromisoformat(until)
    written = date(last.year, MONTHS[0].index(month) + 1, int(day))
    if written > last:  # written in December, valid until January
        written = written.replace(year=last.year - 1)
    return max(UPDATED, written.isoformat())


def normals(area, lang):
    i, a = (0 if lang == "en" else 1), AREAS[area]
    head = "".join(f'<th scope="col">{c}</th>' for c in T["cols"][i])
    rows = "\n".join(
        f'          <tr data-month="{n}"><th scope="row">{MONTHS[i][n - 1]}</th><td class="fc-low">{rounded(lo)}°</td><td>{rounded(hi)}°</td><td>{rounded(rain, "0.1")}</td></tr>'
        for n, (lo, hi, rain) in enumerate(NORMALS[a["city"]], 1))
    return f"""    <section id="normal">
      <h2>{html.escape(T['normal_h2'][i].format(a['city']), quote=False)}</h2>
      <p class="section-intro">{html.escape(T['normal_intro'][i].format(a['city']), quote=False)}</p>
      <table class="fcp-normal" data-tz="{a['tz']}">
        <thead><tr>{head}</tr></thead>
        <tbody>
{rows}
        </tbody>
      </table>
      <p class="fcp-facts">{FACTS[area][i]}</p>
      <p class="fc-stamp">{T['source'][i].format(NOAA)}</p>
    </section>"""


def body(area, lang, home, map_card, posts):
    i, a = (0 if lang == "en" else 1), AREAS[area]
    t = lambda k: html.escape(T[k][i], quote=False)
    areas = "".join(f'<a href="{PATHS[k][lang]}"{" aria-current=" + chr(34) + "page" + chr(34) if k == area else ""}>{AREAS[k]["name"][i]}</a>' for k in AREAS)
    return f"""    <section id="forecast" class="fcp">
      <h1>📅 {html.escape(a['title'][i], quote=False)}</h1>
      <p class="section-intro">{html.escape(a['intro'][i], quote=False)}</p>
      <nav class="fcp-areas" aria-label="{t('areas')}">{areas}</nav>
      <div class="fc-grid">
{card(home, area, lang)}
        <div id="radar" class="fc-card fcp-radar">
          <h2>{a['radar_h2'][i]}</h2>
          <img class="map-image" src="https://radar.weather.gov/ridge/standard/{a['radar']}_loop.gif" alt="{html.escape(a['radar_alt'][i])}" width="600" height="550" loading="lazy" decoding="async" data-fallback-link="https://radar.weather.gov/station/{a['radar']}/standard" />
          <a class="button" href="{radar.PATHS[lang]}#{radar.VIEWS[area]}">{t('live_radar')}</a>
          <a class="button secondary" href="https://radar.weather.gov/station/{a['radar']}/standard" target="_blank" rel="noopener">{t('open_radar')}</a>
        </div>
      </div>
{signup(home)}
    </section>

    <section id="current-weather">
      <h2>{t('temps_h2')}</h2>
{map_card}
    </section>

{normals(area, lang)}
{posts}"""


def write_proxy(site):
    """Second route to the NWS forecast, used by js/site.js (see getNws there)."""
    path = f"{site}/_redirects"
    api = "https://api.weather.gov/"
    note = "# Forecast by way of this site, when api.weather.gov can't be reached directly (js/site.js, tools/forecast_pages.py)\n"
    rules = [("points/:place", "points/:place")] + [(f"gridpoints/{o}/:cell/forecast",) * 2 for o in ("BRO", "SJU")]
    lines = [l for l in open(path, encoding="utf-8").read().splitlines(True) if not l.startswith((PROXY, "# Forecast by way"))]
    text = "".join(lines).rstrip("\n") + "\n" + note + "".join(f"{PROXY}:hour/{a}  {api}{b}  200\n" for a, b in rules)
    open(path, "w", encoding="utf-8").write(text)


if __name__ == "__main__":
    check()
    print("ok")
