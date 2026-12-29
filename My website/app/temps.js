/* The temperature maps of marcelowx.com: the Valley, Puerto Rico and the country. One step at a time ("now", or a high or low of a day): the numbers count and the colors fade.
   Now: National Weather Service stations for the Valley, Open-Meteo's estimate for Puerto Rico (the Service's own hourly forecast when that fails). Highs and lows: the Service, same as the 7-day forecast. A low belongs to its morning */
const SCALE = [[-20, [124, 77, 255]], [5, [58, 84, 235]], [25, [30, 136, 229]], [38, [38, 185, 214]], [50, [52, 168, 120]], [62, [214, 178, 38]], [74, [240, 128, 28]], [86, [222, 32, 32]], [105, [128, 0, 16]]];
export function colorOf(f) { let i = SCALE.findIndex(([t]) => f <= t); if (i < 0) i = SCALE.length; if (i === 0 || i === SCALE.length) return `rgb(${SCALE[Math.min(i, SCALE.length - 1)][1]})`; const [t0, a] = SCALE[i - 1], [t1, b] = SCALE[i]; return `rgb(${a.map((v, k) => Math.round(v + ((b[k] - v) * (f - t0)) / (t1 - t0)))})`; }
export const TZ = { rgv: "America/Chicago", pr: "America/Puerto_Rico", us: "America/Chicago" };
const STATIONS = [["KEBG", "KMFE"], ["KMFE", "KEBG", "KTXW"], ["KTXW", "KMFE", "KHRL"], ["KHRL", "KTXW", "KBRO"], ["KBRO", "KPIL", "KHRL"], ["KPIL", "KBRO"]]; STATIONS[0].unshift("FART2"); // per city, nearest first: Rio Grande City, McAllen, Weslaco, Harlingen, Brownsville, South Padre Island
let nws, get, maps = null; const points = {}, STEP = 3800, HALF = 30 * 6e4, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const use = (a, b) => { nws = a; get = b; };
const point = (at) => (points[at] ||= nws(`https://api.weather.gov/points/${at}`).catch((e) => { delete points[at]; throw e; }));
async function pool(items, size, job) { const q = [...items]; await Promise.all(Array.from({ length: size }, async () => { for (let x = q.shift(); x; x = q.shift()) try { await job(x); } catch (e) { console.warn("Temperature map:", x.name || x.at, e); } })); }
async function days(at) { // { "2026-12-22|1": high, "2026-12-23|0": low }
  const temps = {}; for (const p of (await nws((await point(at)).properties.forecast)).properties.periods.slice(0, 9)) if (Date.parse(p.endTime) > Date.now() && Number.isFinite(p.temperature)) temps[p.isDaytime ? p.startTime.slice(0, 10) + "|1" : p.endTime.slice(0, 10) + "|0"] = p.temperature; return temps;
}
async function station(list) { for (const id of list) try { const { properties: p } = await nws(`https://api.weather.gov/stations/${id}/observations/latest`); if (typeof p.temperature?.value === "number" && Date.now() - Date.parse(p.timestamp) < 2 * 36e5) return Math.round((p.temperature.value * 9) / 5 + 32); } catch { /* the next one */ } return null; }
const thisHour = async (at) => { const now = Date.now(), p = (await nws((await point(at)).properties.forecastHourly)).properties.periods.find((x) => Date.parse(x.startTime) <= now && now < Date.parse(x.endTime)); if (!p) throw Error("No current hour"); return p.temperature; };

/* The numbers of one map: { places: [{ name, at, temps, now }], keys, nowAt, source, checked } */
const data = {};
async function load(id) {
  maps ||= await get("/app/data/temps.json"); const m = maps[id], d = data[id] ||= { places: id === "us" ? m.cities.map(([name, code, la, lo]) => ({ name, code, at: la + "," + lo, temps: null })) : [...m.cities.map(([name, la, lo]) => ({ name, la, lo, at: la + "," + lo, temps: null })), ...m.extra.map(([la, lo]) => ({ la, lo, at: la + "," + lo, temps: null, extra: true }))], states: {}, nowAt: 0, checked: 0 }, now = Date.now();
  const highs = async () => {
    if (now - d.checked < HALF) return; const fresh = {};
    if (id === "us") { await Promise.all([get("/api/temps", "json", 35e3).then((r) => Object.assign(fresh, r.states)).catch((e) => console.warn("National temperatures:", e)), pool(d.places.filter((p) => !m.order.includes(p.code)), 2, async (p) => { fresh[p.code] = await days(p.at); })]); await pool(d.places.filter((p) => !fresh[p.code]), 4, async (p) => { fresh[p.code] = await days(p.at); }); if (now - d.checked > 6 * 36e5) d.states = {}; Object.assign(d.states, fresh); d.places.forEach((p) => { p.temps = d.states[p.code] || null; }); if (Object.keys(fresh).length >= m.order.length) d.checked = now; return; }
    await pool(d.places, 5, async (p) => { fresh[p.at] = await days(p.at); }); if (now - d.checked > 6 * 36e5) d.places.forEach((p) => { p.temps = null; }); d.places.forEach((p) => { p.temps = fresh[p.at] || p.temps; }); if (Object.keys(fresh).length === d.places.length) d.checked = now;
  };
  const live = async () => {
    if (id === "us" || now - d.nowAt < 8 * 6e4) return; let got = [], source = "main"; const shown = d.places;
    if (id === "rgv") await pool(shown.filter((p) => !p.extra).map((p, i) => ({ p, i })), 6, async ({ p, i }) => { got[i] = await station(STATIONS[i]); });
    else try { const r = await get(`https://api.open-meteo.com/v1/forecast?latitude=${shown.map((p) => p.la)}&longitude=${shown.map((p) => p.lo)}&current=temperature_2m&temperature_unit=fahrenheit`, "json", 7e3); got = r.map((x) => (Number.isFinite(x.current?.temperature_2m) ? Math.round(x.current.temperature_2m) : null)); if (got.length !== shown.length || got.includes(null)) throw Error("Missing readings"); }
    catch (e) { console.warn("Open-Meteo:", e); got = []; source = "backup"; await pool(shown.map((p, i) => ({ p, i, at: p.at })), 5, async ({ p, i }) => { got[i] = await thisHour(p.at); }); } // one source for the whole map, never a mix
    if (got.some(Number.isFinite)) { d.nowAt = now; d.source = source; shown.forEach((p, i) => { p.now = Number.isFinite(got[i]) ? got[i] : undefined; }); }
    if (now - d.nowAt > 36e5) shown.forEach((p) => { p.now = undefined; }); // nothing older than an hour
  };
  await Promise.all([highs(), live()]); return d;
}
export const value = (p, k) => (k === "now" ? p.now : p.temps?.[k]);
export function steps(id, d) { // the moments most places have, in order
  const sets = d.places.map((p) => p.temps).filter(Boolean), all = [...new Set(sets.flatMap(Object.keys))].sort().filter((k) => Date.parse(k.slice(0, 10) + "T23:59:59Z") > Date.now() - 864e5 && sets.filter((t) => k in t).length >= sets.length * 0.75);
  if (id === "us") return sets.length < d.places.length / 2 ? [] : all.slice(0, 4); const three = [...new Set(all.map((k) => k.slice(0, 10)))].slice(0, 3);
  return [...(d.places.some((p) => !p.extra && p.now !== undefined) ? ["now"] : []), ...all.filter((k) => three.includes(k.slice(0, 10)))];
}
const blend = (d, la, lo, k) => { let sum = 0, all = 0; for (const p of d.places) { const v = value(p, k); if (v === undefined) continue; const w = 1 / (Math.hypot(p.la - la, (p.lo - lo) * 0.92) + 0.01) ** 3; sum += w * v; all += w; } return all ? sum / all : undefined; };

/* The card. t: the app's words; deg: a temperature in the person's unit; hour: a clock time */
export function card(el, first, film) {
  let id = first, t, deg, hour, frames = [], now = 0, timer = 0, seen = false, playing = !calm, still = false, turn = 0, d = null, cities = [], shapes = [];
  const bar = el("strong", { className: "tm-when", role: "status" }), map = el("div", { className: "tm-map", role: "img" }), scale = el("div", { className: "tm-scale", "aria-hidden": "true" }), play = el("button", { type: "button", className: "tm-play" }), row = el("div", { className: "tm-steps", role: "group" }), pick = el("div", { className: "seg", role: "group" }), foot = el("p", { className: "dim small" }), list = el("details", { className: "more" }), box = el("div", { className: "tm-card" }, el("div", { className: "tm-bar" }, el("span", { className: "tm-brand" }, el("i", { "aria-hidden": "true" }, "///"), " MarceloWXTV"), bar), map, scale, el("div", { className: "tm-controls" }, play, row)), tape = el("button", { type: "button", className: "tm-tape", onclick: () => film() }), node = el("div", { className: "tm" }, el("div", { className: "tm-top" }, pick, tape), box, list, foot);
  bar.setAttribute("aria-live", "off");
  const high = (k) => k.endsWith("1"), name = (k, style) => { const s = new Intl.DateTimeFormat(t.locale, { timeZone: "UTC", ...style }).format(new Date(k.slice(0, 10) + "T12:00:00Z")).replace(".", ""); return s[0].toUpperCase() + s.slice(1); };
  const top = (k) => (k === "now" ? t.now : `${name(k, { weekday: "short" })} ${+k.slice(8, 10)}`), under = (k) => (k === "now" ? t.live : high(k) ? t.hi : t.lo);
  function number(c, v) {
    cancelAnimationFrame(c.raf); c.box.classList.toggle("none", v === undefined); if (v === undefined) { c.num.textContent = "–"; c.shown = undefined; return; }
    const from = c.shown, start = performance.now(); c.shown = v; if (from === undefined || from === v || calm || still) { c.num.textContent = deg(v); return; }
    const tick = (s) => { const u = Math.min(1, Math.max(0, (s - start) / 700)); c.num.textContent = deg(from + (v - from) * (1 - (1 - u) ** 3)); if (u < 1) c.raf = requestAnimationFrame(tick); }; c.raf = requestAnimationFrame(tick);
  }
  function show(i) {
    now = i; const k = frames[i]; box.dataset.kind = k === "now" ? "now" : high(k) ? "high" : "low";
    bar.textContent = k === "now" ? `${t.now} · ${hour(d.nowAt, TZ[id])}` : `${high(k) ? t.highs : t.lows} · ${name(k, { weekday: "long", day: "numeric", month: "long" })}`;
    cities.forEach((c) => number(c, value(c.p, k))); for (const [path, a, b] of shapes) { const f = id === "us" ? d.states[a]?.[k] : blend(d, a, b, k); path.style.fill = Number.isFinite(f) ? colorOf(f) : ""; }
    [...row.children].forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
  }
  function run() { clearInterval(timer); const on = playing && seen && !still && frames.length > 1; row.classList.toggle("on", on); if (on) timer = setInterval(() => { if (!node.isConnected || !node.offsetParent) { seen = false; return run(); } if (!document.hidden && getComputedStyle(node).visibility !== "hidden") show((now + 1) % frames.length); }, STEP); play.textContent = playing ? "❚❚" : "▶"; play.setAttribute("aria-label", playing ? t.pause : t.play); }
  play.onclick = () => { playing = !playing; if (playing && frames.length) show((now + 1) % frames.length); run(); };
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; if (t) run(); }, { threshold: 0.3 }).observe(box);
  function build() { // the shapes and the cities of one map
    const m = maps[id], NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `0 0 ${m.w} ${m.h}`); svg.setAttribute("aria-hidden", "true"); map.style.aspectRatio = `${m.w} / ${m.h}`; map.classList.toggle("local", id !== "us");
    shapes = (id === "us" ? Object.entries(m.states).map(([c, s]) => [c, 0, s]) : m.shapes).map(([a, b, s]) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", s); svg.append(p); return [p, a, b]; });
    const at = (x, y) => `left:${x}%;top:${y}%`; cities = m.cities.map((c, i) => { const us = id === "us", num = el("b", {}, "–"), n = us ? c[1] : c[0] === "South Padre Island" ? "S. Padre" : c[0], b = el("div", { className: "tm-city " + (us ? "s-" + c[1] : "at " + c[5]), style: us ? at(c[4], c[5]) : at(c[3], c[4]) }, num, el("span", {}, n)); return { num, box: b, p: d.places[i] }; });
    map.replaceChildren(svg, el("div", { "aria-hidden": "true" }, id === "us" ? [] : m.cities.map((c) => el("i", { className: "tm-dot", style: at(c[3], c[4]) })), cities.map((c) => c.box)));
  }
  function draw() {
    const old = frames[now]; frames = steps(id, d); if (!frames.length) return down();
    box.hidden = false; const D = [...new Set(frames.map((k) => k.slice(0, 10)))], local = id !== "us"; row.classList.toggle("days", local); row.style.gridTemplateColumns = `repeat(${local ? D.length : frames.length}, 1fr)`;
    row.replaceChildren(...frames.map((k, i) => { const day = k.slice(0, 10), pair = frames.filter((x) => x.slice(0, 10) === day).length > 1; return el("button", { type: "button", style: local ? `grid-column:${D.indexOf(day) + 1};grid-row:${!pair ? "1 / span 2" : high(k) ? 2 : 1}` : "", onclick: () => { playing = false; show(i); run(); } }, top(k), el("small", {}, under(k))); }));
    play.hidden = frames.length < 2; show(Math.max(0, frames.indexOf(old))); run();
    foot.textContent = local && frames[0] !== "now" ? t.noNow : ""; foot.hidden = !foot.textContent; const credit = id === "us" ? t.whole : id === "pr" && frames[0] === "now" && d.source === "main" ? t.credit : ""; // Open-Meteo's license asks for its name: it goes inside the list
    const open = list.open, th = (s, scope) => el("th", { scope }, s); list.hidden = false;
    list.replaceChildren(el("summary", {}, t.list), el("div", { className: "tm-scroll", tabIndex: 0, role: "group", "aria-label": t.list }, el("table", {}, el("thead", {}, el("tr", {}, th(t.city, "col"), frames.map((k) => th(k === "now" ? t.now : `${top(k)} ${under(k)}`, "col")))), el("tbody", {}, d.places.filter((p) => !p.extra).sort((a, b) => a.name.localeCompare(b.name)).map((p) => el("tr", {}, th(p.code ? `${p.name}, ${p.code}` : p.name, "row"), frames.map((k) => el("td", {}, value(p, k) === undefined ? "–" : deg(value(p, k))))))))), credit && el("p", { className: "dim small", style: "margin-top:10px" }, credit)); list.open = open;
  }
  function down() { clearInterval(timer); frames = []; box.hidden = true; list.hidden = true; foot.textContent = t.down; foot.hidden = false; }
  async function start() {
    const mine = ++turn, words = () => { if (!tape.firstChild) tape.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h11.5v11H3zM14.5 10.5 21 7v10l-6.5-3.5z"/></svg>'; tape.setAttribute("aria-label", t.tape); map.setAttribute("aria-label", t.map(t.names[id])); pick.setAttribute("aria-label", t.title); row.setAttribute("aria-label", t.pick); pick.replaceChildren(...["rgv", "pr", "us"].map((v) => el("button", { type: "button", "aria-pressed": String(v === id), onclick: () => { if (v === id) return; clearInterval(timer); id = v; now = 0; frames = []; start(); pick.querySelector("[aria-pressed=true]")?.focus({ preventScroll: true }); } }, t.names[v]))); scale.replaceChildren(el("span", {}, deg(0)), el("i", { style: `background:linear-gradient(90deg,${Array.from({ length: 21 }, (_, i) => colorOf(i * 5))})` }), el("span", {}, deg(100))); };
    words(); if (!frames.length) { bar.textContent = t.loading; row.replaceChildren(); play.hidden = true; list.hidden = true; foot.textContent = ""; box.hidden = false; if (maps && data[id]) { d = data[id]; build(); } else map.replaceChildren(); }
    try { const got = await load(id); if (mine !== turn) return; if (d !== got || !map.querySelector("svg")) { d = got; build(); } draw(); } catch (e) { console.warn("Temperature map:", e); if (mine === turn && !frames.length) down(); }
  }
  /* What the map shows at this instant, for a video: the places as they sit on the screen, in parts of the map's width */
  function picture() {
    const R = map.getBoundingClientRect(), u = R.width || 1, at = (n) => { const r = n.getBoundingClientRect(); return [(r.left - R.left) / u, (r.top - R.top) / u, r.width / u, r.height / u]; }, px = (n) => parseFloat(getComputedStyle(n).fontSize) / u, m = maps[id], c0 = cities[0], A = row.getBoundingClientRect();
    return { id, size: [m.w, m.h], cold: box.dataset.kind === "low", now: frames[now] === "now", when: bar.textContent, title: `${t.title}: ${t.names[id]}`, source: id === "pr" && d.source === "main" ? "Open-Meteo, National Weather Service" : "National Weather Service", scale: [deg(0), deg(100)], shapes: shapes.map(([p]) => [p.getAttribute("d"), p.style.fill]), dots: id === "us" ? [] : m.cities.map((c) => [c[3], c[4]]),
      px: [px(c0.num), px(c0.box.lastChild)], cities: cities.map((c) => ({ num: c.num.textContent, box: at(c.num), name: c.box.lastChild.textContent, under: at(c.box.lastChild) })), steps: [...row.children].map((b, i) => { const r = b.getBoundingClientRect(); return { top: b.firstChild.textContent, under: b.lastChild.textContent, box: [(r.left - A.left) / A.width, (r.top - A.top) / A.width, r.width / A.width, r.height / A.width], on: i === now }; }) };
  }
  // For a saved loop: one step at a time, with no animation, and then back to how it was
  const loop = { get count() { return frames.length; }, now: () => now, at(i) { still = true; clearInterval(timer); show(i); return picture(); }, end(i) { still = false; if (i < frames.length) show(i); run(); } };
  return { node, loop, picture: () => (frames.length && !box.hidden && cities.length ? picture() : null), area: () => id, go(v) { if (v !== id) { clearInterval(timer); id = v; now = 0; frames = []; } }, start(words, unit, clock) { t = words; deg = unit; hour = clock; return start(); } };
}
