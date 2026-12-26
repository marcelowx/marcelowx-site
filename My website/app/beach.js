/* Beach day: reads the National Weather Service's Surf Zone Forecast (SRF), a text product, and the alerts for the same coast. No page or network here. */

// [zones, longitude, latitude, area in English, area in Spanish, beaches]
export const COAST = {
  SJU: [
    [["PRZ001"], -66.02, 18.46, "San Juan area", "San Juan y alrededores", "Carolina, San Juan, Toa Baja"], [["PRZ002"], -65.70, 18.36, "Northeast", "Noreste", "Río Grande, Luquillo, Fajardo, Humacao"],
    [["PRZ005"], -66.45, 18.48, "North central", "Norte central", "Arecibo, Manatí, Vega Baja, Vega Alta, Dorado"], [["PRZ008"], -67.03, 18.50, "Northwest", "Noroeste", "Aguadilla, Isabela, Quebradillas, Camuy"],
    [["PRZ010"], -67.23, 18.30, "West", "Oeste", "Aguada, Rincón, Añasco"], [["PRZ011"], -67.08, 17.97, "Southwest", "Suroeste", "Cabo Rojo, Lajas, Guánica"],
    [["PRZ007"], -66.65, 17.97, "Ponce area", "Ponce y alrededores", "Guayanilla, Ponce"], [["PRZ003"], -66.00, 17.96, "Southeast", "Sureste", "Yabucoa, Maunabo, Patillas, Arroyo, Guayama"],
    [["PRZ012"], -65.30, 18.32, "Culebra", "Culebra", ""], [["PRZ013"], -65.44, 18.12, "Vieques", "Vieques", ""],
    [["VIZ001"], -64.85, 18.34, "St. Thomas and St. John", "St. Thomas y St. John", ""], [["VIZ002"], -64.75, 17.74, "St. Croix", "St. Croix", ""],
  ],
  BRO: [[["TXZ451", "TXZ454", "TXZ455"], -97.16, 26.10, "South Padre Island", "Isla del Padre Sur", "South Padre Island, Boca Chica"]],
};
const WEEK = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"], DAY = 864e5;
const key = (t) => new Date(t).toISOString().slice(0, 10);
export const dayKey = (t, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
export function localTime(k, hour, tz) { // that hour of that day, on the clocks of that place
  const guess = Date.parse(`${k}T${String(hour).padStart(2, "0")}:00:00Z`), seen = new Date(guess).toLocaleString("sv-SE", { timeZone: tz }).replace(" ", "T") + "Z";
  return guess + (guess - Date.parse(seen));
}
function zones(line) { // TXZ451-454>456-VIZ001-252215-
  const out = []; let head = "", from = null;
  for (const m of line.matchAll(/([A-Z]{2}Z)?(\d{3})(?!\d)([->])/g)) { if (m[1]) head = m[1]; const n = +m[2]; for (let i = from ?? n; i <= n; i++) out.push(head + String(i).padStart(3, "0")); from = m[3] === ">" ? n : null; }
  return [...new Set(out)];
}
/* What one day says. Anything it doesn't say stays null */
function says(text) {
  const t = text.replace(/\s+/g, " "), field = (n) => new RegExp(n + "\\**\\.{3,}\\s*(.*?)(?=\\s[A-Z][A-Za-z ]+\\**\\.{3,}|$)", "i").exec(t)?.[1], out = { risk: null, surf: null, wind: null, rain: null, thunder: false, water: null };
  const risk = field("Rip Current Risk") || ""; out.risk = /high/i.test(risk) ? 3 : /moderate/i.test(risk) ? 2 : /low/i.test(risk) ? 1 : null; // "Low to moderate" counts as the higher one
  const surf = field("Surf Height") || /surf height ([^.]*)/i.exec(t)?.[1] || "", h = (surf.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (h.length) out.surf = /less|below|up to/i.test(surf) ? [0, Math.max(...h)] : [Math.min(...h), Math.max(...h)];
  const w = [...t.matchAll(/(\d+)(?: to (\d+))? mph/gi)].map((m) => +(m[2] || m[1])); if (w.length) out.wind = Math.max(...w);
  const sky = (field("Weather") ?? t) + " " + (field("Thunderstorm Potential") || "").replace(/none/i, "");
  const many = /(isolated|scattered|numerous|widespread|frequent)\s+(?:rain\s+)?(?:showers|thunderstorms)/i.exec(sky)?.[1].toLowerCase();
  out.rain = many === "isolated" ? 1 : many === "scattered" ? 2 : many ? 3 : /shower|rain|drizzle|thunderstorm/i.test(sky) ? 2 : /sunny|cloud|clear|fog|haz/i.test(sky) ? 0 : null;
  out.thunder = /thunderstorm/i.test(field("Weather") ?? t.replace(/thunderstorm potential\S*\s*\w+/i, "")) || /low|moderate|high|possible|likely/i.test(field("Thunderstorm Potential") || "");
  const temp = /(\d+)(?: to (\d+))? degrees/i.exec(field("Surf Temperature") || field("Water Temperature") || ""); if (temp) out.water = +(temp[2] || temp[1]);
  return out;
}
/* The whole product: { issued, areas: [{ zones, days: { "2026-12-26": {…} } }] } */
export function readSurf(text, issued, tz) {
  const first = Date.parse(dayKey(issued, tz) + "T12:00:00Z"), areas = [];
  for (const part of text.split(/^\$\$/m)) {
    const head = /^((?:[A-Z]{2}Z)\d{3}[->](?:(?:[A-Z]{2}Z)?\d{3}[->]|\s)*\d{6}-)/m.exec(part); if (!head) continue;
    const body = part.slice(head.index + head[0].length).split(/^&&/m)[0], marks = [...body.matchAll(/^\.([A-Z][A-Z' ]*?)\.\.\./gm)], days = {}; let last = first - DAY;
    marks.forEach((m, i) => {
      const name = m[1]; if (/NIGHT|EVENING|EXTENDED|OUTLOOK/.test(name)) return;
      const found = WEEK.map((d, n) => [name.indexOf(d), n]).filter((x) => x[0] >= 0).sort((a, b) => a[0] - b[0]).map((x) => x[1]), d0 = new Date(first).getUTCDay(), when = (n) => first + (((n - d0 + 6) % 7) + 1) * DAY; // a weekday's name is never used for the day it is issued
      const list = /TODAY|THIS (MORNING|AFTERNOON)/.test(name) ? [first] : found.length === 2 && /THROUGH/.test(name) ? Array.from({ length: Math.max(1, (when(found[1]) - when(found[0])) / DAY + 1) }, (_, k) => when(found[0]) + k * DAY) : found.length ? found.map(when) : [Math.max(last + DAY, first)]; // a holiday: the day after the one before it
      const read = says(body.slice(m.index + m[0].length, marks[i + 1]?.index)); for (const t of list) { days[key(t)] = read; last = Math.max(last, t); }
    });
    if (Object.keys(days).length) areas.push({ zones: zones(head[1].replace(/\d{6}-$/, "")), days });
  }
  if (!areas.length) throw Error("no beaches in the surf forecast");
  return { issued, areas };
}
/* Alerts that mean staying out of the water */
export const STAY_OUT = /^(High Surf (Warning|Advisory)|Rip Current Statement|Beach Hazards Statement|Tsunami (Warning|Advisory|Watch)|Hurricane Warning|Tropical Storm Warning|Storm Surge Warning|Coastal Flood Warning|Extreme Wind Warning)$/i;
export const AT_SEA = /surf|rip current|beach|coastal|tsunami|hurricane|tropical|storm surge|extreme wind/i;
/* One day at one coast. level: 3 stay out, 2 caution, 1 lower risk, 0 not known */
export function judge(area, alerts, k, tz, now) {
  const d = area?.days[k] || null, from = localTime(k, 8, tz), to = localTime(k, 19, tz);
  const on = (alerts || []).filter((a) => a.start < to && (a.end === null || a.end > Math.max(from, now))), out = on.some((a) => STAY_OUT.test(a.event));
  return { day: d, alerts: on, out, level: out ? 3 : d?.risk || 0 };
}
