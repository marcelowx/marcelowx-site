"""Build the MarceloWXTV blog (English /blog/ and Spanish /es/blog/) from tools/posts.json.

Usage (from the repo root):  python3 tools/build_blog.py

For each post it writes:
  My website/blog/<slug_en>/index.html      (English)
  My website/es/blog/<slug_es>/index.html   (Spanish)
and it refreshes the blog index pages, the "latest posts" block and the
newsletter signup on both home pages (between the BLOG:LATEST and NEWSLETTER
markers), the footer links on the home pages, the /thanks/ and /es/gracias/ pages,
the terms and security pages (text in tools/legal.py), the emergency page (text in
tools/emergency.py), the earthquakes page (text in tools/earthquakes.py),
the climate change section on both home pages (tools/climate.py), the forecast pages
(tools/forecast_pages.py), the live radar pages (tools/radar.py), and sitemap.xml.
Post bodies are HTML written in posts.json; everything else is generated. A post with
"areas": ["rgv"] or ["pr"] is listed only on that area's forecast page; without it, on both.
"""
import html
import json
import os
import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

import climate
import earthquakes
import learn
import storms
import widget
import forecast_pages
import local_maps
import national_map
import radar
import emergency
from legal import LEGAL, PATHS as LEGAL_PATHS, UPDATED as LEGAL_UPDATED

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "My website")
BASE = "https://marcelowx.com"

MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]


def forecast_links(lang):
    return [(forecast_pages.PATHS[area][lang], forecast_pages.MENU[area][0 if lang == "en" else 1]) for area in forecast_pages.PATHS]


T = {
    "en": {
        "home": "/", "blog": "/blog/", "other_lang": "es", "switch_label": "Español",
        "nav": [("Weather", [*forecast_links("en"), (radar.PATHS["en"], radar.MENU["en"]), ("/#current-weather", "Temperatures"), ("/#national", "National Map"), ("/#radar", "Radar & Maps"), ("/#tropical", "Tropical"), ("/#rgv-weather", "Rio Grande Valley")]),
                ("Alerts", "/#alerts"), ("Emergency", "/emergency/"),
                ("Science", [("/#climate", "Climate Change"), *([(storms.PATHS["en"], storms.MENU["en"])] if storms.LAUNCHED else []), ("/earthquakes/", "Earthquakes"), (learn.PATHS["en"], learn.MENU["en"]), ("/blog/", "Weather Explainers"), ("/#portfolio", "Map Portfolio")]),
                ("Videos", "/#videos"),
                ("About", [("/#about", "About Marcelo"), ("/#services", "Services"), (widget.PATHS["en"], widget.MENU["en"]), ("/#newsletter", "Newsletter"), ("/#contact", "Contact")])],
        "menu": "Menu",
        "nav_label": "Main navigation",
        "tagline": "Bilingual Meteorologist · <span style=\"white-space: nowrap\">Rio Grande Valley &amp; Puerto Rico</span>",
        "blog_title": "Weather Explainers",
        "blog_h1": "📝 Weather Explainers",
        "blog_intro": "Short, practical write-ups of my weather videos for the Rio Grande Valley, South Texas, and Puerto Rico.",
        "blog_desc": "Short weather explainers from bilingual meteorologist Marcelo Rivera González for the Rio Grande Valley, South Texas, and Puerto Rico.",
        "read": "Read →", "back": "← All explainers", "watch": "Watch the video",
        "by": "By Marcelo Rivera González, meteorologist",
        "latest_h2": "📝 Weather Explainers", "latest_more": "All explainers →",
        "latest_intro": "Quick write-ups of my latest weather videos.",
        "footer1": "MarceloWXTV · Weather, climate, and geospatial science communication.",
        "footer2": "For life-threatening weather, always follow official warnings from the National Weather Service, National Hurricane Center, and local emergency management.",
        "follow": "Follow MarceloWXTV for more:",
        "og_locale": "en_US", "og_alt_locale": "es_US", "og_image": "/img/og-image.jpg",
        "nl_h2": "📬 Weekly Weather &amp; Science Newsletter",
        "nl_short": "📬 Get the weekly weather &amp; science newsletter",
        "nl_intro": "Every week: the top stories in meteorology, climate and science, my newest videos and explainers, and a look ahead for the Rio Grande Valley and Puerto Rico. In English and Spanish. Free, and you can unsubscribe anytime.",
        "nl_name": "Name", "nl_name_ph": "Your name", "nl_email": "Email", "nl_email_ph": "you@example.com",
        "nl_button": "Subscribe", "nl_bot": "Leave this empty",
        "thanks_path": "/thanks/", "thanks_title": "Thanks for subscribing!",
        "thanks_body": "Welcome, you're on the list! A welcome email from news@marcelowx.com is on its way to your inbox (if you don't see it, check your spam or promotions folder). Every week you'll get the top weather, climate and science stories in English and Spanish.",
        "thanks_home": "Back to the homepage", "thanks_blog": "Read the latest explainers",
    },
    "es": {
        "home": "/es/", "blog": "/es/blog/", "other_lang": "en", "switch_label": "English",
        "nav": [("Tiempo", [*forecast_links("es"), (radar.PATHS["es"], radar.MENU["es"]), ("/es/#current-weather", "Temperaturas"), ("/es/#national", "Mapa nacional"), ("/es/#radar", "Radar y mapas"), ("/es/#tropical", "Trópico"), ("/es/#rgv-weather", "Valle del Río Grande")]),
                ("Alertas", "/es/#alerts"), ("Emergencia", "/es/emergencia/"),
                ("Ciencia", [("/es/#climate", "Cambio climático"), *([(storms.PATHS["es"], storms.MENU["es"])] if storms.LAUNCHED else []), ("/es/temblores/", "Temblores"), (learn.PATHS["es"], learn.MENU["es"]), ("/es/blog/", "Explicaciones del tiempo"), ("/es/#portfolio", "Portafolio de mapas")]),
                ("Videos", "/es/#videos"),
                ("Sobre mí", [("/es/#about", "Quién soy"), ("/es/#services", "Servicios"), (widget.PATHS["es"], widget.MENU["es"]), ("/es/#newsletter", "Boletín"), ("/es/#contact", "Contacto")])],
        "menu": "Menú",
        "nav_label": "Navegación principal",
        "tagline": "Meteorólogo bilingüe · <span style=\"white-space: nowrap\">Valle del Río Grande y Puerto Rico</span>",
        "blog_title": "Explicaciones del tiempo",
        "blog_h1": "📝 Explicaciones del tiempo",
        "blog_intro": "Resúmenes cortos y prácticos de mis videos del tiempo para el Valle del Río Grande, el sur de Texas y Puerto Rico.",
        "blog_desc": "Explicaciones del tiempo en español del meteorólogo bilingüe Marcelo Rivera González para el Valle del Río Grande, el sur de Texas y Puerto Rico.",
        "read": "Leer →", "back": "← Todas las explicaciones", "watch": "Ver el video",
        "by": "Por Marcelo Rivera González, meteorólogo",
        "latest_h2": "📝 Explicaciones del tiempo", "latest_more": "Todas las explicaciones →",
        "latest_intro": "Resúmenes rápidos de mis videos del tiempo más recientes.",
        "footer1": "MarceloWXTV · Comunicación sobre el tiempo, el clima y la ciencia geoespacial.",
        "footer2": "Ante condiciones del tiempo que pongan vidas en peligro, sigue siempre los avisos oficiales del Servicio Nacional de Meteorología, el Centro Nacional de Huracanes y las agencias locales de manejo de emergencias.",
        "follow": "Sigue a MarceloWXTV para más:",
        "og_locale": "es_US", "og_alt_locale": "en_US", "og_image": "/img/og-image-es.jpg",
        "nl_h2": "📬 Boletín semanal del tiempo y la ciencia",
        "nl_short": "📬 Recibe el boletín semanal del tiempo y la ciencia",
        "nl_intro": "Cada semana: las noticias más importantes de meteorología, clima y ciencia, mis videos y explicaciones más recientes, y un vistazo a lo que viene para el Valle del Río Grande y Puerto Rico. En español e inglés. Gratis, y puedes darte de baja cuando quieras.",
        "nl_name": "Nombre", "nl_name_ph": "Tu nombre", "nl_email": "Correo electrónico", "nl_email_ph": "tu@ejemplo.com",
        "nl_button": "Suscribirme", "nl_bot": "Deja esto vacío",
        "thanks_path": "/es/gracias/", "thanks_title": "¡Gracias por suscribirte!",
        "thanks_body": "¡Bienvenido/a, ya estás en la lista! Un correo de bienvenida de news@marcelowx.com va camino a tu buzón (si no lo ves, revisa la carpeta de spam o promociones). Cada semana recibirás las noticias más importantes sobre el tiempo, el clima y la ciencia, en español e inglés.",
        "thanks_home": "Volver a la página principal", "thanks_blog": "Leer las explicaciones más recientes",
    },
}

SOCIAL = [("TikTok", "https://www.tiktok.com/@marcelowxtv"), ("Instagram", "https://www.instagram.com/marcelowxtv/"),
          ("YouTube", "https://www.youtube.com/@marcelowxtv"), ("Facebook", "https://www.facebook.com/profile.php?id=61553970173817")]


def fmt_date(iso, lang):
    d = date.fromisoformat(iso)
    if lang == "en":
        return f"{MONTHS_EN[d.month - 1]} {d.day}, {d.year}"
    return f"{d.day} de {MONTHS_ES[d.month - 1]} de {d.year}"


def esc(s):
    return html.escape(s, quote=True)


def post_paths(post):
    return {"en": f"/blog/{post['slug_en']}/", "es": f"/es/blog/{post['slug_es']}/"}


def video(post, lang):
    """The video for this language: a post may give each language its own
    youtube_id / video_title / video_date, or share one at the top level."""
    p = post[lang]
    return (p.get("youtube_id", post.get("youtube_id")),
            p.get("video_title", post.get("video_title")),
            p.get("video_date", post.get("video_date")))


def with_timezone(value):
    """Google wants dates in structured data as a full time with a timezone
    ("2026-12-19T12:00:00-06:00"). A plain "2026-12-19" becomes noon, Central time,
    that day; a value that already has a time is left as it is."""
    if value and len(value) == 10:
        noon = datetime.fromisoformat(value).replace(hour=12, tzinfo=ZoneInfo("America/Chicago"))
        return noon.isoformat()
    return value


def thumb(post, lang="en"):
    return f"https://i.ytimg.com/vi/{video(post, lang)[0]}/hqdefault.jpg"


def nav_html(lang, path, switch_path):
    """The site menu, the same on every page. T[lang]["nav"] holds (label, link) or (group, [(link, label), ...]).
    Computers: groups open as drop-downs. Phones: a Menu button opens the whole list; the two
    urgent links stay in the bar. js/site.js does the opening and closing, and shows the
    "#tropical" link only in hurricane season (see data-season there)."""
    t, home = T[lang], T[lang]["home"]
    here = lambda href: href == path or (href == t["blog"] and path.startswith(href))

    def link(href, label):
        shown = href[len(home):] if path == home and href.startswith(home + "#") else href
        return f'<a href="{shown}"{" aria-current=\"page\"" if here(href) else ""}>{esc(label)}</a>'

    items = []
    for label, target in t["nav"]:
        if isinstance(target, str):
            items.append(f"      <li>{link(target, label)}</li>")
        else:
            current = ' class="is-here"' if any(here(h) for h, _ in target) else ""
            season = lambda h: ' data-season="tropical" hidden' if h.endswith("#tropical") else ""
            rows = "".join(f"<li{season(h)}>{link(h, l)}</li>" for h, l in target)
            items.append(f"      <li><details{current}><summary>{esc(label)}</summary><ul>{rows}</ul></details></li>")
    quick = "".join(link(h, l) for l, h in t["nav"] if isinstance(h, str) and not h.endswith("#videos"))
    other = t["other_lang"]
    return "\n".join([
        f'  <nav class="site-nav" aria-label="{t["nav_label"]}">',
        f'    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-menu"><span aria-hidden="true">☰</span> {t["menu"]}</button>',
        f'    <div class="nav-quick">{quick}</div>',
        '    <ul id="site-menu" class="nav-menu">', *items, "    </ul>",
        f'    <a class="lang-switch" href="{switch_path}" hreflang="{other}" lang="{other}">{t["switch_label"]}</a>',
        "    <noscript><style>.nav-toggle{display:none!important}.nav-menu{display:flex!important;position:static!important}</style></noscript>",
        "  </nav>"])


def update_home_nav(lang):
    path = os.path.join(SITE, "index.html" if lang == "en" else "es/index.html")
    s = open(path, encoding="utf-8").read()
    menu = nav_html(lang, T[lang]["home"], T[T[lang]["other_lang"]]["home"])
    s, n = re.subn(r"  <nav [^>]*aria-label=.*?</nav>", lambda _: menu, s, count=1, flags=re.S)
    assert n == 1, path
    open(path, "w", encoding="utf-8").write(s)


def update_home_map(lang):
    path = os.path.join(SITE, "index.html" if lang == "en" else "es/index.html")
    s = open(path, encoding="utf-8").read()
    block = national_map.section(lang)
    s, n = re.subn(r"<!-- NATIONAL MAP START.*?<!-- NATIONAL MAP END -->", lambda _: block, s, flags=re.S)
    assert n == 1, path
    local = local_maps.section(lang)
    s, n = re.subn(r"<!-- LOCAL MAPS START.*?<!-- LOCAL MAPS END -->", lambda _: local, s, flags=re.S)
    assert n == 1, path
    warming = climate.section(lang)
    s, n = re.subn(r"<!-- CLIMATE START.*?<!-- CLIMATE END -->", lambda _: warming, s, flags=re.S)
    assert n == 1, path
    open(path, "w", encoding="utf-8").write(s)


def page(lang, *, title, description, path, alt_paths, og_image, og_type, body, schema):
    t = T[lang]
    other = t["other_lang"]
    nav = nav_html(lang, path, alt_paths[other])
    alts = "\n".join(f'  <link rel="alternate" hreflang="{l}" href="{BASE}{p}" />' for l, p in alt_paths.items())
    alts += f'\n  <link rel="alternate" hreflang="x-default" href="{BASE}{alt_paths["en"]}" />'
    return f"""<!DOCTYPE html>
<html lang="{lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />

  <title>{esc(title)}</title>
  <meta name="description" content="{esc(description)}" />
  <meta name="author" content="Marcelo Rivera González" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#050505" />
  <link rel="canonical" href="{BASE}{path}" />
{alts}

  <meta property="og:type" content="{og_type}" />
  <meta property="og:site_name" content="MarceloWXTV" />
  <meta property="og:url" content="{BASE}{path}" />
  <meta property="og:title" content="{esc(title)}" />
  <meta property="og:description" content="{esc(description)}" />
  <meta property="og:image" content="{og_image}" />
  <meta property="og:locale" content="{t['og_locale']}" />
  <meta property="og:locale:alternate" content="{t['og_alt_locale']}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{esc(title)}" />
  <meta name="twitter:description" content="{esc(description)}" />
  <meta name="twitter:image" content="{og_image}" />

  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/img/icon-192.png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

  <script type="application/ld+json">
{json.dumps(schema, ensure_ascii=False, indent=2)}
  </script>

  <link rel="stylesheet" href="/css/site.css" />
</head>
<body class="subpage">
  <a class="skip-link" href="#main">{"Skip to content" if lang == "en" else "Saltar al contenido"}</a>

  <header class="page-header">
    <a class="page-header-brand" href="{t['home']}">MarceloWXTV</a>
    <p class="hero-credential">{t['tagline']}</p>
  </header>

{nav}

  <main id="main" tabindex="-1">
{body}
  </main>

  <footer>
    <p>© <span id="year"></span> {t['footer1']}</p>
    <p>{t['footer2']}</p>
    {footer_links(lang)}
  </footer>

  <script src="/js/site.js" defer></script>
</body>
</html>
"""


def footer_links(lang):
    help_link = f'<a href="{emergency.PATHS[lang]}">{"Emergency help" if lang == "en" else "Ayuda de emergencia"}</a>'
    links = " · ".join(f'<a href="{LEGAL_PATHS[k][lang]}">{LEGAL[k][lang]["link"]}</a>' for k in ("accessibility", "terms", "security"))
    return f'<p class="footer-links">{help_link} · {links}</p>'


def update_home_footer(lang):
    path = os.path.join(SITE, "index.html" if lang == "en" else "es/index.html")
    s = open(path, encoding="utf-8").read()
    s = re.sub(r'\n    <p class="footer-links">.*?</p>', "", s)
    assert s.count("\n  </footer>") == 1, path
    s = s.replace("\n  </footer>", f"\n    {footer_links(lang)}\n  </footer>")
    open(path, "w", encoding="utf-8").write(s)


def build_legal(key, lang):
    t, p, alt = T[lang], LEGAL[key][lang], LEGAL_PATHS[key]
    label = "Last updated" if lang == "en" else "Última actualización"
    updated = LEGAL[key].get("updated", LEGAL_UPDATED)
    body = f"""    <article class="post legal">
      <h1>{esc(p['title'])}</h1>
      <p class="post-meta">{label}: <time datetime="{updated}">{fmt_date(updated, lang)}</time></p>
      <div class="post-body">{p['body']}      </div>
    </article>"""
    schema = {"@context": "https://schema.org", "@type": "WebPage", "name": p["title"], "inLanguage": lang,
              "url": BASE + alt[lang], "dateModified": with_timezone(updated)}
    out = page(lang, title=f"{p['title']} | MarceloWXTV", description=p["desc"], path=alt[lang], alt_paths=alt,
               og_image=f"{BASE}{t['og_image']}", og_type="website", body=body, schema=schema)
    dest = os.path.join(SITE, alt[lang].strip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)


def build_static(mod, lang, updated, body):
    """A standalone page whose text lives in its own file (emergency.py, earthquakes.py)."""
    t, i, alt = T[lang], 0 if lang == "en" else 1, mod.PATHS
    title, desc = mod.TEXT["title"][i], mod.TEXT["desc"][i]
    schema = {"@context": "https://schema.org", "@type": "WebPage", "name": title, "inLanguage": lang,
              "url": BASE + alt[lang], "dateModified": with_timezone(updated)}
    out = page(lang, title=f"{title} | MarceloWXTV", description=desc, path=alt[lang], alt_paths=alt,
               og_image=f"{BASE}{t['og_image']}", og_type="website",
               body=body, schema=schema)
    dest = os.path.join(SITE, alt[lang].strip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)


def latest_posts(posts, lang, area=None):
    """Up to three cards of the newest posts, for the home pages and the forecast pages."""
    t = T[lang]
    cards = "\n".join(card(p, lang, heading="h3") for p in [p for p in posts if not area or area in p.get("areas", [area])][:3])
    return f"""    <section id="blog">
      <h2>{t['latest_h2']}</h2>
      <p class="section-intro">{t['latest_intro']} <a href="{t['blog']}">{t['latest_more']}</a></p>
      <div class="post-list">
{cards}
      </div>
    </section>"""


def build_forecast(area, lang, posts):
    """One forecast page; its text and layout are in forecast_pages.py."""
    t, i, a, alt = T[lang], 0 if lang == "en" else 1, forecast_pages.AREAS[area], forecast_pages.PATHS[area]
    home = {l: open(os.path.join(SITE, f), encoding="utf-8").read() for l, f in (("en", "index.html"), ("es", "es/index.html"))}
    url, title = BASE + alt[lang], a["title"][i]
    changed = forecast_pages.updated(home["en"], area)
    schema = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": title, "description": a["desc"][i], "inLanguage": lang,
         "dateModified": with_timezone(changed), "about": {"@type": "Place", "name": a["place"]}, "author": person()},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "MarceloWXTV", "item": BASE + t["home"]},
            {"@type": "ListItem", "position": 2, "name": title, "item": url}]}]}
    body = forecast_pages.body(area, lang, home[lang], local_maps.card(area, lang, title=False), latest_posts(posts, lang, area))
    out = page(lang, title=f"{title} | MarceloWXTV", description=a["desc"][i], path=alt[lang], alt_paths=alt,
               og_image=f"{BASE}{t['og_image']}", og_type="website", body=body, schema=schema)
    dest = os.path.join(SITE, alt[lang].strip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)
    return changed


def person():
    return {"@type": "Person", "name": "Marcelo Rivera González", "url": f"{BASE}/",
            "jobTitle": "Bilingual Meteorologist", "sameAs": [u for _, u in SOCIAL]}


def build_post(post, lang):
    t = T[lang]
    p = post[lang]
    paths = post_paths(post)
    yt, video_title, video_date = video(post, lang)
    social = " · ".join(f'<a href="{u}" target="_blank" rel="noopener">{n}</a>' for n, u in SOCIAL)
    # "note" in posts.json: an update shown above the video and the text
    note = f'\n      <p class="post-note">{p["note"]}</p>' if p.get("note") else ""
    body = f"""    <article class="post">
      <a class="post-back" href="{t['blog']}">{t['back']}</a>
      <h1>{esc(p['title'])}</h1>
      <p class="post-meta">{t['by']} · <time datetime="{post['date']}">{fmt_date(post['date'], lang)}</time></p>{note}

      <div class="post-layout">
        <figure class="post-video">
          <div class="video-frame">
            <iframe src="https://www.youtube-nocookie.com/embed/{yt}?rel=0" title="{esc(video_title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
          </div>
          <figcaption><a href="https://www.youtube.com/shorts/{yt}" target="_blank" rel="noopener">{t['watch']} →</a></figcaption>
        </figure>

        <div class="post-body">
{p['body']}
          <p class="post-follow">{t['follow']} {social}</p>
          <div class="newsletter-box newsletter-compact">
            <h2>{t['nl_short']}</h2>
            {newsletter_form(lang)}
          </div>
        </div>
      </div>
    </article>"""
    schema = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": p["title"],
        "description": p["description"],
        "inLanguage": lang,
        "datePublished": with_timezone(post["date"]),
        "dateModified": with_timezone(post.get("updated", post["date"])),
        "mainEntityOfPage": f"{BASE}{paths[lang]}",
        "image": thumb(post, lang),
        "author": person(),
        "publisher": {"@type": "Person", "name": "Marcelo Rivera González", "url": f"{BASE}/"},
        "video": {
            "@type": "VideoObject",
            "name": video_title,
            "description": p["description"],
            "thumbnailUrl": thumb(post, lang),
            "uploadDate": with_timezone(video_date),
            "embedUrl": f"https://www.youtube.com/embed/{yt}",
            "url": f"https://www.youtube.com/shorts/{yt}",
        },
    }
    out = page(lang, title=f"{p['title']} | MarceloWXTV", description=p["description"], path=paths[lang],
               alt_paths=paths, og_image=thumb(post, lang), og_type="article", body=body, schema=schema)
    dest = os.path.join(SITE, paths[lang].strip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)


def card(post, lang, heading="h2"):
    t = T[lang]
    p = post[lang]
    href = post_paths(post)[lang]
    return f"""        <a class="post-card" href="{href}">
          <img src="{thumb(post, lang)}" alt="" width="480" height="360" loading="lazy" decoding="async" />
          <div>
            <{heading}>{esc(p['title'])}</{heading}>
            <p class="post-meta"><time datetime="{post['date']}">{fmt_date(post['date'], lang)}</time></p>
            <p>{esc(p['description'])}</p>
            <span class="post-read">{t['read']}</span>
          </div>
        </a>"""


def build_index(posts, lang):
    t = T[lang]
    cards = "\n".join(card(p, lang) for p in posts)
    body = f"""    <section class="blog-index">
      <h1>{t['blog_h1']}</h1>
      <p class="section-intro">{t['blog_intro']}</p>
      <div class="post-list">
{cards}
      </div>
    </section>"""
    schema = {"@context": "https://schema.org", "@type": "Blog", "name": f"MarceloWXTV — {t['blog_title']}",
              "inLanguage": lang, "url": f"{BASE}{t['blog']}", "author": person()}
    alt = {"en": "/blog/", "es": "/es/blog/"}
    out = page(lang, title=f"{t['blog_title']} | MarceloWXTV", description=t["blog_desc"], path=alt[lang],
               alt_paths=alt, og_image=f"{BASE}{t['og_image']}", og_type="website", body=body, schema=schema)
    dest = os.path.join(SITE, alt[lang].strip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)


def update_home(posts, lang):
    path = os.path.join(SITE, "index.html" if lang == "en" else "es/index.html")
    s = open(path, encoding="utf-8").read()
    start, end = "<!-- BLOG:LATEST START -->", "<!-- BLOG:LATEST END -->"
    assert s.count(start) == 1 and s.count(end) == 1, f"markers missing in {path}"
    block = f"{start}\n{latest_posts(posts, lang)}\n    {end}"
    a = s.index(start)
    b = s.index(end) + len(end)
    open(path, "w", encoding="utf-8").write(s[:a] + block + s[b:])



KIT_FORM_ID = "10358373"  # Kit form "Website signup (English)", bilingual welcome email


def newsletter_form(lang):
    """Signup form. js/site.js sends it to the Kit form KIT_FORM_ID (Kit adds the
    subscriber and sends the welcome email) and keeps a backup copy in the Netlify
    form named "newsletter". Without JavaScript it still posts to Netlify."""
    t = T[lang]
    return f"""<form class="newsletter-form" name="newsletter" method="POST" action="{t['thanks_path']}" data-netlify="true" netlify-honeypot="bot-field" data-kit-form="{KIT_FORM_ID}">
          <input type="hidden" name="form-name" value="newsletter" />
          <input type="hidden" name="language" value="{lang}" />
          <p class="form-hidden" aria-hidden="true"><label>{t['nl_bot']} <input name="bot-field" tabindex="-1" autocomplete="off" /></label></p>
          <label>{t['nl_name']}
            <input type="text" name="name" autocomplete="given-name" placeholder="{t['nl_name_ph']}" required />
          </label>
          <label>{t['nl_email']}
            <input type="email" name="email" autocomplete="email" placeholder="{t['nl_email_ph']}" required />
          </label>
          <button type="submit">{t['nl_button']}</button>
        </form>"""


def update_home_newsletter(lang):
    t = T[lang]
    path = os.path.join(SITE, "index.html" if lang == "en" else "es/index.html")
    s = open(path, encoding="utf-8").read()
    start, end = "<!-- NEWSLETTER START -->", "<!-- NEWSLETTER END -->"
    assert s.count(start) == 1 and s.count(end) == 1, f"newsletter markers missing in {path}"
    block = f"""{start}
    <section id="newsletter">
      <div class="newsletter-box">
        <h2>{t['nl_h2']}</h2>
        <p>{t['nl_intro']}</p>
        {newsletter_form(lang)}
      </div>
    </section>
    {end}"""
    a = s.index(start)
    b = s.index(end) + len(end)
    open(path, "w", encoding="utf-8").write(s[:a] + block + s[b:])


def build_thanks(lang):
    t = T[lang]
    body = f"""    <section class="thanks">
      <h1>{t['thanks_title']}</h1>
      <p class="section-intro">{t['thanks_body']}</p>
      <p><a class="button" href="{t['home']}">{t['thanks_home']}</a> <a class="button secondary" href="{t['blog']}">{t['thanks_blog']}</a></p>
    </section>"""
    alt = {"en": "/thanks/", "es": "/es/gracias/"}
    schema = {"@context": "https://schema.org", "@type": "WebPage", "name": t["thanks_title"], "inLanguage": lang}
    out = page(lang, title=f"{t['thanks_title']} | MarceloWXTV", description=t["thanks_body"], path=alt[lang],
               alt_paths=alt, og_image=f"{BASE}{t['og_image']}", og_type="website", body=body, schema=schema)
    out = out.replace('<meta name="robots" content="index, follow" />', '<meta name="robots" content="noindex, follow" />')
    dest = os.path.join(SITE, alt[lang].strip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)


def build_sitemap(posts, forecast_dates):
    today = date.today().isoformat()

    def entry(loc, alts, lastmod, priority):
        links = "\n".join(f'    <xhtml:link rel="alternate" hreflang="{l}" href="{BASE}{p}" />' for l, p in alts.items())
        links += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{BASE}{alts["en"]}" />'
        return f"""  <url>
    <loc>{BASE}{loc}</loc>
    <lastmod>{lastmod}</lastmod>
    <priority>{priority}</priority>
{links}
  </url>"""

    items = []
    home = {"en": "/", "es": "/es/"}
    for l in ("en", "es"):
        items.append(entry(home[l], home, today, "1.0"))
    blog = {"en": "/blog/", "es": "/es/blog/"}
    for l in ("en", "es"):
        items.append(entry(blog[l], blog, posts[0]["date"] if posts else today, "0.8"))
    for post in posts:
        paths = post_paths(post)
        for l in ("en", "es"):
            items.append(entry(paths[l], paths, post.get("updated", post["date"]), "0.7"))
    for area, updated in forecast_dates.items():
        for l in ("en", "es"):
            items.append(entry(forecast_pages.PATHS[area][l], forecast_pages.PATHS[area], updated, "0.9"))
    for paths, updated in ((emergency.PATHS, emergency.CHECKED), (earthquakes.PATHS, earthquakes.UPDATED), (radar.PATHS, radar.UPDATED),
                           *([(storms.PATHS, storms.UPDATED)] if storms.LAUNCHED else []), (learn.PATHS, learn.UPDATED), (widget.PATHS, widget.UPDATED)):
        for l in ("en", "es"):
            items.append(entry(paths[l], paths, updated, "0.9"))
    for key, paths in LEGAL_PATHS.items():
        for l in ("en", "es"):
            items.append(entry(paths[l], paths, LEGAL[key].get("updated", LEGAL_UPDATED), "0.3"))
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n'
           '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "\n".join(items) + "\n</urlset>\n")
    open(os.path.join(SITE, "sitemap.xml"), "w", encoding="utf-8").write(xml)


def main():
    posts = json.load(open(os.path.join(ROOT, "tools", "posts.json"), encoding="utf-8"))
    # Newest first; posts with the same date keep the order they were added (latest added first)
    posts = [p for _, p in sorted(enumerate(posts), key=lambda ip: (ip[1]["date"], ip[0]), reverse=True)]
    for post in posts:
        for lang in ("en", "es"):
            build_post(post, lang)
    for lang in ("en", "es"):
        build_index(posts, lang)
        update_home(posts, lang)
        update_home_newsletter(lang)
        build_thanks(lang)
        update_home_footer(lang)
        update_home_nav(lang)
        update_home_map(lang)
        build_static(emergency, lang, emergency.CHECKED, emergency.body(lang, fmt_date(emergency.CHECKED, lang)))
        build_static(earthquakes, lang, earthquakes.UPDATED, earthquakes.body(lang))
        for mod in (*([storms] if storms.LAUNCHED else []), learn, widget):
            build_static(mod, lang, mod.UPDATED, mod.body(lang))
        for key in LEGAL:
            build_legal(key, lang)
    forecast_pages.check()
    forecast_dates = {area: build_forecast(area, lang, posts) for area in forecast_pages.PATHS for lang in ("en", "es")}
    radar.build(SITE)
    widget.build_box(SITE)
    if storms.LAUNCHED:
        storms.copy_data(SITE)
    national_map.write_proxy(SITE)
    climate.write_proxy(SITE)
    forecast_pages.write_proxy(SITE)
    build_sitemap(posts, forecast_dates)
    print(f"built {len(posts)} post(s) in English and Spanish")


if __name__ == "__main__":
    main()
