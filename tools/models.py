#!/usr/bin/env python3
"""Builds the forecast model pages: /models/ (English) and /es/modelos/ (Spanish).

tools/build_blog.py runs this too. Alone: python3 tools/models.py "My website"

The maps are the ones of the weather app: HRRR, GFS, Euro, AIGFS and AI Euro. The look and the code are in
My website/models/ (models.css and models.js; fields.js has each map's numbers and colours, parts.js how the hours
travel). The numbers come from this site's own function, netlify/functions/models.mjs, which reads NOAA's and
ECMWF's public files; Netlify's CDN keeps each answer, so a map is made once for everyone.

With ?embed in the address the page is its small version, and card() puts that one on the home pages, in the
section of radars and maps: the next hours of the model that fits where the visitor is, and a way in.

The map moves with the hand and has three buttons of its own: closer, farther and back to where it started.
The cursor is the site's lightning bolt (tools/bolt_cursor.py draws it; css/site.css explains its rules)."""
import sys
from pathlib import Path

UPDATED = "2027-01-01"  # last change to the page
PATHS = {"en": "/models/", "es": "/es/modelos/"}
MENU = {"en": "Forecast Models", "es": "Modelos de pronóstico"}

BODY = """<main>
<div id="map" role="application" aria-label="{mapName}"></div>

<header class="top">
  <p class="row"><a class="brand" href="{home}"><i></i><i></i><i></i>MarceloWXTV</a><a class="lang" href="{other}" lang="{otherLang}">{otherName}</a></p>
  <h1 id="title">{h1}</h1>
  <p class="stamp"><b id="badge" hidden>{fcst}</b><time id="clock"></time></p>
  <p id="under"></p>
</header>

<a id="open" class="open" href="{path}" target="_top" aria-label="{open}" hidden><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></span></a>
<div class="deck"><div id="tools" class="tools" role="group" aria-label="{mapTools}">
  <button id="zin" type="button" aria-label="{zoomIn}" title="{zoomIn}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
  <button id="zout" type="button" aria-label="{zoomOut}" title="{zoomOut}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
  <button id="home" type="button" aria-label="{backHome}" title="{backHome}" aria-disabled="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.5 12 4l8.5 7.5M6 10v9.5h4.5V14h3v5.5H18V10"/></svg></button>
</div><div class="panel">
  <div class="mrow">
    <div id="mseg" class="seg" role="group" aria-label="{model}">
      <button type="button" value="hrrr" aria-pressed="false">HRRR</button><button type="button" value="gfs" aria-pressed="false">GFS</button><button type="button" value="ecmwf" aria-pressed="false" aria-label="Euro, ECMWF">Euro</button><button type="button" value="aigfs" aria-pressed="false">AIGFS</button><button type="button" value="aifs" aria-pressed="false" aria-label="{aiEuro}, AIFS">{aiEuro}</button>
    </div>
    <button id="mfield" type="button" aria-haspopup="dialog"><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
  </div>
  <div class="play">
    <button id="go" type="button" aria-label="{pause}"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></button>
    <input id="time" type="range" aria-label="{time}" min="0" max="1" value="0" step="1" disabled>
    <output id="ago" for="time"></output>
  </div>
  <div class="key"><canvas id="scale" aria-hidden="true"></canvas><div id="ends" class="ends"></div></div>
</div></div>
<p id="note" class="note" role="status">{load}</p>
</main>

<div id="shade" class="shade" hidden></div>
<div id="sheet" class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" hidden>
  <div class="sheet-top"><h2 id="sheet-title" tabindex="-1">{pick}</h2><button id="sheet-x" type="button" aria-label="{close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div>
  <div id="sheet-body"></div>
</div>
"""

PAGE = """<!DOCTYPE html>
<html lang="{lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>{title} | MarceloWXTV</title>
  <meta name="description" content="{desc}" />
  <meta name="author" content="Marcelo Rivera González" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#050505" />
  <link rel="canonical" href="https://marcelowx.com{path}" />
  <link rel="alternate" hreflang="en" href="https://marcelowx.com/models/" />
  <link rel="alternate" hreflang="es" href="https://marcelowx.com/es/modelos/" />
  <link rel="alternate" hreflang="x-default" href="https://marcelowx.com/models/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="MarceloWXTV" />
  <meta property="og:url" content="https://marcelowx.com{path}" />
  <meta property="og:title" content="{title} | MarceloWXTV" />
  <meta property="og:description" content="{desc}" />
  <meta property="og:image" content="https://marcelowx.com/img/{og}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="preconnect" href="https://gibs.earthdata.nasa.gov" crossorigin />
  <script>if (location.search === "?embed") document.documentElement.className = "embed";</script>
  <link rel="stylesheet" href="/radar/lib/maplibre-gl.css" />
  <link rel="stylesheet" href="/models/models.css" />
</head>
<body>
{body}<noscript><style>#note{{display:none}}</style><p class="note">{noscript}</p></noscript>
<script src="/radar/lib/maplibre-gl.js"></script>
<script type="module" src="/models/models.js"></script>
</body>
</html>
"""

WORDS = {  # what shows for the moment before the script starts; models.js holds the rest
    "en": dict(mapName="Forecast model map", fcst="Forecast", model="Model", aiEuro="AI Euro", pause="Pause", time="Time", load="Loading the model…", pick="Choose a map", close="Close", open="Open the forecast models",
               mapTools="Move the map", zoomIn="Zoom in", zoomOut="Zoom out", backHome="Back to the starting view"),
    "es": dict(mapName="Mapa de los modelos de pronóstico", fcst="Pronóstico", model="Modelo", aiEuro="Euro IA", pause="Pausar", time="Hora", load="Cargando el modelo…", pick="Escoge un mapa", close="Cerrar", open="Abrir los modelos de pronóstico",
               mapTools="Mover el mapa", zoomIn="Acercar", zoomOut="Alejar", backHome="Volver a la posición original"),
}

PAGES = {
    "models/index.html": dict(
        lang="en", path="/models/", other="/es/modelos/", otherLang="es", otherName="Español", home="/", og="og-image.jpg", h1="Forecast Models",
        title="Forecast Models: HRRR, GFS, Euro and AI Models",
        desc="Forecast model maps for the United States, the Rio Grande Valley and Puerto Rico: HRRR, GFS, Euro, and the AI models AIGFS and AI Euro. Future radar, rain, temperature, wind gusts and more.",
        noscript="The model maps need JavaScript."),
    "es/modelos/index.html": dict(
        lang="es", path="/es/modelos/", other="/models/", otherLang="en", otherName="English", home="/es/", og="og-image-es.jpg", h1="Modelos de pronóstico",
        title="Modelos de pronóstico: HRRR, GFS, Euro y modelos de IA",
        desc="Mapas de los modelos de pronóstico para Estados Unidos, el Valle del Río Grande y Puerto Rico: HRRR, GFS, Euro y los modelos de inteligencia artificial AIGFS y AI Euro. Radar futuro, lluvia, temperatura, ráfagas de viento y más.",
        noscript="Los mapas de los modelos necesitan JavaScript."),
}


CARD = {
    "en": dict(h3="💻 Forecast models", frame="Forecast model map", text="What's coming, according to the models: HRRR, GFS, Euro, and the AI models AIGFS and AI Euro. A model is a computer forecast, and it can be wrong.",
               words='Rather read it? See the <a href="/rio-grande-valley-forecast/">Valley forecast</a> and the <a href="/puerto-rico-forecast/">Puerto Rico forecast</a>.', button="Open the models"),
    "es": dict(h3="💻 Modelos de pronóstico", frame="Mapa de los modelos de pronóstico", text="Lo que viene, según los modelos: HRRR, GFS, Euro y los modelos de inteligencia artificial AIGFS y Euro IA. Un modelo es un pronóstico de computadora y puede equivocarse.",
               words='¿Prefieres leerlo? Mira el <a href="/es/pronostico-valle-del-rio-grande/">pronóstico del Valle</a> y el <a href="/es/pronostico-puerto-rico/">pronóstico de Puerto Rico</a>.', button="Abrir los modelos"),
}
START, END = "<!-- MODELS CARD START (tools/models.py) -->", "<!-- MODELS CARD END -->"


def card(lang):
    """The card of the home page: the small, live version of the page and a way in."""
    c = CARD[lang]
    return f"""{START}
        <div class="card map-card models-card">
          <h3>{c['h3']}</h3>
          <iframe class="radar-live models-live" src="{PATHS[lang]}?embed" title="{c['frame']}" loading="lazy"></iframe>
          <p>{c['text']}</p>
          <p class="in-words">{c['words']}</p>
          <div class="map-actions">
            <a class="button" href="{PATHS[lang]}">{c['button']}</a>
          </div>
        </div>
        {END}"""


def place(root):
    """Puts the card on each home page, after the two radars (before the national forecast map), or renews it."""
    for lang, name in (("en", "index.html"), ("es", "es/index.html")):
        f = Path(root) / name
        s = f.read_text(encoding="utf-8")
        if START in s:
            s = s[:s.index(START)] + card(lang) + s[s.index(END) + len(END):]
        else:
            at = s.rindex('<div class="card map-card">', 0, s.index("https://www.wpc.ncep.noaa.gov/noaa/noaad1.gif"))
            s = s[:at] + card(lang) + "\n\n        " + s[at:]
        f.write_text(s, encoding="utf-8")


def build(root):
    for name, p in PAGES.items():
        out = Path(root) / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(PAGE.format(body=BODY.format(**WORDS[p["lang"]], **p), **p), encoding="utf-8")
    place(root)


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "My website")
