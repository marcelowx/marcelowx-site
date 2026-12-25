"""Text of the Terms, the Security, Privacy & Compliance and the Accessibility pages (EN + ES).
Edit here, change UPDATED, then run: python3 tools/build_blog.py
Keep every statement true: if the site adds analytics, ads, payments, accounts or
a new outside service, update the security page in the same change."""
UPDATED = "2026-12-25"

PATHS = {"terms": {"en": "/terms/", "es": "/es/terminos/"},
         "security": {"en": "/security/", "es": "/es/seguridad/"},
         "accessibility": {"en": "/accessibility/", "es": "/es/accesibilidad/"}}

LEGAL = {
"accessibility": {"updated": "2026-12-25",
"en": {"title": "Accessibility", "link": "Accessibility",
"desc": "How marcelowx.com works with keyboards, screen readers and larger text, what still falls short, and how to report a problem.",
"body": """
<p>Weather information should work for everyone, including people who use a screen reader, a keyboard or larger text. My goal is to meet the Web Content Accessibility Guidelines (WCAG) 2.1, level AA. The site isn't perfect, and I keep improving it.</p>
<h2>What you can use</h2>
<ul>
<li><strong>Keyboard:</strong> press Tab to move through a page and Enter to open a link. "Skip to content" is the first link on every page except the full-screen radar, and a white outline shows where you are.</li>
<li><strong>Words in place of maps:</strong> the temperature maps have a list with every number, and the radar and satellite sections link to a written forecast or outlook.</li>
<li><strong>Motion:</strong> the moving maps have a pause button. If your device is set to reduce motion, they start paused.</li>
<li><strong>Languages:</strong> pages are in English and Spanish, and they are marked so screen readers pronounce them correctly.</li>
</ul>
<h2>What still falls short</h2>
<ul>
<li>The live radar is a picture. A screen reader can use its buttons but can't describe where it is raining.</li>
<li>Some maps, satellite images and videos come from other companies and agencies, and I can't change how they work.</li>
<li>Some videos may have automatic captions, which can contain mistakes.</li>
</ul>
<h2>Tell me about a problem</h2>
<p>If something on the site is hard to use, or you need information in another format, write to <a href="mailto:news@marcelowx.com">news@marcelowx.com</a> or use the <a href="/#contact">contact form</a>. Tell me which page it was and what device or program you use, if you can.</p>
<p>In dangerous weather, don't wait for a reply from me. Follow the National Weather Service and your local officials, and call 911 in an emergency.</p>
"""},
"es": {"title": "Accesibilidad", "link": "Accesibilidad",
"desc": "Cómo funciona marcelowx.com con teclado, lectores de pantalla y letra más grande, qué falta por mejorar y cómo avisar de un problema.",
"body": """
<p>La información del tiempo debe servirle a todo el mundo, también a quienes usan un lector de pantalla, un teclado o letra más grande. Mi meta es cumplir con las Pautas de Accesibilidad para el Contenido Web (WCAG) 2.1, nivel AA. El sitio no es perfecto y lo sigo mejorando.</p>
<h2>Lo que puedes usar</h2>
<ul>
<li><strong>Teclado:</strong> oprime Tab para moverte por la página y Enter para abrir un enlace. "Saltar al contenido" es el primer enlace de todas las páginas, menos la del radar en pantalla completa, y un borde blanco te muestra dónde estás.</li>
<li><strong>Palabras en lugar de mapas:</strong> los mapas de temperaturas tienen una lista con todos los números, y las secciones de radar y satélite tienen enlaces a un pronóstico o una perspectiva por escrito.</li>
<li><strong>Movimiento:</strong> los mapas en movimiento tienen un botón de pausa. Si tu equipo está configurado para reducir el movimiento, empiezan en pausa.</li>
<li><strong>Idiomas:</strong> las páginas están en español e inglés, y están marcadas para que los lectores de pantalla las pronuncien bien.</li>
</ul>
<h2>Lo que falta por mejorar</h2>
<ul>
<li>El radar en vivo es una imagen. Un lector de pantalla puede usar sus botones, pero no puede describir dónde está lloviendo.</li>
<li>Algunos mapas, imágenes de satélite y videos vienen de otras empresas y agencias, y no puedo cambiar cómo funcionan.</li>
<li>Algunos videos pueden tener subtítulos automáticos, que a veces contienen errores.</li>
</ul>
<h2>Avísame de un problema</h2>
<p>Si algo del sitio es difícil de usar, o necesitas la información en otro formato, escribe a <a href="mailto:news@marcelowx.com">news@marcelowx.com</a> o usa el <a href="/es/#contact">formulario de contacto</a>. Si puedes, dime en qué página fue y qué equipo o programa usas.</p>
<p>Ante tiempo peligroso, no esperes por mi respuesta. Sigue al Servicio Nacional de Meteorología y a las autoridades locales, y llama al 911 en una emergencia.</p>
"""}},
"terms": {
"en": {"title": "Terms of Service", "link": "Terms of Service",
"desc": "Terms of Service for marcelowx.com: weather information, official warnings, use of content, the newsletter and outside services.",
"body": """
<p>These terms cover your use of marcelowx.com and the MarceloWXTV newsletter. The site is run by Marcelo Rivera González ("MarceloWXTV," "I"). By using the site or subscribing, you agree to these terms. If you don't agree, please don't use the site.</p>
<h2>Weather information is not an official warning</h2>
<p><strong>Do not rely on this site for decisions that protect life or property.</strong> The forecasts, maps, videos and articles here are for general information and education. Forecasts are uncertain, conditions change quickly, and maps or data can be delayed, incomplete, wrong or unavailable.</p>
<p>In dangerous weather, follow the National Weather Service, the National Hurricane Center and your local emergency officials. In an emergency in the United States or Puerto Rico, call 911.</p>
<h2>Independent site</h2>
<p>This is a personal site. Its content is mine and does not speak for NBC23, CBS4, their owners, any other employer or client, or any government agency. Showing data from an agency or company does not mean it endorses this site.</p>
<h2>Using my content</h2>
<p>Unless noted otherwise, the articles, videos, graphics, photos and MarceloWXTV name and branding belong to me. You may:</p>
<ul>
<li>View the site and share links to it.</li>
<li>Embed my public videos with the tools YouTube or TikTok provide.</li>
<li>Quote short passages with credit to MarceloWXTV and a link.</li>
<li>Use pages in a classroom, with credit and at no charge.</li>
<li>Show my <a href="/free-forecast/">free forecast box</a> on your website with the code from that page. Leave my name, the link and the forecast as they are.</li>
</ul>
<p>For anything else, including republishing, editing or commercial use, <a href="/#contact">ask me first</a>. These limits don't take away rights the law gives you, such as fair use.</p>
<h2>Content from others</h2>
<p>Some maps and data come from the National Weather Service, the National Hurricane Center, NOAA, the U.S. Geological Survey, the University of Wisconsin (CIMSS), Windy and Open-Meteo. Videos play through YouTube and TikTok. That material belongs to its owners or is in the public domain, and their own terms apply. I don't control outside sites or services and am not responsible for them.</p>
<h2>Newsletter</h2>
<p>The newsletter is free. Please sign up only with your own email address. You can stop at any time with the unsubscribe link in every issue. I may change its schedule or end it.</p>
<h2>Services and collaborations</h2>
<p>Sending a message through the contact form does not create a contract. Any paid work or event is covered by its own written agreement.</p>
<h2>Fair use of the site</h2>
<p>Don't break the law with the site, try to break into it or disrupt it, send spam or harmful code through its forms, or impersonate me or MarceloWXTV.</p>
<h2>No warranty and limits on liability</h2>
<p>The site is provided "as is" and "as available," without warranties of any kind, to the extent the law allows. To the same extent, I am not liable for indirect or consequential losses, or for losses that come from relying on the site's weather information or from the site being unavailable. Nothing here limits liability that the law does not allow to be limited.</p>
<h2>Governing law</h2>
<p>Texas law governs these terms, without regard to conflict-of-law rules. Consumer protections you have where you live still apply.</p>
<h2>Changes and contact</h2>
<p>I may update these terms. The date at the top shows the latest version, which applies from that date on. If one part can't be enforced, the rest still applies. The English and Spanish versions are meant to say the same thing.</p>
<p>Questions? Write to <a href="mailto:news@marcelowx.com">news@marcelowx.com</a>. See also <a href="/security/">Security, Privacy &amp; Compliance</a>.</p>
"""},
"es": {"title": "Términos de servicio", "link": "Términos de servicio",
"desc": "Términos de servicio de marcelowx.com: información del tiempo, avisos oficiales, uso del contenido, el boletín y servicios externos.",
"body": """
<p>Estos términos cubren el uso de marcelowx.com y del boletín de MarceloWXTV. El sitio lo administra Marcelo Rivera González ("MarceloWXTV", "yo"). Al usar el sitio o suscribirte, aceptas estos términos. Si no estás de acuerdo, por favor no uses el sitio.</p>
<h2>La información del tiempo no es un aviso oficial</h2>
<p><strong>No dependas de este sitio para decisiones que protegen vidas o propiedad.</strong> Los pronósticos, mapas, videos y artículos son para información general y educación. Todo pronóstico tiene incertidumbre, las condiciones cambian rápido y los mapas o datos pueden estar atrasados, incompletos, equivocados o no disponibles.</p>
<p>Ante tiempo peligroso, sigue al Servicio Nacional de Meteorología, al Centro Nacional de Huracanes y a las autoridades locales de manejo de emergencias. En una emergencia en Estados Unidos o Puerto Rico, llama al 911.</p>
<h2>Sitio independiente</h2>
<p>Este es un sitio personal. Su contenido es mío y no representa a NBC23, CBS4, sus dueños, ningún otro patrono o cliente, ni a ninguna agencia de gobierno. Mostrar datos de una agencia o empresa no significa que esta respalde el sitio.</p>
<h2>Uso de mi contenido</h2>
<p>Salvo que se indique otra cosa, los artículos, videos, gráficas, fotos y el nombre y la marca MarceloWXTV me pertenecen. Puedes:</p>
<ul>
<li>Ver el sitio y compartir enlaces.</li>
<li>Insertar mis videos públicos con las herramientas de YouTube o TikTok.</li>
<li>Citar fragmentos cortos con crédito a MarceloWXTV y un enlace.</li>
<li>Usar páginas en el salón de clases, con crédito y sin cobrar.</li>
<li>Mostrar mi <a href="/es/pronostico-gratis/">pronóstico gratis</a> en tu página web con el código que aparece allí. Deja mi nombre, el enlace y el pronóstico como están.</li>
</ul>
<p>Para cualquier otro uso, como volver a publicar, editar o uso comercial, <a href="/es/#contact">pídeme permiso primero</a>. Estos límites no te quitan derechos que te da la ley, como el uso justo.</p>
<h2>Contenido de otros</h2>
<p>Algunos mapas y datos vienen del Servicio Nacional de Meteorología, el Centro Nacional de Huracanes, la NOAA, el Servicio Geológico de Estados Unidos (USGS), la Universidad de Wisconsin (CIMSS), Windy y Open-Meteo. Los videos se ven a través de YouTube y TikTok. Ese material pertenece a sus dueños o es de dominio público, y aplican sus propios términos. No controlo los sitios o servicios externos ni soy responsable de ellos.</p>
<h2>Boletín</h2>
<p>El boletín es gratis. Por favor, suscríbete solo con tu propio correo electrónico. Puedes darte de baja cuando quieras con el enlace que trae cada edición. Puedo cambiar su frecuencia o terminarlo.</p>
<h2>Servicios y colaboraciones</h2>
<p>Enviar un mensaje por el formulario de contacto no crea un contrato. Todo trabajo pagado o evento se rige por su propio acuerdo escrito.</p>
<h2>Uso adecuado del sitio</h2>
<p>No uses el sitio para violar la ley, no intentes entrar sin autorización ni interrumpirlo, no envíes spam o código dañino por los formularios y no te hagas pasar por mí o por MarceloWXTV.</p>
<h2>Sin garantías y límites de responsabilidad</h2>
<p>El sitio se ofrece "tal cual" y "según disponibilidad", sin garantías de ningún tipo, hasta donde la ley lo permita. En la misma medida, no soy responsable de pérdidas indirectas o consecuentes, ni de pérdidas por depender de la información del tiempo del sitio o porque el sitio no esté disponible. Nada aquí limita una responsabilidad que la ley no permita limitar.</p>
<h2>Ley aplicable</h2>
<p>Las leyes de Texas rigen estos términos, sin considerar sus normas sobre conflicto de leyes. Las protecciones al consumidor del lugar donde vives siguen aplicando.</p>
<h2>Cambios y contacto</h2>
<p>Puedo actualizar estos términos. La fecha al principio indica la versión más reciente, que aplica desde ese día. Si una parte no se puede hacer cumplir, el resto sigue vigente. Las versiones en inglés y español buscan decir lo mismo.</p>
<p>¿Preguntas? Escribe a <a href="mailto:news@marcelowx.com">news@marcelowx.com</a>. Lee también <a href="/es/seguridad/">Seguridad, privacidad y cumplimiento</a>.</p>
"""}},
"security": {
"en": {"title": "Security, Privacy & Compliance", "link": "Security, Privacy &amp; Compliance",
"desc": "How marcelowx.com protects the site, what personal information it collects, who handles it, and how to have it corrected or deleted.",
"body": """
<p>This page explains how marcelowx.com is protected, what information it collects and what choices you have.</p>
<h2>The short version</h2>
<ul>
<li>The only personal details I ask for are the ones you type into the newsletter or contact form.</li>
<li>I don't sell or rent your information.</li>
<li>The site has no ads, analytics trackers, accounts or payments.</li>
<li>You can unsubscribe or ask me to delete your information at any time.</li>
</ul>
<h2>Security practices</h2>
<ul>
<li><strong>Encrypted connection.</strong> Pages and forms are sent over HTTPS, and browsers are told to keep using it.</li>
<li><strong>Small target.</strong> The pages are static files, and one small program sends public satellite lightning data to the radar page. The site has no visitor logins and no database of its own.</li>
<li><strong>Browser protections.</strong> Security headers keep other sites from framing these pages, except my free forecast box, and turn off camera, microphone and location access.</li>
<li><strong>Spam filtering.</strong> Forms include a hidden trap for bots, and Netlify screens submissions for spam.</li>
<li><strong>Tracked changes.</strong> Site changes are recorded in version control, so a bad change can be undone.</li>
</ul>
<p>No website is perfectly secure. Please don't send passwords, Social Security numbers, or financial or medical information through the forms.</p>
<h2>What I collect and why</h2>
<ul>
<li><strong>Newsletter:</strong> your name, email address and language, used to send the welcome email and newsletter.</li>
<li><strong>Newsletter activity:</strong> Kit reports whether issues are opened and links are clicked, which helps me see what readers find useful.</li>
<li><strong>Contact form:</strong> your name, email address, topic and message, used to reply.</li>
<li><strong>Technical data:</strong> like most hosts, Netlify may process IP addresses and browser details to deliver and protect the site. That includes visits to other websites that show my free forecast box.</li>
<li><strong>On your device:</strong> if you close the language banner, your browser remembers that choice. It isn't sent to me.</li>
</ul>
<h2>Who handles it</h2>
<ul>
<li><a href="https://www.netlify.com/privacy/" target="_blank" rel="noopener">Netlify</a> hosts the site and stores form submissions, including a backup copy of newsletter signups.</li>
<li><a href="https://kit.com/privacy" target="_blank" rel="noopener">Kit</a> stores the subscriber list and sends the newsletter.</li>
<li><a href="https://forwardemail.net/en/privacy" target="_blank" rel="noopener">Forward Email</a> forwards messages sent to news@marcelowx.com to my inbox.</li>
</ul>
<p>I may also share information if the law requires it. These companies may process it in the United States or other countries.</p>
<h2>Maps and videos from other companies</h2>
<p>Weather maps, data and videos load from outside services, including YouTube, TikTok, Windy, Open-Meteo, the University of Wisconsin and U.S. government weather and earthquake sites. When they load, those services receive your IP address and browser details, and some may use cookies under their own policies. YouTube videos use its privacy-enhanced player.</p>
<h2>How long I keep it</h2>
<p>I keep newsletter information while you are subscribed, and may keep a record of your unsubscribe so you aren't emailed again. I keep contact messages as long as needed to respond and follow up. You can ask me to delete either sooner.</p>
<h2>Your choices</h2>
<p>Wherever you live, you can ask to see, correct or delete the information I have about you. Email <a href="mailto:news@marcelowx.com">news@marcelowx.com</a> from the address you signed up with. I aim to answer within 30 days. To stop the newsletter, use the unsubscribe link in any issue.</p>
<h2>Compliance</h2>
<ul>
<li><strong>Email:</strong> the newsletter goes only to people who signed up or asked to be added, names its sender and includes an unsubscribe link, in line with the U.S. CAN-SPAM Act.</li>
<li><strong>Privacy laws:</strong> I offer the choices above to everyone, whether or not a particular state's or country's privacy law applies to this site.</li>
<li><strong>Children:</strong> the site is for a general audience. The forms are not meant for children under 13, and I don't knowingly collect their information. If a child has sent some, contact me and I'll delete it.</li>
<li><strong>Accessibility:</strong> I want everyone to be able to use this site. If something doesn't work for you, tell me and I'll try to fix it or send the information another way.</li>
</ul>
<p>The site does not claim any outside security certification or audit.</p>
<h2>Report a security problem</h2>
<p>Email <a href="mailto:news@marcelowx.com?subject=Security">news@marcelowx.com</a> with the subject "Security" and the steps to reproduce it. Please don't access other people's information, disrupt the site or make the problem public before I've had a chance to fix it. If a breach affects your information, I will notify you as the law requires.</p>
<h2>Changes</h2>
<p>I'll update this page when these practices change. The date at the top shows the latest version. See also the <a href="/terms/">Terms of Service</a>.</p>
"""},
"es": {"title": "Seguridad, privacidad y cumplimiento", "link": "Seguridad, privacidad y cumplimiento",
"desc": "Cómo marcelowx.com protege el sitio, qué información personal recopila, quién la maneja y cómo pedir que se corrija o se borre.",
"body": """
<p>Esta página explica cómo se protege marcelowx.com, qué información recopila y qué opciones tienes.</p>
<h2>En resumen</h2>
<ul>
<li>Los únicos datos personales que te pido son los que escribes en el formulario del boletín o de contacto.</li>
<li>No vendo ni alquilo tu información.</li>
<li>El sitio no tiene anuncios, rastreadores de analítica, cuentas ni pagos.</li>
<li>Puedes darte de baja o pedirme que borre tu información cuando quieras.</li>
</ul>
<h2>Prácticas de seguridad</h2>
<ul>
<li><strong>Conexión cifrada.</strong> Las páginas y los formularios viajan por HTTPS, y se le indica al navegador que siga usándolo.</li>
<li><strong>Menos puntos de ataque.</strong> Las páginas son archivos estáticos, y un pequeño programa envía a la página del radar datos públicos de rayos captados por satélite. El sitio no tiene cuentas de visitantes ni una base de datos propia.</li>
<li><strong>Protecciones del navegador.</strong> Los encabezados de seguridad evitan que otros sitios muestren estas páginas dentro de las suyas, excepto mi pronóstico gratis, y desactivan el acceso a cámara, micrófono y ubicación.</li>
<li><strong>Filtro de spam.</strong> Los formularios tienen una trampa oculta para bots, y Netlify filtra los envíos.</li>
<li><strong>Cambios registrados.</strong> Los cambios al sitio quedan en un control de versiones, así que se puede deshacer uno malo.</li>
</ul>
<p>Ningún sitio es perfectamente seguro. Por favor, no envíes contraseñas, números de Seguro Social ni información financiera o médica por los formularios.</p>
<h2>Qué recopilo y para qué</h2>
<ul>
<li><strong>Boletín:</strong> tu nombre, correo electrónico e idioma, para enviarte la bienvenida y el boletín.</li>
<li><strong>Actividad del boletín:</strong> Kit informa si se abren las ediciones y los enlaces, lo que me ayuda a ver qué les resulta útil a los lectores.</li>
<li><strong>Formulario de contacto:</strong> tu nombre, correo electrónico, tema y mensaje, para responderte.</li>
<li><strong>Datos técnicos:</strong> como la mayoría de los servicios de alojamiento, Netlify puede procesar direcciones IP y datos del navegador para mostrar y proteger el sitio. Eso incluye las visitas a otras páginas web que muestran mi pronóstico gratis.</li>
<li><strong>En tu dispositivo:</strong> si cierras el aviso de idioma, tu navegador recuerda esa decisión. No se me envía.</li>
</ul>
<h2>Quién la maneja</h2>
<ul>
<li><a href="https://www.netlify.com/privacy/" target="_blank" rel="noopener">Netlify</a> aloja el sitio y guarda los envíos de los formularios, incluida una copia de respaldo de las suscripciones.</li>
<li><a href="https://kit.com/privacy" target="_blank" rel="noopener">Kit</a> guarda la lista de suscriptores y envía el boletín.</li>
<li><a href="https://forwardemail.net/en/privacy" target="_blank" rel="noopener">Forward Email</a> reenvía a mi buzón los mensajes enviados a news@marcelowx.com.</li>
</ul>
<p>También puedo compartir información si la ley lo exige. Estas empresas pueden procesarla en Estados Unidos u otros países.</p>
<h2>Mapas y videos de otras empresas</h2>
<p>Los mapas, datos y videos cargan desde servicios externos, como YouTube, TikTok, Windy, Open-Meteo, la Universidad de Wisconsin y sitios del tiempo y de terremotos del gobierno de Estados Unidos. Al cargar, esos servicios reciben tu dirección IP y datos de tu navegador, y algunos pueden usar cookies según sus propias políticas. Los videos de YouTube usan su reproductor con privacidad mejorada.</p>
<h2>Cuánto tiempo la guardo</h2>
<p>Guardo la información del boletín mientras estés suscrito, y puedo conservar un registro de tu baja para no volver a escribirte. Guardo los mensajes de contacto el tiempo necesario para responder y dar seguimiento. Puedes pedirme que borre cualquiera de los dos antes.</p>
<h2>Tus opciones</h2>
<p>Vivas donde vivas, puedes pedir ver, corregir o borrar la información que tengo sobre ti. Escribe a <a href="mailto:news@marcelowx.com">news@marcelowx.com</a> desde el correo con el que te suscribiste. Mi meta es contestar en un máximo de 30 días. Para dejar el boletín, usa el enlace de baja de cualquier edición.</p>
<h2>Cumplimiento</h2>
<ul>
<li><strong>Correo electrónico:</strong> el boletín solo va a personas que se suscribieron o pidieron que las añadiera, identifica a quien lo envía e incluye un enlace de baja, conforme a la ley federal CAN-SPAM.</li>
<li><strong>Leyes de privacidad:</strong> ofrezco las opciones de arriba a todo el mundo, aplique o no a este sitio la ley de privacidad de un estado o país en particular.</li>
<li><strong>Menores:</strong> el sitio es para público general. Los formularios no son para menores de 13 años y no recopilo su información a sabiendas. Si un menor envió algo, avísame y lo borro.</li>
<li><strong>Accesibilidad:</strong> quiero que todos puedan usar este sitio. Si algo no te funciona, dímelo y trataré de arreglarlo o de enviarte la información de otra forma.</li>
</ul>
<p>El sitio no afirma tener ninguna certificación ni auditoría de seguridad externa.</p>
<h2>Reporta un problema de seguridad</h2>
<p>Escribe a <a href="mailto:news@marcelowx.com?subject=Seguridad">news@marcelowx.com</a> con el asunto "Seguridad" y los pasos para reproducirlo. Por favor, no accedas a información de otras personas, no interrumpas el sitio y no publiques el problema antes de que pueda arreglarlo. Si una violación de seguridad afecta tu información, te lo notificaré según exige la ley.</p>
<h2>Cambios</h2>
<p>Actualizaré esta página cuando cambien estas prácticas. La fecha al principio indica la versión más reciente. Lee también los <a href="/es/terminos/">Términos de servicio</a>.</p>
"""}},
}
