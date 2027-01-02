/* Save video: turns the loop on screen into an MP4 with Marcelo's brand, on the phone itself. Nothing is uploaded.
   The map is drawn at the size of the video, one frame at a time, and each one goes to the phone's own video encoder. */
import * as W from "./map.js";

const FPS = 30, SIZES = { tall: [1080, 1920], wide: [1920, 1080] }, pause = (ms) => new Promise((r) => setTimeout(r, ms));
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42001f"];
async function settings(w, h) {
  if (!("VideoEncoder" in window)) return null;
  for (const codec of CODECS) { const c = { codec, width: w, height: h, bitrate: 9e6, framerate: FPS }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* the next one */ } }
  return null;
}
export const canFilm = async () => !!(await settings(...SIZES.tall));

/* How long each frame stays, in video frames: the last one longer, and the loop again until it lasts about 9 seconds */
export function timing(n, hold) { const each = Math.max(3, Math.round(Math.min(hold, 16 / n) * FPS)), last = Math.max(each, Math.round(1.8 * FPS)), once = each * (n - 1) + last; return { each, last, loops: n < 2 ? 3 : Math.min(3, Math.max(1, Math.ceil((9 * FPS) / once))) }; }

const face = (weight, px) => `${weight} ${px}px "Inter Display", system-ui, sans-serif`;
function text(g, words, x, y, weight, px, color = "#fff", room = 0) { // smaller when it doesn't fit
  g.font = face(weight, px); if (room) { const w = g.measureText(words).width; if (w > room) g.font = face(weight, Math.floor((px * room) / w)); }
  g.lineWidth = px / 7; g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,.75)"; g.strokeText(words, x, y); g.fillStyle = color; g.fillText(words, x, y);
}
function shadeOf(g, y0, y1, w, dark = 0.93, hold = 0.8) { const s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, `rgba(5,5,5,${dark})`); s.addColorStop(0.72, `rgba(5,5,5,${dark * hold})`); s.addColorStop(1, "rgba(5,5,5,0)"); g.fillStyle = s; g.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); }
function brand(g, logo, x, y, size) { // the red M and the name
  g.save(); g.beginPath(); g.roundRect(x, y, size, size, size * 0.22); g.clip(); g.drawImage(logo, x, y, size, size); g.restore();
  const h = size * 0.56, bx = x + size * 1.28, by = y + (size - h) / 2; g.fillStyle = "#ff3333"; for (let k = 0; k < 3; k++) { g.beginPath(); const a = bx + k * h * 0.27; g.moveTo(a + h * 0.2, by); g.lineTo(a + h * 0.36, by); g.lineTo(a + h * 0.16, by + h); g.lineTo(a, by + h); g.fill(); }
  g.textBaseline = "middle"; text(g, "MarceloWXTV", bx + h * 1.1, y + size * 0.53, 800, size * 0.74); g.textBaseline = "alphabetic";
}
/* The color key under the map in the app, drawn again for the video */
function key(g, box, x, y, w, px) {
  const strip = box.querySelector("canvas"), ends = [...box.querySelectorAll(".ends span")].map((s) => s.textContent);
  if (strip) {
    g.save(); g.beginPath(); g.roundRect(x, y, w, px * 0.75, px * 0.3); g.clip(); g.drawImage(strip, x, y, w, px * 0.75); g.restore();
    g.font = face(700, px); const wide = ends.map((e) => g.measureText(e).width), gap = (w - wide.reduce((a, b) => a + b, 0)) / Math.max(1, ends.length - 1); let at = x; ends.forEach((e, i) => { text(g, e, at, y + px * 1.95, 700, px); at += wide[i] + gap; });
    return px * 2.2;
  }
  let at = x, line = y + px; const spans = [...box.querySelectorAll(".kinds span")];
  for (const s of spans) {
    const i = s.querySelector("i"), b = s.querySelector("b"), words = b ? s.textContent.replace(b.textContent, "").trim() : s.textContent.trim(); g.font = face(700, px);
    const mark = b ? g.measureText(b.textContent).width : px * (i?.classList.contains("line") ? 1.4 : 0.85), all = mark + px * 0.4 + g.measureText(words).width; if (at > x && at + all > x + w) { at = x; line += px * 1.45; }
    if (b) text(g, b.textContent, at, line, 700, px, b.style.color);
    else { const c = i.style.background || "#fff", mix = /gradient/.test(c), h = i.classList.contains("line") ? px * 0.24 : px * 0.85, top = line - px * 0.36 - h / 2; g.fillStyle = mix ? W.FRONTS.cold : c; g.beginPath(); g.roundRect(at, top, mark, h, i.classList.contains("round") ? h / 2 : px * 0.12); g.fill(); if (mix) { g.fillStyle = W.FRONTS.warm; g.fillRect(at + mark / 2, top, mark / 2, h); } }
    text(g, words, at + mark + px * 0.4, line, 700, px); at += all + px * 0.9;
  }
  return spans.length ? line - y + px * 0.4 : 0;
}
function badge(g, words, x, y, px) { if (!words) return 0; g.font = face(800, px); const w = g.measureText(words.toUpperCase()).width + px * 0.9; g.fillStyle = "#b30000"; g.beginPath(); g.roundRect(x, y - px * 1.02, w, px * 1.36, px * 0.24); g.fill(); g.fillStyle = "#fff"; g.fillText(words.toUpperCase(), x + px * 0.45, y); return w + px * 0.5; }
/* Everything over the map. On the tall one it stays below and above what Instagram and TikTok put on top of a video */
function dress(g, [w, h], shape, s, logo, done) {
  if (shape === "tall") {
    const names = s.box?.querySelector(".kinds"); // the surface map's key is words, so it needs a darker header to be read over the station numbers
    if (names) shadeOf(g, 0, 680, w, 0.97, 0.97); else shadeOf(g, 0, 560, w);
    shadeOf(g, h, h - 330, w); brand(g, logo, 60, 108, 96);
    text(g, s.title, 60, 286, 800, 60, "#fff", w - 120); const b = badge(g, s.badge, 60, 352, 34); text(g, s.time, 60 + b, 354, 700, 46, "#fff", w - 120 - b);
    let y = 378; if (s.under) { text(g, s.under, 60, 398, 700, 31, "#e2e2e8", w - 120); y = 424; } key(g, s.box, 60, y, w - 120, 29);
    g.textAlign = "center"; text(g, "@MarceloWXTV  ·  marcelowx.com", w / 2, h - (s.credit ? 148 : 124), 800, 46, "#fff", w - 120); text(g, s.credit, w / 2, h - 98, 700, 26, "#d8d8de", w - 120); g.textAlign = "left";
  } else {
    shadeOf(g, 0, 270, w); if (s.box?.querySelector(".kinds")) shadeOf(g, h, h - 250, w, 0.97, 0.97); else shadeOf(g, h, h - 210, w); brand(g, logo, 56, 44, 84);
    text(g, s.title, 56, 196, 800, 52, "#fff", 1000); g.textAlign = "right"; text(g, s.time, w - 56, 104, 700, 48, "#fff", 860); if (s.under) text(g, s.under, w - 56, 148, 700, 29, "#e2e2e8", 860); g.textAlign = "left";
    if (s.badge) { g.font = face(800, 34); badge(g, s.badge, w - 56 - g.measureText(s.badge.toUpperCase()).width - 31, 200, 34); }
    key(g, s.box, 56, h - 116, 900, 27); g.textAlign = "right"; text(g, "@MarceloWXTV  ·  marcelowx.com", w - 56, h - (s.credit ? 88 : 66), 800, 42, "#fff", 860); text(g, s.credit, w - 56, h - 48, 700, 25, "#d8d8de", 860); g.textAlign = "left";
  }
  if (done === null) return; // a live recording has no loop to measure
  g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, h - 12, w, 12); g.fillStyle = "#ff3333"; g.fillRect(0, h - 12, w * done, 12); // how far along the loop
}
/* The card of a tapped warning, flood report or storm track, drawn in the live video while it is open in the app */
function fold(g, words, w) { const out = []; let line = ""; for (const x of words.split(/\s+/)) { const next = line ? line + " " + x : x; if (line && g.measureText(next).width > w) { out.push(line); line = x; } else line = next; } if (line) out.push(line); return out; }
function card(g, [w, h], shape, k) {
  const tall = shape === "tall", W0 = tall ? w - 96 : 760, X = tall ? 48 : w - 56 - W0, pad = 34, room = W0 - pad * 2, todo = []; let y = pad;
  const put = (words, weight, px, color, x = 0, most = room) => todo.push([words, weight, px, color, x, y + px * 0.8, most]), wrap = (words, weight, px, color, most) => { g.font = face(weight, px); let l = fold(g, words, room); if (l.length > most) { l = l.slice(0, most); l[most - 1] = l[most - 1].replace(/.{2}$/, "") + "…"; } for (const x of l) { put(x, weight, px, color); y += px * 1.26; } };
  wrap(k.title, 800, 52, "#fff", 2); y += 4; if (k.lead) { wrap(k.lead, 700, 36, k.color === "#0b6fd6" ? "#8cc4ff" : k.color, 2); y += 8; } if (k.head) { wrap(k.head, 700, 29, "#b9b9c2", 2); y += 6; }
  if (k.items?.length) { const cols = 3, cw = room / cols, px = 33; k.items.forEach((n, i) => { put(n, 700, px, "#fff", (i % cols) * cw, cw - 14); if (i % cols === cols - 1 || i === k.items.length - 1) y += px * 1.4; }); if (k.more) { put(k.more, 700, 29, "#b9b9c2"); y += 40; } }
  for (const [a, b] of (k.rows || []).slice(0, 6)) { put(a, 700, 33, "#fff", 0, room * 0.52); put(b, 700, 33, "#d8d8de", room * 0.55, room * 0.45); y += 45; }
  if (k.body) { wrap(k.body, 600, 32, "#fff", 6); } if (k.foot) { y += 10; wrap(k.foot, 800, 31, "#ffdc1a", 2); }
  const H = y + pad - 12, Y = tall ? h - 214 - H : Math.max(226, (h - H) / 2);
  g.fillStyle = "rgba(12,12,16,.93)"; g.beginPath(); g.roundRect(X, Y, W0, H, 28); g.fill(); g.save(); g.clip(); g.fillStyle = k.color; g.fillRect(X, Y, 12, H); g.restore();
  for (const [words, weight, px, color, x, at, most] of todo) { g.font = face(weight, px); const n = g.measureText(words).width; if (n > most) g.font = face(weight, Math.floor((px * most) / n)); g.fillStyle = color; g.fillText(words, X + pad + x, Y + at); }
}
/* The temperature maps (temps.js), drawn at the size of the video. "was" remembers the colors, so they fade as in the app */
const paths = new Map(), rgb = (s) => (/\d/.test(s) ? s.match(/[\d.]+/g).slice(0, 3).map(Number) : [35, 40, 45]);
function chart(g, [w, h], shape, p, was, now) {
  const tall = shape === "tall", k = Math.min((tall ? w - 100 : 1180) / p.size[0], (tall ? 900 : 640) / p.size[1]), W1 = p.size[0] * k, H1 = p.size[1] * k, X = (w - W1) / 2, Y = tall ? 880 - H1 / 2 : 212 + (640 - H1) / 2, tint = p.cold ? "24,78,138" : "179,0,0";
  g.fillStyle = "#07090b"; g.fillRect(0, 0, w, h); const glow = g.createRadialGradient(w / 2, Y + H1 / 2, 0, w / 2, Y + H1 / 2, W1 * 0.62); glow.addColorStop(0, `rgba(${tint},.42)`); glow.addColorStop(1, `rgba(${tint},0)`); g.fillStyle = glow; g.fillRect(0, 0, w, h);
  if (was.id !== p.id) { was.id = p.id; was.c = p.shapes.map(([, f]) => ({ a: rgb(f), b: rgb(f), f, t: -9e9 })); }
  const mix = (c) => { const u = Math.min(1, (now - c.t) / 1500), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; return c.a.map((v, i) => v + (c.b[i] - v) * e); };
  g.save(); g.translate(X, Y); g.scale(k, k); g.lineJoin = "round"; const P = p.shapes.map(([d]) => { if (!paths.has(d)) paths.set(d, new Path2D(d)); return paths.get(d); });
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 5 / k; P.forEach((x) => g.stroke(x)); // the light edge around the land
  P.forEach((x, i) => { const c = was.c[i], f = p.shapes[i][1]; if (f !== c.f) { c.a = mix(c); c.b = rgb(f); c.f = f; c.t = now; } g.fillStyle = `rgb(${mix(c).map(Math.round)})`; g.fill(x); });
  g.strokeStyle = "rgba(7,9,11,.8)"; g.lineWidth = 1.3; P.forEach((x) => g.stroke(x)); g.restore();
  for (const [x, y] of p.dots) for (const [r, color] of [[11, "#07090b"], [7.5, "#fff"]]) { g.beginPath(); g.arc(X + (x / 100) * W1, Y + (y / 100) * H1, r, 0, 7); g.fillStyle = color; g.fill(); }
  g.textAlign = "center"; g.textBaseline = "middle"; const [big, small] = p.px.map((x) => x * W1);
  for (const c of p.cities) {
    const [x, y, a, b] = c.box.map((v) => v * W1); g.beginPath(); g.roundRect(X + x, Y + y, a, b, b * 0.28); g.fillStyle = "rgba(5,5,5,.92)"; g.fill(); g.lineWidth = Math.max(3, b * 0.075); g.strokeStyle = "#fff"; g.stroke(); g.font = face(800, big); g.fillStyle = "#fff"; g.fillText(c.num, X + x + a / 2, Y + y + b * 0.54);
    const [q, r, s, t] = c.under.map((v) => v * W1); text(g, c.name, X + q + s / 2, Y + r + t / 2, 700, small);
  }
  if (tall && p.steps.length > 1) { // the days, with the one on screen marked
    const S = w - 160, H = Math.max(...p.steps.map((s) => s.box[1] + s.box[3])), z = Math.min(1, 200 / (H * S));
    for (const s of p.steps) {
      const [x, y, a, b] = s.box.map((v) => v * S), T = 1385 + y * z, B = b * z, px = Math.min(31, a / 4.9), mid = 80 + x + a / 2; g.beginPath(); g.roundRect(80 + x, T, a, B, 16); g.fillStyle = s.on ? `rgb(${tint})` : "#15191d"; g.fill(); g.lineWidth = 2.5; g.strokeStyle = s.on ? "#fff" : "rgba(255,255,255,.22)"; g.stroke();
      g.fillStyle = "#fff"; g.font = face(700, px); g.fillText(s.top, mid, T + B / 2 - px * 0.52); g.font = face(700, px * 0.84); g.fillStyle = s.on ? "#fff" : "#cfcfcf"; g.fillText(s.under, mid, T + B / 2 + px * 0.62);
    }
  }
  g.textAlign = "left"; g.textBaseline = "alphabetic";
}
const stage = () => document.getElementById("map");
async function settled(limit, alive) { const end = Date.now() + limit; do { await pause(40); W.map.triggerRepaint(); } while (alive() && Date.now() < end && !W.map.areTilesLoaded()); }
const shot = (g, w, h) => new Promise((ok, no) => { const late = setTimeout(() => no(Error("the map did not draw")), 6000); W.map.once("render", () => { clearTimeout(late); g.fillStyle = "#070b12"; g.fillRect(0, 0, w, h); g.drawImage(W.map.getCanvas(), 0, 0, w, h); ok(); }); W.map.triggerRepaint(); }); // read right after it is drawn, before the browser clears it

async function pen() { const logo = new Image(); logo.src = "/img/icon-192.png"; const [m] = await Promise.all([import("./lib/mp4-muxer.js"), logo.decode(), document.fonts.load(face(800, 40)), document.fonts.load(face(700, 40))]); return { ...m, logo }; }
/* The loop of the temperature maps. loop: { count, now(), at(i) -> picture, end(i) } from temps.js. Every step stays 3 seconds: the colors fade and the numbers count, by the video's own clock */
export async function filmHeat(shape, { loop, says, tell, alive }) {
  const size = SIZES[shape], [w, h] = size, setup = await settings(w, h); if (!setup) throw Error("no encoder"); const { Muxer, ArrayBufferTarget, logo } = await pen(), n = loop.count, was = loop.now(); if (!n) throw Error("nothing to film"); if (!alive()) return null;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { alpha: false }), target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: "avc", width: w, height: h, frameRate: FPS }, fastStart: "in-memory" }); let wrong = null, count = 0, before = null; const fade = {};
  const encoder = new VideoEncoder({ output: (chunk, meta) => mux.addVideoChunk(chunk, meta), error: (e) => { wrong = e; } }); encoder.configure(setup); const each = 3 * FPS, extra = FPS, all = n * each + extra;
  try {
    for (let i = 0; i < n; i++) {
      const p = loop.at(i), s = says(), to = p.cities.map((x) => parseInt(x.num, 10)), from = before || to;
      for (let f = 0; f < each + (i === n - 1 ? extra : 0); f++) {
        if (!alive()) return null; if (wrong) throw wrong; const u = Math.min(1, f / (0.7 * FPS)), e = 1 - (1 - u) ** 3;
        chart(g, size, shape, { ...p, cities: p.cities.map((x, k) => ({ ...x, num: Number.isFinite(to[k]) && Number.isFinite(from[k]) ? Math.round(from[k] + (to[k] - from[k]) * e) + "°" : x.num })) }, fade, (count * 1e3) / FPS); dress(g, size, shape, s, logo, (count + 1) / all);
        const v = new VideoFrame(c, { timestamp: Math.round((count * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(v, { keyFrame: count % 60 === 0 }); v.close(); count++;
        if (count % 6 === 0) { tell(Math.min(0.99, count / all)); await pause(0); } while (encoder.encodeQueueSize > 5 && alive() && !wrong) await pause(4);
      }
      before = to;
    }
    await encoder.flush(); if (wrong) throw wrong; mux.finalize(); return new Blob([target.buffer], { type: "video/mp4" });
  } finally { if (encoder.state !== "closed") encoder.close(); loop.end(was); }
}

/* shape: tall or wide. says(): what is written on the frame now. tell(0..1). alive(): false stops it. -> a Blob, or null when stopped */
export async function film(shape, { says, tell, alive }) {
  const { map, view } = W, size = SIZES[shape], [w, h] = size, setup = await settings(w, h); if (!setup) throw Error("no encoder");
  const [{ Muxer, ArrayBufferTarget }] = await Promise.all([import("./lib/mp4-muxer.js"), document.fonts.load(face(800, 40)), document.fonts.load(face(700, 40))]);
  const logo = new Image(); logo.src = "/img/icon-192.png"; await logo.decode();
  for (let n = -1, k = 0; alive() && k < 12 && (n !== W.frames().length || n < 1); k++) { n = W.frames().length; await pause(700); } // the loop may still be filling
  const list = W.frames().slice(); if (!alive()) return null; if (!list.length) throw Error("nothing to film");
  const box = stage(), was = { css: box.style.cssText, center: map.getCenter(), zoom: map.getZoom(), ratio: map.getPixelRatio(), playing: view.playing, awake: view.awake, frame: list[view.i] }, near = Math.min(box.clientWidth, box.clientHeight);
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { alpha: false }); let encoder, wrong = null;
  try {
    view.playing = false; view.awake = false; W.run(); // nothing else moves the map or brings new pictures meanwhile
    box.style.cssText = `position:absolute;inset:0 auto auto 0;width:${w / 2}px;height:${h / 2}px`; map.setPixelRatio(2); map.resize(); map.jumpTo({ center: was.center, zoom: was.zoom + Math.log2(540 / near) }); // the same part of the map, larger
    const target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: "avc", width: w, height: h, frameRate: FPS }, fastStart: "in-memory" });
    encoder = new VideoEncoder({ output: (chunk, meta) => mux.addVideoChunk(chunk, meta), error: (e) => { wrong = e; } }); encoder.configure(setup);
    const hold = view.mode === "storm" ? 1.5 : view.mode === "site" ? 0.43 : 0.52, { each, last, loops } = timing(list.length, hold), all = loops * (each * (list.length - 1) + last); let count = 0;
    await settled(12e3, alive); await pause(500);
    for (let k = 0; k < loops; k++) for (const [i, f] of list.entries()) {
      const at = W.frames().indexOf(f); if (at < 0) continue; W.show(at); await settled(k ? 1500 : 7000, alive); if (!alive()) return null; if (wrong) throw wrong;
      await shot(g, w, h); dress(g, size, shape, says(), logo, list.length < 2 ? 1 : (i + 1) / list.length);
      for (let n = i === list.length - 1 ? last : each; n > 0; n--) {
        const v = new VideoFrame(c, { timestamp: Math.round((count * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(v, { keyFrame: count % 60 === 0 }); v.close(); count++;
        while (encoder.encodeQueueSize > 5 && alive() && !wrong) await pause(4);
      }
      tell(Math.min(0.99, count / all));
    }
    await encoder.flush(); if (wrong) throw wrong; if (!count) throw Error("nothing filmed"); mux.finalize(); return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (encoder && encoder.state !== "closed") encoder.close();
    box.style.cssText = was.css; map.setPixelRatio(was.ratio); map.resize(); map.jumpTo({ center: was.center, zoom: was.zoom });
    view.awake = was.awake; view.playing = was.playing; const back = W.frames().indexOf(was.frame); if (back >= 0) W.show(back); W.run();
  }
}

/* Live: records the map as it is moved, zoomed and played, up to `most` seconds. Only the map and the brand, never the buttons or the location dot.
   says(): as above. tell(seconds). scene(), asked at every frame: nothing (undefined) while the map is on screen, the temperature maps' picture while they are, or null while that picture isn't ready (the last frame stays). So one video can go from map to map. voice: the open microphone (voice.js), or nothing. -> { stop(), done: a promise of the Blob, or null when nothing was recorded, voiced(): whether a voice was heard } */
export async function live({ says, tell, scene, voice, most = 90 }) {
  const was = {}, box = scene && scene() !== undefined ? document.documentElement : stage(), shape = box.clientWidth > box.clientHeight ? "wide" : "tall", size = SIZES[shape], [w, h] = size, setup = await settings(w, h); if (!setup) throw Error("no encoder");
  const [{ Muxer, ArrayBufferTarget }] = await Promise.all([import("./lib/mp4-muxer.js"), document.fonts.load(face(800, 40)), document.fonts.load(face(700, 40))]);
  const logo = new Image(); logo.src = "/img/icon-192.png"; await logo.decode();
  const sheet = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }, c = sheet(), g = c.getContext("2d", { alpha: false }), over = sheet(), o = over.getContext("2d");
  const shots = []; // joined with the voice at the end, so a problem with the sound never costs the video
  let voiced = false, notes = [], wrong = null, on = true, due = false, t0 = 0, last = -1, count = 0, keyed = -9e9, wrote = "", looked = -9e9, tick = 0, end; const done = new Promise((ok) => { end = ok; });
  const encoder = new VideoEncoder({ output: (chunk, meta) => shots.push([chunk, meta]), error: (e) => { wrong = e; stop(); } }); encoder.configure({ ...setup, bitrate: 7e6, latencyMode: "realtime" });
  const words = (now) => { // the writing is drawn again only when it changes
    if (now - looked < 120) return; looked = now; const s = says(), id = [s.title, s.time, s.under, s.badge, s.credit, s.box.textContent, s.box.childElementCount, JSON.stringify(s.card)].join("|"); if (id === wrote) return; wrote = id; o.clearRect(0, 0, w, h); dress(o, size, shape, s, logo, null); if (s.card) card(o, size, shape, s.card);
  };
  const drawn = (p) => { // p: the temperature picture, or nothing for the map, which is read right after it is drawn, before the browser clears it
    if (!on || !due) return; const now = performance.now(), m = p === undefined && W.map?.getCanvas(); if (p === null ? !count : p === undefined && !m) return; // nothing to show yet
    due = false; if (encoder.encodeQueueSize > 3) return; // the phone is busy: this frame is skipped, the time stays right
    if (p || m) { // a picture that isn't ready leaves the last frame as it is, with its writing
      words(now); if (p) chart(g, size, shape, p, was, now); else { const k = Math.min(m.width / w, m.height / h), a = w * k, b = h * k; g.drawImage(m, (m.width - a) / 2, (m.height - b) / 2, a, b, 0, 0, w, h); }
      g.drawImage(over, 0, 0);
    }
    if (!count) { t0 = now; voice?.start(); } const t = Math.max(last + 1, Math.round((now - t0) * 1e3)); last = t; count++;
    const v = new VideoFrame(c, { timestamp: t, duration: Math.round(1e6 / FPS) }), key = now - keyed > 2000; if (key) keyed = now; encoder.encode(v, { keyFrame: key }); v.close();
    tell((now - t0) / 1e3); if (now - t0 > most * 1e3) stop();
  };
  const paint = () => { if (!scene || scene() === undefined) drawn(); }; // the map drew itself: it goes in the video only while it is the one on screen
  let before = 0; const step = (now) => { if (!on) return; if (now - before > 1e3 / FPS - 5) { before = now; due = true; const p = scene ? scene() : undefined; if (p !== undefined || !W.map) drawn(p); else W.map.triggerRepaint(); } tick = requestAnimationFrame(step); };
  const hidden = () => document.hidden && stop(); // leaving the app ends it and keeps what there is
  async function stop() {
    if (!on) return; on = false; const sound = count ? voice?.stop() : null; cancelAnimationFrame(tick); W.map?.off("render", paint); document.removeEventListener("visibilitychange", hidden);
    try { if (encoder.state === "configured") await encoder.flush(); if (encoder.state !== "closed") encoder.close(); if (wrong && count < 15) throw wrong; const said = await sound; if (count < 5) return end(null);
      const join = (sound) => { const target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: "avc", width: w, height: h, frameRate: FPS }, ...(sound && { audio: { codec: sound.name, numberOfChannels: 1, sampleRate: sound.rate }, firstTimestampBehavior: "offset" }), fastStart: "in-memory" }); for (const [k, m] of shots) mux.addVideoChunk(k, m); if (sound) for (const [k, m, at] of sound.chunks) mux.addAudioChunk(k, m, at); mux.finalize(); return target; };
      let target; if (said?.chunks.length) try { target = join(said); voiced = said.heard; } catch (e) { console.warn("Voice:", e); said.notes.push(`join ${e.message}`.slice(0, 80)); } target ||= join(null); notes = said?.notes || []; end(new Blob([target.buffer], { type: "video/mp4" })); } catch (e) { console.warn("Live video:", e); voice?.close(); end(null); }
  }
  W.map?.on("render", paint); document.addEventListener("visibilitychange", hidden); tick = requestAnimationFrame(step);
  return { stop, done, voiced: () => voiced, notes: () => notes };
}
