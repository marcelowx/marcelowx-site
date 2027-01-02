"""The climate dashboard's English page, made from the Spanish one.

The Spanish page, My website/es/cambio-climatico/index.html, is the one written by hand: the look, the code and the
records (the planet's temperature, CO2 and sea level) all live there. This tool writes /climate-change/ by putting each
Spanish phrase of that page into English. Every phrase has to be found exactly as many times as WORDS says; a change to
the Spanish page that is not carried here stops the build, so a half-translated page is never published.

Both home pages show the dashboard in their climate section (tools/climate.py, DASH).
Every January, when NOAA publishes the full year: add it to the records T, C and S in the Spanish page, check the
sentences that name a year, set UPDATED, and run  python3 tools/build_blog.py"""
import os

PATHS = {"en": "/climate-change/", "es": "/es/cambio-climatico/"}
UPDATED = "2027-01-01"  # last change to the page

TITLE = "Climate change: the planet, the Valley and Puerto Rico | MarceloWXTV"
DESC = ("Climate change in numbers: the planet's temperature since 1850, CO₂ in the air, sea level, "
        "and what has changed in the Rio Grande Valley and in Puerto Rico.")

# (Spanish, English, how many times the Spanish appears). Longer phrases come before the shorter ones they contain.
WORDS = [
    # ---- the page itself
    ('<html lang="es">', '<html lang="en">', 1),
    ("Cambio climático: el planeta, el Valle y Puerto Rico | MarceloWXTV", TITLE, 3),
    ("El cambio climático en números: la temperatura del planeta desde 1850, el CO₂ en el aire, el nivel del mar, "
     "y lo que ha cambiado en el Valle del Río Grande y en Puerto Rico.", DESC, 3),
    ('<link rel="canonical" href="https://marcelowx.com/es/cambio-climatico/" />', '<link rel="canonical" href="https://marcelowx.com/climate-change/" />', 1),
    ('<meta property="og:url" content="https://marcelowx.com/es/cambio-climatico/" />', '<meta property="og:url" content="https://marcelowx.com/climate-change/" />', 1),
    ("https://marcelowx.com/img/og-image-es.jpg", "https://marcelowx.com/img/og-image.jpg", 2),
    ('<meta property="og:locale" content="es_US" />\n  <meta property="og:locale:alternate" content="en_US" />',
     '<meta property="og:locale" content="en_US" />\n  <meta property="og:locale:alternate" content="es_US" />', 1),
    ('<a class="brand" href="/es/">', '<a class="brand" href="/">', 1),
    ('<a class="other" href="/climate-change/" lang="en" hreflang="en">English</a>', '<a class="other" href="/es/cambio-climatico/" lang="es" hreflang="es">Español</a>', 1),
    # ---- the menu and the number that leads
    ('aria-label="Lugar"', 'aria-label="Place"', 1),
    ('data-tab="world">Mundo</button>', 'data-tab="world">World</button>', 1),
    ('data-tab="valle">El Valle</button>', 'data-tab="valle">The Valley</button>', 1),
    ('<span class="pre">Cambio climático · </span>', '<span class="pre">Climate change · </span>', 1),
    ('<span id="where">El planeta</span>', '<span id="where">The planet</span>', 1),
    ('$("where").textContent = "El planeta"', '$("where").textContent = "The planet"', 1),
    ('"más cálido que el promedio del siglo XX" : f <= -0.05 ? "más frío que el promedio del siglo XX" : "igual que el promedio del siglo XX"',
     '"warmer than the 20th-century average" : f <= -0.05 ? "cooler than the 20th-century average" : "the same as the 20th-century average"', 1),
    ("más cálido que el promedio del siglo XX", "warmer than the 20th-century average", 2),
    ("El año más cálido desde que empezó el registro, en 1850. Los 10 más cálidos han llegado todos desde 2015.",
     "The warmest year since the record began, in 1850. The 10 warmest have all come since 2015.", 1),
    ("`El ${NTH[place]} año más cálido registrado. Los 10 más cálidos han llegado todos desde 2015.`",
     "`The ${NTH[place]}-warmest year on record. The 10 warmest have all come since 2015.`", 1),
    ("Mueve el año en la cima para ver cómo ha cambiado desde 1850.", "Move the year on the summit to see how it has changed since 1850.", 1),
    # while it climbs by itself, the two lines under the big number stay still
    ('run ? "comparado con el promedio del siglo XX"', 'run ? "compared with the 20th-century average"', 1),
    ("`De ${T0} a ${LAST}, año por año. Toca Pausa para detenerte donde quieras.`",
     "`From ${T0} to ${LAST}, year by year. Tap Pause to stop wherever you like.`", 1),
    ('["", "", "segundo", "tercer", "cuarto", "quinto", "sexto", "séptimo", "octavo", "noveno", "décimo"]',
     '["", "", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"]', 1),
    ("Temperatura promedio de lo que va de esta década. Las décadas de 2000, 2010 y 2020 son las tres más cálidas registradas.",
     "Average temperature so far this decade. The 2000s, 2010s and 2020s are the three warmest decades on record.", 1),
    # ---- the summit
    ("<h2>La cima</h2>", "<h2>The summit</h2>", 1),
    ("<span>Subir</span></button>", "<span>Climb</span></button>", 1),
    ('climbing ? "Pausa" : paused ? "Seguir" : "Subir"', 'climbing ? "Pause" : paused ? "Resume" : "Climb"', 1),
    ("Desde los años 70, cada década ha sido más cálida que la anterior. Arrastra el punto para subir.",
     "Since the 1970s, every decade has been warmer than the one before. Drag the dot to climb.", 1),
    ('class="zero-name">Promedio del siglo XX</span>', 'class="zero-name">20th-century average</span>', 1),
    ('aria-label="Año"', 'aria-label="Year"', 1),
    ("· récord`", "· record`", 2),
    ("grados Fahrenheit", "degrees Fahrenheit", 1),
    # ---- the planet's cards
    ("Temperatura del planeta", "The planet's temperature", 1),
    ("`${year}: el año más cálido desde que empezó el registro, en 1850.`", "`${year}: the warmest year since the record began, in 1850.`", 1),
    ("`${year}, comparado con el promedio del siglo XX.`", "`${year}, compared with the 20th-century average.`", 1),
    ("Cada barra es un año, desde 1850. Desliza sobre ellas para cambiar el año.", "Each bar is a year, since 1850. Slide over them to change the year.", 1),
    ("CO₂ en el aire", "CO₂ in the air", 1),
    ("Mauna Loa lo mide desde 1958. Antes de la era industrial había unas 280 ppm.", "Mauna Loa has measured it since 1958. Before the industrial era it was about 280 ppm.", 1),
    ("`Promedio de ${year} en Mauna Loa, Hawái.`", "`The ${year} average at Mauna Loa, Hawaii.`", 1),
    ("` Lo más reciente: ${Math.round(CNOW)} ppm, en ${CMONTH}.`", "` The latest: ${Math.round(CNOW)} ppm, in ${CMONTH}.`", 1),
    ('CMONTH = "noviembre de 2026"', 'CMONTH = "November 2026"', 1),
    ('m.toLocaleDateString("es-US"', 'm.toLocaleDateString("en-US"', 1),
    ("El dióxido de carbono atrapa calor, y antes de la era industrial había unas 280 ppm. Cada punto de la esfera son 10 ppm. Desliza sobre la línea para cambiar el año.",
     "Carbon dioxide traps heat, and before the industrial era it was about 280 ppm. Each dot in the sphere is 10 ppm. Slide over the line to change the year.", 1),
    ('<p class="label">Nivel del mar</p>', '<p class="label">Sea level</p>', 1),
    ("<small>pulg.</small>", "<small>in.</small>", 1),
    ("Los satélites lo miden desde 1993.", "Satellites have measured it since 1993.", 1),
    ("Desde 1993, medido por satélites. El último año completo es 2024.", "Since 1993, measured by satellites. The last full year is 2024.", 1),
    ("`En ${year}, comparado con 1993. Medido por satélites.`", "`In ${year}, compared with 1993. Measured by satellites.`", 1),
    ("Cerca de dos tercios de la subida viene del hielo que se derrite en tierra, y un tercio del agua, que se expande al calentarse. "
     "La línea punteada del tanque marca el nivel de 1993. Desliza sobre la línea para cambiar el año.",
     "About two-thirds of the rise comes from ice melting on land, and one-third from water that expands as it warms. "
     "The dashed line on the tank marks the 1993 level. Slide over the line to change the year.", 1),
    ("Los 10 años más cálidos registrados", "The 10 warmest years on record", 1),
    ("Todos desde 2015", "All since 2015", 1),
    ("En todo el planeta, con registros desde 1850. Noviembre de 2026 también fue el primer mes con más de 3.6°F (2°C) sobre los niveles preindustriales, "
     "según Copernicus, el servicio climático de Europa.",
     "For the whole planet, in records going back to 1850. November 2026 was also the first month more than 3.6°F (2°C) above pre-industrial levels, "
     "according to Copernicus, Europe's climate service.", 1),
    ("Toca un año para ir a él.", "Tap a year to go to it.", 1),
    # ---- the Valley and Puerto Rico (the words of the site's own English section, tools/climate.py)
    ("Cada década, comparada con el siglo XX", "Each decade, compared with the 20th century", 1),
    ("2020–2025. Toca una barra para ver su número.", "2020–2025. Tap a bar to see its number.", 1),
    ("Toca una barra para ver su número.", "Tap a bar to see its number.", 1),
    ('aria-label="Temperatura promedio de cada década"', 'aria-label="Average temperature of each decade"', 1),
    ("`Década de ${DEC[k]}`", "`${DEC[k]}s`", 1),
    ('<span id="tank2-now">hoy</span>', '<span id="tank2-now">today</span>', 1),
    ('where: "Valle del Río Grande"', 'where: "Rio Grande Valley"', 1),
    ('sea: [12, "años 40"]', 'sea: [12, "1940s"]', 1),
    ('sea: [4.5, "años 60"]', 'sea: [4.5, "1960s"]', 1),
    ('["Calor", "+2.4", "°F", "Los últimos 10 años promediaron 2.4°F más que el siglo XX. Siete de los 10 años más cálidos registrados han llegado desde 2012."]',
     '["Heat", "+2.4", "°F", "The last 10 years averaged 2.4°F warmer than the 20th century. Seven of the 10 warmest years on record have come since 2012."]', 1),
    ('["Nivel del mar", "≈1", "pie", "En Port Isabel, el mar está como un pie más alto que a finales de los años 40, en parte porque el terreno se hunde poco a poco. '
     'Las inundaciones por marea alta también son más comunes, con un récord de 12 días en 2020."]',
     '["Sea level", "≈1", "foot", "At Port Isabel, the sea is about a foot higher than in the late 1940s, partly because the land is slowly sinking. '
     'High-tide flooding is also more common, with a record 12 days in 2020."]', 1),
    ('["Lluvia y sequía", "Más extremas", "", "Se proyectan sequías más intensas, porque el calor seca más rápido el suelo. '
     'También aguaceros más fuertes, porque el aire cálido retiene más agua, cerca de 4% más por cada 1°F."]',
     '["Rain and drought", "More extreme", "", "Droughts are projected to get more intense, because heat dries the soil faster. '
     'So are downpours, because warm air holds more water, about 4% more for each 1°F."]', 1),
    ('["Calor", "+1.7", "°F", "Los últimos 10 años promediaron 1.7°F más que el siglo XX. Nueve de los 10 años más cálidos registrados han llegado desde 2010, '
     'y las noches que no bajan de 80°F han ido en aumento desde finales de los años 90."]',
     '["Heat", "+1.7", "°F", "The last 10 years averaged 1.7°F warmer than the 20th century. Nine of the 10 warmest years on record have come since 2010, '
     'and nights that stay at 80°F or above have been increasing since the late 1990s."]', 1),
    ('["Nivel del mar", "+4½", "pulg.", "En San Juan, el mar está unas 4½ pulgadas más alto que en los años 60."]',
     '["Sea level", "+4½", "in.", "In San Juan, the sea is about 4½ inches higher than in the 1960s."]', 1),
    ('["Huracanes", "Más intensos", "", "No se espera que más huracanes toquen tierra. Pero se proyecta que pasen más tiempo en categoría 3 o más, y que traigan lluvias más fuertes."]',
     '["Hurricanes", "More intense", "", "The number that make landfall isn\'t expected to rise. But they are projected to spend more of their time at Category 3 or stronger, '
     'and to bring heavier rain."]', 1),
    # ---- the sources
    ('Fuentes: la temperatura del planeta es de NOAA (1850 a 2025, comparada con el promedio de 1901 a 2000); el CO₂, de NOAA en Mauna Loa; '
     'el nivel del mar por satélite, del NOAA Laboratory for Satellite Altimetry (1993 a 2024). Los datos del Valle y de Puerto Rico, con sus fuentes y las preguntas comunes, '
     'están en la <a href="/es/#climate">sección de cambio climático</a> de la portada.',
     'Sources: the planet\'s temperature is from NOAA (1850 to 2025, compared with the 1901 to 2000 average); CO₂, from NOAA at Mauna Loa; '
     'sea level by satellite, from the NOAA Laboratory for Satellite Altimetry (1993 to 2024). The numbers for the Valley and Puerto Rico, with their sources and the common questions, '
     'are in the <a href="/#climate">climate change section</a> of the home page.', 1),
]


def english(spanish):
    page = spanish
    for es, en, times in WORDS:
        found = page.count(es)
        assert found == times, f"climate dashboard: expected {times} of this Spanish phrase, found {found}: {es[:90]}"
        page = page.replace(es, en)
    return page


def build(site):
    source = os.path.join(site, PATHS["es"].strip("/"), "index.html")
    page = english(open(source, encoding="utf-8").read())
    out = os.path.join(site, PATHS["en"].strip("/"))
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page)
    return page


if __name__ == "__main__":
    import re
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    page = build(os.path.join(root, "My website"))
    # What is still in Spanish outside the comments? (the comments of the code stay in Spanish)
    text = re.sub(r"/\*.*?\*/", "", page, flags=re.S)
    text = "\n".join(re.sub(r"(^|\s)//.*$", "", line) for line in text.splitlines())
    left = sorted(set(re.findall(r"[^\s\"'`<>=;(){}]*[áéíóúñ¿¡][^\s\"'`<>=;(){}]*", text)))
    print("written:", PATHS["en"], "| words with Spanish letters left outside comments:", left or "none")
