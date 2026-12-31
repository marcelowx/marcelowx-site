"""Hurricanes near your town (/hurricanes-near-you/ and /es/huracanes-cerca/): text and map outline, EN + ES.
js/storms.js draws the cards, the paths and the list from data/storms.json (a copy of tools/storms_data.json, made by tools/storm_tracks.py).
Edit here, then run: python3 tools/build_blog.py

WAITING: Marcelo wants to launch this page at the start of hurricane season (June 1). Until then LAUNCHED is False:
the page, its data, its menu link and its classroom lesson are not built. To launch: update the tracks
(tools/storm_tracks.py, and LAST below), set LAUNCHED and UPDATED, build, and show him a test link first.
Outlines (tools/storms_map.json): Natural Earth and U.S. Census Bureau, public domain."""
import html
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
LAUNCHED = False
UPDATED = "2026-12-25"
PATHS = {"en": "/hurricanes-near-you/", "es": "/es/huracanes-cerca/"}
MENU = {"en": "Hurricanes Near You", "es": "Huracanes cerca de ti"}
LAST = 2025  # last season in the data

TEXT = {
    "title": ("Hurricanes Near Your Town: Rio Grande Valley and Puerto Rico", "Huracanes cerca de tu pueblo: Valle del Río Grande y Puerto Rico"),
    "desc": ("Pick your town and see every hurricane and tropical storm that passed close by since 1851, with dates, distance, winds and a map. Rio Grande Valley and Puerto Rico.",
             "Elige tu pueblo y mira todos los huracanes y tormentas tropicales que pasaron cerca desde 1851, con fechas, distancia, vientos y mapa. Valle del Río Grande y Puerto Rico."),
    "h1": ("🌀 Hurricanes Near Your Town", "🌀 Huracanes cerca de tu pueblo"),
    "intro": (f"Pick your town to see every hurricane and tropical storm whose center passed close by, from 1851 to {LAST}.", f"Elige tu pueblo y mira cada huracán y tormenta tropical cuyo centro pasó cerca, desde 1851 hasta {LAST}."),
    "town": ("Your town", "Tu pueblo"), "far": ("How close?", "¿Qué tan cerca?"), "miles": ("miles", "millas"),
    "only": ("Hurricanes only", "Solo huracanes"),
    "map": ("Map of the storm paths near the chosen town. The same storms are in the list below.", "Mapa de las trayectorias cerca del pueblo elegido. Las mismas tormentas están en la lista."),
    "list": ("The storms", "Las tormentas"), "pick": ("Tap a storm to see its path on the map.", "Toca una tormenta para ver su trayectoria en el mapa."),
    "read": ("How to read this", "Cómo leer esto"),
    "ready": ("Be ready for the next one", "Prepárate para el próximo"),
    "ready_p": ("The Atlantic hurricane season runs from June 1 to November 30. Know your evacuation zone, have a plan, and keep these numbers handy.", "La temporada de huracanes del Atlántico va del 1 de junio al 30 de noviembre. Conoce tu zona de desalojo, ten un plan y guarda estos números."),
    "help": ("🆘 Emergency numbers", "🆘 Números de emergencia"),
    "kids": ("🎒 Activities for kids and teachers", "🎒 Actividades para niños y maestros"),
    "nojs": ("This page needs JavaScript. You can also search storms at", "Esta página necesita JavaScript. También puedes buscar tormentas en"),
}
READ = [
    ("📍", ("<strong>Distance</strong> is from the town to the center of the storm at its closest. Rain, wind and storm surge reach much farther than the center.",
            "<strong>La distancia</strong> es del pueblo al centro de la tormenta en su punto más cercano. La lluvia, el viento y la marejada ciclónica llegan mucho más lejos que el centro.")),
    ("💨", ("<strong>Winds</strong> are the strongest near the storm's center at that moment, not what was measured in your town. The category is for that moment too.",
            "<strong>Los vientos</strong> son los más fuertes cerca del centro en ese momento, no los que se midieron en tu pueblo. La categoría también es la de ese momento.")),
    ("🌧️", ("<strong>The category only measures wind.</strong> A weak storm can still bring deadly floods, so never judge the danger by the category alone.",
             "<strong>La categoría solo mide el viento.</strong> Una tormenta débil también puede traer inundaciones mortales. No juzgues el peligro solo por la categoría.")),
    ("🕰️", ("<strong>Old storms are less certain.</strong> Before airplanes and satellites, some were missed or placed only roughly. Regular lists of storm names began in the 1950s; in Puerto Rico, earlier hurricanes were known by the saint's day.",
             "<strong>Las tormentas antiguas son menos seguras.</strong> Antes de los aviones y satélites, algunas no se registraron o su posición es aproximada. Las listas de nombres comenzaron en los años 50. En Puerto Rico, los huracanes anteriores se conocían por el santo del día.")),
]


def body(lang):
    i = 0 if lang == "en" else 1
    t = lambda k: html.escape(TEXT[k][i], quote=True)
    maps = json.loads((HERE / "storms_map.json").read_text(encoding="utf-8"))
    data = json.loads((HERE / "storms_data.json").read_text(encoding="utf-8"))
    names = {"rgv": ("Rio Grande Valley", "Valle del Río Grande"), "pr": ("Puerto Rico", "Puerto Rico")}
    order = ["rgv", "pr"] if lang == "en" else ["pr", "rgv"]
    first = "Brownsville" if lang == "en" else "San Juan"
    groups = "".join(f'<optgroup label="{names[a][i]}">' + "".join(
        f'<option value="{a}:{html.escape(x["name"])}"{" selected" if x["name"] == first else ""}>{html.escape(x["name"])}</option>' for x in data["areas"][a]["towns"]) + "</optgroup>" for a in order)
    outlines = "".join(f'<g data-area="{a}" data-h="{m["h"]}" data-kx="{m["kx"]}" data-ky="{m["ky"]}" hidden><path class="hn-land" d="{m["land"]}"/><path class="hn-lines" d="{m["lines"]}"/></g>' for a, m in maps.items())
    far = "".join(f'<button type="button" value="{n}" aria-pressed="{"true" if n == 60 else "false"}">{n} {t("miles")}</button>' for n in (30, 60, 100))
    key = "".join(f'<span><i class="hn-c{c}">{c or ("TS" if i == 0 else "TT")}</i></span>' for c in range(6))
    read = "\n".join(f'        <li><span aria-hidden="true">{e}</span><span>{x[i]}</span></li>' for e, x in READ)
    help_, kids = ("/emergency/", "/learn/") if lang == "en" else ("/es/emergencia/", "/es/aprende/")
    src = (f'Source: <a href="https://www.nhc.noaa.gov/data/" target="_blank" rel="noopener">National Hurricane Center, best track data (HURDAT2)</a>, 1851 to {LAST}. Distances and winds at the closest point are my calculation from those tracks. Each new season is added after the center finishes its review, usually in spring.'
           if i == 0 else
           f'Fuente: <a href="https://www.nhc.noaa.gov/data/" target="_blank" rel="noopener">Centro Nacional de Huracanes, trayectorias revisadas (HURDAT2)</a>, de 1851 a {LAST}. Las distancias y los vientos en el punto más cercano son mi cálculo a partir de esas trayectorias. Cada temporada nueva se añade cuando el centro termina su revisión, casi siempre en primavera.')
    return f"""    <section id="storms-near" class="emergency hn" data-src="/data/storms.json">
      <h1>{t('h1')}</h1>
      <p class="section-intro">{t('intro')}</p>
      <div class="hn-pick">
        <label>{t('town')}<select id="hn-town">{groups}</select></label>
        <div class="hn-far" role="group" aria-label="{t('far')}"><span>{t('far')}</span>{far}</div>
        <label class="hn-only"><input type="checkbox" id="hn-only"> {t('only')}</label>
      </div>
      <p class="hn-sum" aria-live="polite"></p>
      <div class="hn-cards"></div>
      <figure class="hn-map">
        <svg viewBox="0 0 1000 700" role="img" aria-label="{t('map')}">{outlines}<g class="hn-paths"></g><g class="hn-spot"></g></svg>
        <figcaption>{key}<span class="hn-now"></span></figcaption>
      </figure>
      <h2>{t('list')}</h2>
      <p class="section-intro">{t('pick')}</p>
      <ul class="hn-list"></ul>
      <p class="hn-more"></p>
      <noscript><p>{t('nojs')} <a href="https://coast.noaa.gov/hurricanes/">coast.noaa.gov/hurricanes</a>.</p></noscript>
      <h2>{t('read')}</h2>
      <ul class="em-rules">
{read}
      </ul>
      <h2>{t('ready')}</h2>
      <p>{t('ready_p')}</p>
      <p class="hn-links"><a class="button" href="{help_}">{t('help')}</a> <a class="button secondary" href="{kids}">{t('kids')}</a></p>
      <p class="fc-stamp">{src}</p>
      <script src="/js/storms.js" defer></script>
    </section>"""


def copy_data(site):
    dest = pathlib.Path(site) / "data" / "storms.json"
    dest.parent.mkdir(exist_ok=True)
    dest.write_bytes((HERE / "storms_data.json").read_bytes())
