/* Hurricanes for the weather app, from the National Hurricane Center (NHC).
   /api/storms/now               the storms that are active, from CurrentStorms.json
   /api/storms/al152017/15       everything about one storm in one advisory: cone, forecast points, watches and warnings,
                                 where it has been, and the tracks of the computer models at that time
   Every storm keeps its files for years, so a past one (María is the practice storm) goes through exactly the same steps as a live one. */
import { inflateRawSync, gunzipSync } from "node:zlib";

const NHC = "https://www.nhc.noaa.gov/", FTP = "https://ftp.nhc.noaa.gov/atcf/", H = 36e5;
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(8e3) }); if (!r.ok) throw Object.assign(Error(`${r.status} ${u}`), { status: r.status }); return Buffer.from(await r.arrayBuffer()); };
function kml(b) { // the text file inside a KMZ, which is a zip
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw Error("not a zip");
  for (let p = b.readUInt32LE(e + 16), n = b.readUInt16LE(e + 10); n--; p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32)) {
    if (!/\.kml$/i.test(b.toString("utf8", p + 46, p + 46 + b.readUInt16LE(p + 28)))) continue;
    const h = b.readUInt32LE(p + 42), s = h + 30 + b.readUInt16LE(h + 26) + b.readUInt16LE(h + 28), d = b.subarray(s, s + b.readUInt32LE(p + 20));
    return (b.readUInt16LE(p + 10) ? inflateRawSync(d) : d).toString("utf8");
  }
  throw Error("no KML inside");
}
const ZONES = { UTC: 0, GMT: 0, AST: -4, EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7, HST: -10, HDT: -9, CVT: -1 }, MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
const when = (h, m, half, zone, month, d, y) => Date.UTC(+y, MONTHS.indexOf(month.slice(0, 3)) / 3, +d, (+h % 12) + (/P/i.test(half) ? 12 : 0) - (ZONES[zone] ?? 0), +m);
const pairs = (t) => t.trim().split(/\s+/).map((p) => p.split(",").slice(0, 2).map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));
const marks = (t) => [...t.matchAll(/<Placemark[\s\S]*?<\/Placemark>/g)].map((m) => m[0]), one = (t, re) => re.exec(t)?.[1]?.trim() ?? null;

export function readTrack(t) {
  const info = (k) => one(t, new RegExp(`<Data name="${k}">\\s*<value>([^<]*)<`)), a = /(\d{1,2})(\d\d) (AM|PM) (\w{3,4}) \w{3} (\w{3}) (\d{1,2}) (\d{4})/.exec(info("pubAdvTime") || "");
  const points = marks(t).filter((m) => /<Point>/.test(m)).map((m) => {
    const v = /Valid at:\s*(\d{1,2}):(\d\d) (AM|PM) (\w{3,4}) (\w+) (\d{1,2}), (\d{4})/.exec(m), [lon, lat] = pairs(one(m, /<coordinates>([\s\S]*?)</))[0], n = (re) => { const x = one(m, re); return x === null ? null : +x; };
    return { hour: n(/(\d+) hr Forecast/) ?? 0, t: v ? when(...v.slice(1)) : null, lon, lat, kt: n(/Maximum Wind:\s*(\d+) knots/), mph: n(/Maximum Wind:\s*\d+ knots \((\d+) mph/), gust: n(/Wind Gusts:\s*\d+ knots \((\d+) mph/), style: one(m, /<styleUrl>#(\w+)</) };
  }).sort((p, q) => p.hour - q.hour);
  if (!points.length) throw Error("no points in the track");
  const issued = a ? when(...a.slice(1)) : points[0].t; points[0].t = issued;
  return { name: info("stormName"), type: info("stormType"), issued, moving: info("stormMovement"), mb: +info("minimumPressure") || null, points };
}
export const readCone = (t) => marks(t).flatMap((m) => [...m.matchAll(/<outerBoundaryIs>[\s\S]*?<coordinates>([\s\S]*?)</g)].map((c) => pairs(c[1]))).filter((r) => r.length > 3);
export const readWarnings = (t) => marks(t).flatMap((m) => { const kind = one(m, /<styleUrl>#(\w+)</); return /^(HWR|HWA|TWR|TWA)$/.test(kind) ? [...m.matchAll(/<(LineString|LinearRing|Point)>[\s\S]*?<coordinates>([\s\S]*?)</g)].map((c) => ({ kind, line: pairs(c[2]) })).filter((w) => w.line.length) : []; });
const degree = (s) => (/[SW]$/.test(s) ? -1 : 1) * parseInt(s, 10) / 10, atcf = (d) => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), +d.slice(8, 10));
export function readPast(text, until) {
  const out = new Map();
  for (const l of text.split("\n")) { const c = l.split(",").map((x) => x.trim()); if (c[4] !== "BEST" || !c[2]) continue; const t = atcf(c[2]); if (t < until) out.set(t, { t, lon: degree(c[7]), lat: degree(c[6]), kt: +c[8], type: c[10] }); }
  return [...out.values()].sort((a, b) => a.t - b.t);
}
/* Models: [name shown, its codes in the NHC's list, the best one first]. "I" ones are the last run moved up to now, as forecasters see them */
const MODELS = [["GFS", "AVNI", "AVNO"], ["Euro", "EMXI", "EMX", "EMX2"], ["UKMET", "UKMI", "EGRI", "EGRR", "UKM"], ["Canadian", "CMCI", "CMC"], ["Navy", "NVGI", "NVGM"], ["HWRF", "HWFI", "HWRF"], ["HMON", "HMNI", "HMON"], ["HAFS-A", "HFAI", "HFSA"], ["HAFS-B", "HFBI", "HFSB"], ["Google DeepMind", "GDMI", "GDMN"], ["Consensus", "TVCN", "TVCA", "TVCX"]];
export function readModels(text, issued) {
  const by = {};
  for (const l of text.split("\n")) {
    const c = l.split(",", 9).map((x) => x.trim()); if (c.length < 9 || !c[2] || !/^\w+$/.test(c[4])) continue;
    const t = atcf(c[2]); if (t > issued || issued - t > 9 * H) continue;
    const lat = degree(c[6]), lon = degree(c[7]); if (!lat && !lon) continue;
    ((by[t] ||= {})[c[4]] ||= new Map()).set(+c[5], [lon, lat]);
  }
  const times = Object.keys(by).map(Number).sort((a, b) => b - a), line = (m) => [...m.entries()].filter(([h]) => h <= 168).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  let best = null;
  for (const t of times) { const lines = MODELS.flatMap(([name, ...codes]) => { const k = codes.find((c) => by[t][c]?.size > 2); return k ? [{ name, code: k, line: line(by[t][k]) }] : []; }); if (lines.length > (best?.lines.length || 0) + (best ? 2 : 0)) best = { run: t, lines, ensemble: Object.keys(by[t]).filter((k) => /^AP\d\d$/.test(k)).map((k) => line(by[t][k])).filter((l) => l.length > 2) }; }
  return best;
}
const plain = async (urls) => { let last; for (const u of urls) try { const b = await get(u); return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString("utf8"); } catch (e) { last = e; } throw last; };

async function advisory(id, adv) {
  const N = String(parseInt(adv, 10)).padStart(3, "0") + adv.replace(/\d/g, "").toUpperCase(), year = id.slice(4), graphics = `${NHC}storm_graphics/api/${id.toUpperCase()}_${N}adv_`;
  const maybe = (p) => p.catch((e) => { if (e.status !== 404) console.warn("storms", id, adv, e); return null; });
  const [track, cone, ww, past, decks] = await Promise.all([
    get(graphics + "TRACK.kmz").then((b) => readTrack(kml(b))), maybe(get(graphics + "CONE.kmz").then((b) => readCone(kml(b)))), maybe(get(graphics + "WW.kmz").then((b) => readWarnings(kml(b)))),
    maybe(plain([`${FTP}btk/b${id}.dat`, `${FTP}archive/${year}/b${id}.dat.gz`])), maybe(plain([`${FTP}aid_public/a${id}.dat.gz`, `${FTP}archive/${year}/a${id}.dat.gz`])),
  ]);
  return { id, adv: parseInt(adv, 10), label: adv.toUpperCase(), ...track, cone: (cone || []).map((r) => { const step = Math.max(1, Math.floor(r.length / 260)), out = r.filter((_, i) => i % step === 0).map((c) => c.map((v) => +v.toFixed(2))); out.push(out[0]); return out; }), warnings: ww || [], past: past ? readPast(past, track.issued) : [], models: decks ? readModels(decks, track.issued) : null };
}
export function listStorms(json) {
  return (json.activeStorms || []).map((s) => { const m = /_(\d+[A-Z]?)adv_/i.exec(s.trackCone?.kmzFile || s.forecastTrack?.kmzFile || ""); return { id: String(s.id).toLowerCase(), name: s.name, type: s.classification, adv: m ? m[1] : s.forecastTrack?.advNum || s.publicAdvisory?.advNum, kt: +s.intensity || null, mb: +s.pressure || null, lat: s.latitudeNumeric, lon: s.longitudeNumeric, dir: s.movementDir, speed: s.movementSpeed, url: s.publicAdvisory?.url }; }).filter((s) => /^[a-z]{2}\d{6}$/.test(s.id) && s.adv);
}
export default async (req, context) => {
  const { id, adv } = context.params, send = (o, keep) => Response.json(o, { headers: { "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${keep}, stale-while-revalidate=300`, "Netlify-Vary": "query=none" } });
  try {
    if (id === "now") return send({ storms: listStorms(JSON.parse((await get(NHC + "CurrentStorms.json")).toString("utf8"))) }, 180);
    if (!/^(al|ep|cp)\d{6}$/.test(id) || !/^\d{1,3}[a-z]?$/i.test(adv || "")) return new Response("Not here", { status: 404 });
    const a = await advisory(id, adv); return send(a, Date.now() - a.issued > 2 * 864e5 ? 2592000 : 600); // the models of a new advisory arrive over the next hours
  } catch (e) {
    console.error("storms", id, adv, e);
    return new Response("This isn't available right now.", { status: e.status === 404 ? 404 : 502, headers: { "Cache-Control": "no-store" } });
  }
};
export const config = { path: ["/api/storms/:id", "/api/storms/:id/:adv"] };
