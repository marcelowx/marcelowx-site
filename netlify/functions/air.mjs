/* Air quality for the weather app: /api/air
   Everything AirNow (EPA with the state, local and Puerto Rico agencies) reports by area, from its public file "reportingarea.dat":
   what the monitors measured last hour (type O) and the agencies' own forecasts (type F). It is preliminary data, and the app says so. */
const FILE = ["https://s3-us-west-1.amazonaws.com/files.airnowtech.org/airnow/today/reportingarea.dat", "https://files.airnowtech.org/airnow/today/reportingarea.dat"];
const ZONE = { AST: 4, ADT: 3, EST: 5, EDT: 4, CST: 6, CDT: 5, MST: 7, MDT: 6, PST: 8, PDT: 7, AKST: 9, AKDT: 8, HST: 10, HDT: 9 };
const LEVEL = [/^good/i, /^moderate/i, /sensitive/i, /^unhealthy/i, /^very/i, /^hazard/i];
export const levelOf = (aqi) => (aqi <= 50 ? 1 : aqi <= 100 ? 2 : aqi <= 150 ? 3 : aqi <= 200 ? 4 : aqi <= 300 ? 5 : 6);
/* -> { areas: [{ name, state, lon, lat, now: { t, aqi, level, of }, days: { "2026-12-26": { level, aqi, of } } }] }. level: 1 good … 6 hazardous */
export function readAreas(text, now = Date.now()) {
  const all = new Map();
  for (const l of text.split("\n")) {
    const type = l.split("|", 6)[5]; if (type !== "O" && type !== "F") continue;
    const c = l.trim().split("|"), [, date, time, zone, , , , name, state, lat, lon, of, value, words, action] = c, m = /^(\d\d)\/(\d\d)\/(\d\d)$/.exec(date); if (!m || !name || !+lat || !+lon) continue;
    const aqi = value === "" || !(+value >= 0) ? null : +value, level = aqi !== null ? levelOf(aqi) : LEVEL.findIndex((r) => r.test(words)) + 1; if (!level) continue;
    const id = name + "|" + state, a = all.get(id) || { name, state, lon: +lon, lat: +lat, now: null, days: {} }, key = `20${m[3]}-${m[1]}-${m[2]}`, got = { aqi, level, of: of === "PM2.5" ? "PM2.5" : of };
    if (type === "O") {
      const h = /^(\d{1,2}):(\d\d)$/.exec(time), off = ZONE[zone]; if (!h || off === undefined) continue;
      const t = Date.parse(key + "T00:00:00Z") + (+h[1] + off) * 36e5 + +h[2] * 6e4; if (now - t > 12 * 36e5 || t - now > 36e5) continue; // the app calls it "now" for 4 hours, and "last report" after that
      if (!a.now || got.level > a.now.level || (got.level === a.now.level && (aqi ?? 0) > (a.now.aqi ?? 0))) a.now = { t, ...got }; // the worst one counts, as in the official index
    } else { const d = a.days[key]; if (!d || level > d.level || (level === d.level && (aqi ?? 0) > (d.aqi ?? 0))) a.days[key] = { ...got, ...(action === "Yes" || d?.act ? { act: true } : {}) }; else if (action === "Yes") d.act = true; }
    all.set(id, a);
  }
  const areas = [...all.values()].filter((a) => a.now || Object.keys(a.days).length);
  if (areas.length < 20) throw Error("too few areas: " + areas.length);
  return { areas };
}
export default async () => {
  for (const url of FILE) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(9e3) }); if (!r.ok) throw Error(`${r.status} ${url}`);
    return new Response(JSON.stringify(readAreas(await r.text())), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=600, stale-while-revalidate=300", "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("air", e); }
  return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/air" };
