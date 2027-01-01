/* Model maps for the forecast model pages (/models/ and /es/modelos/), from NOAA's free HRRR, GFS and AIGFS (artificial intelligence) files
   (Amazon's open data program) and ECMWF's open data, the "Euro" and its artificial intelligence model, AIFS (CC BY 4.0: ECMWF has to be named on the page).
   /api/models/latest                     the newest complete run of each model
   /api/models/gfs/2027010112/temp/0      one map, a few hours at a time (My website/models/parts.js says which): a gzip of one line of JSON
                                          (the hours, and the isobars or heights of the maps that have them) and then one number (0 to 255) for each point of each hour
   A file is hundreds of megabytes. This reads its list first and then only the part with the field, under a megabyte.
   Netlify's CDN keeps every answer, so each group of maps is made once for everyone, and a whole loop costs 4 to 6 calls.
   The reading and the packing are the weather app's (its netlify/functions/model.mjs, on the weather-app branch): if one is corrected there, correct it here too. */
import { gzipSync } from "node:zlib";
import { readGrib } from "../lib/grib.mjs";
import { smooth, contours, centers } from "../lib/lines.mjs";
import { MODELS, FIELDS, LINES } from "../../My website/models/fields.js";
import { partsOf } from "../../My website/models/parts.js";

const pad = (n, k = 2) => String(n).padStart(k, "0"), RAD = Math.PI / 180;
const FILE = {
  hrrr: (run, h) => `https://noaa-hrrr-bdp-pds.s3.amazonaws.com/hrrr.${run.slice(0, 8)}/conus/hrrr.t${run.slice(8)}z.wrfsfcf${pad(h)}.grib2`,
  gfs: (run, h) => `https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.${run.slice(0, 8)}/${run.slice(8)}/atmos/gfs.t${run.slice(8)}z.pgrb2.0p25.f${pad(h, 3)}`,
  aigfs: (run, h, want = "") => `https://noaa-nws-graphcastgfs-pds.s3.amazonaws.com/aigfs.${run.slice(0, 8)}/${run.slice(8)}/model/atmos/grib2/aigfs.t${run.slice(8)}z.${/ mb:$/.test(want) ? "pres" : "sfc"}.f${pad(h, 3)}.grib2`, // two files each hour: the ground and the levels above
  dust: (run, h) => `https://noaa-gefs-pds.s3.amazonaws.com/gefs.${run.slice(0, 8)}/${run.slice(8)}/chem/pgrb2ap25/gefs.chem.t${run.slice(8)}z.a2d_0p25.f${pad(h, 3)}.grib2`, // GEFS-Aerosols
};
const lists = new Map(), listOf = (u) => { if (!lists.has(u)) { if (lists.size > 400) lists.clear(); lists.set(u, fetchIt(u).then((r) => r.text()).catch((e) => { lists.delete(u); throw e; })); } return lists.get(u); };
const fetchIt = async (u, headers) => { const r = await fetch(u, { headers, signal: AbortSignal.timeout(8e3) }); if (!r.ok) throw Object.assign(Error(`${r.status} ${u}`), { status: r.status }); return r; };
const EURO = ["https://storage.googleapis.com/ecmwf-open-data/", "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com/", "https://data.ecmwf.int/forecasts/"]; // the same files in three places
const ECMWF = { ecmwf: "ifs", aifs: "aifs-single" };
const euroPath = (run, h, model) => `${run.slice(0, 8)}/${run.slice(8)}z/${ECMWF[model]}/0p25/oper/${run}0000-${h}h-oper-fc`;
async function euro(run, h, [param, level], model) {
  let last;
  for (const home of EURO) try {
    const list = (await listOf(home + euroPath(run, h, model) + ".index")).trim().split("\n").map((l) => JSON.parse(l)), m = list.find((x) => (x.param === param || (param === "10fg" && /^10fg\d$/.test(x.param))) && (level ? x.levtype === "pl" && x.levelist === level : x.levtype !== "pl"));
    /* gusts are called 10fg, and 10fg3 from hour 93 */ if (!m) throw Object.assign(Error(`no ${param} at ${h}`), { status: 404 });
    const g = readGrib(new Uint8Array(await (await fetchIt(home + euroPath(run, h, model) + ".grib2", { Range: `bytes=${m._offset}-${m._offset + m._length - 1}` })).arrayBuffer()));
    if (g.lon0 !== 180) throw Error("grid starts at " + g.lon0);
    return g;
  } catch (e) { last = e; if (e.status === 404 && !/^404/.test(e.message)) throw e; }
  throw last;
}
async function euroField(run, h, f, model) {
  if (f.turn && model === "aifs") return spin(...(await Promise.all(["u", "v"].map((p) => euro(run, h, [p, "500"], model)))));
  const [g, was] = await Promise.all([euro(run, h, f.euro, model), f.since && h > f.since ? euro(run, h - f.since, f.euro, model) : null]), a = g.values, by = model === "aifs" && f.euro[0] === "tp" ? 1 : f.euro[2] || 1; // the rain of AIFS is already in millimeters
  for (let i = 0; i < a.length; i++) a[i] = (was ? Math.max(0, a[i] - was.values[i]) : a[i]) * by + (f.turn ? 1.4584e-4 * Math.sin((90 - Math.floor(i / 1440) / 4) * RAD) : 0);
  if (f.dbz) for (let i = 0; i < a.length; i++) a[i] = a[i] > 0.01 ? 10 * Math.log10(200 * a[i] ** 1.6) : -10;
  return g;
}
/* The artificial intelligence models give the wind at 500 mb but not its spin: this works it out (absolute vorticity, like NOAA's) */
export function spin(u, v) {
  const { nx, ny } = u, R = 6371229, d = Math.PI / (ny - 1), a = new Float32Array(nx * ny).fill(NaN), U = u.values, V = v.values;
  for (let j = 1; j < ny - 1; j++) { const lat = Math.PI / 2 - j * d, c = Math.cos(lat), t = Math.tan(lat), f = 1.4584e-4 * Math.sin(lat); for (let i = 0; i < nx; i++) { const p = j * nx, e = p + ((i + 1) % nx), w = p + ((i + nx - 1) % nx), k = p + i; a[k] = (V[e] - V[w]) / (2 * d * R * c) - (U[k - nx] - U[k + nx]) / (2 * d * R) + (U[k] * t) / R + f; } }
  return { ...u, values: a };
}
/* One field of any model */
const read = async (model, run, h, f) => (ECMWF[model] ? euroField(run, h, f, model) : model === "aigfs" && f.turn ? spin(...(await Promise.all(["UGRD", "VGRD"].map((k) => field(model, run, h, `:${k}:500 mb:`))))) : field(model, run, h, f.idx(h)));
async function field(model, run, h, want) {
  const url = FILE[model](run, h, want), list = (await listOf(url + ".idx")).trim().split("\n"), i = list.findIndex((l) => l.includes(want));
  if (i < 0) throw Object.assign(Error(`no ${want} at ${h}`), { status: 404 });
  const from = +list[i].split(":")[1]; let to = ""; for (let k = i + 1; k < list.length && !to; k++) { const x = +list[k].split(":")[1]; if (x > from) to = x - 1; } // some fields share a message
  return readGrib(new Uint8Array(await (await fetchIt(url, { Range: `bytes=${from}-${to}` })).arrayBuffer()));
}

/* From the model's own grid to the map's (Web Mercator). Each point keeps the place it reads from */
const LCC = (() => { const f = 38.5 * RAD, n = Math.sin(f), R = 6371229, c = (R * Math.cos(f) * Math.tan(Math.PI / 4 + f / 2) ** n) / n; const xy = (lon, lat) => { const r = c / Math.tan(Math.PI / 4 + (lat * RAD) / 2) ** n, t = n * (lon + 97.5) * RAD; return [r * Math.sin(t), -r * Math.cos(t)]; }; const [x0, y0] = xy(-122.719528, 21.138123); return (lon, lat) => { const [x, y] = xy(lon, lat); return [(x - x0) / 3000, (y - y0) / 3000]; }; })();
export const PLACE = { hrrr: LCC, gfs: (lon, lat) => [(((lon % 360) + 360) % 360) * 4, (90 - lat) * 4], ecmwf: (lon, lat) => [(((lon + 180) % 360 + 360) % 360) * 4, (90 - lat) * 4] };
PLACE.dust = PLACE.aigfs = PLACE.gfs; PLACE.aifs = PLACE.ecmwf;
const GRID = { hrrr: [1799, 1059], gfs: [1440, 721], ecmwf: [1440, 721], aigfs: [1440, 721], aifs: [1440, 721], dust: [1440, 721] }, mapped = {};
const mercY = (lat) => Math.asinh(Math.tan(lat * RAD)), latOf = (y) => Math.atan(Math.sinh(y)) / RAD;
export function toMap(model, g) {
  const { box: [w, s, e, n], width, height } = MODELS[model], [nx, ny] = GRID[model];
  if (g.nx !== nx || g.ny !== ny) throw Error(`grid ${g.nx} by ${g.ny}`);
  if (!mapped[model]) {
    const at = (mapped[model] = new Float32Array(width * height * 2)), top = mercY(n), low = mercY(s);
    for (let y = 0, k = 0; y < height; y++) { const lat = latOf(top + ((y + 0.5) / height) * (low - top)); for (let x = 0; x < width; x++) { const [i, j] = PLACE[model](w + ((x + 0.5) / width) * (e - w), lat); at[k++] = i; at[k++] = j; } }
  }
  const at = mapped[model], out = new Float32Array(width * height), a = g.values;
  for (let k = 0; k < out.length; k++) {
    const i = at[k * 2], j = at[k * 2 + 1], I = Math.floor(i), J = Math.floor(j);
    if (I < 0 || J < 0 || I >= nx - 1 || J >= ny - 1) { out[k] = NaN; continue; }
    const f = i - I, h = j - J, p = J * nx + I; out[k] = (a[p] * (1 - f) + a[p + 1] * f) * (1 - h) + (a[p + nx] * (1 - f) + a[p + nx + 1] * f) * h;
  }
  return out;
}
const timeOf = (run, h) => Date.UTC(+run.slice(0, 4), +run.slice(4, 6) - 1, +run.slice(6, 8), +run.slice(8, 10) + h);

async function latest(model) {
  const now = new Date(), step = { hrrr: 1, gfs: 6, ecmwf: 12, aigfs: 6, aifs: 6, dust: 6 }[model], last = MODELS[model].hours.at(-1), t0 = Math.floor(now / 36e5 / step) * step, tries = []; // AIGFS arrives many hours late
  for (let k = 0; k < (model === "aigfs" ? 9 : { 1: 6, 6: 4, 12: 3 }[step]); k++) tries.push(new Date((t0 - k * step) * 36e5).toISOString().slice(0, 13).replace(/\D/g, ""));
  const there = (url) => fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8e3) }).then((r) => r.ok, () => false);
  if (ECMWF[model]) for (const home of EURO) { const ok = await Promise.all(tries.map((run) => there(home + euroPath(run, last, model) + ".index"))), run = tries[ok.indexOf(true)]; if (run) return { model, run, start: timeOf(run, 0) }; }
  const ok = ECMWF[model] ? [] : await Promise.all(tries.map(async (run) => (await Promise.all((model === "aigfs" ? ["", ":500 mb:"] : [""]).map((x) => there(FILE[model](run, last, x) + ".idx")))).every(Boolean)));
  const run = tries[ok.indexOf(true)]; if (!run) throw Error("no complete run");
  return { model, run, start: timeOf(run, 0) };
}
/* One map as numbers from 0 to 255 (0 = outside the model), each stored as the step from the point before it: steps take far less room */
function steps(model, name, raw) {
  const f = FIELDS[name], v = toMap(model, raw), { width: w, height: h } = MODELS[model], flat = new Uint8Array(v.length);
  for (let y = 0, p = 0; y < h; y++) for (let x = 0, was = 0; x < w; x++, p++) { const z = f.to(v[p]), c = z !== z ? 0 : f.none !== undefined && z < f.none * 0.5 ? 1 : f.code.put(z); flat[p] = c - was; was = c; }
  return flat;
}
export function draw(model, kind, raw) {
  const L = LINES[kind], { box: [w, s, e, n], width: W0, height: H0 } = MODELS[model], cut = model === "hrrr" ? 5 : 2, full = toMap(model, raw), W = Math.floor(W0 / cut), H = Math.floor(H0 / cut);
  let a = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = L.to(full[y * cut * W0 + x * cut]);
  a = smooth(a, W, H, L.blur[model]);
  const top = mercY(n), low = mercY(s), place = ([x, y]) => [+(w + ((x * cut + 0.5) / W0) * (e - w)).toFixed(2), +latOf(top + ((y * cut + 0.5) / H0) * (low - top)).toFixed(2)];
  let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const lines = []; for (let l = Math.ceil(lo / L.step) * L.step; l <= hi; l += L.step) for (const c of contours(a, W, H, l + 1e-4)) if (c.length > 14) lines.push([l, c.filter((_, i) => i % 2 === 0 || i === c.length - 1).map(place)]);
  return { lines, centers: centers(a, W, H, L.reach, L.least).map(([x, y, v, k]) => [...place([x, y]), Math.round(v), k]) };
}
const SITE = ["hrrr", "gfs", "ecmwf", "aigfs", "aifs"], CYCLE = { hrrr: 1, gfs: 6, ecmwf: 12, aigfs: 6, aifs: 6 }, OLDEST = { hrrr: 8, gfs: 24, ecmwf: 40, aigfs: 72, aifs: 24 }; // the models of the page, every how many hours each one runs, and how old its newest run can be (AIGFS arrives many hours late)
const kept = (body, type, keep) => new Response(body, { headers: { "Content-Type": type, "Cache-Control": keep > 1e4 ? "public, max-age=86400" : "no-cache", "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${keep}, stale-while-revalidate=60`, "Netlify-Vary": "query=none" } });
const no = (text, status, keep) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...(keep ? { "Netlify-CDN-Cache-Control": `public, s-maxage=${keep}`, "Netlify-Vary": "query=none" } : {}) } });

export default async (req, context) => {
  const { model, run, field: name, part } = context.params;
  if (!model) { // the newest complete run of each model
    const all = await Promise.allSettled(SITE.map(latest)), runs = {};
    all.forEach((r, i) => (r.status === "fulfilled" ? (runs[SITE[i]] = { run: r.value.run, start: r.value.start }) : console.error("models latest", SITE[i], String(r.reason))));
    return Object.keys(runs).length ? kept(JSON.stringify({ runs }), "application/json", 600) : no("This isn't available right now.", 502);
  }
  // Only what the page can ask for gets an answer, and a wrong address is kept too, so it can't be asked again and again
  const f = FIELDS[name], age = /^\d{10}$/.test(run || "") ? Date.now() - timeOf(run, 0) : NaN, hours = SITE.includes(model) && f?.models.includes(model) && /^\d$/.test(part || "") ? partsOf(model, name)[+part] : null;
  if (!hours || !(age > 0 && age < OLDEST[model] * 36e5) || +run.slice(8) > 23 || +run.slice(8) % CYCLE[model]) return no("Not here", 404, 86400);
  const one = async (h) => {
    const [g, l] = await Promise.all([read(model, run, h, f), f.lines ? (ECMWF[model] ? euro(run, h, LINES[f.lines][model], model) : field(model, run, h, LINES[f.lines][model])) : null]);
    return { hour: h, valid: timeOf(run, h), data: steps(model, name, g), lines: l ? draw(model, f.lines, l) : undefined };
  };
  const done = [], todo = [...hours]; // four hours at a time, so the files in memory stay few
  await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) { const h = todo.shift(); try { done.push(await one(h)); } catch (e) { console.error("models", model, run, name, h, String(e)); } } }));
  if (!done.length) return no("This isn't available right now.", 502);
  done.sort((a, b) => a.hour - b.hour);
  const { width: w, height: h } = MODELS[model], head = JSON.stringify({ model, run, field: name, w, h, frames: done.map(({ hour, valid, lines }) => ({ hour, valid, lines })) }) + "\n";
  return kept(gzipSync(Buffer.concat([Buffer.from(head), ...done.map((d) => d.data)]), { level: 6 }), "application/octet-stream", done.length === hours.length ? 172800 : 300); // an hour that failed is tried again soon
};
export const config = { path: ["/api/models/latest", "/api/models/:model/:run/:field/:part"], method: "GET" };
