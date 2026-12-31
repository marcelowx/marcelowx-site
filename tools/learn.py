"""Weather for teachers and kids (/learn/ and /es/aprende/): questions, home experiments and lessons, EN + ES.
The printable activities are PDF files made by tools/activity_pack.py.
Edit here, then run: python3 tools/build_blog.py"""
import html

import storms

UPDATED = "2026-12-25"
PATHS = {"en": "/learn/", "es": "/es/aprende/"}
MENU = {"en": "For Teachers & Kids", "es": "Para maestros y niños"}
PACK = {"en": "/files/weather-activities.pdf", "es": "/files/actividades-del-tiempo.pdf"}

TEXT = {
    "title": ("Weather for Teachers and Kids: Experiments, Lessons and Printables", "El tiempo para maestros y niños: experimentos, lecciones e imprimibles"),
    "desc": ("Free weather lessons, easy home experiments and printable activities in English and Spanish, from bilingual meteorologist Marcelo Rivera González.",
             "Lecciones del tiempo, experimentos fáciles para la casa y actividades para imprimir, gratis, en español e inglés, del meteorólogo bilingüe Marcelo Rivera González."),
    "h1": ("🎒 Weather for Teachers and Kids", "🎒 El tiempo para maestros y niños"),
    "intro": ("Easy answers, experiments you can do at home, ready-to-use lessons and pages to print. All free, in English and Spanish.", "Respuestas fáciles, experimentos para la casa, lecciones listas para usar y páginas para imprimir. Todo gratis, en español e inglés."),
    "print_h": ("🖨️ Print the activity pack", "🖨️ Imprime el paquete de actividades"),
    "print_p": ("Five pages: a weather journal for one week, a word search, a \"watch or warning?\" challenge, a family emergency kit list, and the answers.", "Cinco páginas: un diario del tiempo para una semana, una sopa de letras, el reto \"¿vigilancia o aviso?\", una lista para el kit de emergencia de la familia y las respuestas."),
    "print_b": ("Open the activity pack (PDF)", "Abrir el paquete de actividades (PDF)"),
    "print_o": ("También en español (PDF)", "Also in English (PDF)"),
    "ask": ("🙋 Kids ask", "🙋 Los niños preguntan"),
    "try": ("🧪 Try it at home", "🧪 Haz la prueba en casa"),
    "need": ("You need", "Necesitas"), "do": ("What to do", "Qué hacer"), "why": ("What's happening?", "¿Qué está pasando?"),
    "teach": ("👩‍🏫 Lessons for the classroom", "👩‍🏫 Lecciones para el salón"),
    "teach_p": ("Each one uses free pages from this site. Change the time and the steps to fit your group.", "Cada una usa páginas gratis de este sitio. Cambia el tiempo y los pasos según tu grupo."),
    "goal": ("Goal", "Meta"), "talk": ("Talk about it", "Para conversar"),
    "visit_h": ("🎤 Invite me to your school", "🎤 Invítame a tu escuela"),
    "visit_p": ("I talk with students about weather, hurricanes and careers in science, in English or Spanish. Write to me and choose \"School or community visit\".", "Converso con estudiantes sobre el tiempo, los huracanes y las carreras en ciencias, en español o inglés. Escríbeme y escoge \"Visita escolar o comunitaria\"."),
    "visit_b": ("Write to Marcelo", "Escríbele a Marcelo"),
}

ASK = [
    (("Why does it rain?", "¿Por qué llueve?"),
     ("The Sun warms water in the ocean, lakes and soil, and some of it rises as an invisible gas called water vapor. High up, the air is colder, so the vapor turns into tiny drops that make a cloud. When the drops join together and get too heavy, they fall as rain.",
      "El Sol calienta el agua del mar, los lagos y el suelo, y una parte sube como un gas invisible que se llama vapor de agua. Allá arriba el aire es más frío, así que el vapor se convierte en gotitas que forman una nube. Cuando las gotas se unen y pesan demasiado, caen como lluvia.")),
    (("What makes the wind blow?", "¿Por qué sopla el viento?"),
     ("The Sun doesn't heat every place the same. Warm air is lighter and rises, and cooler air moves in to take its place. That moving air is wind. It's why a breeze often blows from the sea toward the land on a hot afternoon.",
      "El Sol no calienta todos los lugares por igual. El aire caliente es más liviano y sube, y el aire más fresco llega a ocupar su lugar. Ese aire en movimiento es el viento. Por eso muchas tardes calurosas sopla la brisa del mar hacia la tierra.")),
    (("What is thunder, and how far away is the storm?", "¿Qué es el trueno y qué tan lejos está la tormenta?"),
     ("Lightning heats the air so fast that the air bursts outward, and that makes the boom. Count the seconds from the flash to the thunder and divide by 5: that's about how many miles away it was. But if you can hear thunder, the lightning is close enough to hurt you. Go inside right away, and wait 30 minutes after the last thunder.",
      "El rayo calienta el aire tan rápido que el aire se expande de golpe, y eso hace el estruendo. Cuenta los segundos entre el relámpago y el trueno y divide entre 5: esas son más o menos las millas. Pero si oyes truenos, los rayos están lo bastante cerca para hacerte daño. Entra de inmediato y espera 30 minutos después del último trueno.")),
    (("How does a hurricane get so strong?", "¿Cómo se pone tan fuerte un huracán?"),
     ("Its fuel is warm ocean water, about 80°F or more. Warm, wet air rises, makes thunderstorms and lets go of heat, which pulls in even more air. Earth's spin makes it all turn. Over land or cold water the hurricane loses its fuel and gets weaker.",
      "Su combustible es el agua caliente del mar, de unos 80°F o más. El aire cálido y húmedo sube, forma tormentas y suelta calor, y eso atrae todavía más aire. La rotación de la Tierra hace que todo gire. Sobre tierra o agua fría, el huracán pierde su combustible y se debilita.")),
    (("What's the difference between weather and climate?", "¿Cuál es la diferencia entre el tiempo y el clima?"),
     ("Weather is what's happening outside today. Climate is what's normal for a place after looking at many years. Weather tells you what to wear today; climate tells you what clothes to have in your closet.",
      "El tiempo es lo que pasa afuera hoy. El clima es lo normal de un lugar después de mirar muchos años. El tiempo te dice qué ropa ponerte hoy; el clima te dice qué ropa tener en el armario.")),
    (("Why do we have seasons?", "¿Por qué hay estaciones?"),
     ("Earth is tilted, like a spinning top that leans. For part of the year our half leans toward the Sun, so we get stronger sunlight and longer days: summer. Six months later it leans away, and we have winter. It isn't about distance: Earth is closest to the Sun in early January!",
      "La Tierra está inclinada, como un trompo ladeado. En una parte del año nuestra mitad se inclina hacia el Sol, y recibimos luz más fuerte y días más largos: es verano. Seis meses después se inclina hacia el otro lado y es invierno. No es por la distancia: ¡la Tierra está más cerca del Sol a principios de enero!")),
]

TRY = [
    ("🌧️", ("Rain in a glass", "Lluvia en un vaso"), ("Ages 4 and up · 10 minutes", "Desde los 4 años · 10 minutos"),
     ("A clear glass of water, shaving cream, food coloring, a spoon or dropper", "Un vaso transparente con agua, crema de afeitar, colorante de alimentos, una cuchara o un gotero"),
     (["Fill the glass almost to the top with water.", "Put shaving cream on top. That's your cloud.", "Mix food coloring with a little water in another cup.", "Drip the color onto the cloud, a little at a time, and watch."],
      ["Llena el vaso de agua casi hasta arriba.", "Pon crema de afeitar encima. Esa es tu nube.", "En otro vaso, mezcla el colorante con un poquito de agua.", "Echa el color sobre la nube, gota a gota, y mira."]),
     ("The cloud holds the drops for a while. When there's too much, the color falls through like rain. In a real cloud, drops fall when they grow too heavy to stay up.",
      "La nube aguanta las gotas por un rato. Cuando hay demasiadas, el color cae como la lluvia. En una nube de verdad, las gotas caen cuando pesan demasiado para mantenerse arriba."),
     ("Shaving cream isn't food. Keep it away from mouths and eyes.", "La crema de afeitar no se come. Que no toque la boca ni los ojos.")),
    ("🎈", ("The balloon that fills itself", "El globo que se infla solo"), ("Ages 6 and up, with an adult · 10 minutes", "Desde los 6 años, con un adulto · 10 minutos"),
     ("An empty plastic bottle, a balloon, a bowl of hot tap water, a bowl of cold water with ice", "Una botella plástica vacía, un globo, un envase con agua caliente de la pluma, un envase con agua fría y hielo"),
     (["Stretch the balloon over the mouth of the bottle.", "An adult stands the bottle in the hot tap water. Wait a minute.", "Now move the bottle to the ice water and watch the balloon."],
      ["Pon el globo en la boca de la botella.", "Un adulto pone la botella parada en el agua caliente. Espera un minuto.", "Ahora pásala al agua con hielo y mira el globo."]),
     ("Warm air takes up more space, so it pushes into the balloon. Cold air shrinks. Outdoors, warm air spreads out, gets lighter than the air around it and rises. That's how many clouds start.",
      "El aire caliente ocupa más espacio y empuja hacia el globo. El aire frío se encoge. Afuera, el aire caliente se expande, queda más liviano que el aire de alrededor y sube. Así comienzan muchas nubes."),
     ("Hot tap water can burn, so an adult handles it. Never use boiling water. Balloon pieces are a choking danger for small children.", "El agua caliente de la pluma puede quemar: la maneja un adulto. Nunca uses agua hirviendo. Los pedazos de globo pueden asfixiar a niños pequeños.")),
    ("🌪️", ("Tornado in a bottle", "Tornado en una botella"), ("Ages 6 and up · 15 minutes", "Desde los 6 años · 15 minutos"),
     ("Two equal plastic bottles, water, strong tape, and glitter if you like", "Dos botellas plásticas iguales, agua, cinta adhesiva fuerte y, si quieres, brillo"),
     (["Fill one bottle two-thirds with water.", "Put the empty bottle on top, mouth to mouth, and tape them tightly.", "Turn them over so the water is on top.", "Move the top in quick circles, then hold it still."],
      ["Llena una botella hasta dos terceras partes con agua.", "Pon la botella vacía encima, boca con boca, y pégalas bien con la cinta.", "Voltéalas para que el agua quede arriba.", "Mueve la parte de arriba en círculos rápidos y luego déjala quieta."]),
     ("The spinning water makes a funnel, called a vortex, with a hole in the middle where air can go up. Tornadoes also spin in a vortex, but they are made of air and come from strong thunderstorms.",
      "El agua que gira forma un embudo, que se llama vórtice, con un hueco en el centro por donde sube el aire. Los tornados también giran en un vórtice, pero son de aire y salen de tormentas fuertes."), None),
    ("📏", ("Make a rain gauge", "Haz un pluviómetro"), ("Ages 7 and up · 15 minutes, then every day", "Desde los 7 años · 15 minutos y luego cada día"),
     ("A clear container with straight sides and a flat bottom, a ruler, tape, a few heavy stones", "Un envase transparente de lados rectos y fondo plano, una regla, cinta adhesiva, algunas piedras pesadas"),
     (["Tape the ruler to the outside, with zero at the inside bottom.", "Set it in an open place, away from trees and roofs, with stones around it so it won't tip.", "Every day at the same time, write down the height of the water and empty it."],
      ["Pega la regla por fuera, con el cero a la altura del fondo por dentro.", "Ponlo en un lugar abierto, lejos de árboles y techos, con piedras alrededor para que no se vire.", "Todos los días a la misma hora, anota la altura del agua y vacíalo."]),
     ("An inch in your gauge means an inch of rain fell there. Compare with friends: one street can get a downpour while the next stays dry.",
      "Una pulgada en tu envase significa que allí cayó una pulgada de lluvia. Compara con tus amigos: en una calle puede caer un aguacero y en la próxima nada."),
     ("Check it after the storm, never during one. Always empty it, because mosquitoes lay eggs in standing water.", "Míralo después de la tormenta, nunca durante. Vacíalo siempre, porque los mosquitos ponen huevos en el agua estancada.")),
]

TEACH = [
    (("Grades K–2", "Kínder a 2.º"), ("Class weather reporters", "Reporteros del tiempo"), ("20 minutes a day, for one week", "20 minutos al día, por una semana"),
     ("Observe the weather and describe it with words, drawings and numbers.", "Observar el tiempo y describirlo con palabras, dibujos y números."),
     (["Print the weather journal, one for each student.", "Each morning, look outside together. What do you see, feel and hear?", "Students draw the sky and write the temperature from the {maps}.", "Two students give a short forecast to the class. Real meteorologists point at a map!", "On Friday, count the sunny, cloudy and rainy days and make a bar graph."],
      ["Imprime el diario del tiempo, uno por estudiante.", "Cada mañana, miren afuera juntos. ¿Qué ven, sienten y oyen?", "Los estudiantes dibujan el cielo y escriben la temperatura del {maps}.", "Dos estudiantes le dan un pronóstico corto a la clase. ¡Los meteorólogos de verdad señalan un mapa!", "El viernes, cuenten los días soleados, nublados y lluviosos y hagan una gráfica de barras."]),
     ("Was every day the same? What clothes did you need?", "¿Todos los días fueron iguales? ¿Qué ropa necesitaron?")),
    (("Grades 3–5", "3.º a 5.º"), ("Hot spots and cold spots", "Lugares calientes y lugares fríos"), ("45 minutes", "45 minutos"),
     ("Read a map and a list of data, and use them to answer questions.", "Leer un mapa y una lista de datos, y usarlos para contestar preguntas."),
     (["Open the {national} and pause it on tomorrow's highs.", "In the list, find the warmest place and the coldest. Subtract: how many degrees apart are they?", "Find our area on the map. Is it warmer or cooler than most of the country?", "Print or draw a blank map of the United States, choose a color for every 20 degrees, and color ten states.", "Compare with tomorrow's lows. Which state changes the most from day to night?"],
      ["Abran el {national} y pónganlo en pausa en las máximas de mañana.", "En la lista, busquen el lugar más caliente y el más frío. Resten: ¿cuántos grados de diferencia hay?", "Busquen nuestra área en el mapa. ¿Está más caliente o más fresca que la mayor parte del país?", "Impriman o dibujen un mapa de Estados Unidos en blanco, escojan un color por cada 20 grados y coloreen diez estados.", "Comparen con las mínimas de mañana. ¿Qué estado cambia más del día a la noche?"]),
     ("Why is the north usually colder than the south? What do you think the ocean does to the temperature in Puerto Rico?", "¿Por qué el norte casi siempre está más frío que el sur? ¿Qué creen que hace el mar con la temperatura en Puerto Rico?")),
    (("Grades 6–8", "6.º a 8.º"), ("Can we trust the forecast?", "¿Podemos confiar en el pronóstico?"), ("20 minutes, then 5 minutes a day for a week", "20 minutos y luego 5 minutos al día por una semana"),
     ("Collect data, calculate error and draw a conclusion.", "Recoger datos, calcular el error y llegar a una conclusión."),
     (["On Monday, copy the high temperatures for the next 5 days from the {forecast}.", "Each day after that, write down the high that was really measured. Search for your town at {nws} and open \"3 Day History\".", "Subtract to find each day's error, without the minus sign.", "Average the errors for the first two days, and then for the last two. Which is smaller?", "Graph the forecast and the real highs on the same chart."],
      ["El lunes, copien las máximas de los próximos 5 días del {forecast}.", "Cada día, anoten la máxima que se midió de verdad. Busquen su pueblo en {nws} y abran \"3 Day History\".", "Resten para hallar el error de cada día, sin el signo de menos.", "Saquen el promedio del error de los primeros dos días y luego el de los últimos dos. ¿Cuál es menor?", "Pongan el pronóstico y las máximas reales en la misma gráfica."]),
     ("Why is tomorrow usually easier to forecast than next week? Is a week enough data to be sure?", "¿Por qué casi siempre es más fácil pronosticar mañana que la próxima semana? ¿Basta una semana de datos para estar seguros?")),
]

# Takes the place of the lesson for grades 3 to 5 when the hurricane page is launched (tools/storms.py)
HURRICANES = (
    (("Grades 3–5", "3.º a 5.º"), ("Hurricanes in our town", "Huracanes en nuestro pueblo"), ("45 minutes", "45 minutos"),
     ("Read a map and a list of data, and use them to answer questions.", "Leer un mapa y una lista de datos, y usarlos para contestar preguntas."),
     (["Open {storms} and choose your town.", "Find the most recent storm, the strongest and the closest.", "Change the distance from 30 to 60 to 100 miles. What happens to the number of storms, and why?", "Each group picks one storm, follows its path on the map and tells its story to the class.", "Finish with the family emergency kit list, to take home."],
      ["Abran {storms} y escojan su pueblo.", "Busquen la tormenta más reciente, la más fuerte y la más cercana.", "Cambien la distancia de 30 a 60 y a 100 millas. ¿Qué pasa con la cantidad de tormentas y por qué?", "Cada grupo escoge una tormenta, sigue su trayectoria en el mapa y le cuenta su historia a la clase.", "Terminen con la lista del kit de emergencia, para llevar a casa."]),
     ("In which months did most storms pass? Why do you think that is? Ask a grandparent which storm they remember.", "¿En qué meses pasaron más tormentas? ¿Por qué será? Pregúntale a tus abuelos qué tormenta recuerdan."))
)


def body(lang):
    i = 0 if lang == "en" else 1
    t = lambda k: html.escape(TEXT[k][i], quote=False)
    home = "/" if lang == "en" else "/es/"
    links = {
        "maps": f'<a href="{home}#current-weather">{"temperature maps" if i == 0 else "mapa de temperaturas"}</a>',
        "national": f'<a href="{home}#national">{"national map" if i == 0 else "mapa nacional"}</a>',
        "storms": f'<a href="{"/hurricanes-near-you/" if i == 0 else "/es/huracanes-cerca/"}">{"Hurricanes Near Your Town" if i == 0 else "Huracanes cerca de tu pueblo"}</a>',
        "forecast": f'<a href="{home}#forecast">{"7-day forecast" if i == 0 else "pronóstico de 7 días"}</a>',
        "nws": '<a href="https://www.weather.gov/" target="_blank" rel="noopener">weather.gov</a>'}
    steps = lambda xs: "<ol>" + "".join(f"<li>{x.format(**links)}</li>" for x in xs[i]) + "</ol>"
    ask = "\n".join(f"        <details><summary>{q[i]}</summary><p>{a[i]}</p></details>" for q, a in ASK)
    tries = "\n".join(f"""        <article class="card">
          <h3><span aria-hidden="true">{e}</span> {n[i]}</h3>
          <p class="ln-meta">{m[i]}</p>
          <p><strong>{t('need')}:</strong> {need[i]}.</p>
          <h4>{t('do')}</h4>
          {steps(do)}
          <p><strong>{t('why')}</strong> {why[i]}</p>{f'''
          <p class="ln-safe">⚠️ {safe[i]}</p>''' if safe else ""}
        </article>""" for e, n, m, need, do, why, safe in TRY)
    teach = "\n".join(f"""        <article class="card">
          <p class="ln-grade">{g[i]}</p>
          <h3>{n[i]}</h3>
          <p class="ln-meta">{m[i]}</p>
          <p><strong>{t('goal')}:</strong> {goal[i]}</p>
          {steps(do)}
          <p><strong>{t('talk')}:</strong> {talk[i]}</p>
        </article>""" for g, n, m, goal, do, talk in (TEACH[0], HURRICANES if storms.LAUNCHED else TEACH[1], TEACH[2]))
    other = "es" if lang == "en" else "en"
    return f"""    <section id="learn" class="learn">
      <h1>{t('h1')}</h1>
      <p class="section-intro">{t('intro')}</p>
      <div class="ln-print">
        <div>
          <h2>{t('print_h')}</h2>
          <p>{t('print_p')}</p>
        </div>
        <p><a class="button" href="{PACK[lang]}" target="_blank" rel="noopener">{t('print_b')}</a> <a href="{PACK[other]}" target="_blank" rel="noopener" hreflang="{other}" lang="{other}">{t('print_o')}</a></p>
      </div>
      <h2>{t('ask')}</h2>
      <div class="cc-faq">
{ask}
      </div>
      <h2>{t('try')}</h2>
      <div class="ln-grid">
{tries}
      </div>
      <h2>{t('teach')}</h2>
      <p class="section-intro">{t('teach_p')}</p>
      <div class="ln-grid is-three">
{teach}
      </div>
      <h2>{t('visit_h')}</h2>
      <p>{t('visit_p')}</p>
      <p><a class="button" href="{home}#contact">{t('visit_b')}</a></p>
    </section>"""
