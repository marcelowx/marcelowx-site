"""Earthquakes page (/earthquakes/ and /es/temblores/): fixed text and map outline, EN + ES.
The live part (map dots, cards, list) is drawn by js/site.js from the USGS earthquake catalog.
Edit here, then run: python3 tools/build_blog.py

MAP: plain longitude/latitude, x = (lon + 68.3) * KX, y = (19.5 - lat) * KY. js/site.js reads the
numbers from the <svg> data attributes. Outlines: U.S. Census Bureau and Natural Earth (public domain)."""
import html

UPDATED = "2026-12-22"
PATHS = {"en": "/earthquakes/", "es": "/es/temblores/"}
WEST, NORTH, EAST, SOUTH = -68.3, 19.5, -64.7, 17.2
KX, KY, HEIGHT = 277.7778, 292.6592, 673
PR = "M822.8,337 833.7,342.3 845.7,339 854.7,348 837.7,357.1 825.8,352.3 822.8,337ZM757,405.1 805.8,391.5 840.7,399.6 822.8,406.1 801.8,407.9 790.9,413.9 782.9,410.9 765.9,415.2 757,405.1ZM752,324.2 759,327.7 759,338.7 752,324.2ZM286.4,331.7 301.3,327.2 318.3,314.8 314.3,299 321.3,291 335.2,287.9 355.2,289.5 372.1,295.7 422,295.2 441.9,300.8 465.8,294.2 483.8,295.5 508.7,301.8 516.7,296.7 544.6,296.7 571.5,301.8 587.5,301.5 594.5,306.3 600.4,300.3 637.3,309.1 641.3,304.3 659.3,308.8 665.2,307.1 696.2,315.4 710.1,327.7 717.1,324.4 722.1,331.2 732,332.7 746,327.2 741,337.2 744,358.3 757,365.9 750,376.7 739,371.9 742,379 732,378.5 725.1,386.5 712.1,386.3 701.1,401.1 694.2,422 686.2,423.5 685.2,434.5 660.3,446.1 645.3,448.3 633.3,445.3 626.4,452.1 616.4,448.9 595.5,459.7 585.5,457.4 576.5,464.7 568.5,462.4 550.6,445.8 538.6,448.3 531.6,456.9 510.7,441.8 502.7,441.8 477.8,450.1 463.8,444.1 451.9,448.9 427,437 420,446.8 406,453.6 385.1,454.4 373.1,458.9 365.1,448.6 344.2,446.6 333.2,454.6 314.3,449.9 302.3,452.9 303.3,439.6 313.3,431.8 302.3,428.7 305.3,412.4 310.3,408.6 311.3,389.8 318.3,382 308.3,356.6 295.3,351.3 286.4,331.7ZM101.9,406.4 121.9,403.3 126.9,414.2 111.9,423.7 99.9,415.7 101.9,406.4Z"
OTHERS = "M972.3,340.2 985.3,330.4 996.3,331.4 1011.2,338.5 998.3,339.5 999.2,351.8 990.3,346.8 977.3,348 972.3,340.2ZM942.4,532.3 949.4,523.3 945.4,513.2 952.4,505.7 962.4,508.9 970.3,503.4 987.3,502.7 993.3,509.9 1020,508.7 1020,513.2 1002.2,525.3 961.4,532.8 942.4,532.3ZM893.6,339.7 899.5,327.2 909.5,333 921.5,326.4 940.4,331.7 973.3,330.2 971.3,336 957.4,337 966.3,347.5 950.4,350.3 935.4,344.5 928.5,349.5 916.5,337.2 893.6,339.7ZM1017.5,320.2 1015.5,323.6 1011.5,327.1 1006.5,326.6 1002.5,326.6 996.5,326.1 999.5,322.6 1004.5,322.1 1007.5,318.2 1009.5,314.7 1010.5,310.3 1016.5,306.8 1020,308.3 1020,306.3 1020,310.3 1020,312.2 1020,314.2 1020,316.2 1020,318.7 1019.5,320.6 1017.5,320.2ZM991.5,306.3 993.5,309.3 991.5,310.8 983.5,309.8 979.5,309.8 980.5,307.3 988.5,305.8 991.5,306.3Z"
CITIES = [("San Juan", -66.1057, 18.4655, "start", 12, 4), ("Ponce", -66.6141, 18.0111, "start", 6, 44),
          ("Mayagüez", -67.1396, 18.2011, "end", -14, 2)]

TEXT = {
    "title": ("Recent Earthquakes in Puerto Rico", "Temblores recientes en Puerto Rico"),
    "desc": ("Live map and list of recent earthquakes in and around Puerto Rico, with magnitude, place, depth and time, plus what to do when the ground shakes.",
             "Mapa y lista en vivo de los temblores recientes en Puerto Rico y sus alrededores, con magnitud, lugar, profundidad y hora, y qué hacer cuando tiembla."),
    "h1": ("🌎 Did you feel that? Earthquakes in Puerto Rico", "🌎 ¿Lo sentiste? Temblores en Puerto Rico"),
    "intro": ("Earthquakes of magnitude 2 or higher in the last 7 days, in and around Puerto Rico.", "Temblores de magnitud 2 o más en los últimos 7 días, en Puerto Rico y sus alrededores."),
    "coast": ("<strong>On the coast and the shaking is strong or long?</strong> Don't wait for an alert. Move to high ground right away.",
              "<strong>¿Estás en la costa y tiembla fuerte o por mucho tiempo?</strong> No esperes un aviso. Muévete a un lugar alto de inmediato."),
    "map": ("Map of recent earthquakes around Puerto Rico. The same earthquakes are in the list below.", "Mapa de temblores recientes alrededor de Puerto Rico. Los mismos temblores están en la lista."),
    "day": ("Last 24 hours", "Últimas 24 horas"), "week": ("Last 7 days", "Últimos 7 días"),
    "size": ("Bigger circle, bigger magnitude", "Círculo más grande, mayor magnitud"),
    "list": ("Recent earthquakes", "Temblores recientes"),
    "nojs": ("See the latest earthquakes at the", "Mira los temblores más recientes en la"),
    "prsn": ("Puerto Rico Seismic Network", "Red Sísmica de Puerto Rico"),
    "felt": ("📝 Report what you felt (USGS)", "📝 Reporta lo que sentiste (USGS)"),
    "do": ("What to do when it shakes", "Qué hacer cuando tiembla"),
    "facts": ("The science, quickly", "La ciencia, en corto"),
    "links": ("Official information", "Información oficial"),
    "tsunami": ("Tsunami alerts: tsunami.gov", "Alertas de tsunami: tsunami.gov (en inglés)"),
    "help": ("Emergency numbers", "Números de emergencia"),
}
DO = [
    ("🙇", ("<strong>Drop, cover and hold on</strong> under a sturdy table until it stops.", "<strong>Agáchate, cúbrete y sujétate</strong> debajo de una mesa fuerte hasta que pare.")),
    ("🪟", ("<strong>Stay away from windows</strong> and anything that can fall. No table? Protect your head and neck with your arms.", "<strong>Aléjate de las ventanas</strong> y de lo que pueda caerse. ¿No hay mesa? Protege tu cabeza y cuello con los brazos.")),
    ("🌳", ("<strong>Outside?</strong> Go to an open area, away from buildings, poles and power lines.", "<strong>¿Estás afuera?</strong> Busca un área abierta, lejos de edificios, postes y cables eléctricos.")),
    ("🔁", ("<strong>Expect aftershocks</strong> after a strong earthquake.", "<strong>Espera réplicas</strong> después de un terremoto fuerte.")),
]
FACTS = [
    ("🧩", ("<strong>Why so many?</strong> Puerto Rico sits where the North American and Caribbean plates meet. Small quakes are common, and most are never felt.", "<strong>¿Por qué tantos?</strong> Puerto Rico está donde se encuentran las placas de Norteamérica y del Caribe. Los temblores pequeños son comunes y la mayoría no se siente.")),
    ("🔮", ("<strong>Can they be predicted?</strong> No. Nobody can say the day, place and size of the next one.", "<strong>¿Se pueden predecir?</strong> No. Nadie puede decir el día, el lugar y el tamaño del próximo.")),
    ("📏", ("<strong>Depth matters.</strong> At the same magnitude, a shallow quake usually shakes harder nearby than a deep one.", "<strong>La profundidad importa.</strong> Con la misma magnitud, un temblor poco profundo suele sentirse más fuerte cerca del epicentro que uno muy profundo.")),
]


def body(lang):
    i = 0 if lang == "en" else 1
    t = lambda k: html.escape(TEXT[k][i], quote=True)
    rows = lambda items: "\n".join(f'        <li><span aria-hidden="true">{e}</span><span>{x[i]}</span></li>' for e, x in items)
    cities = "".join(f'<circle cx="{(lon - WEST) * KX:.0f}" cy="{(NORTH - lat) * KY:.0f}" r="4"/><text x="{(lon - WEST) * KX + dx:.0f}" y="{(NORTH - lat) * KY + dy:.0f}" text-anchor="{a}">{n}</text>'
                     for n, lon, lat, a, dx, dy in CITIES)
    prsn = "https://redsismica.uprm.edu/"
    return f"""    <section id="quakes" class="emergency quakes">
      <h1>{t('h1')}</h1>
      <p class="section-intro">{t('intro')}</p>
      <p class="eq-coast">🌊 {TEXT['coast'][i]}</p>
      <div class="eq-cards" aria-live="polite"></div>
      <figure class="eq-map">
        <svg viewBox="0 0 1000 {HEIGHT}" role="img" aria-label="{t('map')}" data-west="{WEST}" data-north="{NORTH}" data-east="{EAST}" data-south="{SOUTH}" data-kx="{KX}" data-ky="{KY}">
          <path class="eq-other" d="{OTHERS}"/>
          <path class="eq-pr" d="{PR}"/>
          <g class="eq-city">{cities}</g>
          <g class="eq-dots"></g>
        </svg>
        <figcaption><span class="eq-key eq-new"></span>{t('day')} <span class="eq-key"></span>{t('week')} <span class="eq-size">{t('size')}</span></figcaption>
      </figure>
      <h2>{t('list')}</h2>
      <ul class="eq-list"><li class="eq-note">{t('nojs')} <a href="{prsn}">{t('prsn')}</a>.</li></ul>
      <p class="fc-stamp eq-stamp"></p>
      <p class="eq-actions"><a class="button secondary" href="https://earthquake.usgs.gov/earthquakes/eventpage/tellus" target="_blank" rel="noopener">{t('felt')}</a></p>
      <h2>{t('do')}</h2>
      <ul class="em-rules">
{rows(DO)}
      </ul>
      <h2>{t('facts')}</h2>
      <ul class="em-rules">
{rows(FACTS)}
      </ul>
      <h2>{t('links')}</h2>
      <p class="em-links"><a href="{prsn}" target="_blank" rel="noopener">{t('prsn')}</a><a href="https://www.tsunami.gov/" target="_blank" rel="noopener">{t('tsunami')}</a><a href="{'/emergency/' if lang == 'en' else '/es/emergencia/'}">{t('help')}</a></p>
    </section>"""
