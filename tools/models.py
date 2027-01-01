#!/usr/bin/env python3
"""Builds the forecast model pages: /models/ (English) and /es/modelos/ (Spanish).

tools/build_blog.py runs this too. Alone: python3 tools/models.py "My website"

The maps are the ones of the weather app: HRRR, GFS, Euro, AIGFS and AI Euro. The page shows the app's model screen
in a frame (the app's /app/embed, made by cloudflare/build.mjs on the weather-app branch), so a map that changes in
the app changes here too. APP is the app's address: change it here when the app moves to its own address, and add
that address to the pages allowed to show the frame (cloudflare/build.mjs)."""
import sys
from pathlib import Path

UPDATED = "2027-01-01"  # last change to the page
APP = "https://marcelowx-app.marcelo-rlrh.workers.dev"
PATHS = {"en": "/models/", "es": "/es/modelos/"}
MENU = {"en": "Forecast Models", "es": "Modelos de pronóstico"}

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
  <link rel="preconnect" href="{app}" />
  <style>
    :root{{color-scheme:dark;--bar:calc(46px + env(safe-area-inset-top))}}
    html,body{{height:100%;margin:0;overflow:hidden;background:#050505;color:#fff;font:400 16px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-text-size-adjust:100%;overscroll-behavior:none}}
    .bar{{position:fixed;z-index:2;inset:0 0 auto;height:var(--bar);box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:env(safe-area-inset-top) max(14px,env(safe-area-inset-right)) 0 max(14px,env(safe-area-inset-left));background:#050505;border-bottom:3px solid #b30000}}
    .bar a{{color:#fff;text-decoration:none;font-size:clamp(14px,4vw,16px);font-weight:800;white-space:nowrap}}
    .bar a:focus-visible{{outline:2px solid #fff;outline-offset:3px;border-radius:4px}}
    .bar .brand::before{{content:"\\2039";margin-right:7px;color:#ff3333}}
    .bar h1{{flex:1;min-width:0;margin:0;overflow:hidden;font-size:clamp(12px,3.5vw,15px);font-weight:600;color:#bdbdc6;text-align:center;text-overflow:ellipsis;white-space:nowrap}}
    .bar .lang{{padding:4px 10px;border:1px solid #2a2a31;border-radius:999px;font-size:13px;font-weight:700}}
    iframe{{position:fixed;inset:var(--bar) 0 0;width:100%;height:calc(100vh - var(--bar));height:calc(100dvh - var(--bar));border:0;background:#050505}}
    .note{{position:fixed;inset:calc(var(--bar) + 24px) 16px auto;margin:0;text-align:center}}
  </style>
</head>
<body>
<header class="bar">
  <a class="brand" href="{home}">MarceloWXTV</a>
  <h1>{h1}</h1>
  <a class="lang" href="{other}" lang="{otherLang}">{otherName}</a>
</header>
<main><iframe src="{app}/app/embed?lang={lang}" title="{frame}"></iframe></main>
<noscript><p class="note">{noscript}</p></noscript>
</body>
</html>
"""

PAGES = {
    "models/index.html": dict(
        lang="en", path="/models/", other="/es/modelos/", otherLang="es", otherName="Español", home="/", og="og-image.jpg", h1="Forecast Models",
        title="Forecast Models: HRRR, GFS, Euro and AI Models",
        desc="Forecast model maps for the United States, the Rio Grande Valley and Puerto Rico: HRRR, GFS, Euro, and the AI models AIGFS and AI Euro. Future radar, rain, temperature, wind gusts and more.",
        frame="Forecast model maps: HRRR, GFS, Euro, AIGFS and AI Euro",
        noscript="The model maps need JavaScript."),
    "es/modelos/index.html": dict(
        lang="es", path="/es/modelos/", other="/models/", otherLang="en", otherName="English", home="/es/", og="og-image-es.jpg", h1="Modelos de pronóstico",
        title="Modelos de pronóstico: HRRR, GFS, Euro y modelos de IA",
        desc="Mapas de los modelos de pronóstico para Estados Unidos, el Valle del Río Grande y Puerto Rico: HRRR, GFS, Euro y los modelos de inteligencia artificial AIGFS y AI Euro. Radar futuro, lluvia, temperatura, ráfagas de viento y más.",
        frame="Mapas de los modelos de pronóstico: HRRR, GFS, Euro, AIGFS y AI Euro",
        noscript="Los mapas de los modelos necesitan JavaScript."),
}


def build(root):
    for name, p in PAGES.items():
        out = Path(root) / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(PAGE.format(app=APP, **p), encoding="utf-8")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "My website")
