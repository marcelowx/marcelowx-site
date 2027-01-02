/* MarceloWXTV — shared script for marcelowx.com (English) and marcelowx.com/es/ (Spanish).
   Text shown to visitors comes from the STRINGS table, picked by the page's <html lang="..">. */
(() => {
  const LANG = (document.documentElement.lang || "en").toLowerCase().startsWith("es") ? "es" : "en";

  const STRINGS = {
    en: {
      locale: "en-US",
      updating: "Updating…",
      updated: (t) => `Updated ${t}`,
      na: "N/A",
      noData: "No data",
      imgDown: "Image temporarily unavailable",
      imgSource: "View it at the source",
    },
    es: {
      locale: "es-US",
      updating: "Actualizando…",
      updated: (t) => `Actualizado ${t}`,
      na: "N/D",
      noData: "Sin datos",
      imgDown: "Imagen no disponible por el momento",
      imgSource: "Ver en la fuente",
    },
  };
  const T = STRINGS[LANG];

  // Links like /#radar: alerts and forecasts load after the jump and push the page down,
  // so land on the section again, unless the visitor has already started moving around.
  let moved = false;
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((e) => window.addEventListener(e, () => { moved = true; }, { passive: true, once: true }));
  function settleHash() {
    if (moved || performance.now() > 15000 || location.hash.length < 2) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView({ behavior: "instant" });
  }

  // Forecast data from the National Weather Service. If api.weather.gov can't be reached directly, ask for the
  // same answer by way of this site (/nws/ in _redirects). Search engines always need that second route: its
  // robots.txt turns them away, and without it they would only see "The forecast is unavailable".
  async function getNws(url, { rounds = 2, ms = 12000 } = {}) {
    const m = String(url).match(/^https:\/\/api\.weather\.gov\/(points\/[^/?]+|gridpoints\/(?:BRO|SJU)\/[^/?]+\/forecast)$/);
    const routes = m ? [url, `/nws/${Math.floor(Date.now() / 36e5)}/${m[1]}`] : [url]; // the hour keeps an old copy from being reused
    let problem;
    for (let round = 0; round < rounds; round++) {
      if (round) await new Promise((ok) => setTimeout(ok, 2500));
      for (const route of routes) {
        const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
        try {
          const r = await fetch(route, { headers: { Accept: "application/geo+json" }, signal: stop.signal });
          if (!r.ok) throw Error("NWS " + r.status);
          return await r.json();
        } catch (e) { problem = e; } finally { clearTimeout(timer); }
      }
    }
    throw problem;
  }

  // "Share on WhatsApp" button. The message is written at the moment of the tap, so it is always current.
  const SITE = LANG === "es" ? "https://marcelowx.com/es/" : "https://marcelowx.com/";
  function whatsappButton(label, message) {
    const a = document.createElement("a");
    a.className = "wa-share";
    a.target = "_blank"; a.rel = "noopener";
    a.href = "https://wa.me/?text=" + encodeURIComponent(SITE);
    a.textContent = LANG === "es" ? "📲 Compartir en WhatsApp" : "📲 Share on WhatsApp";
    a.setAttribute("aria-label", `${a.textContent.slice(3)}: ${label}`);
    a.addEventListener("click", () => { a.href = "https://wa.me/?text=" + encodeURIComponent(message()); });
    return a;
  }

  // NWS sends sky conditions in English; translate the common ones on the Spanish page.
  const CONDITIONS_ES = {
    "clear": "Despejado", "fair": "Despejado", "mostly clear": "Mayormente despejado",
    "partly cloudy": "Parcialmente nublado", "mostly cloudy": "Mayormente nublado",
    "cloudy": "Nublado", "overcast": "Cubierto", "sunny": "Soleado",
    "mostly sunny": "Mayormente soleado", "partly sunny": "Parcialmente soleado",
    "fog": "Niebla", "fog/mist": "Niebla", "mist": "Neblina", "haze": "Bruma", "smoke": "Humo",
    "light rain": "Lluvia ligera", "rain": "Lluvia", "heavy rain": "Lluvia intensa",
    "light drizzle": "Llovizna ligera", "drizzle": "Llovizna", "showers": "Aguaceros",
    "light showers": "Aguaceros ligeros", "showers in vicinity": "Aguaceros cercanos",
    "thunderstorm": "Tormenta eléctrica", "thunderstorms": "Tormentas eléctricas",
    "thunderstorm in vicinity": "Tormenta cercana", "light rain and fog/mist": "Lluvia ligera y niebla",
    "windy": "Ventoso", "breezy": "Con brisa",
  };

  function translateCondition(text) {
    if (LANG !== "es" || !text) return text;
    let base = text.trim();
    let suffix = "";
    const m = base.match(/^(.*) and (Breezy|Windy)$/i);
    if (m) {
      base = m[1];
      suffix = m[2].toLowerCase() === "windy" ? " y ventoso" : " con brisa";
    }
    const es = CONDITIONS_ES[base.toLowerCase()];
    return es ? es + suffix : text;
  }

  /* ---------- Site menu: drop-downs on computers, one Menu button on phones ---------- */
  (() => {
    const nav = document.querySelector(".site-nav");
    if (!nav) return;
    const toggle = nav.querySelector(".nav-toggle");
    const groups = [...nav.querySelectorAll("details")];
    const phone = window.matchMedia("(max-width: 760px)");
    function setMenu(open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    }
    function fit() { // phones show every group open; computers start closed
      setMenu(false);
      groups.forEach((g) => { g.open = phone.matches; g.querySelector("summary").tabIndex = phone.matches ? -1 : 0; });
    }
    const closeGroups = (except) => { if (!phone.matches) groups.forEach((g) => { if (g !== except) g.open = false; }); };
    fit();
    phone.addEventListener("change", fit);
    toggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
    groups.forEach((g) => g.addEventListener("toggle", () => { if (g.open) closeGroups(g); }));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) { setMenu(false); closeGroups(); } });
    document.addEventListener("click", (e) => { if (!nav.contains(e.target)) { setMenu(false); closeGroups(); } });
    nav.addEventListener("focusout", (e) => { if (e.relatedTarget && !nav.contains(e.relatedTarget)) { setMenu(false); closeGroups(); } });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const open = !phone.matches && groups.find((g) => g.open);
      if (open) { closeGroups(); open.querySelector("summary").focus(); }
      else if (nav.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
    });
  })();

  /* ---------- Live NWS alerts: thin line on every page, full list in #alerts on the home pages ----------
     Reads active alerts for the Valley and Puerto Rico from api.weather.gov.
     Rules: red is only for warnings and evacuation-type messages; "No active alerts" is shown
     only after the NWS answered; if a check fails the page says so and links to the NWS.
     Alert names, places and times are translated from the fixed tables below. */
  (() => {
    if (!window.fetch) return;
    const ES = LANG === "es";
    const REFRESH_MS = 2 * 60 * 1000;
    const KEEP_MS = 10 * 60 * 1000; // after a failed check, trust the last good answer this long

    // NWS forecast zones and counties for the Valley (names per api.weather.gov/zones)
    const PLACES = {
      TXZ252: ["Starr County", "condado Starr"], TXC427: ["Starr County", "condado Starr"],
      TXZ253: ["Southern Hidalgo County", "sur del condado Hidalgo"],
      TXZ353: ["Northern Hidalgo County", "norte del condado Hidalgo"],
      TXC215: ["Hidalgo County", "condado Hidalgo"],
      TXZ254: ["Inland Willacy County", "interior del condado Willacy"],
      TXZ354: ["Coastal Willacy County", "costa del condado Willacy"],
      TXZ454: ["Willacy County barrier island", "isla barrera del condado Willacy"],
      TXC489: ["Willacy County", "condado Willacy"],
      TXZ255: ["Inland Cameron County", "interior del condado Cameron"],
      TXZ355: ["Coastal Cameron County", "costa del condado Cameron"],
      TXZ455: ["Cameron County barrier island", "isla barrera del condado Cameron"],
      TXC061: ["Cameron County", "condado Cameron"],
      PRZ001: ["San Juan and vicinity", "San Juan y áreas cercanas"],
      PRZ002: ["Northeast", "noreste"], PRZ003: ["Southeast", "sureste"],
      PRZ004: ["Eastern interior", "interior este"], PRZ005: ["North central", "norte central"],
      PRZ006: ["Central interior", "interior central"],
      PRZ007: ["Ponce and vicinity", "Ponce y áreas cercanas"],
      PRZ008: ["Northwest", "noroeste"], PRZ009: ["Western interior", "interior oeste"],
      PRZ010: ["Mayagüez and vicinity", "Mayagüez y áreas cercanas"],
      PRZ011: ["Southwest", "suroeste"], PRZ012: ["Culebra", "Culebra"], PRZ013: ["Vieques", "Vieques"],
    };

    const REGIONS = [
      { id: "rgv", name: ES ? "Valle del Río Grande" : "Rio Grande Valley", tz: "America/Chicago", link: "https://www.weather.gov/bro/",
        query: "zone=" + Object.keys(PLACES).filter((k) => k.startsWith("TX")).join(",") },
      { id: "pr", name: "Puerto Rico", tz: "America/Puerto_Rico", link: "https://www.weather.gov/sju/", query: "area=PR" },
    ];

    // Aviso = Warning, Vigilancia = Watch, Advertencia = Advisory
    const EVENTS_ES = {
      "Tornado Warning": "Aviso de tornado", "Tornado Watch": "Vigilancia de tornado",
      "Severe Thunderstorm Warning": "Aviso de tormenta eléctrica severa", "Severe Thunderstorm Watch": "Vigilancia de tormenta eléctrica severa",
      "Flash Flood Warning": "Aviso de inundaciones repentinas", "Flash Flood Watch": "Vigilancia de inundaciones repentinas",
      "Flood Warning": "Aviso de inundaciones", "Flood Watch": "Vigilancia de inundaciones", "Flood Advisory": "Advertencia de inundaciones",
      "Coastal Flood Warning": "Aviso de inundaciones costeras", "Coastal Flood Watch": "Vigilancia de inundaciones costeras",
      "Coastal Flood Advisory": "Advertencia de inundaciones costeras",
      "Hurricane Warning": "Aviso de huracán", "Hurricane Watch": "Vigilancia de huracán",
      "Tropical Storm Warning": "Aviso de tormenta tropical", "Tropical Storm Watch": "Vigilancia de tormenta tropical",
      "Storm Surge Warning": "Aviso de marejada ciclónica", "Storm Surge Watch": "Vigilancia de marejada ciclónica",
      "Extreme Wind Warning": "Aviso de vientos extremos", "Tsunami Warning": "Aviso de tsunami",
      "Tsunami Watch": "Vigilancia de tsunami", "Tsunami Advisory": "Advertencia de tsunami",
      "High Surf Warning": "Aviso de oleaje fuerte", "High Surf Advisory": "Advertencia de oleaje fuerte",
      "Rip Current Statement": "Riesgo alto de corrientes marinas",
      "Extreme Heat Warning": "Aviso de calor extremo", "Extreme Heat Watch": "Vigilancia de calor extremo", "Heat Advisory": "Advertencia de calor",
      "High Wind Warning": "Aviso de vientos fuertes", "High Wind Watch": "Vigilancia de vientos fuertes", "Wind Advisory": "Advertencia de viento",
      "Dense Fog Advisory": "Advertencia de niebla densa", "Red Flag Warning": "Aviso de bandera roja (peligro de incendios)",
      "Fire Weather Watch": "Vigilancia de condiciones para incendios",
      "Freeze Warning": "Aviso de congelación", "Freeze Watch": "Vigilancia de congelación", "Frost Advisory": "Advertencia de escarcha",
      "Extreme Cold Warning": "Aviso de frío extremo", "Extreme Cold Watch": "Vigilancia de frío extremo", "Cold Weather Advisory": "Advertencia de frío",
      "Winter Storm Warning": "Aviso de tormenta invernal", "Winter Storm Watch": "Vigilancia de tormenta invernal",
      "Winter Weather Advisory": "Advertencia de tiempo invernal", "Ice Storm Warning": "Aviso de tormenta de hielo",
      "Special Weather Statement": "Informe especial del tiempo",
    };

    // Short safety lines, shown only for these alerts
    const ACTIONS = {
      "Tornado Warning": ["Take shelter now in an interior room on the lowest floor, away from windows.", "Refúgiate ahora en un cuarto interior del piso más bajo, lejos de las ventanas."],
      "Severe Thunderstorm Warning": ["Go indoors and stay away from windows.", "Entra a un lugar seguro y aléjate de las ventanas."],
      "Flash Flood Warning": ["Move to higher ground now. Do not drive through flooded roads.", "Muévete a un lugar más alto ahora. No conduzcas por carreteras inundadas."],
      "Rip Current Statement": ["Stay out of the water at the affected beaches.", "No entres al agua en las playas afectadas."],
    };

    const W = ES ? {
      label: "Alertas del tiempo", checking: "Verificando las alertas del Servicio Nacional de Meteorología…",
      none: "No hay alertas activas", allClear: "Sin alertas: Valle y Puerto Rico", checked: (t) => `Fuente: Servicio Nacional de Meteorología. Verificado ${t}.`, more: "Detalles oficiales del NWS (en inglés)",
      down: "No se pudieron verificar las alertas", downNote: "Puede haber alertas activas. Consulta directamente al NWS.",
      partsOf: "Partes de: ", further: "Hasta nuevo aviso", from: "Desde", until: "Hasta",
      count: (n) => (n === 1 ? "1 alerta" : `${n} alertas`), plus: (n) => `y ${n} más`, notChecked: "sin verificar", latest: "Alertas al momento, con MarceloWXTV",
    } : {
      label: "Weather alerts", checking: "Checking National Weather Service alerts…",
      none: "No active alerts", allClear: "No active alerts: Valley & Puerto Rico", checked: (t) => `Source: National Weather Service. Checked ${t}.`, more: "Official NWS details",
      down: "Alerts could not be checked", downNote: "There may be active alerts. Check the NWS directly.",
      partsOf: "Parts of: ", further: "Until further notice", from: "From", until: "Until",
      count: (n) => (n === 1 ? "1 alert" : `${n} alerts`), plus: (n) => `+${n} more`, notChecked: "not checked", latest: "Latest alerts from MarceloWXTV",
    };

    const isRed = (event) => /\bWarning$/i.test(event) || /^(Evacuation Immediate|Civil Emergency Message|Local Area Emergency)$/i.test(event);
    const rank = (event) => (/^(Tornado|Extreme Wind|Flash Flood|Tsunami|Hurricane|Storm Surge) Warning$/i.test(event) ? 0 : isRed(event) ? 1 : /\bWatch$/i.test(event) ? 2 : 3);

    function clock(date, tz) {
      const time = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(date).replace(/\s/g, " ");
      const zone = tz === "America/Puerto_Rico" ? "AST"
        : new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(date).find((p) => p.type === "timeZoneName").value;
      return `${ES ? time.replace("AM", "a.m.").replace("PM", "p.m.") : time} ${zone}`;
    }

    // Always name the day: Puerto Rico is ahead of the Valley, so "6 PM" alone can mislead near midnight
    function moment(word, date, tz, dated) {
      const time = clock(date, tz);
      const far = dated || date - Date.now() > 6 * 864e5;
      const name = new Intl.DateTimeFormat(T.locale, { timeZone: tz, weekday: "long", ...(far ? { month: "long", day: "numeric" } : {}) }).format(date);
      return ES ? `${word} el ${name}, ${time}` : `${word} ${name}, ${time}`;
    }

    // Is there an end time? "ends" first; an open-ended NWS code means "until further notice".
    function endOf(p) {
      if (p.ends) return Date.parse(p.ends);
      const vtec = ((p.parameters && p.parameters.VTEC) || [])[0] || "";
      if (/-000000T0000Z\/?$/.test(vtec)) return null;
      return p.expires ? Date.parse(p.expires) : null;
    }

    function placesOf(p, region) {
      const codes = (p.geocode && p.geocode.UGC) || [];
      const names = codes.filter((c) => PLACES[c]).map((c) => PLACES[c][ES ? 1 : 0]);
      if (region.id === "pr") {
        // Municipality alerts read "Caguas, PR; Cayey, PR"
        (p.areaDesc || "").split(";").forEach((s) => { const m = s.trim().match(/^(.+), PR$/); if (m) names.push(m[1]); });
      }
      return [...new Set(names)];
    }

    // One card per alert type; areas that share the same times share a line.
    function group(features, region) {
      const cards = new Map();
      features.forEach((f) => {
        const p = f && f.properties;
        if (!p || !p.event || p.status !== "Actual" || p.messageType === "Cancel" || /\bTest\b/i.test(p.event)) return;
        const end = endOf(p);
        if (end !== null && end <= Date.now()) return;
        const start = Date.parse(p.onset || p.effective) || 0;
        const later = start > Date.now() ? start : 0;
        const card = cards.get(p.event) || { event: p.event, rows: new Map() };
        const key = `${later}|${end}|${f.geometry ? 1 : 0}`;
        const row = card.rows.get(key) || { later, end, part: !!f.geometry, places: [] };
        placesOf(p, region).forEach((n) => { if (!row.places.includes(n)) row.places.push(n); });
        card.rows.set(key, row);
        cards.set(p.event, card);
      });
      return [...cards.values()].sort((a, b) => rank(a.event) - rank(b.event));
    }

    function when(row, tz, dated) {
      const until = row.end === null ? W.further : moment(W.until, new Date(row.end), tz, dated);
      return row.later ? `${moment(W.from, new Date(row.later), tz, dated)}. ${until}` : until;
    }
    function where(row) {
      const places = (row.part ? W.partsOf : "") + row.places.join(", ");
      return row.places.length ? places.charAt(0).toUpperCase() + places.slice(1) : "";
    }

    // WhatsApp text for one alert. Full dates and the time it was checked, because messages get forwarded for days.
    function shareText(c) {
      const tz = c.region.tz, at = new Date(state[c.region.id].at);
      const day = new Intl.DateTimeFormat(T.locale, { timeZone: tz, month: "long", day: "numeric" }).format(at);
      const lines = [`⚠️ *${eventName(c.event)}: ${c.region.name}*`];
      if (ACTIONS[c.event]) lines.push(ACTIONS[c.event][ES ? 1 : 0]);
      [...c.rows.values()].forEach((row) => lines.push([where(row), `*${when(row, tz, true)}*`].filter(Boolean).join("\n")));
      lines.push(W.checked(`${day}, ${clock(at, tz)}`), `${W.latest}: ${SITE}#alerts`);
      return lines.join("\n\n");
    }

    function el(tag, cls, text) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    }
    function officialLink(region) {
      const a = el("a", "", W.more);
      a.href = region.link; a.target = "_blank"; a.rel = "noopener";
      a.setAttribute("aria-label", `${W.more}: ${region.name}`);
      return a;
    }

    // One thin line on top of every page; the full alerts live in the home page's #alerts section
    const strip = el("a", "wx-strip", W.checking);
    strip.href = document.getElementById("alerts") ? "#alerts" : ES ? "/es/#alerts" : "/#alerts";
    const bar = el("div");
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", W.label);
    bar.setAttribute("aria-live", "polite");
    bar.setAttribute("data-nosnippet", ""); // about right now: never quoted in search results
    bar.append(strip);
    const skip = document.querySelector(".skip-link");
    if (skip) skip.after(bar); else document.body.prepend(bar);
    const list = document.getElementById("wx-alerts-list");
    const stamp = document.getElementById("wx-alerts-stamp");

    const both = REGIONS.map((r) => r.name).join(ES ? " y " : " and ");
    const state = {}; // region id -> { features, at }
    let lastDrawn = "";
    const eventName = (event) => (ES && EVENTS_ES[event]) || event;

    function drawStrip(cards, down) {
      const red = cards.filter((c) => isRed(c.event));
      let text;
      if (red.length) {
        text = `${eventName(red[0].event)}: ${red[0].region.name}` + (cards.length > 1 ? ` (${W.plus(cards.length - 1)})` : "");
      } else {
        const parts = [];
        if (cards.length) parts.push(`${W.count(cards.length)}: ${[...new Set(cards.map((c) => c.region.name))].join(ES ? " y " : " and ")}`);
        if (down.length === REGIONS.length) parts.push(W.down);
        else if (down.length) parts.push(`${down[0].name}: ${W.notChecked}`);
        text = parts.join(" · ") || W.allClear;
      }
      const clear = !cards.length && !down.length;
      strip.className = "wx-strip" + (red.length ? " is-warning" : clear ? "" : " is-active");
      if (!clear) text += " →";
      if (strip.textContent !== text) strip.textContent = text;
    }

    function draw() {
      const cards = [], quiet = [], down = [];
      REGIONS.forEach((region) => {
        const s = state[region.id];
        if (!s || Date.now() - s.at > KEEP_MS) { down.push(region); return; }
        const found = group(s.features, region);
        if (!found.length) quiet.push(region);
        found.forEach((c) => cards.push({ ...c, region }));
      });
      cards.sort((a, b) => rank(a.event) - rank(b.event));
      drawStrip(cards, down);
      if (!list) return;

      const holder = el("div");
      (down.length === REGIONS.length ? [{ name: both, link: "https://www.weather.gov/alerts" }] : down).forEach((region) => {
        const d = el("div", "wx-alert");
        d.append(el("p", "wx-alert-region", region.name), el("h3", "", W.down), el("p", "", W.downNote), officialLink(region));
        holder.append(d);
      });
      cards.forEach((c) => {
        const d = el("div", "wx-alert" + (isRed(c.event) ? " wx-alert-warning" : ""));
        const title = el("h3", "", eventName(c.event));
        if (ES && !EVENTS_ES[c.event]) title.lang = "en";
        d.append(el("p", "wx-alert-region", c.region.name), title);
        if (ACTIONS[c.event]) d.append(el("p", "", ACTIONS[c.event][ES ? 1 : 0]));
        [...c.rows.values()].forEach((row) => {
          const line = el("p", "wx-alert-row");
          if (row.places.length) line.append(where(row), el("br"));
          line.append(el("strong", "", when(row, c.region.tz)));
          d.append(line);
        });
        const foot = el("div", "wx-alert-foot");
        foot.append(officialLink(c.region), whatsappButton(`${eventName(c.event)}, ${c.region.name}`, () => shareText(c)));
        d.append(foot);
        holder.append(d);
      });
      if (quiet.length) holder.append(el("p", "wx-alerts-quiet", `${quiet.length === REGIONS.length ? both : quiet[0].name}: ${W.none.toLowerCase()}.`));
      if (holder.innerHTML !== lastDrawn) { lastDrawn = holder.innerHTML; list.replaceChildren(...holder.childNodes); }

      const times = REGIONS.filter((r) => !down.includes(r)).map((r) => state[r.id].at);
      if (stamp) stamp.textContent = times.length ? W.checked(clock(new Date(Math.min(...times)), "America/Chicago")) : "";
    }

    async function load(region) {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 12000);
      try {
        const r = await fetch(`https://api.weather.gov/alerts/active?status=actual&${region.query}`, { headers: { Accept: "application/geo+json" }, cache: "no-store", signal: stop.signal });
        if (!r.ok) throw Error("NWS " + r.status);
        const data = await r.json();
        if (!Array.isArray(data.features)) throw Error("Unexpected NWS answer");
        state[region.id] = { features: data.features, at: Date.now() };
      } finally { clearTimeout(timer); }
    }

    let busy = false, lastTry = 0;
    async function refresh() {
      if (busy) return;
      busy = true; lastTry = Date.now();
      await Promise.all(REGIONS.map((region) => load(region)
        .catch(() => new Promise((ok) => setTimeout(ok, 3000)).then(() => load(region)))
        .catch((e) => console.warn("Alerts:", region.id, e))));
      busy = false;
      draw();
      settleHash();
    }
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      if (Object.keys(state).length) draw(); // drop anything that expired while the tab was hidden
      if (Date.now() - lastTry > 60 * 1000) refresh();
    });
  })();

  /* ---------- 7-day forecast (National Weather Service), one card per region ----------
     Each day shows that morning's low and that afternoon's high, so "Thursday" means
     Thursday's sunrise low, not Thursday night's. */
  (() => {
    const cards = document.querySelectorAll("[data-forecast]");
    if (!cards.length || !window.fetch) return;
    const ES = LANG === "es";
    const L = ES
      ? { title: "Pronóstico de 7 días", full: "Pronóstico completo, con MarceloWXTV", loading: "Cargando el pronóstico…", low: "Mín.", high: "Máx.", rain: "Lluvia", down: "El pronóstico no está disponible por el momento.", link: "Verlo en weather.gov", src: (t) => `Pronóstico de los próximos 7 días. Actualizado ${t}`.replace(/\.?$/, ".") }
      : { title: "7-day forecast", full: "Full forecast from MarceloWXTV", loading: "Loading the forecast…", low: "Low", high: "High", rain: "Rain", down: "The forecast is unavailable right now.", link: "See it at weather.gov", src: (t) => `Forecast for the next 7 days. Updated ${t}.` };

    // NWS icon codes -> [emoji, English, Spanish]
    const SKY = {
      skc: ["☀️", "Sunny", "Soleado"], few: ["☀️", "Sunny", "Soleado"],
      sct: ["🌤️", "Mostly sunny", "Mayormente soleado"], bkn: ["🌥️", "Mostly cloudy", "Mayormente nublado"],
      ovc: ["☁️", "Cloudy", "Nublado"], fog: ["🌫️", "Some fog", "Algo de niebla"],
      hot: ["🥵", "Hot", "Caluroso"], cold: ["🥶", "Cold", "Frío"], haze: ["🌫️", "Hazy", "Brumoso"],
      dust: ["🌫️", "Dusty", "Polvo en el aire"], smoke: ["🌫️", "Smoky", "Humo"],
      rain: ["🌧️", "Rain", "Lluvia"], rain_showers: ["🌦️", "Showers", "Aguaceros"], rain_showers_hi: ["🌦️", "Showers", "Aguaceros"],
      tsra: ["⛈️", "Showers, storms", "Aguaceros y tronadas"], tsra_sct: ["⛈️", "Showers, storms", "Aguaceros y tronadas"], tsra_hi: ["⛈️", "Showers, storms", "Aguaceros y tronadas"],
      tropical_storm: ["🌀", "Tropical storm", "Tormenta tropical"], hurricane: ["🌀", "Hurricane", "Huracán"],
      snow: ["🌨️", "Snow", "Nieve"], sleet: ["🌨️", "Sleet", "Aguanieve"], fzra: ["🌧️", "Freezing rain", "Lluvia helada"], rain_snow: ["🌨️", "Rain and snow", "Lluvia y nieve"],
    };
    const WET = /^(rain|tsra|tropical|hurricane|snow|sleet|fzra)/;

    function sky(period) {
      const path = (period.icon || "").split("?")[0].split("/").slice(6); // after /icons/land/day/
      const codes = path.map((c) => c.split(",")[0]);
      const code = codes.find((c) => /^(hurricane|tropical)/.test(c)) || codes.find((c) => /^tsra/.test(c)) || codes.find((c) => WET.test(c)) || codes.find((c) => c !== "fog") || codes[0] || "";
      const windy = code.startsWith("wind_");
      const s = SKY[windy ? code.slice(5) : code];
      if (!s) return ["🌡️", period.shortForecast || ""];
      const pop = (period.probabilityOfPrecipitation && period.probabilityOfPrecipitation.value) || 0;
      if (/^rain_showers/.test(code) && pop <= 20) return ["🌦️", ES ? "Aguaceros aislados" : "Isolated showers"];
      return windy ? ["💨", ES ? "Ventoso" : "Windy"] : [s[0], s[ES ? 2 : 1]];
    }

    const dayKey = (iso) => iso.slice(0, 10); // local date in the forecast's own time zone

    function sevenDays(periods) {
      const lows = {};
      periods.forEach((p) => { if (!p.isDaytime) lows[dayKey(p.endTime)] = p.temperature; });
      return periods.filter((p) => p.isDaytime).slice(0, 7).map((p) => ({
        key: dayKey(p.startTime), high: p.temperature, low: lows[dayKey(p.startTime)],
        rain: Math.round((p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0), sky: sky(p),
      }));
    }

    function el(tag, cls, text) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    }

    // Marcelo's take disappears by itself after its last day (data-until), so an old one never looks current
    document.querySelectorAll("[data-until]").forEach((note) => {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
      if (today > note.dataset.until) note.hidden = true;
    });

    cards.forEach((card) => {
      const select = card.querySelector("select");
      const body = card.querySelector(".fc-days");
      const stamp = card.querySelector(".fc-stamp");
      const tz = card.dataset.tz;
      const good = {}; // city -> last good drawing time
      let turn = 0;
      let shown = null; // { city, days } now on screen

      // WhatsApp: Marcelo's take while it is current, otherwise the seven days for the chosen city
      const heading = card.querySelector("h2, h3"), region = heading.dataset.name || heading.textContent;
      const take = card.querySelector(".fc-take");
      const takeText = () => (take && !take.hidden ? [...take.querySelectorAll("p")].map((p) => p.textContent.trim()) : []);
      const share = whatsappButton(`${L.title}, ${region}`, () => {
        const lines = [`📅 *${L.title}: ${region}*`], words = takeText();
        if (words.length) lines.push(...words);
        else if (shown) {
          lines.push(shown.city + "\n" + shown.days.map((d) => {
            const date = new Intl.DateTimeFormat(T.locale, { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(d.key + "T12:00:00Z"));
            return `${d.sky[0]} ${date.charAt(0).toUpperCase() + date.slice(1)}: ${d.low === undefined ? "" : d.low + "° / "}${d.high}°${d.rain >= 10 ? `, ${L.rain.toLowerCase()} ${d.rain}%` : ""}`;
          }).join("\n"));
        }
        lines.push(`${L.full}: ${new URL(card.dataset.page, SITE)}`);
        return lines.join("\n\n");
      });
      card.append(share);
      const showShare = () => { share.hidden = !shown && !takeText().length; };

      function draw(data) {
        const days = sevenDays(data.properties.periods);
        if (!days.length) throw Error("No forecast days");
        shown = { city: select.selectedOptions[0].textContent, days };
        const rows = days.map((d) => {
          const li = el("li", "fc-day");
          const date = new Date(d.key + "T12:00:00Z");
          const name = new Intl.DateTimeFormat(T.locale, { timeZone: "UTC", weekday: "short" }).format(date).replace(".", "");
          const when = el("span", "fc-date", name.charAt(0).toUpperCase() + name.slice(1));
          when.append(" ", el("small", "", new Intl.DateTimeFormat(T.locale, { timeZone: "UTC", month: "numeric", day: "numeric" }).format(date)));
          const icon = el("span", "fc-icon", d.sky[0]);
          icon.setAttribute("aria-hidden", "true");
          const text = el("span", "fc-sky", d.sky[1]);
          if (d.rain >= 10) text.append(el("small", "", `${L.rain} ${d.rain}%`));
          const temps = el("span", "fc-temps");
          const low = el("span", "fc-low", d.low === undefined ? "–" : `${d.low}°`);
          const high = el("strong", "fc-high", `${d.high}°`);
          low.setAttribute("aria-label", `${L.low} ${low.textContent}`);
          high.setAttribute("aria-label", `${L.high} ${high.textContent}`);
          low.setAttribute("role", "text"); high.setAttribute("role", "text");
          temps.append(low, high);
          li.append(when, icon, text, temps);
          return li;
        });
        body.replaceChildren(...rows);
        const updated = new Intl.DateTimeFormat(T.locale, { timeZone: tz, weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(data.properties.updateTime || data.properties.generatedAt));
        stamp.textContent = L.src(updated);
      }

      async function load() {
        const mine = ++turn, spot = select.value;
        if (!good[spot]) { shown = null; body.replaceChildren(el("li", "fc-note", L.loading)); }
        showShare();
        try {
          const point = await getNws(`https://api.weather.gov/points/${spot}`);
          const data = await getNws(point.properties.forecast);
          if (mine !== turn) return;
          draw(data);
          good[spot] = Date.now();
        } catch (e) {
          console.warn("Forecast:", spot, e);
          if (mine !== turn || (good[spot] && Date.now() - good[spot] < 6 * 36e5)) return; // keep a recent one
          const li = el("li", "fc-note", L.down + " ");
          const a = el("a", "", L.link);
          a.href = `https://forecast.weather.gov/MapClick.php?lat=${spot.split(",")[0]}&lon=${spot.split(",")[1]}`;
          a.target = "_blank"; a.rel = "noopener";
          li.append(a);
          body.replaceChildren(li);
          stamp.textContent = "";
          shown = null;
        }
        showShare();
        settleHash();
      }
      select.addEventListener("change", () => { Object.keys(good).forEach((k) => delete good[k]); load(); });
      load();
      setInterval(() => { if (!document.hidden) load(); }, 30 * 60 * 1000);
    });

    // Forecast pages: mark the current month in the table of what's normal
    document.querySelectorAll(".fcp-normal").forEach((table) => {
      const month = new Intl.DateTimeFormat("en-US", { timeZone: table.dataset.tz, month: "numeric" }).format(new Date());
      const row = table.querySelector(`[data-month="${month}"]`);
      row.className = "is-now";
      row.querySelector("th").append(" ", el("small", "", ES ? "este mes" : "this month"));
    });

    // Phones: one area at a time (both show side by side on wide screens). Remembers the choice.
    const grid = document.querySelector(".fc-grid");
    const areaButtons = document.querySelectorAll(".fc-tabs button");
    function showArea(area) {
      if (!grid || !document.querySelector(`.fc-tabs [data-area="${area}"]`)) return;
      grid.dataset.show = area;
      areaButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.area === area)));
    }
    let savedArea = "";
    try { savedArea = localStorage.getItem("mwx-forecast-area") || ""; } catch (_) { /* storage blocked */ }
    if (savedArea === "rgv" || savedArea === "pr") showArea(savedArea);
    areaButtons.forEach((b) => b.addEventListener("click", () => {
      showArea(b.dataset.area);
      try { localStorage.setItem("mwx-forecast-area", b.dataset.area); } catch (_) { /* storage blocked */ }
    }));
  })();

  /* ---------- Emergency help page: area buttons on phones, and a WhatsApp list of the area's numbers ---------- */
  (() => {
    const root = document.getElementById("emergency-help");
    if (!root) return;
    const ES = LANG === "es";
    const grid = root.querySelector(".fc-grid");
    const buttons = root.querySelectorAll(".fc-tabs button");
    function show(area) {
      grid.dataset.show = area;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.area === area)));
    }
    let saved = "";
    try { saved = localStorage.getItem("mwx-forecast-area") || ""; } catch (_) { /* storage blocked */ }
    if (saved === "rgv" || saved === "pr") show(saved);
    buttons.forEach((b) => b.addEventListener("click", () => {
      show(b.dataset.area);
      try { localStorage.setItem("mwx-forecast-area", b.dataset.area); } catch (_) { /* storage blocked */ }
    }));

    const page = ES ? "https://marcelowx.com/es/emergencia/" : "https://marcelowx.com/emergency/";
    const checked = root.querySelector("time").textContent;
    grid.querySelectorAll(".fc-card").forEach((card) => {
      const area = card.querySelector("h2").textContent;
      const title = `${ES ? "Números de emergencia" : "Emergency numbers"}: ${area}`;
      card.append(whatsappButton(title, () => {
        const parts = [`🆘 *${title}*`, ES ? "Peligro de vida: *911*" : "Life in danger: *911*"];
        card.querySelectorAll("h3").forEach((h) => {
          const list = h.parentNode.querySelectorAll(".em-list")[[...card.querySelectorAll("h3")].indexOf(h)];
          const rows = [...list.querySelectorAll(".em-row")].map((r) => {
            const call = r.querySelector(".em-call");
            const link = r.querySelector(".em-links a");
            return `${r.querySelector(".em-name").textContent}: ${call ? call.textContent.replace(/^\D+/, "") : link ? link.href : ""}`;
          });
          parts.push(`*${h.textContent}*\n${rows.join("\n")}`);
        });
        parts.push(`${ES ? "Verificado el" : "Checked"} ${checked}. ${ES ? "Página completa" : "Full page"}: ${page}`);
        return parts.join("\n\n");
      }));
    });
  })();

  /* ---------- Temperature maps: the shared part of the national, Valley and Puerto Rico maps ----------
     One step ("now", or a high or low of a day) at a time; the numbers count and the colors fade.
     A "low" belongs to the morning it happens, like in the 7-day forecast. */
  const TempMaps = (() => {
    const ES = LANG === "es";
    const L = ES ? { now: "Ahora", live: "En vivo", high: "Máximas", low: "Mínimas", hi: "Máx.", lo: "Mín.", pause: "Pausar", play: "Reproducir", city: "Ciudad", down: "El mapa no está disponible por el momento.", link: "Ver weather.gov" }
      : { now: "Now", live: "Live", high: "Highs", low: "Lows", hi: "High", lo: "Low", pause: "Pause", play: "Play", city: "City", down: "The map is unavailable right now.", link: "See weather.gov" };
    const STEP_MS = 3800, KEEP_MS = 30 * 60 * 1000;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    const getJson = getNws;
    // The NWS grid point of a place, asked for once per visit
    const points = {};
    const point = (at) => (points[at] = points[at] || getJson(`https://api.weather.gov/points/${at}`).catch((e) => { delete points[at]; throw e; }));
    // NWS estimate for the current hour at one place
    async function thisHour(at) {
      const data = await getJson((await point(at)).properties.forecastHourly);
      const now = Date.now(), p = data.properties.periods.find((x) => Date.parse(x.startTime) <= now && now < Date.parse(x.endTime));
      if (!p || !Number.isFinite(p.temperature)) throw Error("No current hour");
      return p.temperature;
    }
    // Highs and lows for one place: { "2026-12-22|1": high, "2026-12-23|0": low, ... }
    async function forecast(at) {
      const data = await getJson((await point(at)).properties.forecast);
      const temps = {};
      data.properties.periods.slice(0, 9).forEach((p) => {
        if (Date.parse(p.endTime) <= Date.now() || !Number.isFinite(p.temperature)) return;
        temps[p.isDaytime ? p.startTime.slice(0, 10) + "|1" : p.endTime.slice(0, 10) + "|0"] = p.temperature;
      });
      return temps;
    }
    async function pool(items, size, job) {
      const queue = items.slice();
      await Promise.all(Array.from({ length: size }, async () => { for (let x = queue.shift(); x; x = queue.shift()) { try { await job(x); } catch (e) { console.warn("Temperature map:", x.name || x, e); } } }));
    }
    const clock = (ms, tz) => {
      const t = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(ms).replace(/\s/g, " ");
      return (ES ? t.replace("AM", "a.m.").replace("PM", "p.m.") : t) + " " + new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(ms).find((p) => p.type === "timeZoneName").value;
    };

    // Fahrenheit -> color: violet and blue for cold, green in the middle, gold and red for hot
    const SCALE = [[-20, [124, 77, 255]], [5, [58, 84, 235]], [25, [30, 136, 229]], [38, [38, 185, 214]], [50, [52, 168, 120]], [62, [214, 178, 38]], [74, [240, 128, 28]], [86, [222, 32, 32]], [105, [128, 0, 16]]];
    function colorOf(f) {
      if (f <= SCALE[0][0]) return `rgb(${SCALE[0][1]})`;
      for (let i = 1; i < SCALE.length; i++) {
        const [t0, a] = SCALE[i - 1], [t1, b] = SCALE[i];
        if (f <= t1) return `rgb(${a.map((v, k) => Math.round(v + ((b[k] - v) * (f - t0)) / (t1 - t0)))})`;
      }
      return `rgb(${SCALE[SCALE.length - 1][1]})`;
    }

    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const dayName = (key, style) => cap(new Intl.DateTimeFormat(T.locale, { timeZone: "UTC", ...style }).format(new Date(key.slice(0, 10) + "T12:00:00Z")).replace(".", ""));
    const isHigh = (key) => key.endsWith("1");
    const top = (key) => (key === "now" ? L.now : `${dayName(key, { weekday: "short" })} ${Number(key.slice(8, 10))}`);
    const under = (key) => (key === "now" ? L.live : isHigh(key) ? L.hi : L.lo);

    // The moments that most places have, in order
    function commonKeys(sets) {
      const keys = [...new Set(sets.flatMap((t) => Object.keys(t)))].filter((k) => k !== "now").sort();
      return keys.filter((k) => sets.filter((t) => k in t).length >= sets.length * 0.75);
    }

    function view(root, { cities, fill, cityName, byDay = false, note = () => "" }) {
      const q = (sel) => root.querySelector(sel);
      const card = q(".us-card"), when = q(".us-when"), steps = q(".us-steps"), play = q(".us-play"), list = q(".us-list"), stamp = q(".us-stamp");
      const shapes = [...root.querySelectorAll(".us-map path")];
      let frames = [], now = 0, nowText = "", playing = !calm.matches, seen = false, timer = 0;
      q(".us-scale i").style.background = `linear-gradient(90deg, ${Array.from({ length: 21 }, (_, i) => colorOf(i * 5)).join(", ")})`;

      function setNumber(c, value) {
        cancelAnimationFrame(c.raf);
        c.box.classList.toggle("is-empty", value === undefined);
        if (value === undefined) { c.num.textContent = "–"; c.shown = undefined; return; }
        const from = c.shown, start = performance.now();
        c.shown = value;
        if (from === undefined || from === value || calm.matches) { c.num.textContent = value + "°"; return; }
        const tick = (t) => {
          const u = Math.min(1, Math.max(0, (t - start) / 700)), e = 1 - Math.pow(1 - u, 3);
          c.num.textContent = Math.round(from + (value - from) * e) + "°";
          if (u < 1) c.raf = requestAnimationFrame(tick);
        };
        c.raf = requestAnimationFrame(tick);
      }
      function show(i) {
        now = i;
        const key = frames[i];
        card.dataset.kind = key === "now" ? "now" : isHigh(key) ? "high" : "low";
        when.textContent = key === "now" ? `${L.now} · ${nowText}` : `${isHigh(key) ? L.high : L.low} · ${dayName(key, { weekday: "long", day: "numeric", month: "long" })}`;
        cities.forEach((c) => setNumber(c, c.temps ? c.temps[key] : undefined));
        shapes.forEach((p) => { const f = fill(p, key); p.style.fill = Number.isFinite(f) ? colorOf(f) : ""; });
        steps.querySelectorAll("button").forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
      }
      function schedule() {
        clearInterval(timer);
        steps.classList.toggle("is-playing", playing && seen && frames.length > 1);
        if (playing && seen && frames.length > 1) timer = setInterval(() => { if (!document.hidden) show((now + 1) % frames.length); }, STEP_MS);
        play.textContent = playing ? "❚❚" : "▶";
        play.setAttribute("aria-label", playing ? L.pause : L.play);
      }
      play.addEventListener("click", () => { playing = !playing; if (playing && frames.length) show((now + 1) % frames.length); schedule(); });
      if ("IntersectionObserver" in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; schedule(); }, { threshold: 0.3 }).observe(card);
      else seen = true;

      return {
        draw(keys, foot, nowLabel = "") {
          const old = frames[now];
          frames = keys; nowText = nowLabel;
          const days = [...new Set(frames.map((k) => k.slice(0, 10)))];
          if (byDay) steps.style.gridTemplateColumns = `repeat(${days.length}, 1fr)`;
          steps.replaceChildren(...frames.map((key, i) => {
            const b = document.createElement("button"), small = document.createElement("small");
            b.type = "button";
            small.textContent = under(key);
            b.append(top(key), small);
            b.addEventListener("click", () => { playing = false; show(i); schedule(); });
            if (byDay) { // "now" first, then one column per day: low on top, high below
              const day = key.slice(0, 10), pair = frames.filter((k) => k.slice(0, 10) === day).length > 1;
              b.style.gridColumn = key === "now" ? 1 : days.indexOf(day) + 1;
              b.style.gridRow = !pair ? "1 / span 2" : isHigh(key) ? 2 : 1;
            }
            return b;
          }));
          play.hidden = frames.length < 2;
          show(Math.max(0, frames.indexOf(old)));
          schedule();

          const table = document.createElement("table"), head = table.createTHead().insertRow(), body = table.createTBody();
          [cityName || L.city, ...frames.map((k) => (k === "now" ? L.now : `${top(k)} ${under(k)}`))].forEach((text) => { const th = document.createElement("th"); th.scope = "col"; th.textContent = text; head.append(th); });
          cities.filter((c) => c.temps).sort((a, b) => a.name.localeCompare(b.name)).forEach((c) => {
            const row = body.insertRow(), th = document.createElement("th");
            th.scope = "row"; th.textContent = c.label || c.name; row.append(th);
            frames.forEach((k) => {
              const td = row.insertCell();
              td.textContent = k in c.temps ? c.temps[k] + "°" : "–";
              if (k !== "now" && !isHigh(k)) td.className = "fc-low";
              if (k === "now" && note(c)) { const small = document.createElement("small"); small.textContent = note(c); td.append(small); }
            });
          });
          list.querySelector(".us-scroll").replaceChildren(table);
          list.hidden = false;
          stamp.textContent = foot;
        },
        fail(href = "https://www.weather.gov/") {
          clearInterval(timer); frames = [];
          steps.replaceChildren(); play.hidden = true; list.hidden = true;
          cities.forEach((c) => setNumber(c, undefined));
          shapes.forEach((p) => { p.style.fill = ""; });
          when.textContent = L.down;
          const a = document.createElement("a");
          a.href = href; a.textContent = L.link; a.target = "_blank"; a.rel = "noopener";
          stamp.replaceChildren(a);
        },
      };
    }
    // Run once when the visitor gets near the map
    function near(root, run) {
      if (!("IntersectionObserver" in window)) return run();
      new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); } }, { rootMargin: "900px" }).observe(root);
    }
    const readCities = (root) => [...root.querySelectorAll(".us-city")].map((box) => ({ box, num: box.querySelector("b"), name: box.querySelector(".us-name").textContent, at: box.dataset.at, temps: null }));
    return { ES, KEEP_MS, getJson, thisHour, forecast, pool, clock, commonKeys, view, near, readCities };
  })();

  /* ---------- National map: highs and lows for state capitals over the next two days (NWS) ---------- */
  (() => {
    const root = document.getElementById("national");
    if (!root || !window.fetch) return;
    const { ES, KEEP_MS } = TempMaps, STORE = "mwx-national-3";
    const card = root.querySelector(".us-card"), order = card.dataset.order.split(" ");
    const cities = TempMaps.readCities(root);
    cities.forEach((c) => { c.code = c.box.dataset.state; c.label = `${c.name}, ${c.code}`; });
    const view = TempMaps.view(root, { cities, cityName: "Capital", fill: (p, key) => (states[p.dataset.s] || {})[key] });
    let at = 0;

    // All 48 connected states in one official answer (NWS digital forecast), in the order of data-order
    const states = {}; // state code -> { "2026-12-22|1": high, "2026-12-23|0": low, ... }
    async function loadStates() {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
      try {
        const r = await fetch("/national-temps.xml", { signal: stop.signal });
        if (!r.ok) throw Error("NWS " + r.status);
        const doc = new DOMParser().parseFromString(await r.text(), "text/xml");
        const texts = (node, tag) => [...node.getElementsByTagName(tag)].map((n) => n.textContent.trim());
        const layouts = {};
        [...doc.getElementsByTagName("time-layout")].forEach((n) => { layouts[texts(n, "layout-key")[0]] = texts(n, "end-valid-time"); });
        const found = {};
        [...doc.getElementsByTagName("parameters")].forEach((node) => {
          const code = order[parseInt((node.getAttribute("applicable-location") || "").replace("point", ""), 10) - 1], temps = {};
          [...node.getElementsByTagName("temperature")].forEach((n) => {
            const ends = layouts[n.getAttribute("time-layout")] || [], day = n.getAttribute("type") === "maximum";
            texts(n, "value").forEach((v, i) => { if (v !== "" && ends[i] && Date.parse(ends[i]) > Date.now()) temps[ends[i].slice(0, 10) + (day ? "|1" : "|0")] = Number(v); });
          });
          if (code && Object.keys(temps).length) found[code] = temps;
        });
        if (Object.keys(found).length < order.length * 0.7) throw Error("Incomplete NWS answer");
        return found;
      } finally { clearTimeout(t); }
    }

    function draw() {
      const ready = cities.filter((c) => c.temps);
      const keys = TempMaps.commonKeys(ready.map((c) => c.temps));
      if (ready.length < cities.length / 2 || keys.length < 2) return view.fail();
      const t = TempMaps.clock(at, "America/Chicago");
      view.draw(keys.slice(0, 4), ES ? `Pronóstico de los próximos dos días. Verificado ${t}. Las mínimas son las de esa mañana.` : `Forecast for the next two days. Checked ${t}. Lows are for that morning.`);
      return true;
    }
    async function load() {
      const use = (found) => { Object.assign(states, found); cities.forEach((c) => { c.temps = states[c.code] || null; }); };
      try {
        const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
        if (!at && saved && Date.now() - saved.at < KEEP_MS) { at = saved.at; use(saved.states); draw(); return; }
      } catch (_) { /* storage blocked */ }
      const fresh = {};
      const one = async (c) => { fresh[c.code] = await TempMaps.forecast(c.at); };
      const all = loadStates().catch(() => new Promise((ok) => setTimeout(ok, 2500)).then(loadStates)).then((f) => Object.assign(fresh, f)).catch((e) => console.warn("National map:", e));
      await Promise.all([all, TempMaps.pool(cities.filter((c) => !order.includes(c.code)), 2, one)]); // Alaska, Hawaii, Puerto Rico apart
      await TempMaps.pool(cities.filter((c) => !fresh[c.code]), 4, one); // the big request failed: ask for the cities shown, one by one
      if (Date.now() - at > 6 * 36e5) Object.keys(states).forEach((k) => delete states[k]);
      if (Object.keys(fresh).length) at = Date.now();
      use(fresh);
      if (draw()) try { sessionStorage.setItem(STORE, JSON.stringify({ at, states: fresh })); } catch (_) { /* storage blocked */ }
    }
    TempMaps.near(root, () => { load(); setInterval(() => { if (!document.hidden) load(); }, KEEP_MS); });
  })();

  /* ---------- Rio Grande Valley and Puerto Rico maps: temperatures now, then the highs and lows of three days ----------
     Now: NWS stations for the Valley, Open-Meteo estimates for Puerto Rico (NWS hourly forecast as the backup). Highs and lows: NWS, same as the 7-day forecast.
     Each county or town takes a color between those of the places around it. */
  (() => {
    if (!window.fetch) return;
    const { ES, KEEP_MS } = TempMaps;
    // Preferred stations for each city, nearest first. Rio Grande City has no NWS
    // airport station, so it uses La Puerta (FART2, ~9 km away) before falling back.
    const locations = [
      { slug: "rgc", lat: 26.3798, lon: -98.8203, stations: ["FART2", "KEBG", "KMFE"] },
      { slug: "mcallen", lat: 26.2034, lon: -98.2300, stations: ["KMFE", "KEBG", "KTXW"] },
      { slug: "weslaco", lat: 26.1595, lon: -97.9908, stations: ["KTXW", "KMFE", "KHRL"] },
      { slug: "harlingen", lat: 26.1906, lon: -97.6961, stations: ["KHRL", "KTXW", "KBRO"] },
      { slug: "brownsville", lat: 25.9017, lon: -97.4975, stations: ["KBRO", "KPIL", "KHRL"] },
      { slug: "spi", lat: 26.1118, lon: -97.1681, stations: ["KPIL", "KBRO"] },
    ];

    const apiHeaders = { Accept: "application/geo+json" };
    const MAX_AGE_MS = 2 * 60 * 60 * 1000; // ignore readings older than 2 hours

    async function readStation(stationId) {
      const response = await fetch(`https://api.weather.gov/stations/${stationId}/observations/latest`, { headers: apiHeaders, cache: "no-store" });
      if (!response.ok) return null;
      const observation = await response.json();
      const props = observation?.properties || {};
      const metricValue = props.temperature?.value;
      if (typeof metricValue !== "number") return null;
      if (props.timestamp && Date.now() - Date.parse(props.timestamp) > MAX_AGE_MS) return null;
      return { temperature: Math.round((metricValue * 9) / 5 + 32), condition: props.textDescription || "" };
    }

    async function nearbyStations(location) {
      const point = await fetch(`https://api.weather.gov/points/${location.lat},${location.lon}`, { headers: apiHeaders, cache: "no-store" });
      if (!point.ok) return [];
      const pointData = await point.json();
      const stations = await fetch(pointData.properties.observationStations, { headers: apiHeaders, cache: "no-store" });
      if (!stations.ok) return [];
      const stationData = await stations.json();
      return (stationData.features || []).map((f) => f?.properties?.stationIdentifier).filter(Boolean).slice(0, 4);
    }

    async function latestObservation(location) {
      for (const stationId of location.stations) {
        try {
          const reading = await readStation(stationId);
          if (reading) return reading;
        } catch (_) { /* Try the next station. */ }
      }
      // Last resort: ask the NWS which stations are nearby.
      for (const stationId of await nearbyStations(location).catch(() => [])) {
        if (location.stations.includes(stationId)) continue;
        try {
          const reading = await readStation(stationId);
          if (reading) return reading;
        } catch (_) { /* Try the next station. */ }
      }
      throw new Error("No observation available");
    }


    const nowReaders = {
      // place "lat,lon" -> { temperature, condition }
      async rgv() {
        const found = {};
        await TempMaps.pool(locations, 6, async (l) => { const o = await latestObservation(l); found[`${l.lat},${l.lon}`] = { t: o.temperature, note: translateCondition(o.condition) }; });
        return found;
      },
      async pr(places) {
        const u = new URL("https://api.open-meteo.com/v1/forecast"), found = {};
        u.search = new URLSearchParams({ latitude: places.map((p) => p.at.split(",")[0]).join(","), longitude: places.map((p) => p.at.split(",")[1]).join(","), current: "temperature_2m", temperature_unit: "fahrenheit", timezone: "America/Puerto_Rico" });
        try {
          const data = await TempMaps.getJson(u, { rounds: 1, ms: 6000 });
          if (!Array.isArray(data) || data.length !== places.length) throw Error("Missing readings");
          data.forEach((d, i) => { const v = d.current?.temperature_2m; if (Number.isFinite(v)) found[places[i].at] = { t: Math.round(v), note: "" }; });
          if (Object.keys(found).length === places.length) return found;
          throw Error("Missing readings");
        } catch (e) { console.warn("Open-Meteo is down, using the NWS hourly forecast:", e); }
        const backup = {}; // one source for the whole map, never a mix
        await TempMaps.pool(places, 5, async (p) => { backup[p.at] = { t: await TempMaps.thisHour(p.at), note: "" }; });
        Object.defineProperty(backup, "backup", { value: true });
        return backup;
      },
    };
    const AREAS = {
      rgv: { tz: "America/Chicago", every: 10, link: "https://www.weather.gov/bro/", now: ES ? "Ahora: estaciones del Servicio Nacional de Meteorología." : "Now: National Weather Service stations." },
      pr: { tz: "America/Puerto_Rico", every: 15, link: "https://www.weather.gov/sju/", now: ES ? "Ahora: temperaturas estimadas de Open-Meteo." : "Now: estimated temperatures from Open-Meteo.", backup: ES ? "Ahora: estimado del Servicio Nacional de Meteorología para esta hora." : "Now: National Weather Service estimate for this hour." },
    };

    document.querySelectorAll(".us-local").forEach((root) => {
      const id = root.dataset.map, area = AREAS[id], button = root.querySelector(".us-refresh"), STORE = "mwx-local-2-" + id;
      const cities = TempMaps.readCities(root);
      const places = cities.concat(root.dataset.extra.split(" ").map((at) => ({ at, name: at, temps: null }))); // extras only add color
      const between = (p, key) => {
        const [la, lo] = p.dataset.c.split(",").map(Number);
        let sum = 0, all = 0;
        places.forEach((c) => {
          if (!c.temps || !(key in c.temps)) return;
          const [y, x] = c.at.split(",").map(Number), w = 1 / Math.pow(Math.hypot(y - la, (x - lo) * 0.92) + 0.01, 3);
          sum += w * c.temps[key]; all += w;
        });
        return all ? sum / all : undefined;
      };
      const view = TempMaps.view(root, { cities, fill: between, byDay: true, note: (c) => c.note });
      let nowAt = 0, highsAt = 0, busy = false, again = 3, backup = false;

      function draw() {
        const next = TempMaps.commonKeys(places.filter((p) => p.temps && Object.keys(p.temps).some((k) => k !== "now")).map((p) => p.temps));
        const threeDays = [...new Set(next.map((k) => k.slice(0, 10)))].slice(0, 3);
        const keys = [...(cities.some((c) => c.temps && "now" in c.temps) ? ["now"] : []), ...next.filter((k) => threeDays.includes(k.slice(0, 10)))];
        if (!keys.length) return view.fail(area.link);
        const foot = [keys[0] === "now" ? (backup ? area.backup : area.now) : (ES ? "La temperatura de ahora no está disponible por el momento." : "Current temperatures are unavailable at the moment."), ES ? "Los colores entre ciudades son aproximados." : "Colors between cities are approximate.", keys.length > 1 ? (ES ? "Las mínimas son las de esa mañana." : "Lows are for that morning.") : ""];
        view.draw(keys, foot.filter(Boolean).join(" "), nowAt ? TempMaps.clock(nowAt, area.tz) : "");
      }
      async function loadNow() {
        try {
          const found = await nowReaders[id](places);
          if (!Object.keys(found).length) throw Error("No readings");
          nowAt = Date.now(); backup = Boolean(found.backup);
          places.forEach((p) => {
            const f = found[p.at];
            if (f) { p.temps = { ...p.temps, now: f.t }; p.note = f.note; p.nowAt = nowAt; }
          });
        } catch (e) {
          console.warn("Temperatures now:", id, e);
          if (again-- > 0) setTimeout(load, 65 * 1000);
        }
        places.forEach((p) => { if (p.temps && Date.now() - (p.nowAt || 0) > 36e5) { delete p.temps.now; p.note = ""; } }); // nothing older than an hour
      }
      async function loadHighs() {
        if (Date.now() - highsAt < KEEP_MS) return;
        const fresh = {};
        try {
          const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
          if (saved && Date.now() - saved.at < KEEP_MS) { Object.assign(fresh, saved.temps); highsAt = saved.at; }
        } catch (_) { /* storage blocked */ }
        if (!Object.keys(fresh).length) {
          await TempMaps.pool(places, 5, async (p) => { fresh[p.at] = await TempMaps.forecast(p.at); });
          if (Object.keys(fresh).length === places.length) {
            highsAt = Date.now();
            try { sessionStorage.setItem(STORE, JSON.stringify({ at: highsAt, temps: fresh })); } catch (_) { /* storage blocked */ }
          }
        }
        const today = new Intl.DateTimeFormat("en-CA", { timeZone: area.tz }).format(Date.now());
        places.forEach((p) => {
          const kept = fresh[p.at] || Object.fromEntries(Object.entries(p.temps || {}).filter(([k]) => k !== "now" && k.slice(0, 10) > today)), live = p.temps && p.temps.now;
          p.temps = { ...kept, ...(live === undefined || live === null ? {} : { now: live }) };
        });
      }
      async function load() {
        if (busy) return;
        busy = true; button.disabled = true;
        const first = loadNow().then(() => { if (nowAt) draw(); }); // the current temperatures don't wait for the rest
        await Promise.all([first, loadHighs()]);
        draw();
        busy = false; button.disabled = false; button.hidden = false;
      }
      button.addEventListener("click", load);
      TempMaps.near(root, () => { load(); setInterval(() => { if (!document.hidden) load(); }, area.every * 60 * 1000); });
    });
  })();

  /* ---------- Earthquakes around Puerto Rico (USGS catalog, fed by the Puerto Rico Seismic Network) ----------
     Magnitude 2+ in the last 7 days. If a check fails the page says so; it never claims "no earthquakes" then. */
  (() => {
    const root = document.getElementById("quakes");
    if (!root || !window.fetch) return;
    const ES = LANG === "es";
    const svg = root.querySelector(".eq-map svg"), geo = svg.dataset;
    const dots = root.querySelector(".eq-dots"), cards = root.querySelector(".eq-cards");
    const list = root.querySelector(".eq-list"), stamp = root.querySelector(".eq-stamp");
    const DAY = 864e5, KEEP_MS = 20 * 60 * 1000, TZ = "America/Puerto_Rico";
    const page = ES ? "https://marcelowx.com/es/temblores/" : "https://marcelowx.com/earthquakes/";
    const L = ES ? {
      loading: "Buscando los temblores más recientes…", last: "El más reciente", top: "El más fuerte en 7 días", both: "El más reciente y el más fuerte en 7 días",
      count: (d, w) => `${d === 0 ? "Ninguno" : d} en las últimas 24 horas · ${w} en 7 días`, depth: (k) => `${k} km de profundidad`,
      near: (c) => `Cerca de ${c}`, from: (n, dir, c) => `${n} km al ${dir} de ${c}`, dirs: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"],
      all: (n) => `Ver los ${n} temblores (magnitud 2 o más)`, big: "Ver solo magnitud 3 o más", none3: "Ninguno de magnitud 3 o más en los últimos 7 días.", none: "Ninguno de magnitud 2 o más en los últimos 7 días.",
      down: "No se pudieron cargar los temblores en este momento. Puede haber temblores recientes. Consulta la", prsn: "Red Sísmica de Puerto Rico",
      src: (t) => `Fuente: Servicio Geológico de Estados Unidos (USGS) y Red Sísmica de Puerto Rico. Verificado ${t}. Un temblor puede tardar varios minutos en aparecer, y su magnitud puede cambiar.`,
      ago: (n, u) => `hace ${n} ${u}`, now: "hace un momento", min: ["minuto", "minutos"], hr: ["hora", "horas"], mag: "Magnitud", share: "Temblor en Puerto Rico", more: "Mapa y temblores al momento, con MarceloWXTV", checked: "Verificado", detail: "Detalles del USGS",
    } : {
      loading: "Looking for the latest earthquakes…", last: "Most recent", top: "Strongest in 7 days", both: "Most recent and strongest in 7 days",
      count: (d, w) => `${d === 0 ? "None" : d} in the last 24 hours · ${w} in 7 days`, depth: (k) => `${k} km deep`,
      near: (c) => `Near ${c}`, from: (n, dir, c) => `${n} km ${dir} of ${c}`, dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
      all: (n) => `Show all ${n} earthquakes (magnitude 2 or higher)`, big: "Show only magnitude 3 or higher", none3: "None of magnitude 3 or higher in the last 7 days.", none: "None of magnitude 2 or higher in the last 7 days.",
      down: "Earthquakes could not be loaded right now. There may be recent earthquakes. Check the", prsn: "Puerto Rico Seismic Network",
      src: (t) => `Source: U.S. Geological Survey (USGS) and Puerto Rico Seismic Network. Checked ${t}. An earthquake can take several minutes to appear, and its magnitude can change.`,
      ago: (n, u) => `${n} ${u} ago`, now: "just now", min: ["minute", "minutes"], hr: ["hour", "hours"], mag: "Magnitude", share: "Earthquake in Puerto Rico", more: "Live map and earthquakes from MarceloWXTV", checked: "Checked", detail: "USGS details",
    };

    // Well-known places, so "27 km west of Ponce" instead of a small sector's name
    const PLACES = [["San Juan", 18.4655, -66.1057], ["Ponce", 18.0111, -66.6141], ["Mayagüez", 18.2011, -67.1396], ["Arecibo", 18.4724, -66.7157], ["Aguadilla", 18.4274, -67.1541],
      ["Guánica", 17.9716, -66.908], ["Guayanilla", 18.0191, -66.7918], ["Guayama", 17.9841, -66.1138], ["Caguas", 18.2341, -66.0485], ["Humacao", 18.1497, -65.8274], ["Fajardo", 18.3258, -65.6524], ["Vieques", 18.1263, -65.4401], ["Culebra", 18.303, -65.301],
      ["Utuado", 18.2655, -66.7005], ["Santa Isabel", 17.9661, -66.4049], ["St. Thomas", 18.3419, -64.9307], ["Punta Cana", 18.582, -68.4055]];
    function placeOf(q) {
      const rad = Math.PI / 180;
      let best = null;
      PLACES.forEach(([name, lat, lon]) => {
        const dy = (q.lat - lat) * 110.7, dx = (q.lon - lon) * 111.3 * Math.cos(18.3 * rad), km = Math.hypot(dx, dy);
        if (!best || km < best.km) best = { name, km, dx, dy };
      });
      if (best.km < 4) return L.near(best.name);
      const dir = L.dirs[Math.round(((Math.atan2(best.dx, best.dy) / rad + 360) % 360) / 45) % 8];
      return L.from(Math.round(best.km), dir, best.name);
    }

    const num = (m) => m.toFixed(1);
    function clock(t, long) {
      const day = new Intl.DateTimeFormat(T.locale, { timeZone: TZ, weekday: long ? "long" : "short", month: long ? "long" : "short", day: "numeric" }).format(t);
      const time = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(t).replace(/\s/g, " ");
      const text = `${day}, ${ES ? time.replace("AM", "a.m.").replace("PM", "p.m.") : time}`;
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
    const inline = (text) => (ES ? text.charAt(0).toLowerCase() + text.slice(1) : text); // Spanish weekdays are lowercase mid-sentence
    function ago(t) {
      const min = Math.max(0, Math.round((Date.now() - t) / 60000));
      if (min < 2) return L.now;
      if (min < 60) return L.ago(min, L.min[1]);
      const h = Math.round(min / 60);
      return h < 48 ? L.ago(h, L.hr[h === 1 ? 0 : 1]) : "";
    }
    function el(tag, cls, text) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    }

    let quakes = null, at = 0, showAll = false;

    function card(title, q) {
      const d = el("div", "eq-card");
      const text = el("div");
      text.append(el("p", "eq-label", title), el("p", "eq-place", placeOf(q)), el("p", "eq-when", [ago(q.time), (ago(q.time) ? inline : String)(clock(q.time)) + " AST", L.depth(q.depth)].filter(Boolean).join(" · ")));
      const mag = el("span", "eq-mag" + (q.mag >= 4.5 ? " is-strong" : ""), num(q.mag));
      mag.setAttribute("aria-label", `${L.mag} ${num(q.mag)}`); mag.setAttribute("role", "text");
      d.append(mag, text);
      d.append(whatsappButton(`${L.share}, ${num(q.mag)}`, () => [
        `🌎 *${L.share}: ${L.mag.toLowerCase()} ${num(q.mag)}*`,
        `${placeOf(q)}\n${clock(q.time, true)} AST\n${L.depth(q.depth)}`,
        `${L.checked}: ${inline(clock(at))} AST (USGS)`, `${L.more}: ${page}`].join("\n\n")));
      return d;
    }

    function draw() {
      const now = Date.now();
      const week = quakes.filter((q) => now - q.time < 7 * DAY), day = week.filter((q) => now - q.time < DAY);
      cards.replaceChildren(el("p", "eq-count", L.count(day.length, week.length)));
      if (week.length) {
        const last = week[0], top = week.reduce((a, b) => (b.mag > a.mag ? b : a));
        cards.append(...(last === top ? [card(L.both, last)] : [card(L.last, last), card(L.top, top)]));
      }
      dots.replaceChildren(...week.slice().reverse().map((q) => {
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("cx", ((q.lon - geo.west) * geo.kx).toFixed(1));
        c.setAttribute("cy", ((geo.north - q.lat) * geo.ky).toFixed(1));
        c.setAttribute("r", (5 + Math.pow(Math.max(0, q.mag - 1.5), 1.6) * 6).toFixed(1));
        if (now - q.time < DAY) c.setAttribute("class", "eq-new");
        const t = document.createElementNS("http://www.w3.org/2000/svg", "title");
        t.textContent = `${num(q.mag)}: ${placeOf(q)}, ${clock(q.time)}`;
        c.append(t);
        return c;
      }));
      const big = week.filter((q) => num(q.mag) >= 3);
      const rows = (showAll ? week : big).map((q) => {
        const li = el("li", "eq-row" + (now - q.time < DAY ? " is-new" : ""));
        const a = el("a", "", placeOf(q));
        a.href = q.url; a.target = "_blank"; a.rel = "noopener"; a.title = L.detail;
        const text = el("div");
        text.append(a, el("span", "em-note", `${clock(q.time)} · ${L.depth(q.depth)}`));
        const mag = el("span", "eq-mag" + (q.mag >= 4.5 ? " is-strong" : ""), num(q.mag));
        mag.setAttribute("aria-label", `${L.mag} ${num(q.mag)}`); mag.setAttribute("role", "text");
        li.append(mag, text);
        return li;
      });
      if (!rows.length) rows.push(el("li", "eq-note", week.length ? L.none3 : L.none));
      if (week.length > big.length) {
        const li = el("li", "eq-toggle"), b = el("button", "", showAll ? L.big : L.all(week.length));
        b.type = "button";
        b.addEventListener("click", () => { showAll = !showAll; draw(); list.querySelector("button").focus({ preventScroll: true }); });
        li.append(b); rows.push(li);
      }
      list.replaceChildren(...rows);
      stamp.textContent = L.src(inline(clock(at)) + " AST");
    }

    function fail() {
      const p = el("p", "eq-down", L.down + " "), a = el("a", "", L.prsn);
      a.href = "https://redsismica.uprm.edu/"; a.target = "_blank"; a.rel = "noopener";
      p.append(a, ".");
      cards.replaceChildren(p); dots.replaceChildren(); list.replaceChildren(); stamp.textContent = "";
    }

    async function load() {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
      try {
        const u = "https://earthquake.usgs.gov/fdsnws/event/1/query?" + new URLSearchParams({ format: "geojson", minlongitude: geo.west, maxlongitude: geo.east, minlatitude: geo.south, maxlatitude: geo.north,
          starttime: new Date(Date.now() - 7 * DAY).toISOString().slice(0, 19), minmagnitude: "1.95", orderby: "time", limit: "500" });
        const r = await fetch(u, { cache: "no-store", signal: stop.signal });
        if (!r.ok) throw Error("USGS " + r.status);
        const data = await r.json();
        if (!Array.isArray(data.features)) throw Error("Unexpected USGS answer");
        quakes = data.features.filter((f) => f.properties && f.geometry && f.properties.type === "earthquake" && Number.isFinite(f.properties.mag) && Number.isFinite(f.properties.time))
          .map((f) => ({ mag: f.properties.mag, time: f.properties.time, url: /^https:\/\/earthquake\.usgs\.gov\//.test(f.properties.url) ? f.properties.url : "https://earthquake.usgs.gov/",
            lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], depth: Math.max(0, Math.round(f.geometry.coordinates[2] || 0)) }))
          .sort((a, b) => b.time - a.time);
        at = Date.now();
      } finally { clearTimeout(timer); }
    }
    let busy = false, tried = 0;
    async function refresh() {
      if (busy) return;
      busy = true; tried = Date.now();
      try { await load().catch(() => new Promise((ok) => setTimeout(ok, 3000)).then(load)); } catch (e) { console.warn("Earthquakes:", e); }
      busy = false;
      if (quakes && Date.now() - at < KEEP_MS) draw(); else fail();
    }
    cards.replaceChildren(el("p", "eq-count", L.loading));
    list.replaceChildren();
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 3 * 60 * 1000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - tried > 60 * 1000) refresh(); });
  })();

  /* ---------- Footer year ---------- */
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Hurricane section and its menu link: shown from May 15, when the Hurricane Center starts its
     daily outlooks, to Nov 30 (Central time). The address marcelowx.com/#tropical opens it any day. ---------- */
  (() => {
    const [m, d] = new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "numeric", day: "numeric" }).split("/").map(Number);
    const show = () => document.querySelectorAll('[data-season="tropical"]').forEach((e) => { e.hidden = false; });
    const byAddress = () => {
      if (location.hash !== "#tropical") return;
      show();
      document.getElementById("tropical")?.scrollIntoView({ behavior: "instant" });
    };
    if ((m === 5 && d >= 15) || (m > 5 && m < 12)) show();
    byAddress();
    window.addEventListener("hashchange", byAddress);
  })();

  /* ---------- Climate dashboard in its frame: the frame is as tall as the dashboard says it is (nothing scrolls inside it),
     and the sky behind the page lights up to the dashboard's red horizon while the dashboard is on screen (--dash, css/site.css) ---------- */
  const dash = document.querySelector("iframe.cc-frame");
  if (dash) {
    addEventListener("message", (e) => { if (e.origin === location.origin && e.source === dash.contentWindow && e.data && e.data.climateHeight > 200) dash.style.height = e.data.climateHeight + "px"; });
    let asked = false;
    const light = () => { asked = false; const r = dash.getBoundingClientRect(), tall = innerHeight, seen = Math.min(r.bottom, tall) - Math.max(r.top, 0); document.body.style.setProperty("--dash", Math.max(0, Math.min(1, (seen / tall) * 1.2)).toFixed(2)); };
    const ask = () => { if (!asked) { asked = true; requestAnimationFrame(light); } };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); light();
  }

  /* ---------- Climate section: tap or point at a bar to read its decade; NOAA's newest monthly CO2 ---------- */
  document.querySelectorAll(".cc-chart").forEach((chart) => {
    const bars = [...chart.querySelectorAll(".cc-col")], read = chart.previousElementSibling;
    const say = (bar) => { read.children[0].textContent = bar.dataset.v; read.children[1].textContent = bar.dataset.d; };
    const pick = (bar) => { bars.forEach((b) => { b.setAttribute("aria-pressed", String(b === bar)); b.tabIndex = b === bar ? 0 : -1; }); say(bar); };
    bars.forEach((bar, i) => {
      bar.addEventListener("click", () => pick(bar));
      bar.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") say(bar); });
      bar.addEventListener("keydown", (e) => {
        const next = { ArrowRight: bars[i + 1], ArrowLeft: bars[i - 1], Home: bars[0], End: bars[bars.length - 1] }[e.key];
        if (next) { e.preventDefault(); pick(next); next.focus(); }
      });
    });
    chart.addEventListener("pointerleave", () => say(bars.find((b) => b.getAttribute("aria-pressed") === "true")));
  });
  (async () => {
    const number = document.querySelector("[data-co2]"), when = document.querySelector("[data-co2-month]");
    if (!number || !when) return;
    try {
      const r = await fetch("/co2.xml");
      if (!r.ok) throw Error("NOAA CO2 " + r.status);
      const found = (await r.text()).match(/Recent Mauna Loa CO2[^:]*?([A-Z][a-z]+) (\d{4}): (\d{3}(?:\.\d+)?) ppm/);
      const month = found && new Date(`${found[1]} 1, ${found[2]}`);
      if (!found || isNaN(month) || month < new Date(when.dataset.co2Month + "-01T00:00")) return; // never go back in time
      number.textContent = Math.round(Number(found[3]));
      when.textContent = month.toLocaleDateString(LANG === "es" ? "es-US" : "en-US", { month: "long", year: "numeric" });
    } catch (e) { console.warn("CO2:", e); } // the number written in the page stays
  })();

  /* ---------- Off-season note for the Tropical section (Dec 1 – May 31) ---------- */
  const month = new Date().getMonth(); // 0 = January
  if (month === 11 || month <= 4) document.getElementById("season-note")?.classList.add("is-visible");

  /* ---------- Outside weather images: retry once, then show a tidy link ---------- */
  (() => {
    function showFallback(img) {
      const box = document.createElement("div");
      box.className = "img-fallback";
      box.append(T.imgDown);
      const link = img.dataset.fallbackLink;
      if (link) {
        const a = document.createElement("a");
        a.href = link;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = T.imgSource;
        box.append(document.createElement("br"), a);
      }
      img.replaceWith(box);
    }

    function handleError(img) {
      if (!img.dataset.retried) {
        img.dataset.retried = "1";
        const original = img.currentSrc || img.src;
        setTimeout(() => {
          img.src = original + (original.includes("?") ? "&" : "?") + "retry=" + Date.now();
        }, 2500);
      } else {
        showFallback(img);
      }
    }

    document.querySelectorAll("img[data-fallback-link], #atlantic-climatology-fixed img").forEach((img) => {
      img.addEventListener("error", () => handleError(img));
      if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) handleError(img);
    });
  })();

  /* ---------- Pause button for a moving picture (img data-loop): shows one still frame ---------- */
  document.querySelectorAll("img[data-loop]").forEach((img) => {
    const box = document.createElement("div"), still = document.createElement("canvas"), stop = document.createElement("button");
    let paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.className = "loop";
    stop.className = "loop-stop"; stop.type = "button";
    still.setAttribute("role", "img"); still.setAttribute("aria-label", img.alt);
    img.replaceWith(box); box.append(img, still, stop);
    const draw = () => {
      const ready = img.isConnected && img.naturalWidth > 0;
      if (paused && ready) { still.width = img.naturalWidth; still.height = img.naturalHeight; still.getContext("2d").drawImage(img, 0, 0); }
      still.hidden = !(paused && ready); img.hidden = paused && ready; stop.hidden = !ready;
      stop.textContent = paused ? "▶" : "❚❚";
      stop.setAttribute("aria-label", LANG === "es" ? (paused ? "Reproducir el satélite" : "Pausar el satélite") : (paused ? "Play the satellite loop" : "Pause the satellite loop"));
    };
    stop.addEventListener("click", () => { paused = !paused; draw(); });
    img.addEventListener("load", draw);
    draw();
  });

  /* ---------- English page: offer Spanish to visitors whose phone/browser is in Spanish ---------- */
  (() => {
    if (LANG !== "en") return;
    const prefersSpanish = (navigator.languages && navigator.languages.length ? navigator.languages[0] : navigator.language || "")
      .toLowerCase().startsWith("es");
    if (!prefersSpanish) return;
    let dismissed = false;
    try { dismissed = localStorage.getItem("mwx-lang-banner") === "closed"; } catch (_) { /* storage blocked */ }
    if (dismissed) return;

    const bar = document.createElement("div");
    bar.className = "lang-banner";
    bar.setAttribute("lang", "es");
    // Send them to this page's Spanish version when there is one
    const esLink = document.querySelector('link[rel="alternate"][hreflang="es"]');
    let esHref = "/es/";
    try { if (esLink) esHref = new URL(esLink.href).pathname; } catch (_) { /* keep default */ }
    bar.innerHTML = '<span>¿Prefieres español?</span> <a href="' + esHref + '" hreflang="es">Ver en español →</a>' +
      '<button type="button" aria-label="Cerrar">×</button>';
    bar.querySelector("button").addEventListener("click", () => {
      bar.remove();
      try { localStorage.setItem("mwx-lang-banner", "closed"); } catch (_) { /* storage blocked */ }
    });
    const skip = document.querySelector(".skip-link");
    if (skip) skip.after(bar); else document.body.prepend(bar);
  })();

  /* ---------- Newsletter signup: add the subscriber to Kit (sends the welcome email),
     keep a backup copy in Netlify Forms, then go to the thank-you page ---------- */
  (() => {
    document.querySelectorAll("form[data-kit-form]").forEach((form) => {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const thanks = form.getAttribute("action") || "/thanks/";
        const value = (name) => ((form.elements[name] && form.elements[name].value) || "").trim();
        // Bots fill the hidden field; skip them quietly
        if (value("bot-field")) { window.location.href = thanks; return; }

        const button = form.querySelector('button[type="submit"]');
        if (button) {
          button.disabled = true;
          button.dataset.label = button.textContent;
          button.textContent = LANG === "es" ? "Enviando…" : "Sending…";
        }

        const kit = new FormData();
        kit.append("email_address", value("email"));
        if (value("name")) kit.append("fields[first_name]", value("name")); // the short form asks only for the email
        kit.append("fields[language]", value("language") || LANG);

        const sendToKit = fetch("https://app.kit.com/forms/" + form.dataset.kitForm + "/subscriptions", {
          method: "POST",
          headers: { Accept: "application/json" },
          body: kit,
        });
        const sendToNetlify = fetch("/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams(new FormData(form)).toString(),
        });

        await Promise.allSettled([sendToKit, sendToNetlify]);
        window.location.href = thanks;
      });
    });
  })();

  /* ---------- Newest YouTube Shorts, one in English and one in Spanish.
     Each home page is written with the newest video of each language. This looks for newer ones on every visit:
       1. /youtube-newest.json says which Short is the newest (YouTube's embed information for the channel's list of
          Shorts, by way of this site: see _redirects). If it is the one written in the page, that is all.
       2. If it is another one, YouTube's feed (/youtube-shorts.xml) lists the newest videos with their titles.
       3. If the feed is down or behind (around New Year 2027 it answered with an error on and off, for every
          channel), the list comes from YouTube's privacy-enhanced player, which tells the page it is in which
          videos its list holds, and the titles from YouTube's embed information. That player is about 1.4 MB:
          it loads after the page, never with Data Saver on, and its answer is kept for the visit.
     A video's language is told by its title. If nothing can be read, the players keep the videos written in the page. ---------- */
  (function () {
    const frames = [...document.querySelectorAll("iframe[data-yt-latest]")];
    if (!frames.length || !window.fetch || !window.DOMParser) return;
    const LIST = "UUSH-2IFehFse-CisJiPlqO9QA"; // the channel's Shorts, newest first: a list YouTube keeps for every channel
    const PLAYER = "https://www.youtube-nocookie.com", ABOUT = "https://www.youtube.com/oembed?format=json&url=";
    const ID = /^[A-Za-z0-9_-]{11}$/, STORE = "mwx-videos", KEEP_MS = 30 * 60 * 1000;

    // Each topic is posted in both languages. The small words in the title tell them apart;
    // hashtags and the names El Niño / La Niña appear in both, so they don't count.
    var WORDS = {
      en: "the of and for is are in to an this that with on at what here how why when your our from near new one episode update weather brings has it",
      es: "el la los las de del para por en un una con que este esta estos es son y al se su tu tus mi más episodio nuevo nueva sobre cómo qué cuándo lo le hay"
    };
    function language(title) {
      var text = title.toLowerCase().replace(/#\S+/g, " ").replace(/el ni[nñ]o|la ni[nñ]a/g, " ");
      var words = text.split(/[^a-záéíóúüñ]+/);
      var count = function (lang) {
        var list = WORDS[lang].split(" ");
        return words.filter(function (w) { return list.indexOf(w) !== -1; }).length;
      };
      var en = count("en"), es = count("es") + (/[áéíóúñ¿¡]/.test(text) ? 1 : 0);
      return es > en ? "es" : "en";
    }

    const json = (url) => fetch(url, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
    const idOf = (frame) => (/\/embed\/([A-Za-z0-9_-]{11})/.exec(frame.getAttribute("src") || "") || [])[1];
    const since = (frame) => Date.parse(frame.getAttribute("data-yt-published")) || 0;

    // The newest video of each language in a list. A list without times is in YouTube's order, newest first
    function pick(list) {
      const newest = {};
      list.forEach((v) => { const lang = language(v.title); if (!newest[lang] || v.time > newest[lang].time) newest[lang] = v; });
      return newest;
    }
    // Put them in the players. behind: the list may be old, so only a video published after the one in the page
    function show(newest, behind) {
      frames.forEach((frame, i) => {
        const video = newest[frame.getAttribute("data-yt-latest")];
        if (!video || !ID.test(video.id) || video.id === idOf(frame) || document.activeElement === frame) return; // a player someone is using stays
        if (behind && !(video.time > since(frame))) return;
        const fresh = frame.cloneNode(false); // a new frame, not a new address in the old one: that would add a step to the Back button
        fresh.src = `${PLAYER}/embed/${video.id}?rel=0`;
        frame.replaceWith(fresh); frames[i] = fresh;
      });
    }

    // 1. Which Short is the newest. The picture YouTube gives for the list is the picture of its first video
    function newestId() {
      const read = (url) => json(url).then((d) => { const m = /\/vi\/([A-Za-z0-9_-]{11})\//.exec(d.thumbnail_url || ""); if (!m) throw Error("no picture"); return m[1]; });
      return read("/youtube-newest.json").catch(() => read(ABOUT + encodeURIComponent("https://www.youtube.com/playlist?list=" + LIST))).catch(() => "");
    }

    // 2. YouTube's feed: the newest 15, with titles and times
    function feed() {
      return fetch("/youtube-shorts.xml", { cache: "no-cache" })
        .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((xml) => {
          const doc = new DOMParser().parseFromString(xml, "application/xml"), list = [];
          for (const entry of doc.getElementsByTagName("entry")) {
            const get = (tag) => { const el = entry.getElementsByTagName(tag)[0]; return el ? el.textContent.trim() : ""; };
            const idEl = entry.getElementsByTagNameNS("http://www.youtube.com/xml/schemas/2015", "videoId")[0];
            const id = idEl ? idEl.textContent.trim() : "", time = Date.parse(get("published"));
            if (ID.test(id) && !isNaN(time)) list.push({ id, title: get("title"), time });
          }
          return list.length ? list : Promise.reject("empty");
        });
    }

    // 3. The list of YouTube's player. A player tells the page it is in what it holds when the page says it is listening:
    //    it is how YouTube's own script for pages learns it, and no script from YouTube runs in this page
    function playerList() {
      return new Promise((resolve, reject) => {
        const net = navigator.connection;
        if (net && (net.saveData || /2g/.test(net.effectiveType || ""))) return reject("saving data");
        const start = () => {
          let frame, timer, tries = 0, over = false;
          const end = (ids) => { over = true; clearInterval(timer); clearTimeout(limit); removeEventListener("message", hear); frame.remove(); ids ? resolve(ids) : reject("no list"); };
          const ask = () => { try { frame.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), PLAYER); } catch (_) { /* gone */ } };
          const open = () => {
            clearInterval(timer); if (frame) frame.remove();
            const one = (frame = document.createElement("iframe"));
            one.hidden = true; one.tabIndex = -1; one.setAttribute("aria-hidden", "true");
            one.allowFullscreen = true; // never seen, so never full screen, but without it Safari's player writes an error in the console
            one.src = `${PLAYER}/embed/videoseries?list=${LIST}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
            one.addEventListener("load", () => { if (over || one !== frame) return; ask(); timer = setInterval(ask, 250); }, { once: true }); // it may start listening a moment after it loads
            document.body.appendChild(one);
          };
          const hear = (e) => {
            if (e.origin !== PLAYER || e.source !== frame.contentWindow) return;
            let said; try { said = JSON.parse(e.data); } catch (_) { return; }
            const list = said && said.info && Array.isArray(said.info.playlist) ? said.info.playlist.filter((id) => ID.test(id)) : [];
            if (list.length) end(list);
            else if (said && said.event === "initialDelivery") ++tries < 4 ? open() : end(); // about one player in eight starts without its list and never gets it: a new one does
          };
          const limit = setTimeout(() => end(), 10000);
          addEventListener("message", hear);
          open();
        };
        if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
      });
    }
    // The titles of those videos, four at a time, until there is one of each language. A video that can't be shown in a page has none
    function titled(ids) {
      let found = [], at = 0;
      const more = () => {
        const four = ids.slice(at, at + 4); at += 4;
        return Promise.all(four.map((id) => json(ABOUT + encodeURIComponent("https://www.youtube.com/watch?v=" + id)).then((d) => ({ id, title: String(d.title || "") }), () => null))).then((got) => {
          found = found.concat(got.filter(Boolean));
          const newest = pick(found);
          return (newest.es && newest.en) || at >= 12 || at >= ids.length ? found : more();
        });
      };
      return more();
    }

    const page = [...frames].sort((a, b) => since(b) - since(a))[0]; // the newer of the two written in the page
    newestId().then((top) => {
      if (top && top === idOf(page)) return; // nothing newer than the page
      let kept = null; try { kept = JSON.parse(sessionStorage.getItem(STORE) || "null"); } catch (_) { /* storage blocked */ }
      if (kept && (top ? kept.top === top : Date.now() - kept.at < KEEP_MS)) return show({ es: { id: kept.es }, en: { id: kept.en } }); // worked out earlier in this visit
      return feed()
        .then((list) => (!top || list.some((v) => v.id === top) ? { list, behind: !top } : Promise.reject(list))) // a feed without the newest video is behind
        .catch((old) => playerList()
          .then((ids) => { top = top || ids[0]; return titled(ids); })
          .then((list) => (list.length ? { list } : Promise.reject("no titles")))
          .catch(() => (Array.isArray(old) ? { list: old, behind: true } : Promise.reject("nothing to read"))))
        .then(({ list, behind }) => {
          const newest = pick(list);
          show(newest, behind);
          if (!behind) try { sessionStorage.setItem(STORE, JSON.stringify({ at: Date.now(), top, es: newest.es && newest.es.id, en: newest.en && newest.en.id })); } catch (_) { /* storage blocked */ }
        });
    }).catch(() => { /* keep the videos written in the page */ });
  })();
})();
