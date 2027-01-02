"""Climate change section (#climate on both home pages), EN + ES.
The charts show the average temperature of each decade compared with the 1901-2000 average.
Every January, when NOAA publishes the full year: add it to VALLEY and PUERTO_RICO, check the
sentences marked "by hand" below, and run  python3 tools/build_blog.py
The CO2 number updates itself every month: js/site.js reads NOAA's feed through /co2.xml (rule in _redirects);
CO2 below is the number shown if that feed is down.

VALLEY       NOAA NCEI, Climate at a Glance, Texas Climate Division 10 (Lower Valley), yearly average, F.
             .../climate-at-a-glance/divisional/time-series/4110/tavg/12/12/1895-2025
PUERTO_RICO  NOAA NCEI, Climate at a Glance, global grid cell at 18.2N 66.4W (the island and the sea around it),
             yearly departure from 1991-2020, C.  .../global/time-series/18.2,-66.4/land_ocean/12/12/1895-2025
Sea level    San Juan and Port Isabel: tide gauge yearly means (NOAA, via PSMSL stations 1001 and 497).

DASH: the section shows the climate dashboard in a frame, in place of the cards and the two charts (the numbers table,
the questions and the sources stay). The dashboard is its own page, in Spanish by hand and in English by
tools/climate_dash.py, and keeps its own records (the planet's temperature, CO2 and sea level): add each new year there too."""
import os

FIRST = 1895
VALLEY = [71.1, 74, 73.9, 73.2, 73.8,
          74.9, 74, 77.1, 73.1, 74.7, 74.7, 74.7, 74.5, 74.7, 74.7,  # 1900s
          73.6, 74.1, 71.9, 72, 72.3, 72.9, 74.2, 73.4, 73.3, 73.1,
          73.7, 75.3, 73.8, 73.5, 72.2, 73, 72.7, 75.1, 73.2, 73.2,
          72.1, 72.6, 72.9, 75, 73.6, 74.2, 71.4, 72.9, 74.2, 74,
          73, 73, 73.2, 73.3, 73.4, 75.2, 74.9, 73.1, 73.5, 74.3,
          75.7, 74, 73.5, 74.6, 74.6, 73.9, 74.1, 74.7, 72.3, 72.4,
          72.4, 72.9, 74.2, 73.3, 73.5, 73.8, 71.8, 73.2, 71.8, 73.4,
          72.1, 74.1, 73.6, 72.7, 73.2, 73.3, 71, 73.2, 72.5, 72.3,
          73.5, 74, 73.9, 72.7, 73.8, 73.4, 74.4, 73, 73.5, 73.6,
          75.2, 74.4, 73.5, 73.3, 74.9, 74.3, 74.6, 73.3, 75.9, 75.6,
          75.6, 74.8, 74.6, 74.2, 74.6, 75.4, 75.9, 74.3, 74.6, 75.5,
          73.6, 75.7, 76.9, 74.4, 73.5, 73.9, 76.6, 76.7, 75, 75.3,
          76.3, 75.2, 74.4, 76.9, 77.4, 76.9]
PUERTO_RICO = [-0.94, -0.64, -0.44, -0.65, -0.74,
               -0.62, -0.54, -0.63, -0.42, -0.93, -0.86, -0.7, -1.13, -0.77, -1.07,  # 1900s
               -1.42, -1.1, -0.88, -1.35, -0.88, -0.48, -0.87, -1.22, -0.9, -0.75,
               -0.95, -1.15, -1.15, -1.22, -0.9, -1.01, -0.53, -0.71, -0.73, -1.03,
               -0.73, -0.29, -0.38, -0.58, -0.85, -0.8, -0.59, -0.5, -0.91, -0.78,
               -0.02, 0.12, -0.13, -0.49, -0.37, -0.27, -0.47, -0.51, -0.58, -0.68,
               -0.98, -0.47, -0.14, -0.3, -0.5, -0.67, -0.66, -0.47, 0.07, -0.24,
               0.07, -0.28, -0.29, -0.17, -0.2, -0.53, -0.38, -0.54, -0.37, 0.1,
               -0.27, -0.57, -0.59, -0.35, -0.89, -0.8, -0.84, -0.34, -0.2, -0.27,
               -0.01, 0.05, -0.42, -0.16, -0.52, -0.61, -0.57, 0.15, -0.17, -0.54,
               -0.35, -0.43, -0.35, -0.3, -0.37, -0.08, -0.47, -0.26, 0.2, -0.12,
               -0.4, -0.13, -0.14, 0.07, -0.11, 0.26, 0.1, 0.21, -0.14, -0.15,
               0.38, 0.02, 0.04, 0.07, 0.19, 0.32, 0.57, 0.37, -0.06, 0.26,
               0.43, 0.27, 0.23, 0.61, 1, 0.64]
EARLY = (1878, 0.41)  # the only year before 1895 that ranks among Puerto Rico's ten warmest (this record starts in 1850)
CO2 = ("2026-11", 429, "November 2026", "noviembre de 2026")
LAST = FIRST + len(VALLEY) - 1
TOP, BOTTOM = 3.0, -1.0  # chart scale in F, the same for both places
DASH = {"en": ("/climate-change/", "Climate change dashboard: the planet, the Rio Grande Valley and Puerto Rico", "Open the dashboard full screen"),
        "es": ("/es/cambio-climatico/", "Dashboard de cambio climático: el planeta, el Valle del Río Grande y Puerto Rico", "Abrir el dashboard en pantalla completa")}


def departures(values, scale=1.0):
    """{year: degrees F above or below the 1901-2000 average}"""
    years = {FIRST + i: v * scale for i, v in enumerate(values)}
    base = sum(years[y] for y in range(1901, 2001)) / 100
    return {y: v - base for y, v in years.items()}


def by_decade(dep):
    out = []
    for start in range(1900, LAST + 1, 10):
        v = [dep[y] for y in range(start, min(start + 10, LAST + 1))]
        out.append((start, round(sum(v) / len(v), 1)))
    return out


D = {"valley": departures(VALLEY), "pr": departures(PUERTO_RICO, 1.8)}
DECADES = {k: by_decade(d) for k, d in D.items()}
LAST10 = {k: round(sum(d[y] for y in range(LAST - 9, LAST + 1)) / 10, 1) for k, d in D.items()}


def check():
    """Stop the build if a sentence written by hand below is no longer true after a year is added."""
    assert len(VALLEY) == len(PUERTO_RICO)
    for k, d in D.items():
        full = {s: sum(d[y] for y in range(s, min(s + 10, LAST + 1))) / len(range(s, min(s + 10, LAST + 1))) for s in range(1900, LAST + 1, 10)}
        assert set(sorted(full, key=full.get)[-3:]) == {2000, 2010, 2020}, f"{k}: the 2000s, 2010s and 2020s are the three warmest decades"
        assert all(BOTTOM <= v <= TOP for v in full.values()), f"{k}: a bar does not fit in the chart"
    top = lambda values, extra=(): sorted([(v, FIRST + i) for i, v in enumerate(values)] + list(extra), reverse=True)[:10]
    assert sum(y >= 2012 for _, y in top(VALLEY)) == 7, "Valley: 7 of the 10 warmest years since 2012"
    assert sum(y >= 2010 for _, y in top(PUERTO_RICO, [EARLY[::-1]])) == 9, "Puerto Rico: 9 of the 10 warmest years since 2010"


T = {
    "en": {
        "h2": "🌎 Climate Change",
        "intro": "Weather is what happens today. Climate is the pattern over decades, and that pattern is getting warmer. Here is what the data show around the world, in the Rio Grande Valley and in Puerto Rico.",
        "stats": [
            ("🌡️ The 10 warmest years", "All since 2015", "For the whole planet, in records going back to 1850. November 2026 was also the first month more than 3.6°F (2°C) above pre-industrial levels, according to Copernicus, Europe's climate service."),
            ("💨 CO₂ in the air", "{co2} <small>ppm</small>", "Parts per million, NOAA's average at Mauna Loa, Hawaii, for {month}. Carbon dioxide traps heat, and before the industrial era it was about 280."),
            ("🌊 The world's sea level", "About 4 inches <small>higher</small>", "The rise since 1993. About two-thirds comes from ice melting on land, and one-third from water that expands as it warms."),
        ],
        "home": "At home, the 2000s, 2010s and 2020s are the three warmest decades on record",
        "cap": "Average temperature of each decade, compared with the 20th century. Pick a bar to see its number.",
        "zero": "20th-century average",
        "decade": "{0}s", "warmer": "{0}°F warmer than the 20th-century average", "cooler": "{0}°F cooler than the 20th-century average", "same": "about the 20th-century average",
        "valley": ("🌴 Rio Grande Valley", [
            ("Heat", "The last 10 years averaged {0}°F warmer than the 20th century. Seven of the 10 warmest years on record have come since 2012."),
            ("Sea level", "At Port Isabel, the sea is about a foot higher than in the late 1940s, partly because the land is slowly sinking. High-tide flooding is also more common, with a record 12 days in 2020."),
            ("Rain and drought", "Droughts are projected to get more intense, because heat dries the soil faster. So are downpours, because warm air holds more water, about 4% more for each 1°F."),
        ]),
        "pr": ("🇵🇷 Puerto Rico", [
            ("Heat", "The last 10 years averaged {0}°F warmer than the 20th century. Nine of the 10 warmest years on record have come since 2010, and nights that stay at 80°F or above have been increasing since the late 1990s."),
            ("Sea level", "In San Juan, the sea is about 4½ inches higher than in the 1960s."),
            ("Hurricanes", "The number that make landfall isn't expected to rise. But they are projected to spend more of their time at Category 3 or stronger, and to bring heavier rain."),
        ]),
        "list": "See the numbers", "th": ("Decade", "Valley", "Puerto Rico"),
        "faq_h": "Common questions",
        "faq": [
            ("If the planet is warming, why do we still get cold days?", "Weather still swings from one day to the next, and cold fronts will keep reaching the Valley. Climate is the average of all those days over many years. The cold still comes, just less often: McAllen now gets about two fewer freezing days a year than in 1970."),
            ("How do we know people are causing it?", "Burning coal, oil and gas adds CO₂ with its own chemical fingerprint, and that is the CO₂ building up in the air. The Sun isn't the cause: its energy hasn't increased since the 1950s. And while the air near the ground warms, the upper atmosphere is cooling, which is what happens when gases trap heat below. <a href=\"https://science.nasa.gov/climate-change/causes/\" target=\"_blank\" rel=\"noopener\">See the evidence at NASA</a>"),
            ("Isn't it just El Niño?", "El Niño is a natural warming of the Pacific that comes and goes every few years. The 2026 one has reached record levels and is adding heat, but on top of the long-term trend. When it fades, that trend will still be there."),
        ],
        "src": "Sources", "note": "Charts: NOAA yearly averages, 1900 to {0}, for the Lower Valley (Texas Climate Division 10) and for Puerto Rico with the sea around it.",
        "links": ("temperatures", "CO₂", "tide gauges", "NC State University's climate summaries for", "and", "Texas"),
    },
    "es": {
        "h2": "🌎 Cambio climático",
        "intro": "El tiempo es lo que pasa hoy. El clima es el patrón de décadas, y ese patrón es cada vez más cálido. Esto es lo que muestran los datos en el mundo, en el Valle del Río Grande y en Puerto Rico.",
        "stats": [
            ("🌡️ Los 10 años más cálidos", "Todos desde 2015", "En todo el planeta, con registros desde 1850. Noviembre de 2026 también fue el primer mes con más de 3.6°F (2°C) sobre los niveles preindustriales, según Copernicus, el servicio climático de Europa."),
            ("💨 CO₂ en el aire", "{co2} <small>ppm</small>", "Partes por millón, el promedio de NOAA en Mauna Loa, Hawái, de {month}. El dióxido de carbono atrapa calor, y antes de la era industrial había unas 280."),
            ("🌊 El nivel del mar", "Unas 4 pulgadas <small>más</small>", "Lo que ha subido en el mundo desde 1993. Cerca de dos tercios viene del hielo que se derrite en tierra, y un tercio del agua, que se expande al calentarse."),
        ],
        "home": "En casa, las décadas de 2000, 2010 y 2020 son las tres más cálidas registradas",
        "cap": "Temperatura promedio de cada década, comparada con el siglo XX. Elige una barra para ver su número.",
        "zero": "Promedio del siglo XX",
        "decade": "Década de {0}", "warmer": "{0}°F más cálida que el promedio del siglo XX", "cooler": "{0}°F más fría que el promedio del siglo XX", "same": "cerca del promedio del siglo XX",
        "valley": ("🌴 Valle del Río Grande", [
            ("Calor", "Los últimos 10 años promediaron {0}°F más que el siglo XX. Siete de los 10 años más cálidos registrados han llegado desde 2012."),
            ("Nivel del mar", "En Port Isabel, el mar está como un pie más alto que a finales de los años 40, en parte porque el terreno se hunde poco a poco. Las inundaciones por marea alta también son más comunes, con un récord de 12 días en 2020."),
            ("Lluvia y sequía", "Se proyectan sequías más intensas, porque el calor seca más rápido el suelo. También aguaceros más fuertes, porque el aire cálido retiene más agua, cerca de 4% más por cada 1°F."),
        ]),
        "pr": ("🇵🇷 Puerto Rico", [
            ("Calor", "Los últimos 10 años promediaron {0}°F más que el siglo XX. Nueve de los 10 años más cálidos registrados han llegado desde 2010, y las noches que no bajan de 80°F han ido en aumento desde finales de los años 90."),
            ("Nivel del mar", "En San Juan, el mar está unas 4½ pulgadas más alto que en los años 60."),
            ("Huracanes", "No se espera que más huracanes toquen tierra. Pero se proyecta que pasen más tiempo en categoría 3 o más, y que traigan lluvias más fuertes."),
        ]),
        "list": "Ver los números", "th": ("Década", "El Valle", "Puerto Rico"),
        "faq_h": "Preguntas comunes",
        "faq": [
            ("Si el planeta se calienta, ¿por qué todavía hay días fríos?", "El tiempo cambia de un día a otro, y los frentes fríos van a seguir llegando al Valle. El clima es el promedio de todos esos días durante muchos años. El frío todavía llega, pero menos: McAllen tiene hoy unos dos días de helada menos al año que en 1970."),
            ("¿Cómo sabemos que es por la actividad humana?", "Al quemar carbón, petróleo y gas añadimos CO₂ con su propia huella química, y ese es el CO₂ que se acumula en el aire. El Sol no es la causa: su energía no ha aumentado desde los años 50. Y mientras el aire cerca del suelo se calienta, la parte alta de la atmósfera se enfría, que es lo que pasa cuando los gases atrapan el calor abajo. <a href=\"https://science.nasa.gov/climate-change/causes/\" target=\"_blank\" rel=\"noopener\">Mira la evidencia en la NASA (en inglés)</a>"),
            ("¿No es solo por El Niño?", "El Niño es un calentamiento natural del Pacífico que va y viene cada pocos años. El de 2026 ha alcanzado niveles récord y está añadiendo calor, pero encima de la tendencia de largo plazo. Cuando se vaya, esa tendencia seguirá ahí."),
        ],
        "src": "Fuentes", "note": "Gráficas: promedios anuales de NOAA, de 1900 a {0}, para el bajo Valle (División Climática 10 de Texas) y para Puerto Rico con el mar que lo rodea.",
        "links": ("temperaturas", "CO₂", "mareógrafos", "los resúmenes climáticos de NC State University para", "y", "Texas"),
    },
}


def sources(t):
    a = lambda url, text: f'<a href="{url}" target="_blank" rel="noopener">{text}</a>'
    temp, co2, tide, summary, both, texas = t["links"]
    return (f"NOAA ({a('https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/', temp)}, {a('https://gml.noaa.gov/ccgg/trends/', co2)}, "
            f"{a('https://tidesandcurrents.noaa.gov/trends-and-extremes/', tide)}), {summary} {a('https://statesummaries.ncics.org/chapter/tx/', texas)} {both} {a('https://statesummaries.ncics.org/chapter/pr/', 'Puerto Rico')}, "
            f"{a('https://climate.copernicus.eu/copernicus-november-2026-first-month-record-exceed-2degc-above-pre-industrial-levels', 'Copernicus')}, "
            f"{a('https://science.nasa.gov/earth/explore/earth-indicators/', 'NASA')} {both} {a('https://www.climatecentral.org/climate-local/41508', 'Climate Central')}.")


def signed(v):
    return "0.0°F" if v == 0 else f"{'+' if v > 0 else '−'}{abs(v):.1f}°F"


def name(t, start):
    return f"{start}–{LAST}" if start + 9 > LAST else t["decade"].format(start)


def chart(t, place):
    rows, bars = DECADES[place], []
    for start, v in rows:
        now = start == rows[-1][0]
        kind = "up" if v > 0 else "down" if v < 0 else "flat"
        words = t["same"] if v == 0 else t["warmer" if v > 0 else "cooler"].format(f"{abs(v):.1f}")
        bars.append(f'<button type="button" class="cc-col {kind}" style="--h:{abs(v) / (TOP - BOTTOM) * 100:.1f}%" data-v="{signed(v)}" data-d="{name(t, start)}"'
                    f' aria-label="{name(t, start)}: {words}" aria-pressed="{str(now).lower()}"{"" if now else " tabindex=\"-1\""}><i></i></button>')
    years = "".join(f"<span>{s if s % 20 == 0 else ''}</span>" for s, _ in rows)
    return f"""          <p class="cc-read"><strong>{signed(rows[-1][1])}</strong> <span>{name(t, rows[-1][0])}</span></p>
          <div class="cc-chart" role="group" aria-label="{t['cap']}">
            <span class="cc-line" style="top:{(TOP - 2) / (TOP - BOTTOM) * 100:g}%" aria-hidden="true"><b>+2°F</b></span>
            <span class="cc-line is-zero" style="top:{TOP / (TOP - BOTTOM) * 100:g}%" aria-hidden="true"><b>{t['zero']}</b></span>
            {"".join(bars)}
          </div>
          <div class="cc-years" aria-hidden="true">{years}</div>"""


def section(lang):
    check()
    t, i = T[lang], 0 if lang == "en" else 1
    co2 = f"<span data-co2>{CO2[1]}</span>"
    month = f'<span data-co2-month="{CO2[0]}">{CO2[2 + i]}</span>'
    stats = "\n".join(f"""        <div class="card">
          <h3>{h}</h3>
          <p class="cc-num">{n.format(co2=co2)}</p>
          <p>{p.format(month=month)}</p>
        </div>""" for h, n, p in t["stats"])
    places = "\n".join(f"""        <div class="card">
          <h3>{t[k][0]}</h3>
{chart(t, k)}
          <ul>
{chr(10).join(f"            <li><strong>{a}:</strong> {b.format(LAST10[k])}</li>" for a, b in t[k][1])}
          </ul>
        </div>""" for k in ("valley", "pr"))
    rows = "".join(f'<tr><th scope="row">{name(t, s)}</th><td>{signed(v)}</td><td>{signed(w)}</td></tr>'
                   for (s, v), (_, w) in zip(DECADES["valley"], DECADES["pr"]))
    head = "".join(f'<th scope="col">{h}</th>' for h in t["th"])
    faq = "\n".join(f"        <details><summary>{q}</summary><p>{a}</p></details>" for q, a in t["faq"])
    if lang in DASH:
        url, title, full = DASH[lang]
        middle = f"""      <div class="cc-dash"><iframe class="cc-frame" src="{url}?embed" title="{title}" loading="lazy" scrolling="no"></iframe></div>
      <p class="cc-open"><a class="button secondary" href="{url}">{full}</a></p>"""
    else:
        middle = f"""      <div class="cc-grid is-stats">
{stats}
      </div>
      <h3 class="us-title">{t['home']}</h3>
      <p class="section-intro">{t['cap']}</p>
      <div class="cc-grid">
{places}
      </div>"""
    return f"""<!-- CLIMATE START (tools/climate.py) -->
    <section id="climate">
      <h2>{t['h2']}</h2>
      <p class="section-intro">{t['intro']}</p>
{middle}
      <details class="us-list"><summary>{t['list']}</summary><div class="us-scroll"><table><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div></details>
      <h3 class="us-title">{t['faq_h']}</h3>
      <div class="cc-faq">
{faq}
      </div>
      <p class="fc-stamp cc-src">{t['src']}: {sources(t)} {t['note'].format(LAST)}</p>
    </section>
    <!-- CLIMATE END -->"""


PROXY = "/co2.xml"


def write_proxy(site):
    path = os.path.join(site, "_redirects")
    lines = [l for l in open(path, encoding="utf-8").read().splitlines(True) if not l.startswith((PROXY, "# CO2"))]
    open(path, "w", encoding="utf-8").write("".join(lines).rstrip("\n") + f"\n# CO2 number in the climate section: NOAA's monthly update (tools/climate.py)\n{PROXY}  https://gml.noaa.gov/webdata/ccgg/trends/rss.xml  200\n")


if __name__ == "__main__":
    check()
    for k in D:
        print(k, "last 10 years", LAST10[k], DECADES[k])
