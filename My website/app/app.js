/* MarceloWXTV weather app: the four screens and the controls. The map is in map.js, the words in words.js. */
import { onTheWay } from "./tracks.js";
import { loadTowns, townsIn, spotsIn } from "./towns.js";
import { TEXT, WARNINGS, EVENTS_ES, ACTIONS, SKY, WET } from "./words.js";
import { KINDS, colorTable } from "./engine.js";
import { MODELS, FIELDS, mixAt } from "./fields.js";
import * as W from "./map.js";
import { rain, strikes, plan } from "./nowcast.js";
import * as B from "./bell.js";
import * as TM from "./temps.js";
import { levelAt, inShape, levelIn, onPicture, sameMap, trace } from "./risk.js";
import { sunny, sunAt } from "./sky.js";
import * as AG from "./agree.js";
import { COAST, readSurf, judge, dayKey, localTime, AT_SEA } from "./beach.js";
const { view, get } = W;

const $ = (id) => document.getElementById(id);
const HOME = "https://marcelowx.com"; // where links and pictures live once this runs as a phone app
const keep = { read(k, d) { try { return JSON.parse(localStorage.getItem("mwx-app-" + k)) ?? d; } catch { return d; } }, write(k, v) { try { localStorage.setItem("mwx-app-" + k, JSON.stringify(v)); } catch { /* storage blocked */ } } };
function el(tag, more = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(more)) if (v !== undefined && v !== null) k in n && k !== "style" ? (n[k] = v) : n.setAttribute(k, v);
  n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
}
const art = (path) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = `<path d="${path}"/>`; return s; };

/* ---------- Settings that stay on this phone ---------- */
let lang = keep.read("lang", null) || (/^es/i.test(navigator.language) ? "es" : "en"), T = TEXT[lang], celsius = keep.read("celsius", false);
/* Simple or Pro: how much the map screen shows. Someone who used the app before this choice existed keeps everything until they choose */
let level = keep.read("level", null), asked = !!level; level ||= keep.read("view", null) ? "pro" : "simple"; const pro = () => level === "pro";
const inPR = Intl.DateTimeFormat().resolvedOptions().timeZone === "America/Puerto_Rico";
let place = keep.read("place", null) || (inPR ? { name: "San Juan", lat: 18.4655, lon: -66.1057 } : { name: "Harlingen", lat: 26.1906, lon: -97.6961 });
let places = [], tab = "map";
const deg = (f) => (f === null || f === undefined || Number.isNaN(f) ? "–" : Math.round(celsius ? ((f - 32) * 5) / 9 : f) + "°");
const loc = () => (lang === "es" ? "es-US" : "en-US");
const caps = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const clock = (t, tz, zone) => { let s = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", ...(zone ? { timeZoneName: "short" } : {}) }).format(t).replace(/\s/g, " "); return lang === "es" ? s.replace("AM", "a.m.").replace("PM", "p.m.") : s; };
const day = (t, tz, style = "short") => caps(new Intl.DateTimeFormat(loc(), { timeZone: tz, weekday: style }).format(t).replace(".", ""));
const eventName = (e) => (lang === "es" ? EVENTS_ES[e] || (WARNINGS[e] || [e])[0] : e);
async function nws(url) { for (let go = 0; ; go++) { try { return await get(url, "json", 15e3); } catch (e) { if (go > 1 || /^Error: 404/.test(e)) throw e; await new Promise((r) => setTimeout(r, 700 * (go + 1))); } } }

/* ---------- Sheet ---------- */
let before = null;
let told = null; // what the open card says, for a live recording: { title, color, lead, head, items, more, body, foot }
const lift = () => { document.body.style.setProperty("--lift", taping && !$("sheet").hidden ? $("sheet").offsetHeight + "px" : "0px"); }; // the Stop button stays above the card
function sheet(title, ...kids) {
  if ($("sheet").hidden) before = document.activeElement;
  W.pickWarning(null); told = null; $("sheet").classList.toggle("half", !!taping); $("shade").classList.toggle("clear", !!taping);
  $("sheet-title").textContent = title; $("sheet-body").replaceChildren(...kids.flat().filter(Boolean)); $("sheet-body").tabIndex = $("sheet-body").querySelector("button,a,input,summary") ? -1 : 0; /* text alone can still be scrolled with a keyboard */
  $("sheet").classList.toggle("tall", title === T.pick); // leaves room for the keyboard
  $("sheet").hidden = $("shade").hidden = false; $("sheet-body").scrollTop = 0; $("sheet-title").focus({ preventScroll: true }); lift();
}
function shut() { if ($("sheet").hidden) return; $("sheet").hidden = $("shade").hidden = true; told = null; W.pickWarning(null); lift(); before?.focus?.({ preventScroll: true }); }
$("shade").onclick = $("sheet-x").onclick = shut;
addEventListener("keydown", (e) => {
  if (e.key === "Escape") shut();
  if (e.key === "Tab" && !$("sheet").hidden) { const all = [...$("sheet").querySelectorAll("button,a,input,summary"), ...$("rec").querySelectorAll("button")].filter((n) => n.offsetParent), i = all.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); } }
});

/* ---------- Tabs ---------- */
function open(name, byTab) {
  if (hot && name === "map" && !byTab) heat(false); // something asked to see a place on the map
  tab = name; shut();
  for (const s of document.querySelectorAll(".screen")) s.classList.toggle("on", s.id === "s-" + name);
  for (const b of document.querySelectorAll("#tabs button")) b.value === name ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  view.awake = name === "map" && !hot && !!W.map; if (name === "map" && hot) temps(); if (view.awake) { W.map.resize(); W.refresh(); W.run(); }
  if (name === "forecast") forecast(); if (name === "alerts") alerts(); if (name === "marcelo") marcelo();
}
$("tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) open(b.value, true); };

/* ---------- Map screen ---------- */
const sfc = () => view.mode === "us" && view.fronts && view.stations; // the surface map: fronts and stations over the U.S. radar
let hot = false; // the temperature maps are on, in the place of the map
function titles() {
  const s = W.siteOf(view.site), name = s ? s[1] : "";
  $("map-title").textContent = hot ? T.tm.title : view.mode === "storm" ? stormName() : view.mode === "model" ? sal() ? T.fields.dust : pro() ? `${modelIs()}: ${T.fields[view.field]}` : T.fields[view.field] : sfc() ? T.sfc : view.mode === "us" ? T.mosaic : view.mode === "sat" ? (view.sat === "geo" ? T.geo : T.sky.names[view.sat][0]) : `${view.product === "rain" ? T.radar : T[view.product]}: ${name}`;
  for (const b of $("quick").children) { const easy = !pro() && b.value === "model"; b.hidden = !pro() && b.value === "sfc"; b.textContent = easy ? T.level.future : T.quick[b.value]; b.setAttribute("aria-label", easy ? T.fields.refl : T.quickLong[b.value]); b.setAttribute("aria-pressed", String(b.value === (hot ? "temp" : sfc() ? "sfc" : sal() ? "sal" : view.mode))); }
  const st = view.mode === "storm"; document.body.classList.toggle("storming", st); $("srow").hidden = !st; $("b-storm").setAttribute("aria-pressed", String(st));
  $("s-pick").firstElementChild.textContent = st && W.storm.list[view.i] ? `${T.advisory} ${W.storm.list[view.i].data.label}` : T.storms; $("s-models").textContent = T.models; $("s-models").setAttribute("aria-pressed", String(W.storm.models)); $("s-info").textContent = T.info; $("s-models").hidden = $("b-tilt").hidden = !pro(); $("b-level").textContent = T.level.names[level]; $("b-level").setAttribute("aria-label", `${T.level.mode}: ${T.level.names[level]}`); document.body.classList.toggle("simple", !pro());
  $("mrow").hidden = !pro() || view.mode !== "model" || sal(); for (const b of $("mseg").children) b.setAttribute("aria-pressed", String(b.value === view.model));
  $("skyrow").hidden = !pro() || view.mode !== "sat"; if (view.mode === "sat") { $("sfield").firstElementChild.textContent = T.sky.names[view.sat][0]; $("sfield").setAttribute("aria-label", `${T.sky.pick}: ${T.sky.names[view.sat][0]}`); }
  $("span").hidden = !pro() || !((view.mode === "site" && view.product !== "total") || view.mode === "us") || sfc(); $("span").setAttribute("aria-label", T.spanIs); for (const b of $("span").children) { b.textContent = b.value + " h"; b.setAttribute("aria-label", T.spanOf(+b.value)); b.setAttribute("aria-pressed", String(b.value === view.span)); }
  $("mseg").setAttribute("aria-label", T.modelName); $("mseg").lastElementChild.textContent = T.aiEuro; $("mseg").lastElementChild.setAttribute("aria-label", T.aiEuro + ", AIFS"); $("mfield").firstElementChild.textContent = T.fields[view.field]; $("mfield").setAttribute("aria-label", `${T.choose}: ${T.fields[view.field]}`);
  stamp();
}
const nameOf = (d) => (d.id === "al152017" ? "María" : d.name);
const stormName = () => { const d = W.storm.list[view.i]?.data; return d ? `${T.stormType(d.type, d.points[0].kt)} ${nameOf(d)}` : T.storms; };
/* "Tue, Dec 29": the weekday with its number, because a forecast can run past a week */
const dated = (t, tz) => caps(new Intl.DateTimeFormat(loc(), { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(t).replace(" de ", " "));
const longDate = (t) => caps(new Intl.DateTimeFormat(loc(), { weekday: "short", day: "numeric", month: "short", ...(W.storm.practice ? { year: "numeric" } : {}) }).format(t)) + ", " + clock(t, undefined, true);
const heading = (m) => (lang === "es" ? (m || "").replace(/W/g, "O") : m || "");
let keyed = "";
function stormStamp(f, list) {
  const now = (f?.data.warnings || []).map((w) => w.kind).join(); if (now !== keyed) { keyed = now; legend(); }
  const d = f?.data, b = $("badge"), s = $("time"), c = $("count"); $("play").hidden = false; $("hop").hidden = true;
  $("clock").textContent = d ? longDate(d.issued) : ""; $("map-title").textContent = stormName(); if (d) $("s-pick").firstElementChild.textContent = `${T.advisory} ${d.label}`;
  $("under").textContent = d ? [`${d.points[0].mph} mph`, T.cats[W.category(d.points[0].kt)], d.mb && `${d.mb} mb`, d.moving && `${lang === "es" ? "Al" : "Moving"} ${heading(d.moving)}`].filter(Boolean).join(" · ") : "";
  const late = d && !W.storm.practice && Date.now() - d.issued > 9 * 36e5; b.hidden = !d; b.className = W.storm.practice ? "drill" : late ? "late" : ""; b.textContent = W.storm.practice ? T.drill : late ? T.late : T.live;
  c.hidden = !W.storm.practice; c.classList.toggle("drill", W.storm.practice); c.textContent = T.drillPill("María, 2017");
  s.max = Math.max(1, list.length - 1); s.value = view.i; s.disabled = list.length < 2; s.style.setProperty("--p", (list.length > 1 ? (view.i / (list.length - 1)) * 100 : 100) + "%"); s.setAttribute("aria-valuetext", $("clock").textContent); $("ago").textContent = list.length ? `${view.i + 1}/${list.length}` : "";
}
const ago = (ms) => { const m = Math.round(ms / 6e4); return m < 120 ? `−${m} ${T.min}` : `−${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) : ""}`; };
function stamp() {
  const list = W.frames(), f = list[view.i], last = list.at(-1), b = $("badge");
  const isModel = view.mode === "model"; document.body.classList.toggle("modeling", isModel); $("clock").textContent = f ? `${isModel ? dated(f.t) + "," : day(f.t)} ${clock(f.t, undefined, true)}` : "";
  const run = isModel && f && W.forecast.start;
  const under = W.satTime(), an = !isModel && view.fronts && W.surface.fronts; // the fronts, and a satellite under the radar, have their own times
  if (view.mode === "storm") return stormStamp(f, list);
  $("under").textContent = [an && `${T.analysis}: ${clock(an.valid, undefined, true)}`, under && `${T.sat}: ${clock(under, undefined, true)}`, view.mode === "sat" && f && (sunny(view.sat) || view.sat === "b02") && sunAt(f.t, ...W.map.getCenter().toArray()) < 0 && T.sky.night, run && pro() && `${T.run}: ${dated(run)}, ${clock(run)}`, run && guess() && T.reflEst].filter(Boolean).join(" · ");
  const late = last && Date.now() - last.t > (view.mode === "sat" ? 100 : 25) * 60e3; // satellite pictures take about half an hour to arrive
  b.hidden = !last || (view.mode === "sat" && !late); b.className = late ? "late" : ""; b.textContent = late ? T.late : T.live;
  if (isModel) { b.hidden = !f; b.className = "fcst"; b.textContent = T.fcst; }
  const past = f && W.long() && Date.now() - f.t > 36e5; if (past) { b.hidden = false; b.className = "late"; b.textContent = T.past; } // an old scan is not live, and the warnings on the map are today's
  if (past && view.warn && W.warned.list?.length) $("under").textContent = [$("under").textContent, T.warnNow].filter(Boolean).join(" · ");
  const s = $("time"); s.max = Math.max(1, list.length - 1); s.value = view.i; s.disabled = list.length < 2;
  s.style.setProperty("--p", (list.length > 1 ? (view.i / (list.length - 1)) * 100 : 100) + "%"); s.setAttribute("aria-valuetext", $("clock").textContent);
  $("ago").textContent = !f ? "" : isModel && !pro() && !sal() ? (f.t - Date.now() < 18e5 ? T.now : f.t - Date.now() < 1728e5 ? `+${Math.round((f.t - Date.now()) / 36e5)} h` : `+${Math.round((f.t - Date.now()) / 864e5)} d`) : isModel ? (f.hour < 48 ? `+${f.hour} h` : `+${(f.hour / 24).toFixed(f.hour % 24 ? 1 : 0)} d`) : f === last ? T.latest : ago(last.t - f.t);
  $("play").hidden = view.mode === "site" && view.product === "total";
}
function playButton() { $("go").setAttribute("aria-label", view.playing ? T.pause : T.play); $("go").firstElementChild.innerHTML = view.playing ? '<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>' : '<path d="M6 3l15 9-15 9z"/>'; }
let noteHeld = 0, noteNext = "";
function note(text, ms) { // ms: it stays that long, and what the map says meanwhile (loading, loaded) waits for it
  if (!ms && Date.now() < noteHeld) { noteNext = text || ""; return; }
  $("note").hidden = !text; $("note").textContent = text || "";
  if (ms) { noteHeld = Date.now() + ms; noteNext = ""; setTimeout(() => { noteHeld = 0; note(noteNext); }, ms); }
}
function strip(colors) { // [r, g, b] at each of the points, left to right
  const c = el("canvas", { width: colors.length, height: 1, "aria-hidden": "true" }), g = c.getContext("2d");
  colors.forEach((k, x) => { g.fillStyle = `rgb(${k})`; g.fillRect(x, 0, 1, 1); });
  return c;
}
function legend() {
  if (view.mode === "storm") return $("key").replaceChildren(el("div", { className: "kinds" }, W.CATEGORY.map(([k, c], i) => el("span", {}, el("i", { className: "round", style: `background:${c}` }), i === 2 ? "Cat. 1" : i > 2 ? String(k) : lang === "es" ? ["Dep.", "Torm."][i] : ["Depr.", "Storm"][i])), Object.keys(W.WATCHES).filter((k) => W.storm.list[view.i]?.data.warnings.some((w) => w.kind === k)).map((k) => el("span", {}, el("i", { className: "line", style: `background:${W.WATCHES[k]}` }), T.ww[k]))));
  if (view.mode === "model" && !FIELDS[view.field].radar) {
    const f = FIELDS[view.field], t = W.modelTable(view.field), [a, b] = f.scale, c = celsius && f.unit === "°", at = (v) => { const i = Math.max(1, Math.min(255, f.code.put(v))) * 4; return [...t.subarray(i, i + 3)]; };
    const root = view.field === "rain6" || view.field === "total"; // little rain needs more room on the scale
    return $("key").replaceChildren(strip(Array.from({ length: 240 }, (_, x) => { const k = x / 239; return at(root ? (Math.sqrt(a) + k * (Math.sqrt(b) - Math.sqrt(a))) ** 2 : a + k * (b - a)); })), el("div", { className: "ends" }, (f.words ? T.dustEnds : f.ends).map((e) => el("span", {}, c ? deg(+e.replace("−", "-").replace("°", "")).replace("-", "−") : e))));
  }
  if (sfc()) return $("key").replaceChildren(el("div", { className: "kinds" }, ["cold", "warm", "stationary", "occluded", "trough"].map((k) => el("span", {}, el("i", { className: "line", style: `background:${k === "stationary" ? `linear-gradient(90deg,${W.FRONTS.cold} 50%,${W.FRONTS.warm} 50%)` : W.FRONTS[k]}` }), T.frontKinds[k])), [["stT", "#ff9d8a"], ["stD", "#7dea8f"], ["stP", "#ffe08a"]].map(([k, c]) => el("span", {}, el("b", { style: `color:${c}` }, k === "stP" ? "249" : k === "stT" ? "61" : "45"), T[k]))));
  const kind = view.mode === "us" || view.mode === "model" ? "rain" : view.mode === "sat" ? view.sat : view.product, box = $("key"), ends = (...t) => el("div", { className: "ends" }, t.map((x) => el("span", {}, x)));
  if (/^b(0[89]|10)$/.test(kind)) return box.replaceChildren(strip([[255, 120, 0], [255, 215, 0], [255, 255, 0], [120, 120, 30], [0, 0, 130], [70, 70, 170], [150, 150, 210], [255, 255, 255], [200, 220, 200], [120, 170, 110], [60, 130, 60]].flatMap((c) => Array(6).fill(c))), ends(T.sky.dry, T.sky.moist));
  if (kind === "geo" || kind === "dlc" || kind === "fire" || /^b0[1-7]$/.test(kind)) return box.replaceChildren();
  if (kind === "types") {
    const seen = new Set();
    return box.replaceChildren(el("div", { className: "kinds" }, KINDS.filter((k) => !seen.has(k[2]) && seen.add(k[2])).sort((a) => (a[2] === "other" ? 1 : -1)).map((k) => el("span", {}, el("i", { style: `background:rgb(${k[1]})` }), T.kinds[k[2]]))));
  }
  if (kind === "ir" || /^b1[1-6]$/.test(kind)) return box.replaceChildren(strip([[60, 60, 60], [120, 120, 120], [185, 185, 185], [120, 215, 235], [20, 90, 170], [0, 60, 130], [0, 200, 60], [90, 230, 0], [240, 240, 0], [255, 110, 0], [225, 0, 0], [60, 0, 0]].flatMap((c) => Array(6).fill(c))), ends(T.tops, T.colder));
  if (kind === "total") return box.replaceChildren(strip([[180, 180, 180], [150, 150, 150], [0, 255, 255], [0, 180, 180], [0, 255, 0], [30, 140, 30], [255, 0, 255], [170, 40, 160], [0, 0, 255], [80, 40, 130], [255, 255, 0], [255, 200, 0], [255, 160, 0], [255, 80, 0], [255, 0, 0], [170, 0, 0], [220, 130, 130], [255, 255, 255]]), ends("0.1", "1", "2", "3", "6", "9", "12", "15 " + T.inches));
  const t = colorTable(kind), at = (i) => [...t.subarray(i * 4, i * 4 + 3)], wind = kind === "velocity";
  box.replaceChildren(strip(Array.from({ length: 240 }, (_, x) => at(wind ? Math.max(2, Math.min(255, Math.round(129 + ((x / 119.5 - 1) * 80) / 1.11847))) : Math.round((15 + (x / 239) * 53 + 10) * 3)))),
    wind ? ends("80", T.toward, "0 mph", T.away, "80") : pro() ? ends("15", "25", "35", "45", "55", "65 dBZ") : ends(...T.level.rain));
}
function counts() {
  if (view.mode === "storm") return; $("count").classList.remove("drill");
  const [w, f, r] = W.inView(), c = $("count");
  c.hidden = !w && !f && !r; c.textContent = T.count(w, f, r); if (W.floods.practice && view.mode !== "model") { c.hidden = false; c.classList.add("drill"); c.textContent = T.fl.end; }
  const near = view.mode === "site" && W.map && W.nearest([W.map.getCenter().lng, W.map.getCenter().lat]), now = W.siteOf(view.site), at = W.map?.getCenter(), h = $("hop");
  h.hidden = !(near && near[0] !== view.site && W.km([at.lng, at.lat], [now[3], now[4]]) > 230 && W.km([at.lng, at.lat], [near[3], near[4]]) < 260);
  if (!h.hidden) { h.textContent = T.hop(near[1]); h.onclick = () => { view.site = near[0]; change(); }; }
}
$("count").onclick = () => (W.floods.practice && view.mode !== "storm" ? floodDrill(false) : view.mode !== "storm" && open("alerts"));
function change() { note(); titles(); legend(); W.apply(); counts(); W.run(); remember(); }
const remember = () => keep.write("view", { mode: view.mode === "storm" ? "site" : view.mode, product: view.product, sat: view.sat, bolt: view.bolt, warn: view.warn, flood: view.flood, paths: view.paths, reports: view.reports, talks: view.talks, tropics: view.tropics, outlook: view.outlook, buoys: view.buoys, sea: view.sea, dots: view.dots, counties: view.counties, fronts: view.fronts, stations: view.stations, isobars: view.isobars, model: view.model, field: view.field });
function heard(what) {
  if (what === "loading") { note(T.loading); stamp(); }
  else if (what === "fail") note(T.fail);
  else if (what === "frames") { if (W.frames().length) note(); titles(); W.run(); counts(); }
  else if (what === "frame") stamp();
  else if (what === "moved" && !pro() && view.mode === "model" && !sal() && (view.model === "hrrr") !== W.covered("hrrr", W.map.getCenter().toArray())) { pickModel(view.model === "hrrr" ? "gfs" : "hrrr"); change(); } // the future radar goes on wherever the map goes
  else if (what === "surface") { stamp(); if (sfc() && W.surface.fronts === false && W.surface.stations === false) { note(T.sfcFail); setTimeout(() => $("note").textContent === T.sfcFail && note(), 4000); } }
  else if (what === "overlays") { if (!$("sheet").hidden && $("sheet-body").querySelector(".overs")) overlays(); }
  else { counts(); if ((what === "warnings" || what === "floods") && tab === "alerts") alerts(); }
}
function heat(on) { // changes between the map and the temperature maps
  hot = on; $("s-map").classList.toggle("heat", on); document.body.classList.toggle("warm", on); $("tview").hidden = !on; view.awake = !on && !!W.map; titles(); if (on) temps(); else if (view.awake) { W.map.resize(); W.refresh(); W.run(); }
}
$("quick").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.value === "temp") { if (view.mode === "storm") { view.mode = "site"; change(); } return hot || heat(true); }
  if (hot) { heat(false); if (b.getAttribute("aria-pressed") === "true") return; } // back to the same map, where it was
  if (b.value === "sal") return sal() ? seeAtlantic() : openSal();
  if (sal()) { // back to where the map was before
    pickModel("hrrr"); W.map.jumpTo(beforeSal || { center: [place.lon, place.lat], zoom: 6.6 }); beforeSal = null;
    if (b.value === "model") { if (!W.covered("hrrr", W.map.getCenter().toArray())) pickModel("gfs"); change(); if (W.map.getZoom() > 5.6) W.map.easeTo({ zoom: view.model === "hrrr" ? 5 : 4 }); return; }
  }
  const wanted = b.value === "sfc" ? "us" : b.value, wasSfc = sfc();
  if (b.value === "sfc" || wasSfc) { if (b.value === "sfc" && wasSfc) return; view.fronts = view.stations = view.isobars = b.value === "sfc"; if (wanted === view.mode) { if (b.value === "sfc" && W.map.getZoom() > 5.6) W.map.easeTo({ zoom: 4.6 }); titles(); legend(); W.marks(); counts(); return remember(); } }
  if (wanted === view.mode) { if (b.value === "site" && W.map) goHere().then((went) => went === false && W.map.easeTo({ center: W.siteOf(view.site).slice(3), zoom: 6.9 })); return; } // Local again: back to where the person is, or to the radar
  const was = view.mode; view.mode = wanted; view.i = 0;
  if (view.mode === "sat") { if (view.sat === "off") view.sat = "geo"; } else if (was === "sat" || view.mode === "model") view.sat = "off";
  if (view.mode === "model" && !pro()) { view.model = "hrrr"; view.field = "refl"; }
  if (view.mode === "model") { if (!W.covered(view.model, W.map.getCenter().toArray())) pickModel("gfs"); change(); if (W.map.getZoom() > 5.6) W.map.easeTo({ zoom: view.model === "hrrr" ? 5 : 4 }); return; }
  if (view.mode === "site") view.site = W.nearest(Object.values(W.map.getCenter()))[0];
  if (view.mode !== "site" && W.map.getZoom() > 5.6) W.map.easeTo({ zoom: 4.6 }); if (view.mode === "site" && W.map.getZoom() < 6) W.map.easeTo({ zoom: 6.6 });
  change(); if (view.mode === "site") goHere(); else going++;
};
const sal = () => view.mode === "model" && view.model === "dust"; // the Saharan layer has its own button
let beforeSal = null;
function openSal() { if (!sal()) beforeSal = { center: W.map.getCenter(), zoom: W.map.getZoom(), pitch: W.map.getPitch() }; view.mode = "model"; view.sat = "off"; view.i = 0; pickModel("dust"); change(); seeAtlantic(); }
const modelIs = () => (view.model === "aifs" ? T.aiEuro : MODELS[view.model].name);
const guess = () => view.mode === "model" && view.model === "ecmwf" && view.field === "refl"; // the Euro's radar is worked out from its rain
function pickModel(m) { view.model = m; if (!FIELDS[view.field].models.includes(m)) view.field = m === "hrrr" ? "refl" : m === "dust" ? "dust" : "rain6"; }
/* Hurricanes */
const pointTime = (t) => `${day(t)} ${hourName(new Date(t).toISOString())}`;
const drill = () => { shut(); W.storm.models = false; view.playing = true; playButton(); W.openStorm("al152017", Array.from({ length: 13 }, (_, i) => i + 8), true, pointTime); opened(); };
function follow(s) { shut(); const n = parseInt(s.adv, 10), before = Array.from({ length: Math.min(7, n - 1) }, (_, i) => String(n - Math.min(7, n - 1) + i)); view.playing = false; playButton(); W.openStorm(s.id, [...before, s.adv.replace(/^0+/, "")], false, pointTime); opened(); }
function opened() { if (!pro()) W.storm.models = false; titles(); legend(); $("hop").hidden = true; }
async function stormList() {
  const now = el("div", {}, el("p", { className: "dim" }, T.loading));
  sheet(T.storms, now, el("h3", {}, T.drillTitle), el("p", { className: "dim small" }, T.drillNote), el("button", { className: "btn plain", type: "button", onclick: drill }, T.drillBtn), el("p", { className: "dim small", style: "margin-top:14px" }, T.coneNote), el("p", { className: "dim small" }, T.src));
  try {
    const { storms } = await get("/api/storms/now", "json", 15e3);
    now.replaceChildren(...(storms.length ? [el("h3", {}, T.active), ...storms.sort((a, b) => (b.id.startsWith("al") - a.id.startsWith("al")) || b.kt - a.kt).map((s) => el("button", { className: "row", type: "button", onclick: () => follow(s) }, el("span", {}, `${T.stormType(s.type, s.kt)} ${s.name}`, el("small", {}, `${Math.round((s.kt * 1.15078) / 5) * 5} mph, ${T.cats[W.category(s.kt)]}`))))] : [el("p", {}, T.noStorms), el("p", { className: "dim small" }, T.noStormsB)]));
  } catch { now.replaceChildren(el("p", {}, T.stormsDown)); }
}
$("b-storm").onclick = $("s-pick").onclick = () => W.map && stormList();
$("s-models").onclick = () => { W.storm.models = !W.storm.models; titles(); W.drawStorm(); };
$("s-info").onclick = () => {
  const d = W.storm.list[view.i]?.data; if (!d) return; const p = d.points[0], kinds = [...new Set(d.warnings.map((w) => w.kind))];
  sheet(stormName(), W.storm.practice && el("p", { style: "font-weight:700;color:#ffb52e" }, T.drillPill("María, 2017")), el("p", { className: "read" }, `${T.cats[W.category(p.kt)]}, ${p.mph} mph`), el("p", { className: "dim small" }, `${T.advisory} ${d.label}, ${longDate(d.issued)}`),
    el("dl", { className: "facts" }, [[T.gusts, p.gust && `${p.gust} mph`], [T.center, d.mb && `${d.mb} mb`], [T.moving, heading(d.moving)]].filter((x) => x[1]).map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))),
    el("p", { style: "margin-top:14px;font-weight:600" }, T.coneNote), kinds.length > 0 && el("div", { className: "key", style: "margin-top:12px;font-size:15px" }, el("div", { className: "kinds" }, Object.keys(W.WATCHES).filter((k) => kinds.includes(k)).map((k) => el("span", {}, el("i", { className: "line", style: `background:${W.WATCHES[k]}` }), T.ww[k])))),
    d.models && el("p", { className: "dim small", style: "margin-top:12px" }, `${T.runOf(longDate(d.models.run))}: ${d.models.lines.map((l) => (l.name === "Consensus" && lang === "es" ? "Consenso" : l.name)).join(", ")}. ${d.models.ensemble.length ? T.spaghetti + "." : ""}`),
    el("p", { className: "dim small", style: "margin-top:10px" }, T.src), el("a", { className: "btn plain", href: "https://www.nhc.noaa.gov/", target: "_blank", rel: "noopener" }, T.nhc));
};
$("span").onclick = (e) => { const b = e.target.closest("button"); if (!b || b.value === view.span) return; view.span = b.value; view.i = 0; change(); };
$("mseg").onclick = (e) => {
  const b = e.target.closest("button"); if (!b || b.value === view.model) return;
  if (!W.covered(b.value, W.map.getCenter().toArray())) { const pr = W.km(W.map.getCenter().toArray(), [-66.4, 18.2]) < 700; if (pr && b.value === "hrrr") { note(T.noCover); setTimeout(() => $("note").textContent === T.noCover && note(), 3500); return; } W.map.easeTo({ center: [-97, 38], zoom: 3.6 }); }
  pickModel(b.value); change();
};
$("mfield").onclick = () => sheet(T.pickField, el("p", { className: "dim small", style: "margin-bottom:12px" }, `${modelIs()}: ${T[view.model + "Is"]}. ${T.modelNote}`), /^ai/.test(view.model) && el("p", { className: "dim small", style: "margin-bottom:12px" }, T.aiNote),
  el("div", { className: "opts" }, Object.keys(FIELDS).filter((k) => FIELDS[k].models.includes(view.model)).map((k) => el("button", { type: "button", "aria-pressed": String(k === view.field), onclick: () => { view.field = k; shut(); change(); } }, T.fields[k], el("small", {}, k === "refl" ? T.reflIs[view.model] : T.about2[k])))));
$("go").onclick = () => { view.playing = !view.playing; playButton(); if (view.playing && view.i >= W.frames().length - 1) W.show(0); W.run(); };
$("time").oninput = (e) => { view.playing = false; playButton(); W.run(); W.show(+e.target.value); };
/* Save video: the loop on screen, with Marcelo's brand (film.js makes it) */
const credit = () => (view.mode === "model" && ["ecmwf", "aifs"].includes(view.model) && !sal() ? "ECMWF open data, CC BY 4.0" : ""); // only the sources whose license asks for their name
const says = () => { const f = W.frames()[view.i], t = view.mode === "storm" ? f?.data.issued : f?.t; return { title: $("map-title").textContent, time: t ? caps(new Intl.DateTimeFormat(loc(), { weekday: "short", month: "short", day: "numeric", ...(view.mode === "storm" && W.storm.practice ? { year: "numeric" } : {}) }).format(t)) + ", " + clock(t, undefined, true) : "", under: $("under").textContent, badge: view.mode === "model" ? T.fcst : view.mode === "storm" && W.storm.practice ? T.drill : "", box: $("key"), card: told, credit: credit() && `${T.film.data}: ${credit()}` }; };
let filming = 0, filmUrl = "";
function videoReady(blob, name, talk, voiced, check) { // talk: it was recorded with the voice. check: how the sound went, shown only when no voice was heard
  const G = T.film;
  if (filmUrl) URL.revokeObjectURL(filmUrl); filmUrl = URL.createObjectURL(blob); const plain = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""), file = new File([blob], `MarceloWXTV-${plain}.mp4`, { type: "video/mp4" }), share = !!navigator.canShare?.({ files: [file] }), said = el("p", { className: "small", role: "status" });
  const phone = matchMedia("(pointer:coarse)").matches, down = el("a", { className: share && phone ? "btn plain" : "btn", href: filmUrl, download: file.name }, G.download);
  sheet(G.ready, el("div", { className: "film" }, el("video", { src: filmUrl, controls: true, autoplay: !talk, muted: !talk, loop: !talk, playsInline: true, "aria-label": name }), talk && el("p", { className: voiced ? "small" : "small warn", role: "status" }, voiced ? G.hear : G.unheard), talk && !voiced && el("p", { className: "dim small", style: "margin:4px 0 10px;overflow-wrap:anywhere" }, `${G.check}: ${check}`),
    share && el("button", { className: "btn", type: "button", onclick: async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== "AbortError") { console.warn("Share:", e); said.textContent = G.noShare; if (!down.isConnected) said.after(down); } } } }, G.share), said, share && phone ? el("p", { className: "dim small", style: "margin-top:10px" }, G.save) : down, el("button", { className: "btn plain", type: "button", onclick: videoSheet }, G.other)));
}
/* Live recording: the map stays in the person's hands, and only it is recorded. The row of maps stays on screen too (app.css, .taping),
   so one video can go from the local radar to the national one, the satellite, the future radar, the temperature maps and the dust. */
let taping = null;
const heatKey = el("div", {}, el("canvas", { width: 300, height: 4 }), el("div", { className: "ends" }, el("span"), el("span"))); // the temperature colors, for the video
const heatSays = () => {
  const p = tm.card.picture() || {}, [a, b] = heatKey.querySelectorAll("span");
  if (p.scale && a.textContent !== p.scale[0]) { [a.textContent, b.textContent] = p.scale; const g = heatKey.firstChild.getContext("2d"); for (let x = 0; x < 300; x++) { g.fillStyle = TM.colorOf(x / 3); g.fillRect(x, 0, 1, 4); } }
  return { title: p.title || "", time: p.when || "", under: "", badge: p.now ? T.live : T.fcst, box: heatKey, card: null, credit: p.source ? `${T.film.data}: ${p.source}` : "" };
};
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5"/></svg>';
async function record(live, openMic) { // openMic: with the voice
  if (taping) return; let mic = null;
  if (openMic) {
    taping = {}; try { mic = await openMic(); } catch (e) { console.warn("Microphone:", e); return sheet(T.film.title, el("p", {}, e.name === "NotAllowedError" ? T.film.micNo : T.film.micFail), el("button", { className: "btn", type: "button", onclick: () => record(live, openMic) }, T.again), el("button", { className: "btn plain", type: "button", onclick: () => record(live) }, T.film.quiet)); } finally { taping = null; }
  }
  const G = T.film, name = hot ? tm.card.picture().title : $("map-title").textContent, bar = $("rec"), time = el("b", {}, "0:00"), zoom = (d) => W.map.easeTo({ zoom: W.map.getZoom() + d, duration: 900 }); taping = {}; shut();
  const but = (words, icon, act, cls) => el("button", { type: "button", "aria-label": words, className: cls || "", onclick: act }, icon);
  const ear = mic && el("span", { className: "ear", role: "img", "aria-label": G.micOn, innerHTML: MIC });
  let at = -1; const clean = () => { taping = null; mic?.close(); lift(); bar.hidden = true; bar.replaceChildren(); document.body.classList.remove("taping"); W.map.resize(); };
  try {
    const t = await live({ says: () => (hot ? heatSays() : says()), scene: () => (hot ? tm.card?.picture() || null : undefined), voice: mic, tell: (s) => { ear?.style.setProperty("--loud", mic.level().toFixed(2)); const n = Math.floor(s); if (n !== at) { at = n; time.textContent = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; } } }); taping = t;
    bar.replaceChildren(el("p", { className: mic ? "talk" : "" }, el("i", { "aria-hidden": "true" }), ear, "REC ", time, el("span", {}, " / 1:30")), but(G.out, "−", () => zoom(-1), "zoom"), but(G.in, "+", () => zoom(1), "zoom"), but(G.stop, G.stop, () => t.stop(), "stop"));
    bar.hidden = false; document.body.classList.add("taping"); bar.querySelector(".stop").focus({ preventScroll: true });
    const blob = await t.done; clean(); let inside = 0; if (blob && mic) inside = await (await import("./voice.js")).loudness(blob); blob ? videoReady(blob, name, !!mic, t.voiced() && inside !== 0, [...t.notes(), `video ${inside.toFixed(3)}`].join(" · ")) : sheet(G.title, el("p", {}, G.fail), el("button", { className: "btn", type: "button", onclick: videoSheet }, T.again));
  } catch (e) { console.warn("Live video:", e); clean(); sheet(G.title, el("p", {}, G.fail), el("button", { className: "btn", type: "button", onclick: videoSheet }, T.again)); }
}
async function videoSheet() {
  const warm = hot; if (warm ? !tm.card.picture() : !W.map || !W.frames().length) return; if (!warm && W.floods.practice) await W.practiceFlood(false); /* a practice never goes into a video with today's date */ const G = T.film, [{ canFilm, film, filmHeat, live }, { canTalk, openMic }] = await Promise.all([import("./film.js"), import("./voice.js")]), talks = await canTalk(); if (!(await canFilm())) return sheet(G.title, el("p", {}, G.old));
  const pick = (shape) => el("button", { type: "button", className: shape, onclick: () => make(shape) }, el("i", { "aria-hidden": "true" }), el("span", {}, G[shape], el("small", {}, G[shape + "For"])));
  sheet(G.title, el("button", { className: "btn rec", type: "button", onclick: () => record(live) }, el("i", { "aria-hidden": "true" }), G.live), talks && el("button", { className: "btn rec talk", type: "button", onclick: () => record(live, openMic) }, el("span", { className: "ear", innerHTML: MIC }), G.talk), el("p", { className: "small", style: "margin-top:8px" }, warm ? G.liveT : G.liveB), talks && el("p", { className: "small", style: "margin-top:8px" }, G.talkB),
    el("h3", { style: "margin-top:20px" }, G.loop), el("p", { className: "small" }, G.what(warm ? tm.card.picture().title : $("map-title").textContent).replace("..", ".")), el("div", { className: "opts shapes", style: "margin-top:12px" }, pick("tall"), pick("wide")), !warm && el("p", { className: "dim small", style: "margin-top:12px" }, G.tip));
  async function make(shape) {
    const mine = ++filming, name = warm ? tm.card.picture().title : $("map-title").textContent, bar = el("progress", { max: 1, value: 0, "aria-label": G.making }), on = el("div", { className: "film" }, el("p", { role: "status" }, G.making), bar, el("p", { className: "dim small" }, G.stay), el("button", { className: "btn plain", type: "button", onclick: shut }, G.cancel));
    sheet(G.title, on); let left = false; const gone = () => { if (document.hidden) left = true; }; document.addEventListener("visibilitychange", gone);
    const alive = () => mine === filming && !left && on.isConnected && !$("sheet").hidden;
    try {
      const tell = (p) => { bar.value = p; }, blob = await (warm ? filmHeat(shape, { loop: tm.card.loop, says: heatSays, alive, tell }) : film(shape, { says, alive, tell })); if (!blob) { if (left && on.isConnected) sheet(G.title, el("p", {}, G.left), el("button", { className: "btn", type: "button", onclick: () => make(shape) }, T.again)); return; }
      videoReady(blob, name);
    } catch (e) { console.warn("Video:", e); if (on.isConnected) sheet(G.title, el("p", {}, G.fail), el("button", { className: "btn", type: "button", onclick: () => make(shape) }, T.again)); }
    finally { document.removeEventListener("visibilitychange", gone); }
  }
}
$("b-video").onclick = videoSheet;
$("b-tilt").onclick = (e) => { const up = W.map.getPitch() < 20; e.currentTarget.setAttribute("aria-pressed", up); W.map.easeTo({ pitch: up ? 58 : 0, duration: 800 }); };
let me = null;
const locate = () => new Promise((yes, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => yes({ lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) }), no, { timeout: 12e3, maximumAge: 3e5 }) : no(Error("none")));
$("b-me").onclick = async () => {
  try {
    going++; const at = await locate(); setPlace({ name: "", ...at }); dotHere(at);
    if (view.mode === "site") { view.site = W.nearest([at.lon, at.lat])[0]; change(); }
    W.map.flyTo({ center: [at.lon, at.lat], zoom: 7.6 });
  } catch { note(T.denied); setTimeout(() => $("note").textContent === T.denied && note(), 3500); }
};
function pinMe() { me?.remove(); me = new maplibregl.Marker({ element: el("div", { className: "me", "aria-hidden": "true" }) }).setLngLat([place.lon, place.lat]).addTo(W.map); W.markMine([place.lon, place.lat]); if (here) dotHere(here); }
/* Local is the radar where the person is. The phone says where that is (it asks for permission the first time); until it answers, and when it
   doesn't, Local is the radar nearest the middle of the map. The chosen place, with its forecast, alerts and red dot, stays as it is:
   a blue dot shows where the person is when that is somewhere else. -> true: the map went there. false: no location. null: no longer wanted */
let here = null, you = null, going = 0, toldNoPlace = false;
function dotHere(at) { here = at; you ||= new maplibregl.Marker({ element: el("div", { className: "here", "aria-hidden": "true" }) }); if (W.km([at.lon, at.lat], [place.lon, place.lat]) < 0.4) you.remove(); else you.setLngLat([at.lon, at.lat]).addTo(W.map); }
async function goHere(quiet) {
  const turn = ++going, radar = view.site, wanted = () => turn === going && view.mode === "site" && view.site === radar && !hot; let at; // a radar, a place or another map chosen meanwhile wins
  try { at = await locate(); } catch { if (!wanted()) return null; if (!quiet && !toldNoPlace) { toldNoPlace = true; note(T.denied, 4500); } return false; } // said once: the radar is loading at the same moment
  dotHere(at); if (!wanted()) return null;
  const s = W.nearest([at.lon, at.lat])[0]; if (s !== view.site) { view.site = s; view.i = 0; change(); }
  W.map[quiet ? "jumpTo" : "flyTo"]({ center: [at.lon, at.lat], zoom: Math.min(8, Math.max(6.9, W.map.getZoom())) }); return true;
}

$("b-layers").onclick = () => (pro() ? layers() : overlays());
$("b-level").onclick = () => levels();
/* What Simple mode leaves out. Pro comes back just as it was */
const EXTRA = ["product", "sat", "talks", "buoys", "fronts", "stations", "isobars", "outlook", "dots", "counties", "model", "field", "span"], EASY = ["off", "storm", "flood", "winter"];
function ease() {
  if (sfc()) view.fronts = view.stations = false; Object.assign(view, { product: "rain", talks: false, buoys: false, fronts: false, stations: false, isobars: false, dots: false, counties: true, span: "1" }); W.storm.models = false;
  view.sat = view.mode === "sat" ? "geo" : "off"; if (!EASY.includes(view.outlook)) { view.outlook = "off"; view.oday = 0; } if (view.model !== "dust") { view.model = "hrrr"; view.field = "refl"; }
}
function setLevel(to) {
  const was = level; level = to; asked = true; view.ahead = to === "simple"; keep.write("level", to); shut(); if (was === to) return titles();
  if (to === "simple") { keep.write("view-pro", Object.fromEntries(EXTRA.map((k) => [k, view[k]]))); ease(); if (W.map?.getPitch() > 1) $("b-tilt").click(); }
  else { const old = keep.read("view-pro", {}); if (sal()) { delete old.model; delete old.field; } if (view.mode !== "sat") delete old.sat; else if (old.sat === "off") old.sat = "geo"; Object.assign(view, old); W.storm.models = true; }
  if (view.mode === "model" && !sal() && W.map && !W.covered(view.model, W.map.getCenter().toArray())) pickModel("gfs"); view.i = 0; if (view.mode === "storm") { titles(); legend(); W.drawStorm(); remember(); } else if (W.map) change(); else { titles(); legend(); remember(); }
  if (tab === "forecast") forecast(); if (tab === "marcelo") marcelo();
}
function speak(v) { lang = v; T = TEXT[v]; keep.write("lang", v); words(); bell.at = 0; bellSync(); }
function levels(first) {
  const L = T.level, card = (k) => el("button", { type: "button", "aria-pressed": String(!first && level === k), onclick: () => setLevel(k) }, el("b", {}, L.names[k]), el("small", {}, L.about[k]));
  const tongue = el("div", { className: "seg tongue", role: "group", "aria-label": "Language / Idioma" }, [["en", "English"], ["es", "Español"]].map(([v, w]) => el("button", { type: "button", lang: v, "aria-pressed": String(v === lang), onclick: () => { if (v === lang) return; speak(v); if (tab === "marcelo") marcelo(); if (tab === "forecast") forecast(); levels(first); document.querySelector(`.tongue [lang=${v}]`)?.focus({ preventScroll: true }); } }, w)));
  sheet(first ? L.first : L.mode, tongue, el("div", { className: "levels" }, card("simple"), card("pro")), el("p", { className: "dim small", style: "margin-top:12px" }, L.change));
}
/* Data overlays: what can be laid over the radar and satellite. Each row turns one on or off and says what there is now */
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const levelName = (k, l) => (l < 1 ? T.risk.plain : `${T.risk.levels[l] || T.ov.level(l)}: ${T.risk[k === "flood" ? "floodNames" : "stormNames"][l]}`);
function overStatus(k) {
  const O = T.ov, d = W.over[k === "storm" || k === "wet" ? "risk" : k]?.data; if (d === false) return O.off; if (d === null) return T.loading;
  if (k === "reports") return O.reportsN(W.seen().length);
  if (k === "talks") { const n = W.talksNow().length; return (n ? O.talksN(n) : O.talks0) + (d.missing?.length ? " " + O.part : ""); }
  if (k === "tropics") return d.list.length ? O.tropicsN(d.list.length) : O.tropics0;
  if (k === "buoys") return O.buoysN(d.list.length);
  if (k === "sea") return O.seaN(d.list.length);
  if (W.SHADES[k]) { const s = d.steps[view.oday]; if (!s) return O.off; if (CLIMATE.includes(k)) return O.tapFor; const top = Object.keys(W.SHADES[k]).filter((c) => s.areas.some((a) => a.c === c)).pop(); return top ? O.top(O[k + "Names"][top]) : O.noRisk; }
  const key = k === "wet" ? "flood" : "storm", day0 = d[key]?.[view.oday]; if (!day0) return O.off; const top = Math.max(0, ...day0.areas.map((a) => a.level)); return top ? O.top(levelName(key, top)) : O.noRisk;
}
const OUT = { storm: "storm", wet: "flood", fire: "fire", winter: "winter", temp: "temp", rain: "rain", drought: "drought" }, CLIMATE = ["temp", "rain", "drought"], isOn = (k) => (OUT[k] ? view.outlook === OUT[k] : view[k]);
const plainDate = (t, how) => new Intl.DateTimeFormat(loc(), { timeZone: "UTC", ...how }).format(t).replace(".", "");
function stepName(k, s, n) { // the dates of one map of an outlook, short enough for a button
  if (!s || !s.start) return T.ov.spans[k]?.[n] || `${T.risk.day} ${n + 1}`;
  if (k === "fire") { const d = dayKey(s.start, HERE); return d < dayKey(Date.now(), HERE) ? day(s.start, HERE, "long") : riskName(d, HERE); }
  if (k === "winter") return `${day(s.start, HERE)} ${T.ov.to} ${day(s.end, HERE).toLowerCase()}`.replace(/ (\w)(\w*)$/, (_, a, b) => " " + (lang === "es" ? a : a.toUpperCase()) + b);
  if (k === "drought") return T.ov.through(plainDate(s.end, { month: "long", day: "numeric" }));
  const a = new Date(s.start), b = new Date(s.end), M = (t, how = "short") => plainDate(t, { month: how });
  if (n === 2) return caps(M(a, "long")); if (n === 3) return caps(`${M(a)} ${T.ov.to} ${M(b)}`);
  return lang === "es" ? (M(a) === M(b) ? `${a.getUTCDate()} al ${b.getUTCDate()} ${M(b)}` : `${a.getUTCDate()} ${M(a)} al ${b.getUTCDate()} ${M(b)}`) : M(a) === M(b) ? `${M(a)} ${a.getUTCDate()} to ${b.getUTCDate()}` : `${M(a)} ${a.getUTCDate()} to ${M(b)} ${b.getUTCDate()}`;
}
const farOff = () => { const c = W.map.getCenter(); return !(c.lat > 24 && c.lat < 50 && c.lng > -126 && c.lng < -66); };
const goTo = (points, zoom) => { if (view.mode === "site") { view.mode = "us"; view.i = 0; change(); } W.frame(points, { top: 110, bottom: 190, left: 24, right: 60 }, zoom); };
const nearIsles = ([lng, lat]) => lng > -68.5 && lng < -64 && lat > 17 && lat < 19.5;
async function overTurn(k) {
  const now = () => isOn(k), on = !now();
  if (OUT[k]) { view.outlook = on ? OUT[k] : "off"; view.oday = 0; } else view[k] = on;
  if (on && (view.mode === "model" || view.mode === "storm")) { view.mode = "us"; view.i = 0; } if (on && W.floods.practice) await W.practiceFlood(false);
  change(); overlays(); if (!on || !(OUT[k] || W.over[k])) return;
  await W.loadOver(); if (!now()) return; const b = W.map.getBounds(), sees = ([x, y]) => x > b.getWest() && x < b.getEast() && y > b.getSouth() && y < b.getNorth();
  if (OUT[k]) { if (farOff() && !(k === "drought" && nearIsles(Object.values(W.map.getCenter())))) goTo([[-122, 27], [-69, 48]], 5); } // the outlooks cover only the mainland
  else if (k === "talks") { const all = W.talksNow().map((t) => t.ring); if (all.length && !all.flat().some(sees)) goTo(all.flat(), 6.4); }
  else if (k === "tropics") { const all = W.over.tropics.data?.list || []; if (all.length) goTo(all.flatMap((a) => (a.geo.type === "Polygon" ? [a.geo.coordinates] : a.geo.coordinates).flat(2)), 4); }
}
function overlays() {
  const O = T.ov, at = $("sheet").hidden || !$("sheet-body").querySelector(".overs") ? 0 : $("sheet-body").scrollTop, focus = document.activeElement?.dataset?.k;
  const row = (k, color, name, on, status) => el("button", { className: "row over", type: "button", role: "switch", "aria-checked": String(!!on), "data-k": k, style: `--c:${color}`, onclick: () => overTurn(k) }, el("i"), el("span", {}, name, el("small", {}, status)), el("u", { "aria-hidden": "true" }));
  const live = (k, color, name, about) => { const on = isOn(k); return row(k, color, name, on, on ? overStatus(k) : about); }, plain = (k, color, about) => row(k, color, T[k], view[k], about);
  const steps = (k) => { // the dates of an outlook, and what its colors mean
    const all = isOn(k) && W.over[k].data && W.over[k].data.steps; if (!all) return null; const s = all[view.oday], codes = s ? Object.keys(W.SHADES[k]).filter((c) => s.areas.some((a) => a.c === c)).reverse() : [];
    return [all.length > 1 && el("div", { className: "opts dayrow", role: "group", "aria-label": T.risk.day }, all.map((x, n) => el("button", { type: "button", "aria-pressed": String(view.oday === n), "data-k": "d" + n, onclick: () => { view.oday = n; change(); overlays(); } }, stepName(k, x, n)))),
      all.length === 1 && s && el("p", { className: "dim small" }, stepName(k, s, 0)), codes.length > 0 && el("ul", { className: "shades" }, codes.map((c) => el("li", {}, el("i", { style: `background:${W.SHADES[k][c]}` }), O[k + "Names"][c])))];
  };
  const dates = (view.outlook === "storm" || view.outlook === "flood") && W.over.risk.data && W.over.risk.data[view.outlook], days = (key) => view.outlook === key && dates && el("div", { className: "opts dayrow", role: "group", "aria-label": T.risk.day }, dates.map((d, n) => el("button", { type: "button", "aria-pressed": String(view.oday === n), "data-k": "d" + n, onclick: () => { view.oday = n; change(); overlays(); } }, d ? riskName(d.date, HERE) : T.risk.day + " " + (n + 1))));
  if (!pro()) sheet(T.layers, el("div", { className: "overs" }, el("h3", {}, O.now), plain("warn", "#ff3333", O.warnB), plain("flood", "#0b6fd6", O.floodB), live("reports", "#4c3fc4", O.reports, O.reportsB), plain("bolt", "#ffd21a", O.boltB), plain("paths", "#ffffff", O.pathsB),
    el("h3", {}, O.next), live("storm", "#ffa366", O.storm, O.mainland), days("storm"), live("wet", "#7ddc7d", O.wet, O.mainland), days("flood"), live("winter", "#a9c7dd", O.winter, O.mainland), steps("winter"), live("tropics", "#ff9b2f", O.tropics, O.tropicsB), el("h3", {}, O.sea), live("sea", "#4fd8d0", O.seaAlerts, O.seaB)),
    el("button", { className: "btn plain into", type: "button", style: "margin-top:16px", onclick: () => levels() }, el("span", {}, T.level.more, el("small", {}, T.level.about.pro)), el("b", { "aria-hidden": "true" }, "›")), el("p", { className: "dim small", style: "margin-top:14px" }, O.src));
  else sheet(O.title, el("div", { className: "overs" },
    el("h3", {}, O.now), plain("warn", "#ff3333", O.warnB), live("talks", "#ff9df0", O.talks, O.talksB), live("reports", "#4c3fc4", O.reports, O.reportsB), plain("flood", "#0b6fd6", O.floodB), plain("paths", "#ffffff", O.pathsB), plain("bolt", "#ffd21a", O.boltB),
    el("h3", {}, O.next), live("storm", "#ffa366", O.storm, O.mainland), days("storm"), live("wet", "#7ddc7d", O.wet, O.mainland), days("flood"), live("fire", "#ff4a3a", O.fire, O.mainland), steps("fire"), live("winter", "#a9c7dd", O.winter, O.mainland), steps("winter"), live("tropics", "#ff9b2f", O.tropics, O.tropicsB),
    el("h3", {}, O.sea), live("buoys", "#2f80c9", O.buoys, O.buoysB), live("sea", "#4fd8d0", O.seaAlerts, O.seaB),
    el("h3", {}, O.climate), live("temp", "#ff9440", O.temp, O.climateB), steps("temp"), live("rain", "#57cf76", O.rain, O.climateB), steps("rain"), live("drought", "#c98548", O.drought, O.droughtB), steps("drought"),
    el("h3", {}, O.surface), plain("fronts", "#5aa2ff", O.frontsB), plain("stations", "#ff9d8a", O.stationsB), plain("isobars", "#c9c9d2", O.isobarsB)),
    el("p", { className: "dim small", style: "margin-top:14px" }, O.src));
  $("sheet-body").scrollTop = at; if (focus) $("sheet-body").querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
}
/* What a tap on an overlay opens */
const reportName = (r) => T.ov.types[r.type] || caps(r.type.toLowerCase()), reportSize = (r) => (!r.mag ? "" : r.kind === "hail" ? T.ov.hail(r.mag) : /mph/i.test(r.unit) ? `${Math.round(r.mag)} mph` : /inch/i.test(r.unit) ? T.ov.inch(r.mag) : "");
const reportAge = (r) => { const m = Math.max(0, Math.round((Date.now() - r.t) / 6e4)); return m < 60 ? T.fl.min(m) : T.fl.hours(Math.round(m / 60)); };
function reportSheet(list, button) {
  const O = T.ov, f = list[0], head = (r) => [reportName(r), reportSize(r)].filter(Boolean).join(": ");
  sheet(O.reports, el("ul", { className: "waters" }, list.slice(0, 12).map((r) => el("li", { className: "card water", style: `border-left-color:${O.tint[r.kind]}` }, el("h3", {}, head(r)), el("p", {}, floodSpot(r)), el("p", { className: "dim small" }, `${dated(r.t)}, ${clock(r.t)} (${reportAge(r)})`), r.text && el("p", { lang: "en", className: "words" }, r.text), floodBy(r) && el("p", { className: "dim small" }, `${T.fl.from}: ${floodBy(r)}`)))), el("p", { className: "dim small", style: "margin-top:12px" }, O.reportsNote), button);
  told = { title: head(f), color: O.tint[f.kind], lead: floodSpot(f), head: `${dated(f.t)}, ${clock(f.t)}`, body: f.text }; if (taping) W.frame([[f.lon, f.lat]], free(), W.map.getZoom());
}
const inSpanish = (s) => (lang === "es" ? caps(T.ov.about.reduce((a, [en, es]) => a.replace(new RegExp(en, "gi"), es), s)) : s);
function talkSheet(t, button) {
  const O = T.ov, rain = t.kind === "rain", color = rain ? "#4be38a" : "#ff9df0", title = `${rain ? O.rainTalk : O.stormTalk} ${t.n}`, until = `${T.until} ${dated(t.to)}, ${clock(t.to, undefined, true)}`;
  sheet(title, el("p", { className: "untilline", style: `--c:${color}` }, until), el("p", { className: "read" }, inSpanish(t.about)), el("p", { className: "dim" }, `${T.areaIn}: `, el("span", { lang: "en" }, t.areas)), t.chance >= 0 && el("p", { style: "font-weight:700" }, O.chance(t.chance)), el("p", { lang: "en", style: "margin-top:12px" }, t.summary),
    t.text && el("details", { className: "more" }, el("summary", {}, O.whole), el("div", { lang: "en" }, t.text)), el("p", { className: "dim small", style: "margin-top:12px" }, rain ? O.rainWhat : O.stormWhat), button);
  told = { title, color, lead: until, head: inSpanish(t.about), body: t.summary, foot: O.notWarning }; if (taping) W.frame(t.ring, free());
}
function buoySheet(s, button) {
  const O = T.ov, name = s.name || `${O.station} ${s.id}`, wind = s.wind === null ? null : `${s.from === null || s.wind < 1 ? "" : compassAt(s.from) + " "}${Math.round(s.wind)} mph${s.gust > s.wind + 1 ? `, ${O.gusts(Math.round(s.gust))}` : ""}`;
  const rows = [[O.waves, s.wave === null ? null : O.feet(s.wave)], [O.every, s.wave === null || s.per === null ? null : O.secs(Math.round(s.per))], [O.water, s.sea === null ? null : deg(s.sea)], [O.wind, wind], [O.air, s.air === null ? null : deg(s.air)]].filter(([, v]) => v);
  sheet(name, el("dl", { className: "facts" }, rows.map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))), el("p", { className: "dim small", style: "margin-top:12px" }, `${dated(s.t)}, ${clock(s.t).replace(/\.$/, "")}. ${O.buoyNote}`), button);
  told = { title: name, color: W.waveColor(s.wave), lead: s.wave === null ? "" : `${O.waves}: ${O.feet(s.wave)}`, rows: rows.slice(s.wave === null ? 0 : 1) };
}
const compassAt = (d) => T.fl.points[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];
function seaSheet(list) {
  const O = T.ov, f = list[0], until = (a) => (a.ends ? `${T.until} ${lang === "es" ? "el " + dated(a.ends).toLowerCase() : dated(a.ends)}, ${clock(a.ends)}` : "");
  sheet(list.length > 1 ? O.seaAlerts : eventName(f.event), list.slice(0, 6).map((a) => { const box = el("div", { lang: "en" }, T.loading); let asked = false;
    return el("div", { style: "margin-bottom:14px" }, el("p", { className: "untilline", style: `--c:${W.seaColor(a.sig)}` }, list.length > 1 && el("b", { style: "display:block" }, eventName(a.event)), until(a)),
      el("details", { className: "more", ontoggle: () => { if (asked) return; asked = true; nws("https://api.weather.gov/alerts/" + a.id).then(({ properties: p }) => box.replaceChildren(el("p", { style: "font-weight:700" }, p.areaDesc), [p.description, p.instruction].filter(Boolean).join("\n\n"))).catch(() => { asked = false; box.textContent = T.ov.off; box.lang = lang; }); } }, el("summary", {}, O.notice), box)); }));
  told = { title: eventName(f.event), color: W.seaColor(f.sig), lead: until(f) };
}
function tropicSheet(a) {
  const O = T.ov, made = W.over.tropics.data?.made, c = W.tropicColor(a.seven), odds = (n) => (n > 60 ? O.odds[2] : n >= 40 ? O.odds[1] : O.odds[0]);
  sheet(O.tropics, el("p", { className: "untilline", style: `--c:${c}` }, O.form(odds(a.seven))), el("dl", { className: "facts" }, [[O.in2, a.two], [O.in7, a.seven]].map(([k, n]) => el("div", {}, el("dt", {}, k), el("dd", {}, `${n}%`)))), el("p", { style: "margin-top:12px" }, O.tropicsNote), made && el("p", { className: "dim small", style: "margin-top:10px" }, O.madeBy(`${dated(made)}, ${clock(made)}`)));
  told = { title: O.tropics, color: c, lead: O.form(odds(a.seven)), rows: [[O.in2, a.two + "%"], [O.in7, a.seven + "%"]], foot: O.tropicsNote };
}
function outlookLine(lng, lat) { // the risk at a tapped place, for its card
  const k = view.outlook, own = W.SHADES[k], main = lat > 24 && lat < 50 && lng > -126 && lng < -66;
  if (own) {
    const s = view.mode !== "model" && W.over[k].data && W.over[k].data.steps[view.oday]; if (!s || !(main || (k === "drought" && nearIsles([lng, lat])))) return null;
    const c = Object.keys(own).filter((x) => s.areas.some((a) => a.c === x && a.shapes.some((p) => inShape([lng, lat], p)))).pop(), O = T.ov;
    return el("p", { className: "untilline", style: `--c:${c ? own[c] : "#777"};margin-top:12px` }, `${O[k]}, ${stepName(k, s, view.oday).replace(/^./, (x) => (lang === "es" || k === "fire" || k === "drought" ? x.toLowerCase() : x))}: `, el("b", {}, (c ? O[k + "Names"][c] : O.none[k])));
  }
  if (view.outlook === "off" || view.mode === "model" || !W.over.risk.data) return null; const d = W.over.risk.data[view.outlook]?.[view.oday]; if (!d) return null; const l = levelAt(d, [lng, lat]); if (!(lat > 24 && lat < 50 && lng > -126 && lng < -66)) return null;
  return el("p", { className: "untilline", style: `--c:${l >= 1 ? RISKS[view.outlook][l] : "#777"};margin-top:12px` }, `${view.outlook === "flood" ? T.ov.wet : T.ov.storm}, ${riskName(d.date, HERE).toLowerCase()}: ${l ? levelName(view.outlook, l) : T.risk.none.toLowerCase()}`);
}
function layers() {
  const group = (title, list) => [el("h3", {}, title), el("div", { className: "opts" }, list.map(([words, on, act]) => el("button", { type: "button", "aria-pressed": String(!!on), onclick: () => { act(); change(); layers(); } }, words)))];
  const local = (product) => () => { if (view.mode !== "site") { view.site = W.nearest(Object.values(W.map.getCenter()))[0]; view.sat = view.mode === "sat" ? "off" : view.sat; view.mode = "site"; view.i = 0; if (W.map.getZoom() < 5.6) W.map.easeTo({ zoom: 6.6 }); } view.product = product; };
  const sat = (kind) => () => { view.sat = kind; if ((view.mode === "model" || view.mode === "storm") && kind !== "off") { view.mode = "sat"; view.i = 0; } if (kind === "off" && view.mode === "sat") { view.mode = "us"; view.i = 0; } };
  const at = $("sheet").hidden ? 0 : $("sheet-body").scrollTop, focus = [...$("sheet-body").querySelectorAll("button")].indexOf(document.activeElement);
  sheet(T.layers,
    el("button", { className: "btn plain into", type: "button", onclick: overlays }, el("span", {}, T.ov.title, el("small", {}, T.ov.hint)), el("b", { "aria-hidden": "true" }, "›")),
    group(T.local, ["rain", "velocity", "types", "total"].map((k) => [T[k], view.mode === "site" && view.product === k, local(k)])),
    group(T.national, [[T.rain, view.mode === "us", () => { if (view.mode === "sat") view.sat = "off"; view.mode = "us"; view.i = 0; }]]),
    group(T.sat, [[T.geoB, view.sat === "geo", sat("geo")], [T.irB, view.sat === "ir", sat("ir")], ...(view.sat !== "off" && view.sat !== "geo" && view.sat !== "ir" ? [[T.sky.names[view.sat][0], true, () => {}]] : []), [T.off, view.sat === "off", sat("off")]]),
    el("button", { className: "btn plain into", type: "button", style: "margin-top:10px", onclick: skies }, el("span", {}, T.sky.pick, el("small", {}, T.sky.hint)), el("b", { "aria-hidden": "true" }, "›")),
    group(T.extras, [["dots", "dots"], ["counties", "counties"]].map(([k]) => [T[k], view[k], () => (view[k] = !view[k])])));
  $("sheet-body").scrollTop = at; if (focus >= 0) $("sheet-body").querySelectorAll("button")[focus]?.focus({ preventScroll: true });
}
/* Every kind of satellite picture, in the order of the satellite's own bands */
const SKIES = [["made", ["geo", "dlc", "fire"]], ["light", ["b01", "b02", "b03", "b04", "b05", "b06"]], ["short", ["b07"]], ["vapor", ["b08", "b09", "b10"]], ["long", ["b11", "b12", "ir", "b14", "b15", "b16"]]];
function skies() {
  const S = T.sky, pick = (k) => { view.sat = k; view.i = 0; if (view.mode === "model" || view.mode === "storm") view.mode = "sat"; change(); shut(); };
  sheet(S.pick, el("div", { className: "skies" }, SKIES.flatMap(([g, list]) => [el("h3", {}, S.groups[g]), g === "light" && el("p", { className: "dim small" }, S.day), el("div", { className: "opts" }, list.map((k) => el("button", { type: "button", "aria-pressed": String(view.sat === k), "data-k": k, onclick: () => pick(k) }, S.names[k][0], el("small", {}, S.names[k][1]))))])));
}
$("sfield").onclick = skies;
const DIRS = () => (lang === "es" ? "N NE E SE S SO O NO" : "N NE E SE S SW W NW").split(" ");
function stationCard(id) {
  const s = W.surface.stations?.stations.find((x) => x[0] === id); if (!s) return;
  const [, lon, lat, ago, t, d, dir, kt, gust, slp, cover, vis] = s, near = places.reduce((a, p) => { const k = W.km([p[1], p[2]], [lon, lat]); return k < a[0] ? [k, p] : a; }, [1e9, null]);
  const mph = (k) => Math.round(k * 1.15078), unit = W.surface.celsius ? " °C" : " °F", facts = [[T.stT, W.degrees(t) + unit]];
  if (d !== null) facts.push([T.stD, W.degrees(d) + unit]);
  if (kt !== null) facts.push([T.wnd, kt < 1 ? T.calm : `${dir > 0 ? DIRS()[Math.round(dir / 45) % 8] + " " : ""}${mph(kt)} mph`]);
  if (gust) facts.push([T.gust, mph(gust) + " mph"]);
  if (slp !== null) facts.push([T.stP, slp.toFixed(1) + " mb"]);
  if (vis) facts.push([T.vis, vis + (+vis >= 10 ? "+" : "") + " mi"]);
  sheet(near[0] < 45 ? `${near[1][0]} (${id})` : id, cover !== null && el("p", { className: "read" }, T.cover[cover]), el("p", { className: "dim small" }, T.ago(ago + Math.round((Date.now() - W.surface.stations.from) / 6e4))),
    el("dl", { className: "facts" }, facts.map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))),
    el("button", { className: "btn", type: "button", onclick: () => { setPlace({ name: near[0] < 12 ? near[1][0] : "", lat, lon }); open("forecast"); } }, T.here));
}
const modelSays = ({ field, value }) => field === "refl" ? `${Math.round(value)} dBZ` : field === "temp" || field === "dew" ? deg(value) : field === "gust" ? `${Math.round(value)} mph` : field === "cape" ? `${Math.round(value / 50) * 50} J/kg` : field === "dust" ? T.dustWord[dustLevel(value)] : field === "upper" ? `${Math.round(value)} × 10⁻⁵ /s` : `${value < 0.095 ? value.toFixed(2) : value.toFixed(1)} ${T.inches}`;
function tapped(e) {
  if (view.mode === "storm") {
    const p = W.map.queryRenderedFeatures([[e.point.x - 16, e.point.y - 16], [e.point.x + 16, e.point.y + 16]], { layers: ["h-points", "h-now"] })[0], d = W.storm.list[view.i]?.data; if (!p || !d) return;
    if (!p.properties.i) return $("s-info").onclick(); const q = d.points[p.properties.i];
    return sheet(`${T.posAt}: ${pointTime(q.t)}`, W.storm.practice && el("p", { style: "font-weight:700;color:#ffb52e" }, T.drillPill("María, 2017")), el("p", { className: "read" }, `${T.cats[W.category(q.kt)]}, ${q.mph} mph`), el("p", { className: "dim" }, `${longDate(q.t)}. ${T.gusts}: ${q.gust} mph`), el("p", { style: "margin-top:12px" }, T.coneNote));
  }
  const near = [[e.point.x - 14, e.point.y - 14], [e.point.x + 14, e.point.y + 14]];
  const dot = view.dots && view.mode !== "model" && W.map.queryRenderedFeatures(near, { layers: ["dots"] })[0];
  if (dot && !taping) { view.site = dot.properties.id; if (view.mode !== "site") { if (view.mode === "sat") view.sat = "off"; view.mode = "site"; view.i = 0; } return change(); }
  const st = view.stations && view.mode !== "model" && W.map.queryRenderedFeatures([[e.point.x - 20, e.point.y - 20], [e.point.x + 20, e.point.y + 20]], { layers: ["st-sky"] }).sort((a, b) => W.km(a.geometry.coordinates, e.lngLat.toArray()) - W.km(b.geometry.coordinates, e.lngLat.toArray()))[0];
  if (st && !taping) return stationCard(st.properties.id);
  const warn = view.warn && view.mode !== "model" && W.map.queryRenderedFeatures(e.point, { layers: ["warn-fill"] }).map((f) => f.properties) || [];
  const seen = new Set(), cards = warn.filter((p) => !seen.has(p.id || p.event + p.ends) && seen.add(p.id || p.event + p.ends)).map((p) => ({ event: p.event, end: Date.parse(p.ends), area: p.area, text: p.text, geo: (W.warned.list || []).find((f) => f.properties.id === p.id && f.properties.event === p.event)?.geometry })).sort((a, b) => rank(a.event) - rank(b.event));
  const toWarning = cards.length > 0 && el("button", { className: "btn plain", type: "button", onclick: () => warningSheet(cards) }, `${eventName(cards[0].event)}: ${T.seeTowns}`);
  const wet = view.flood && view.mode !== "model" && W.map.queryRenderedFeatures([[e.point.x - 18, e.point.y - 18], [e.point.x + 18, e.point.y + 18]], { layers: ["floods"] }).map((f) => W.floods.list[f.properties.i]).filter(Boolean);
  if (wet && wet.length) { sheet(T.flood, floodList(wet), toWarning); const f = wet[0]; told = { title: T.flood, color: "#0b6fd6", lead: floodSpot(f), head: `${T.fl.kinds[f.kind]} · ${dated(f.t)}, ${clock(f.t)}`, body: f.text, foot: T.risk.road }; if (taping) W.frame([[f.lon, f.lat]], free(), W.map.getZoom()); return; }
  const near2 = (layer, px) => (view.mode === "model" ? [] : W.map.queryRenderedFeatures([[e.point.x - px, e.point.y - px], [e.point.x + px, e.point.y + px]], { layers: [layer] }));
  const met = view.reports ? [...new Set(near2("reports", 15).map((f) => f.properties.i))].map((i) => W.seen()[i]).filter(Boolean) : [];
  if (met.length) return reportSheet(met, toWarning);
  const way = view.paths && view.mode !== "model" && W.map.queryRenderedFeatures([[e.point.x - 13, e.point.y - 13], [e.point.x + 13, e.point.y + 13]], { layers: ["path-cells", "path", "path-tips"] }).map((f) => W.paths.list[f.properties.i]).filter(Boolean)[0];
  if (way) return pathCard(way, toWarning);
  const spot = view.buoys && W.over.buoys.data?.list?.[[...near2("buoys", 13), ...near2("buoys-small", 13)][0]?.properties.i]; if (spot) return buoySheet(spot, toWarning);
  const sea = view.sea && !cards.length ? [...new Set(near2("sea-fill", 1).map((f) => f.properties.i))].map((i) => W.over.sea.data?.list?.[i]).filter(Boolean) : []; if (sea.length) return seaSheet(sea);
  const talk = view.talks && W.talksNow()[near2("talks-fill", 1)[0]?.properties.i], toTalk = talk && el("button", { className: "btn plain", type: "button", onclick: () => talkSheet(talk) }, `${talk.kind === "rain" ? T.ov.rainTalk : T.ov.stormTalk} ${talk.n}`);
  if (talk && !cards.length) return talkSheet(talk);
  const brew = view.tropics && W.over.tropics.data?.list?.[near2("tropics-fill", 1)[0]?.properties.i]; if (brew && !cards.length) return tropicSheet(brew);
  const { lng, lat } = e.lngLat, v = W.valueAt([lng, lat]);
  const town = places.reduce((a, p) => { const k = W.km([p[1], p[2]], [lng, lat]); return k < a[0] ? [k, p] : a; }, [1e9, null]), name = town[0] < 60 ? town[1][0] : `${Math.abs(lat).toFixed(2)}° N, ${Math.abs(lng).toFixed(2)}° W`;
  if (view.mode === "model" && taping) return;
  if (view.mode === "model") return sheet(name, el("p", { className: "read" }, v === null ? T.outside : v === 0 ? (view.field === "dust" ? T.dustWord[0] : /^(refl|rain6|total)$/.test(view.field) ? T.dry6 : T.little) : modelSays(v)), el("p", { className: "dim" }, `${T.fields[view.field]}, ${$("clock").textContent}`), guess() && el("p", { className: "dim small", style: "margin-top:8px" }, T.reflWhy), el("button", { className: "btn", type: "button", onclick: () => { setPlace({ name: town[0] < 12 ? town[1][0] : "", lat: +lat.toFixed(4), lon: +lng.toFixed(4) }); open("forecast"); } }, T.here));
  const says = v === null ? null : v === 0 ? (view.product === "velocity" ? T.noMotion : T.noEcho) : v.dbz !== undefined ? [T.dbz(v.dbz), `${Math.round(v.dbz)} dBZ`] : v.mph !== undefined ? [T.wind(v.mph)] : [T.kinds[v.kind]];
  const forecastHere = el("button", { className: "btn leave", type: "button", onclick: () => { setPlace({ name: town[0] < 12 ? town[1][0] : "", lat: +lat.toFixed(4), lon: +lng.toFixed(4) }); open("forecast"); } }, T.here);
  if (taping && !cards.length) return shut(); // while recording, a tap on an empty place closes the card
  if (cards.length) return warningSheet(cards, toTalk ? el("div", {}, toTalk, forecastHere) : forecastHere);
  sheet(name, says && (Array.isArray(says) ? [el("p", { className: "read" }, says[0]), says[1] && el("p", { className: "dim" }, says[1])] : el("p", {}, says)), outlookLine(lng, lat), forecastHere);
}

/* ---------- Places ---------- */
/* Marcelo's two regions, one tap apart. Each remembers its last town */
const REGIONS = { rgv: { name: "Harlingen", lat: 26.1906, lon: -97.6961, box: [-99.7, 25.7, -97, 27] }, pr: { name: "San Juan", lat: 18.4655, lon: -66.1057, box: [-68, 17.6, -65.1, 18.7] } };
const regionOf = (p) => Object.keys(REGIONS).find((r) => { const [w, s, e, n] = REGIONS[r].box; return p.lon > w && p.lon < e && p.lat > s && p.lat < n; });
const regionPick = (stay) => el("div", { className: "opts region", role: "group", "aria-label": T.pick }, Object.keys(REGIONS).map((r) => el("button", { type: "button", value: r, "aria-pressed": String(regionOf(place) === r), onclick: () => {
  if (regionOf(place) === r) return; const { name, lat, lon } = keep.read("last-" + r, null) || REGIONS[r]; setPlace({ name, lat, lon }); if (W.map) { W.map.jumpTo({ center: [lon, lat] }); const s = W.nearest([lon, lat])[0]; if (view.mode === "site" && s !== view.site) { view.site = s; titles(); W.apply(); } }
  if (stay) holdAt(stay, r); else { $("s-forecast").scrollTop = 0; focusOn("#s-forecast > .region", r); }
} }, r === "pr" ? T.pr : T.valley)));
const focusOn = (where, r, tries = 60) => { const b = document.querySelector(`${where} button[value=${r}]`); if (b && fc.data) b.focus({ preventScroll: true }); else if (tries) setTimeout(focusOn, 150, where, r, tries - 1); };
function holdAt(id, r) { // the cards above are still filling: keep this one in view until they settle or the person scrolls
  const page = $("s-forecast"), end = Date.now() + 12e3; let on = true; const stop = () => { on = false; }; for (const e of ["pointerdown", "wheel", "touchmove", "keydown"]) page.addEventListener(e, stop, { once: true, passive: true });
  const step = () => { if (!on || Date.now() > end || tab !== "forecast") return; const b = $(id); if (b && fc.data) { const d = b.getBoundingClientRect().top - page.getBoundingClientRect().top - 12; if (Math.abs(d) > 2) page.scrollTop += d; } setTimeout(step, 120); }; setTimeout(step, 50); focusOn("#" + id, r);
}
function setPlace(p) { going++; place = p; keep.write("place", p); if (regionOf(p)) keep.write("last-" + regionOf(p), p); if (W.map) pinMe(); fc.data = null; al.list = null; nr.key = ""; loadAlerts(); if (tab === "forecast") forecast(); if (tab === "alerts") alerts(); }
const spot = (p) => ({ name: p[0], lat: p[2], lon: p[1] });
function choosePlace(taker) { // taker: who gets the town; without one it becomes the forecast's place
  const give = typeof taker === "function" ? taker : null;
  const list = el("div"), own = places.filter((p) => p[3] === 1), flat = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const row = (p, small) => el("button", { className: "row", type: "button", onclick: () => { if (give) return give(spot(p)); shut(); setPlace(spot(p)); const s = W.nearest([p[1], p[2]])[0]; if (W.map) { W.map.jumpTo({ center: [p[1], p[2]] }); if (view.mode === "site" && s !== view.site) { view.site = s; titles(); W.apply(); } } } }, el("span", {}, p[0], small ? el("small", {}, small) : null));
  const state = (s) => ({ TX: "Texas", PR: "Puerto Rico" })[s] || s;
  const fill = (q) => {
    if (!q) return list.replaceChildren(el("h3", {}, T.valley), ...own.filter((p) => p[5] === "TX").sort((a, b) => a[4] - b[4]).map((p) => row(p)), el("h3", {}, T.pr), ...own.filter((p) => p[5] === "PR").sort((a, b) => a[4] - b[4]).map((p) => row(p)));
    const hits = own.filter((p) => flat(p[0]).includes(flat(q))).sort((a, b) => flat(b[0]).startsWith(flat(q)) - flat(a[0]).startsWith(flat(q)) || a[4] - b[4]).slice(0, 25);
    list.replaceChildren(el("h3", {}, T.results), ...(hits.length ? hits.map((p) => row(p, state(p[5]))) : [el("p", {}, T.none)]));
  };
  const find = el("input", { className: "find", type: "search", placeholder: T.find, "aria-label": T.find, autocomplete: "off", oninput: (e) => fill(e.target.value.trim()) });
  const said = el("p", { className: "dim small", role: "status" });
  fill("");
  sheet(T.pick, give && el("button", { className: "row", type: "button", onclick: () => give({ ...place }) }, el("span", {}, place.name || T.mine, el("small", {}, T.thisPlace))), find, el("button", { className: "btn plain", type: "button", onclick: async () => { said.textContent = T.loading; try { const at = await locate(); if (give) return give({ name: "", ...at }); shut(); setPlace({ name: "", ...at }); if (W.map) W.map.jumpTo({ center: [at.lon, at.lat] }); } catch { said.textContent = T.denied; } } }, T.mine), said, list);
}
const placeButton = () => el("button", { className: "where", type: "button", onclick: choosePlace }, el("span", {}, place.name || T.mine), art("M6 9l6 6 6-6"));

/* ---------- Forecast screen ---------- */
const fc = { data: null, at: 0, turn: 0 };
function sky(p, night) { // the same rules as the 7-day forecast on the site
  const codes = (p.icon || "").split("?")[0].split("/").slice(6).map((c) => c.split(",")[0]);
  const c = codes.find((k) => /^(hurricane|tropical)/.test(k)) || codes.find((k) => /^tsra/.test(k)) || codes.find((k) => WET.test(k)) || codes.find((k) => k !== "fog") || codes[0] || "";
  const windy = c.startsWith("wind_"), s = SKY[windy ? c.slice(5) : c], pop = p.probabilityOfPrecipitation?.value || 0;
  if (!s) return ["🌡️", p.shortForecast || ""];
  if (/^rain_showers/.test(c) && pop <= 20 && p.probabilityOfPrecipitation) return ["🌦️", lang === "es" ? "Aguaceros aislados" : "Isolated showers"];
  if (windy && !night) return ["💨", lang === "es" ? "Ventoso" : "Windy"];
  const clear = { "Sunny": ["🌙", "Clear", "Despejado"], "Mostly sunny": ["🌙", "Mostly clear", "Mayormente despejado"] }[s[1]], use = night && clear ? clear : s;
  return [use[0], use[lang === "es" ? 2 : 1]];
}
const F = (q) => (q && q.value !== null ? (q.value * 9) / 5 + 32 : null);
async function loadForecast() {
  const mine = ++fc.turn, at = place;
  const point = await nws(`https://api.weather.gov/points/${at.lat},${at.lon}`), p = point.properties;
  const [week, hours, near] = await Promise.all([nws(p.forecast), nws(p.forecastHourly).catch(() => null), nws(p.observationStations + "?limit=5").catch(() => null)]);
  let obs = null;
  for (const s of (near?.features || []).filter((s) => !s.geometry || W.km(s.geometry.coordinates, [at.lon, at.lat]) < 40).slice(0, 5)) { // a station across the island says nothing about this town
    const o = await get(`https://api.weather.gov/stations/${s.properties.stationIdentifier}/observations/latest`, "json", 9e3).catch(() => null), q = o?.properties;
    if (q && q.temperature?.value !== null && Date.now() - Date.parse(q.timestamp) < 2 * 36e5) { obs = { ...q, station: s.properties.name }; break; }
  }
  if (mine !== fc.turn) return;
  if (!at.name) { const r = p.relativeLocation?.properties; if (r) { place = { ...at, name: r.city }; keep.write("place", place); } }
  fc.data = { week, hours, obs, tz: p.timeZone, state: p.relativeLocation?.properties.state }; fc.at = Date.now();
}
const wrote = {}; // Marcelo's own words, from the home page of the site
async function takes() {
  if (!wrote[lang]) {
    const doc = new DOMParser().parseFromString(await get("/site/" + lang, "text"), "text/html"), today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
    wrote[lang] = [...doc.querySelectorAll("[data-forecast]")].map((c) => { const t = c.querySelector(".fc-take"); return t && today <= t.dataset.until ? { id: c.dataset.region, name: c.querySelector("h3").textContent, text: [...t.querySelectorAll("p:not(.fc-by)")].map((p) => p.textContent.trim()), by: t.querySelector(".fc-by")?.textContent.trim() } : null; }).filter(Boolean);
  }
  return wrote[lang];
}
const takeCard = (t, title) => el("div", { className: "card take" }, el("h2", {}, title), t.text.map((p) => el("p", {}, p)), t.by && el("p", { className: "by" }, t.by));
const areaOf = (state) => (state === "PR" ? "pr" : place.lat > 25.8 && place.lat < 26.8 && place.lon > -99.3 && place.lon < -97 ? "rgv" : "");
async function forecast() {
  const page = $("s-forecast");
  if (!fc.data || Date.now() - fc.at > 15 * 60e3) {
    if (!fc.data) page.replaceChildren(el("h1", { style: "font-size:inherit" }, placeButton()), regionPick(), el("p", { className: "dim", role: "status" }, T.loading));
    const was = place;
    try { await loadForecast(); } catch (e) {
      console.warn("Forecast:", e);
      if (place !== was || fc.data) { if (!fc.data) return; }
      else return page.replaceChildren(el("h1", { style: "font-size:inherit" }, placeButton()), regionPick(), el("div", { className: "card" }, el("p", {}, /404/.test(e) ? T.abroad : T.down), el("button", { className: "btn", type: "button", onclick: forecast }, T.again)));
    }
  }
  if (!fc.data) return; // another place was chosen meanwhile
  const { week, hours, obs, tz, state } = fc.data, hour = (hours?.properties.periods || []).filter((p) => Date.parse(p.endTime) > Date.now()).slice(0, 24), first = hour[0] || week.properties.periods[0];
  const temp = obs ? F(obs.temperature) : first.temperature, night = !first.isDaytime, s = sky(obs?.icon ? { icon: obs.icon } : first, night), feels = obs && (F(obs.heatIndex) ?? F(obs.windChill));
  const mphOf = (q) => (q && q.value !== null ? Math.round(q.value * 0.621371) : null), DIR = DIRS();
  const facts = [];
  if (obs) {
    if (feels !== null && Math.round(feels) !== Math.round(temp)) facts.push([T.feels, deg(feels)]);
    const w = mphOf(obs.windSpeed), g = mphOf(obs.windGust); if (w !== null) facts.push([T.wnd, w < 1 ? T.calm : `${obs.windDirection?.value !== null ? DIR[Math.round(obs.windDirection.value / 45) % 8] + " " : ""}${w}${g > w ? `–${g}` : ""} mph`]);
    if (obs.relativeHumidity?.value != null) facts.push([T.hum, Math.round(obs.relativeHumidity.value) + "%"]);
    if (obs.dewpoint?.value != null) facts.push([T.dew, deg(F(obs.dewpoint))]);
    if (obs.barometricPressure?.value) facts.push([T.pres, `${(obs.barometricPressure.value / 3386.39).toFixed(2)} inHg`]);
    if (obs.visibility?.value != null) facts.push([T.vis, `${Math.min(10, obs.visibility.value / 1609.34).toFixed(obs.visibility.value < 4800 ? 1 : 0)} mi`]);
  }
  const lows = {}, P = week.properties.periods; P.forEach((p) => { if (!p.isDaytime) lows[p.endTime.slice(0, 10)] = p.temperature; });
  const days = P.filter((p) => p.isDaytime).slice(0, 7);
  const mark = page.scrollTop;
  page.replaceChildren(
    el("h1", { style: "font-size:inherit" }, placeButton()), regionPick(),
    el("div", { className: "card" }, el("div", { className: "now" }, el("span", { className: "big" }, deg(temp)), el("span", { className: "pic", "aria-hidden": "true" }, s[0]), el("p", { className: "sky" }, s[1]), el("p", { className: "dim small" }, obs ? T.obs(obs.station.split(",")[0], clock(Date.parse(obs.timestamp), tz)) : T.est)),
      facts.length ? el("dl", { className: "facts" }, facts.map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))) : null),
    el("div", { id: "family" }), el("h2", {}, T.around), el("div", { className: "card", id: "around" }), el("div", { id: "take-here" }), el("div", { id: "myday" }), el("div", { id: "risk" }), el("div", { id: "air" }), el("div", { id: "beach" }),
    ...(hour.length ? [el("h2", {}, T.next), el("ul", { className: "hours", tabIndex: 0, "aria-label": T.next }, hour.map((p, i) => el("li", {}, i ? hourName(p.startTime, tz) : T.now, el("span", { "aria-hidden": "true" }, sky(p, !p.isDaytime)[0]), el("b", {}, deg(p.temperature)), el("em", {}, (p.probabilityOfPrecipitation?.value || 0) >= 10 ? p.probabilityOfPrecipitation.value + "%" : ""))))] : []),
    el("h2", {}, T.seven),
    el("ul", { className: "card days" }, days.map((p) => { const k = p.startTime.slice(0, 10), d = new Date(k + "T12:00:00Z"), q = sky(p), pop = p.probabilityOfPrecipitation?.value || 0; return el("li", {}, el("span", { className: "d" }, day(d, "UTC"), el("small", {}, new Intl.DateTimeFormat(loc(), { timeZone: "UTC", month: lang === "es" ? "short" : "numeric", day: "numeric" }).format(d))), el("span", { className: "i", "aria-hidden": "true" }, q[0]), el("span", { className: "s" }, q[1], pop >= 10 ? el("em", {}, `${T.chance} ${pop}%`) : null), el("span", { className: "t" }, el("span", { "aria-label": `${T.low} ${lows[k] ?? ""}`, role: "text" }, deg(lows[k])), el("b", { "aria-label": `${T.high} ${p.temperature}`, role: "text" }, deg(p.temperature)))); })),
    pro() && el("div", { id: "agree" }), el("p", { className: "dim small", style: "margin-top:12px" }, T.updated(`${day(Date.parse(week.properties.updateTime || week.properties.generatedAt), tz)} ${clock(Date.parse(week.properties.updateTime || week.properties.generatedAt), tz)}`)));
  family(); around(); myDay(); risk(); air(); beachDay(); agree(); page.scrollTop = mark;
  const area = areaOf(state); if (area) takes().then((all) => { const t = all.find((x) => x.id === area), h = $("take-here"); if (t && h) h.replaceChildren(takeCard(t, `${T.take}: ${t.name}`)); }).catch(() => {});
}
const hourName = (iso, tz) => { const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric" }).format(new Date(iso)).replace(/\s/g, " "); return lang === "es" ? s.replace("AM", "a.m.").replace("PM", "p.m.") : s; };

/* Rain and lightning around the place, and the day ahead (the arithmetic is in nowcast.js) */
const nr = { key: "", at: 0, rain: null, bolt: null }; // rain, bolt: undefined = not there, false = no answer
const miles = (km) => Math.max(1, Math.round(km / 1.609)), side = (b) => T.sides[Math.round(b / 45) % 8], five = (t) => clock(Math.round(t / 3e5) * 3e5, fc.data?.tz), icy = () => (fc.data?.hours?.properties.periods.find((p) => Date.parse(p.endTime) > Date.now())?.temperature ?? 60) <= 33;
async function around() {
  const at = [place.lon, place.lat], key = at.join(), now = Date.now(); drawAround();
  if (nr.key === key && now - nr.at < 110e3) return;
  if (nr.key !== key) nr.rain = nr.bolt = null;
  nr.key = key; nr.at = now;
  const put = (what, job) => job.catch((e) => (console.warn("Around:", what, e), false)).then((v) => { if (nr.key !== key) return; nr[what] = v; if (tab === "forecast") drawAround(); });
  await Promise.all([put("rain", W.radarNear(at).then((f) => (!f ? undefined : Date.now() - f.at(-1).t > 25 * 6e4 ? false : rain(f, Date.now())))), put("bolt", W.flashesNear(at).then((p) => (!p ? undefined : strikes(p, at, Date.now()) || false)))]);
}
function drawAround() {
  const box = $("around"); if (!box || !fc.data) return;
  const r = nr.rain, b = nr.bolt, now = Date.now(), ice = icy(), line = (icon, title, more, cls) => el("div", { className: "tell" + (cls ? " " + cls : "") }, el("span", { "aria-hidden": "true" }, icon), el("div", {}, el("h3", {}, title), more.filter(Boolean).map((t) => el("p", {}, t.replace(/\.\.$/, ".")))));
  const wet = r && (r.state === "now" ? line(ice ? "❄️" : "🌧️", T.rainNow(T.dbz(r.dbz), ice), [!r.moving ? T.cantTell : r.end === null ? T.goesOn : T.overAt(five(now + r.end * 6e4))], "on")
    : r.state === "soon" ? line(ice ? "❄️" : "🌧️", (ice ? T.soonIce : T.soonIn)(Math.max(5, Math.round(r.start / 5) * 5)), [T.from2(five(now + r.start * 6e4), r.end === null ? "" : five(now + r.end * 6e4))], "on")
    : line("🌂", (r.moving && r.until >= 38) || r.state === "clear" ? T.dryHour : T.nearest(miles(r.km), side(r.bearing)), [r.state === "clear" ? T.noRainNear : r.moving && r.until >= 38 ? T.nearest(miles(r.km), side(r.bearing)) : T.cantTell]));
  const n = b && Math.round(b.miles), zap = b && (b.state === "danger" ? line("⚡", T.boltDanger(n), [T.goIn, T.stayIn(clock(Math.ceil((b.last + 30 * 6e4) / 6e4) * 6e4, fc.data.tz))], "bad") : b.state === "far" ? line("⚡", T.boltFar(n, side(b.bearing)), [T.thunder]) : line("⚡", T.boltNone, [T.thunder]));
  box.replaceChildren(...[b && b.state === "danger" && zap, r === null ? el("p", { className: "dim", role: "status" }, T.loading) : r === false ? line("🌂", T.rainOff, []) : wet, b === false ? line("⚡", T.boltOff, [T.thunder]) : b && b.state !== "danger" && zap, r && el("p", { className: "dim small" }, T.basis(clock(r.t, fc.data.tz)).replace("..", "."))].filter(Boolean));
}
function myDay() {
  const box = $("myday"), all = fc.data?.hours?.properties.periods, tz = fc.data?.tz; if (!box || !all) return;
  const local = (t) => new Date(new Date(t).toLocaleString("en-US", { timeZone: tz })), dayOf = (t) => local(t).toDateString(), today = local(Date.now()).getHours() < 18, want = dayOf(Date.now() + (today ? 0 : 864e5));
  const H = all.filter((p) => { const t = Date.parse(p.startTime), h = local(t).getHours(); return Date.parse(p.endTime) > Date.now() && dayOf(t) === want && h >= 7 && h < 21; })
    .map((p) => ({ t: Date.parse(p.startTime), temp: p.temperature, rh: p.relativeHumidity?.value, wind: Math.max(0, ...(p.windSpeed || "0").match(/\d+/g).map(Number)), pop: p.probabilityOfPrecipitation?.value || 0, thunder: /tsra/.test(p.icon || ""), day: p.isDaytime }));
  if (H.length < 3) return box.replaceChildren();
  const d = plan(H), at = (t) => hourName(new Date(t).toISOString(), tz), warn = al.list?.some((a) => (a.start < H.at(-1).t + 36e5 && (a.end === null || a.end > H[0].t))), tips = [];
  if (d.hi >= 103) tips.push(["🥵", T.danger]); else if (d.hi >= 92) tips.push(["💧", T.water]);
  if (d.storm) tips.push(["⛈️", T.stormsDay(at(d.storm.from))]);
  tips.push(d.wet ? ["☔", T.umbrella(d.wet.pop, at(d.wet.from), at(d.wet.to))] : d.pop >= 20 ? ["🌂", T.maybeWet(d.pop)] : ["🌂", T.noUmbrella]);
  if (d.lo < 45) tips.push(["🧥", T.coat]); else if (d.lo < 60) tips.push(["🧥", d.hi >= 72 ? T.light : T.jacket]);
  if (d.wind >= 20) tips.push(["💨", T.windy(d.wind)]);
  if (today && airNear("now", 40)?.now.level >= 3) tips.unshift(["😷", T.airTip]);
  box.replaceChildren(el("h2", {}, T.myDay(today)), el("div", { className: "card" }, warn && el("button", { className: "row heed", type: "button", onclick: () => open("alerts") }, el("span", {}, T.seeAlerts)),
    el("dl", { className: "facts flat" }, !warn && el("div", {}, el("dt", {}, T.bestTime), el("dd", {}, d.best ? T.to(at(d.best.from), at(d.best.to)) : T.noBest)), el("div", {}, el("dt", {}, T.feelsDay), el("dd", {}, Math.round(d.lo) === Math.round(d.hi) ? deg(d.hi) : T.to(deg(d.lo), deg(d.hi))))),
    el("ul", { className: "tips" }, tips.map(([i, t]) => el("li", {}, el("span", { "aria-hidden": "true" }, i), t)))));
}
setInterval(() => { if (!document.hidden && tab === "forecast" && fc.data) { family(); around(); risk(); air(); beachDay(); agree(); } }, 60e3);

/* Flood and storm risk for the days ahead (the reading is in risk.js). The lower 48: WPC and SPC outlooks. Puerto Rico and the Virgin Islands: the San Juan office's risk maps */
const rk = { key: "", at: 0, data: null, pics: {}, more: false, near: false }; // data: null = loading, false = no answer. pics: "rain3" -> { t, level, url } | false
const RISKS = { flood: ["#23262e", "#7ddc7d", "#f7ea6b", "#ff6b6b", "#ff8cf5"], storm: ["#23262e", "#66b366", "#ffe066", "#ffa366", "#e86a6a", "#ee99ee"], isle: ["#23262e", "#f5f257", "#f99340", "#e42107", "#b04fe0"] };
const riskZone = () => { const s = fc.data?.state; return s === "PR" || s === "VI" ? "isle" : /^(AK|HI|GU|MP|AS)$/.test(s || "") || !s || !(place.lat > 24 && place.lat < 50 && place.lon > -125.5 && place.lon < -66) ? "" : "main"; };
const seen = new IntersectionObserver((all) => { if (all.some((x) => x.isIntersecting)) { rk.near = true; risk(); } }, { rootMargin: "500px" });
async function readPicture(hazard, n) { // one official map -> the level at this place
  const url = `/api/ghwo/${hazard}/${n}`, r = await fetch(url, { signal: AbortSignal.timeout(20e3) }); if (!r.ok) throw Error(r.status + " " + url);
  const t = +r.headers.get("X-Made") || null, pic = await createImageBitmap(await r.blob()), c = el("canvas", { width: 33, height: 33 }).getContext("2d", { willReadFrequently: true });
  const grab = (x, y, s) => { c.clearRect(0, 0, 33, 33); c.drawImage(pic, Math.round(x - s / 2), Math.round(y - s / 2), s, s, 0, 0, s, s); return c.getImageData(0, 0, s, s).data; };
  const ok = sameMap(pic.width, pic.height, grab(480, 66, 1).slice(0, 3), grab(512, 690, 1).slice(0, 3)), at = onPicture([place.lon, place.lat]);
  const level = ok ? levelIn(grab(...at, 15)) ?? levelIn(grab(...at, 33)) : null; pic.close(); return { t, level, url };
}
function risk() {
  const box = $("risk"), zone = riskZone(); if (!box) return; if (!zone) return box.replaceChildren();
  const key = zone + place.lon + "," + place.lat; if (rk.key !== key) Object.assign(rk, { key, at: 0, pics: {}, more: false, data: zone === "main" && rk.data ? rk.data : null });
  drawRisk(); if (!rk.near) { seen.disconnect(); return seen.observe(box); }
  if (Date.now() - rk.at < 15 * 6e4) return; rk.at = Date.now();
  const show = () => { if (rk.key === key && tab === "forecast") drawRisk(); };
  if (zone === "main") return get("/api/risk", "json", 20e3).then((d) => { rk.data = d; }).catch((e) => { console.warn("Risk:", e); rk.at = Date.now() - 13 * 6e4; rk.data ||= false; }).then(show);
  loadPics(rk.more ? 7 : 3, show);
}
function loadPics(most, show) {
  const key = rk.key; for (let n = 1; n <= most; n++) for (const h of ["rain", "lightning"]) readPicture(h, n).then((p) => { if (rk.key === key) rk.pics[h + n] = p; }).catch((e) => { console.warn("Risk map:", h, n, e); if (rk.key === key) rk.pics[h + n] ||= false; }).then(show);
}
function riskDays() { // -> [{ k, flood, storm }]. A level of null can't be told; undefined is still loading
  const tz = fc.data.tz, today = dayKey(Date.now(), tz), out = {};
  const put = (k, what, v) => { if (k >= today) (out[k] ||= { k })[what] = v; };
  if (riskZone() === "main") { if (rk.data) for (const what of ["flood", "storm"]) { let base = null; rk.data[what].forEach((d, n) => { if (d) base ??= Date.parse(d.date) - n * 864e5; }); rk.data[what].forEach((d, n) => { const k = d?.date || (base !== null && new Date(base + n * 864e5).toISOString().slice(0, 10)); if (k) put(k, what, levelAt(d, [place.lon, place.lat])); }); } }
  else for (let n = 1; n <= (rk.more ? 7 : 3); n++) for (const [h, what] of [["rain", "flood"], ["lightning", "storm"]]) { const p = rk.pics[h + n], any = Object.values(rk.pics).find((x) => x?.t), t = p?.t || any?.t; if (!t) continue; if (Date.now() - t > 40 * 36e5) continue; put(new Date(Date.parse(dayKey(t, tz)) + (n - 1) * 864e5).toISOString().slice(0, 10), what, p === undefined ? undefined : p ? p.level : null); }
  return Object.values(out).sort((a, b) => (a.k < b.k ? -1 : 1));
}
const riskName = (k, tz = fc.data.tz) => { const i = Math.round((Date.parse(k) - Date.parse(dayKey(Date.now(), tz))) / 864e5); return i < 2 ? T.dayNames[i] : day(Date.parse(k + "T12:00:00Z"), "UTC", "long"); };
function drawRisk() {
  const box = $("risk"), zone = riskZone(); if (!box || !zone) return;
  const isle = zone === "isle", days = riskDays(), had = document.activeElement?.closest?.("#risk") && document.activeElement.id, R = T.risk, set = { flood: isle ? RISKS.isle : RISKS.flood, storm: isle ? RISKS.isle : RISKS.storm }, title = el("h2", {}, R.title);
  const failed = isle ? Object.keys(rk.pics).length >= 6 && !days.length : rk.data === false;
  if (!days.length) return box.replaceChildren(title, el("div", { className: "card" }, el("p", { className: failed ? "" : "dim", role: "status" }, failed ? R.off : T.loading)));
  const names = { flood: isle ? R.levels : R.floodNames, storm: isle ? R.levels : R.stormNames }, tops = { flood: 4, storm: isle ? 4 : 5 }, texts = { flood: isle ? R.isleFlood : R.flood, storm: isle ? R.isleStorm : R.storm };
  const word = (what, v, i) => (v === undefined ? "…" : v === null ? R.unknown : v === 0.5 ? R.plain : v ? names[what][v] : what === "storm" && !isle && i > 2 ? R.later : R.none), tint = (what, v) => (v === 0.5 ? "#c1e9c1" : v ? set[what][v] : v === 0 ? "#3a3f4a" : "#777");
  const first = days[0], worst = ["flood", "storm"].filter((w) => first[w] >= 1).sort((a, b) => first[b] / tops[b] - first[a] / tops[a]), blind = [first.flood, first.storm].some((v) => v === null || v === undefined), busy = [first.flood, first.storm].includes(undefined);
  const head = worst.length ? worst.flatMap((w) => [el("h3", {}, R.head(R[w === "flood" ? "floodRisk" : isle ? "boltRisk" : "stormRisk"], first[w], tops[w], isle ? "" : names[w][first[w]])), el("p", {}, texts[w][first[w]])]) : [el("h3", {}, busy ? T.loading : blind ? R.check : isle ? R.calmIsle : R.calm), first.storm === 0.5 && el("p", {}, R.plainText)];
  const ahead = !worst.length && days.slice(1).find((d) => d.flood >= 1 || d.storm >= 1);
  box.replaceChildren(title, el("div", { className: "card risk" }, el("div", { className: "flag", style: `--c:${worst.length ? tint(worst[0], first[worst[0]]) : blind ? "#777" : "#35c26b"}` }, el("p", { className: "small" }, riskName(first.k)), head, ahead && el("p", {}, R.next(riskName(ahead.k)))),
    worst.includes("flood") && el("p", { className: "thunder" }, R.road),
    el("table", {}, el("thead", {}, el("tr", {}, el("th", { scope: "col" }, R.day), el("th", { scope: "col" }, R.floodCol), el("th", { scope: "col" }, isle ? R.boltCol : R.stormCol))),
      el("tbody", {}, days.map((d, i) => el("tr", {}, el("th", { scope: "row" }, riskName(d.k)), ["flood", "storm"].map((w) => el("td", {}, el("i", { style: `--c:${tint(w, d[w])}`, "aria-hidden": "true" }), el("span", {}, word(w, d[w], i)))))))),
    isle && !rk.more && el("button", { id: "b-riskmore", className: "btn plain", type: "button", onclick: () => { rk.more = true; loadPics(7, () => tab === "forecast" && drawRisk()); drawRisk(); } }, R.more),
    el("button", { id: "b-riskmap", className: "btn plain", type: "button", onclick: () => riskMap("flood", 0) }, R.map),
    el("button", { id: "b-riskother", className: "btn plain", type: "button", onclick: () => riskMap("flood", 0, true, isle ? "main" : "isle") }, isle ? R.mapMain : R.mapIsle), el("p", { className: "dim small", style: "margin-top:12px" }, isle ? R.srcIsle : R.src)));
  if (had) ($(had) || $("b-riskmap"))?.focus({ preventScroll: true });
}
/* Our own map of Puerto Rico: the levels come from the San Juan office's picture, the shapes from the Census (data/islands.json) */
let islands = null;
const TOWNS = [["San Juan", -66.07, 18.4], ["Arecibo", -66.66, 18.4], ["Mayagüez", -67.03, 18.2], ["Ponce", -66.62, 18.05], ["Caguas", -66.05, 18.22], ["Fajardo", -65.72, 18.32], ["Vieques", -65.42, 18.02]];
const VIRGIN = [["St. Thomas", -64.93, 18.35], ["St. John", -64.73, 18.34], ["St. Croix", -64.76, 17.73]];
async function isleMap(slot, what, n, dayName, here) {
  const [r, shapes] = await Promise.all([fetch(`/api/ghwo/${what === "flood" ? "rain" : "lightning"}/${n + 1}`, { signal: AbortSignal.timeout(20e3) }), islands || get("/app/data/islands.json")]); if (!r.ok) throw Error(r.status);
  islands = shapes; const made = +r.headers.get("X-Made"), pic = await createImageBitmap(await r.blob()), W = pic.width, H = pic.height, sheetOf = (w, h) => el("canvas", { width: w, height: h }), R = T.risk;
  const c = sheetOf(W, H).getContext("2d", { willReadFrequently: true }); c.drawImage(pic, 0, 0); pic.close(); const dot = (x, y) => c.getImageData(x, y, 1, 1).data.slice(0, 3); if (!sameMap(W, H, dot(480, 66), dot(512, 690))) return false;
  const path = new Path2D(); for (const [, , rings] of shapes) for (const q of rings) { let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; y += q[i + 1]; path[i ? "lineTo" : "moveTo"](...onPicture([x / 1000, y / 1000])); } path.closePath(); }
  const vi = here && fc.data.state === "VI", m = sheetOf(W, H).getContext("2d", { willReadFrequently: true }); m.fill(path); const got = trace(c.getImageData(0, 0, W, H).data, m.getImageData(0, 0, W, H).data, W, H, vi ? 725 : 0, vi ? W : 725); // St. Thomas starts east of 725; Culebra ends west of it if (!got) return false;
  if (!slot.isConnected) return true;
  const [x0, y0] = onPicture(vi ? [-65.12, 18.5] : [-67.34, 18.66]), [x1, y1] = onPicture(vi ? [-64.48, 17.6] : [-65.17, 17.8]), wide = Math.round(Math.min(slot.clientWidth || 340, 900) * Math.min(3, Math.max(2, devicePixelRatio || 1))), k = wide / (x1 - x0), px = wide / (slot.clientWidth || 340), out = sheetOf(wide, Math.round((y1 - y0) * k)), g = out.getContext("2d");
  g.fillStyle = "#10131a"; g.fillRect(0, 0, out.width, out.height); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g.fillStyle = "#2b3240"; g.fill(path); g.save(); g.clip(path); g.imageSmoothingQuality = "high";
  for (const l of [1, 2, 3, 4]) { if (!got.share[l]) continue; const one = m.createImageData(W, H), rgb = RISKS.isle[l].match(/\w\w/g).map((s) => parseInt(s, 16)); for (let i = 0; i < got.levels.length; i++) { one.data.set(rgb, i * 4); if (got.levels[i] >= l) one.data[i * 4 + 3] = 255; } m.putImageData(one, 0, 0); g.drawImage(m.canvas, 0, 0); }
  g.restore(); g.lineJoin = "round"; g.strokeStyle = "rgba(16,19,26,.85)"; g.lineWidth = (2 * px) / k; g.stroke(path); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = (0.8 * px) / k; g.stroke(path); g.setTransform(1, 0, 0, 1, 0, 0);
  const spot = ([lon, lat]) => { const [x, y] = onPicture([lon, lat]); return [(x - x0) * k, (y - y0) * k]; };
  g.font = `700 ${11.5 * px}px Inter, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 3.5 * px; g.strokeStyle = "#10131a"; g.fillStyle = "#fff"; for (const [name, ...p] of vi ? VIRGIN : TOWNS) { const [x, y] = spot(p); g.strokeText(name, x, y); g.fillText(name, x, y); }
  if (here) { const [x, y] = spot([place.lon, place.lat]); g.beginPath(); g.arc(x, y, 5.5 * px, 0, 7); g.fillStyle = "#ff3333"; g.fill(); g.lineWidth = 2.2 * px; g.strokeStyle = "#fff"; g.stroke(); }
  const there = [1, 2, 3, 4].filter((l) => got.share[l] > 0.0005); out.setAttribute("role", "img"); out.setAttribute("aria-label", R.alt(what === "flood" ? R.floodCol : R.boltCol, dayName || ""));
  slot.replaceChildren(out, there.length ? el("ul", { className: "tides key" }, there.map((l) => el("li", {}, el("i", { style: `--c:${RISKS.isle[l]}`, "aria-hidden": "true" }), el("span", {}, `${R.levels[l]}: ${R[what === "flood" ? "isleFlood" : "isleStorm"][l]}`)))) : el("p", {}, R.emptyIsle(vi)), el("p", { className: "dim small", style: "margin-top:12px" }, R.fromIsle(made ? `${day(made, "America/Puerto_Rico")} ${clock(made, "America/Puerto_Rico")}` : "")));
  return true;
}
let borders = null; // state lines, for the small map
async function riskMap(what, n, wide = false, zone = riskZone()) { // zone: the other one can be opened from the card too
  const R = T.risk, isle = zone === "isle", here = zone === riskZone(), tz = here ? fc.data.tz : isle ? "America/Puerto_Rico" : "America/Chicago", title = here ? R.mapTitle : `${R.mapTitle}: ${isle ? "Puerto Rico" : R.mainland}`;
  if (isle ? !Object.values(rk.pics).some((p) => p?.t) && !rk.made : !rk.data) { // not loaded for the card, so ask now
    const wait = el("p", { className: "dim", role: "status" }, T.loading); sheet(title, wait);
    try { if (isle) { const r = await fetch("/api/ghwo/rain/1", { signal: AbortSignal.timeout(20e3) }); if (!r.ok) throw Error(r.status); rk.made = +r.headers.get("X-Made") || null; if (!rk.made) throw Error("no date"); } else rk.data = await get("/api/risk", "json", 20e3); } catch (e) { console.warn("Risk:", e); if (wait.isConnected) wait.textContent = R.off; return; }
    if (!wait.isConnected) return;
  }
  const list = isle ? Array.from({ length: 7 }, (_, i) => { const t = Object.values(rk.pics).find((p) => p?.t)?.t || rk.made; return t ? new Date(Date.parse(dayKey(t, tz)) + i * 864e5).toISOString().slice(0, 10) : null; }) : (rk.data?.[what] || []).map((d) => d?.date || null), today = dayKey(Date.now(), tz);
  if (list[n] && list[n] < today) n++;
  const pick = (attrs, label, on, go) => el("button", { type: "button", "aria-pressed": String(on), ...attrs, onclick: go }, label), slot = el("div", { className: "riskpic" }, el("p", { className: "dim", role: "status" }, T.loading));
  sheet(title, el("div", { className: "opts" }, pick({ value: "flood" }, R.floodCol, what === "flood", () => riskMap("flood", n, wide, zone)), pick({ value: "storm" }, isle ? R.boltCol : R.stormCol, what === "storm", () => riskMap("storm", n, wide, zone))),
    el("div", { className: "opts days", role: "group", "aria-label": R.day }, list.map((k, i) => k && k >= today && pick({ value: i }, riskName(k, tz), i === n, () => riskMap(what, i, wide, zone)))), slot);
  if (isle) { try { if (await isleMap(slot, what, n, list[n] && riskName(list[n], tz), here)) return; } catch (e) { console.warn("Our risk map:", e); } if (!slot.isConnected) return; } // if it can't be drawn, the official picture
  if (isle) { const img = el("img", { src: `/api/ghwo/${what === "flood" ? "rain" : "lightning"}/${n + 1}`, width: 1024, height: 768, alt: R.alt(what === "flood" ? R.floodCol : R.boltCol, list[n] ? riskName(list[n], tz) : ""), onload: () => slot.replaceChildren(img, el("ul", { className: "tides key" }, [1, 2, 3, 4].map((l) => el("li", {}, el("i", { style: `--c:${RISKS.isle[l]}`, "aria-hidden": "true" }), el("span", {}, `${R.levels[l]}: ${R[what === "flood" ? "isleFlood" : "isleStorm"][l]}`))))), onerror: () => slot.replaceChildren(el("p", {}, R.off)) }); return; }
  const d = rk.data?.[what]?.[n]; if (!d) return slot.replaceChildren(el("p", {}, R.off));
  try { borders ||= await get("/radar/borders.json"); } catch (e) { console.warn(e); }
  if (!slot.isConnected) return;
  const Y = (lat) => -Math.asinh(Math.tan((lat * Math.PI) / 180)) * 180 / Math.PI, path = (r) => "M" + r.map(([x, y]) => `${x.toFixed(2)},${Y(y).toFixed(2)}`).join("L"), svg = (tagName, attrs, ...kids) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tagName); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids.flat()); return e; };
  const cx = Math.min(Math.max(place.lon, -117), -75), view = wide ? [-126, Y(51), 60, 36.5] : [cx - 9, Y(place.lat) - 6.2, 18, 12.4], w = view[2] / 340, color = what === "flood" ? RISKS.flood : RISKS.storm;
  const lines = (borders?.features || []).filter((f) => f.properties?.k !== "county").flatMap((f) => f.geometry.coordinates).map(path).join("");
  const areas = d.areas.slice().sort((a, b) => a.level - b.level), top = what === "flood" ? R.floodNames : R.stormNames;
  slot.replaceChildren(svg("svg", { viewBox: view.join(" "), role: "img", "aria-label": R.alt(what === "flood" ? R.floodCol : R.stormCol, riskName(d.date, tz)) }, svg("rect", { x: -180, y: -90, width: 180, height: 90, fill: "#10131a", stroke: "none" }), areas.map((a) => svg("path", { d: a.shapes.flat().map((r) => path(r) + "Z").join(""), fill: a.level === 0.5 ? "#c1e9c1" : color[a.level], "fill-opacity": 0.75, stroke: "none", "fill-rule": "evenodd" })), svg("path", { d: lines, fill: "none", stroke: "#fff", "stroke-width": w, "stroke-opacity": 0.75, "stroke-linejoin": "round" }), here ? svg("circle", { cx: place.lon, cy: Y(place.lat), r: w * 6, fill: "#ff3333", stroke: "#fff", "stroke-width": w * 2.4 }) : ""),
    el("ul", { className: "tides key" }, [...new Set(areas.map((a) => a.level))].map((l) => el("li", {}, el("i", { style: `--c:${l === 0.5 ? "#c1e9c1" : color[l]}`, "aria-hidden": "true" }), el("span", {}, l === 0.5 ? R.plainText : `${top[l]}: ${(what === "flood" ? R.flood : R.storm)[l]}`)))), areas.length ? "" : el("p", {}, R.empty), here ? el("button", { className: "btn plain", type: "button", onclick: () => riskMap(what, n, !wide, zone) }, wide ? R.close : R.whole) : "");
}

/* Do the models agree? The next five days from the GFS and the Euro at this place (the comparing is in agree.js) */
const ag = { key: "", at: 0, days: null, runs: null, near: false }, AGREE = ["#ff8a3c", "#f5d042", "#35c26b"]; // days: null = loading, false = no answer
const agSeen = new IntersectionObserver((all) => { if (all.some((x) => x.isIntersecting)) { ag.near = true; agree(); } }, { rootMargin: "500px" });
async function askModels(p, tz) {
  const spot = [p.lon, p.lat], tile = AG.tileOf(spot).join("_"), M = ["gfs", "ecmwf"], runs = await Promise.all(M.map((m) => get(`/api/model/${m}/latest`, "json", 20e3))), starts = runs.map((r) => r.start), kept = {};
  const piece = (m, field, h) => (h <= 0 ? { v: [], zero: true } : (kept[[m, field, h]] ||= get(`/api/near/${M[m]}/${runs[m].run}/${field}/${h}/${tile}`, "json", 30e3)));
  const rain = (c) => (c.zero ? 0 : AG.around(c, spot)), today = Date.parse(dayKey(Date.now(), tz)), days = [1, 2, 3, 4, 5].map((i) => new Date(today + i * 864e5).toISOString().slice(0, 10));
  const out = await Promise.all(days.map(async (k) => { const hours = AG.hoursFor(k, tz, starts); try {
    const [us, eu] = await Promise.all(hours.map(async (h, m) => { const [t, a, b] = await Promise.all([piece(m, "temp", h.temp), piece(m, "total", h.from), piece(m, "total", h.to)]), r = { temp: AG.pointOf(t, spot), rain: Math.max(0, rain(b) - rain(a)) }; if (!Number.isFinite(r.temp + r.rain)) throw Error("no number"); return r; }));
    return { k, us, eu, ...AG.compare(us, eu) };
  } catch (e) { console.warn("Models:", k, e); return { k }; } }));
  if (!out.some((d) => d.us)) throw Error("no days"); return { days: out, runs: starts, names: runs.map((r) => r.run) };
}
/* The two models moving side by side, with one clock. The pieces are small squares around the place, one every 6 hours */
const lp = { key: "", what: "rain6", node: null, at: 0, playing: !matchMedia("(prefers-reduced-motion: reduce)").matches, seen: false, sets: {}, timer: 0 }, LOOP = 7; // LOOP: degrees from the place to the edge
const lpSeen = new IntersectionObserver((all) => { lp.seen = all.at(-1).isIntersecting; tick(); });
function tick() {
  clearTimeout(lp.timer); const set = lp.sets[lp.what]; if (!lp.playing || !lp.seen || document.hidden || !lp.node?.isConnected || !set?.ready) return;
  const n = set.times.length; lp.timer = setTimeout(() => { showFrame((lp.at + 1) % n); tick(); }, lp.at === n - 1 ? 1500 : 420);
}
document.addEventListener("visibilitychange", () => tick());
async function loadLoop(what) {
  const key = lp.key, H = 36e5, first = Math.ceil(Date.now() / (6 * H)) * 6 * H, times = Array.from({ length: 21 }, (_, i) => first + i * 6 * H), mid = [place.lon, place.lat].map((v) => Math.round(v / 5) * 5), { runs, names } = ag;
  const set = (lp.sets[what] = { times, mid, got: [[], []], done: 0, ready: false, art: {} }), say = (t) => { if (lp.key === key && lp.what === what) lp.node.querySelector(".clock").textContent = t; };
  const jobs = times.flatMap((t, i) => ["gfs", "ecmwf"].map((m, k) => async () => {
    const h = (t - runs[k]) / H; for (let go = 0; go < 2; go++) try { set.got[k][i] = (await W.numbers(`/api/pair/${m}/${names[k]}/${what}/${h}/${mid.join("_")}`)).data; break; } catch (e) { if (go) console.warn("Loop:", m, h, e); }
    say(T.agree.loading(Math.round((++set.done / jobs.length) * 100)));
  }));
  let next = 0; const [lines] = await Promise.all([borders || get("/radar/borders.json").catch(() => null), ...Array.from({ length: 8 }, async () => { while (next < jobs.length && lp.key === key) await jobs[next++](); })]);
  borders ||= lines; if (lp.key !== key) return;
  const ok = times.map((_, i) => i).filter((i) => set.got[0][i] && set.got[1][i]); // only the hours that both have
  if (ok.length < 6) { say(T.agree.noLoop); delete lp.sets[what]; return; }
  set.lines = lines; set.times = ok.map((i) => times[i]); set.got = set.got.map((g) => ok.map((i) => g[i])); set.ready = true;
  if (lp.what === what) startLoop(set);
}
function startLoop(set) { const r = lp.node.querySelector("input"); r.max = set.times.length - 1; r.disabled = false; showFrame(Math.min(lp.at, set.times.length - 1)); tick(); }
/* One map, S by S pixels: the numbers are blended first and coloured after, so the edges are smooth */
function loopFrame(set, what, k, i, S) {
  const id = [k, i, S].join(); if (set.art[id]) return set.art[id];
  const f = FIELDS[what], lut = (set.lut ||= Uint32Array.from({ length: 256 }, (_, c) => { const v = f.code.get(c); const seen = f.none === undefined ? 1 : Math.min(1, (v - f.none) / (f.none * 3)); if (!c || seen <= 0) return 0; const [r, g, b] = mixAt(f.stops, v).map(Math.round); return ((Math.round(235 * seen) << 24) | (b << 16) | (g << 8) | r) >>> 0; }));
  const c = el("canvas", { width: S, height: S }), x = c.getContext("2d"), img = x.createImageData(S, S), out = new Uint32Array(img.data.buffer), a = set.got[k][i], n = 113, step = (LOOP * 2) / S, flat = Math.cos((place.lat * Math.PI) / 180), keep = (v) => Math.min(n - 1.001, Math.max(0, v));
  for (let q = 0; q < S; q++) {
    const Y = keep((set.mid[1] + 14 - place.lat - (LOOP - (q + 0.5) * step) * flat) * 4), J = Math.floor(Y), v = Y - J;
    for (let p = 0; p < S; p++) { const X = keep((place.lon - LOOP + (p + 0.5) * step - set.mid[0] + 14) * 4), I = Math.floor(X), u = X - I, o = J * n + I; out[q * S + p] = lut[Math.round((a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + n] * (1 - u) + a[o + n + 1] * u) * v)]; }
  }
  x.putImageData(img, 0, 0); return (set.art[id] = c);
}
function loopInk(set, S) { // the borders and the red dot, drawn once
  if (set.ink?.width === S) return set.ink; const o = (set.ink = el("canvas", { width: S, height: S })), x = o.getContext("2d"), z = S / (LOOP * 2), flat = Math.cos((place.lat * Math.PI) / 180); x.lineJoin = "round";
  for (const f of set.lines?.features || []) {
    if (f.properties.k === "county") continue; x.beginPath();
    for (const l of f.geometry.coordinates) { let was = false; for (const [a, b] of l) { const X = (a - place.lon + LOOP) * z, Y = (LOOP - (b - place.lat) / flat) * z, near = X > -S && X < 2 * S && Y > -S && Y < 2 * S; if (near) x[was ? "lineTo" : "moveTo"](X, Y); was = near; } }
    x.strokeStyle = "rgba(0,0,0,.55)"; x.lineWidth = S / 110; x.stroke(); x.strokeStyle = f.properties.k === "edge" ? "#fff" : "rgba(255,255,255,.6)"; x.lineWidth = S / 210; x.stroke();
  }
  x.beginPath(); x.arc(S / 2, S / 2, S / 55, 0, 7); x.fillStyle = "#ff3333"; x.fill(); x.lineWidth = S / 160; x.strokeStyle = "#fff"; x.stroke(); return o;
}
function showFrame(i) {
  const set = lp.sets[lp.what]; if (!set?.ready) return; lp.at = i; const tz = fc.data.tz, t = set.times[i], text = `${dated(t, tz)}, ${hourName(new Date(t).toISOString(), tz)}`, r = lp.node.querySelector("input");
  lp.node.querySelectorAll("canvas").forEach((c, k) => { const S = Math.round(Math.min(480, (c.clientWidth || 165) * 2)); if (c.width !== S) c.width = c.height = S; const g = c.getContext("2d"); g.fillStyle = "#10131a"; g.fillRect(0, 0, S, S); g.drawImage(loopFrame(set, lp.what, k, i, S), 0, 0); g.drawImage(loopInk(set, S), 0, 0); });
  lp.node.querySelector(".clock").textContent = text; r.value = i; r.style.setProperty("--p", (i / (set.times.length - 1)) * 100 + "%"); r.setAttribute("aria-valuetext", text);
}
function loops() { // built once for a place; the card keeps the same piece when it is drawn again
  const G = T.agree, key = [place.lon, place.lat, ...ag.names].join(); if (lp.key === key) return lp.node;
  clearTimeout(lp.timer); lpSeen.disconnect(); Object.assign(lp, { key, sets: {}, at: 0, seen: false });
  const go = el("button", { className: "go", type: "button", onclick: () => { lp.playing = !lp.playing; face(); tick(); } }), face = () => { go.setAttribute("aria-label", lp.playing ? T.pause : T.play); go.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${lp.playing ? '<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>' : '<path d="M6 3l15 9-15 9z"/>'}</svg>`; };
  const bar = el("div", { className: "scale" }), legend = () => { const f = FIELDS[lp.what], [a, b] = f.scale.map(f.code.put), stops = Array.from({ length: 13 }, (_, i) => `rgb(${mixAt(f.stops, f.code.get(a + ((b - a) * i) / 12)).map(Math.round)})`); bar.replaceChildren(el("i", { style: `background:linear-gradient(90deg,${stops})`, "aria-hidden": "true" }), el("p", { className: "small" }, f.ends.map((s) => el("span", {}, lang === "es" ? s.replace(" in", " pulg.") : s))), el("p", { className: "dim small" }, G.loopOf[lp.what])); };
  const pick = (w) => el("button", { type: "button", value: w, "aria-pressed": String(lp.what === w), onclick: (e) => { if (lp.what === w) return; lp.what = w; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b.value === w)); legend(); const s = lp.sets[w]; if (s?.ready) return startLoop(s); lp.node.querySelector("input").disabled = true; if (!s) loadLoop(w); } }, G.loopName[w]);
  lp.node = el("div", { className: "loops" }, el("h3", {}, G.loopTitle), el("div", { className: "opts" }, pick("rain6"), pick("temp")), el("div", { className: "pair" }, [G.us, G.eu].map((w) => el("figure", {}, el("figcaption", {}, w), el("canvas", { width: 330, height: 330, role: "img", "aria-label": G.loopAlt(w) })))),
    el("div", { className: "drive" }, go, el("input", { type: "range", min: 0, max: 20, step: 1, value: 0, disabled: true, "aria-label": G.when, oninput: (e) => { lp.playing = false; face(); tick(); showFrame(+e.target.value); } }), el("p", { className: "clock" }, G.loading(0))), bar);
  face(); legend(); lpSeen.observe(lp.node); loadLoop(lp.what); return lp.node;
}
function agree() {
  const box = $("agree"); if (!box || !fc.data) return; const tz = fc.data.tz, key = place.lon + "," + place.lat + dayKey(Date.now(), tz);
  if (ag.key !== key) Object.assign(ag, { key, at: 0, days: null, runs: null, drawn: undefined }); if (!box.firstChild || ag.drawn !== ag.days) drawAgree(); // left alone while nothing changed, so the loops keep moving
  if (!ag.near) { agSeen.disconnect(); return agSeen.observe(box); }
  if (Date.now() - ag.at < 60 * 6e4) return; ag.at = Date.now();
  askModels(place, tz).then((d) => { if (ag.key !== key) return; Object.assign(ag, d); if (d.days.some((x) => !x.us)) ag.at = Date.now() - 55 * 6e4; }).catch((e) => { console.warn("Models:", e); if (ag.key === key) { ag.days ||= false; ag.at = Date.now() - 55 * 6e4; } }).then(() => { if (ag.key === key && tab === "forecast") drawAgree(); });
}
function drawAgree() {
  const box = $("agree"), G = T.agree, tz = fc.data.tz, title = el("h2", {}, G.title); if (!box) return;
  const pick = regionPick("agree"), had = document.activeElement?.closest?.("#agree .region") && document.activeElement.value, back = () => had && box.querySelector(`.region [value=${had}]`).focus({ preventScroll: true });
  ag.drawn = ag.days; if (!ag.days) return box.replaceChildren(title, pick, el("div", { className: "card" }, el("p", { className: ag.days === null ? "dim" : "", role: "status" }, ag.days === null ? G.wait : G.off)));
  const D = ag.days, name = (k) => riskName(k, tz), levels = D.map((d) => (d.us ? d.level : -1)), sure = AG.run(levels, 2), most = AG.run(levels, 1), last = D.length, some = levels.filter((l) => l >= 0);
  const [head, text, c] = levels[0] < 0 ? [G.part, "", "#777"] : sure === last ? [G.yes, G.yesText, 2] : sure ? [G.through(name(D[sure - 1].k)), some.length < last ? "" : levels.slice(sure).includes(0) ? G.afterBig : G.afterSmall, 2] : most === last ? [G.mostly, G.mostlyText, 1] : most ? [G.mostlyThrough(name(D[most - 1].k)), some.length < last ? "" : G.afterBig, 1] : [G.no, G.noText, 0];
  const rain = (r) => (r < 0.02 ? G.dry : G.inch(r < 0.1 ? r.toFixed(2) : r.toFixed(1))), line = (who, m) => el("span", {}, el("b", {}, who), ` ${deg(m.temp)}, ${rain(m.rain)}`);
  const why = (d) => d.rain < 2 && d.temp < 2 && d.dr > 0 === d.dt > 0 ? G.both(d.dr > 0 ? G.eu : G.us, Math.abs(Math.round(d.eu.temp) - Math.round(d.us.temp))) : [d.rain < 2 && G.wetter(d.dr > 0 ? G.eu : G.us), d.temp < 2 && G.warmer(d.dt > 0 ? G.eu : G.us, Math.abs(Math.round(d.eu.temp) - Math.round(d.us.temp)))].filter(Boolean).join(" ");
  box.replaceChildren(title, pick, el("div", { className: "card agree" }, el("div", { className: "flag", style: `--c:${AGREE[c] || c}` }, el("h3", {}, head), text && el("p", {}, text)), loops(),
    el("ul", {}, D.map((d) => el("li", {}, el("p", { className: "when" }, el("strong", {}, name(d.k)), el("span", {}, el("i", { style: `--c:${d.us ? AGREE[d.level] : "#777"}`, "aria-hidden": "true" }), d.us ? G.levels[d.level] : G.missing)), d.us && el("p", { className: "two" }, line(G.us, d.us), line(G.eu, d.eu)), d.us && why(d) && el("p", { className: "dim small" }, why(d))))),
    el("p", { className: "dim small", style: "margin-top:12px" }, G.note), el("p", { className: "dim small", style: "margin-top:8px" }, G.src(...ag.runs.map((t) => `${dated(t, tz)}, ${clock(t, tz)}`))))); back();
}

/* Air and dust: what the nearest monitor measured, the agencies' forecast, and NOAA's dust forecast */
const sky2 = { key: "", at: 0, areas: null, dust: null }; // areas, dust: null = loading, false = no answer, undefined = not for this place
const AQI = ["#8a8a94", "#00c853", "#ffe135", "#ff8c1a", "#ff3b3b", "#a45bc4", "#a3324f"], DUST = ["#5d6470", "#c9a45a", "#f5a93c", "#e2562c"];
const dustLevel = (v) => (v < 0.15 ? 0 : v < 0.3 ? 1 : v < 0.5 ? 2 : 3);
const airNear = (what, most) => (sky2.areas || []).filter((a) => (what === "last" ? a.now && Date.now() - a.now.t < 12 * 36e5 : what === "now" ? a.now && Date.now() - a.now.t < 4 * 36e5 : Object.keys(a.days).length)).map((a) => ({ ...a, km: W.km([a.lon, a.lat], [place.lon, place.lat]) })).filter((a) => a.km <= most).sort((a, b) => a.km - b.km)[0];
function air() {
  const key = place.lon + "," + place.lat; if (sky2.key !== key) Object.assign(sky2, { key, at: 0, dust: null }); drawAir();
  if (Date.now() - sky2.at < 10 * 6e4) return; sky2.at = Date.now();
  const put = (what, job) => job.catch((e) => { console.warn("Air:", what, e); sky2.at = Date.now() - 8 * 6e4; return sky2[what] || false; }).then((v) => { if (sky2.key !== key) return; sky2[what] = v; if (tab === "forecast") { drawAir(); if (what === "areas") myDay(); } });
  put("areas", get("/api/air", "json", 15e3).then((a) => a.areas)); put("dust", W.dustAhead([place.lon, place.lat]).then((d) => d || undefined));
}
const townName = (n) => ({ Catano: "Cataño", Mayaguez: "Mayagüez", Bayamon: "Bayamón" })[n] || n;
function drawAir() {
  const box = $("air"); if (!box || !fc.data) return;
  const tz = fc.data.tz, now = airNear("now", 40), last = airNear("last", 40), plan2 = airNear("days", 75), today = dayKey(Date.now(), tz), late = Date.now() > localTime(today, 18, tz), had = document.activeElement?.id === "b-dust";
  if (sky2.areas === null && sky2.dust === null) return box.replaceChildren(el("h2", {}, T.air), el("div", { className: "card" }, el("p", { className: "dim", role: "status" }, T.loading)));
  const name = (k) => { const i = Math.round((Date.parse(k) - Date.parse(today)) / 864e5); return i < 2 ? T.dayNames[i] : day(Date.parse(k + "T12:00:00Z"), "UTC", "long"); };
  const next = plan2 ? Object.keys(plan2.days).sort().filter((k) => (late ? k > today : k >= today)).slice(0, 3) : [], dust = (sky2.dust || []).map((d) => ({ ...d, k: dayKey(d.t, tz) })).filter((d) => (late ? d.k > today : d.k >= today)).slice(0, 5), top = Math.max(0, ...dust.map((d) => dustLevel(d.v)));
  const bar = (c, text, more) => el("li", {}, el("i", { style: `--c:${c}`, "aria-hidden": "true" }), el("span", {}, text), el("b", {}, more)), part = (o) => (o === "OZONE" ? T.ozone : /^PM/.test(o) ? T.particles : o);
  box.replaceChildren(el("h2", {}, T.air), el("div", { className: "card air" },
    now ? el("div", { className: "flag", style: `--c:${AQI[now.now.level]}` }, el("p", { className: "small" }, T.airNow), el("h3", {}, now.now.aqi !== null && el("span", { className: "aqi" }, String(now.now.aqi)), " ", T.aqi[now.now.level]), el("p", {}, T.airDo[now.now.level]), el("p", { className: "dim small" }, T.airAt(townName(now.name), miles(now.km), clock(now.now.t, tz), part(now.now.of))))
      : el("p", { className: next.length ? "dim" : "" }, sky2.areas === false ? T.airOff : sky2.areas === null ? T.loading : last ? T.airLast(townName(last.name), clock(last.now.t, tz), (last.now.aqi === null ? "" : last.now.aqi + ", ") + T.aqi[last.now.level].toLowerCase()) : T.airNone),
    next.length > 0 && [el("h3", { className: "sub" }, T.airNext(plan2.name)), el("ul", { className: "tides" }, next.map((k) => bar(AQI[plan2.days[k].level], name(k), T.aqi[plan2.days[k].level])))],
    sky2.dust !== undefined && [el("h3", { className: "sub" }, T.dustNext), dust.length ? el("ul", { className: "tides" }, dust.map((d) => bar(DUST[dustLevel(d.v)], name(d.k), T.dustWord[dustLevel(d.v)]))) : el("p", { className: "dim" }, sky2.dust === null ? T.loading : T.dustOff),
      top >= 2 && el("p", { className: "thunder" }, T.dustAsthma), el("button", { id: "b-dust", className: "btn plain", type: "button", onclick: dustMap }, T.dustSee)],
    el("p", { className: "dim small", style: "margin-top:12px" }, T.airSrc)));
  if (had) $("b-dust")?.focus({ preventScroll: true });
}
function dustMap() {
  if (!W.map) return open("map");
  open("map"); openSal();
}
const seeAtlantic = () => W.map.fitBounds([[Math.min(place.lon, -60) - 5, 4], [-13, 33]], { padding: { top: 120, bottom: innerWidth < 800 ? 250 : 40, left: 10, right: 20 }, maxZoom: 4, pitch: 0 }); // from here to the coast of Africa

/* Beach day (the reading is in beach.js) */
const sea = { office: "", at: 0, surf: null, alerts: null, pick: null, where: "" }; // surf, alerts: null = still loading, false = no answer
const RISK = ["#8a8a94", "#35c26b", "#ffb020", "#ff3333"];
const coastOf = (state) => { const o = state === "PR" || state === "VI" ? "SJU" : areaOf(state) === "rgv" ? "BRO" : ""; return o && [o, COAST[o].filter((c) => o === "BRO" || c[0][0].startsWith(state))]; };
async function beachDay() {
  const c = fc.data && coastOf(fc.data.state); if (!c) return $("beach")?.replaceChildren();
  const [office, coast] = c, at = [place.lon, place.lat], tz = fc.data.tz;
  if (sea.where !== at.join()) { sea.where = at.join(); sea.pick = coast.reduce((a, b) => (W.km([b[1], b[2]], at) < W.km([a[1], a[2]], at) ? b : a)); }
  if (sea.office !== office) Object.assign(sea, { office, at: 0, surf: null, alerts: null });
  drawBeach(coast, tz);
  if (Date.now() - sea.at < 5 * 6e4) return;
  sea.at = Date.now();
  const put = (what, job) => job.catch((e) => { console.warn("Beach:", what, e); sea.at = Date.now() - 4 * 6e4; return sea[what] || false; }).then((v) => { if (sea.office !== office) return; sea[what] = v; if (tab === "forecast" && coastOf(fc.data?.state)?.[0] === office) drawBeach(coastOf(fc.data.state)[1], tz); });
  await Promise.all([
    put("surf", nws(`https://api.weather.gov/products/types/SRF/locations/${office}/latest`).then((p) => { const s = readSurf(p.productText, Date.parse(p.issuanceTime), tz); if (Date.now() - s.issued > 30 * 36e5) throw Error("old surf forecast"); return s; })),
    put("alerts", nws("https://api.weather.gov/alerts/active?status=actual&zone=" + COAST[office].flatMap((x) => x[0]).join()).then((a) => a.features.map((f) => f.properties).filter((p) => p.messageType !== "Cancel" && AT_SEA.test(p.event)).map((p) => ({ event: p.event, zones: p.geocode?.UGC || [], start: Date.parse(p.onset || p.effective), end: /-000000T0000Z\/?$/.test((p.parameters?.VTEC || [])[0] || "") && !p.ends ? null : Date.parse(p.ends || p.expires) })))),
  ]);
}
function beachAt(c, tz) { // the days ahead at one coast; after 6 p.m. it starts with tomorrow
  const now = Date.now(), surf = sea.surf && now - sea.surf.issued < 30 * 36e5 ? sea.surf : null, area = surf?.areas.find((a) => a.zones.some((z) => c[0].includes(z))), here = sea.alerts ? sea.alerts.filter((a) => a.zones.some((z) => c[0].includes(z)) && (a.end === null || a.end > now)) : null;
  const today = dayKey(now, tz), late = now > localTime(today, 18, tz), days = [];
  for (let i = late ? 1 : 0; days.length < 5 && i < 7; i++) { const k = new Date(Date.parse(today + "T12:00:00Z") + i * 864e5).toISOString().slice(0, 10), j = judge(area, here, k, tz, now); if (!here && j.level === 1) j.level = 0; // never green without the alerts
    if (!days.length || j.day || j.out) days.push({ k, i, ...j }); }
  if (days.length > 1 && !days[0].day && !days[0].out) days.shift(); // an evening forecast no longer talks about today
  return days;
}
const feet = (s) => (s[0] === s[1] ? T.feet(s[0]) : s[0] ? T.feet(`${s[0]} ${lang === "es" ? "a" : "to"} ${s[1]}`) : T.feetUnder(s[1]));
const beachDayName = (d) => (d.i < 2 ? T.dayNames[d.i] : day(Date.parse(d.k + "T12:00:00Z"), "UTC", "long"));
function drawBeach(coast, tz) {
  const box = $("beach"), c = sea.pick; if (!box || !c) return;
  const name = c[lang === "es" ? 4 : 3], days = beachAt(c, tz), d = days[0], q = d.day, wait = sea.surf === null || sea.alerts === null, title = el("h2", {}, T.beach);
  if (wait) return box.replaceChildren(title, el("div", { className: "card" }, el("p", { className: "dim", role: "status" }, T.loading)));
  const seen = {}; for (const a of days.flatMap((x) => x.alerts)) if (!seen[a.event] || a.end === null || (seen[a.event].end !== null && a.end > seen[a.event].end)) seen[a.event] = a;
  const until = (a) => (a.end === null ? T.further : `${T.until} ${lang === "es" ? "el " : ""}${day(a.end, tz, "long").replace(/^./, (x) => (lang === "es" ? x.toLowerCase() : x))}, ${clock(a.end, tz)}`), facts = [];
  if (q?.surf) facts.push([T.surf, feet(q.surf)]); if (q?.wind != null) facts.push([T.wnd, T.upTo(q.wind)]); if (q && q.rain !== null) facts.push([T.chance, T.showers[q.rain]]); if (q?.water) facts.push([T.waterT, deg(q.water)]);
  const mark = document.activeElement?.id;
  box.replaceChildren(title, el("div", { className: "card beach" },
    el("div", { className: "flag", style: `--c:${RISK[d.level]}` }, el("p", { className: "small" }, `${name}, ${d.i < 2 ? T.dayNames[d.i].toLowerCase() : beachDayName(d)}`), el("h3", {}, T.verdict[d.level]), el("p", {}, T.because[d.level === 3 && (q?.risk !== 3 && !d.alerts.some((a) => /rip current/i.test(a.event))) ? 4 : d.level])),
    c[5] && el("p", { className: "dim small" }, `${T.beaches}: ${c[5]}`),
    sea.alerts === false && el("p", { className: "warnline" }, T.beachBlind),
    Object.values(seen).map((a) => el("p", { className: "warnline" }, el("b", {}, eventName(a.event)), " ", until(a))),
    facts.length ? el("dl", { className: "facts" }, facts.map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))) : null,
    q?.thunder && el("p", { className: "thunder" }, T.beachThunder),
    days.length > 1 && el("ul", { className: "tides" }, days.slice(1).map((x) => el("li", {}, el("i", { style: `--c:${RISK[x.level]}`, "aria-hidden": "true" }), el("span", {}, beachDayName(x)), el("span", { className: "dim" }, T.riskWord[x.level]), el("b", {}, x.day?.surf ? feet(x.day.surf) : "–")))),
    coast.length > 1 && el("button", { id: "b-coast", className: "btn plain", type: "button", onclick: () => pickCoast(coast, tz) }, T.otherBeaches),
    el("p", { className: "dim small", style: "margin-top:12px" }, sea.surf ? T.surfSrc(`${lang === "es" ? day(sea.surf.issued, tz).toLowerCase() : day(sea.surf.issued, tz)} ${clock(sea.surf.issued, tz)}`).replace("..", ".") : T.surfOff)));
  if (mark === "b-coast") $("b-coast")?.focus({ preventScroll: true });
}
function pickCoast(coast, tz) {
  const rows = coast.map((c) => ({ c, d: beachAt(c, tz)[0], far: W.km([c[1], c[2]], [place.lon, place.lat]) })).sort((a, b) => (a.d.level || 9) - (b.d.level || 9) || a.far - b.far);
  sheet(T.otherBeaches, el("p", { className: "dim" }, T.lowerNote), el("div", {}, rows.map(({ c, d }) => el("button", { className: "row", type: "button", "aria-current": c === sea.pick ? "true" : undefined, onclick: () => { sea.pick = c; shut(); drawBeach(coast, tz); $("b-coast")?.focus({ preventScroll: true }); $("beach").scrollIntoView({ block: "start" }); } },
    el("i", { style: `--c:${RISK[d.level]}` }), el("span", {}, c[lang === "es" ? 4 : 3], el("small", {}, `${beachDayName(d)}: ${T.riskWord[d.level].toLowerCase()}${d.day?.surf ? `, ${T.surf.toLowerCase()} ${feet(d.day.surf)}` : ""}`), c[5] && el("small", {}, c[5]))))));
}

/* ---------- Temperature maps of the Valley, Puerto Rico and the country, as on marcelowx.com ---------- */
const tm = { card: null, home: "" }; TM.use((u) => nws(u), get);
function temps() {
  if (!hot) return; const box = $("tview"), home = { rgv: "rgv", pr: "pr" }[regionOf(place)] || "us"; tm.card ||= TM.card(el, home, () => videoSheet()); if (home !== tm.home) { tm.home = home; tm.card.go(home); } // it follows the place, until another map is chosen by hand
  if (!tm.card.node.isConnected) box.replaceChildren(tm.card.node); tm.card.start({ ...T.tm, tape: T.film.live, locale: loc() }, deg, (t, tz) => clock(t, tz, true));
}
setInterval(() => { if (!document.hidden && tab === "map" && hot) temps(); }, 10 * 6e4);

/* ---------- Family places: the weather and the alerts of the people you care about, on one card ---------- */
const FACES = { home: "🏠", mom: "💐", dad: "🏡", grand: "👵", work: "💼", school: "🎒" }, MOST = 8;
let kin = (keep.read("family", []) || []).filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon)).slice(0, MOST); // [{ id, kind or label, name, lat, lon }], only on this phone
const kinNow = {}; // by id: { at, hours, tz, alerts, seen, abroad }. hours, alerts: null = loading, false = no answer
const called = (p) => (p.kind ? T.kin[p.kind] : p.label), save = () => keep.write("family", kin);
function family() {
  drawFamily();
  for (const p of kin) {
    const k = kinNow[p.id] ||= { at: 0, hours: null, alerts: null, seen: 0 }; if (Date.now() - k.at < 3 * 6e4) continue;
    k.at = Date.now(); const show = () => { if (kinNow[p.id] === k) drawFamily(); };
    nws(`https://api.weather.gov/alerts/active?status=actual&point=${p.lat},${p.lon}`).then((a) => { k.alerts = readAlerts(a); k.seen = Date.now(); }).catch((e) => { console.warn("Family alerts:", e); if (Date.now() - k.seen > 10 * 6e4) k.alerts = false; }).then(show);
    if (k.hours && Date.now() - k.got < 20 * 6e4) continue;
    (k.url ? Promise.resolve() : nws(`https://api.weather.gov/points/${p.lat},${p.lon}`).then(({ properties: q }) => { k.url = q.forecastHourly; k.tz = q.timeZone; if (!p.name && q.relativeLocation) { p.name = q.relativeLocation.properties.city; save(); } }))
      .then(() => nws(k.url)).then((h) => { k.hours = h.properties.periods; k.got = Date.now(); }).catch((e) => { console.warn("Family weather:", e); k.abroad = /404/.test(e) && !k.url; if (!k.hours || Date.now() - k.got > 3 * 36e5) k.hours = false; }).then(show);
  }
}
function glance(p) { // what the hours ahead bring to one place
  const k = kinNow[p.id] || { hours: null, alerts: null }, now = Date.now(), H = (k.hours || []).filter((h) => Date.parse(h.endTime) > now), n = H[0], six = H.slice(0, 6), half = H.slice(0, 12).map((h) => h.temperature);
  return { k, n, sky: n && sky(n, !n.isDaytime), wet: Math.max(0, ...six.map((h) => h.probabilityOfPrecipitation?.value || 0)), lo: Math.min(...half), hi: Math.max(...half), alerts: k.alerts && k.alerts.filter((a) => a.end === null || a.end > now) };
}
function drawFamily() {
  const box = $("family"); if (!box) return;
  if (!kin.length) return box.replaceChildren(el("div", { className: "card slim" }, el("button", { className: "row", type: "button", onclick: addKin }, el("span", { className: "face", "aria-hidden": "true" }, "🏘️"), el("span", {}, T.family, el("small", {}, T.familyWhy)))));
  const all = kin.map((p) => [p, glance(p)]), hit = all.filter(([, g]) => g.alerts?.length).length, blind = all.some(([, g]) => g.k.alerts === false), wait = all.some(([, g]) => g.k.alerts === null), had = box.contains(document.activeElement) && document.activeElement.dataset.id;
  box.replaceChildren(el("div", { className: "headrow" }, el("h2", {}, T.family), el("button", { type: "button", "data-id": "edit", onclick: editKin }, T.edit)),
    el("div", { className: "card kin" }, el("p", { className: "sum" + (hit ? " hot" : ""), role: "status" }, hit ? T.kinHit(hit, kin.length) : wait ? T.loading : blind ? T.kinBlind : T.kinCalm),
      all.map(([p, g]) => el("button", { className: "row", type: "button", "data-id": p.id, onclick: () => kinSheet(p) }, el("span", { className: "face", "aria-hidden": "true" }, FACES[p.kind] || "📍"),
        el("span", {}, called(p), el("small", {}, [p.name, g.k.hours === false && (g.k.abroad ? T.kinAbroad : T.kinDown), g.wet >= 20 && T.kinRain(g.wet)].filter(Boolean).join(" · ")),
          g.alerts?.length ? el("small", { className: "hot" }, "⚠️ " + eventName(g.alerts[0].event) + (g.alerts.length > 1 ? ` +${g.alerts.length - 1}` : "")) : g.k.alerts === false && el("small", { className: "hot" }, T.alertsDown)),
        el("span", { className: "deg" }, g.n ? deg(g.n.temperature) : "–", g.sky && el("span", { role: "img", "aria-label": g.sky[1] }, g.sky[0]))))));
  if (had) box.querySelector(`[data-id="${had}"]`)?.focus({ preventScroll: true });
}
function kinSheet(p) {
  const g = glance(p);
  sheet(`${FACES[p.kind] || "📍"} ${called(p)}`, el("p", { className: "dim" }, p.name), g.n ? [el("p", { className: "read" }, `${deg(g.n.temperature)}, ${g.sky[1]}`), el("p", {}, `${T.kinHalf}: ${g.lo === g.hi ? deg(g.hi) : T.to(deg(g.lo), deg(g.hi))}`), el("p", {}, g.wet >= 10 ? T.kinRainLong(g.wet) : T.kinDry)] : el("p", {}, g.k.hours === false ? (g.k.abroad ? T.abroad : T.down) : T.loading),
    el("h3", {}, T.tabs.alerts), g.alerts ? (g.alerts.length ? g.alerts.map((a) => alertCard(a, g.k.tz)) : el("p", {}, T.noAlerts)) : el("p", {}, g.k.alerts === false ? `${T.alertsDown}. ${T.alertsDownB}` : T.loading),
    el("button", { className: "btn", type: "button", onclick: () => { shut(); setPlace({ name: p.name, lat: p.lat, lon: p.lon }); $("s-forecast").scrollTop = 0; if (W.map) W.map.jumpTo({ center: [p.lon, p.lat] }); } }, T.fullForecast));
}
const addKin = () => choosePlace((town) => nameKin({ id: Date.now().toString(36), name: town.name, lat: +(+town.lat).toFixed(4), lon: +(+town.lon).toFixed(4) }, true));
function nameKin(p, fresh) {
  let kind = p.kind || ""; const said = el("p", { className: "small", role: "status" });
  const own = el("input", { className: "find", type: "text", maxLength: 24, value: p.label || "", placeholder: T.kinOther, "aria-label": T.kinOther, autocomplete: "off", oninput: () => { if (own.value.trim()) { kind = ""; mark(); } }, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); done(); } } });
  const opts = Object.keys(FACES).map((k) => el("button", { type: "button", value: k, onclick: () => { kind = k; own.value = ""; mark(); } }, `${FACES[k]} ${T.kin[k]}`)), mark = () => { said.textContent = ""; opts.forEach((b) => b.setAttribute("aria-pressed", String(b.value === kind))); };
  const done = () => { const label = own.value.trim(); if (!kind && !label) { said.textContent = T.kinNeed; return; } delete p.kind; delete p.label; if (kind) p.kind = kind; else p.label = label; if (fresh) kin.push(p); save(); shut(); family(); (document.querySelector(`#family [data-id="${p.id}"]`) || $("tabs").children[1]).focus({ preventScroll: true }); };
  mark(); sheet(fresh ? T.kinWho : T.edit, el("p", { className: "dim" }, p.name || T.mine), el("div", { className: "opts", role: "group", "aria-label": T.kinWho, style: "margin-top:12px" }, opts), el("div", { style: "margin-top:10px" }, own), said,
    el("button", { className: "btn", type: "button", onclick: done }, T.save), !fresh && el("button", { className: "btn plain", type: "button", onclick: () => { kin = kin.filter((x) => x !== p); delete kinNow[p.id]; save(); drawFamily(); kin.length ? editKin() : shut(); } }, T.kinDrop(called(p))));
}
function editKin() {
  sheet(T.family, el("p", { className: "dim small" }, T.kinKept), el("div", {}, kin.map((p) => el("button", { className: "row", type: "button", onclick: () => nameKin(p, false) }, el("span", { className: "face", "aria-hidden": "true" }, FACES[p.kind] || "📍"), el("span", {}, called(p), el("small", {}, p.name))))),
    kin.length < MOST ? el("button", { className: "btn", type: "button", onclick: addKin }, T.kinAdd) : el("p", { className: "dim" }, T.kinFull(MOST)));
}

/* ---------- Phone alerts: a notification when a warning covers one of the chosen places, even with the app closed ---------- */
const BELLS = { tornado: ["🌪️", "#ff2d2d"], flood: ["🌊", "#3dff6a"], storm: ["⛈️", "#ffdc1a"], tropical: ["🌀", "#ff9b2f"] };
let bell = { on: false, at: 0, kinds: Object.keys(BELLS), places: [], ...keep.read("bell", {}) }; // the server is told only about the places turned on here
const spotKey = (p) => `p${Math.round(p.lat * 100)}_${Math.round(p.lon * 100)}`, bellIs = () => bell.on && B.can() && Notification.permission === "granted";
const bellWants = () => ({ lang, kinds: bell.kinds, places: bell.places.map(({ id, name, lat, lon }) => ({ id, name, lat, lon })) });
const bellSpots = () => { const all = new Map(bell.places.map((p) => [spotKey(p), { ...p, picked: true }])); for (const p of [{ name: place.name || T.mine, lat: place.lat, lon: place.lon }, ...kin.map((p) => ({ name: p.name ? `${called(p)} (${p.name})` : called(p), lat: p.lat, lon: p.lon }))]) if (!all.has(spotKey(p))) all.set(spotKey(p), { ...p, id: spotKey(p) }); return [...all.values()]; };
async function bellSave(next, start) { // the phone's copy changes only when the server has it
  const was = bell; bell = { ...bell, ...next, on: true }; bellSheet(T.bell.saving);
  try { await (start ? B.on : B.keep)(bellWants()); bell.at = Date.now(); keep.write("bell", bell); bellSheet(start ? T.bell.started : T.bell.saved); }
  catch (e) { console.warn("Phone alerts:", e); bell = was; bellSheet(e.message === "denied" ? T.bell.denied : e.message === "full" ? T.bell.full : T.bell.fail, true); }
  if (tab === "alerts") alerts();
}
function bellCard() {
  const G = T.bell, on = bellIs(); return el("div", { className: "card slim" }, el("button", { id: "b-bell", className: "row", type: "button", onclick: () => bellSheet() }, el("span", { className: "face", "aria-hidden": "true" }, "🔔"), el("span", {}, G.title, el("small", {}, on ? G.onFor(bell.places.length) : G.why))));
}
function bellSheet(note, bad) {
  const G = T.bell, how = B.state(), on = bellIs(), at = $("sheet").hidden || !$("sheet-body").querySelector(".overs") ? 0 : $("sheet-body").scrollTop, focus = document.activeElement?.dataset?.k, busy = note === G.saving;
  const said = el("p", { id: "bell-said", className: bad ? "hot" : "", role: "status", style: "font-weight:700;min-height:1.4em;margin-top:10px" }, note || "");
  if (how !== "ready") return sheet(G.title, el("p", {}, G.lead), how === "install" ? [el("h3", {}, G.addTitle), el("ol", { className: "steps" }, G.add.map((t) => el("li", {}, t))), el("p", { className: "dim small" }, G.addNote)] : el("p", { style: "font-weight:700;margin-top:12px" }, how === "blocked" ? (B.apple() ? G.blockedApple : G.blocked) : G.old), said);
  const flip = (k, face, name, sub, picked, act) => el("button", { className: "row over", type: "button", role: "switch", "aria-checked": String(!!picked), "data-k": k, disabled: busy, onclick: act }, el("span", { className: "face", "aria-hidden": "true" }, face), el("span", {}, name, sub && el("small", {}, sub)), el("u", { "aria-hidden": "true" }));
  const spots = bellSpots(), setKinds = (k) => { const kinds = bell.kinds.includes(k) ? bell.kinds.filter((x) => x !== k) : [...bell.kinds, k]; if (!kinds.length) return bellSheet(G.oneKind, true); on ? bellSave({ kinds }) : ((bell.kinds = kinds), bellSheet()); };
  const setSpot = (p) => { const { picked, ...clean } = p, list = picked ? bell.places.filter((x) => spotKey(x) !== spotKey(p)) : [...bell.places, clean]; if (!list.length && on) return bellSheet(G.onePlace, true); if (list.length > 9) return bellSheet(G.many, true); on ? bellSave({ places: list }) : ((bell.places = list), bellSheet()); };
  const start = () => { const list = bell.places.length ? bell.places : [(({ picked, ...p }) => p)(spots[0])]; bellSave({ places: list }, true); };
  const last = el("p", { className: "dim small", style: "margin-top:12px" });
  sheet(G.title, el("div", { className: "overs" }, el("p", {}, G.lead), said, !on && el("button", { className: "btn", type: "button", "data-k": "go", disabled: busy, onclick: start }, G.turnOn),
    el("h3", {}, G.which), Object.entries(BELLS).map(([k, [face]]) => flip(k, face, G.kinds[k][0], G.kinds[k][1], bell.kinds.includes(k), () => setKinds(k))),
    el("h3", {}, G.where), spots.map((p) => flip(p.id, "📍", p.name, "", p.picked || (!on && !bell.places.length && p === spots[0]), () => setSpot(p))),
    el("button", { className: "btn plain", type: "button", disabled: busy, onclick: () => choosePlace((t) => { const p = { name: t.name || T.mine, lat: +(+t.lat).toFixed(4), lon: +(+t.lon).toFixed(4) }; p.id = spotKey(p); if (bell.places.some((x) => spotKey(x) === p.id)) return bellSheet(); if (bell.places.length > 8) return bellSheet(G.many, true); setSpot(p); }) }, G.another),
    on && el("button", { className: "btn plain", type: "button", "data-k": "test", disabled: busy, onclick: async () => { bellSheet(G.testing); try { await B.test(); } catch (e) { console.warn("Test:", e); bellSheet(G.fail, true); } } }, G.test),
    on && el("button", { className: "btn plain", type: "button", "data-k": "off", disabled: busy, onclick: async () => { bellSheet(G.saving); try { await B.off(); bell = { ...bell, on: false }; keep.write("bell", bell); bellSheet(G.stopped); } catch (e) { console.warn("Off:", e); bellSheet(G.fail, true); } if (tab === "alerts") alerts(); } }, G.turnOff)),
    last, el("p", { className: "dim small", style: "margin-top:10px" }, G.notes), el("p", { className: "dim small", style: "margin-top:10px" }, G.privacy));
  $("sheet-body").scrollTop = note && note !== G.saving ? 0 : at; if (focus) $("sheet-body").querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
  if (on && !busy) B.seen().then((d) => { last.textContent = !d.checked ? "" : Date.now() - d.checked > 6 * 6e4 ? G.late(clock(d.checked)) : G.checked(clock(d.checked)); last.classList.toggle("hot", !!d.checked && Date.now() - d.checked > 6 * 6e4); }).catch(() => {});
}
function fromBell(hash) { // a tapped notification: "#alerts=place"
  const m = /^#alerts(?:=([\w-]+))?$/.exec(hash || ""); if (!m) return false; history.replaceState(null, "", location.pathname + location.search);
  const p = bell.places.find((x) => x.id === m[1]); if (p) setPlace({ name: p.name, lat: p.lat, lon: p.lon }); else loadAlerts(); open("alerts"); $("s-alerts").scrollTop = 0; return true;
}
navigator.serviceWorker?.addEventListener("message", (e) => fromBell(e.data?.go)); addEventListener("hashchange", () => fromBell(location.hash));
const bellSync = () => { if (bellIs() && Date.now() - bell.at > 12 * 36e5) B.keep(bellWants()).then(() => { bell.at = Date.now(); keep.write("bell", bell); }).catch((e) => console.warn("Phone alerts:", e)); };

/* ---------- Alerts screen ---------- */
const al = { list: null, at: 0, bad: false, turn: 0 };
const RED = /\bWarning$|^(Evacuation Immediate|Civil Emergency Message|Local Area Emergency)$/i;
const rank = (e) => e === "Tornado Warning" ? -1 : (/^(Tornado|Extreme Wind|Flash Flood|Tsunami|Hurricane|Storm Surge) Warning$/i.test(e) ? 0 : RED.test(e) ? 1 : /\bWatch$/i.test(e) ? 2 : 3);
const readAlerts = (a) => a.features.map((f) => ({ ...f.properties, geo: f.geometry })).filter((p) => p.messageType !== "Cancel" && !/\bTest\b/i.test(p.event)).map((p) => {
    const open = /-000000T0000Z\/?$/.test((p.parameters?.VTEC || [])[0] || "") && !p.ends;
    return { id: p.id, geo: p.geo, event: p.event, start: Date.parse(p.onset || p.effective), end: open ? null : Date.parse(p.ends || p.expires), area: p.areaDesc, text: [p.description, p.instruction].filter(Boolean).join("\n\n") };
  }).filter((a) => a.end === null || a.end > Date.now()).sort((a, b) => rank(a.event) - rank(b.event));
async function loadAlerts() {
  const mine = ++al.turn;
  try {
    const a = await nws(`https://api.weather.gov/alerts/active?status=actual&point=${place.lat},${place.lon}`);
    if (mine !== al.turn) return;
    al.list = readAlerts(a);
    al.at = Date.now(); al.bad = false;
  } catch (e) { console.warn("Alerts:", e); if (mine !== al.turn) return; al.bad = true; if (Date.now() - al.at > 10 * 60e3) al.list = null; }
  const n = al.list?.length || 0, b = $("n-alerts"); b.hidden = !n; b.textContent = n;
  if (tab === "alerts") alerts();
  if (tab === "forecast") myDay();
}
/* A warning tapped on the map: its towns first, in columns, with the area still in view above the card */
/* The part of the map that the card leaves free. While recording, also the part that the title and the card leave free in the video (film.js) */
function free() {
  const m = $("map").getBoundingClientRect(), W0 = m.width, H = m.height, sheetTop = Math.max(0, m.bottom - $("sheet").offsetTop), pad = { top: H < 500 ? 56 : 104, bottom: sheetTop + 14, left: 26, right: 62 };
  if (!taping) return pad;
  if (W0 <= H) { const h = Math.min(H, (W0 * 16) / 9), y = (H - h) / 2; return { top: y + h * 0.25, bottom: Math.max(H - y - h * 0.58, sheetTop + 78), left: 26, right: 26 }; }
  const h = Math.min(H, (W0 * 9) / 16), w = Math.min(W0, (H * 16) / 9), x = (W0 - w) / 2, y = (H - h) / 2; return { top: y + h * 0.2, bottom: Math.max(H - y - h * 0.85, 84), left: x + 24, right: x + w * 0.44 };
}
async function warningSheet([a, ...more], button) {
  const time = (t) => `${day(t, undefined, "long").replace(/^./, (c) => (lang === "es" ? c.toLowerCase() : c))}, ${clock(t, undefined, true)}`, act = ACTIONS[a.event], area = (a.area || "").split(/;\s*/).map((x) => x.replace(/, [A-Z]{2}$/, "")).filter(Boolean), box = el("div", { className: "townbox" }, el("p", { className: "dim", role: "status" }, T.loading));
  sheet(eventName(a.event), el("p", { className: "untilline", style: `--c:${WARNINGS[a.event]?.[1] || "#ff3333"}` }, `${T.until} ${lang === "es" ? "el " : ""}${time(a.end)}`), box, act && el("p", { style: "margin-top:12px;font-weight:700" }, act[lang === "es" ? 1 : 0]), area.length > 0 && el("p", { className: "dim", style: "margin-top:8px" }, `${T.areaIn}: ${area.join(", ")}`),
    a.text && el("details", { className: "more" }, el("summary", {}, T.full), el("div", { lang: "en" }, a.text)), more.map((x) => alertCard(x)), button);
  $("sheet").classList.add("half"); $("shade").classList.add("clear"); lift();
  const all = await loadTowns(get).catch((e) => { console.warn("Towns:", e); return []; }); if (!box.isConnected || $("sheet").hidden) return;
  const names = townsIn(a.geo, a.text, all), list = (n) => el("ul", { className: "townlist" }, names.slice(0, n).map((n) => el("li", {}, n))), few = names.length > 15 ? 12 : names.length;
  const fill = (n) => box.replaceChildren(el("h3", {}, `${T.townsIn} (${names.length})`), list(n), n < names.length ? el("button", { className: "btn plain", type: "button", onclick: () => { fill(names.length); $("sheet-title").focus({ preventScroll: true }); } }, T.allTowns(names.length)) : "");
  names.length ? fill(few) : box.replaceChildren(); lift();
  told = { title: eventName(a.event), color: WARNINGS[a.event]?.[1] || "#ff3333", lead: `${T.until} ${lang === "es" ? "el " : ""}${time(a.end)}`, head: names.length ? T.townsIn : area.length ? `${T.areaIn}: ${area.join(", ")}` : "", items: names.slice(0, few), more: names.length > few ? T.andMore(names.length - few) : "", foot: act ? act[lang === "es" ? 1 : 0] : "" };
  if (a.geo) requestAnimationFrame(() => box.isConnected && !$("sheet").hidden && W.pickWarning(a.geo, spotsIn(a.geo, all), free()));
}
function alertCard(a, tz) {
  const time = (t) => `${lang === "es" ? "el " : ""}${day(t, tz, "long").replace(/^./, (c) => (lang === "es" ? c.toLowerCase() : c))}, ${clock(t, tz, true)}`, act = ACTIONS[a.event];
  const when = [a.start > Date.now() ? `${T.from} ${time(a.start)}.` : "", a.end === null ? T.further : `${T.until} ${time(a.end)}`].join(" ").trim();
  const area = a.geo && (a.area || "").split(/;\s*/).map((x) => x.replace(/, [A-Z]{2}$/, "")).filter(Boolean), names = a.geo && el("p", { className: "towns", hidden: true });
  if (names) loadTowns(get).then((all) => { const t = townsIn(a.geo, a.text, all), n = 40; if (!t.length) return; names.replaceChildren(el("b", {}, T.townsIn + ": "), t.slice(0, n).join(", ") + (t.length > n ? " " + T.andMore(t.length - n) : ".")); names.hidden = false; }).catch((e) => console.warn("Towns:", e));
  return el("details", { className: "card alert", style: `--c:${WARNINGS[a.event] ? WARNINGS[a.event][1] : RED.test(a.event) ? "#ff3333" : /Watch$/.test(a.event) ? "#ffb020" : "#ffe14d"}` },
    el("summary", {}, el("h3", {}, eventName(a.event)), el("p", {}, when), area && area.length > 0 && el("p", { className: "area" }, el("b", {}, T.areaIn + ": "), area.join(", ") + "."), names, act && el("p", { className: "do" }, act[lang === "es" ? 1 : 0]), el("p", { className: "dim small" }, T.full)),
    el("div", { className: "full", lang: "en" }, [a.area, a.text].filter(Boolean).join("\n\n")));
}
async function pathCard(c, button) { // where a storm is heading, and the towns near its way
  const towns = (await loadTowns(get).catch(() => places)).map((p, i) => [p[0], p[1], p[2], 0, i]), P = T.path, seen = new Set(), ahead = onTheWay(c, towns).filter((x) => x.t > Date.now() - 3 * 6e4 && x.min > 0 && !seen.has(x.place[0]) && seen.add(x.place[0])), list = ahead.sort((a, b) => a.place[4] - b.place[4]).slice(0, 7).sort((a, b) => a.t - b.t), mine = onTheWay(c, [place], (p) => [p.lon, p.lat])[0], round = (t) => clock(Math.round(t / 3e5) * 3e5);
  sheet(P.title, el("p", { className: "read" }, P.going(T.sides[Math.round(c.to / 45) % 8], c.mph)), mine && mine.t > Date.now() && el("p", { className: "warnline" }, el("b", {}, P.mine(place.name || P.here, round(mine.t)))),
    list.length ? [el("h3", { style: "margin-top:16px" }, P.towns), el("dl", { className: "facts" }, list.map((x) => el("div", {}, el("dt", {}, x.place[0]), el("dd", {}, P.about(round(x.t))))))] : el("p", { style: "margin-top:12px" }, P.noTowns),
    el("p", { className: "dim small", style: "margin-top:14px" }, P.note(clock(c.t)).replace("m..", "m.")), el("p", { style: "margin-top:10px;font-weight:600" }, T.thunder), button);
  told = { title: P.title, color: "#fff", lead: P.going(T.sides[Math.round(c.to / 45) % 8], c.mph), head: list.length ? P.towns : "", rows: list.map((x) => [x.place[0], P.about(round(x.t))]), foot: T.thunder };
  if (taping) W.frame(c.line, free(), Math.max(8.6, W.map.getZoom()));
}
/* Flood reports: each one is a place where someone saw water. Its own words are always shown, in English as they were written */
const compass = (d) => T.fl.points[["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"].indexOf(d)] || d;
const floodSpot = (r) => { const m = /^([\d.]+) ([NSEW]{1,3}) (.+)$/.exec(r.at), fix = (n) => n.replace(/\bMc([a-z])/g, (_, c) => "Mc" + c.toUpperCase()); return (m ? T.fl.off(m[1], compass(m[2]), fix(m[3])) : fix(r.at)) + (r.state ? ", " + r.state : ""); };
const floodAge = (r) => { const m = Math.max(0, Math.round((W.floodNow() - r.t) / 6e4)); return m < 60 ? T.fl.min(m) : T.fl.hours(Math.round(m / 60)); };
const floodBy = (r) => { const k = [/emergency m/i, /law enf|police|sheriff/i, /fire|rescue/i, /911/i, /high?w|department of hig|dot\b/i, /spotter/i, /media|broadcast|newspaper/i, /\bnws\b/i, /gauge|mesonet|asos|awos/i, /public|amateur|cocorahs/i, /county|city|state|local|utility|park/i].findIndex((x) => x.test(r.by)); return k < 0 ? "" : T.fl.by[k]; };
function floodCard(r) {
  return el("li", { className: "card water" + (W.floodNow() - r.t < 6 * 36e5 ? "" : " old") }, W.floods.practice && el("p", { className: "tag" }, T.fl.pill), el("h3", {}, floodSpot(r)), el("p", { className: "dim small" }, `${T.fl.kinds[r.kind]} · ${dated(r.t)}, ${clock(r.t)} (${floodAge(r)})`),
    r.text && el("p", { lang: "en", className: "words" }, r.text), floodBy(r) && el("p", { className: "dim small" }, `${T.fl.from}: ${floodBy(r)}`));
}
const floodList = (list) => [el("ul", { className: "waters" }, list.map(floodCard)), el("p", { className: "warnline" }, el("b", {}, T.risk.road)), el("p", { className: "dim small", style: "margin-top:12px" }, T.fl.note)];
const floodDrill = async (on) => { try { await W.practiceFlood(on); } catch { return; } if (!on) return; shut(); if (view.mode !== "site" || view.site !== "kbro") { view.mode = "site"; view.site = "kbro"; view.i = 0; if (view.sat !== "off") view.sat = "off"; } view.flood = true; open("map"); change(); W.map.jumpTo({ center: [-97.95, 26.25], zoom: innerWidth < 700 ? 8.1 : 8.8 }); };
function flashCards(list) { // every area under a flash flood warning now, the closest first, with its towns. This place's own alerts are already at the top
  const mine = new Set((al.list || []).map((a) => a.id)), far = (f) => { const c = W.corners(f.geometry)[0]; return W.km(c, [place.lon, place.lat]); }, all = (list || []).filter((f) => !mine.has(f.properties.id)).sort((a, b) => far(a) - far(b)); if (!all.length) return [];
  return [el("h2", {}, T.flashNow), ...all.slice(0, 6).map((f) => { const p = f.properties; return alertCard({ event: p.event, end: Date.parse(p.ends), area: p.area, text: p.text, geo: f.geometry }); }), all.length > 6 && el("p", { className: "dim small", style: "margin-top:10px" }, T.flashMore(all.length - 6))].filter(Boolean);
}
function floodCards() {
  const all = W.floods.list, away = (r) => W.km([r.lon, r.lat], [place.lon, place.lat]) / 1.609, near = all ? all.filter((r) => away(r) < 60) : [];
  return [el("h2", {}, T.flood), W.floods.practice && el("p", { className: "tag" }, T.fl.pill),
    !all ? el("div", { className: "card" }, el("p", { role: "status" }, all === null ? T.loading : T.fl.off2)) : near.length ? el("ul", { className: "waters" }, near.slice(0, 6).map(floodCard)) : el("div", { className: "card" }, el("h3", {}, T.fl.none), el("p", { className: "dim" }, T.fl.noneB)),
    el("div", { className: "card" }, all && all.length > 0 && el("button", { className: "row", type: "button", style: "--c:#0b6fd6", onclick: () => { view.flood = true; if (view.mode === "site" && !near.length) { view.mode = "us"; view.i = 0; } else if (view.mode === "model" || view.mode === "storm") { view.mode = near.length ? "site" : "us"; view.i = 0; } open("map"); change(); W.map.jumpTo(near.length ? { center: [near[0].lon, near[0].lat], zoom: 8 } : { center: [-96, 38], zoom: innerWidth < 700 ? 2.9 : 3.8 }); } }, el("i"), el("span", {}, near.length ? T.fl.nearBy(near.length) : T.fl.country(all.length), el("small", {}, T.see))),
      el("button", { className: "row", type: "button", style: "--c:#ffb52e", onclick: () => floodDrill(!W.floods.practice) }, el("i"), el("span", {}, W.floods.practice ? T.fl.stop : T.fl.drill, !W.floods.practice && el("small", {}, T.fl.drillB)))),
    el("p", { className: "dim small", style: "margin-top:10px" }, T.fl.note)];
}
function alerts() {
  const page = $("s-alerts"), list = al.list, now = W.warned.list, by = {};
  for (const f of now || []) (by[f.properties.event] = by[f.properties.event] || []).push(f);
  page.replaceChildren(...[el("h1", {}, T.tabs.alerts), placeButton(), bellCard(),
    ...(list === null ? [el("div", { className: "card" }, al.bad ? [el("h3", {}, T.alertsDown), el("p", {}, T.alertsDownB), el("button", { className: "btn", type: "button", onclick: () => { al.bad = false; alerts(); loadAlerts(); } }, T.again)] : el("p", { role: "status" }, T.loading))]
      : list.length ? list.map((a) => alertCard(a)) : [el("div", { className: "card" }, el("h3", {}, T.noAlerts), el("p", { className: "dim" }, T.noFor(place.name || T.mine)))]),
    list && el("p", { className: "dim small", style: "margin-top:10px" }, T.checked(clock(al.at))),
    ...flashCards(by["Flash Flood Warning"]), ...floodCards(),
    el("h2", {}, T.onMap), el("p", { className: "dim small" }, T.onMapB),
    el("div", { className: "card" }, now === null ? el("p", {}, T.loading) : now === false ? el("p", {}, T.alertsDown + ". " + T.alertsDownB) : !now.length ? el("p", {}, T.noMapWarn)
      : Object.keys(by).sort((a, b) => rank(a) - rank(b)).map((e) => el("button", { className: "row", type: "button", style: `--c:${WARNINGS[e][1]}`, onclick: () => {
        const b = new maplibregl.LngLatBounds(); by[e].forEach((f) => W.corners(f.geometry).forEach((c) => b.extend(c)));
        if (view.mode === "site") { view.mode = "us"; view.i = 0; } view.warn = true; open("map"); change(); W.map.fitBounds(b, { padding: 60, maxZoom: 8 });
      } }, el("i"), el("span", {}, `${eventName(e)}: ${by[e].length}`, el("small", {}, T.see)))))].filter(Boolean));
}

/* ---------- Marcelo screen ---------- */
let videos = null;
async function loadVideos() {
  const doc = new DOMParser().parseFromString(await get("/youtube-shorts.xml", "text"), "application/xml"), NS = "http://www.youtube.com/xml/schemas/2015";
  videos = [...doc.getElementsByTagName("entry")].map((e) => ({ id: e.getElementsByTagNameNS(NS, "videoId")[0]?.textContent.trim(), title: e.getElementsByTagName("title")[0]?.textContent.trim() })).filter((v) => /^[\w-]{11}$/.test(v.id)).slice(0, 8);
}
function marcelo() {
  const row = (words, href) => el("a", { className: "row", href: new URL(href, HOME).href, target: "_blank", rel: "noopener" }, el("span", {}, words));
  const pick = (list, on, act) => el("div", { className: "seg", role: "group" }, list.map(([v, w]) => el("button", { type: "button", "aria-pressed": String(v === on), onclick: () => act(v) }, w)));
  const mine = el("div"), reel = el("div");
  $("s-marcelo").replaceChildren(
    el("div", { className: "who" }, el("img", { src: "/img/marcelo-portrait-400.webp", alt: "" }), el("div", {}, el("h1", {}, "Marcelo Rivera"), el("p", { className: "dim" }, T.bio))),
    mine, reel, el("h2", {}, T.more),
    el("div", { className: "card" }, T.links.map(([w, h]) => row(w, h)), [["YouTube", "https://www.youtube.com/@marcelowxtv"], ["Instagram", "https://www.instagram.com/marcelowxtv/"], ["TikTok", "https://www.tiktok.com/@marcelowxtv"], ["Facebook", "https://www.facebook.com/profile.php?id=61553970173817"]].map(([w, h]) => row(w, h))),
    el("h2", {}, T.settings),
    el("div", { className: "card" }, el("div", { className: "set" }, el("span", {}, T.level.mode), pick([["simple", T.level.names.simple], ["pro", T.level.names.pro]], level, setLevel)), el("div", { className: "set" }, el("span", {}, T.language), pick([["en", "English"], ["es", "Español"]], lang, (v) => { speak(v); marcelo(); })),
      el("div", { className: "set" }, el("span", {}, T.temps), pick([[false, "°F"], [true, "°C"]], celsius, (v) => { celsius = v; W.surface.celsius = v; keep.write("celsius", v); if (W.map) { W.drawSurface(); W.drawNumbers(); } legend(); marcelo(); }))),
    el("p", { className: "dim small", style: "margin-top:18px" }, T.about));
  takes().then((all) => mine.replaceChildren(...all.map((t) => takeCard(t, `${T.take}: ${t.name}`)))).catch(() => {});
  const showVideos = () => reel.replaceChildren(el("h2", {}, T.videos), el("div", { className: "vids" }, videos.map((v) => el("a", { href: "https://www.youtube.com/shorts/" + v.id, target: "_blank", rel: "noopener" }, el("img", { src: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, alt: "", loading: "lazy" }), el("span", {}, v.title)))));
  videos ? showVideos() : loadVideos().then(() => videos.length && showVideos()).catch(() => {});
}

/* ---------- iPhone: an icon added with the see-through status bar gets a page shorter than the screen (WebKit bug 313800), with an empty strip under it ---------- */
function shortPage() {
  const p = el("div", { style: "position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top)" }); document.body.append(p); const top = p.offsetHeight; p.remove();
  document.documentElement.classList.toggle("shortpage", B.apple() && B.installed() && innerHeight > innerWidth && top > 20 && screen.height - innerHeight > 25);
}
shortPage(); addEventListener("resize", shortPage);

/* ---------- Words that are always on screen, and the start ---------- */
function words() {
  Object.assign(W.words, { storm: T.risk.stormNames, flood: T.risk.floodNames, thunder: T.risk.plain, talk: T.ov.md, rain: T.ov.mpd, odds: T.ov.odds, event: eventName, ...Object.fromEntries(Object.keys(W.SHADES).map((k) => [k, T.ov[k + "Names"]])) }); Object.assign(W.tints, { storm: RISKS.storm, flood: RISKS.flood });
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll("#tabs button")) b.querySelector("span").textContent = T.tabs[b.value];
  for (const [id, k] of [["b-layers", "layers"], ["b-me", "me"], ["b-tilt", "tilt"], ["b-storm", "storms"], ["sheet-x", "close"], ["b-video", "saveVideo"], ["time", "time"], ["map", "map"]]) $(id).setAttribute("aria-label", T[k]);
  playButton(); titles(); legend(); W.wordsOnMap(lang === "es"); if (W.map) counts();
}
(async () => {
  const [p, r] = await Promise.all([get("/app/data/places.json"), get("/app/data/radars.json")]);
  places = p; W.radars.push(...r); Object.assign(view, keep.read("view", {})); if (view.mode === "storm") view.mode = "site"; if (view.model === "dust") { if (view.mode === "model") view.mode = "site"; pickModel("hrrr"); } W.surface.celsius = celsius;
  if (!pro()) ease(); view.ahead = !pro(); view.site = W.nearest([place.lon, place.lat])[0];
  if (view.mode === "model" && !W.covered(view.model, [place.lon, place.lat])) pickModel("gfs");
  note(T.loading); words(); if (!fromBell(location.hash)) { loadAlerts(); if (!asked) levels(true); } bellSync(); setInterval(() => document.hidden || loadAlerts(), 120e3);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { loadAlerts(); if (tab === "forecast") forecast(); } });
  await Promise.race([Promise.all([document.fonts.load('700 15px "Inter Display Bold"', "Aé"), document.fonts.load('32px "Inter Display ExtraBold"', "HL")]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}); // the map draws its names once, so the letters must be here
  try { await W.start({ el: "map", at: [place.lon, place.lat], zoom: (view.mode === "site" ? 6.6 : view.mode === "model" ? 4 : 4.6) + Math.min(0.3, Math.log2(innerWidth / 390)), es: lang === "es", places, on: heard }); }
  catch (e) { W.loadFloods(); console.error(e); if (!W.map) return note(T.old); throw e; }
  view.awake = tab === "map" && !hot; pinMe(); W.map.on("click", tapped); W.map.on("dragstart", () => going++); // a map moved by hand stays where the person put it
  if (view.mode === "site" && !location.hash) try { navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted" && goHere(true), () => {}); } catch { /* a browser that can't say: Local waits for a tap */ } // opens where the person is, when the phone already lets the app know
  window.APP = { map: W.map, view, change };
})();
