/* Flood reports for the weather app: /api/floods
   Local Storm Reports of the last 24 hours that speak of flooding. National Weather Service offices write them from what emergency managers,
   police, trained spotters and the public tell them, so each one is a real place with water, not a forecast.
   First choice: Iowa State University's copy (minutes old, whole text, says who reported). Second: the NWS's own map service (every 30 minutes). */
const IEM = "https://mesonet.agron.iastate.edu/geojson/lsr.geojson?hours=24";
const NWS = "https://mapservices.weather.noaa.gov/vector/rest/services/obs/nws_local_storm_reports/MapServer/0/query?where=" + encodeURIComponent("upper(descript) like '%FLOOD%'") + "&outFields=lsr_validtime,descript,loc_desc,state,remarks&f=json";
const HOURS = 24;
const tidy = (s) => (s || "").replace(/\*+\s*(\d+) FATAL[^*]*\*+/g, "Deaths reported: $1. ").replace(/\*+\s*(\d+) INJ[^*]*\*+/g, "Injuries reported: $1. ").replace(/&&|\*+/g, " ").replace(/\s*Elevation:? [\d.,]+ (?:feet|ft)\.?/gi, "").replace(/\s+/g, " ").trim().slice(0, 700);
const place = (s) => (/^(A[MN]|GM|P[HKMSZ]|L[CEHMOS]|SL)$/.test(s || "") ? "" : (s || "").trim()); // codes for the sea and the Great Lakes, not states
const kindOf = (s) => (/COASTAL|LAKESHORE|SURGE/i.test(s) ? "coastal" : /FLASH/i.test(s) ? "flash" : "flood");
/* -> [{ t, lon, lat, kind, at: "4 SSW Combes", state, by, text }], newest first; a corrected report takes the place of the first one */
export function readIem(j, now = Date.now()) {
  const all = new Map();
  for (const { properties: p } of j.features) {
    if (!/FLOOD|SURGE/i.test(p.typetext)) continue;
    const id = [p.valid, p.lon, p.lat].join(" "), was = all.get(id); if (was && was.id >= p.product_id) continue;
    all.set(id, { id: p.product_id, t: Date.parse(p.valid), lon: +p.lon, lat: +p.lat, kind: kindOf(p.typetext), at: p.city || "", state: place(p.st || p.state), by: p.source || "", text: tidy(p.remark) });
  }
  return clean([...all.values()].map(({ id, ...r }) => r), now);
}
export const readNws = (j, now = Date.now()) => clean(j.features.map(({ attributes: a, geometry: g }) => ({ t: a.lsr_validtime, lon: +g.x.toFixed(3), lat: +g.y.toFixed(3), kind: kindOf(a.descript), at: (a.loc_desc || "").trim(), state: place(a.state), by: "", text: tidy(a.remarks) })), now);
const clean = (list, now) => list.filter((r, i) => !list.some((o, k) => o.lon === r.lon && o.lat === r.lat && o.t === r.t && k !== i && ((/^Corrects/i.test(o.text) && !/^Corrects/i.test(r.text)) || (o.text === r.text && k < i)))) // the corrected one counts
  .filter((r) => Number.isFinite(r.t + r.lon + r.lat) && now - r.t < HOURS * 36e5 && r.t - now < 36e5).sort((a, b) => b.t - a.t).slice(0, 1500);
export default async () => {
  for (const [url, read, wait] of [[IEM, readIem, 9e3], [NWS, readNws, 12e3]]) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(wait), headers: { "User-Agent": "MarceloWXTV weather app (marcelowx.com)" } }); if (!r.ok) throw Error(`${r.status} ${url}`);
    const j = await r.json(); if (!Array.isArray(j.features)) throw Error("no list " + url);
    return new Response(JSON.stringify({ at: Date.now(), from: read === readIem ? "iem" : "nws", reports: read(j) }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=180, stale-while-revalidate=120", "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("floods", e); }
  return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/floods" };
