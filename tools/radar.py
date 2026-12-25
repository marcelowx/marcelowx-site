#!/usr/bin/env python3
"""Builds the live radar pages: /radar/ (English) and /es/radar/ (Spanish), with rain, wind velocity and lightning.

tools/build_blog.py runs this too. Alone: python3 tools/radar.py "My website"

The look and the code are in My website/radar/ (radar.css and radar.js; colours, cities and views are at the top of
radar.js). Links open one view: /radar/#valley, /radar/#puerto-rico, and with -velocity at the end, wind velocity.
card() is the small live version in the cards of the home and forecast pages (/radar/?embed, ".embed" in radar.css).
Lightning comes from netlify/functions/lightning.mjs. Licenses of borrowed files: My website/radar/lib/CREDITS.txt."""
import html
import sys
from pathlib import Path

UPDATED = "2026-12-23"  # last change to the page
PATHS = {"en": "/radar/", "es": "/es/radar/"}
MENU = {"en": "Live Radar", "es": "Radar en vivo"}
VIEWS = {"rgv": "valley", "pr": "puerto-rico"}  # the area names of forecast_pages.py -> the end of the link

BODY = """<main>
<div id="map" role="application" aria-label="{mapName}"></div>

<header id="banner" class="banner">
  <h1 id="title">{h1}</h1>
  <p class="stamp"><b id="badge" class="badge" hidden></b><time id="clock"></time><span id="day"></span></p>
  <a class="brand" href="{home}"><i></i><i></i><i></i>MarceloWXTV</a>
  <a id="lang" class="lang" href="{other}">{otherName}</a>
</header>

<a id="open" class="open" target="_top" hidden><span><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></span></a>
<button id="warn" class="warn calm" type="button" hidden></button>
<div class="tools">
  <button id="in" class="zoom" type="button" aria-label="{in_}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
  <button id="out" class="zoom" type="button" aria-label="{out_}"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
  <button id="weak" type="button" aria-pressed="false" aria-label="{weak_}"><svg viewBox="0 0 24 24"><path d="M4 18a11 11 0 0 1 11-11M4 12a17 17 0 0 1 9-8M9 19a7 7 0 0 1 7-7"/><circle cx="18.5" cy="18.5" r="1.6" fill="currentColor"/></svg></button>
  <button id="tilt" type="button" aria-pressed="false" aria-label="{tilt_}"><svg viewBox="0 0 24 24"><path d="M7 7h10l4 11H3zM5 12.5h14M12 7v11"/></svg></button>
  <button id="clean" type="button" aria-label="{clean_}"><svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="M15.5 11l6-3.5v9l-6-3.5"/></svg></button>
</div>

<footer id="deck" class="deck">
  <div id="tabs" class="tabs" role="tablist">
    <button type="button" role="tab" value="valley">{valley}</button><button type="button" role="tab" value="puerto-rico">Puerto Rico</button>
  </div>
  <div id="layers" class="layers" role="group">
    <button type="button" value="rain" aria-pressed="true"><span>{rain}</span></button><button type="button" value="velocity" aria-pressed="false"><span>{velocity}</span></button>
    <button type="button" value="bolt" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 1.5 5.5 13.5H11L9 22.5 18.5 10H12.8L16.8 1.5z"/></svg><span>{bolt}</span></button>
  </div>
  <div class="play">
    <button id="go" class="go" type="button" aria-label="{go_}"><svg viewBox="0 0 24 24"></svg></button>
    <input id="time" type="range" aria-label="{time_}" min="0" max="1" value="1" step="1">
    <output id="ago" for="time"></output>
  </div>
  <div class="key"><b id="kind">{rain}</b><span id="light">{light}</span><canvas id="scale" aria-hidden="true"></canvas><span id="heavy">{heavy}</span></div>
</footer>
<div id="note" class="note" role="status">{load}</div>
</main>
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
  <link rel="alternate" hreflang="en" href="https://marcelowx.com/radar/" />
  <link rel="alternate" hreflang="es" href="https://marcelowx.com/es/radar/" />
  <link rel="alternate" hreflang="x-default" href="https://marcelowx.com/radar/" />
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
  <link rel="preconnect" href="https://opengeo.ncep.noaa.gov" crossorigin />
  <script>if (location.search === "?embed") document.documentElement.className = "embed";</script>
  <link rel="stylesheet" href="/radar/lib/maplibre-gl.css" />
  <link rel="stylesheet" href="/radar/radar.css" />
</head>
<body>
{body}<noscript><style>#note{{display:none}}</style><p class="note">{noscript} <a href="https://radar.weather.gov/">radar.weather.gov</a></p></noscript>
<script src="/radar/lib/maplibre-gl.js"></script>
<script src="/radar/radar.js"></script>
</body>
</html>
"""

WORDS = {  # what shows for the moment before the script starts; radar.js holds the rest
    "en": dict(valley="Valley", rain="Rain", velocity="Velocity", bolt="Lightning", light="Light", heavy="Heavy", load="Loading the radar…",
               mapName="Radar map", in_="Zoom in", out_="Zoom out", weak_="Show everything the radar sees", tilt_="Tilt the map", clean_="Clean screen for recording", go_="Pause", time_="Radar time"),
    "es": dict(valley="Valle", rain="Lluvia", velocity="Velocidad", bolt="Rayos", light="Ligera", heavy="Fuerte", load="Cargando el radar…",
               mapName="Mapa del radar", in_="Acercar", out_="Alejar", weak_="Mostrar todo lo que ve el radar", tilt_="Inclinar el mapa", clean_="Pantalla limpia para grabar", go_="Pausar", time_="Hora del radar"),
}

PAGES = {
    "radar/index.html": dict(
        lang="en", path="/radar/", other="/es/radar/", otherName="Español", home="/", og="og-image.jpg", h1="Valley Radar",
        title="Live Radar: Rio Grande Valley and Puerto Rico",
        desc="Live radar for the Rio Grande Valley and Puerto Rico: rain, wind velocity, lightning, and storm and flood warnings.",
        noscript="The radar needs JavaScript. You can also see it at"),
    "es/radar/index.html": dict(
        lang="es", path="/es/radar/", other="/radar/", otherName="English", home="/es/", og="og-image-es.jpg", h1="Radar del Valle",
        title="Radar en vivo: Valle del Río Grande y Puerto Rico",
        desc="Radar en vivo del Valle del Río Grande y Puerto Rico: lluvia, velocidad del viento, rayos y avisos de tormentas e inundaciones.",
        noscript="El radar necesita JavaScript. También puedes verlo en"),
}


def card(area, lang, name):
    """The live radar of one area, for a card. name: what screen readers call it."""
    return f'<iframe class="radar-live" src="{PATHS[lang]}?embed#{VIEWS[area]}" title="{html.escape(name)}" loading="lazy"></iframe>'


def build(root):
    for name, p in PAGES.items():
        out = Path(root) / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(PAGE.format(body=BODY.format(**WORDS[p["lang"]], **p), **p), encoding="utf-8")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "My website")
