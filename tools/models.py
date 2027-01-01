#!/usr/bin/env python3
"""Builds the forecast model pages: /models/ (English) and /es/modelos/ (Spanish).

tools/build_blog.py runs this too. Alone: python3 tools/models.py "My website"

The maps are the ones of the weather app: HRRR, GFS, Euro, AIGFS and AI Euro. The look and the code are in
My website/models/ (models.css and models.js; fields.js has each map's numbers and colours, parts.js how the hours
travel). The numbers come from this site's own function, netlify/functions/models.mjs, which reads NOAA's and
ECMWF's public files; Netlify's CDN keeps each answer, so a map is made once for everyone."""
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

<div class="deck"><div class="panel">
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
    "en": dict(mapName="Forecast model map", fcst="Forecast", model="Model", aiEuro="AI Euro", pause="Pause", time="Time", load="Loading the model…", pick="Choose a map", close="Close"),
    "es": dict(mapName="Mapa de los modelos de pronóstico", fcst="Pronóstico", model="Modelo", aiEuro="Euro IA", pause="Pausar", time="Hora", load="Cargando el modelo…", pick="Escoge un mapa", close="Cerrar"),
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


def build(root):
    for name, p in PAGES.items():
        out = Path(root) / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(PAGE.format(body=BODY.format(**WORDS[p["lang"]], **p), **p), encoding="utf-8")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "My website")
