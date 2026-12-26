/* The app's map: local radars, the U.S. radar mosaic, GOES satellite, lightning and warnings.
   Radar: National Weather Service (opengeo.ncep.noaa.gov). Satellite: NOAA GOES, by way of NASA GIBS.
   Lightning: /api/flashes/ (netlify/functions/flashes.mjs). Warnings: api.weather.gov. No keys and no accounts. */
import { M, FLOOR, READ, KINDS, learner, colorTable, decode, hideOthers, mph, code, VERT, FRAG, build, fill, boltArt } from "./engine.js";
import { WARNINGS } from "./words.js";

const NWS = "https://opengeo.ncep.noaa.gov/geoserver/", GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/";
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const none = () => ({ type: "FeatureCollection", features: [] });
export async function get(url, type = "json", ms = 25e3) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(url, { signal: stop.signal, ...(type === "blob" ? {} : { cache: "no-cache" }) });
    if (!r.ok) throw Error(r.status + " " + url);
    return await r[type]();
  } finally { clearTimeout(t); }
}
const lonLat = (x, y) => [(x / M) * 180, (Math.atan(Math.sinh((y / M) * Math.PI)) * 180) / Math.PI];
const metres = (lon, lat) => [(lon / 180) * M, (M / Math.PI) * Math.asinh(Math.tan((lat * Math.PI) / 180))];
export const km = (a, b) => 111.2 * Math.hypot((a[0] - b[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), a[1] - b[1]);

/* What is on: mode "site" (one radar), "us" (all radars) or "sat" (satellite alone). sat: "off", "geo", "ir", also under the radar */
export const view = { mode: "site", site: "kbro", product: "rain", sat: "off", bolt: true, warn: true, dots: false, counties: true, i: 0, playing: !CALM };
export const radars = []; // [id, name, state, lon, lat]
export const siteOf = (id) => radars.find((r) => r[0] === id);
export const nearest = (at) => radars.reduce((a, b) => (km([b[3], b[4]], at) < km([a[3], a[4]], at) ? b : a));
export let map = null;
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
const scans = () => shelf[view.site + " " + view.product] || [];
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
function drop(f) { const gl = map.painter?.context?.gl; if (f.tex && gl) gl.deleteTexture(f.tex); f.data = f.tex = null; }
let job = 0;
async function loadSite(first) {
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
const radarLayer = {
  id: "radar", type: "custom", renderingMode: "2d",
  onAdd(_, gl) {
    Object.assign(this, build(gl, VERT, FRAG, ["m", "a", "z", "lut", "size", "fade", "raw"]));
    this.at = [gl.getAttribLocation(this.p, "p"), gl.getAttribLocation(this.p, "q")];
    this.quad = gl.createBuffer(); this.luts = {};
  },
  render(gl, args) {
    const list = scans(), f = list[view.i], kind = view.product;
    if (view.mode !== "site" || !f) return;
    gl.activeTexture(gl.TEXTURE0);
    if (!this.luts[kind] || kind === "total") fill(gl, (this.luts[kind] = this.luts[kind] || gl.createTexture()), gl.RGBA, 256, 1, kind === "total" ? totals.table : colorTable(kind), gl.NEAREST);
    let sent = 0;
    for (const g of [f, ...list]) { // the scan on screen first, then one more per draw
      if (!g.fresh || !g.data || sent > 1) continue;
      fill(gl, (g.tex = gl.createTexture()), gl.LUMINANCE, g.w, g.h, g.data, gl.LINEAR); g.fresh = false; sent++;
    }
    const [w, s, e, n] = boxOf(view.site).map((v, k) => (k % 2 ? (M - v) / (2 * M) : (v + M) / (2 * M)));
    gl.useProgram(this.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([w, n, 0, 0, e, n, 1, 0, w, s, 0, 1, e, s, 1, 1]), gl.DYNAMIC_DRAW);
    this.at.forEach((a, k) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, k * 8); });
    gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix);
    [[f.tex, "a"], [f.tex, "z"], [this.luts[kind], "lut"]].forEach(([t, u], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.u[u], k); });
    gl.uniform2f(this.u.size, f.w, f.h); gl.uniform1f(this.u.fade, 1); gl.uniform1f(this.u.raw, kind === "rain" ? 0 : 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.at.forEach((a) => gl.disableVertexAttribArray(a));
    if (list.some((g) => g.fresh)) map.triggerRepaint();
  },
};
export function valueAt([lon, lat]) { // what the radar sees at a point: null = outside or not on, 0 = nothing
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
const SATS = { geo: ["GeoColor", 7], ir: ["Band13_Clean_Infrared", 6] };
let satJob = 0, satOn = "";
async function loadSat(first) {
  const mine = ++satJob, kind = view.sat;
  if (kind === "off") return clearSat();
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
function clearSat() { satJob++; setReel("sat", []); satOn = ""; }
export const satTime = () => (view.mode !== "sat" && view.sat !== "off" && reels.sat.list.length ? reels.sat.list.at(-1).t : null);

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
    if (!view.bolt) return;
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
      .map((f) => ({ type: "Feature", geometry: f.geometry, properties: { event: f.properties.event, color: WARNINGS[f.properties.event][1], ends: f.properties.ends || f.properties.expires, area: f.properties.areaDesc || "", text: f.properties.description || "", headline: f.properties.headline || "" } }));
  } catch (e) { console.warn("Warnings:", e); if (!warned.list) warned.list = false; }
  drawWarnings(); tell("warnings");
}
const drawWarnings = () => map.getSource("warnings")?.setData(view.warn && warned.list ? { type: "FeatureCollection", features: warned.list } : none());
export function inView() { // warnings and flashes on the part of the map on screen
  const b = map.getBounds(), [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], t = (endOf() - flash.t0) / 1e3;
  const W = !view.warn || !warned.list ? 0 : warned.list.filter((f) => { const c = corners(f.geometry), x = c.map((p) => p[0]), y = c.map((p) => p[1]); return Math.min(...x) < e && Math.max(...x) > w && Math.min(...y) < n && Math.max(...y) > s; }).length;
  let F = 0;
  if (view.bolt) for (const [x, y, z] of flash.list) if (z <= t && z >= t - SPAN / 1e3 && x > w && x < e && y > s && y < n) F++;
  return [W, F];
}

/* ---------- The loop, whatever is in it ---------- */
export const frames = () => (view.mode === "site" ? scans() : view.mode === "us" ? reels.mosaic.list : reels.sat.list);
export function show(i) {
  const list = frames(); if (!list.length) return;
  view.i = (i + list.length) % list.length;
  if (view.mode === "us") showReel("mosaic", view.i); else if (view.mode === "sat") showReel("sat", view.i);
  map.triggerRepaint(); tell("frame");
}
let timer = 0;
export function run() {
  clearTimeout(timer);
  if (!view.playing || document.hidden || !view.awake || frames().length < 2) return;
  timer = setTimeout(() => { show(view.i + 1); run(); }, view.i >= frames().length - 1 ? 1800 : view.mode === "site" ? 430 : 520);
}

/* ---------- Turning things on and off ---------- */
let asked = 0;
export function apply(first = true) { // reads "view" and loads what it asks for
  asked = Date.now();
  if (view.mode !== "us") { usJob++; setReel("mosaic", []); }
  if (view.mode !== "site") job++;
  if (view.mode === "sat" && view.sat === "off") view.sat = "geo";
  if (first && view.mode === "sat") clearSat();
  if (view.mode === "site") loadSite(first); else if (view.mode === "us") loadMosaic(first);
  if (first && view.mode !== "sat") view.sat === "off" ? clearSat() : loadSat(first); else if (view.sat !== "off") loadSat(first);
  marks(); map.triggerRepaint();
}
export function marks() {
  const on = (id, yes) => map.getLayer(id) && map.setLayoutProperty(id, "visibility", yes ? "visible" : "none");
  on("dots", view.dots); on("dot-names", view.dots); on("county", view.counties);
  map.setPaintProperty("dots", "circle-color", ["case", ["==", ["get", "id"], view.mode === "site" ? view.site : ""], "#ff3333", "#fff"]);
  drawWarnings(); loadFlashes(); map.triggerRepaint();
}
export function refresh(force) { if (map && view.awake && !document.hidden && (force || Date.now() - asked > 80e3)) { apply(false); loadWarnings(); } }

/* ---------- The map itself ---------- */
const labelsFor = (es) => ({ type: "FeatureCollection", features: [
  [-90.2, 25.3, "Gulf of Mexico", "Golfo de México", 3.2], [-96.1, 26.35, "Gulf of\nMexico", "Golfo de\nMéxico", 6.6], [-75, 15, "Caribbean Sea", "Mar Caribe", 3.2], [-66.35, 17.45, "Caribbean Sea", "Mar Caribe", 6.4],
  [-66.35, 19.1, "Atlantic Ocean", "Océano Atlántico", 6.2], [-68, 31, "Atlantic Ocean", "Océano Atlántico", 3], [-127, 34, "Pacific Ocean", "Océano Pacífico", 3],
].map(([x, y, en, sp, z]) => ({ type: "Feature", geometry: { type: "Point", coordinates: [x, y] }, properties: { n: es ? sp : en, z } })) });
export const wordsOnMap = (es) => map?.getSource("seas")?.setData(labelsFor(es));
export async function start({ el, at, zoom, es, places, on }) {
  tell = on;
  const line = (id, k, color, width) => ({ id, type: "line", source: "lines", filter: ["==", ["get", "k"], k], paint: { "line-color": color, "line-width": width }, layout: { "line-join": "round" } });
  const F = ["Inter Display Bold"], halo = { "text-halo-color": "rgba(0,0,0,.92)", "text-halo-width": 1.7, "text-halo-blur": 0.4 };
  const point = (c, properties) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties });
  maplibregl.addProtocol("mosaic", ({ url }) => mosaicTile(url));
  map = new maplibregl.Map({
    container: el, attributionControl: false, minZoom: 2.2, maxZoom: 11, maxPitch: 66, renderWorldCopies: false, fadeDuration: 0, center: at, zoom, maxBounds: [[-179.9, -12], [-32, 74]],
    style: {
      version: 8,
      sources: {
        base: { type: "raster", tileSize: 256, maxzoom: 8, tiles: [GIBS + "BlueMarble_ShadedRelief_Bathymetry/default/2004-08-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg"] },
        lines: { type: "geojson", data: "/radar/borders.json" }, counties: { type: "geojson", data: none() }, warnings: { type: "geojson", data: none() }, seas: { type: "geojson", data: labelsFor(es) },
        dots: { type: "geojson", data: { type: "FeatureCollection", features: radars.map((r) => point([r[3], r[4]], { id: r[0], n: r[0].toUpperCase() })) } },
        towns: { type: "geojson", data: { type: "FeatureCollection", features: places.map((p) => point([p[1], p[2]], { n: p[0], z: p[4] })) } },
      },
      sky: { "sky-color": "#04070d", "horizon-color": "#2d66ab", "fog-color": "#0a1422", "sky-horizon-blend": 0.75, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.75, "atmosphere-blend": 0 },
      layers: [
        { id: "ground", type: "background", paint: { "background-color": "#070b12" } },
        { id: "base", type: "raster", source: "base", paint: { "raster-brightness-max": 0.66, "raster-saturation": -0.12, "raster-contrast": 0.06, "raster-fade-duration": 200 } },
        { id: "under-radar", type: "background", paint: { "background-color": "#000", "background-opacity": 0 } },
        { id: "county", type: "line", source: "counties", minzoom: 5.6, paint: { "line-color": "rgba(255,255,255,.27)", "line-width": 0.8 } },
        line("edge", "edge", "rgba(255,255,255,.66)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.5]), line("state", "state", "rgba(255,255,255,.72)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.6]),
        { id: "warn-fill", type: "fill", source: "warnings", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.1 } },
        { id: "warn-case", type: "line", source: "warnings", paint: { "line-color": "#000", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2.6, 6.5, 5.5], "line-opacity": 0.85 }, layout: { "line-join": "round" } },
        { id: "warn-line", type: "line", source: "warnings", paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.5, 6.5, 2.8] }, layout: { "line-join": "round" } },
        { id: "seas", type: "symbol", source: "seas", filter: ["all", ["<=", ["get", "z"], ["zoom"]], [">", ["+", ["get", "z"], 3.4], ["zoom"]]], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 15, "text-letter-spacing": 0.05 }, paint: { "text-color": "#bfe0f7", "text-halo-color": "rgba(0,20,36,.8)", "text-halo-width": 1.4 } },
        { id: "dots", type: "circle", source: "dots", layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 4, 7, 8], "circle-color": "#fff", "circle-stroke-color": "#000", "circle-stroke-width": 2 } },
        { id: "dot-names", type: "symbol", source: "dots", minzoom: 4.6, layout: { visibility: "none", "text-field": ["get", "n"], "text-font": F, "text-size": 13, "text-offset": [0, -1.2] }, paint: { "text-color": "#fff", ...halo } },
        { id: "town-dots", type: "circle", source: "towns", filter: ["<=", ["get", "z"], ["zoom"]], paint: { "circle-radius": 3, "circle-color": "#b30000", "circle-stroke-color": "#fff", "circle-stroke-width": 1.6 } },
        { id: "towns", type: "symbol", source: "towns", filter: ["<=", ["get", "z"], ["zoom"]], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 12.5, 7, 15], "text-variable-anchor": ["bottom", "top", "right", "left"], "text-radial-offset": 0.55, "text-padding": 5, "symbol-sort-key": ["get", "z"] }, paint: { "text-color": "#fff", ...halo } },
      ],
    },
  });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); map.dragRotate.disable();
  await map.once("load");
  map.addLayer(radarLayer, "county"); map.addLayer(bolts);
  view.awake = true; apply(); loadWarnings();
  get("/app/data/counties.json").then(({ transform: { scale: [a, b], translate: [c, d] }, arcs }) => { // county lines, packed as steps from point to point
    map.getSource("counties").setData({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: arcs.map((arc) => { let x = 0, y = 0; return arc.map(([p, q]) => [(x += p) * a + c, (y += q) * b + d]); }) } });
  }).catch(() => {});
  setInterval(refresh, 45e3); setInterval(() => view.awake && !document.hidden && loadFlashes(), 50e3);
  document.addEventListener("visibilitychange", () => { refresh(); run(); });
  map.on("webglcontextrestored", () => location.reload());
  map.on("moveend", () => { tell("moved"); if (view.sat !== "off" && satOn && satOn.includes("West") !== map.getCenter().lng < -114) loadSat(true); });
  return map;
}
