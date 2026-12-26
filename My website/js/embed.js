/* Forecast box for other websites: /embed/?place=ponce&lang=es&size=tall&look=dark (tools/widget.py).
   Same rules as the 7-day forecast in js/site.js: a day's low is that morning's low. Keep the SKY table equal to the one there. */
(() => {
  const ask = new URLSearchParams(location.search), PLACES = JSON.parse(document.getElementById("places").textContent);
  const ES = ask.get("lang") === "es", key = PLACES[ask.get("place")] ? ask.get("place") : ES ? "san-juan" : "harlingen", [name, spot, area] = PLACES[key];
  const $ = (s) => document.querySelector(s), locale = ES ? "es-US" : "en-US", tz = area === "pr" ? "America/Puerto_Rico" : "America/Chicago", home = `https://marcelowx.com${ES ? "/es" : ""}/`;
  const L = ES ? { title: "Pronóstico de 7 días", load: "Cargando el pronóstico…", down: "El pronóstico no está disponible por el momento.", rain: "Lluvia", low: "Mínima", high: "Máxima", up: "Actualizado", more: "Pronóstico y radar en marcelowx.com", alert: "⚠️ Hay alertas del tiempo activas. Ver detalles", iso: "Aguaceros aislados", wind: "Ventoso" }
    : { title: "7-day forecast", load: "Loading the forecast…", down: "The forecast is unavailable right now.", rain: "Rain", low: "Low", high: "High", up: "Updated", more: "Forecast and radar at marcelowx.com", alert: "⚠️ Weather alerts in effect. See details", iso: "Isolated showers", wind: "Windy" };
  const page = area === "pr" ? (ES ? "pronostico-puerto-rico/" : "puerto-rico-forecast/") : ES ? "pronostico-valle-del-rio-grande/" : "rio-grande-valley-forecast/";
  document.documentElement.lang = ES ? "es" : "en";
  document.title = `${L.title}: ${name} | MarceloWXTV`;
  document.documentElement.classList.toggle("light", ask.get("look") === "light");
  document.documentElement.classList.toggle("wide", ask.get("size") === "wide");
  $("h1").textContent = name; $(".more").textContent = L.more; $(".more").href = home + page; $(".alert").href = home + "#alerts"; $(".alert").textContent = L.alert;

  const SKY = {
    skc: ["☀️", "Sunny", "Soleado"], few: ["☀️", "Sunny", "Soleado"], sct: ["🌤️", "Mostly sunny", "Mayormente soleado"], bkn: ["🌥️", "Mostly cloudy", "Mayormente nublado"],
    ovc: ["☁️", "Cloudy", "Nublado"], fog: ["🌫️", "Some fog", "Algo de niebla"], hot: ["🥵", "Hot", "Caluroso"], cold: ["🥶", "Cold", "Frío"], haze: ["🌫️", "Hazy", "Brumoso"],
    dust: ["🌫️", "Dusty", "Polvo en el aire"], smoke: ["🌫️", "Smoky", "Humo"], rain: ["🌧️", "Rain", "Lluvia"], rain_showers: ["🌦️", "Showers", "Aguaceros"], rain_showers_hi: ["🌦️", "Showers", "Aguaceros"],
    tsra: ["⛈️", "Showers, storms", "Aguaceros y tronadas"], tsra_sct: ["⛈️", "Showers, storms", "Aguaceros y tronadas"], tsra_hi: ["⛈️", "Showers, storms", "Aguaceros y tronadas"],
    tropical_storm: ["🌀", "Tropical storm", "Tormenta tropical"], hurricane: ["🌀", "Hurricane", "Huracán"],
    snow: ["🌨️", "Snow", "Nieve"], sleet: ["🌨️", "Sleet", "Aguanieve"], fzra: ["🌧️", "Freezing rain", "Lluvia helada"], rain_snow: ["🌨️", "Rain and snow", "Lluvia y nieve"],
  };
  const rainOf = (p) => Math.round((p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0);
  function sky(p) {
    const codes = (p.icon || "").split("?")[0].split("/").slice(6).map((c) => c.split(",")[0]);
    const code = codes.find((c) => /^(hurricane|tropical)/.test(c)) || codes.find((c) => /^tsra/.test(c)) || codes.find((c) => /^(rain|tsra|snow|sleet|fzra)/.test(c)) || codes.find((c) => c !== "fog") || codes[0] || "";
    const windy = code.startsWith("wind_"), s = SKY[windy ? code.slice(5) : code];
    if (!s) return ["🌡️", ES ? "" : p.shortForecast || ""];
    if (/^rain_showers/.test(code) && rainOf(p) <= 20) return ["🌦️", L.iso];
    return windy ? ["💨", L.wind] : [s[0], s[ES ? 2 : 1]];
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  async function get(url) { // straight from the NWS, or by way of marcelowx.com when that fails
    const m = url.match(/api\.weather\.gov\/(points\/[^/?]+|gridpoints\/(?:BRO|SJU)\/[^/?]+\/forecast)$/);
    let problem;
    for (const route of m ? [url, `/nws/${Math.floor(Date.now() / 36e5)}/${m[1]}`] : [url]) {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
      try { const r = await fetch(route, { headers: { Accept: "application/geo+json" }, signal: stop.signal }); if (!r.ok) throw Error("NWS " + r.status); return await r.json(); }
      catch (e) { problem = e; } finally { clearTimeout(timer); }
    }
    throw problem;
  }

  let good = 0;
  const list = $(".days"), note = (text) => { list.replaceChildren(el("li", "note", text)); $(".stamp").textContent = ""; };
  async function load() {
    get(`https://api.weather.gov/alerts/active?point=${spot}`)
      .then((d) => { $(".alert").hidden = !d.features.some((f) => !f.properties.expires || Date.parse(f.properties.ends || f.properties.expires) > Date.now()); })
      .catch(() => { $(".alert").hidden = true; });
    try {
      const data = await get((await get(`https://api.weather.gov/points/${spot}`)).properties.forecast), periods = data.properties.periods, lows = {};
      periods.forEach((p) => { if (!p.isDaytime) lows[p.endTime.slice(0, 10)] = p.temperature; });
      const days = periods.filter((p) => p.isDaytime).slice(0, 7);
      if (!days.length) throw Error("No forecast days");
      list.replaceChildren(...days.map((p) => {
        const k = p.startTime.slice(0, 10), at = new Date(k + "T12:00:00Z"), fmt = (o) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...o }).format(at), s = sky(p), rain = rainOf(p);
        const li = el("li"), week = fmt({ weekday: "short" }).replace(".", ""), when = el("span", "when", week[0].toUpperCase() + week.slice(1) + " ");
        when.append(el("small", "", fmt({ month: "numeric", day: "numeric" })));
        const icon = el("span", "icon", s[0]); icon.setAttribute("aria-hidden", "true");
        const text = el("span", "sky", s[1]); if (rain >= 10) text.append(el("span", "rain", `${L.rain} ${rain}%`));
        const temps = el("span", "temps"), low = el("span", "", lows[k] === undefined ? "–" : lows[k] + "°"), high = el("b", "", p.temperature + "°");
        temps.setAttribute("role", "img"); temps.setAttribute("aria-label", (lows[k] === undefined ? "" : `${L.low} ${lows[k]}°. `) + `${L.high} ${p.temperature}°`);
        temps.append(low, " ", high); li.append(when, icon, text, temps); return li;
      }));
      $(".stamp").textContent = `${L.up} ${new Intl.DateTimeFormat(locale, { timeZone: tz, weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(data.properties.updateTime || data.properties.generatedAt))}`;
      good = Date.now();
    } catch (e) { console.warn("Forecast:", e); if (Date.now() - good > 6 * 36e5) note(L.down); }
  }
  note(L.load); load();
  setInterval(() => { if (!document.hidden) load(); }, 30 * 60e3);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - good > 30 * 60e3) load(); });
})();
