/* More official outlooks for the weather app's map, as shapes, and the sea
   /api/outlook/fire      SPC's fire weather outlook, today and tomorrow (lower 48)
   /api/outlook/winter    WPC's Winter Storm Severity Index: the expected impact for the next 3 days (lower 48)
   /api/outlook/temp, /rain   CPC: warmer or colder, wetter or drier than normal, for days 6-10, days 8-14, the month and the season
   /api/outlook/drought   CPC's seasonal drought outlook (Puerto Rico too)
   /api/marine/buoys      NDBC's buoys and coastal stations, the newest reading of each
   /api/marine/alerts     marine and beach alerts, with the shape of their zones
   An outlook is { steps: [{ start, end, issued, areas: [{ c: code, shapes }] } or null when it didn't answer] } */
const V = "https://mapservices.weather.noaa.gov/vector/rest/services/", WWA = "https://mapservices.weather.noaa.gov/eventdriven/rest/services/WWA/watch_warn_adv", NDBC = "https://www.ndbc.noaa.gov/", DAY = 864e5, UA = { "User-Agent": "MarceloWXTV weather app (marcelowx.com)" };
const ask = async (home, layer, { where = "1=1", fields = "*", loose = 0.03 } = {}) => { const r = await fetch(`${home}/MapServer/${layer}/query?where=${encodeURIComponent(where)}&outFields=${fields}&outSR=4326&maxAllowableOffset=${loose}&geometryPrecision=2&f=geojson`, { headers: UA, signal: AbortSignal.timeout(15e3) }), j = r.ok ? await r.json() : null; if (!Array.isArray(j?.features)) throw Error(`${home.split("/").pop()} ${layer}: ${r.status}`); return j.features; };
/* The government's map server answers "nothing" for a few seconds while it loads new data. For maps that are never empty: ask again, and never take that as an answer */
const sure = async (...q) => { for (let i = 0; i < 4; i++) { if (i) await new Promise((r) => setTimeout(r, 1500 * i)); const f = await ask(...q); if (f.length) return f; } throw Error("empty: " + q.slice(0, 2).join(" ").split("/").pop()); };
/* Rings that shrank to nothing when simplified are left out */
const wide = (r) => { if (r.length < 4) return false; let a = 0; for (let i = 1; i < r.length; i++) a += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return Math.abs(a) > 2e-3; };
const shapes = (g) => (g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []).map((p) => (wide(p[0]) ? p.filter(wide) : null)).filter(Boolean);
const gather = (features, code) => { const all = new Map(); for (const f of features) { const c = code(f.properties); if (!c) continue; const s = shapes(f.geometry); if (s.length) all.set(c, [...(all.get(c) || []), ...s]); } return [...all].map(([c, s]) => ({ c, shapes: s })); };
const stamp = (s) => { const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(s || ""); return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5]) : null; };
const zulu = (s) => { const m = /^(\d\d)Z (\d{4})\/(\d\d)\/(\d\d)$/.exec(s || ""); return m ? Date.UTC(m[2], m[3] - 1, m[4], m[1]) : null; };

export function readFire(wind, dry) { // elevated, critical, extreme; dry thunderstorms, isolated or scattered
  const p = [...wind, ...dry].map((f) => f.properties), end = Math.max(0, ...p.map((x) => stamp(x.expire) || 0)) || null, made = p.map((x) => stamp((/_(\d{8})_(\d{4})/.exec(x.idp_source || "") || []).slice(1).join(""))).filter(Boolean);
  return { start: end && end - DAY, end, issued: made.length ? Math.max(...made) : null, areas: [...gather(wind, (x) => ({ 5: "elevated", 8: "critical", 10: "extreme" })[x.dn]), ...gather(dry, (x) => ({ 5: "dry1", 8: "dry2" })[x.dn])] };
}
export function readWinter(f) {
  const p = f[0]?.properties || {}; return { start: zulu(p.start_time), end: zulu(p.end_time), issued: zulu(p.issue_time), areas: gather(f, (x) => ({ "WINTER WEATHER AREA": "area", MINOR: "minor", MODERATE: "moderate", MAJOR: "major", EXTREME: "extreme" })[x.impact]) };
}
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), RUN = "JFMAMJJASONDJF";
export function season(s) { // "Jan 2027" or "JFM 2027" -> the first and last day
  let m = /^([A-Z][a-z]{2})\w* (\d{4})$/.exec(s || ""); if (m) { const k = MONTHS.indexOf(m[1]); return k < 0 ? [null, null] : [Date.UTC(m[2], k, 1), Date.UTC(m[2], k + 1, 0)]; }
  m = /^([A-Z]{3}) (\d{4})$/.exec(s || ""); const k = m ? RUN.indexOf(m[1]) : -1; return k < 0 ? [null, null] : [Date.UTC(m[2], k, 1), Date.UTC(m[2], k + 3, 0)];
}
export function readClimate(f) {
  const p = f[0]?.properties || {}, [a, b] = p.valid_seas ? season(p.valid_seas) : [p.start_date, p.end_date];
  return { start: a ?? null, end: b ?? null, issued: p.fcst_date ?? null, areas: gather(f, (x) => { const side = { Above: "above", Below: "below" }[x.cat]; return side ? side + (x.prob >= 60 ? 3 : x.prob >= 40 ? 2 : 1) : x.cat === "EC" ? "even" : /normal/i.test(x.cat || "") ? "normal" : ""; }) };
}
export function readDrought(f) {
  const p = f[0]?.properties || {}, made = Date.parse((p.fcst_date || "").replace(/^(\d+)\/(\d+)\/(\d+)$/, "$3-$1-$2T12:00Z")) || null, year = made && new Date(made).getUTCFullYear(); let end = made && Date.parse(`${p.target}, ${year} 12:00 UTC`) || null; if (end && end < made) end = Date.parse(`${p.target}, ${year + 1} 12:00 UTC`);
  return { start: made, end, issued: made, areas: gather(f, (x) => ({ Removal: "gone", Improvement: "better", Persistence: "stays", Development: "new" })[x.outlook]) };
}
const soft = (label, p) => p.catch((e) => { console.error("outlook", label, String(e)); return null; });
const CPC = (what) => { const t = what === "temp"; return [["cpc_6_10_day_outlk", t ? 0 : 1], ["cpc_8_14_day_outlk", t ? 0 : 1], [t ? "cpc_mthly_temp_outlk" : "cpc_mthly_precip_outlk", 0], [t ? "cpc_sea_temp_outlk" : "cpc_sea_precip_outlk", 0]].map(([s, l]) => soft(s, sure(V + "outlooks/" + s, l, { loose: 0.08 }).then(readClimate))); };
const RUNS = {
  fire: () => [[1, 2], [4, 5]].map(([w, d]) => soft("fire " + w, Promise.all([sure(V + "fire_weather/SPC_firewx", w), ask(V + "fire_weather/SPC_firewx", d)]).then(([a, b]) => readFire(a, b)))),
  winter: () => [1, 2, 3].map((l) => soft("winter " + l, ask(V + "outlooks/wpc_wssi", l, { fields: "impact,issue_time,start_time,end_time" }).then(readWinter))),
  temp: () => CPC("temp"), rain: () => CPC("rain"), drought: () => [soft("drought", sure(V + "outlooks/cpc_drought_outlk", 4, { loose: 0.05 }).then(readDrought))],
};

/* Buoys. latest_obs.txt: STN LAT LON YYYY MM DD hh mm WDIR WSPD GST WVHT DPD APD MWD PRES PTDY ATMP WTMP ... in metric units, MM for nothing */
/* The newest row often has only the wind: waves and water come once or twice an hour. "hours" are the files with every row of the last hours, newest first */
export function readBuoys(text, names = {}, now = Date.now(), hours = []) {
  const past = new Map(); // station -> its newest waves and water temperature
  for (const file of hours) { let h = null; for (const l of file.split("\n")) { const c = l.trim().split(/\s+/); if (l[0] === "#") { h ||= Object.fromEntries(c.map((x, i) => [x.replace("#", ""), i])); continue; } if (!h || c.length < 10 || (c[h.WVHT] === "MM" && c[h.WTMP] === "MM")) continue;
    const t = Date.UTC(c[1], c[2] - 1, c[3], c[4], c[5]); if (!(now - t < 3 * 36e5)) continue; const p = past.get(c[0]) || past.set(c[0], {}).get(c[0]), v = (x) => { const n = parseFloat(c[h[x]]); return Number.isFinite(n) ? n : null; };
    if (v("WVHT") !== null && !(p.tw >= t)) { p.tw = t; p.wave = v("WVHT"); p.per = v("DPD"); } else if (p.tw && p.per === null && v("DPD") !== null && p.tw - t < 36e5) p.per = v("DPD"); if (v("WTMP") !== null && !(p.ts >= t)) { p.ts = t; p.sea = v("WTMP"); } } }
  const lines = text.trim().split("\n"), head = lines[0].replace("#", "").trim().split(/\s+/), k = Object.fromEntries(head.map((h, i) => [h, i])), out = [];
  for (const l of lines) {
    if (l[0] === "#") continue; const c = l.trim().split(/\s+/), v = (h) => { const n = parseFloat(c[k[h]]); return Number.isFinite(n) ? n : null; }, lat = v("LAT"), lon = v("LON"), t = Date.UTC(c[3], c[4] - 1, c[5], c[6], c[7]);
    if (!(lat > 8 && lat < 60 && lon > -170 && lon < -50) || !(now - t < 3 * 36e5)) continue; const old = past.get(c[0]) || {}, wave = v("WVHT") ?? old.wave ?? null, sea = v("WTMP") ?? old.sea ?? null, wind = v("WSPD"); if (wave === null && sea === null) continue; const r1 = (x, f) => (x === null ? null : Math.round(x * f * 10) / 10);
    out.push({ id: c[0], name: (names[c[0].toLowerCase()] || "").replace(/^\d{5,} - /, ""), lat, lon, t, wave: r1(wave, 3.28084), per: v("DPD") ?? (wave === null ? null : old.per ?? null), sea: sea === null ? null : Math.round(sea * 1.8 + 32), wind: r1(wind, 2.23694), gust: r1(v("GST"), 2.23694), from: v("WDIR"), air: v("ATMP") === null ? null : Math.round(v("ATMP") * 1.8 + 32) });
  }
  return out;
}
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
export const readNames = (xml) => Object.fromEntries([...xml.matchAll(/<station\s([^>]*)>/g)].map(([, a]) => [/\bid="([^"]*)"/.exec(a)?.[1]?.toLowerCase(), unescape(/\bname="([^"]*)"/.exec(a)?.[1] || "")]).filter(([id, n]) => id && n));
async function buoys() {
  const get = async (p) => { const r = await fetch(NDBC + p, { headers: UA, signal: AbortSignal.timeout(12e3) }); if (!r.ok) throw Error(p + " " + r.status); return r.text(); };
  const now = Date.now(), file = (back) => soft("hour -" + back, get(`data/hourly2/hour_${String(new Date(now - back * 36e5).getUTCHours()).padStart(2, "0")}.txt`));
  const [obs, names, ...hours] = await Promise.all([get("data/latest_obs/latest_obs.txt"), soft("names", get("activestations.xml").then(readNames)), file(0), file(1), file(2)]); return [{ at: now, list: readBuoys(obs, names || {}, now, hours.filter(Boolean)) }, names ? 600 : 120];
}
const SEA = ["SC", "GL", "SR", "HF", "SE", "TR", "HU", "UP", "RP", "SU"];
async function alerts() {
  const f = await sure(WWA, 1, { where: `phenom in (${SEA.map((x) => `'${x}'`).join(",")})`, fields: "prod_type,phenom,sig,ends,expiration,url", loose: 0.04 }), now = Date.now(), all = new Map();
  for (const { properties: p, geometry } of f) { const id = /urn:oid:[\w.]+$/.exec(p.url || "")?.[0], ends = Date.parse(p.ends || p.expiration) || null, s = shapes(geometry); if (!id || !s.length || (ends && ends < now)) continue; const a = all.get(id) || { id, event: p.prod_type, sig: p.sig, ends, shapes: [] }; a.shapes.push(...s); all.set(id, a); }
  return [{ at: now, list: [...all.values()] }, 180];
}
/* /api/outlook/check-winter and the like: the same reading, told in a few lines, to see that a feed is well */
const brief = (d) => (d.steps ? { steps: d.steps.map((s) => s && { from: s.start && new Date(s.start).toISOString(), to: s.end && new Date(s.end).toISOString(), issued: s.issued && new Date(s.issued).toISOString(), areas: Object.fromEntries(s.areas.map((a) => [a.c, a.shapes.length])) }) } : { n: d.list.length, waves: d.list.filter((x) => x.wave != null).length, some: d.list.filter((x) => !x.id || /^(4105[2-6]|42020|42085|PTIT2)/.test(x.id)).slice(0, 9).map(({ shapes, ...x }) => ({ ...x, ...(shapes ? { shapes: shapes.length } : {}) })), ...(d.list[0]?.event ? { kinds: d.list.reduce((a, x) => ({ ...a, [x.event]: (a[x.event] || 0) + 1 }), {}) } : {}) });
export default async (req, { params }) => {
  const told = /^check-/.test(params.what || params.sea), name = (params.what || params.sea || "").replace(/^check-/, ""), run = params.what && RUNS[name], sea = params.sea && { buoys, alerts }[name]; if (!run && !sea) return new Response("Not here", { status: 404 });
  try {
    let d, keep; if (sea) [d, keep] = await sea(); else { const steps = await Promise.all(run()); if (!steps.some(Boolean)) throw Error("no answer"); d = { steps }; keep = steps.every(Boolean) ? 1200 : 60; }
    const size = told && JSON.stringify(d).length; if (told) return new Response(JSON.stringify({ size, ...brief(d) }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    return new Response(JSON.stringify(d), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${keep}, stale-while-revalidate=300`, "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("outlooks", params.what || params.sea, String(e)); return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } }); }
};
export const config = { path: ["/api/outlook/:what", "/api/marine/:sea"] };
