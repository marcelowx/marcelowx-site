"""Free forecast box for other websites: the page that gives the code (/free-forecast/ and /es/pronostico-gratis/)
and the box itself (/embed/, with js/embed.js). "My website/_headers" lets other sites show /embed/ and nothing else.
Edit here, then run: python3 tools/build_blog.py"""
import html
import pathlib

UPDATED = "2026-12-25"
PATHS = {"en": "/free-forecast/", "es": "/es/pronostico-gratis/"}
MENU = {"en": "Forecast for Your Website", "es": "Pronóstico para tu web"}
# address name -> (shown name, point of the forecast page's city list, area)
PLACES = {
    "brownsville": ("Brownsville", "25.9017,-97.4975", "rgv"), "harlingen": ("Harlingen", "26.1906,-97.6961", "rgv"), "mcallen": ("McAllen", "26.2034,-98.23", "rgv"),
    "rio-grande-city": ("Rio Grande City", "26.3798,-98.8203", "rgv"), "south-padre-island": ("South Padre Island", "26.1118,-97.1681", "rgv"), "weslaco": ("Weslaco", "26.1595,-97.9908", "rgv"),
    "caguas": ("Caguas", "18.2341,-66.0485", "pr"), "mayaguez": ("Mayagüez", "18.2011,-67.1396", "pr"), "ponce": ("Ponce", "18.0111,-66.6141", "pr"), "san-juan": ("San Juan", "18.4655,-66.1057", "pr"),
}
SIZES = {"tall": (340, 520), "wide": (900, 270)}  # largest width, height

TEXT = {
    "title": ("Free Weather Forecast Box for Your Website", "Pronóstico del tiempo gratis para tu página web"),
    "desc": ("Add a free 7-day forecast for the Rio Grande Valley or Puerto Rico to your business, school or church website. Copy one piece of code. English or Spanish.",
             "Añade gratis el pronóstico de 7 días de Puerto Rico o el Valle del Río Grande a la página de tu negocio, escuela o iglesia. Copia un código. En español o inglés."),
    "h1": ("🧩 A free forecast for your website", "🧩 Un pronóstico gratis para tu página web"),
    "intro": ("For businesses, schools, churches and community groups. Choose your options, copy the code and paste it into your site. The forecast updates by itself.", "Para negocios, escuelas, iglesias y grupos comunitarios. Escoge tus opciones, copia el código y pégalo en tu página. El pronóstico se actualiza solo."),
    "s1": ("1. Choose", "1. Escoge"), "s2": ("2. Copy the code", "2. Copia el código"), "s3": ("3. Paste it into your site", "3. Pégalo en tu página"),
    "place": ("Place", "Lugar"), "lang": ("Language", "Idioma"), "size": ("Shape", "Forma"), "look": ("Color", "Color"),
    "tall": ("Tall, for a sidebar", "Vertical, para un lado"), "wide": ("Wide, across the page", "Horizontal, a lo ancho"), "dark": ("Dark", "Oscuro"), "light": ("Light", "Claro"),
    "code": ("Code for your website", "Código para tu página"), "copy": ("Copy the code", "Copiar el código"), "view": ("How it looks", "Así se ve"),
    "terms": ("Please use it as it is", "Por favor, úsalo tal como es"),
    "terms_p": ("The box is free, with no sign-up. Keep the MarceloWXTV name and the link, and don't change or cover the forecast. It's general information, not an official warning.", "El pronóstico es gratis y no hay que registrarse. Deja el nombre MarceloWXTV y el enlace, y no cambies ni tapes el pronóstico. Es información general, no un aviso oficial."),
    "help": ("Need help, or a town that isn't on the list?", "¿Necesitas ayuda o un pueblo que no está en la lista?"), "write": ("Write to me", "Escríbeme"),
}
PASTE = [
    ("WordPress", ("add a <strong>Custom HTML</strong> block and paste the code.", "añade un bloque de <strong>HTML personalizado</strong> y pega el código.")),
    ("Wix, Squarespace, Weebly, Google Sites", ("look for <strong>Embed</strong> or <strong>Embed code</strong> in the list of things you can add. Some plans may not include it.", "busca <strong>Insertar</strong> o <strong>Insertar código</strong> en la lista de elementos. Algunos planes no lo incluyen.")),
    (("Someone else runs your site?", "¿Otra persona maneja tu página?"), ("Send them the code. It takes about a minute.", "Envíale el código. Toma como un minuto.")),
]


def frame(place, lang, size, look):
    w, h = SIZES[size]
    title = f"{'7-day forecast' if lang == 'en' else 'Pronóstico de 7 días'}: {PLACES[place][0]}, MarceloWXTV"
    return (f'<iframe src="https://marcelowx.com/embed/?place={place}&amp;lang={lang}&amp;size={size}&amp;look={look}" title="{title}" '
            f'style="width:100%;max-width:{w}px;height:{h}px;border:0;border-radius:12px" loading="lazy"></iframe>')


def body(lang):
    i = 0 if lang == "en" else 1
    t = lambda k: html.escape(TEXT[k][i], quote=False)
    first = "harlingen" if lang == "en" else "san-juan"
    areas = [("rgv", ("Rio Grande Valley", "Valle del Río Grande")), ("pr", ("Puerto Rico", "Puerto Rico"))]
    if lang == "es":
        areas.reverse()
    places = "".join(f'<optgroup label="{n[i]}">' + "".join(f'<option value="{k}"{" selected" if k == first else ""}>{p[0]}</option>' for k, p in PLACES.items() if p[2] == a) + "</optgroup>" for a, n in areas)
    langs = "".join(f'<option value="{v}"{" selected" if v == lang else ""}>{n}</option>' for v, n in (("en", "English"), ("es", "Español")))
    paste = "\n".join(f"        <li><strong>{n if isinstance(n, str) else n[i]}{':' if isinstance(n, str) else ''}</strong> {x[i]}</li>" for n, x in PASTE)
    code = frame(first, lang, "tall", "dark")
    home = "/" if lang == "en" else "/es/"
    return f"""    <section id="free-forecast" class="wg">
      <h1>{t('h1')}</h1>
      <p class="section-intro">{t('intro')}</p>
      <div class="wg-grid">
        <div>
          <h2>{t('s1')}</h2>
          <div class="wg-pick">
            <label>{t('place')}<select name="place">{places}</select></label>
            <label>{t('lang')}<select name="lang">{langs}</select></label>
            <label>{t('size')}<select name="size"><option value="tall">{t('tall')}</option><option value="wide">{t('wide')}</option></select></label>
            <label>{t('look')}<select name="look"><option value="dark">{t('dark')}</option><option value="light">{t('light')}</option></select></label>
          </div>
          <h2>{t('s2')}</h2>
          <textarea id="wg-code" readonly rows="7" spellcheck="false" aria-label="{t('code')}">{html.escape(code)}</textarea>
          <p class="wg-copy"><button type="button" class="button">{t('copy')}</button> <span role="status"></span></p>
          <h2>{t('s3')}</h2>
          <ul>
{paste}
          </ul>
        </div>
        <div class="wg-view">
          <h2>{t('view')}</h2>
          <div class="wg-show">{code.replace('https://marcelowx.com', '')}</div>
        </div>
      </div>
      <h2>{t('terms')}</h2>
      <p>{t('terms_p')}</p>
      <p>{t('help')} <a href="{home}#contact">{t('write')}</a>.</p>
      <script src="/js/embed-code.js" defer></script>
    </section>"""


def build_box(site):
    """The box that other sites show. js/embed.js reads the options from its address."""
    places = ",".join(f'"{k}":["{n}","{p}","{a}"]' for k, (n, p, a) in PLACES.items())
    out = pathlib.Path(site) / "embed" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>7-day forecast | MarceloWXTV</title>
  <meta name="robots" content="noindex" />
  <link rel="stylesheet" href="/css/embed.css" />
  <script type="application/json" id="places">{{{places}}}</script>
</head>
<body>
<main>
  <header><p class="brand"><i></i><i></i><i></i>MarceloWXTV</p><h1></h1></header>
  <a class="alert" target="_blank" rel="noopener" hidden></a>
  <ul class="days"></ul>
  <footer><span class="stamp"></span><a class="more" target="_blank" rel="noopener" href="https://marcelowx.com/">marcelowx.com</a></footer>
</main>
<script src="/js/embed.js"></script>
</body>
</html>
""", encoding="utf-8")
