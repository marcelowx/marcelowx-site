"""Build the MarceloWXTV blog (English /blog/ and Spanish /es/blog/) from tools/posts.json.

Usage (from the repo root):  python3 tools/build_blog.py

For each post it writes:
  My website/blog/<slug_en>/index.html      (English)
  My website/es/blog/<slug_es>/index.html   (Spanish)
and it refreshes the blog index pages, the "latest posts" block on both home
pages (between the BLOG:LATEST markers) and sitemap.xml.
Post bodies are HTML written in posts.json; everything else is generated.
"""
import html
import json
import os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "My website")
BASE = "https://marcelowx.com"

MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

T = {
    "en": {
        "home": "/", "blog": "/blog/", "other_lang": "es", "switch_label": "Español",
        "nav": [("/#about", "About"), ("/#rgv-weather", "RGV Weather"), ("/#current-weather", "Temperatures"),
                ("/#radar", "Radar & Maps"), ("/#tropical", "Tropical"), ("/#portfolio", "Portfolio"),
                ("/#videos", "Videos"), ("/blog/", "Blog"), ("/#services", "Services"), ("/#contact", "Contact")],
        "nav_label": "Main navigation",
        "tagline": "Meteorologist · NBC23 &amp; CBS4 · <span style=\"white-space: nowrap\">Rio Grande Valley</span>",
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
    },
    "es": {
        "home": "/es/", "blog": "/es/blog/", "other_lang": "en", "switch_label": "English",
        "nav": [("/es/#about", "Sobre mí"), ("/es/#rgv-weather", "El Valle"), ("/es/#current-weather", "Temperaturas"),
                ("/es/#radar", "Radar y mapas"), ("/es/#tropical", "Trópico"), ("/es/#portfolio", "Portafolio"),
                ("/es/#videos", "Videos"), ("/es/blog/", "Blog"), ("/es/#services", "Servicios"), ("/es/#contact", "Contacto")],
        "nav_label": "Navegación principal",
        "tagline": "Meteorólogo · NBC23 y CBS4 · <span style=\"white-space: nowrap\">Valle del Río Grande</span>",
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


def thumb(post, lang="en"):
    return f"https://i.ytimg.com/vi/{video(post, lang)[0]}/hqdefault.jpg"


def page(lang, *, title, description, path, alt_paths, og_image, og_type, body, schema, active_blog=True):
    t = T[lang]
    other = t["other_lang"]
    current = ' aria-current="page"'
    nav = "\n".join(
        f'    <a href="{href}"{current if (active_blog and label == "Blog") else ""}>{label}</a>'
        for href, label in t["nav"])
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

  <header class="page-header">
    <a class="page-header-brand" href="{t['home']}">MarceloWXTV</a>
    <p class="hero-credential">{t['tagline']}</p>
  </header>

  <nav aria-label="{t['nav_label']}">
{nav}
    <a class="lang-switch" href="{alt_paths[other]}" hreflang="{other}" lang="{other}">{t['switch_label']}</a>
  </nav>

  <main>
{body}
  </main>

  <footer>
    <p>© <span id="year"></span> {t['footer1']}</p>
    <p>{t['footer2']}</p>
  </footer>

  <script src="/js/site.js" defer></script>
</body>
</html>
"""


def person():
    return {"@type": "Person", "name": "Marcelo Rivera González", "url": f"{BASE}/",
            "jobTitle": "Bilingual Meteorologist", "sameAs": [u for _, u in SOCIAL]}


def build_post(post, lang):
    t = T[lang]
    p = post[lang]
    paths = post_paths(post)
    yt, video_title, video_date = video(post, lang)
    social = " · ".join(f'<a href="{u}" target="_blank" rel="noopener">{n}</a>' for n, u in SOCIAL)
    body = f"""    <article class="post">
      <a class="post-back" href="{t['blog']}">{t['back']}</a>
      <h1>{esc(p['title'])}</h1>
      <p class="post-meta">{t['by']} · <time datetime="{post['date']}">{fmt_date(post['date'], lang)}</time></p>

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
        </div>
      </div>
    </article>"""
    schema = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": p["title"],
        "description": p["description"],
        "inLanguage": lang,
        "datePublished": post["date"],
        "dateModified": post.get("updated", post["date"]),
        "mainEntityOfPage": f"{BASE}{paths[lang]}",
        "image": thumb(post, lang),
        "author": person(),
        "publisher": {"@type": "Person", "name": "Marcelo Rivera González", "url": f"{BASE}/"},
        "video": {
            "@type": "VideoObject",
            "name": video_title,
            "description": p["description"],
            "thumbnailUrl": thumb(post, lang),
            "uploadDate": video_date,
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
    t = T[lang]
    path = os.path.join(SITE, "index.html" if lang == "en" else "es/index.html")
    s = open(path, encoding="utf-8").read()
    start, end = "<!-- BLOG:LATEST START -->", "<!-- BLOG:LATEST END -->"
    assert s.count(start) == 1 and s.count(end) == 1, f"markers missing in {path}"
    cards = "\n".join(card(p, lang, heading="h3") for p in posts[:3])
    block = f"""{start}
    <section id="blog">
      <h2>{t['latest_h2']}</h2>
      <p class="section-intro">{t['latest_intro']} <a href="{t['blog']}">{t['latest_more']}</a></p>
      <div class="post-list">
{cards}
      </div>
    </section>
    {end}"""
    a = s.index(start)
    b = s.index(end) + len(end)
    open(path, "w", encoding="utf-8").write(s[:a] + block + s[b:])


def build_sitemap(posts):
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
    build_sitemap(posts)
    print(f"built {len(posts)} post(s) in English and Spanish")


if __name__ == "__main__":
    main()
