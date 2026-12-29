/* What people saw, for the weather app: /api/floods (flooding) and /api/reports (tornadoes, hail, wind damage, snow and ice …)
   Local Storm Reports of the last 24 hours . National Weather Service offices write them from what emergency managers,
   police, trained spotters and the public tell them, so each one is a real place with water, not a forecast.
   First choice: Iowa State University's copy (minutes old, whole text, says who reported). Second: the NWS's own map service (every 30 minutes). */
const IEM = "https://mesonet.agron.iastate.edu/geojson/lsr.geojson?hours=24";
const NWS = "https://mapservices.weather.noaa.gov/vector/rest/services/obs/nws_local_storm_reports/MapServer/0/query?outFields=lsr_validtime,descript,loc_desc,state,remarks,magnitude,units&f=json&where=";
const HOURS = 24;
const tidy = (s) => (s || "").replace(/\*+\s*(\d+) FATAL[^*]*\*+/g, "Deaths reported: $1. ").replace(/\*+\s*(\d+) INJ[^*]*\*+/g, "Injuries reported: $1. ").replace(/&&|\*+/g, " ").replace(/\s*Elevation:? [\d.,]+ (?:feet|ft)\.?/gi, "").replace(/\s+/g, " ").trim().slice(0, 700);
const place = (s) => (/^(A[MN]|GM|P[HKMSZ]|L[CEHMOS]|SL)$/.test(s || "") ? "" : (s || "").trim()); // codes for the sea and the Great Lakes, not states
const kindOf = (s) => (/COASTAL|LAKESHORE|SURGE/i.test(s) ? "coastal" : /FLASH/i.test(s) ? "flash" : "flood");
/* The other reports: which picture each one gets. Fog, cold, surf and the like are left out */
const KINDS = [["tornado", /TORNADO|FUNNEL|SPOUT/], ["hail", /HAIL/], ["", /CHILL|FLOOD|SURGE|JAM/], ["wind", /WND|WIND|MICROBURST/], ["winter", /SNOW|ICE|SLEET|FREEZ|BLIZZARD|WINTRY/], ["rain", /HEAVY RAIN/], ["bolt", /LIGHTNING/], ["slide", /DEBRIS|LANDSLIDE|MUDSLIDE/], ["fire", /WILDFIRE/]];
export const seenKind = (s) => KINDS.find(([, re]) => re.test((s || "").toUpperCase()))?.[0] || "";
/* Some offices file a rockslide as LANDSPOUT, the next word on their list. Its own note tells them apart, so a slide never shows as a tornado */
const mended = (type, text) => (/LANDSPOUT/i.test(type || "") && /slide|rock|mud\b|boulder/i.test(text || "") ? "LANDSLIDE" : (type || "").toUpperCase());
const size = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n >= 0.01 ? n : null; };
/* -> [{ t, lon, lat, kind, at: "4 SSW Combes", state, by, text }], newest first; a corrected report takes the place of the first one */
export function readIem(j, now = Date.now(), wet = true) {
  const all = new Map();
  for (const { properties: p } of j.features) {
    const kind = wet ? (/FLOOD|SURGE/i.test(p.typetext) ? kindOf(p.typetext) : "") : seenKind(mended(p.typetext, p.remark)); if (!kind) continue;
    const id = [p.valid, p.lon, p.lat, wet ? "" : p.typetext].join(" "), was = all.get(id); if (was && was.id >= p.product_id) continue;
    all.set(id, { id: p.product_id, t: Date.parse(p.valid), lon: +p.lon, lat: +p.lat, kind, ...(wet ? {} : { type: mended(p.typetext, p.remark), mag: size(p.magf), unit: p.unit || "" }), at: p.city || "", state: place(p.st || p.state), by: p.source || "", text: tidy(p.remark) });
  }
  return clean([...all.values()].map(({ id, ...r }) => r), now, wet);
}
export const readNws = (j, now = Date.now(), wet = true) => clean(j.features.map(({ attributes: a, geometry: g }) => ({ t: a.lsr_validtime, lon: +g.x.toFixed(3), lat: +g.y.toFixed(3), kind: wet ? kindOf(a.descript) : seenKind(mended(a.descript, a.remarks)), ...(wet ? {} : { type: mended(a.descript, a.remarks), mag: size(a.magnitude), unit: (a.units || "").trim().toLowerCase() }), at: (a.loc_desc || "").trim(), state: place(a.state), by: "", text: tidy(a.remarks) })).filter((r) => r.kind), now, wet);
const clean = (list, now, wet = true) => list.filter((r, i) => !list.some((o, k) => o.type === r.type && o.lon === r.lon && o.lat === r.lat && o.t === r.t && k !== i && ((/^Corrects/i.test(o.text) && !/^Corrects/i.test(r.text)) || (o.text === r.text && k < i)))) // the corrected one counts
  .filter((r) => Number.isFinite(r.t + r.lon + r.lat) && now - r.t < HOURS * 36e5 && r.t - now < 36e5).sort((a, b) => b.t - a.t).slice(0, 1500).map((r) => (wet ? r : { ...r, text: r.text.slice(0, 420) }));
export default async (req) => {
  const wet = !/\/reports$/.test(new URL(req.url).pathname);
  for (const [url, read, wait] of [[IEM, readIem, 9e3], [NWS + encodeURIComponent(wet ? "upper(descript) like '%FLOOD%'" : "1=1"), readNws, 12e3]]) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(wait), headers: { "User-Agent": "MarceloWXTV weather app (marcelowx.com)" } }); if (!r.ok) throw Error(`${r.status} ${url}`);
    const j = await r.json(); if (!Array.isArray(j.features)) throw Error("no list " + url);
    return new Response(JSON.stringify({ at: Date.now(), from: read === readIem ? "iem" : "nws", reports: read(j, Date.now(), wet) }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=180, stale-while-revalidate=120", "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("floods", e); }
  return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } });
};
export const config = { path: ["/api/floods", "/api/reports"] };
