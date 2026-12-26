/* The surface map of the weather app.
   /api/surface/fronts    fronts, highs and lows: the Weather Prediction Center's coded surface analysis (CODSUS), every three hours
   /api/surface/stations  the newest report of every airport station in and around the United States (aviationweather.gov, METAR)
   Both sources are public but a browser can't read them from another site. Netlify's CDN keeps each answer for a few minutes. */
import { gunzipSync } from "node:zlib";

const CODSUS = ["https://tgftp.nws.noaa.gov/data/raw/as/asus02.kwbc.cod.sus.txt", "https://www.wpc.ncep.noaa.gov/discussions/codsus_hr"];
const METARS = "https://aviationweather.gov/data/cache/metars.cache.csv.gz";
const BOX = [-172, 7, -52, 72]; // west, south, east, north
const KIND = { COLD: "cold", WARM: "warm", STNRY: "stationary", OCFNT: "occluded", TROF: "trough", SQLN: "squall", DRYLN: "dry" };

export function readFronts(text, now = Date.now()) {
  const m = /VALID\s+(\d\d)(\d\d)(\d\d)Z/.exec(text);
  if (!m) throw Error("no valid time");
  const year = new Date(now).getUTCFullYear(), at = (y) => Date.UTC(y, +m[1] - 1, +m[2], +m[3]);
  const valid = at(year) - now > 2 * 864e5 ? at(year - 1) : at(year); // read in January, a December map is last year's
  const place = (s) => { const k = s.length >= 7 ? 3 : 2, d = s.length >= 7 ? 10 : 1; return [-s.slice(k) / d, s.slice(0, k) / d]; }; // 3030886 = 30.3 N, 88.6 W
  const out = { valid, highs: [], lows: [], fronts: [] };
  let part = "", mb = 0;
  for (const w of text.slice(m.index + m[0].length).split(/\s+/)) {
    if (w === "HIGHS" || w === "LOWS") { part = w.toLowerCase(); mb = 0; }
    else if (KIND[w]) { part = "front"; out.fronts.push({ kind: KIND[w], line: [] }); }
    else if (/^(WK|MDT|STG|FRMG|DSIPT)$/.test(w)) continue; // how strong it is
    else if (/^\d+$/.test(w)) {
      if (part === "front") { if (w.length >= 5) out.fronts.at(-1).line.push(place(w)); }
      else if (part) { if (w.length <= 4) mb = +w; else if (mb) out[part].push([...place(w), mb]); }
    } else if (/^[A-Z$]/.test(w)) part = ""; // anything unknown is left out, with its points
  }
  out.fronts = out.fronts.filter((f) => f.line.length > 1);
  if (!out.fronts.length && !out.highs.length) throw Error("no fronts");
  return out;
}
const COVER = { SKC: 0, CLR: 0, CAVOK: 0, FEW: 1, SCT: 2, BKN: 3, OVC: 4, OVX: 5 };
export function readStations(csv, now = Date.now()) {
  const lines = csv.split("\n"), h = lines.findIndex((l) => l.startsWith("raw_text,"));
  if (h < 0) throw Error("no table");
  const head = lines[h].trim().split(","), col = (n) => head.indexOf(n), covers = head.flatMap((n, i) => (n === "sky_cover" ? [i] : []));
  const [ID, T, LAT, LON, TC, DC, WD, WS, WG, VIS, SLP, WX] = ["station_id", "observation_time", "latitude", "longitude", "temp_c", "dewpoint_c", "wind_dir_degrees", "wind_speed_kt", "wind_gust_kt", "visibility_statute_mi", "sea_level_pressure_mb", "wx_string"].map(col);
  const num = (s) => (s === "" || s === undefined || Number.isNaN(+s) ? null : +s), best = new Map();
  for (const l of lines.slice(h + 1)) {
    const c = l.includes('"') ? [...l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map((m) => m[1] ?? m[2]) : l.split(",");
    const lat = num(c[LAT]), lon = num(c[LON]), t = Date.parse(c[T]);
    if (lat === null || lon === null || !(lon > BOX[0] && lon < BOX[2] && lat > BOX[1] && lat < BOX[3]) || !(now - t < 95 * 6e4) || num(c[TC]) === null) continue;
    const was = best.get(c[ID]); if (was && was[3] >= t) continue;
    const sky = covers.map((i) => COVER[c[i]]).filter((v) => v !== undefined);
    best.set(c[ID], [c[ID], +lon.toFixed(2), +lat.toFixed(2), t, num(c[TC]), num(c[DC]), /^VRB$/i.test(c[WD]) ? -1 : num(c[WD]), num(c[WS]), num(c[WG]), num(c[SLP]), sky.length ? Math.max(...sky) : null, (c[VIS] || "").replace("+", ""), c[WX] || ""]);
  }
  if (best.size < 50) throw Error("too few stations");
  const from = Math.floor(now / 6e4);
  return { from: from * 6e4, stations: [...best.values()].map((s) => { s[3] = from - Math.floor(s[3] / 6e4); return s; }) }; // the time becomes "minutes ago"
}

const load = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(9e3) }); if (!r.ok) throw Error(`${r.status} ${url}`); return r; };
export default async (req, context) => {
  const what = context.params.what;
  try {
    let answer, keep;
    if (what === "fronts") {
      const got = (await Promise.allSettled(CODSUS.map(async (u) => readFronts(await (await load(u)).text())))).filter((g) => g.status === "fulfilled").map((g) => g.value);
      if (!got.length) throw Error("neither source answered");
      answer = got.sort((a, b) => b.valid - a.valid)[0]; keep = 600;
    } else if (what === "stations") {
      const raw = Buffer.from(await (await load(METARS)).arrayBuffer());
      answer = readStations((raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString("utf8")); keep = 240;
    } else return new Response("Not here", { status: 404 });
    return Response.json(answer, { headers: { "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${keep}, stale-while-revalidate=600`, "Netlify-Vary": "query=none" } });
  } catch (e) {
    console.error("surface", what, e);
    return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
};
export const config = { path: "/api/surface/:what" };
