/* "Rain near me" and "lightning distance": the arithmetic only, no pictures and no screen, so it can be tested by itself.
   Rain: three radar pictures (about 20, 10 and 0 minutes old) show how the rain is moving. The newest one is then slid forward
   for 40 minutes over one place: on real radar (Dec 25, 2026) that beat 'it stays as it is' up to then, and at an hour it didn't. It can't know about storms that form or fall apart meanwhile, so the app says "about". */
export const N = 256, KM = 1; // each picture is 256 by 256 points of 1 km, with the place in the middle
export const WET = 20; // dBZ. Weaker echoes often don't reach the ground
export const AHEAD = 40; // minutes
const H = N / 2, CELL = 2;
function coarse(f) { // 2 km cells; only what may be rain counts
  const out = new Float32Array(H * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += Math.max(0, Math.min(50, f[(y * 2 + b) * N + x * 2 + a]) - 15); out[y * H + x] = s / 4; }
  return out;
}
function match(a, b, dx, dy) { // how alike they are with a moved by dx, dy cells
  let ab = 0, aa = 0, bb = 0;
  for (let y = Math.max(0, -dy), end = Math.min(H, H - dy); y < end; y++) for (let x = Math.max(0, -dx), stop = Math.min(H, H - dx); x < stop; x++) { const p = a[y * H + x], q = b[(y + dy) * H + x + dx]; ab += p * q; aa += p * p; bb += q * q; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}
export function motion(frames) { // [{t, dbz}], oldest first -> km per minute, x to the east and y to the south; null = can't tell
  const last = frames.at(-1), c = coarse(last.dbz), first = frames[0], min = (last.t - first.t) / 6e4;
  if (!(min >= 8) || c.reduce((n, v) => n + (v > 3), 0) < 30) return null;
  const a = coarse(first.dbz), mid = frames.length > 2 ? frames[1] : null, m = mid && coarse(mid.dbz), part = mid ? (last.t - mid.t) / (last.t - first.t) : 0, R = Math.min(30, Math.ceil((min * 1.9) / CELL)), S = 2 * R + 1, score = new Float32Array(S * S).fill(-1);
  let best = -1, at = [0, 0];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dy * dy > R * R) continue;
    const s = match(a, c, dx, dy); score[(dy + R) * S + dx + R] = s; if (s > best) { best = s; at = [dx, dy]; }
  }
  if (m) { // the middle picture settles it between the places that match almost as well
    let top = -1; const good = best;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const s = score[(dy + R) * S + dx + R]; if (s < good - 0.08) continue; const both = s + match(m, c, Math.round(dx * part), Math.round(dy * part)) * 0.6; if (both > top) { top = both; at = [dx, dy]; } }
    best = score[(at[1] + R) * S + at[0] + R];
  }
  if (best < 0.45) return null;
  const s = (x, y) => (Math.abs(x) > R || Math.abs(y) > R ? -1 : score[(y + R) * S + x + R]), peak = (l, o, r) => (l < 0 || r < 0 || l + r - 2 * o >= -1e-6 ? 0 : Math.max(-0.5, Math.min(0.5, (l - r) / (2 * (l + r - 2 * o)))));
  const [x, y] = at, k = CELL / min;
  return { x: (x + peak(s(x - 1, y), best, s(x + 1, y))) * k, y: (y + peak(s(x, y - 1), best, s(x, y + 1))) * k, sure: best };
}
export function wetness(f, x, y, r) { // the share of points with rain within r km, and how strong it is there
  let n = 0, wet = 0, sum = 0; const R = Math.ceil(r);
  for (let j = Math.floor(y) - R; j <= y + R; j++) for (let i = Math.floor(x) - R; i <= x + R; i++) {
    if ((i - x) ** 2 + (j - y) ** 2 > r * r || i < 0 || j < 0 || i >= N || j >= N) continue;
    n++; const z = f[j * N + i]; if (z >= WET) { wet++; sum += z; }
  }
  return n ? { share: wet / n, dbz: wet ? sum / wet : 0 } : null;
}
export function rain(frames, now) { // -> { state: "now"|"soon"|"none"|"near"|"clear", start, end, dbz, km, toward }
  const last = frames.at(-1), f = last.dbz, v = motion(frames), old = (now - last.t) / 6e4, c = N / 2, out = { t: last.t, moving: !!v };
  let near = Infinity, side = 0;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const p = j * N + i; if (f[p] < WET || f[p - 1] < WET || f[p + 1] < WET || f[p - N] < WET || f[p + N] < WET) continue; const d = Math.hypot(i - c, j - c); if (d < near) { near = d; side = Math.atan2(i - c, c - j); } } // a lone point isn't rain
  Object.assign(out, { km: near, bearing: ((side * 180) / Math.PI + 360) % 360 });
  if (!v) { const w = wetness(f, c, c, 2); return w.share > 0.4 ? { ...out, state: "now", dbz: w.dbz } : { ...out, state: near < 80 ? "near" : "clear" }; }
  const line = [];
  for (let m = 0; m <= AHEAD; m += 2) { const k = m + old, w = wetness(f, c - (v.x * k) / KM, c - (v.y * k) / KM, 2 + 0.09 * k); if (!w) break; line.push({ m, ...w, on: w.share > 0.4 }); }
  for (let i = 1; i < line.length - 1; i++) if (line[i].on !== line[i - 1].on && line[i].on !== line[i + 1].on) line[i].on = line[i - 1].on; // two minutes alone don't count
  const i = line.findIndex((p) => p.on);
  if (i < 0) return { ...out, state: near < 80 ? "near" : "clear", until: line.at(-1)?.m ?? 0 };
  const j = line.findIndex((p, k) => k > i && !p.on), wet = line.slice(i, j < 0 ? undefined : j);
  return { ...out, state: i === 0 ? "now" : "soon", start: line[i].m, end: j < 0 ? null : line[j].m, dbz: Math.max(...wet.map((p) => p.dbz)) };
}

/* Lightning. pieces: the answers of /api/flashes/, each { from, files, all: [[lon*100, lat*100, seconds]] }. The satellite can be off by a few miles */
export function strikes(pieces, [lon, lat], now) {
  const have = pieces.filter((p) => p && p.files); if (!have.length) return null;
  const upTo = Math.max(...have.map((p) => Date.parse(p.from) + p.files * 20e3)); if (now - upTo > 12 * 60e3) return null; // too old to say anything
  const k = Math.cos((lat * Math.PI) / 180), all = [];
  for (const p of have) for (const [x, y, s] of p.all) { const e = (x / 100 - lon) * k * 111.2, n = (y / 100 - lat) * 111.2, d = Math.hypot(e, n), t = Date.parse(p.from) + s * 1e3; if (d < 81 && now - t < 30 * 60e3) all.push({ miles: d / 1.609, bearing: ((Math.atan2(e, n) * 180) / Math.PI + 360) % 360, t }); }
  const close = all.filter((a) => a.miles <= 10), fresh = all.filter((a) => now - a.t < 15 * 60e3), least = (l) => l.reduce((a, b) => (!a || b.miles < a.miles ? b : a), null);
  if (close.length) return { state: "danger", ...least(close), last: Math.max(...close.map((a) => a.t)) };
  return fresh.length ? { state: "far", ...least(fresh) } : { state: "none" };
}

/* My day. hours: [{ t, temp, dew, rh, wind, pop, thunder, day }] of the National Weather Service, one place, the hours to be awake */
export function feels(T, rh, w) {
  if (T >= 80 && rh >= 40) return Math.max(T, -42.379 + 2.04901523 * T + 10.14333127 * rh - 0.22475541 * T * rh - 6.83783e-3 * T * T - 5.481717e-2 * rh * rh + 1.22874e-3 * T * T * rh + 8.5282e-4 * T * rh * rh - 1.99e-6 * T * T * rh * rh);
  if (T <= 50 && w > 3) return Math.min(T, 35.74 + 0.6215 * T - 35.75 * w ** 0.16 + 0.4275 * T * w ** 0.16);
  return T;
}
export function plan(hours) {
  const H = hours.map((h) => ({ ...h, feels: feels(h.temp, h.rh ?? 50, h.wind) })), lo = Math.min(...H.map((h) => h.feels)), hi = Math.max(...H.map((h) => h.feels));
  const ok = (h) => h.day && !h.thunder && h.pop < 35 && h.feels >= 50 && h.feels < 95 && h.wind < 23, cost = (h) => Math.abs(h.feels - 73) + h.pop * 0.4 + Math.max(0, h.wind - 10) * 1.2;
  let best = null;
  for (let i = 0; i < H.length; i++) for (let n = 2; n <= 4 && i + n <= H.length; n++) { const w = H.slice(i, i + n); if (!w.every(ok)) break; const c = w.reduce((s, h) => s + cost(h), 0) / n - n * 1.5; if (!best || c < best.c) best = { c, from: w[0].t, to: w.at(-1).t + 36e5 }; }
  const wet = H.filter((h) => h.pop >= 40), storm = H.filter((h) => h.thunder && h.pop >= 15);
  return { lo, hi, best, wet: wet.length ? { from: wet[0].t, to: wet.at(-1).t + 36e5, pop: Math.max(...wet.map((h) => h.pop)) } : null, pop: Math.max(...H.map((h) => h.pop)), storm: storm.length ? { from: storm[0].t } : null, wind: Math.max(...H.map((h) => h.wind)), freeze: Math.min(...H.map((h) => h.temp)) <= 32 };
}
