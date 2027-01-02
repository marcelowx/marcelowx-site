/* MarceloWXTV forecast model maps: HRRR, GFS, Euro (ECMWF), AIGFS and AI Euro (AIFS), for /models/ and /es/modelos/ (tools/models.py).
   The numbers come from this site's own function (netlify/functions/models.mjs): a few hours of one map in each answer, each point
   a number from 1 to 255. fields.js says what the numbers mean and their colours, and the browser paints them.
   The drawing, the colours and the words are the ones of the weather app's model maps (its map.js, engine.js and words.js, on the
   weather-app branch): if one is corrected there, correct it here too. Map: NASA Blue Marble. No keys and no accounts.
   With ?embed in the address it is the small version for the card of the home pages (tools/models.py, card): the next hours only.
   The map moves with the hand, and three buttons bring it closer, take it farther and put it back where it started. On a phone the
   card's map stays still, so a finger there scrolls the page, and a tap opens the full page. */
import { MODELS, FIELDS, mixAt } from "./fields.js";
import { partsOf } from "./parts.js";

const $ = (id) => document.getElementById(id);
const el = (tag, more = {}, ...kids) => { const n = Object.assign(document.createElement(tag), more); n.append(...kids.filter(Boolean)); return n; };
const ES = document.documentElement.lang === "es", CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EMBED = document.documentElement.classList.contains("embed"); // set at the top of the page
const LIVE = !EMBED || matchMedia("(hover: hover) and (pointer: fine)").matches; // the map moves with the hand: always on its own page, and on a card only with a mouse
const API = "/api/models/", GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/", M = 20037508.342789244, FLOOR = 14; // FLOOR: weakest radar echo drawn, in dBZ
const ORDER = ["hrrr", "gfs", "ecmwf", "aigfs", "aifs"];
const metres = (lon, lat) => [(lon / 180) * M, (M / Math.PI) * Math.asinh(Math.tan((lat * Math.PI) / 180))];
const none = () => ({ type: "FeatureCollection", features: [] });
const point = (c, properties) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties });

/* ---------- Words ---------- */
const T = ES ? {
  names: { hrrr: "HRRR", gfs: "GFS", ecmwf: "Euro", aigfs: "AIGFS", aifs: "Euro IA" },
  fields: { refl: "Radar futuro", rain6: "Lluvia", total: "Lluvia total", temp: "Temperatura", dew: "Punto de rocío", gust: "Ráfagas de viento", cape: "Energía para tormentas (CAPE)", upper: "Vorticidad a 500 mb" },
  about: { refl: "Lluvia y tormentas como las vería el radar", rain6: "Lluvia en las últimas 6 horas, con la presión", total: "Desde el comienzo de la corrida", temp: "Cerca del suelo", dew: "Qué tan húmedo se siente", gust: "Las ráfagas más fuertes", cape: "Combustible para las tronadas", upper: "Con alturas: el patrón en altura" },
  reflIs: { hrrr: "El más detallado: cada hora por 18 horas", gfs: "El radar del propio modelo: cada 3 horas por 5 días", ecmwf: "Estimado según su lluvia: cada 3 horas por 5 días" }, reflEst: "Estimado según la lluvia",
  is: { hrrr: "Próximas 18 horas", gfs: "Próximos 10 días", ecmwf: "Próximos 10 días, del centro europeo (ECMWF)", aigfs: "Próximos 10 días, el modelo de inteligencia artificial de NOAA", aifs: "Próximos 10 días, el modelo de inteligencia artificial del centro europeo (AIFS)" },
  aiNote: "Los modelos de inteligencia artificial aprenden de décadas de datos del tiempo. No traen radar, ráfagas ni energía para tormentas.",
  modelNote: "Un modelo es un pronóstico de computadora y puede equivocarse.", noCover: "HRRR solo cubre Estados Unidos continental. Mostrando GFS.",
  credits: "Euro y Euro IA: datos abiertos del ECMWF (CC BY 4.0), adaptados en mapas. Pueblos: GeoNames (CC BY 4.0). Mapa: NASA Blue Marble.",
  pick: "Escoge un mapa", choose: "Mapa", run: "Última corrida", loading: "Cargando el modelo…", fail: "El modelo no está disponible ahora. Se intentará de nuevo en un momento.", old: "Este equipo no puede mostrar el mapa.",
  play: "Reproducir", pause: "Pausar", now: "ahora", seas: 3, fingers: "Usa dos dedos para mover el mapa",
} : {
  names: { hrrr: "HRRR", gfs: "GFS", ecmwf: "Euro", aigfs: "AIGFS", aifs: "AI Euro" },
  fields: { refl: "Future radar", rain6: "Rain", total: "Total rain", temp: "Temperature", dew: "Dew point", gust: "Wind gusts", cape: "Storm energy (CAPE)", upper: "500 mb vorticity" },
  about: { refl: "Rain and storms as the radar would see them", rain6: "Rain in the last 6 hours, with pressure", total: "Liquid since the start of the run", temp: "Near the ground", dew: "How humid it feels", gust: "Strongest gusts", cape: "Fuel for thunderstorms", upper: "With heights: the pattern aloft" },
  reflIs: { hrrr: "The most detailed: every hour for 18 hours", gfs: "The model's own radar: every 3 hours for 5 days", ecmwf: "Estimated from its rain rate: every 3 hours for 5 days" }, reflEst: "Estimated from rain",
  is: { hrrr: "Next 18 hours", gfs: "Next 10 days", ecmwf: "Next 10 days, from the European center (ECMWF)", aigfs: "Next 10 days, NOAA's artificial intelligence model", aifs: "Next 10 days, the European center's artificial intelligence model (AIFS)" },
  aiNote: "AI models learn from decades of past weather. They don't come with radar, wind gusts or storm energy.",
  modelNote: "A model is a computer forecast, and it can be wrong.", noCover: "HRRR only covers the continental United States. Showing GFS.",
  credits: "Euro and AI Euro: ECMWF open data (CC BY 4.0), adapted into maps. Towns: GeoNames (CC BY 4.0). Map: NASA Blue Marble.",
  pick: "Choose a map", choose: "Map", run: "Latest run", loading: "Loading the model…", fail: "The model isn't available right now. It will be tried again in a moment.", old: "This device can't show the map.",
  play: "Play", pause: "Pause", now: "now", seas: 2, fingers: "Use two fingers to move the map",
};
const caps = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dated = (t) => caps(new Intl.DateTimeFormat(ES ? "es-US" : "en-US", { weekday: "short", day: "numeric", month: "short" }).format(t).replace(/\./g, "").replace(" de ", " ")); // Fri, Jan 1 · Vie, 1 ene
const clock = (t, zone) => { const s = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", ...(zone ? { timeZoneName: "short" } : {}) }).format(t).replace(/\s/g, " "); return ES ? s.replace("AM", "a.m.").replace("PM", "p.m.") : s; };
const ahead = (t) => { const d = (t - Date.now()) / 36e5, a = Math.abs(d), sign = d > 0 ? "+" : "−"; return a < 0.5 ? T.now : a < 36 ? `${sign}${Math.round(a)} h` : `${sign}${(a / 24).toFixed(1)} d`; };

/* ---------- What is on screen ---------- */
const keep = { read() { try { return JSON.parse(localStorage.getItem("mwx-models")) || {}; } catch { return {}; } }, write(v) { try { localStorage.setItem("mwx-models", JSON.stringify(v)); } catch { /* storage blocked */ } } };
const PR = Intl.DateTimeFormat().resolvedOptions().timeZone === "America/Puerto_Rico", HOME = PR ? [-66.1057, 18.4655] : [-97.6961, 26.1906]; // San Juan, or Harlingen
const frame = () => (PR ? [[-82, 9], [-54, 28]] : innerWidth >= 620 ? [[-123, 23], [-67, 50]] : [[-108, 19], [-85, 38]]), ROOM = { top: 58, bottom: 92, left: 4, right: 4 }; // what a card shows: the Caribbean, the country on a wide card, or Texas and the Gulf
const view = { model: "hrrr", field: "refl", i: 0, playing: !CALM };
const shown = { key: "", run: "", start: 0, list: [], hold: null }; // list: the hours that arrived, in order. hold: the moment to stay on when the model or the map changes
const covered = (model, [lon, lat]) => { const [w, s, e, n] = MODELS[model].cover; return lon > w && lon < e && lat > s && lat < n; };
function pick(model) { view.model = model; if (!FIELDS[view.field].models.includes(model)) view.field = model === "hrrr" ? "refl" : "rain6"; }
{ const was = EMBED ? {} : keep.read(); if (ORDER.includes(was.model) && FIELDS[was.field]?.models.includes(was.model)) Object.assign(view, { model: was.model, field: was.field }); if (!covered(view.model, HOME)) pick("gfs"); }
let map = null, runs = null, runsAt = 0, job = 0, timer = 0, again = 0, said = 0, away = false, spots = [], moved = false; // moved: the map is no longer where it started

/* ---------- Colours: one for each number from 1 to 255 (the app's engine.js and map.js) ---------- */
const COLORS = [[10, 96, 190, 128], [18, 84, 214, 104], [24, 36, 184, 60], [29, 16, 144, 40], [34, 6, 100, 24], [36, 250, 232, 50], [42, 255, 190, 20], [46, 255, 128, 10], [50, 238, 24, 18], [55, 170, 0, 22], [60, 255, 90, 235], [70, 255, 235, 255]]; // radar, by dBZ
function table(name) {
  const f = FIELDS[name], t = new Uint8Array(1024);
  for (let i = 1; i < 256; i++) {
    let c, a;
    if (f.radar) { const z = i / 3 - 10; c = z < FLOOR ? [118, 150, 172] : mixAt(COLORS, z); a = Math.min(1, Math.max(0, (z - FLOOR + 1.5) / 3)); a = a * a * (3 - 2 * a) * (z < FLOOR ? 0.5 : 0.62 + 0.34 * Math.min(1, (z - FLOOR) / 9)); }
    else { const v = f.code.get(i); c = mixAt(f.stops, v); a = f.none === undefined ? 0.8 : v < f.none ? 0 : Math.min(0.86, 0.45 + (0.41 * (v - f.none)) / Math.max(f.none, (f.stops[1][0] - f.none) || 1)); }
    t.set([c[0], c[1], c[2], a * 255], i * 4);
  }
  return t;
}
function legend() {
  const f = FIELDS[view.field], c = $("scale"), g = c.getContext("2d"), W = (c.width = 400), row = g.createImageData(W, 1), lo = f.radar ? 0 : f.code.put(f.scale[0]), hi = f.radar ? 0 : f.code.put(f.scale[1]);
  for (let x = 0; x < W; x++) { const k = x / (W - 1), rgb = f.radar ? mixAt(COLORS, 15 + k * 50) : mixAt(f.stops, f.code.get(lo + k * (hi - lo))); row.data.set([rgb[0], rgb[1], rgb[2], 255], x * 4); }
  c.height = 11; for (let y = 0; y < 11; y++) g.putImageData(row, 0, y);
  $("ends").replaceChildren(...f.ends.map((t) => el("span", { textContent: t })));
}

/* ---------- Drawing: the numbers of one hour become a picture on the map (the app's shaders) ---------- */
const VERT = "attribute vec2 p;attribute vec2 q;uniform mat4 m;varying vec2 v;void main(){v=q;gl_Position=m*vec4(p,0.,1.);}";
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D a,z,lut;uniform vec2 size;uniform float fade,raw;
  float soft(sampler2D t,vec2 u){ // cubic B-spline in four reads, with some of the plain value kept so cores hold
    vec2 p=u*size-.5,f=fract(p),i=floor(p),g=1.-f;
    vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3;
    vec2 a0=(i+w1/s0-.5)/size,a1=(i+w3/s1+1.5)/size;
    float b=s0.y*(s0.x*texture2D(t,a0).r+s1.x*texture2D(t,vec2(a1.x,a0.y)).r)+s1.y*(s0.x*texture2D(t,vec2(a0.x,a1.y)).r+s1.x*texture2D(t,a1).r);
    return mix(b,texture2D(t,u).r,.28);
  }
  void main(){
    float d,s=0.;
    if(raw>.5)d=texture2D(a,(floor(v*size)+.5)/size).r;
    else{
      if(raw>.1){vec2 o=1.5/size,h=(floor(v*size)+.5)/size;if(min(min(texture2D(a,h+vec2(o.x,0.)).r,texture2D(a,h-vec2(o.x,0.)).r),min(texture2D(a,h+vec2(0.,o.y)).r,texture2D(a,h-vec2(0.,o.y)).r))<.0037)discard;} // 0 = outside the model, so its edge is cut clean
      d=soft(a,v);if(fade<1.)d=mix(soft(z,v),d,fade);
      vec2 e=2.2/size;
      s=(texture2D(a,v+vec2(e.x,0.)).r-texture2D(a,v-vec2(e.x,0.)).r)+(texture2D(a,v+vec2(0.,e.y)).r-texture2D(a,v-vec2(0.,e.y)).r);
    }
    vec4 c=texture2D(lut,vec2(d*.99609+.00195,.5));
    vec2 q=min(v,1.-v);c.a*=smoothstep(0.,.035,min(q.x,q.y));if(c.a<.01)discard; // soft edge where the window ends
    gl_FragColor=vec4(min(c.rgb*(1.+clamp(s*.55,-.2,.2)),1.)*c.a,c.a);
  }`;
const build = (gl, vs, fs, names) => {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
};
const fill = (gl, tex, format, w, h, data, filter) => {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, data);
  for (const [k, v] of [["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE], ["MIN_FILTER", filter], ["MAG_FILTER", filter]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], v);
};
const painter = {
  id: "field", type: "custom", renderingMode: "2d",
  onAdd(_, gl) {
    Object.assign(this, build(gl, VERT, FRAG, ["m", "a", "z", "lut", "size", "fade", "raw"]));
    this.at = [gl.getAttribLocation(this.p, "p"), gl.getAttribLocation(this.p, "q")];
    this.quad = gl.createBuffer(); this.luts = {}; this.gl = gl;
  },
  render(gl, args) {
    const f = shown.list[view.i]; if (!f) return;
    gl.activeTexture(gl.TEXTURE0);
    if (!this.luts[view.field]) fill(gl, (this.luts[view.field] = gl.createTexture()), gl.RGBA, 256, 1, table(view.field), gl.NEAREST);
    let sent = 0;
    for (const g of [f, ...shown.list]) { // the hour on screen first, then one more per draw
      if (!g.fresh || sent > 1) continue;
      fill(gl, (g.tex = gl.createTexture()), gl.LUMINANCE, g.w, g.h, g.data, gl.LINEAR); g.fresh = false; sent++;
    }
    const B = MODELS[view.model].box, [w, s, e, n] = [...metres(B[0], B[1]), ...metres(B[2], B[3])].map((v, k) => (k % 2 ? (M - v) / (2 * M) : (v + M) / (2 * M)));
    gl.useProgram(this.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([w, n, 0, 0, e, n, 1, 0, w, s, 0, 1, e, s, 1, 1]), gl.DYNAMIC_DRAW);
    this.at.forEach((a, k) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, k * 8); });
    gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix);
    [[f.tex, "a"], [f.tex, "z"], [this.luts[view.field], "lut"]].forEach(([t, u], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.u[u], k); });
    gl.uniform2f(this.u.size, f.w, f.h); gl.uniform1f(this.u.fade, 1); gl.uniform1f(this.u.raw, 0.25);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.at.forEach((a) => gl.disableVertexAttribArray(a));
    if (shown.list.some((g) => g.fresh)) map.triggerRepaint();
  },
};
const drop = (f) => { if (f.tex && painter.gl) painter.gl.deleteTexture(f.tex); f.data = f.tex = null; };

/* ---------- Reading: a group of hours in one answer ---------- */
async function get(url, kind, ms = 30e3) { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error(r.status + " " + url); return kind === "json" ? r.json() : r.blob(); }
async function hoursOfPart(url) {
  const blob = await get(url, "blob", 75e3), all = new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const cut = all.indexOf(10), info = JSON.parse(new TextDecoder().decode(all.subarray(0, cut))), size = info.w * info.h;
  return info.frames.map((f, k) => {
    const data = all.slice(cut + 1 + k * size, cut + 1 + (k + 1) * size); if (data.length !== size) throw Error("short answer " + url);
    for (let y = 0, p = 0; y < info.h; y++) for (let x = 0, was = 0; x < info.w; x++, p++) was = data[p] = (data[p] + was) & 255; // sent as steps from point to point
    return { t: f.valid, hour: f.hour, w: info.w, h: info.h, data, fresh: true, lines: f.lines || null };
  });
}
const closest = (t) => shown.list.reduce((a, f, i) => (Math.abs(f.t - t) < Math.abs(shown.list[a].t - t) ? i : a), 0);
async function load() {
  const mine = ++job, { model, field } = view, key = model + " " + field; clearTimeout(again);
  if (shown.key !== key) { // the same moment stays on screen, to compare two models or maps
    const f = shown.list[view.i]; shown.hold = f ? f.t : null; shown.list.forEach(drop); shown.list = []; shown.key = key; view.i = 0;
  }
  if (!shown.list.length) { if (Date.now() - said > 4400) note(T.loading); paint(); }
  try {
    if (!runs || Date.now() - runsAt > 6e5) { runs = (await get(API + "latest", "json", 45e3)).runs; runsAt = Date.now(); } if (mine !== job) return;
    const r = runs[model]; if (!r) throw Error("no run of " + model);
    if (shown.run !== model + r.run) { shown.list.forEach(drop); shown.list = []; view.i = 0; }
    shown.run = model + r.run; shown.start = r.start;
    const parts = partsOf(model, field).slice(0, EMBED ? 2 : 9) /* a card loads the first hours only */ .map((hours, k) => ({ k, hours })).filter((p) => !p.hours.every((h) => shown.list.some((f) => f.hour === h))); let bad = 0;
    const next = async () => {
      while (parts.length && mine === job) {
        const p = parts.shift(), got = await hoursOfPart(`${API}${model}/${r.run}/${field}/${p.k}`).catch((e) => (console.warn("Model:", key, p.k, e), null));
        if (mine !== job) return; if (!got) { bad++; continue; }
        const first = !shown.list.length, was = shown.list[view.i];
        for (const f of got) if (!shown.list.some((x) => x.hour === f.hour)) shown.list.push(f); shown.list.sort((a, b) => a.t - b.t);
        view.i = shown.hold ? closest(shown.hold) : first ? closest(Date.now()) : Math.max(0, shown.list.indexOf(was)); // a first look starts at the hour closest to now
        if (Date.now() - said > 4400) note(); paint(); if (first) run();
      }
    };
    await Promise.all([next(), next()]);
    if (mine === job && !shown.list.length) throw Error(bad + " groups failed");
    if (mine === job) { shown.hold = null; run(); }
  } catch (e) { console.warn("Model:", key, e); if (mine === job && !shown.list.length) { runs = null; note(T.fail); again = setTimeout(() => mine === job && load(), 30e3); } }
}

/* ---------- The hour on screen: isobars or heights, numbers, the time ---------- */
const asLines = (l) => ({ type: "FeatureCollection", features: (l?.lines || []).map(([v, c]) => ({ type: "Feature", properties: { v: String(v), bold: v % 20 === 0 ? 1 : 0 }, geometry: { type: "LineString", coordinates: c } })) });
const asCenters = (l) => ({ type: "FeatureCollection", features: (l?.centers || []).map(([x, y, v, k]) => point([x, y], { n: k, mb: v, rank: k === "H" ? -v : v - 2030 })) });
const numbered = () => view.field === "temp" || view.field === "gust"; // these maps carry their numbers: one at each town that has room
function valueAt(f, lon, lat) {
  const B = MODELS[view.model].box, [w, s] = metres(B[0], B[1]), [e, n] = metres(B[2], B[3]), [x, y] = metres(lon, lat);
  const c = Math.floor(((x - w) / (e - w)) * f.w), r = Math.floor(((n - y) / (n - s)) * f.h), v = c < 0 || r < 0 || c >= f.w || r >= f.h ? 0 : f.data[r * f.w + c];
  return v ? FIELDS[view.field].code.get(v) : null;
}
function paint() {
  const f = shown.list[view.i], name = `${T.names[view.model]}: ${T.fields[view.field]}`, n = shown.list.length;
  $("title").textContent = name;
  $("clock").textContent = f ? `${dated(f.t)}, ${clock(f.t, true)}` : ""; $("badge").hidden = !f;
  $("under").textContent = f ? `${view.model === "ecmwf" && view.field === "refl" ? T.reflEst + ". " : ""}${T.run}: ${dated(shown.start)}, ${clock(shown.start)}` : "";
  const time = $("time"); time.max = Math.max(1, n - 1); time.value = view.i; time.disabled = n < 2; time.style.setProperty("--p", (n > 1 ? (view.i / (n - 1)) * 100 : 0) + "%");
  time.setAttribute("aria-valuetext", f ? $("clock").textContent : ""); $("ago").textContent = f ? ahead(f.t) : "";
  if (!map?.getSource("mlines")) return;
  map.getSource("mlines").setData(asLines(f?.lines)); map.getSource("mcenters").setData(asCenters(f?.lines));
  map.getSource("numbers").setData(f && numbered() ? { type: "FeatureCollection", features: spots.map(([p, z]) => { const v = valueAt(f, p[1], p[2]); return point([p[1], p[2]], { n: p[0], z, named: Math.max(z, p[4]), v: v === null ? "" : view.field === "gust" ? String(Math.round(v)) : Math.round(v) + "°" }); }) } : none());
  map.triggerRepaint();
}
function show(i) { const n = shown.list.length; if (!n) return; shown.hold = null; view.i = (i + n) % n; paint(); }
function run() {
  clearTimeout(timer); const go = $("go"), on = view.playing;
  go.setAttribute("aria-label", on ? T.pause : T.play); go.firstElementChild.innerHTML = on ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke-linejoin="round"/>';
  if (!on || away || document.hidden || shown.list.length < 2) return;
  timer = setTimeout(() => { show(view.i + 1); run(); }, view.i >= shown.list.length - 1 ? 1800 : 520);
}
function note(text) { $("note").hidden = !text; $("note").textContent = text || ""; }

/* ---------- Choosing the model and the map ---------- */
function change() { // the model or the map was chosen
  for (const b of $("mseg").children) b.setAttribute("aria-pressed", String(b.value === view.model));
  $("mfield").firstElementChild.textContent = T.fields[view.field]; $("mfield").setAttribute("aria-label", `${T.choose}: ${T.fields[view.field]}`);
  legend(); if (!EMBED) keep.write({ model: view.model, field: view.field });
  if (map?.getLayer("numbers")) for (const [id, on] of [["numbers", numbered()], ["number-names", numbered()], ["towns", !numbered()], ["town-dots", !numbered()]]) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  load();
}
$("mseg").onclick = (e) => {
  const b = e.target.closest("button"); if (!b || b.value === view.model) return;
  if (b.value === "hrrr" && map && !covered("hrrr", map.getCenter().toArray())) { // the map is looking somewhere HRRR doesn't reach: say so for a moment
    if (view.model !== "gfs") { pick("gfs"); change(); } said = Date.now(); note(T.noCover); return setTimeout(() => { if ($("note").textContent === T.noCover) note(shown.list.length ? "" : T.loading); }, 4500);
  }
  pick(b.value); change();
};
$("go").onclick = () => { view.playing = !view.playing; run(); };
$("time").oninput = (e) => { view.playing = false; show(+e.target.value); run(); };
function shut() { if ($("sheet").hidden) return; $("sheet").hidden = $("shade").hidden = true; $("mfield").focus({ preventScroll: true }); }
$("mfield").onclick = () => {
  const m = view.model, ai = m === "aigfs" || m === "aifs";
  $("sheet-body").replaceChildren(
    el("p", { className: "read", textContent: `${T.names[m]}: ${T.is[m]}. ${ai ? T.aiNote + " " : ""}${T.modelNote}` }),
    el("div", { className: "opts" }, ...Object.keys(T.fields).filter((k) => FIELDS[k].models.includes(m)).map((k) => el("button", { type: "button", onclick: () => { shut(); if (k !== view.field) { view.field = k; change(); } } }, el("b", { textContent: T.fields[k] }), el("small", { textContent: k === "refl" ? T.reflIs[m] : T.about[k] })))),
    el("p", { className: "dim small", textContent: T.credits }));
  for (const b of $("sheet-body").querySelectorAll(".opts button")) b.setAttribute("aria-pressed", String(b.firstChild.textContent === T.fields[view.field]));
  $("sheet").hidden = $("shade").hidden = false; $("sheet-title").focus({ preventScroll: true });
};
$("sheet-x").onclick = $("shade").onclick = shut;

/* ---------- Moving the map: closer, farther, and back to where it started ---------- */
const LIMIT = [[-179.9, -62], [30, 82]], zoom0 = () => 4 + Math.min(0.3, Math.max(-0.6, Math.log2(innerWidth / 390))); // how far the map goes, and how close its own page starts
const origin = () => (EMBED ? map.cameraForBounds(frame(), { padding: ROOM }) : { center: HOME, zoom: zoom0() }); // where the map starts
function lowest() { // the farthest view the map allows: LIMIT from side to side, or from top to bottom, of the screen
  const y = (lat) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI), box = map.getContainer(), [[w, s], [e, n]] = LIMIT;
  return Math.max(map.getMinZoom(), Math.log2(box.clientWidth / (((e - w) / 360) * 512)), Math.log2(box.clientHeight / ((y(s) - y(n)) * 512)));
}
function tools() { // each button is lit only while it can do something. They stay in the keyboard's path either way
  if (!map) return; const z = map.getZoom(), o = origin(), at = o && map.project(o.center), box = map.getContainer();
  moved = !o || Math.abs(z - o.zoom) > 0.02 || Math.hypot(at.x - box.clientWidth / 2, at.y - box.clientHeight / 2) > 3;
  for (const [id, off] of [["zin", z > map.getMaxZoom() - 0.01], ["zout", z < lowest() + 0.01], ["home", !moved]]) $(id).setAttribute("aria-disabled", String(off));
}
const can = (id) => map && $(id).getAttribute("aria-disabled") !== "true", glide = (ms) => (CALM ? 0 : ms);
$("zin").onclick = () => can("zin") && map.zoomIn({ duration: glide(300) });
$("zout").onclick = () => can("zout") && map.zoomOut({ duration: glide(300) });
$("home").onclick = () => can("home") && (EMBED ? map.fitBounds(frame(), { padding: ROOM, duration: glide(800) }) : map.easeTo({ center: HOME, zoom: zoom0(), duration: glide(800) }));
addEventListener("keydown", (e) => e.key === "Escape" && shut());
document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (Date.now() - runsAt > 6e5) load(); run(); } });
setInterval(() => !document.hidden && !away && Date.now() - runsAt > 6e5 && load(), 6e4); // a new run arrives: HRRR every hour, the others every 6 or 12

/* ---------- The map itself ---------- */
const thin = (list, room) => { // the zoom from which each town has room, the biggest first
  const zoom = new Map();
  for (let z = 2; z <= 10; z += 0.5) {
    const cell = room / (512 * 2 ** z), used = new Map(), xy = (s) => [(s[1] + 180) / 360, 0.5 - Math.asinh(Math.tan((s[2] * Math.PI) / 180)) / (2 * Math.PI)], put = (x, y) => { const k = Math.floor(x / cell) + "," + Math.floor(y / cell); used.has(k) ? used.get(k).push([x, y]) : used.set(k, [[x, y]]); };
    for (const s of list) if (zoom.has(s)) put(...xy(s));
    for (const s of list) {
      if (zoom.has(s)) continue;
      const [x, y] = xy(s), a = Math.floor(x / cell), b = Math.floor(y / cell); let free = true;
      for (let i = -1; i < 2 && free; i++) for (let j = -1; j < 2 && free; j++) for (const [p, q] of used.get(a + i + "," + (b + j)) || []) if (Math.abs(p - x) < cell && Math.abs(q - y) < cell) { free = false; break; }
      if (free) { zoom.set(s, z); put(x, y); }
    }
  }
  return zoom;
};
const seas = { type: "FeatureCollection", features: [
  [-90.2, 25.3, "Gulf of Mexico", "Golfo de México", 3.2], [-96.1, 26.35, "Gulf of\nMexico", "Golfo de\nMéxico", 6.6], [-75, 15, "Caribbean Sea", "Mar Caribe", 3.2], [-66.35, 17.45, "Caribbean Sea", "Mar Caribe", 6.4],
  [-66.35, 19.1, "Atlantic Ocean", "Océano Atlántico", 6.2], [-68, 31, "Atlantic Ocean", "Océano Atlántico", 3], [-127, 34, "Pacific Ocean", "Océano Pacífico", 3],
].map((s) => point([s[0], s[1]], { n: s[T.seas], z: s[4] })) };
async function start() {
  const places = await get("/models/places.json", "json"); // [name, lon, lat, , the zoom it shows from]
  { const list = [...places].sort((a, b) => a[4] - b[4]), z = thin(list, 50); spots = list.filter((p) => z.has(p)).map((p) => [p, z.get(p)]); }
  await Promise.race([Promise.all([document.fonts.load('700 15px "Inter Display Bold"', "Aé"), document.fonts.load('32px "Inter Display ExtraBold"', "HL")]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}); // the map draws its names once, so the letters must be here
  const F = ["Inter Display Bold"], halo = { "text-halo-color": "rgba(0,0,0,.92)", "text-halo-width": 1.7, "text-halo-blur": 0.4 };
  const line = (k, color, width) => ({ id: k, type: "line", source: "lines", filter: ["==", ["get", "k"], k], paint: { "line-color": color, "line-width": width }, layout: { "line-join": "round" } });
  const hide = { visibility: "none" };
  map = new maplibregl.Map({
    container: "map", attributionControl: false, interactive: LIVE, minZoom: 1.6, maxZoom: 9, maxPitch: 0, dragRotate: false, pitchWithRotate: false, renderWorldCopies: false, fadeDuration: 0, maxBounds: LIMIT,
    ...(EMBED ? { bounds: frame(), fitBoundsOptions: { padding: ROOM } } : { center: HOME, zoom: zoom0() }),
    ...(EMBED && LIVE ? { cooperativeGestures: true, locale: { "CooperativeGesturesHandler.MobileHelpText": T.fingers, "CooperativeGesturesHandler.WindowsHelpText": T.fingers, "CooperativeGesturesHandler.MacHelpText": T.fingers } } : {}), // on a card a finger alone still scrolls the page
    style: {
      version: 8,
      sources: {
        base: { type: "raster", tileSize: 256, maxzoom: 8, tiles: [GIBS + "BlueMarble_ShadedRelief_Bathymetry/default/2004-08-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg"] },
        lines: { type: "geojson", data: "/radar/borders.json" }, seas: { type: "geojson", data: seas }, mlines: { type: "geojson", data: none() }, mcenters: { type: "geojson", data: none() }, numbers: { type: "geojson", data: none() },
        towns: { type: "geojson", data: { type: "FeatureCollection", features: places.map((p) => point([p[1], p[2]], { n: p[0], z: p[4] })) } },
      },
      layers: [
        { id: "ground", type: "background", paint: { "background-color": "#050505" } },
        { id: "base", type: "raster", source: "base", paint: { "raster-brightness-max": 0.66, "raster-saturation": -0.12, "raster-contrast": 0.06, "raster-fade-duration": 200 } },
        line("edge", "rgba(255,255,255,.66)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.5]), line("state", "rgba(255,255,255,.72)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.6]),
        { id: "iso", type: "line", source: "mlines", layout: { "line-join": "round" }, paint: { "line-color": "rgba(255,255,255,.88)", "line-width": ["interpolate", ["linear"], ["zoom"], 3, ["case", ["==", ["get", "bold"], 1], 1.9, 1.1], 7, ["case", ["==", ["get", "bold"], 1], 2.8, 1.8]] } },
        { id: "town-dots", type: "circle", source: "towns", filter: ["<=", ["get", "z"], ["zoom"]], layout: numbered() ? hide : {}, paint: { "circle-radius": 3, "circle-color": "#b30000", "circle-stroke-color": "#fff", "circle-stroke-width": 1.6 } },
        { id: "towns", type: "symbol", source: "towns", filter: ["<=", ["get", "z"], ["zoom"]], layout: { ...(numbered() ? hide : {}), "text-field": ["get", "n"], "text-font": F, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 12.5, 7, 15], "text-variable-anchor": ["bottom", "top", "right", "left"], "text-radial-offset": 0.55, "text-padding": 5, "symbol-sort-key": ["get", "z"] }, paint: { "text-color": "#fff", ...halo } },
        { id: "number-names", type: "symbol", source: "numbers", filter: ["<=", ["get", "named"], ["zoom"]], layout: { ...(numbered() ? {} : hide), "text-field": ["get", "n"], "text-font": F, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 12.5, 7, 14.5], "text-anchor": "top", "text-offset": [0, 1.02], "text-padding": 0, "text-line-height": 1, "symbol-sort-key": ["get", "named"] }, paint: { "text-color": "#fff", ...halo } },
        { id: "numbers", type: "symbol", source: "numbers", filter: ["<=", ["get", "z"], ["zoom"]], layout: { ...(numbered() ? {} : hide), "text-field": ["get", "v"], "text-font": ["Inter Display ExtraBold"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 17, 7, 21], "text-line-height": 1, "text-allow-overlap": true, "text-padding": 0 }, paint: { "text-color": "#fff", "text-halo-color": "rgba(0,0,0,.95)", "text-halo-width": 2, "text-halo-blur": 0.3 } },
        { id: "iso-names", type: "symbol", source: "mlines", layout: { "symbol-placement": "line", "symbol-spacing": 230, "text-field": ["get", "v"], "text-font": F, "text-size": 12 }, paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } },
        { id: "centers", type: "symbol", source: "mcenters", layout: { "text-field": ["format", ["get", "n"], { "text-font": ["literal", ["Inter Display ExtraBold"]], "font-scale": 2.3, "text-color": ["match", ["get", "n"], "H", "#5aa2ff", "#ff5a4f"] }, "\n", {}, ["to-string", ["get", "mb"]], {}], "text-font": F, "text-size": 14, "text-line-height": 1.05, "text-padding": 0, "symbol-sort-key": ["get", "rank"] }, paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } },
        { id: "seas", type: "symbol", source: "seas", filter: ["all", ["<=", ["get", "z"], ["zoom"]], [">", ["+", ["get", "z"], 3.4], ["zoom"]]], layout: { "text-field": ["get", "n"], "text-font": F, "text-size": 15, "text-letter-spacing": 0.05 }, paint: { "text-color": "#bfe0f7", "text-halo-color": "rgba(0,20,36,.8)", "text-halo-width": 1.4 } },
      ],
    },
  });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  if (EMBED && LIVE) map.scrollZoom.disable(); // on a card the wheel keeps moving the page; the buttons bring the map closer
  if (EMBED) map.on("resize", () => { if (!moved) map.fitBounds(frame(), { padding: ROOM, animate: false }); }); // a card shows its region again, unless the visitor chose another view
  map.on("moveend", tools); map.on("resize", tools);
  map.on("load", () => { map.addLayer(painter, "edge"); paint(); tools(); }); // the maps go under the borders and the names
}
if (EMBED) { // on a phone a tap on a card's map opens the full page and a swipe still scrolls the page around it; with a mouse the map moves and the corner button opens the page. The loop rests while the card is off the screen
  $("open").hidden = false; document.querySelector(".brand").removeAttribute("href"); if (LIVE) document.documentElement.classList.add("fine");
  new IntersectionObserver((seen) => { away = !seen.at(-1).isIntersecting; run(); }).observe($("map"));
}
change();
start().catch((e) => { console.error(e); if (!map) note(T.old); });
