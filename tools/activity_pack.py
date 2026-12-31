#!/usr/bin/env python3
"""Makes the printable activity pack of the teachers and kids page: two PDF files in "My website/files/".
Needs Playwright and Chrome. After a change here: python3 tools/activity_pack.py"""
import html
import pathlib
import random

from playwright.sync_api import sync_playwright

OUT = pathlib.Path(__file__).resolve().parent.parent / "My website" / "files"
SITE = {"en": "marcelowx.com/learn", "es": "marcelowx.com/es/aprende"}
WORDS = {"en": ["RAIN", "WIND", "CLOUD", "STORM", "THUNDER", "RADAR", "HURRICANE", "FRONT", "FLOOD", "SUNNY"],
         "es": ["LLUVIA", "VIENTO", "NUBE", "TORMENTA", "TRUENO", "RADAR", "HURACAN", "FRENTE", "CALOR", "SOL"]}
SIZE = 13


def puzzle(words, seed):
    rnd = random.Random(seed)
    while True:
        grid, placed = [[None] * SIZE for _ in range(SIZE)], set()
        try:
            for w in sorted(words, key=len, reverse=True):
                for _ in range(400):
                    dx, dy = rnd.choice([(1, 0), (0, 1), (1, 1)])
                    x, y = rnd.randrange(SIZE - dx * (len(w) - 1)), rnd.randrange(SIZE - dy * (len(w) - 1))
                    cells = [(x + dx * k, y + dy * k) for k in range(len(w))]
                    if all(grid[b][a] in (None, w[k]) for k, (a, b) in enumerate(cells)):
                        for k, (a, b) in enumerate(cells):
                            grid[b][a] = w[k]
                        placed.update(cells)
                        break
                else:
                    raise ValueError
            break
        except ValueError:
            continue
    fill = "BCDGHJKMPQVWXZ"  # no vowels, so no other words appear by chance
    return [[grid[y][x] or rnd.choice(fill) for x in range(SIZE)] for y in range(SIZE)], placed


T = {
    "en": dict(
        name="Name", date="Date", town="Town", foot="Free bilingual activity by meteorologist Marcelo Rivera González",
        j_h="My weather week", j_p="Look outside at the same time each day. Draw the sky, write the numbers and circle the wind.",
        days=["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], cols=["Day", "Draw the sky", "Temperature", "Wind", "Did it rain?", "I noticed…"],
        wind="calm · breezy · strong", rain="yes · no", j_q=["The warmest day was", "The coolest day was", "My favorite weather was", "because"],
        w_h="Weather word search", w_p="Find the 10 words. They go across, down or diagonally.",
        a_h="Watch or warning?", a_p="Write WATCH or WARNING next to each one. Then answer the last question.",
        a_box=["<b>WATCH</b> means it could happen. Get ready and stay informed.", "<b>WARNING</b> means it is happening or about to happen. Act now to stay safe."],
        a_q=["A tornado has been seen near your town.", "Strong storms could form this afternoon.", "The street is flooding right now.", "A hurricane could reach the coast in about two days.", "Hurricane winds are expected here soon.", "It might freeze tonight."],
        a_ans=["Warning", "Watch", "Warning", "Watch", "Warning", "Watch"], a_last="What would your family do first if there were a warning?",
        a_s="True or false?", a_tf=[("If you hear thunder, you should go inside.", "True"), ("It's safe to walk through moving flood water.", "False"), ("Standing under a tree is a good way to wait out a storm.", "False"), ("After the last thunder, wait 30 minutes before you go back out.", "True")],
        k_h="Our family emergency kit", k_p="Check off each thing with your family. Keep the kit where everyone can find it.",
        kit=[("Water and food", ["Water: 1 gallon per person per day, for several days", "Food that won't spoil", "Manual can opener", "Food and water for pets"]),
             ("Light and news", ["Flashlight", "Battery or hand-crank radio", "Extra batteries", "Phone charger or power bank"]),
             ("Health", ["First-aid kit", "Medicines and glasses", "Soap, hand sanitizer, toilet paper", "Things a baby or an older person needs"]),
             ("Important", ["Copies of documents in a plastic bag", "Cash in small bills", "Whistle to call for help", "A game, a book or a favorite toy"])],
        plan="Our plan", plan_q=["If we can't stay home, we will go to:", "If we get separated, we meet at:", "A relative or friend to call:", "Phone:"], k_src="Based on Ready.gov's emergency kit list. In an emergency, call 911.",
        s_h="Answers (for teachers)", s_w="Word search", s_a="Watch or warning?", s_t="True or false?"),
    "es": dict(
        name="Nombre", date="Fecha", town="Pueblo", foot="Actividad bilingüe gratis del meteorólogo Marcelo Rivera González",
        j_h="Mi semana del tiempo", j_p="Mira afuera a la misma hora cada día. Dibuja el cielo, escribe los números y circula el viento.",
        days=["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"], cols=["Día", "Dibuja el cielo", "Temperatura", "Viento", "¿Llovió?", "Noté que…"],
        wind="calma · brisa · fuerte", rain="sí · no", j_q=["El día más caliente fue", "El día más fresco fue", "Mi tiempo favorito fue", "porque"],
        w_h="Sopa de letras del tiempo", w_p="Busca las 10 palabras. Van hacia el lado, hacia abajo o en diagonal. (Aquí no llevan acento.)",
        a_h="¿Vigilancia o aviso?", a_p="Escribe VIGILANCIA o AVISO al lado de cada una. Luego contesta la última pregunta.",
        a_box=["<b>VIGILANCIA</b> significa que podría pasar. Prepárate y mantente informado.", "<b>AVISO</b> significa que está pasando o está por pasar. Actúa ahora para protegerte."],
        a_q=["Alguien vio un tornado cerca de tu pueblo.", "Esta tarde podrían formarse tormentas fuertes.", "La calle se está inundando ahora mismo.", "Un huracán podría llegar a la costa en unos dos días.", "Se esperan vientos de huracán aquí muy pronto.", "Esta noche podría haber una helada."],
        a_ans=["Aviso", "Vigilancia", "Aviso", "Vigilancia", "Aviso", "Vigilancia"], a_last="¿Qué haría primero tu familia si hubiera un aviso?",
        a_s="¿Cierto o falso?", a_tf=[("Si oyes truenos, debes entrar.", "Cierto"), ("Es seguro caminar por agua de inundación en movimiento.", "Falso"), ("Pararse debajo de un árbol es buena idea durante una tormenta.", "Falso"), ("Después del último trueno, espera 30 minutos antes de salir.", "Cierto")],
        k_h="El kit de emergencia de mi familia", k_p="Marca cada cosa con tu familia. Guarden el kit donde todos lo puedan encontrar.",
        kit=[("Agua y comida", ["Agua: 1 galón por persona al día, para varios días", "Comida que no se dañe", "Abrelatas manual", "Comida y agua para las mascotas"]),
             ("Luz y noticias", ["Linterna", "Radio de baterías o de manivela", "Baterías extra", "Cargador o batería portátil para el celular"]),
             ("Salud", ["Botiquín de primeros auxilios", "Medicinas y espejuelos", "Jabón, desinfectante de manos y papel", "Lo que necesite un bebé o una persona mayor"]),
             ("Importante", ["Copias de documentos en una bolsa plástica", "Dinero en billetes pequeños", "Pito para pedir ayuda", "Un juego, un libro o un juguete favorito"])],
        plan="Nuestro plan", plan_q=["Si no podemos quedarnos en casa, iremos a:", "Si nos separamos, nos vemos en:", "Un familiar o amigo a quien llamar:", "Teléfono:"], k_src="Basado en la lista del kit de emergencia de Listo.gov. En una emergencia, llama al 911.",
        s_h="Respuestas (para maestros)", s_w="Sopa de letras", s_a="¿Vigilancia o aviso?", s_t="¿Cierto o falso?"),
}
CSS = """
@page { size: Letter; margin: 0; } * { box-sizing: border-box; } body { margin: 0; color: #111; font: 13.5pt/1.4 "Inter", Arial, sans-serif; }
section { position: relative; width: 8.5in; height: 11in; padding: 0.55in 0.6in 0.75in; page-break-after: always; overflow: hidden; } section:last-child { page-break-after: auto; }
h1 { margin: 0 0 0.05in; padding-bottom: 0.08in; border-bottom: 4px solid #b30000; font-size: 27pt; line-height: 1.15; } h2 { margin: 0.22in 0 0.06in; color: #b30000; font-size: 16pt; } p { margin: 0.08in 0; }
.who { display: flex; gap: 0.25in; margin: 0.14in 0; font-weight: 700; } .who span, .line { flex: 1; border-bottom: 1.5px solid #333; min-height: 0.32in; }
footer { position: absolute; left: 0.6in; right: 0.6in; bottom: 0.35in; display: flex; justify-content: space-between; border-top: 1px solid #999; padding-top: 0.06in; color: #444; font-size: 9.5pt; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; } th, td { border: 1.5px solid #333; padding: 0.06in; text-align: center; font-size: 11.5pt; } th { background: #f3dede; }
.journal td { height: 1.22in; } .journal td:first-child { font-weight: 700; } .journal small { font-size: 10pt; line-height: 1.7; } .fill { display: flex; align-items: end; gap: 0.1in; margin-top: 0.1in; }
.grid { width: 6.3in; margin: 0.15in auto; } .grid td { height: 0.485in; padding: 0; border-color: #aaa; border-width: 1px; font-size: 19pt; font-weight: 700; } .words { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.1in; font-size: 14pt; font-weight: 700; text-align: center; }
.box { display: grid; grid-template-columns: 1fr 1fr; gap: 0.2in; margin: 0.12in 0; } .box p { margin: 0; padding: 0.12in; border: 2px solid #b30000; border-radius: 10px; }
.q { margin-top: 0.05in; display: grid; grid-template-columns: 1fr 1.7in; gap: 0.15in; align-items: end; min-height: 0.42in; } .kit { display: grid; grid-template-columns: 1fr 1fr; gap: 0 0.35in; } .kit li { list-style: none; margin: 0.09in 0; padding-left: 0.34in; text-indent: -0.34in; } .kit ul { margin: 0; padding: 0; } .kit i { display: inline-block; width: 0.2in; height: 0.2in; margin-right: 0.14in; border: 2px solid #333; border-radius: 3px; vertical-align: -3px; }
.small .grid { width: 3.9in; margin: 0; } .small .grid td { height: 0.3in; font-size: 12pt; color: #999; } .small .grid td.on { background: #ffd9d9; color: #000; } .src { font-size: 10pt; color: #444; }
"""


def pages(lang):
    t, grid, on = T[lang], *puzzle(WORDS[lang], 7 if lang == "en" else 11)
    e = html.escape
    who = f'<div class="who">{t["name"]}: <span></span> {t["date"]}: <span style="flex:.5"></span></div>'
    foot = lambda n: f'<footer><span>{t["foot"]}</span><span>{SITE[lang]} · {n}</span></footer>'
    table = lambda mark: '<table class="grid">' + "".join("<tr>" + "".join(f'<td{" class=on" if mark and (x, y) in on else ""}>{c}</td>' for x, c in enumerate(r)) + "</tr>" for y, r in enumerate(grid)) + "</table>"
    show = {"HURACAN": "HURACÁN"}
    yield f'<h1>{t["j_h"]}</h1><p>{t["j_p"]}</p>{who}<table class="journal"><colgroup><col style="width:14%"><col style="width:25%"><col style="width:16%"><col style="width:13%"><col style="width:12%"><col></colgroup><tr>' + "".join(f"<th>{c}</th>" for c in t["cols"]) + "</tr>" + "".join(f'<tr><td>{d}</td><td></td><td>____ °F</td><td><small>{t["wind"].replace(" · ", "<br>")}</small></td><td><small>{t["rain"].replace(" · ", "<br>")}</small></td><td></td></tr>' for d in t["days"]) + "</table>" + "".join(f'<div class="fill">{q}<span class="line"></span></div>' for q in t["j_q"][:2]) + f'<div class="fill">{t["j_q"][2]}<span class="line"></span>{t["j_q"][3]}<span class="line"></span></div>' + foot(1)
    yield f'<h1>{t["w_h"]}</h1><p>{t["w_p"]}</p>{who}{table(False)}<div class="words">' + "".join(f"<span>{w}</span>" for w in WORDS[lang]) + "</div>" + foot(2)
    yield f'<h1>{t["a_h"]}</h1><p>{t["a_p"]}</p>{who}<div class="box">' + "".join(f"<p>{b}</p>" for b in t["a_box"]) + "</div>" + "".join(f'<div class="q"><span>{n}. {e(q)}</span><span class="line"></span></div>' for n, q in enumerate(t["a_q"], 1)) + f'<h2>{t["a_s"]}</h2>' + "".join(f'<div class="q"><span>{n}. {e(q)}</span><span class="line"></span></div>' for n, (q, _) in enumerate(t["a_tf"], 1)) + f'<h2>{t["a_last"]}</h2><div class="line"></div><div class="line"></div>' + foot(3)
    yield f'<h1>{t["k_h"]}</h1><p>{t["k_p"]}</p><div class="kit">' + "".join(f"<div><h2>{h}</h2><ul>" + "".join(f"<li><i></i>{x}</li>" for x in xs) + "</ul></div>" for h, xs in t["kit"]) + f'</div><h2>{t["plan"]}</h2>' + "".join(f'<div class="fill">{q}<span class="line"></span></div>' for q in t["plan_q"]) + f'<p class="src">{t["k_src"]}</p>' + foot(4)
    yield f'<h1>{t["s_h"]}</h1><h2>{t["s_w"]}</h2><div class="small">{table(True)}</div><h2>{t["s_a"]}</h2><p>' + " · ".join(f"{n}. {a}" for n, a in enumerate(t["a_ans"], 1)) + f'</p><h2>{t["s_t"]}</h2><p>' + " · ".join(f"{n}. {a}" for n, (_, a) in enumerate(t["a_tf"], 1)) + "</p>" + foot(5)


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        for lang, name, title in (("en", "weather-activities.pdf", "Weather Activity Pack"), ("es", "actividades-del-tiempo.pdf", "Paquete de actividades del tiempo")):
            g = b.new_page()
            g.set_content(f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><title>{title} | MarceloWXTV</title><style>{CSS}</style></head><body>' + "".join(f"<section>{x}</section>" for x in pages(lang)) + "</body></html>")
            over = g.evaluate("[...document.querySelectorAll('section')].map(s => Math.round(Math.max(...[...s.children].filter(c => c.tagName !== 'FOOTER').map(c => c.getBoundingClientRect().bottom)) - s.querySelector('footer').getBoundingClientRect().top))")
            assert max(over) < 0, (lang, over)
            g.pdf(path=str(OUT / name), prefer_css_page_size=True, print_background=True, tagged=True)
            print(name, (OUT / name).stat().st_size, "bytes; free space above the footer (px):", [-x for x in over])


if __name__ == "__main__":
    main()
