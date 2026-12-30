/* The app's map: local radars, the U.S. radar mosaic, GOES satellite, lightning and warnings.
   Radar: National Weather Service (opengeo.ncep.noaa.gov). Satellite: NOAA GOES, by way of NASA GIBS.
   Lightning: /api/flashes/ (netlify/functions/flashes.mjs). Warnings: api.weather.gov. No keys and no accounts. */
import { again } from "./again.js";
import { N as NEAR } from "./nowcast.js";
import { M, FLOOR, READ, KINDS, learner, colorTable, decode, hideOthers, mph, code, VERT, FRAG, build, fill, boltArt } from "./engine.js";
import { WARNINGS } from "./words.js";
import { tracks, apart } from "./tracks.js";
import { steps, order } from "./past.js";
import { STAR, DISK, CLOSE, lookAt, within, meshOf, linesOf, clean, blend } from "./sky.js";
import { MODELS, FIELDS, LINES, hoursOf, mixAt } from "./fields.js";

const NWS = "https://opengeo.ncep.noaa.gov/geoserver/", GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/";
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const none = () => ({ type: "FeatureCollection", features: [] });
export async function get(url, type = "json", ms = 25e3) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await (url.startsWith("/api/") ? again : fetch)(url, { signal: stop.signal, ...(type === "blob" ? {} : { cache: "no-cache" }) });
    if (!r.ok) throw Error(r.status + " " + url);
    return await r[type]();
  } finally { clearTimeout(t); }
}
const lonLat = (x, y) => [(x / M) * 180, (Math.atan(Math.sinh((y / M) * Math.PI)) * 180) / Math.PI];
const metres = (lon, lat) => [(lon / 180) * M, (M / Math.PI) * Math.asinh(Math.tan((lat * Math.PI) / 180))];
export const km = (a, b) => 111.2 * Math.hypot((a[0] - b[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), a[1] - b[1]);

/* What is on: mode "site" (one radar), "us" (all radars) or "sat" (satellite alone). sat: "off", "geo", "ir", also under the radar */
export const view = { mode: "site", site: "kbro", product: "rain", sat: "off", bolt: true, warn: true, flood: true, paths: true, reports: false, talks: false, tropics: false, outlook: "off", oday: 0, span: "1", buoys: false, sea: false, dots: false, counties: true, fronts: false, stations: false, isobars: false, model: "hrrr", field: "refl", i: 0, playing: !CALM };
export const radars = []; // [id, name, state, lon, lat]
export const siteOf = (id) => radars.find((r) => r[0] === id);
export const nearest = (at) => radars.reduce((a, b) => (km([b[3], b[4]], at) < km([a[3], a[4]], at) ? b : a));
export let map = null;
const planned = () => view.mode === "model" || view.mode === "storm"; // maps that are not "now"
let tell = () => {}; // called when something on screen changed: tell(what)
const LAYER = { rain: "sr_bref", velocity: "sr_bvel", filter: "bdhc", types: "bdhc", total: "bdsa" };
const FRAMES = 8, SIZE = [1740, 1485], REACH = [350.5e3, 299.1e3];

/* ---------- Times and pictures from the NWS ---------- */
async function timesOf(space, layer) { // oldest first
  const xml = await get(`${NWS}${space}/${layer}/ows?service=wms&version=1.3.0&request=GetCapabilities`, "text");
  return (/<Dimension[^>]*name="time"[^>]*>([^<]+)</.exec(xml) || ["", ""])[1].split(",").map((s) => s.trim()).filter((s) => Date.parse(s)).sort();
}
const picture = (space, layer, box, size, t) => `${NWS}${space}/${layer}/ows?service=WMS&version=1.1.1&request=GetMap&layers=${layer}&styles=&format=image/png8&transparent=true&srs=EPSG:3857&width=${size[0]}&height=${size[1]}&bbox=${box}&time=${t}`;
async function read(url, value) {
  for (let go = 0; ; go++) {
    try {
      const blob = await get(url, "blob");
      if (!/image/.test(blob.type)) throw Error("Not an image");
      return await decode(blob, value);
    } catch (e) { if (go) throw e; await wait(1200); }
  }
}

/* ---------- One radar ---------- */
const shelf = {}, typed = {}; // "kbro rain" -> its scans, oldest first: { t, data, w, h, tex }
const boxOf = (id) => { const s = siteOf(id), [x, y] = metres(s[3], s[4]), k = 1 / Math.cos((s[4] * Math.PI) / 180); return [x - REACH[0] * k, y - REACH[1] * k, x + REACH[0] * k, y + REACH[1] * k]; };
const scans = () => (long() ? past.list : shelf[view.site + " " + view.product] || []);
const totals = learner(); // the storm total keeps the NWS's own colours
async function getScan(id, kind, t) {
  const box = boxOf(id), at = Date.parse(t);
  let when = null, gap = 0; // what each echo is, from this scan or the closest one within 12 minutes
  if (kind === "rain") for (const v of typed[id] || []) { const m = Math.abs(Date.parse(v) - at) / 6e4; if (m < 12 && (!when || m < gap)) { when = v; gap = m; } }
  const [f, types] = await Promise.all([
    read(picture(id, `${id}_${LAYER[kind]}`, box, SIZE, t), kind === "total" ? totals.value : READ[kind]),
    when ? read(picture(id, `${id}_${LAYER.filter}`, box, [867, 739], when), READ.filter).catch(() => null) : null,
  ]);
  if (kind === "rain") hideOthers(f, types, gap, 780);
  return { t: at, id: t, rough: kind === "rain" && (!types || gap > 0), fresh: true, ...f };
}
function drop(f) { const gl = map.painter?.context?.gl; f.parts?.forEach(drop); if (f.tex && gl) gl.deleteTexture(f.tex); f.data = f.tex = null; }
let job = 0;
async function loadSite(first) {
  if (long()) return loadPast();
  const mine = ++job, id = view.site, kind = view.product, key = id + " " + kind;
  const list = (shelf[key] = shelf[key] || []);
  if (first) { view.i = Math.max(0, list.length - 1); tell(list.length ? "frames" : "loading"); }
  try {
    const [all, sorted] = await Promise.all([timesOf(id, `${id}_${LAYER[kind]}`), kind === "rain" ? timesOf(id, `${id}_${LAYER.filter}`).catch(() => []) : []]);
    if (mine !== job) return;
    if (!all.length) throw Error("No radar times");
    typed[id] = sorted;
    const want = kind === "total" ? all.slice(-1) : all.slice(-FRAMES);
    const missing = want.filter((t) => !list.some((f) => f.id === t && !(f.rough && sorted.includes(t)))).reverse(); // newest first
    const add = async (t) => {
      const f = await getScan(id, kind, t).catch(() => null);
      if (!f || mine !== job) return;
      const again = list.findIndex((g) => g.id === t);
      if (again >= 0) { drop(list[again]); list[again] = f; }
      else { const shown = list[view.i], onLast = view.i >= list.length - 1; list.push(f); list.sort((a, b) => a.t - b.t); view.i = !shown || (onLast && f === list.at(-1)) ? list.length - 1 : list.indexOf(shown); }
      tell("frames"); map.triggerRepaint();
    };
    if (missing.length) await add(missing.shift());
    const next = async () => { while (missing.length && mine === job) await add(missing.shift()); };
    await Promise.all([next(), next(), next()]);
    if (mine !== job) return;
    const shown = list[view.i];
    for (const f of list.filter((g) => !want.includes(g.id))) { drop(f); list.splice(list.indexOf(f), 1); }
    if (!list.length) throw Error("No scans");
    view.i = Math.max(0, list.includes(shown) ? list.indexOf(shown) : list.length - 1);
    for (const k in shelf) if (k !== key && Object.keys(shelf).length > 4) { shelf[k].forEach(drop); delete shelf[k]; } // memory
    tell("frames");
  } catch (e) {
    if (mine !== job) return;
    console.warn("Radar:", key, e);
    if (!list.length) { tell("fail"); setTimeout(() => mine === job && view.mode === "site" && loadSite(first), 15e3); }
  }
}
/* ---------- Longer loops, 3 to 24 hours: NOAA's older scans of one radar (past.js reads them, away from the screen), or the national mosaic that cloudflare/past.mjs keeps ---------- */
const past = { list: [], key: "" }, MIN = 6e4, STEPS = { site: { 3: 0, 6: 10 * MIN, 12: 15 * MIN, 24: 30 * MIN }, us: { 3: 0, 6: 0, 12: 20 * MIN, 24: 30 * MIN } }, OLD = [870, 742];
export const long = () => view.span !== "1" && ((view.mode === "site" && view.product !== "total") || view.mode === "us");
let pastJob = 0, reader = null, asks = 0; const waits = {};
const readOld = (what) => new Promise((ok, no) => { // -> the numbers of one older scan
  reader ||= Object.assign(new Worker("/app/past-worker.js", { type: "module" }), { onmessage: ({ data: { n, data, error } }) => { const w = waits[n]; delete waits[n]; if (w) { clearTimeout(w.late); error ? w.no(Error(error)) : w.ok(data); } } }); const n = ++asks; waits[n] = { ok, no, late: setTimeout(() => { delete waits[n]; no(Error("late")); }, 45e3) }; reader.postMessage({ n, ...what });
});
function clearPast() { pastJob++; past.list.forEach(drop); past.list = []; past.key = ""; }
async function loadPast() {
  const { mode, site, product, span } = view, key = [mode, mode === "site" ? site + product : "", span].join(), step = STEPS[mode][span], from = () => Date.now() - span * 36e5; job++; usJob++; setReel("mosaic", []);
  if (past.key !== key) { clearPast(); past.key = key; view.i = 0; tell("loading"); } const mine = ++pastJob, mode2 = mode === "site";
  try {
    let all, make; // all: [time, ...what it takes to get it]
    if (mode2) { const { scans: s } = await get(`/api/past/site/${site.slice(1)}/${product}/${span}`, "json", 20e3); all = s; const box = boxOf(site); make = async ([t, file, types, gap]) => ({ t, w: OLD[0], h: OLD[1], fresh: true, data: await readOld({ kind: product, key: file, types, gap, box, w: OLD[0], h: OLD[1] }) }); }
    else { const { conus, carib } = await get("/api/past/us", "json", 20e3), has = new Set(carib), first = from(); all = conus.filter((t) => t >= first).map((t) => [t]); const stamp = (t) => new Date(t).toISOString().replace(/\D/g, "").slice(0, 12);
      make = async ([t]) => ({ t, parts: (await Promise.all([numbers(`/api/past/us/conus/${stamp(t)}`), has.has(t) && numbers(`/api/past/us/carib/${stamp(t)}`).catch(() => null)])).filter(Boolean).map((p) => ({ ...p, fresh: true })) }); }
    if (mine !== pastJob) return; if (!all.length) throw Error("nothing kept"); const pick = steps(all.map((a) => a[0]), step), want = new Set(pick), todo = order(all.filter((a) => want.has(a[0]) && !past.list.some((f) => f.t === a[0])));
    const next = async () => { while (todo.length && mine === pastJob) { const f = await make(todo.shift()).catch((e) => { console.warn("Older radar:", e); return null; }); if (!f || mine !== pastJob) continue; const list = past.list, shown = list[view.i], last = view.i >= list.length - 1; f.id = f.t; list.push(f); list.sort((a, b) => a.t - b.t); view.i = !shown || (last && f === list.at(-1)) ? list.length - 1 : list.indexOf(shown); tell("frames"); map.triggerRepaint(); } };
    if (!past.list.length) { const rest = todo.splice(1); await next(); todo.push(...rest); } await Promise.all([next(), next(), next(), next()]); if (mine !== pastJob) return;
    const shown = past.list[view.i]; for (const f of past.list.filter((g) => !want.has(g.t))) { drop(f); past.list.splice(past.list.indexOf(f), 1); } if (!past.list.length) throw Error("no scans"); view.i = Math.max(0, past.list.includes(shown) ? past.list.indexOf(shown) : past.list.length - 1); tell("frames");
  } catch (e) { if (mine !== pastJob) return; console.warn("Older radar:", key, e); if (!past.list.length) { tell("fail"); setTimeout(() => mine === pastJob && long() && loadPast(), 20e3); } }
}
const radarLayer = {
  id: "radar", type: "custom", renderingMode: "2d",
  onAdd(_, gl) {
    Object.assign(this, build(gl, VERT, FRAG, ["m", "a", "z", "lut", "size", "fade", "raw"]));
    this.at = [gl.getAttribLocation(this.p, "p"), gl.getAttribLocation(this.p, "q")];
    this.quad = gl.createBuffer(); this.luts = {};
  },
  wide(gl, args) { // an older national mosaic: made of latitudes and longitudes, so it is bent in strips
    const f = past.list[view.i]; if (!f) return; gl.activeTexture(gl.TEXTURE0); if (!this.luts.rain) fill(gl, (this.luts.rain = gl.createTexture()), gl.RGBA, 256, 1, colorTable("rain"), gl.NEAREST); let sent = 0;
    for (const g of [f, ...past.list]) for (const p of g.parts) if (p.fresh && (g === f || sent++ < 1)) { fill(gl, (p.tex = gl.createTexture()), gl.LUMINANCE, p.w, p.h, p.data, gl.LINEAR); p.fresh = false; p.data = null; }
    gl.useProgram(this.p); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix); gl.uniform1f(this.u.fade, 1); gl.uniform1f(this.u.raw, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    for (const p of f.parts) {
      if (!p.strip) { const [w, s, e, n] = p.box, at = [], N = 72, X = (l) => (l + 180) / 360; for (let k = 0; k <= N; k++) { const y = (1 - Math.asinh(Math.tan(((n - ((n - s) * k) / N) * Math.PI) / 180)) / Math.PI) / 2; at.push(X(w), y, 0, k / N, X(e), y, 1, k / N); } p.strip = new Float32Array(at); }
      gl.bufferData(gl.ARRAY_BUFFER, p.strip, gl.DYNAMIC_DRAW); this.at.forEach((a, k) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, k * 8); });
      [[p.tex, "a"], [p.tex, "z"], [this.luts.rain, "lut"]].forEach(([t, u], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.u[u], k); }); gl.uniform2f(this.u.size, p.w, p.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, p.strip.length / 4);
    }
    this.at.forEach((a) => gl.disableVertexAttribArray(a)); if (past.list.some((g) => g.parts.some((p) => p.fresh))) map.triggerRepaint();
  },
  render(gl, args) {
    if (view.mode === "us" && long()) return this.wide(gl, args);
    const isModel = view.mode === "model", list = isModel ? forecast.list : scans(), f = list[view.i], kind = isModel ? "model " + view.field : view.product;
    if ((view.mode !== "site" && !isModel) || !f) return;
    gl.activeTexture(gl.TEXTURE0);
    if (!this.luts[kind] || kind === "total") fill(gl, (this.luts[kind] = this.luts[kind] || gl.createTexture()), gl.RGBA, 256, 1, kind === "total" ? totals.table : isModel ? modelTable(view.field) : colorTable(kind), gl.NEAREST);
    let sent = 0;
    for (const g of [f, ...list]) { // the scan on screen first, then one more per draw
      if (!g.fresh || !g.data || sent > 1) continue;
      fill(gl, (g.tex = gl.createTexture()), gl.LUMINANCE, g.w, g.h, g.data, gl.LINEAR); g.fresh = false; sent++;
    }
    const [w, s, e, n] = (isModel ? modelBox() : boxOf(view.site)).map((v, k) => (k % 2 ? (M - v) / (2 * M) : (v + M) / (2 * M)));
    gl.useProgram(this.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([w, n, 0, 0, e, n, 1, 0, w, s, 0, 1, e, s, 1, 1]), gl.DYNAMIC_DRAW);
    this.at.forEach((a, k) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, k * 8); });
    gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix);
    [[f.tex, "a"], [f.tex, "z"], [this.luts[kind], "lut"]].forEach(([t, u], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.u[u], k); });
    gl.uniform2f(this.u.size, f.w, f.h); gl.uniform1f(this.u.fade, 1); gl.uniform1f(this.u.raw, isModel ? 0.25 : kind === "rain" ? 0 : 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.at.forEach((a) => gl.disableVertexAttribArray(a));
    if (list.some((g) => g.fresh)) map.triggerRepaint();
  },
};
export function valueAt([lon, lat], all) { // all: also what is too little to have a color
  // what the radar sees at a point: null = outside or not on, 0 = nothing
  if (view.mode === "model") {
    const f = forecast.list[view.i], [w, s, e, n] = modelBox(), [x, y] = metres(lon, lat); if (!f || !f.data) return null;
    const c = Math.floor(((x - w) / (e - w)) * f.w), r = Math.floor(((n - y) / (n - s)) * f.h), v = c < 0 || r < 0 || c >= f.w || r >= f.h ? 0 : f.data[r * f.w + c], F = FIELDS[view.field];
    if (!v) return null; const x1 = F.code.get(v); return !all && F.none !== undefined && x1 < (F.radar ? FLOOR : F.none) ? 0 : { field: view.field, value: x1 };
  }
  const f = scans()[view.i];
  if (view.mode !== "site" || !f || !f.data || view.product === "total") return null;
  const [w, s, e, n] = boxOf(view.site), [x, y] = metres(lon, lat), c = Math.floor(((x - w) / (e - w)) * f.w), r = Math.floor(((n - y) / (n - s)) * f.h);
  if (c < 0 || r < 0 || c >= f.w || r >= f.h) return null;
  const v = f.data[r * f.w + c];
  if (!v) return 0;
  if (view.product === "rain") return v < code(FLOOR) ? 0 : { dbz: v / 3 - 10 };
  if (view.product === "types") return { kind: KINDS[v - 1][2] };
  return v === 1 ? 0 : { mph: mph(v) };
}

/* ---------- Models: each hour is one picture of numbers (netlify/functions/model.mjs), drawn like the radar ---------- */
export const forecast = { list: [], run: null, start: 0, key: "" };
const modelBox = () => { const [w, s, e, n] = MODELS[view.model].box; return [...metres(w, s), ...metres(e, n)]; };
export function modelTable(name) {
  const f = FIELDS[name]; if (f.radar) return colorTable("rain");
  const t = new Uint8Array(1024);
  for (let i = 1; i < 256; i++) { const v = f.code.get(i), a = f.none === undefined ? 0.8 : v < f.none ? 0 : Math.min(0.86, 0.45 + (0.41 * (v - f.none)) / Math.max(f.none, (f.stops[1][0] - f.none) || 1)); t.set([...mixAt(f.stops, v), a * 255], i * 4); }
  return t;
}
export async function numbers(url) {
  const blob = await get(url, "blob"), all = new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), cut = all.indexOf(10), info = JSON.parse(new TextDecoder().decode(all.subarray(0, cut))), data = all.slice(cut + 1);
  for (let y = 0, p = 0; y < info.h; y++) for (let x = 0, was = 0; x < info.w; x++, p++) was = data[p] = (data[p] + was) & 255; // sent as steps from point to point
  return { ...info, data };
}
let modelJob = 0;
export const covered = (model, [lon, lat]) => { const [w, s, e, n] = MODELS[model].cover; return lon > w && lon < e && lat > s && lat < n; };
const dustOf = {}; // the days ahead of the dust forecast, for the card on the Forecast screen
export async function dustAhead([lon, lat]) { // -> [{ t, v }], one a day, early in the afternoon (18 UTC)
  if (!covered("dust", [lon, lat])) return null;
  const { run, start } = await get("/api/model/dust/latest", "json", 20e3), [W0, S0, E0, N0] = MODELS.dust.box, [w, s] = metres(W0, S0), [e, n] = metres(E0, N0), [x, y] = metres(lon, lat);
  const hours = MODELS.dust.hours.filter((h) => new Date(start + h * 36e5).getUTCHours() === 18 && start + h * 36e5 > Date.now() - 12 * 36e5);
  const days = await Promise.all(hours.map((h) => (dustOf[run + h] ||= numbers(`/api/model/dust/${run}/dust/${h}`).catch((err) => { delete dustOf[run + h]; throw err; })).catch(() => null)));
  const out = days.filter(Boolean).map((f) => { const v = f.data[Math.floor(((n - y) / (n - s)) * f.h) * f.w + Math.floor(((x - w) / (e - w)) * f.w)], a = v ? FIELDS.dust.code.get(v) : null; return { t: f.valid, v: a === null ? null : a < FIELDS.dust.none ? 0 : a }; }).filter((d) => d.v !== null);
  if (!out.length) throw Error("no dust maps"); return out;
}
async function loadModel(first) {
  const mine = ++modelJob, { model, field, ahead } = view, key = model + " " + field + (ahead ? " ahead" : ""); // ahead: only the hours to come (Simple mode)
  if (forecast.key !== key) { const f = forecast.list[view.i]; forecast.hold = f && !view.playing ? f.t : null; forecast.list.forEach(drop); // the same moment stays on screen, to compare two models or maps
    forecast.list = []; forecast.key = key; view.i = 0; }
  if (!forecast.list.length) { tell("loading"); map.getSource("mlines").setData(none()); map.getSource("mcenters").setData(none()); }
  try {
    const { run, start } = await get(`/api/model/${model}/latest`, "json", 20e3); if (mine !== modelJob) return;
    if (forecast.run !== run) { forecast.list.forEach(drop); forecast.list = []; view.i = 0; }
    forecast.run = run; forecast.start = start;
    const missing = hoursOf(model, field).filter((h) => (!ahead || start + h * 36e5 > Date.now() - 18e5) && !forecast.list.some((f) => f.hour === h)); let bad = 0;
    const off = (t) => Math.abs(t - forecast.hold); if (forecast.hold) missing.sort((a, b) => off(start + a * 36e5) - off(start + b * 36e5));
    const next = async () => {
      while (missing.length && mine === modelJob) {
        const h = missing.shift();
        const [f, l] = await Promise.all([numbers(`/api/model/${model}/${run}/${field}/${h}`).catch(() => null), FIELDS[field].lines ? get(`/api/model/${model}/${run}/lines-${FIELDS[field].lines}/${h}`, "json").catch(() => null) : null]);
        if (mine !== modelJob) return;
        if (!f) { bad++; continue; }
        const list = forecast.list, was = list[view.i]; list.push({ t: f.valid, hour: h, id: h, w: f.w, h: f.h, data: f.data, fresh: true, lines: l }); list.sort((a, b) => a.t - b.t); view.i = forecast.hold ? list.reduce((a, f, i) => (off(f.t) < off(list[a].t) ? i : a), 0) : Math.max(0, list.indexOf(was));
        modelLines(); tell("frames"); map.triggerRepaint();
      }
    };
    await Promise.all([next(), next(), next(), next()]);
    if (mine === modelJob && !forecast.list.length) throw Error(bad + " maps failed");
  } catch (e) { console.warn("Model:", key, e); if (mine === modelJob && !forecast.list.length) { tell("fail"); setTimeout(() => mine === modelJob && view.mode === "model" && loadModel(first), 20e3); } }
}
const asLines = (l) => ({ type: "FeatureCollection", features: (l?.lines || []).map(([v, c]) => ({ type: "Feature", properties: { v: String(v), bold: v % 20 === 0 ? 1 : 0 }, geometry: { type: "LineString", coordinates: c } })) });
const asCenters = (l) => ({ type: "FeatureCollection", features: (l?.centers || []).map(([x, y, v, k]) => ({ type: "Feature", properties: { n: k, mb: v, rank: k === "H" ? -v : v - 2030 }, geometry: { type: "Point", coordinates: [x, y] } })) });
/* The temperature and wind gust maps of the models carry their numbers: one at each town that has room, and it changes with the hour */
let spots = [], mine = null; // mine: where the red dot of the person's place is, so it does not cover a number
export const markMine = (at) => { mine = at; drawNumbers(); };
const numbered = () => view.mode === "model" && (view.field === "temp" || view.field === "gust");
export function drawNumbers() {
  if (!map?.getSource("numbers") || !numbered()) return;
  map.getSource("numbers").setData({ type: "FeatureCollection", features: spots.map(([p, z]) => { const v = valueAt([p[1], p[2]], true), f = v && v.value; return { type: "Feature", geometry: { type: "Point", coordinates: [p[1], p[2]] }, properties: { n: p[0], z, named: Math.max(z, p[4]), up: mine && km([p[1], p[2]], mine) < 20 ? 1 : 0, v: !v ? "" : v.field === "gust" ? String(Math.round(f)) : Math.round(surface.celsius ? ((f - 32) * 5) / 9 : f) + "°" } }; }) });
}
function modelLines() { drawNumbers(); const f = forecast.list[view.i]; if (f) { map.getSource("mlines").setData(asLines(f.lines)); map.getSource("mcenters").setData(asCenters(f.lines)); } }
export const isobars = { at: 0, key: "" };
async function loadIsobars() { // for the surface map: the newest GFS run, at the hour that is closest to now
  try {
    const { run, start } = await get("/api/model/gfs/latest", "json", 20e3), h = Math.max(0, Math.min(120, Math.round((Date.now() - start) / 36e5))), key = run + " " + h;
    if (key === isobars.key && isobars.data) return view.isobars && !planned() && map.getSource("mlines").setData(isobars.data);
    const l = await get(`/api/model/gfs/${run}/lines-mslp/${h}`, "json"); Object.assign(isobars, { key, at: l.valid, data: asLines(l) });
    if (view.isobars && !planned()) { map.getSource("mlines").setData(isobars.data); map.getSource("mcenters").setData(none()); tell("surface"); }
  } catch (e) { console.warn("Isobars:", e); }
}

/* ---------- Hurricanes: the National Hurricane Center's advisories, one after another (netlify/functions/storms.mjs) ---------- */
export const storm = { id: "", practice: false, list: [], models: true, home: null };
export const CATEGORY = [["TD", "#5ebaff"], ["TS", "#00e6d8"], [1, "#ffffb8"], [2, "#ffe05c"], [3, "#ffb52e"], [4, "#ff7d1f"], [5, "#ff4d6d"]];
export const category = (kt) => (kt >= 137 ? 6 : kt >= 113 ? 5 : kt >= 96 ? 4 : kt >= 83 ? 3 : kt >= 64 ? 2 : kt >= 34 ? 1 : 0); // a place in the list above
export const WATCHES = { HWR: "#ff2020", HWA: "#ff8ad8", TWR: "#3f7bff", TWA: "#ffe640" };
export const MODEL_COLORS = { GFS: "#4da3ff", Euro: "#ff5fd2", UKMET: "#b98cff", Canadian: "#ff8a5c", Navy: "#7ee0c0", HWRF: "#9be15d", HMON: "#e3d35a", "HAFS-A": "#ff6b6b", "HAFS-B": "#5ff0ff", "Google DeepMind": "#ffffff", Consensus: "#ffd400" };
let stormJob = 0, stamped = () => "";
export async function openStorm(id, advisories, practice, words) { // advisories: their numbers, oldest first
  const mine = ++stormJob; stamped = words; Object.assign(storm, { id, practice, list: [], home: null }); view.mode = "storm"; view.i = 0; apply(); drawStorm(); tell("loading");
  const missing = practice ? [...advisories] : [...advisories].reverse();
  const next = async () => {
    while (missing.length && mine === stormJob) {
      const a = missing.shift(), d = await get(`/api/storms/${id}/${a}`, "json", 25e3).catch((e) => (console.warn("Storm:", a, e), null));
      if (!d || mine !== stormJob) continue;
      const was = storm.list[view.i], onLast = view.i >= storm.list.length - 1; storm.list.push({ t: d.issued, id: a, data: d }); storm.list.sort((x, y) => x.t - y.t);
      view.i = Math.max(0, !practice && onLast ? storm.list.length - 1 : storm.list.indexOf(was));
      if (view.mode !== "storm") return;
      if (!storm.home) { const b = new maplibregl.LngLatBounds(); [...d.points.map((p) => [p.lon, p.lat]), ...d.cone.flat()].forEach((c) => b.extend(c)); storm.home = b; map.fitBounds(b, { padding: { top: 130, bottom: 270, left: 30, right: 60 }, maxZoom: 6, duration: 700, pitch: 0 }); }
      drawStorm(); tell("frames");
    }
  };
  await Promise.all([next(), next(), next()]);
  if (mine === stormJob && !storm.list.length) tell("fail");
}
export function drawStorm() {
  const f = view.mode === "storm" && storm.list[view.i]?.data, put = (id, features) => map.getSource(id)?.setData({ type: "FeatureCollection", features });
  const point = (c, properties) => ({ type: "Feature", properties, geometry: { type: "Point", coordinates: c } }), line = (c, properties = {}) => ({ type: "Feature", properties, geometry: { type: "LineString", coordinates: c } });
  if (!f) return ["h-cone", "h-ww", "h-ens", "h-models", "h-ends", "h-past", "h-dots", "h-track", "h-points", "h-now"].forEach((id) => put(id, []));
  const M = storm.models && f.models, now = f.points[0];
  put("h-cone", f.cone.map((r) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [r] } })));
  put("h-ww", ["TWA", "TWR", "HWA", "HWR"].flatMap((k) => f.warnings.filter((w) => w.kind === k && w.line.length > 1).map((w) => line(w.line, { color: WATCHES[k] }))));
  put("h-ens", M ? M.ensemble.map((l) => line(l)) : []);
  put("h-models", M ? M.lines.map((l) => line(l.line, { color: MODEL_COLORS[l.name] })) : []);
  put("h-ends", M ? M.lines.map((l) => point(l.line.at(-1), { n: l.name, color: MODEL_COLORS[l.name] })) : []);
  const past = [...f.past.filter((p) => p.t < f.issued).map((p) => ({ c: [p.lon, p.lat], kt: p.kt })), { c: [now.lon, now.lat], kt: now.kt }];
  put("h-past", past.length > 1 ? [line(past.map((p) => p.c))] : []); put("h-dots", past.slice(0, -1).map((p) => point(p.c, { color: CATEGORY[category(p.kt)][1] })));
  put("h-track", f.points.length > 1 ? [line(f.points.map((p) => [p.lon, p.lat]))] : []);
  put("h-points", f.points.slice(1).map((p, i) => point([p.lon, p.lat], { i: i + 1, color: CATEGORY[category(p.kt)][1], n: ["D", "S", "1", "2", "3", "4", "5"][category(p.kt)], when: stamped(p.t), rank: i })));
  put("h-now", [point([now.lon, now.lat], { i: 0, icon: "hurricane " + category(now.kt) })]);
}
const spiral = (k) => draw(56, 56, (g) => { // the hurricane symbol of the weather maps, open for a tropical storm
  const c = CATEGORY[k][1]; g.translate(28, 28); g.lineCap = "round"; g.lineJoin = "round";
  const arms = () => { for (const s of [0, Math.PI]) { g.save(); g.rotate(s); g.beginPath(); g.moveTo(11, 0); g.bezierCurveTo(11, -14, 2, -21, -13, -22); g.bezierCurveTo(-6, -18, -4, -14, -6, -9); g.closePath(); g.restore(); if (arms.fill) g.fill(); else g.stroke(); } g.beginPath(); g.arc(0, 0, 11.5, 0, 7); if (arms.fill) g.fill(); else g.stroke(); };
  g.strokeStyle = "#000"; g.lineWidth = 6; arms(); g.fillStyle = c; arms.fill = true; if (k) arms(); else { g.beginPath(); g.arc(0, 0, 11.5, 0, 7); g.fill(); }
  g.fillStyle = "#000"; g.font = '700 14px "Inter Display Bold",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(["D", "S", "1", "2", "3", "4", "5"][k], 0, 0.8);
});
function stormLayers(F, halo) {
  const wide = ["interpolate", ["linear"], ["zoom"], 3, 1.6, 7, 3], round = { "line-join": "round", "line-cap": "round" };
  return [
    { id: "h-cone", type: "fill", source: "h-cone", paint: { "fill-color": "#fff", "fill-opacity": 0.2 } }, { id: "h-cone-edge", type: "line", source: "h-cone", layout: round, paint: { "line-color": "#fff", "line-width": 1.8 } },
    { id: "h-ens", type: "line", source: "h-ens", layout: round, paint: { "line-color": "rgba(150,190,235,.38)", "line-width": 1 } },
    { id: "h-ww-case", type: "line", source: "h-ww", layout: round, paint: { "line-color": "#000", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 5, 7, 10] } }, { id: "h-ww", type: "line", source: "h-ww", layout: round, paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 3.4, 7, 7] } },
    { id: "h-models", type: "line", source: "h-models", layout: round, paint: { "line-color": ["get", "color"], "line-width": wide, "line-opacity": 0.95 } },
    { id: "h-past", type: "line", source: "h-past", layout: round, paint: { "line-color": "#c9c9d2", "line-width": 2 } }, { id: "h-dots", type: "circle", source: "h-dots", paint: { "circle-radius": 4, "circle-color": ["get", "color"], "circle-stroke-color": "#000", "circle-stroke-width": 1.2 } },
    { id: "h-track-case", type: "line", source: "h-track", layout: round, paint: { "line-color": "#000", "line-width": 5 } }, { id: "h-track", type: "line", source: "h-track", layout: round, paint: { "line-color": "#fff", "line-width": 2.6 } },
    { id: "h-ends", type: "symbol", source: "h-ends", layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 12.5, "text-variable-anchor": ["bottom", "left", "right", "top"], "text-radial-offset": 0.5 }, paint: { "text-color": ["get", "color"], ...halo } },
    { id: "h-points", type: "circle", source: "h-points", paint: { "circle-radius": 11, "circle-color": ["get", "color"], "circle-stroke-color": "#000", "circle-stroke-width": 2 } },
    { id: "h-times", type: "symbol", source: "h-points", layout: { "text-field": ["get", "when"], "text-font": F, "text-size": 13, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 1.15, "text-justify": "auto", "symbol-sort-key": ["get", "rank"] }, paint: { "text-color": "#fff", ...halo } },
    { id: "h-letters", type: "symbol", source: "h-points", layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 14, "text-allow-overlap": true, "text-padding": 7 }, paint: { "text-color": "#000" } },
    { id: "h-now", type: "symbol", source: "h-now", layout: { "icon-image": ["get", "icon"], "icon-allow-overlap": true } },
  ];
}

/* ---------- All radars together: the NWS mosaics, tile by tile, in the app's colours ---------- */
const MOSAICS = [["conus", [-130, 20, -60, 55]], ["carib", [-90, 10, -60, 25]], ["alaska", [-176, 50, -126, 72]], ["hawaii", [-164, 15, -151, 26]]];
const paint = colorTable("rain");
async function mosaicTile(url) {
  const [, t, z, x, y] = /^mosaic:\/\/([^/]+)\/(\d+)\/(\d+)\/(\d+)$/.exec(url), side = (2 * M) / 2 ** z, w = x * side - M, n = M - y * side, box = [w, n - side, w + side, n];
  const [west, north] = lonLat(w, n), [east, south] = lonLat(w + side, n - side), S = 512;
  const on = MOSAICS.filter(([, b]) => west < b[2] && east > b[0] && south < b[3] && north > b[1]);
  const got = await Promise.all(on.map(([m]) => read(picture(m, `${m}_bref_qcd`, box, [S, S], decodeURIComponent(t)), READ.rain).catch(() => null)));
  if (on.length && got.every((g) => !g)) throw Error("No tile");
  const out = new ImageData(S, S), low = code(12);
  for (const g of got) if (g) for (let i = 0; i < g.data.length; i++) {
    const v = g.data[i];
    if (v > low && paint[v * 4 + 3] > out.data[i * 4 + 3] - 1) out.data.set(paint.subarray(v * 4, v * 4 + 4), i * 4);
  }
  return { data: await createImageBitmap(out) };
}

/* ---------- Pictures in time (mosaic and satellite): one map layer per moment, and only one of them seen ---------- */
const reels = { mosaic: { list: [], alpha: 0.92 }, sat: { list: [], alpha: 1 } };
function setReel(name, list, source) {
  const reel = reels[name], keep = new Set(list.map((f) => f.key));
  for (const f of reel.list) if (!keep.has(f.key)) { map.removeLayer(f.key); map.removeSource(f.key); }
  for (const f of list) if (!map.getSource(f.key)) {
    map.addSource(f.key, { type: "raster", ...source(f) });
    map.addLayer({ id: f.key, type: "raster", source: f.key, paint: { "raster-opacity": 0, "raster-fade-duration": 0, "raster-opacity-transition": { duration: 0 } } }, name === "sat" ? "under-radar" : "county");
  }
  reel.list = list;
}
function showReel(name, i) { reels[name].list.forEach((f, k) => map.setPaintProperty(f.key, "raster-opacity", k === i ? reels[name].alpha : 0)); }
let usJob = 0;
async function loadMosaic(first) {
  if (long()) return loadPast();
  const mine = ++usJob;
  if (first && !reels.mosaic.list.length) tell("loading");
  try {
    const all = await timesOf("conus", "conus_bref_qcd"), end = Date.parse(all.at(-1)), pick = [];
    if (mine !== usJob || view.mode !== "us") return;
    for (let k = 7; k >= 0; k--) { const t = all.reduce((a, b) => (Math.abs(Date.parse(b) - (end - k * 6e5)) < Math.abs(Date.parse(a) - (end - k * 6e5)) ? b : a)); if (!pick.includes(t)) pick.push(t); }
    const old = reels.mosaic.list, onLast = first || view.i >= old.length - 1, was = old[view.i];
    const list = pick.map((t) => ({ t: Date.parse(t), key: "mosaic " + t, time: t }));
    setReel("mosaic", list, (f) => ({ tiles: [`mosaic://${encodeURIComponent(f.time)}/{z}/{x}/{y}`], tileSize: 512, maxzoom: 8 }));
    view.i = onLast ? list.length - 1 : Math.max(0, list.findIndex((f) => was && f.t >= was.t));
    showReel("mosaic", view.i); tell("frames");
  } catch (e) {
    console.warn("U.S. radar:", e);
    if (mine === usJob && view.mode === "us" && !reels.mosaic.list.length) { tell("fail"); setTimeout(() => mine === usJob && view.mode === "us" && loadMosaic(first), 15e3); }
  }
}
const SATS = { geo: ["GeoColor", 7], ir: ["Band13_Clean_Infrared", 6], b02: ["Band2_Red_Visible_1km", 7], fire: ["FireTemp", 7] };
let satJob = 0, satOn = "";
async function loadSat(first) {
  const mine = ++satJob, kind = view.sat;
  if (kind === "off") return clearSat(); if (STAR[kind]) return loadStar(first, mine); if (goes.list.length) dropGoes();
  const side = map.getCenter().lng < -114 ? "West" : "East", [band, top] = SATS[kind], layer = `GOES-${side}_ABI_${band}`, set = `GoogleMapsCompatible_Level${top}`;
  if (first && view.mode === "sat") tell("loading");
  try {
    const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const xml = await get(`${GIBS}1.0.0/${layer}/default/${set}/all/${day(-1)}--${day(1)}.xml`, "text"), times = [];
    if (mine !== satJob) return;
    for (const part of ((/<Domain>([^<]+)</.exec(xml) || ["", ""])[1]).split(",")) {
      const [a, b] = part.split("/").map((s) => Date.parse(s));
      for (let t = a; t <= (b || a); t += 6e5) times.push(t);
    }
    if (!times.length) throw Error("No satellite times");
    const old = reels.sat.list, same = satOn === layer, onLast = first || !same || view.i >= old.length - 1, was = old[view.i];
    const list = times.slice(view.mode === "sat" ? -8 : -1).map((t) => ({ t, key: `sat ${layer} ${t}` })); // under the radar only the newest one is used
    satOn = layer;
    setReel("sat", list, (f) => ({ tiles: [`${GIBS}${layer}/default/${new Date(f.t).toISOString().slice(0, 19)}Z/${set}/{z}/{y}/{x}.png`], tileSize: 384, maxzoom: top }));
    if (view.mode === "sat") view.i = onLast ? list.length - 1 : Math.max(0, list.findIndex((f) => was && f.t >= was.t));
    showReel("sat", view.mode === "sat" ? view.i : 0); tell("frames");
  } catch (e) {
    console.warn("Satellite:", e);
    if (mine === satJob && !reels.sat.list.length) { if (view.mode === "sat") tell("fail"); setTimeout(() => mine === satJob && loadSat(first), 15e3); }
  }
}
function clearSat() { satJob++; setReel("sat", []); satOn = ""; dropGoes(); }

/* The satellite's other bands: NOAA's own pictures (netlify/functions/goes.mjs), without their lines (sky.js), bent onto the map */
const goes = { list: [], key: "", kind: "", lines: {} };
function dropGoes() { goes.list.forEach(drop); goes.list = []; goes.key = goes.kind = ""; }
/* Two pictures for each moment: the whole Earth below ("base"), and over the U.S., Mexico and the Caribbean a sharper one with soft edges ("sharp").
   A piece: { wide: pixels across the whole picture, x, y, w, h: the part of it that is used, box: that part in the satellite's angles } */
const piece = (wide, tall, all, x, y, w, h) => ({ wide, x, y, w, h, id: [wide, x, y, w].join(), box: [all[0] + (x / wide) * all[2], all[1] + (y / tall) * all[3], (w / wide) * all[2], (h / tall) * all[3]] });
const oneBand = async (side, band, t, p) => { // -> the pixels of a piece
  const d = new Date(t + (p.wide === 1808 ? 0 : 6e4)).toISOString().replace(/\D/g, "").slice(0, 12), r = await fetch(`/api/goes/${side}/${band}/${d}/${p.wide}`, { signal: AbortSignal.timeout(25e3) }); if (!r.ok) throw Error(band + " " + r.status);
  const pic = await createImageBitmap(await r.blob()), c = document.createElement("canvas"); c.width = p.w; c.height = p.h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(pic, -p.x, -p.y); pic.close(); return g.getImageData(0, 0, p.w, p.h).data;
};
const shrink = (d, p, n) => { // a smaller copy, so the loop fits in a phone's memory
  if (p.w <= n) return { w: p.w, h: p.h, data: d }; const a = document.createElement("canvas"), b = document.createElement("canvas"); a.width = p.w; a.height = p.h; b.width = b.height = n; a.getContext("2d").putImageData(new ImageData(d, p.w, p.h), 0, 0);
  const g = b.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(a, 0, 0, n, n); return { w: n, h: n, data: g.getImageData(0, 0, n, n).data };
};
const starWants = () => { // which satellite, and which pieces for this view
  const m = map.getCenter(), side = m.lng < -114 ? "west" : "east", box = map.getContainer(), W = box.clientWidth, Hh = box.clientHeight, old = goes.kind === view.sat && goes.side === side && goes.want, step = (v, k, top) => Math.max(0, Math.min(top, Math.round(v / k) * k)), seen = [];
  for (let j = 0; j <= 6; j++) for (let i = 0; i <= 4; i++) { const p = map.unproject([(W * i) / 4, (Hh * j) / 6]); seen.push(lookAt(side, p.lng, Math.max(-85, Math.min(85, p.lat)))); }
  const inside = (p) => seen.every((q) => { if (!q) return false; const [x, y] = within(q, p.box); return x > 0.01 && x < 0.99 && y > 0.01 && y < 0.99; }), whole = piece(1808, 1808, DISK, 0, 0, 1808, 1808), mid = lookAt(side, m.lng, m.lat); let base = whole, sharp = null;
  if (mid) {
    const [u, v] = within(mid, DISK), part = piece(1808, 1808, DISK, step(u * 1808 - 550, 50, 708), step(v * 1808 - 550, 50, 708), 1100, 1100); if (old && old.base.w === 1100 && inside(old.base)) base = old.base; else if (inside(part)) base = part;
    const all = CLOSE[side], [a, b] = within(mid, all); if (a > -0.2 && a < 1.2 && b > -0.2 && b < 1.5) {
      sharp = piece(1250, 750, all, 0, 0, 1250, 750); if (map.getZoom() >= 5.2) { const x = a * 2500, y = b * 1500, o = old && old.sharp?.wide === 2500 && old.sharp; sharp = o && (x - o.x > 330 || !o.x) && (x - o.x < 920 || o.x === 1250) && (y - o.y > 200 || !o.y) && (y - o.y < 550 || o.y === 750) ? o : piece(2500, 1500, all, step(x - 625, 150, 1250), step(y - 375, 150, 750), 1250, 750); }
    }
  }
  return { side, base, sharp, key: [side, base.id, sharp?.id].join(" ") };
};
async function loadStar(first, mine) {
  const kind = view.sat, want = starWants(), { side, base, sharp } = want, key = kind + " " + want.key, looped = view.mode === "sat"; setReel("sat", []); satOn = "";
  if (goes.kind !== kind) dropGoes(); if (looped && !goes.list.length) tell("loading");
  const lines = (p, t) => { const id = side + p.id; if (!goes.lines[id] && Object.keys(goes.lines).length > 9) goes.lines = {}; return (goes.lines[id] ||= oneBand(side, "05", t, p).then((d) => linesOf(d, p.w, p.h)).catch((e) => { delete goes.lines[id]; throw e; })); };
  const make = async (p, at, newest) => { const mask = await lines(p, newest), all = []; for (const b of STAR[kind]) all.push(oneBand(side, b, at, p).then((d) => clean(d, p.w, p.h, mask, +b < 7 ? "gray" : b === "07" ? "short" : "", p.x, p.y, p.wide))); const got = await Promise.all(all), d = got.length > 1 ? blend(got) : got[0], s = shrink(d, p, p.wide === 1808 && innerWidth < 900 ? 1100 : 1808); return { ...s, data: new Uint8Array(s.data.buffer), box: p.box, fresh: true }; };
  try {
    const { t } = await get(`/api/goes/${side}/${STAR[kind][0]}/latest`, "json", 20e3); if (mine !== satJob) return;
    const same = goes.key === key, times = Array.from({ length: looped ? (kind === "dlc" ? 6 : 9) : 1 }, (_, i) => t - i * 6e5), old = goes.list, wasLast = first || !same || view.i >= old.length - 1; let next = same ? old.filter((f) => times.includes(f.t) || (drop(f), false)) : []; const todo = times.filter((x) => !next.some((f) => f.t === x));
    const put = () => { const was = goes.list[view.i], stay = same && was && next.includes(was); if (goes.list !== next) { goes.list.forEach((f) => next.includes(f) || drop(f)); } next.sort((a, b) => a.t - b.t); goes.list = next; Object.assign(goes, { key, kind, side, want }); if (looped) { const i = next.findIndex((f) => f.t >= (was ? was.t : 0)); view.i = first && !was || wasLast && !view.playing || i < 0 ? next.length - 1 : stay ? next.indexOf(was) : i; } tell("frames"); map.triggerRepaint(); };
    if (next.length && !todo.length) return put(); let bad = 0;
    const work = async () => { while (todo.length && mine === satJob) { const at = todo.shift(); try { const [low, high] = await Promise.all([make(base, at, t), sharp && make(sharp, at, t).catch((e) => { console.warn("Satellite, sharp:", kind, e); return null; })]); if (mine !== satJob) return; next.push({ t: at, side, parts: [low, high].filter(Boolean) }); put(); } catch (e) { bad++; console.warn("Satellite:", kind, e); } } };
    if (todo.length > 1) { const [one] = todo.splice(0, 1), rest = todo.splice(0); todo.push(one); await work(); todo.push(...rest); await Promise.all([work(), work()]); } else await work(); // the newest first, alone
    if (mine === satJob && bad && !goes.list.length) throw Error("no pictures");
  } catch (e) { console.warn("Satellite:", e); if (mine === satJob && !goes.list.length) { if (looped) tell("fail"); setTimeout(() => mine === satJob && loadSat(first), 15e3); } }
}
const goesLayer = {
  id: "goes", type: "custom", renderingMode: "2d",
  onAdd(_, gl) { // the edge of the Earth and the edges of the sharp picture fade
    Object.assign(this, build(gl, VERT, `precision highp float;varying vec2 v;uniform vec4 cut,edge;uniform sampler2D a;
      void main(){vec2 t=(v-cut.xy)/cut.zw;if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)discard;float k=1.-smoothstep(.476,.489,length(v)/.303744);
      if(edge.z>0.){vec2 q=(v-edge.xy)/edge.zw,s=min(t,1.-t),e=min(q,1.-q);k*=smoothstep(0.,.05,min(min(s.x,s.y),min(e.x,e.y)));}gl_FragColor=texture2D(a,t)*k;}`, ["m", "a", "cut", "edge"]));
    this.at = [gl.getAttribLocation(this.p, "p"), gl.getAttribLocation(this.p, "q")]; this.mesh = {};
  },
  render(gl, args) {
    const list = goes.list, f = list[view.mode === "sat" ? view.i : list.length - 1]; if (!f || !STAR[view.sat] || planned()) return; gl.activeTexture(gl.TEXTURE0); let sent = 0;
    for (const g of [f, ...list]) for (const p of g.parts) if (p.fresh && (g === f || sent++ < 1)) { fill(gl, (p.tex = gl.createTexture()), gl.RGBA, p.w, p.h, p.data, gl.LINEAR); p.fresh = false; p.data = null; }
    const m = (this.mesh[f.side] ||= (() => { const { at, tri } = meshOf(f.side), p = gl.createBuffer(), i = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, p); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri, gl.STATIC_DRAW); return { p, i, n: tri.length }; })());
    gl.useProgram(this.p); gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); this.at.forEach((a, k) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, k * 8); });
    gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix); gl.uniform1i(this.u.a, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE);
    f.parts.forEach((p, i) => { const [l, t, w, h] = CLOSE[f.side]; gl.uniform4f(this.u.cut, ...p.box); gl.uniform4f(this.u.edge, l, t, i ? w : 0, h * 0.966); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); });
    this.at.forEach((a) => gl.disableVertexAttribArray(a)); if (list.some((g) => g.parts.some((p) => p.fresh))) map.triggerRepaint();
  },
};
export const satTime = () => (view.mode !== "sat" && view.sat !== "off" ? (STAR[view.sat] ? goes.list : reels.sat.list).at(-1)?.t || null : null);

/* ---------- Around one place, for the Forecast tab: three radar pictures and the last half hour of lightning ---------- */
export async function radarNear([lon, lat], back = 0) { // -> [{ t, dbz }], oldest first, 1 km a point; null = no radar map there. back: minutes ago, for tests
  const area = MOSAICS.find(([, b]) => lon > b[0] && lon < b[2] && lat > b[1] && lat < b[3])?.[0]; if (!area) return null;
  const times = (await timesOf(area, `${area}_bref_qcd`)).map((t) => [Date.parse(t), t]), end = times.at(-1)[0] - back * 6e4, pick = [20, 10, 0].map((m) => times.reduce((a, b) => (Math.abs(b[0] - (end - m * 6e4)) < Math.abs(a[0] - (end - m * 6e4)) ? b : a)));
  const [x, y] = metres(lon, lat), r = (NEAR / 2) * 1e3 / Math.cos((lat * Math.PI) / 180), box = [x - r, y - r, x + r, y + r];
  return Promise.all([...new Set(pick)].map(async ([t, name]) => ({ t, dbz: Float32Array.from((await read(picture(area, `${area}_bref_qcd`, box, [NEAR, NEAR], name), READ.rain)).data, (v) => (v ? v / 3 - 10 : -10)) })));
}
export async function flashesNear([lon, lat]) { // null = the satellite doesn't see that place
  if (!(lon > -129 && lon < -56 && lat > 10 && lat < 51)) return null;
  const last = Math.floor(Date.now() / STEP) * STEP;
  return Promise.all([0, 1, 2, 3, 4, 5, 6].map((k) => { const t = last - k * STEP; return flash.got[t]?.final ? flash.got[t] : get("/api/flashes/" + new Date(t).toISOString().replace(/\D/g, "").slice(0, 12), "json", 20e3).catch(() => null); }));
}

/* ---------- Lightning: a bolt on every spot with flashes, white when new, then violet ---------- */
const STEP = 5 * 60e3, SPAN = 10 * 60e3, flash = { got: {}, list: [], shown: "", data: null, sent: 0, t0: 0 };
const bolts = {
  id: "bolts", type: "custom", renderingMode: "2d",
  onAdd(_, gl) {
    Object.assign(this, build(gl,
      "attribute vec4 p;uniform mat4 m;uniform float t,px;varying float age;void main(){age=clamp((t-p.z)/600.,0.,1.);gl_Position=m*vec4(p.xy,0.,1.);gl_PointSize=px*mix(1.,.72,age)*(1.+.16*min(log2(p.w),3.));}",
      `precision mediump float;varying float age;uniform sampler2D art;void main(){vec2 k=texture2D(art,gl_PointCoord).rg;float a=min(1.,k.r+k.g);if(a<.04)discard;
        vec3 c=age<.3?mix(vec3(1.),vec3(.74,.91,1.),age/.3):mix(vec3(.74,.91,1.),vec3(.6,.47,1.),(age-.3)/.7);
        float f=a*mix(1.,.75,age);gl_FragColor=vec4(c*k.r/max(a,.01)*f,f);}`, ["m", "t", "px", "art"]));
    this.at = gl.getAttribLocation(this.p, "p"); this.spots = gl.createBuffer();
  },
  render(gl, args) {
    if (!view.bolt || planned()) return; // what is happening now doesn't go on a forecast
    const px = Math.min(25, Math.max(11, 13 + (map.getZoom() - 6.6) * 4)), t = (endOf() - flash.t0) / 1e3;
    pickBolts(t, px * 1.2);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spots);
    if (flash.data) { gl.bufferData(gl.ARRAY_BUFFER, flash.data, gl.DYNAMIC_DRAW); flash.sent = flash.data.length / 4; flash.data = null; }
    if (!flash.sent) return;
    gl.activeTexture(gl.TEXTURE0);
    if (!this.art) fill(gl, (this.art = gl.createTexture()), gl.RGBA, 64, 64, boltArt(), gl.LINEAR);
    gl.useProgram(this.p);
    gl.enableVertexAttribArray(this.at); gl.vertexAttribPointer(this.at, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix);
    gl.uniform1f(this.u.t, t); gl.uniform1f(this.u.px, px * map.getPixelRatio());
    gl.bindTexture(gl.TEXTURE_2D, this.art); gl.uniform1i(this.u.art, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.POINTS, 0, flash.sent);
    gl.disableVertexAttribArray(this.at);
  },
};
function endOf() { // lightning runs up to the next picture, or up to now on the latest one
  const list = frames(), f = list[view.i], next = list[view.i + 1];
  return f && next ? Math.min(next.t, f.t + 12 * 60e3) : Date.now();
}
function pickBolts(t, size) {
  const cell = size / (512 * 2 ** (Math.round(map.getZoom() * 4) / 4)), key = t.toFixed() + " " + cell;
  if (key === flash.shown) return;
  flash.shown = key;
  const spots = new Map();
  for (let i = flash.list.length - 1; i >= 0; i--) {
    const [lon, lat, s] = flash.list[i];
    if (s > t) continue;
    if (s < t - SPAN / 1e3) break;
    const x = (lon + 180) / 360, y = 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI), k = Math.floor(x / cell) + "," + Math.floor(y / cell), was = spots.get(k);
    if (was) was[3]++; else spots.set(k, [x, y, s, 1]);
  }
  flash.data = new Float32Array([...spots.values()].reverse().flat());
}
let bolting = 0;
async function loadFlashes() { // enough pieces to go with the whole loop, the newest one again until it is final
  if (!view.bolt) return;
  const mine = ++bolting, last = Math.floor(Date.now() / STEP) * STEP, start = Math.min(frames()[0]?.t || last, last) - SPAN, want = [];
  for (let t = last; t > Math.max(start, last - 90 * 60e3) - STEP; t -= STEP) want.push(t);
  for (const k in flash.got) if (!want.includes(+k)) delete flash.got[k];
  const missing = want.filter((t) => !flash.got[t]?.final);
  const next = async () => {
    while (missing.length && mine === bolting) {
      const t = missing.shift(), a = await get("/api/flashes/" + new Date(t).toISOString().replace(/\D/g, "").slice(0, 12), "json", 20e3).catch(() => null);
      if (a && mine === bolting) flash.got[t] = a;
    }
  };
  await Promise.all([next(), next(), next()]);
  if (mine !== bolting || !Object.keys(flash.got).length) return;
  const keys = Object.keys(flash.got).map(Number), all = [];
  flash.t0 = Math.min(...keys);
  for (const k of keys) for (const [x, y, s] of flash.got[k].all || []) all.push([x / 100, y / 100, (k - flash.t0) / 1e3 + s]);
  flash.list = all.sort((a, b) => a[2] - b[2]); flash.shown = "";
  map.triggerRepaint(); tell("count");
}

/* ---------- Warnings ---------- */
export const warned = { list: null }; // null = not checked yet, false = could not check
export const corners = (g) => g.coordinates.flat(g.type === "Polygon" ? 1 : 2);
async function loadWarnings() {
  try {
    const all = await get(`https://api.weather.gov/alerts/active?status=actual&event=${encodeURIComponent(Object.keys(WARNINGS).join(","))}`, "json", 20e3);
    warned.list = all.features.filter((f) => f.geometry && WARNINGS[f.properties.event] && Date.parse(f.properties.ends || f.properties.expires) > Date.now())
      .map((f) => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id, event: f.properties.event, color: WARNINGS[f.properties.event][1], ends: f.properties.ends || f.properties.expires, area: f.properties.areaDesc || "", text: f.properties.description || "", headline: f.properties.headline || "" } }));
  } catch (e) { console.warn("Warnings:", e); if (!warned.list) warned.list = false; }
  drawWarnings(); tell("warnings");
}
const drawWarnings = () => map.getSource("warnings")?.setData(view.warn && !planned() && warned.list ? { type: "FeatureCollection", features: warned.list } : none());
/* ---------- Storm tracks: where each storm is heading, as the radar itself works it out ---------- */
export const paths = { list: [], key: "", at: 0 }; const pathOf = {};
const pathSites = () => { if (view.mode === "site") return [view.site]; if (map.getZoom() < 5.4) return []; const c = map.getCenter().toArray(); return radars.map((r) => [km([r[3], r[4]], c), r[0]]).filter((r) => r[0] < 330).sort((a, b) => a[0] - b[0]).slice(0, 3).map((r) => r[1]); };
export async function loadPaths() {
  if (!view.paths || planned() || !view.awake) return drawPaths();
  const ids = pathSites(), old = Date.now() - 75e3;
  await Promise.all(ids.map(async (id) => { const p = (pathOf[id] ||= { asked: 0, list: [] }); if (p.asked > old) return; p.asked = Date.now(); try { const d = await get("/api/tracks/" + id.slice(-3), "json", 15e3); p.list = d.t ? tracks(d, siteOf(id).slice(3, 5)) : []; } catch (e) { console.warn("Storm tracks:", id, e); } }));
  drawPaths(); tell("paths");
}
const strongAt = (id, at) => { // the strongest echo within about 8 km on the newest scan; null = that map isn't here. Leaves out light showers
  const f = shelf[id + " rain"]?.at(-1); if (!f?.data) return null; const [w, s, e, n] = boxOf(id), [x, y] = metres(...at), c = ((x - w) / (e - w)) * f.w, r = ((n - y) / (n - s)) * f.h, R = Math.round((8 / 350) * (f.w / 2)); let top = 0;
  for (let j = Math.max(0, Math.round(r - R)); j < Math.min(f.h, r + R); j++) for (let i = Math.max(0, Math.round(c - R)); i < Math.min(f.w, c + R); i++) top = Math.max(top, f.data[j * f.w + i]);
  return top / 3 - 10;
};
function drawPaths() {
  if (!map?.getSource("paths")) return;
  const on = view.paths && !planned() && !floods.practice, list = on ? apart(pathSites().flatMap((id) => (pathOf[id]?.list || []).filter((c) => { if (Date.now() - c.t > 25 * 6e4) return false; const z = strongAt(id, c.line[0]); return z === null || z >= 40; }))) : [];
  paths.list = list; const F = (type, coordinates, properties) => ({ type: "Feature", geometry: { type, coordinates }, properties });
  map.getSource("paths").setData({ type: "FeatureCollection", features: list.flatMap((c, i) => [F("LineString", c.line, { i, k: "line" }), F("Point", c.line[0], { i, k: "cell" }), ...c.line.slice(1, -1).map((p) => F("Point", p, { i, k: "tick" })), F("Point", c.line.at(-1), { i, k: "tip", to: c.to, n: c.mph + " mph" })]) });
}
const arrowArt = () => draw(20, 20, (g) => { g.beginPath(); g.moveTo(10, 1.5); g.lineTo(18, 17.5); g.lineTo(10, 13.6); g.lineTo(2, 17.5); g.closePath(); g.lineJoin = "round"; g.lineWidth = 3; g.strokeStyle = "#000"; g.stroke(); g.fillStyle = "#fff"; g.fill(); });

/* ---------- Flood reports: places where someone told the National Weather Service that there is water ---------- */
export const floods = { list: null, at: 0, practice: false }; // list: null = not checked yet, false = could not check
let real = { list: null, at: 0 };
export const floodNow = () => (floods.practice ? floods.at : Date.now());
export async function loadFloods() {
  try { const d = await get("/api/floods", "json", 25e3); real = { list: d.reports, at: d.at }; } catch (e) { console.warn("Flood reports:", e); if (!real.list || Date.now() - real.at > 45 * 6e4) real = { list: false, at: Date.now() }; }
  if (!floods.practice) Object.assign(floods, real); drawFloods(); tell("floods");
}
export async function practiceFlood(on) { // March 27, 2025: the real reports from the Rio Grande Valley
  if (on) { const d = await get("/app/data/flood-2025.json"); Object.assign(floods, { list: d.reports, at: d.at, practice: true }); } else Object.assign(floods, real, { practice: false });
  drawFloods(); drawPaths(); drawOver(); tell("floods");
}
const drawFloods = () => map?.getSource("floods")?.setData(view.flood && !planned() && floods.list ? { type: "FeatureCollection", features: floods.list.map((r, i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [r.lon, r.lat] }, properties: { i, icon: floodNow() - r.t < 6 * 36e5 ? "flood new" : "flood old", age: floodNow() - r.t } })) } : none());
const floodArt = (color) => draw(30, 30, (g) => { // a car in the water
  g.beginPath(); g.roundRect(1.5, 1.5, 27, 27, 8); g.fillStyle = color; g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(5.5, 17.5); g.lineTo(5.5, 13.2); g.lineTo(8.4, 12.2); g.lineTo(11, 7.2); g.lineTo(19, 7.2); g.lineTo(21.6, 12.2); g.lineTo(24.5, 13.2); g.lineTo(24.5, 17.5); g.closePath(); g.fill();
  g.fillStyle = color; g.beginPath(); g.moveTo(11, 12); g.lineTo(12.5, 9); g.lineTo(14.3, 9); g.lineTo(14.3, 12); g.closePath(); g.fill(); g.beginPath(); g.moveTo(15.7, 12); g.lineTo(15.7, 9); g.lineTo(17.5, 9); g.lineTo(19, 12); g.closePath(); g.fill();
  g.lineWidth = 2.1; g.lineCap = "round"; for (const y of [18.7, 23]) { g.strokeStyle = color; g.lineWidth = 4.4; wave(g, y); g.strokeStyle = "#fff"; g.lineWidth = 2; wave(g, y); }
});
const wave = (g, y) => { g.beginPath(); for (let x = 5; x <= 25; x += 0.5) g[x === 5 ? "moveTo" : "lineTo"](x, y + Math.sin(((x - 5) / 20) * Math.PI * 6) * 1.25); g.stroke(); };

/* ---------- Data overlays: storm reports, mesoscale discussions, the risk outlooks and the 7-day tropical outlook. Each loads only when it is on ---------- */
const OVER = { reports: ["/api/reports", 170e3], talks: ["/api/overlays/talks", 170e3], tropics: ["/api/overlays/tropics", 9e5], risk: ["/api/risk", 6e5], ...Object.fromEntries(["fire", "winter", "temp", "rain", "drought"].map((k) => [k, ["/api/outlook/" + k, 12e5]])), buoys: ["/api/marine/buoys", 5e5], sea: ["/api/marine/alerts", 170e3] }; // address, and how old it may get
export const over = Object.fromEntries(Object.keys(OVER).map((k) => [k, { data: null, at: 0, asked: 0 }])); // data: null = not checked, false = could not check
export const words = { storm: [], flood: [], talk: "", rain: "", odds: [] }, tints = { storm: [], flood: [] }; // set by the app, in its language
/* The outlooks that come by name instead of by level: code -> color, from the least to the most. In a rain outlook "below" is drier */
export const SHADES = {
  fire: { elevated: "#f0a51e", dry1: "#d9b27c", dry2: "#d98a4a", critical: "#ff4a3a", extreme: "#ff5fd0" },
  winter: { area: "#a9c7dd", minor: "#ffe45c", moderate: "#ff9b2f", major: "#ff4a3a", extreme: "#cf7bff" },
  temp: { even: "#a9a9b4", normal: "#d5d5dc", below1: "#a8d0f7", below2: "#5aa9ff", below3: "#5b7dff", above1: "#ffc890", above2: "#ff9440", above3: "#ff5136" },
  rain: { even: "#a9a9b4", normal: "#d5d5dc", below1: "#e6cb9c", below2: "#d3a05a", below3: "#c0803c", above1: "#a9e6ad", above2: "#57cf76", above3: "#25ad52" },
  drought: { gone: "#7fd08a", better: "#e0cfa4", new: "#ffd84a", stays: "#c98548" },
};
const wanted = (k) => (k === "risk" ? view.outlook === "storm" || view.outlook === "flood" : SHADES[k] ? view.outlook === k : view[k]);
export const waveColor = (ft) => (ft === null ? "#5a6b7d" : ft < 3 ? "#2f80c9" : ft < 6 ? "#0f9a86" : ft < 9 ? "#d98a00" : ft < 14 ? "#d9362b" : "#a02bd0"), seaColor = (sig) => ({ W: "#ff5a5a", A: "#ffb52e" })[sig] || "#4fd8d0";
export const loadOver = (keys = Object.keys(OVER).filter(wanted)) => Promise.all(keys.map((k) => {
  const o = over[k], [url, age] = OVER[k]; if (o.busy) return o.busy; if (Date.now() - o.asked < (o.data ? age : 20e3)) return; o.asked = Date.now(); // two callers wait for the same answer
  return (o.busy = (async () => { try { o.data = await get(url, "json", 25e3); o.at = Date.now(); } catch (e) { console.warn("Overlay:", k, e); if (!o.data || Date.now() - o.at > 45 * 6e4) o.data = false; } o.busy = null; })());
})).then(() => { drawOver(); tell("overlays"); });
export const seen = () => (over.reports.data?.reports || []), talksNow = () => (over.talks.data?.list || []).filter((t) => t.to > Date.now()), tropicColor = (n) => (n > 60 ? "#ff3b30" : n >= 40 ? "#ff9b2f" : "#ffe04a");
function drawOver() {
  if (!map?.getSource("outlook")) return; const on = !planned() && !floods.practice, F = (type, coordinates, properties) => ({ type: "Feature", geometry: { type, coordinates }, properties }), put = (id, list) => map.getSource(id).setData({ type: "FeatureCollection", features: list });
  const k = view.outlook, own = SHADES[k], d = on && k !== "off" && !own && over.risk.data && over.risk.data[k]?.[view.oday], step = on && own && over[k].data && over[k].data.steps[view.oday];
  put("outlook", step ? Object.keys(own).flatMap((c) => step.areas.filter((a) => a.c === c).map((a) => F("MultiPolygon", a.shapes, { color: own[c], n: words[k]?.[c] || "" }))) : d ? [...d.areas].sort((a, b) => a.level - b.level).map((a) => F("MultiPolygon", a.shapes, { level: a.level, color: a.level < 1 ? "#8fd19e" : tints[k][a.level], n: a.level >= 1 ? words[k][a.level] || "" : words.thunder || "" })) : []);
  put("talks", on && view.talks ? talksNow().map((t, i) => F("Polygon", [t.ring], { i, color: t.kind === "rain" ? "#4be38a" : "#ff9df0", n: `${t.kind === "rain" ? words.rain : words.talk} ${t.n}` })) : []);
  const T = on && view.tropics && over.tropics.data;
  put("tropics", T ? [...T.list.map((a, i) => ({ type: "Feature", geometry: a.geo, properties: { i, k: "area", color: tropicColor(a.seven), n: words.odds[a.seven > 60 ? 2 : a.seven >= 40 ? 1 : 0] || "" } })), ...T.ways.map((g) => ({ type: "Feature", geometry: g, properties: { k: "way" } })), ...T.spots.map((s) => F("Point", s.at, { k: "spot", color: tropicColor(s.seven), n: "" }))] : []);
  put("sea", on && view.sea ? (over.sea.data?.list || []).map((a, i) => F("MultiPolygon", a.shapes, { i, color: seaColor(a.sig), n: words.event?.(a.event) || a.event })) : []);
  put("buoys", on && view.buoys ? (over.buoys.data?.list || []).map((s, i) => F("Point", [s.lon, s.lat], { i, color: waveColor(s.wave), n: s.wave === null ? "" : String(Math.round(s.wave)), w: s.wave === null ? 0 : 1 })) : []);
  put("reports", on && view.reports ? seen().map((r, i) => F("Point", [r.lon, r.lat], { i, icon: "seen " + r.kind, old: Date.now() - r.t > 6 * 36e5 ? 1 : 0, rank: ["tornado", "hail", "wind"].indexOf(r.kind) < 0 ? 9 : ["tornado", "hail", "wind"].indexOf(r.kind) })) : []);
}
const badge = (color, glyph, ink = "#fff") => draw(26, 26, (g) => { g.beginPath(); g.arc(13, 13, 11.4, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = 1.8; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = g.strokeStyle = ink; g.lineCap = g.lineJoin = "round"; g.lineWidth = 2; glyph(g); });
const strokes = (g, list) => { g.beginPath(); for (const [x, y, ...rest] of list) { g.moveTo(x, y); for (let i = 0; i < rest.length; i += 2) g.lineTo(rest[i], rest[i + 1]); } g.stroke(); }, disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const SEEN = {
  tornado: () => badge("#d3141d", (g) => strokes(g, [[7, 7.6, 19, 7.6], [8.6, 11, 17.4, 11], [10.6, 14.4, 16.6, 14.4], [12.4, 17.6, 15.2, 17.6], [13.2, 20, 13.6, 20]])),
  hail: () => badge("#0c8a4a", (g) => { disc(g, 9.6, 10.4, 2.9); disc(g, 16.8, 11.6, 2.3); disc(g, 12.8, 17, 2.6); }),
  wind: () => badge("#4c3fc4", (g) => { strokes(g, [[6.4, 11, 15, 11], [6.4, 14.6, 18.6, 14.6], [8.4, 18.2, 13.6, 18.2]]); g.beginPath(); g.arc(15, 8.8, 2.2, 1.57, -2.6, true); g.stroke(); }),
  winter: () => badge("#d9f1ff", (g) => { for (const a of [0, 1.047, 2.094]) { const x = Math.cos(a) * 7, y = Math.sin(a) * 7; strokes(g, [[13 - x, 13 - y, 13 + x, 13 + y]]); } }, "#0b4f86"),
  rain: () => badge("#0a7f96", (g) => { g.beginPath(); g.moveTo(13, 5.8); g.quadraticCurveTo(18.6, 13, 18, 15.6); g.arc(13, 15.4, 5, 0.1, 3.04); g.quadraticCurveTo(7.4, 13, 13, 5.8); g.fill(); }),
  bolt: () => badge("#ffd21a", (g) => { g.beginPath(); g.moveTo(14.6, 5.4); g.lineTo(8.4, 14); g.lineTo(12.4, 14); g.lineTo(11, 20.6); g.lineTo(17.6, 11.6); g.lineTo(13.6, 11.6); g.closePath(); g.fill(); }, "#1a1a1a"),
  slide: () => badge("#8a5a2b", (g) => { g.beginPath(); g.moveTo(5.6, 18.6); g.lineTo(11.4, 8); g.lineTo(20.4, 18.6); g.closePath(); g.fill(); }),
  fire: () => badge("#e2570c", (g) => { g.beginPath(); g.moveTo(13.4, 5.2); g.quadraticCurveTo(19.4, 11, 18, 16); g.quadraticCurveTo(16.4, 20.4, 12.8, 20.2); g.quadraticCurveTo(7.6, 19.6, 8, 14.6); g.quadraticCurveTo(9.4, 15.4, 10.4, 13); g.quadraticCurveTo(12.8, 10, 13.4, 5.2); g.fill(); }),
};

/* A tapped warning: the whole area moves into the part of the map that the card leaves free, and its towns get their names */
export function frame(points, pad, maxZoom = 10.4) { // moves the map until these points fill the part that is free. -> the zoom it ends at
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), c = map.getContainer(); if (c.clientHeight - pad.top - pad.bottom < 70 || c.clientWidth - pad.left - pad.right < 70) return map.getZoom();
  const to = map.cameraForBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: pad, maxZoom }); if (!to) return map.getZoom(); map.easeTo({ ...to, duration: CALM ? 0 : 700 }); return to.zoom;
}
export function pickWarning(geo, towns, pad) {
  const src = map?.getSource("picked"); if (!src) return; if (!geo) { src.setData(none()); return; }
  const zoom = frame(corners(geo), pad);
  const shown = (map.getSource("towns")._data?.geojson || map.getSource("towns")._data)?.features || [], near = ([, x, y]) => shown.some((f) => f.properties.z <= zoom && km(f.geometry.coordinates, [x, y]) < 6); // these already have their name on the map
  src.setData({ type: "FeatureCollection", features: [{ type: "Feature", geometry: geo, properties: {} }, ...towns.filter((t) => !near(t)).slice(0, 60).map(([n, x, y], i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [x, y] }, properties: { n, i } }))] });
}
export function inView() { // warnings and flashes on the part of the map on screen
  if (planned()) return [0, 0, 0];
  const b = map.getBounds(), [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], t = (endOf() - flash.t0) / 1e3;
  const W = !view.warn || !warned.list ? 0 : warned.list.filter((f) => { const c = corners(f.geometry), x = c.map((p) => p[0]), y = c.map((p) => p[1]); return Math.min(...x) < e && Math.max(...x) > w && Math.min(...y) < n && Math.max(...y) > s; }).length;
  let F = 0;
  if (view.bolt) for (const [x, y, z] of flash.list) if (z <= t && z >= t - SPAN / 1e3 && x > w && x < e && y > s && y < n) F++;
  return [W, F, view.flood && floods.list ? floods.list.filter((r) => r.lon > w && r.lon < e && r.lat > s && r.lat < n).length : 0];
}

/* ---------- Surface map: fronts, highs and lows (Weather Prediction Center) and station reports ---------- */
export const FRONTS = { cold: "#3d8bff", warm: "#ff3b30", stationary: "#3d8bff", occluded: "#c45cff", trough: "#ffa033", squall: "#ff5fa8", dry: "#d9a066" };
export const surface = { fronts: null, stations: null, celsius: false }; // null = not here yet, false = not available
const curve = (p) => { // a smooth line through every point (Catmull-Rom)
  const out = [], at = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 8; k++) {
    const t = k / 8, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  return [...out, p.at(-1)];
};
function draw(w, h, paintIt) { const c = document.createElement("canvas"); c.width = w * 3; c.height = h * 3; const g = c.getContext("2d"); g.scale(3, 3); paintIt(g); return g.getImageData(0, 0, w * 3, h * 3); }
function frontArt() { // the line runs left to right through the middle. In the WPC's list the marks go on its left, which is up here
  const W = 30, H = 24, y = H / 2;
  const tri = (g, x, up, color) => { g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x, y - 10 * up); g.lineTo(x + 7, y); g.closePath(); g.fillStyle = color; g.strokeStyle = "rgba(0,0,0,.75)"; g.lineWidth = 1; g.stroke(); g.fill(); };
  const dome = (g, x, up, color) => { g.beginPath(); g.arc(x, y, 6.5, up > 0 ? Math.PI : 0, up > 0 ? 0 : Math.PI); g.closePath(); g.fillStyle = color; g.strokeStyle = "rgba(0,0,0,.75)"; g.lineWidth = 1; g.stroke(); g.fill(); };
  const C = FRONTS;
  return { cold: [16, (g) => tri(g, 8, 1, C.cold)], warm: [16, (g) => dome(g, 8, 1, C.warm)], occluded: [W, (g) => { tri(g, 7.5, 1, C.occluded); dome(g, 22.5, 1, C.occluded); }], stationary: [W + 14, (g) => { tri(g, 8, 1, C.cold); dome(g, 36, -1, C.warm); }],
    dry: [16, (g) => { g.beginPath(); g.arc(8, y, 6, Math.PI, 0); g.strokeStyle = C.dry; g.lineWidth = 2; g.stroke(); }] , H };
}
function barb(knots) { // the wind: half feather 5, feather 10, flag 50 knots. The staff points to where the wind comes from
  const S = 64, m = S / 2;
  return draw(S, S, (g) => {
    const stroke = (path, width) => { for (const [c, w] of [["rgba(0,0,0,.85)", width + 2.4], ["#fff", width]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(path); } };
    let k = Math.round(knots / 5) * 5; const p = new Path2D(), flags = [];
    if (k >= 5) {
      p.moveTo(m, m - 5); p.lineTo(m, 5); let y = 5; if (k === 5) y += 5;
      for (; k >= 50; k -= 50, y += 7) { const f = new Path2D(); f.moveTo(m, y); f.lineTo(m + 11, y + 1); f.lineTo(m, y + 6); f.closePath(); flags.push(f); }
      for (; k >= 10; k -= 10, y += 4.5) { p.moveTo(m, y); p.lineTo(m + 11, y - 4); }
      if (k === 5) { p.moveTo(m, y); p.lineTo(m + 6, y - 2.2); }
      stroke(p, 1.7); for (const f of flags) { stroke(f, 1.4); g.fillStyle = "#fff"; g.fill(f); }
    } else { const c = new Path2D(); c.arc(m, m, 8, 0, 7); stroke(c, 1.2); } // calm: a ring around it
  });
}
const skyArt = (cover) => draw(14, 14, (g) => { // the circle fills up with the clouds: clear, few, scattered, broken, overcast
  g.beginPath(); g.arc(7, 7, 4.8, 0, 7); g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.85)"; g.stroke(); g.fillStyle = "#111"; g.fill();
  if (cover > 0) { g.beginPath(); g.moveTo(7, 7); g.arc(7, 7, 4.8, -Math.PI / 2, -Math.PI / 2 + (Math.min(cover, 4) / 4) * 2 * Math.PI); g.closePath(); g.fillStyle = "#fff"; g.fill(); }
  g.beginPath(); g.arc(7, 7, 4.8, 0, 7); g.lineWidth = 1.6; g.strokeStyle = "#fff"; g.stroke();
});
export const thin = (list, order, room = 74) => { // the zoom from which each station has room, the ones with a pressure first
  const zoom = new Map(); order ||= [...list].sort((a, b) => (b[9] !== null) - (a[9] !== null) || (a[0][0] === "K" || a[0][0] === "T" ? 0 : 1) - (b[0][0] === "K" || b[0][0] === "T" ? 0 : 1) || (a[0] < b[0] ? -1 : 1));
  for (let z = 2; z <= 10; z += 0.5) {
    const cell = room / (512 * 2 ** z), used = new Map(), xy = (s) => [(s[1] + 180) / 360, 0.5 - Math.asinh(Math.tan((s[2] * Math.PI) / 180)) / (2 * Math.PI)], put = (x, y) => { const k = Math.floor(x / cell) + "," + Math.floor(y / cell); used.has(k) ? used.get(k).push([x, y]) : used.set(k, [[x, y]]); };
    for (const s of order) if (zoom.has(s)) put(...xy(s));
    for (const s of order) {
      if (zoom.has(s)) continue;
      const [x, y] = xy(s), a = Math.floor(x / cell), b = Math.floor(y / cell); let free = true;
      for (let i = -1; i < 2 && free; i++) for (let j = -1; j < 2 && free; j++) for (const [p, q] of used.get(a + i + "," + (b + j)) || []) if (Math.abs(p - x) < cell && Math.abs(q - y) < cell) { free = false; break; }
      if (free) { zoom.set(s, z); put(x, y); }
    }
  }
  return zoom;
};
export const degrees = (c) => (c === null ? "" : String(Math.round(surface.celsius ? c : (c * 9) / 5 + 32)));
export function drawSurface() {
  const point = (c, properties) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties }), F = surface.fronts, S = surface.stations;
  map.getSource("fronts").setData(F ? { type: "FeatureCollection", features: F.fronts.map((f) => ({ type: "Feature", properties: { kind: f.kind }, geometry: { type: "LineString", coordinates: curve(f.line) } })) } : none());
  map.getSource("centers").setData(F ? { type: "FeatureCollection", features: [...F.highs.map((h) => point([h[0], h[1]], { n: "H", mb: h[2], rank: -h[2] })), ...F.lows.map((l) => point([l[0], l[1]], { n: "L", mb: l[2], rank: l[2] - 2030 }))] } : none());
  if (!S) return map.getSource("stations").setData(none());
  const zoom = thin(S.stations);
  map.getSource("stations").setData({ type: "FeatureCollection", features: S.stations.filter((s) => zoom.has(s)).map((s) => {
    const kt = s[7] || 0, icon = `barb ${Math.min(150, Math.round(kt / 5) * 5)}`;
    if (!map.hasImage(icon)) map.addImage(icon, barb(Math.min(150, kt)), { pixelRatio: 3 });
    return point([s[1], s[2]], { id: s[0], z: zoom.get(s), icon, sky: "sky " + Math.min(4, s[10] ?? 0), turn: s[6] > 0 ? s[6] : 0, t: degrees(s[4]), d: degrees(s[5]), p: s[9] === null ? "" : String(Math.round(s[9] * 10) % 1000).padStart(3, "0"), wx: s[12] });
  }) });
}
async function loadSurface() {
  const go = async (what, on, old) => {
    if (!on) return;
    try { surface[what] = await get("/api/surface/" + what, "json", 20e3); } catch (e) { console.warn("Surface:", e); if (!old) surface[what] = false; }
  };
  await Promise.all([go("fronts", view.fronts, surface.fronts), go("stations", view.stations, surface.stations)]);
  drawSurface(); tell("surface");
}

/* ---------- The loop, whatever is in it ---------- */
export const frames = () => (view.mode === "storm" ? storm.list : view.mode === "model" ? forecast.list : view.mode === "site" ? scans() : view.mode === "us" ? (long() ? past.list : reels.mosaic.list) : STAR[view.sat] ? goes.list : reels.sat.list);
export function show(i) {
  const list = frames(); if (!list.length) return;
  forecast.hold = null; view.i = (i + list.length) % list.length;
  if (view.mode === "us") showReel("mosaic", view.i); else if (view.mode === "sat") showReel("sat", view.i); else if (view.mode === "model") modelLines(); else if (view.mode === "storm") drawStorm();
  map.triggerRepaint(); tell("frame");
}
let timer = 0;
export function run() {
  clearTimeout(timer);
  if (!view.playing || document.hidden || !view.awake || frames().length < 2) return;
  timer = setTimeout(() => { show(view.i + 1); run(); }, view.mode === "storm" ? (view.i >= frames().length - 1 ? 3200 : 1500) : view.i >= frames().length - 1 ? 1800 : long() ? Math.max(150, Math.min(430, 9e3 / frames().length)) : view.mode === "site" ? 430 : 520);
}

/* ---------- Turning things on and off ---------- */
let asked = 0;
export function apply(first = true) { // reads "view" and loads what it asks for
  asked = Date.now();
  if (view.mode !== "us") { usJob++; setReel("mosaic", []); }
  if (view.mode !== "site") job++; if (!long() && past.key) clearPast();
  if (view.mode === "sat" && view.sat === "off") view.sat = "geo";
  if (first && view.mode === "sat" && !(STAR[view.sat] && goes.kind === view.sat)) clearSat();
  if (view.mode !== "model") { modelJob++; if (first) { map.getSource("mcenters").setData(none()); map.getSource("mlines").setData((view.isobars && view.mode !== "storm" && isobars.data) || none()); } }
  if (view.mode !== "storm" && first) { stormJob++; drawStorm(); }
  if (view.mode === "model") loadModel(first); else if (view.mode === "site") loadSite(first); else if (view.mode === "us") loadMosaic(first);
  if (first && view.mode !== "sat") view.sat === "off" ? clearSat() : loadSat(first); else if (view.sat !== "off") loadSat(first);
  marks(); map.triggerRepaint();
}
export function marks() {
  const on = (id, yes) => map.getLayer(id) && map.setLayoutProperty(id, "visibility", yes ? "visible" : "none");
  on("dots", view.dots && !planned()); on("dot-names", view.dots && !planned()); on("county", view.counties);
  for (const id of ["towns", "town-dots"]) on(id, !numbered()); for (const id of ["number-names", "numbers"]) on(id, numbered()); drawNumbers();
  const fronts = view.fronts && !planned(), stations = view.stations && !planned();
  for (const id of ["front-under", "front", "front-stationary", "front-dash", "front-marks", "centers"]) on(id, fronts);
  for (const id of ["st-barb", "st-sky", "st-t", "st-d", "st-p"]) on(id, stations);
  if (view.fronts || view.stations) loadSurface();
  if (view.mode !== "model") { if (view.isobars && view.mode !== "storm") loadIsobars(); else map.getSource("mlines").setData(none()); }
  map.setPaintProperty("dots", "circle-color", ["case", ["==", ["get", "id"], view.mode === "site" ? view.site : ""], "#ff3333", "#fff"]);
  drawWarnings(); drawFloods(); drawOver(); loadOver(); loadPaths(); loadFlashes(); map.triggerRepaint();
}
export function refresh(force) { if (map && view.awake && !document.hidden && (force || Date.now() - asked > 80e3)) { apply(false); loadWarnings(); if (Date.now() - real.at > 170e3) loadFloods(); loadOver(); } }

/* ---------- The map itself ---------- */
const labelsFor = (es) => ({ type: "FeatureCollection", features: [
  [-90.2, 25.3, "Gulf of Mexico", "Golfo de México", 3.2], [-96.1, 26.35, "Gulf of\nMexico", "Golfo de\nMéxico", 6.6], [-75, 15, "Caribbean Sea", "Mar Caribe", 3.2], [-66.35, 17.45, "Caribbean Sea", "Mar Caribe", 6.4],
  [-66.35, 19.1, "Atlantic Ocean", "Océano Atlántico", 6.2], [-68, 31, "Atlantic Ocean", "Océano Atlántico", 3], [-127, 34, "Pacific Ocean", "Océano Pacífico", 3],
].map(([x, y, en, sp, z]) => ({ type: "Feature", geometry: { type: "Point", coordinates: [x, y] }, properties: { n: es ? sp : en, z } })) });
export const wordsOnMap = (es) => map?.getSource("seas")?.setData(labelsFor(es));
function surfaceLayers(F, halo) {
  const off = { visibility: "none" }, color = ["match", ["get", "kind"], ...Object.entries(FRONTS).flat(), "#fff"], width = ["interpolate", ["linear"], ["zoom"], 3, 2.4, 7, 4], round = { ...off, "line-join": "round", "line-cap": "round" };
  const text = (id, key, offset, anchor, tint) => ({ id, type: "symbol", source: "stations", filter: ["<=", ["get", "z"], ["zoom"]], layout: { ...off, "text-field": ["get", key], "text-font": F, "text-size": 13, "text-anchor": anchor, "text-offset": offset, "text-allow-overlap": true, "text-padding": 0 }, paint: { "text-color": tint, ...halo, "text-halo-width": 1.5 } });
  return [
    { id: "st-barb", type: "symbol", source: "stations", filter: ["<=", ["get", "z"], ["zoom"]], layout: { ...off, "icon-image": ["get", "icon"], "icon-rotate": ["get", "turn"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-padding": 0 } },
    { id: "st-sky", type: "symbol", source: "stations", filter: ["<=", ["get", "z"], ["zoom"]], layout: { ...off, "icon-image": ["get", "sky"], "icon-allow-overlap": true, "icon-padding": 0 } },
    text("st-t", "t", [-0.6, -0.15], "bottom-right", "#ff9d8a"), text("st-d", "d", [-0.6, 0.15], "top-right", "#7dea8f"), text("st-p", "p", [0.6, -0.15], "bottom-left", "#ffe08a"),
    { id: "front-under", type: "line", source: "fronts", layout: round, paint: { "line-color": "rgba(0,0,0,.7)", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 4.4, 7, 6.5] } },
    { id: "front", type: "line", source: "fronts", filter: ["match", ["get", "kind"], ["trough", "squall"], false, true], layout: round, paint: { "line-color": color, "line-width": width } },
    { id: "front-stationary", type: "line", source: "fronts", filter: ["==", ["get", "kind"], "stationary"], layout: { ...off }, paint: { "line-color": FRONTS.warm, "line-width": width, "line-dasharray": [5, 5] } },
    { id: "front-dash", type: "line", source: "fronts", filter: ["match", ["get", "kind"], ["trough", "squall"], true, false], layout: { ...off }, paint: { "line-color": color, "line-width": width, "line-dasharray": [3, 2] } },
    { id: "front-marks", type: "symbol", source: "fronts", filter: ["match", ["get", "kind"], ["trough", "squall"], false, true], layout: { ...off, "symbol-placement": "line", "symbol-spacing": 46, "icon-image": ["concat", "front ", ["get", "kind"]], "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.85, 7, 1.25], "icon-rotation-alignment": "map", "icon-keep-upright": false, "icon-allow-overlap": true, "icon-ignore-placement": true } },
    { id: "centers", type: "symbol", source: "centers", layout: { ...off, "text-field": ["format", ["get", "n"], { "text-font": ["literal", ["Inter Display ExtraBold"]], "font-scale": 2.3, "text-color": ["match", ["get", "n"], "H", "#5aa2ff", "#ff5a4f"] }, "\n", {}, ["to-string", ["get", "mb"]], {}], "text-font": F, "text-size": 14, "text-line-height": 1.05, "text-padding": 0, "symbol-sort-key": ["get", "rank"] }, paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } },
    { id: "mcenters", type: "symbol", source: "mcenters", layout: { "text-field": ["format", ["get", "n"], { "text-font": ["literal", ["Inter Display ExtraBold"]], "font-scale": 2.3, "text-color": ["match", ["get", "n"], "H", "#5aa2ff", "#ff5a4f"] }, "\n", {}, ["to-string", ["get", "mb"]], {}], "text-font": F, "text-size": 14, "text-line-height": 1.05, "text-padding": 0, "symbol-sort-key": ["get", "rank"] }, paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } },
  ];
}
export async function start({ el, at, zoom, es, places, on }) {
  tell = on; { const list = [...places].sort((a, b) => a[4] - b[4]), z = thin(list, list, 50); spots = list.filter((p) => z.has(p)).map((p) => [p, z.get(p)]); }
  const line = (id, k, color, width) => ({ id, type: "line", source: "lines", filter: ["==", ["get", "k"], k], paint: { "line-color": color, "line-width": width }, layout: { "line-join": "round" } });
  const F = ["Inter Display Bold"], halo = { "text-halo-color": "rgba(0,0,0,.92)", "text-halo-width": 1.7, "text-halo-blur": 0.4 };
  const point = (c, properties) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties });
  maplibregl.addProtocol("mosaic", ({ url }) => mosaicTile(url));
  map = new maplibregl.Map({
    container: el, attributionControl: false, minZoom: 1.6, maxZoom: 11, maxPitch: 66, renderWorldCopies: false, fadeDuration: 0, center: at, zoom, maxBounds: [[-179.9, -62], [30, 82]],
    style: {
      version: 8,
      sources: {
        base: { type: "raster", tileSize: 256, maxzoom: 8, tiles: [GIBS + "BlueMarble_ShadedRelief_Bathymetry/default/2004-08-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg"] },
        lines: { type: "geojson", data: "/radar/borders.json" }, counties: { type: "geojson", data: none() }, warnings: { type: "geojson", data: none() }, seas: { type: "geojson", data: labelsFor(es) },
        ...Object.fromEntries(["cone", "ww", "ens", "models", "ends", "past", "dots", "track", "points", "now"].map((k) => ["h-" + k, { type: "geojson", data: none() }])), mlines: { type: "geojson", data: none() }, mcenters: { type: "geojson", data: none() }, fronts: { type: "geojson", data: none() }, centers: { type: "geojson", data: none() }, stations: { type: "geojson", data: none() }, floods: { type: "geojson", data: none() }, ...Object.fromEntries(["outlook", "talks", "tropics", "reports", "sea", "buoys"].map((k) => [k, { type: "geojson", data: none() }])), picked: { type: "geojson", data: none() }, paths: { type: "geojson", data: none() },
        dots: { type: "geojson", data: { type: "FeatureCollection", features: radars.map((r) => point([r[3], r[4]], { id: r[0], n: r[0].toUpperCase() })) } },
        numbers: { type: "geojson", data: none() }, towns: { type: "geojson", data: { type: "FeatureCollection", features: places.map((p) => point([p[1], p[2]], { n: p[0], z: p[4] })) } },
      },
      sky: { "sky-color": "#04070d", "horizon-color": "#2d66ab", "fog-color": "#0a1422", "sky-horizon-blend": 0.75, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.75, "atmosphere-blend": 0 },
      layers: [
        { id: "ground", type: "background", paint: { "background-color": "#070b12" } },
        { id: "base", type: "raster", source: "base", paint: { "raster-brightness-max": 0.66, "raster-saturation": -0.12, "raster-contrast": 0.06, "raster-fade-duration": 200 } },
        { id: "under-radar", type: "background", paint: { "background-color": "#000", "background-opacity": 0 } },
        { id: "outlook-fill", type: "fill", source: "outlook", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.32 } },
        { id: "outlook-line", type: "line", source: "outlook", layout: { "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 2 } },
        { id: "county", type: "line", source: "counties", minzoom: 5.6, paint: { "line-color": "rgba(255,255,255,.27)", "line-width": 0.8 } },
        line("edge", "edge", "rgba(255,255,255,.66)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.5]), line("state", "state", "rgba(255,255,255,.72)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.6]),
        { id: "tropics-fill", type: "fill", source: "tropics", filter: ["==", ["get", "k"], "area"], paint: { "fill-color": ["get", "color"], "fill-opacity": 0.34 } },
        { id: "tropics-line", type: "line", source: "tropics", filter: ["==", ["get", "k"], "area"], layout: { "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 2.4 } },
        { id: "tropics-way", type: "line", source: "tropics", filter: ["==", ["get", "k"], "way"], paint: { "line-color": "#fff", "line-width": 2.2, "line-dasharray": [2, 1.6] } },
        { id: "sea-fill", type: "fill", source: "sea", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.2 } },
        { id: "sea-line", type: "line", source: "sea", layout: { "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 1.5 } },
        { id: "talks-fill", type: "fill", source: "talks", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.09 } },
        { id: "talks-case", type: "line", source: "talks", layout: { "line-join": "round" }, paint: { "line-color": "#000", "line-width": 4.6, "line-opacity": 0.75 } },
        { id: "talks-line", type: "line", source: "talks", layout: { "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 2.4, "line-dasharray": [3.4, 1.8] } },
        { id: "warn-fill", type: "fill", source: "warnings", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.1 } },
        { id: "warn-case", type: "line", source: "warnings", paint: { "line-color": "#000", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2.6, 6.5, 5.5], "line-opacity": 0.85 }, layout: { "line-join": "round" } },
        { id: "warn-line", type: "line", source: "warnings", paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.5, 6.5, 2.8] }, layout: { "line-join": "round" } },
        { id: "iso", type: "line", source: "mlines", layout: { "line-join": "round" }, paint: { "line-color": "rgba(255,255,255,.88)", "line-width": ["interpolate", ["linear"], ["zoom"], 3, ["case", ["==", ["get", "bold"], 1], 1.9, 1.1], 7, ["case", ["==", ["get", "bold"], 1], 2.8, 1.8]] } },
        { id: "seas", type: "symbol", source: "seas", filter: ["all", ["<=", ["get", "z"], ["zoom"]], [">", ["+", ["get", "z"], 3.4], ["zoom"]]], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 15, "text-letter-spacing": 0.05 }, paint: { "text-color": "#bfe0f7", "text-halo-color": "rgba(0,20,36,.8)", "text-halo-width": 1.4 } },
        { id: "dots", type: "circle", source: "dots", layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 4, 7, 8], "circle-color": "#fff", "circle-stroke-color": "#000", "circle-stroke-width": 2 } },
        { id: "dot-names", type: "symbol", source: "dots", minzoom: 4.6, layout: { visibility: "none", "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-offset": [0, -1.2] }, paint: { "text-color": "#fff", ...halo } },
        { id: "picked-line", type: "line", source: "picked", filter: ["==", ["geometry-type"], "Polygon"], layout: { "line-join": "round" }, paint: { "line-color": "#fff", "line-width": 1.6, "line-dasharray": [2, 1.6] } },
        { id: "picked-names", type: "symbol", source: "picked", filter: ["==", ["geometry-type"], "Point"], layout: { "icon-image": "town dot", "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-variable-anchor": ["bottom", "top", "right", "left"], "text-radial-offset": 0.5, "text-padding": 2, "symbol-sort-key": ["get", "i"] }, paint: { "text-color": "#fff", ...halo } },
        { id: "town-dots", type: "circle", source: "towns", filter: ["<=", ["get", "z"], ["zoom"]], paint: { "circle-radius": 3, "circle-color": "#b30000", "circle-stroke-color": "#fff", "circle-stroke-width": 1.6 } },
        { id: "towns", type: "symbol", source: "towns", filter: ["<=", ["get", "z"], ["zoom"]], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 12.5, 7, 15], "text-variable-anchor": ["bottom", "top", "right", "left"], "text-radial-offset": 0.55, "text-padding": 5, "symbol-sort-key": ["get", "z"] }, paint: { "text-color": "#fff", ...halo } },
        { id: "number-names", type: "symbol", source: "numbers", filter: ["<=", ["get", "named"], ["zoom"]], layout: { visibility: "none", "text-field": ["get", "n"], "text-font": F, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 12.5, 7, 14.5], "text-anchor": "top", "text-offset": [0, 1.02], "text-padding": 0, "text-line-height": 1, "symbol-sort-key": ["get", "named"] }, paint: { "text-color": "#fff", ...halo } },
        { id: "numbers", type: "symbol", source: "numbers", filter: ["<=", ["get", "z"], ["zoom"]], layout: { visibility: "none", "text-field": ["get", "v"], "text-font": ["Inter Display ExtraBold"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 17, 7, 21], "text-line-height": 1, "text-offset": ["case", ["==", ["get", "up"], 1], ["literal", [0, -0.95]], ["literal", [0, 0]]], "text-allow-overlap": true, "text-padding": 0 }, paint: { "text-color": "#fff", "text-halo-color": "rgba(0,0,0,.95)", "text-halo-width": 2, "text-halo-blur": 0.3 } },
        { id: "iso-names", type: "symbol", source: "mlines", layout: { "symbol-placement": "line", "symbol-spacing": 230, "text-field": ["get", "v"], "text-font": F, "text-size": 12 }, paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } },
        ...surfaceLayers(F, halo), ...stormLayers(F, halo),
        { id: "outlook-names", type: "symbol", source: "outlook", layout: { "symbol-placement": "line", "symbol-spacing": 260, "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-max-angle": 38, "text-padding": 6 }, paint: { "text-color": ["get", "color"], ...halo } },
        { id: "sea-names", type: "symbol", source: "sea", minzoom: 5, layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-max-width": 8, "text-offset": [0, 1.7], "text-padding": 8 }, paint: { "text-color": ["get", "color"], ...halo } },
        { id: "buoys-small", type: "circle", source: "buoys", minzoom: 5, filter: ["==", ["get", "w"], 0], paint: { "circle-radius": 5.5, "circle-color": ["get", "color"], "circle-stroke-color": "#fff", "circle-stroke-width": 1.6 } },
        { id: "buoys", type: "circle", source: "buoys", filter: ["==", ["get", "w"], 1], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 8, 6, 13], "circle-color": ["get", "color"], "circle-stroke-color": "#fff", "circle-stroke-width": 1.8 } },
        { id: "buoys-n", type: "symbol", source: "buoys", filter: ["==", ["get", "w"], 1], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11, 6, 15], "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#fff", "text-halo-color": "rgba(0,0,0,.75)", "text-halo-width": 1.2 } },
        { id: "talks-names", type: "symbol", source: "talks", layout: { "symbol-placement": "line", "symbol-spacing": 300, "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-max-angle": 38, "text-offset": [0, -0.9] }, paint: { "text-color": ["get", "color"], ...halo } },
        { id: "tropics-names", type: "symbol", source: "tropics", filter: ["==", ["geometry-type"], "Polygon"], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 17, "text-allow-overlap": true }, paint: { "text-color": "#fff", ...halo } },
        { id: "tropics-spots", type: "symbol", source: "tropics", filter: ["==", ["get", "k"], "spot"], layout: { "icon-image": "tropic spot", "icon-allow-overlap": true } },
        { id: "reports", type: "symbol", source: "reports", layout: { "icon-image": ["get", "icon"], "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.62, 6.5, 0.9, 9, 1.1], "icon-allow-overlap": ["step", ["zoom"], false, 6.5, true], "icon-padding": 0, "symbol-sort-key": ["get", "rank"] }, paint: { "icon-opacity": ["case", ["==", ["get", "old"], 1], 0.62, 1] } },
        { id: "path-case", type: "line", source: "paths", filter: ["==", ["get", "k"], "line"], layout: { "line-cap": "round" }, paint: { "line-color": "#000", "line-width": 5, "line-opacity": 0.8 } },
        { id: "path", type: "line", source: "paths", filter: ["==", ["get", "k"], "line"], layout: { "line-cap": "round" }, paint: { "line-color": "#fff", "line-width": 2.4 } },
        { id: "path-ticks", type: "circle", source: "paths", minzoom: 6.4, filter: ["==", ["get", "k"], "tick"], paint: { "circle-radius": 3, "circle-color": "#fff", "circle-stroke-color": "#000", "circle-stroke-width": 1.5 } },
        { id: "path-cells", type: "circle", source: "paths", filter: ["==", ["get", "k"], "cell"], paint: { "circle-radius": 5.5, "circle-color": "#000", "circle-stroke-color": "#fff", "circle-stroke-width": 2.4 } },
        { id: "path-tips", type: "symbol", source: "paths", filter: ["==", ["get", "k"], "tip"], layout: { "icon-image": "path tip", "icon-rotate": ["get", "to"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-size": 0.9 } },
        { id: "path-names", type: "symbol", source: "paths", minzoom: 6.4, filter: ["==", ["get", "k"], "tip"], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-variable-anchor": ["top", "bottom", "left", "right"], "text-radial-offset": 1 }, paint: { "text-color": "#fff", ...halo } },
        { id: "floods", type: "symbol", source: "floods", layout: { "icon-image": ["get", "icon"], "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.55, 6.5, 0.85, 9, 1.05], "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["-", 0, ["get", "age"]] } },
      ],
    },
  });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); map.dragRotate.disable();
  await map.once("load");
  const { H, ...marksArt } = frontArt(); for (const k in marksArt) map.addImage("front " + k, draw(marksArt[k][0], H, marksArt[k][1]), { pixelRatio: 3 });
  for (let k = 0; k < 7; k++) map.addImage("hurricane " + k, spiral(k), { pixelRatio: 3 });
  for (let k = 0; k < 5; k++) map.addImage("sky " + k, skyArt(k), { pixelRatio: 3 });
  for (const [k, art] of Object.entries(SEEN)) map.addImage("seen " + k, art(), { pixelRatio: 3 });
  map.addImage("tropic spot", draw(20, 20, (g) => { g.lineCap = "round"; for (const [c, w] of [["#000", 7], ["#fff", 3.6]]) { g.strokeStyle = c; g.lineWidth = w; strokes(g, [[5, 5, 15, 15], [15, 5, 5, 15]]); } }), { pixelRatio: 3 });
  map.addImage("town dot", draw(9, 9, (g) => { g.beginPath(); g.arc(4.5, 4.5, 3, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 1.4; g.strokeStyle = "#000"; g.stroke(); }), { pixelRatio: 3 });
  map.addImage("path tip", arrowArt(), { pixelRatio: 3 }); map.addImage("flood new", floodArt("#0b6fd6"), { pixelRatio: 3 }); map.addImage("flood old", floodArt("#5d7186"), { pixelRatio: 3 });
  map.addLayer(goesLayer, "under-radar"); map.addLayer(radarLayer, "county"); map.addLayer(bolts);
  view.awake = true; apply(); loadWarnings(); loadFloods();
  get("/app/data/counties.json").then(({ transform: { scale: [a, b], translate: [c, d] }, arcs }) => { // county lines, packed as steps from point to point
    map.getSource("counties").setData({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: arcs.map((arc) => { let x = 0, y = 0; return arc.map(([p, q]) => [(x += p) * a + c, (y += q) * b + d]); }) } });
  }).catch(() => {});
  setInterval(refresh, 45e3); setInterval(() => view.awake && !document.hidden && loadFlashes(), 50e3);
  document.addEventListener("visibilitychange", () => { refresh(); run(); });
  map.on("webglcontextrestored", () => location.reload());
  map.on("moveend", () => { tell("moved"); if (view.mode !== "site") loadPaths(); if (STAR[view.sat] && goes.kind === view.sat && !planned() && view.mode !== "us") { const w = starWants(); if (goes.key !== view.sat + " " + w.key) loadSat(false); } if (view.sat !== "off" && satOn && satOn.includes("West") !== map.getCenter().lng < -114) loadSat(true); });
  return map;
}
