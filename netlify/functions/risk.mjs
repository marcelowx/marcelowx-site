/* Flood and severe weather risk for the weather app
   /api/risk              the lower 48 states: WPC's Excessive Rainfall Outlook (days 1-5) and SPC's severe weather outlook (days 1-5), as shapes
   /api/ghwo/:hazard/:day Puerto Rico and the Virgin Islands: the San Juan office's official risk map (a picture), days 1-7. The national outlooks don't cover the islands. */
const MAPS = "https://mapservices.weather.noaa.gov/vector/rest/services/", DAY = 864e5;
const FLOOD = [0, 1, 2, 3, 4], STORM = [1, 9, 17, 21, 22]; // the layer of each day
const ask = (path, layer) => fetch(`${MAPS}${path}/MapServer/${layer}/query?where=1%3D1&outFields=*&outSR=4326&maxAllowableOffset=0.02&geometryPrecision=2&f=geojson`, { signal: AbortSignal.timeout(9e3) }).then(async (r) => { const j = r.ok ? await r.json() : null; if (!Array.isArray(j?.features)) throw Error(`${path} ${layer}: ${r.status}`); return j.features; });
const key = (t) => new Date(t).toISOString().slice(0, 10), shapes = (g) => (g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []);
const stamp = (s) => { const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(s || ""); return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5]) : null; };
/* Outlook days run from 12 UTC to 12 UTC. A day is named by the date it starts */
const outlookDay = (now) => Math.floor((now - DAY / 2) / DAY) * DAY + DAY / 2;
export function floodDay(features, n, now) {
  let end = null, issued = null; const areas = [];
  for (const { geometry, properties: p } of features) {
    const e = Date.parse((p.end_time || "").replace(" ", "T") + "Z"), i = Date.parse((p.issue_time || "").replace(" ", "T") + "Z"); if (e) end = e; if (i) issued = Math.max(issued || 0, i);
    const level = ["marginal", "slight", "moderate", "high"].findIndex((w) => (p.outlook || "").toLowerCase().startsWith(w)) + 1; if (level) areas.push({ level, shapes: shapes(geometry) });
  }
  return { date: key(end ? end - DAY : outlookDay(now) + n * DAY), issued, areas };
}
export function stormDay(features, n, now) {
  let date = null, issued = null; const areas = [];
  for (const { geometry, properties: p } of features) {
    const s = /^day\d.*?_(\d{8})_(\d{4})/.exec(p.idp_source || ""), end = stamp(p.expire); issued = stamp(p.issue) || issued;
    if (end && n < 3) date = key(end - DAY); else if (s && !date) date = key(stamp(s[1] + "1200") + (n - (n === 0 && +s[2] < 500 ? 1 : 0)) * DAY); // the 01 UTC update still belongs to the day before
    const l = String(p.label || "").toUpperCase(), level = n < 3 ? { TSTM: 0.5, MRGL: 1, SLGT: 2, ENH: 3, MDT: 4, HIGH: 5 }[l] : /^(0?\.15|15%?)$/.test(l) ? 2 : /^(0?\.30?|30%?)$/.test(l) ? 3 : 0; // SPC: from day 4 on, 15% is like "slight" and 30% like "enhanced"
    if (level) areas.push({ level, shapes: shapes(geometry) });
  }
  return { date: date || key(outlookDay(now) + n * DAY), issued, areas };
}
const no = (why = "") => new Response("This isn't available right now." + (why && ` (${why})`), { status: 502, headers: { "Cache-Control": "no-store" } });
async function outlooks() {
  const now = Date.now(), read = (path, layers, parse) => Promise.all(layers.map((l, n) => ask(path, l).then((f) => parse(f, n, now)).catch((e) => { console.error("risk", String(e)); return null; })));
  const [flood, storm] = await Promise.all([read("hazards/wpc_precip_hazards", FLOOD, floodDay), read("outlooks/SPC_wx_outlks", STORM, stormDay)]);
  if (!flood[0] && !storm[0]) return no();
  const whole = [...flood, ...storm].every(Boolean); // a day that didn't answer stays null, and the app says so
  return new Response(JSON.stringify({ flood, storm }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${whole ? 900 : 60}, stale-while-revalidate=300`, "Netlify-Vary": "query=none" } });
}
const PICTURE = { rain: "ExcessiveRainfall", lightning: "Lightning" };
export default async (req, { params }) => {
  if (!params?.hazard) return outlooks();
  if (!PICTURE[params.hazard] || !/^[1-7]$/.test(params.day)) return new Response("Not here", { status: 404 });
  try {
    const r = await fetch(`https://www.weather.gov/images/sju/ghwo/${PICTURE[params.hazard]}Day${params.day}.jpg`, { headers: { "User-Agent": "MarceloWXTV weather app (marcelowx.com)", Accept: "image/jpeg,image/*" }, signal: AbortSignal.timeout(9e3) }), made = Date.parse(r.headers.get("Last-Modified") || "");
    if (!r.ok || !/^image\/jpeg/.test(r.headers.get("Content-Type") || "")) throw Error(String(r.status));
    return new Response(r.body, { headers: { "Content-Type": "image/jpeg", ...(made ? { "X-Made": String(made) } : {}), "Cache-Control": "public, max-age=600", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=900, stale-while-revalidate=300", "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("ghwo", params.hazard, params.day, String(e)); return no(String(e?.message || e).slice(0, 80)); }
};
export const config = { path: ["/api/risk", "/api/ghwo/:hazard/:day"] };
