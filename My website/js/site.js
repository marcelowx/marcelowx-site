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
      prUpdated: (t) => `UPDATED ${t} AST`,
      prSource: "Estimated temperatures (°F) from Open-Meteo",
      prDown: "DATA UNAVAILABLE",
      prDownNote: "Live temperature data temporarily unavailable",
      imgDown: "Image temporarily unavailable",
      imgSource: "View it at the source",
    },
    es: {
      locale: "es-US",
      updating: "Actualizando…",
      updated: (t) => `Actualizado ${t}`,
      na: "N/D",
      noData: "Sin datos",
      prUpdated: (t) => `ACTUALIZADO ${t.toUpperCase()} AST`,
      prSource: "Temperaturas estimadas (°F) de Open-Meteo",
      prDown: "DATOS NO DISPONIBLES",
      prDownNote: "Datos de temperatura no disponibles por el momento",
      imgDown: "Imagen no disponible por el momento",
      imgSource: "Ver en la fuente",
    },
  };
  const T = STRINGS[LANG];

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

  /* ---------- Rio Grande Valley live temperatures (National Weather Service) ---------- */
  (() => {
    if (!document.getElementById("rgv-live-temperatures")) return;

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

    function setReading(slug, tempText, conditionText) {
      const temp = document.getElementById(`rgv-temp-${slug}`);
      const condition = document.getElementById(`rgv-condition-${slug}`);
      if (temp) temp.textContent = tempText;
      if (condition) condition.textContent = conditionText;
      document.querySelectorAll(`[data-rgv-temp="${slug}"]`).forEach((el) => { el.textContent = tempText; });
      document.querySelectorAll(`[data-rgv-cond="${slug}"]`).forEach((el) => { el.textContent = conditionText; });
    }

    async function refreshMap() {
      const button = document.getElementById("rgv-map-refresh");
      const updated = document.getElementById("rgv-map-updated");
      if (button) button.disabled = true;
      if (updated) updated.textContent = T.updating;

      await Promise.all(locations.map(async (location) => {
        try {
          const current = await latestObservation(location);
          setReading(location.slug, `${current.temperature}°`, translateCondition(current.condition));
        } catch (_) {
          // Keep the last good reading if there is one; otherwise say it's unavailable.
          const temp = document.getElementById(`rgv-temp-${location.slug}`);
          if (temp && temp.textContent === "--°") setReading(location.slug, T.na, T.noData);
        }
      }));

      const time = new Intl.DateTimeFormat(T.locale, { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date());
      if (updated) updated.textContent = T.updated(time);
      if (button) button.disabled = false;
    }

    document.getElementById("rgv-map-refresh")?.addEventListener("click", refreshMap);
    refreshMap();
    window.setInterval(refreshMap, 10 * 60 * 1000);
  })();

  /* ---------- Puerto Rico live temperatures (Open-Meteo estimates) ---------- */
  (() => {
    const root = document.getElementById("marcelo-pr");
    if (!root) return;
    const ids = ["sj", "car", "cag", "nag", "may", "pon", "vie", "cul"];
    const lat = [18.4655, 18.3808, 18.2341, 18.2116, 18.2011, 18.0111, 18.1263, 18.303];
    const lon = [-66.1057, -65.9574, -66.0485, -65.7354, -67.1396, -66.6141, -65.4401, -65.301];

    async function refresh() {
      try {
        const u = new URL("https://api.open-meteo.com/v1/forecast");
        u.search = new URLSearchParams({ latitude: lat.join(","), longitude: lon.join(","), current: "temperature_2m", temperature_unit: "fahrenheit", timezone: "America/Puerto_Rico" });
        const r = await fetch(u);
        if (!r.ok) throw Error("Weather service error");
        const data = await r.json();
        const arr = Array.isArray(data) ? data : [data];
        if (arr.length !== 8) throw Error("Missing readings");
        arr.forEach((d, i) => {
          const v = d.current?.temperature_2m;
          root.querySelector("#pr-" + ids[i]).textContent = Number.isFinite(v) ? Math.round(v) + "°" : "--°";
        });
        const time = new Date().toLocaleTimeString(T.locale, { timeZone: "America/Puerto_Rico", hour: "numeric", minute: "2-digit" });
        root.querySelector("#pr-clock").textContent = T.prUpdated(time);
        root.querySelector("#pr-state").textContent = T.prSource;
      } catch (e) {
        root.querySelector("#pr-clock").textContent = T.prDown;
        root.querySelector("#pr-state").textContent = T.prDownNote;
        console.warn(e);
      }
    }
    refresh();
    setInterval(refresh, 900000);
  })();

  /* ---------- Footer year ---------- */
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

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
    document.body.prepend(bar);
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
        kit.append("fields[first_name]", value("name"));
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

  /* ---------- Newest YouTube Short: read the channel's Shorts feed (proxied by
     Netlify at /youtube-shorts.xml, see _redirects) and show the newest one.
     If the feed can't be read, the player keeps the ID written in the page. ---------- */
  (function () {
    var frame = document.querySelector("iframe[data-yt-latest]");
    if (!frame || !window.fetch || !window.DOMParser) return;
    fetch("/youtube-shorts.xml", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
      .then(function (xml) {
        var doc = new DOMParser().parseFromString(xml, "application/xml");
        var entry = doc.getElementsByTagName("entry")[0];
        if (!entry) return;
        var idEl = entry.getElementsByTagNameNS("http://www.youtube.com/xml/schemas/2015", "videoId")[0];
        var id = idEl && idEl.textContent.trim();
        if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;
        if (frame.src.indexOf("/embed/" + id) === -1) {
          frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?rel=0";
        }
      })
      .catch(function () { /* keep the ID already in the page */ });
  })();
})();
