"""Emergency help page (/emergency/ and /es/emergencia/): numbers and links, EN + ES.
Edit here, change CHECKED after confirming every number on the official sites,
then run: python3 tools/build_blog.py

Sources used on 2026-12-22: NWS Brownsville 2026 hurricane guide (county offices, TxDOT,
Red Cross), aeptexas.com, magicvalley.coop/storm, bpub.com/outage-center, drivetexas.org,
211texas.org, preps.pr.gov, nmead.pr.gov, acueductos.pr.gov, dtop.pr.gov, lumapr.com,
cameroncountytx.gov (STEAR, FEMA)."""
import html

CHECKED = "2026-12-22"
PATHS = {"en": "/emergency/", "es": "/es/emergencia/"}
RC = "https://www.redcross.org/get-help/disaster-relief-and-recovery-services/find-an-open-shelter.html"

# Every text is (English, Spanish). A row: name, note, phone shown, number dialed, [(link text, url)]
MAP = ("Outage map", "Mapa de averías")
AREAS = {
    "rgv": (("Rio Grande Valley", "Valle del Río Grande"), [
        (("💡 Power outages", "💡 Se fue la luz"), ("Not sure who your company is? Look at your electric bill.", "¿No sabes cuál es tu compañía? Mira tu factura de luz."), [
            ("AEP Texas", None, "866-223-8508", "+18662238508",
             [(("Outage map", "Mapa de apagones"), "https://outagemap.aeptexas.com/"),
              (("Report online", "Reportar en línea"), ("https://www.aeptexas.com/outages/report", "https://espanol.aeptexas.com/outages/report"))]),
            ("Magic Valley Electric Cooperative", None, "866-225-5683", "+18662255683",
             [(("Outages and reports", "Apagones y reportes"), "https://www.magicvalley.coop/storm/")]),
            ("Brownsville PUB (BPUB)", ("Electric, water and sewer, 24 hours", "Luz, agua y alcantarillado, 24 horas"), "956-983-6300", "+19569836300",
             [(("Outage center", "Centro de apagones"), "https://www.bpub.com/outage-center")]),
        ]),
        (("🚗 Roads and flooding", "🚗 Carreteras e inundaciones"), None, [
            (("Texas road conditions (TxDOT)", "Condiciones de carreteras de Texas (TxDOT)"), ("Recorded information 24 hours; operators 8 a.m. to 6 p.m.", "Información grabada 24 horas; operadores de 8 a.m. a 6 p.m."), "800-452-9292", "+18004529292",
             [(("Closures and flooding map", "Mapa de cierres e inundaciones"), "https://drivetexas.org/")]),
        ]),
        (("🏠 Shelters", "🏠 Refugios"), None, [
            (("2-1-1 Texas", "2-1-1 Texas"), ("Shelters, food and help near you. Need a ride to evacuate? Ask to register for STEAR well before a storm.", "Refugios, comida y ayuda cerca de ti. ¿Necesitas transporte para evacuar? Pide registrarte en STEAR mucho antes de una tormenta."), "2-1-1", "211",
             [("211texas.org", "https://www.211texas.org/")]),
            (("American Red Cross", "Cruz Roja Americana"), None, "800-733-2767", "+18007332767",
             [(("Open shelters map", "Mapa de refugios abiertos"), RC)]),
        ]),
        (("🏛️ County emergency management", "🏛️ Manejo de emergencias del condado"), ("For information. If someone is in danger, call 911.", "Para información. Si alguien está en peligro, llama al 911."), [
            (("Cameron County", "Condado Cameron"), None, "956-547-7000", "+19565477000", []),
            (("Hidalgo County", "Condado Hidalgo"), None, "956-318-2615", "+19563182615", []),
            (("Starr County", "Condado Starr"), None, "956-716-4800", "+19567164800", []),
            (("Willacy County", "Condado Willacy"), None, "956-689-5456", "+19566895456", []),
        ]),
    ]),
    "pr": (("Puerto Rico", "Puerto Rico"), [
        (("💡 Power outages", "💡 Se fue la luz"), None, [
            ("LUMA", None, "1-844-888-5862", "+18448885862",
             [(MAP, "https://miluma.lumapr.com/view-outage-map")]),
        ]),
        (("🚰 No water", "🚰 No hay agua"), None, [
            (("Water utility (AAA)", "Acueductos (AAA)"), None, "787-620-2482", "+17876202482",
             [(("Report a problem", "Reportar una avería"), "https://www.acueductos.pr.gov/servicios/reportar-averia")]),
        ]),
        (("🚗 Roads and flooding", "🚗 Carreteras e inundaciones"), None, [
            (("Department of Transportation (DTOP)", "Transportación y Obras Públicas (DTOP)"), ("In a declared emergency, updates are also posted on PREPS, the government's emergency site.", "En una emergencia declarada, también hay información en PREPS, el portal de emergencias del gobierno."), "787-722-2929", "+17877222929",
             [("PREPS", "https://www.preps.pr.gov/")]),
        ]),
        (("🏠 Shelters", "🏠 Refugios"), None, [
            (("Open shelters list", "Lista de refugios abiertos"), ("Official government list by town.", "Lista oficial del gobierno, por pueblo."), None, None,
             [(("See open shelters", "Ver refugios abiertos"), "https://www.preps.pr.gov/refugios")]),
            (("American Red Cross", "Cruz Roja Americana"), None, "800-733-2767", "+18007332767",
             [(("Open shelters map", "Mapa de refugios abiertos"), RC)]),
        ]),
        (("🏛️ Emergency management", "🏛️ Manejo de emergencias"), ("For information. If someone is in danger, call 911.", "Para información. Si alguien está en peligro, llama al 911."), [
            (("Puerto Rico Emergency Management (NMEAD)", "Negociado para el Manejo de Emergencias (NMEAD)"), None, "787-724-0124", "+17877240124",
             [("nmead.pr.gov", "https://www.nmead.pr.gov/")]),
            (("Video relay for the Deaf community", "Video relevo para la comunidad sorda"), None, "787-773-1487", "+17877731487", []),
        ]),
    ]),
}

BOTH = [
    (("FEMA disaster help", "Ayuda de FEMA"), ("After a declared disaster.", "Después de un desastre declarado."), "800-621-3362", "+18006213362",
     [("disasterassistance.gov", "https://www.disasterassistance.gov/")]),
    (("Emotional support", "Apoyo emocional"), ("Free, 24 hours.", "Gratis, 24 horas."), "988", "988", []),
]

RULES = [
    ("🌊", ("<strong>Water on the road?</strong> Turn around. Never drive or walk through it.", "<strong>¿Agua en la carretera?</strong> Da la vuelta. Nunca la cruces, ni en carro ni a pie.")),
    ("⚡", ("<strong>Power line down?</strong> Stay far away and call 911.", "<strong>¿Cable eléctrico caído?</strong> Aléjate y llama al 911.")),
    ("⛽", ("<strong>Using a generator?</strong> Only outdoors, at least 20 feet from doors and windows. Its fumes can kill.", "<strong>¿Usas generador?</strong> Solo afuera, a 20 pies o más de puertas y ventanas. Sus gases pueden matar.")),
]

TEXT = {
    "title": ("Emergency Help: Valley and Puerto Rico", "Ayuda de emergencia: Puerto Rico y el Valle"),
    "desc": ("Who to call for power outages, flooded roads, shelters and emergency offices in the Rio Grande Valley and Puerto Rico.", "A quién llamar por apagones, carreteras inundadas, refugios y manejo de emergencias en Puerto Rico y el Valle del Río Grande."),
    "h1": ("🆘 What do I do now?", "🆘 ¿Qué hago ahora?"),
    "intro": ("Who to call in the Rio Grande Valley and Puerto Rico. Tap a number to call.", "A quién llamar en Puerto Rico y el Valle del Río Grande. Toca un número para llamar."),
    "danger": ("Life in danger? Call 911", "¿Peligro de vida? Llama al 911"),
    "pick": ("Choose an area", "Elige un área"),
    "tabs": ({"rgv": "Rio Grande Valley", "pr": "Puerto Rico"}, {"rgv": "El Valle", "pr": "Puerto Rico"}),
    "both": ("🤝 Both areas", "🤝 En las dos áreas"),
    "call": ("Call", "Llamar a"),
    "save": ("📸 Take a screenshot of this page now. You may not have internet in a storm.", "📸 Toma una captura de esta página ahora. En una tormenta quizás no tengas internet."),
    "checked": ("Numbers checked against official sources on", "Números verificados con fuentes oficiales el"),
    "alerts": ("See active weather alerts", "Ver las alertas del tiempo activas"),
}


def body(lang, date_text):
    i = 0 if lang == "en" else 1
    tr = lambda v: v[i] if isinstance(v, tuple) else v
    esc = lambda v: html.escape(tr(v), quote=True)

    def row(r):
        name, note, phone, dial, links = r
        call = f'<a class="em-call" href="tel:{dial}" aria-label="{esc(TEXT["call"])} {esc(name)}, {phone}">📞 {phone}</a>' if phone else ""
        more = "".join(f'<a href="{tr(u)}" target="_blank" rel="noopener">{esc(label)}</a>' for label, u in links)
        return (f'            <li class="em-row"><div><strong class="em-name">{esc(name)}</strong>'
                + (f'<span class="em-note">{esc(note)}</span>' if note else "")
                + (f'<span class="em-links">{more}</span>' if more else "") + f"</div>{call}</li>")

    def group(g):
        head, note, rows = g
        return (f'          <h3>{esc(head)}</h3>\n' + (f'          <p class="em-note">{esc(note)}</p>\n' if note else "")
                + '          <ul class="em-list">\n' + "\n".join(row(r) for r in rows) + "\n          </ul>")

    first = "rgv" if lang == "en" else "pr"
    tabs = "\n".join(f'        <button type="button" data-area="{a}" aria-pressed="{"true" if a == first else "false"}">{TEXT["tabs"][i][a]}</button>' for a in AREAS)
    order = ["rgv", "pr"]
    cards = "\n".join(f'        <article class="fc-card" data-region="{a}">\n          <h2>{esc(AREAS[a][0])}</h2>\n'
                      + "\n".join(group(g) for g in AREAS[a][1]) + "\n        </article>" for a in order)
    rules = "\n".join(f'        <li><span aria-hidden="true">{e}</span><span>{tr(t)}</span></li>' for e, t in RULES)
    home = "/#alerts" if lang == "en" else "/es/#alerts"
    return f"""    <section id="emergency-help" class="emergency">
      <h1>{esc(TEXT['h1'])}</h1>
      <p class="section-intro">{esc(TEXT['intro'])}</p>
      <a class="em-911" href="tel:911">{esc(TEXT['danger'])}</a>
      <ul class="em-rules">
{rules}
      </ul>
      <div class="fc-tabs" role="group" aria-label="{esc(TEXT['pick'])}">
{tabs}
      </div>
      <div class="fc-grid" data-show="{first}">
{cards}
      </div>
      <div class="fc-card em-both">
          <h2>{esc(TEXT['both'])}</h2>
          <ul class="em-list">
{chr(10).join(row(r) for r in BOTH)}
          </ul>
      </div>
      <p class="em-save">{esc(TEXT['save'])}</p>
      <p class="fc-stamp">{esc(TEXT['checked'])} <time datetime="{CHECKED}">{date_text}</time>. <a href="{home}">{esc(TEXT['alerts'])}</a></p>
    </section>"""
