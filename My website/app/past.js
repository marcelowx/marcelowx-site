/* Older radar scans, read from NOAA's own files (NEXRAD Level III) and laid on the map. No page or network here. It runs in past-worker.js */

/* bzip2 */
export function bunzip(b) {
  let p = 0, bit = 0; const bits = (n) => { let v = 0; while (n > 0) { const k = Math.min(n, 8 - bit); v = v * 2 ** k + ((b[p] >> (8 - bit - k)) & ((1 << k) - 1)); bit += k; if (bit === 8) { bit = 0; p++; } n -= k; } return v; };
  if (bits(24) !== 0x425a68) throw Error("not bzip2"); const size = (bits(8) - 48) * 1e5, out = []; let total = 0; const tt = new Uint32Array(size);
  for (;;) {
    const magic = bits(48); bits(32); if (magic === 0x177245385090) break; if (magic !== 0x314159265359) throw Error("bad block"); bits(1);
    const start = bits(24), used = bits(16), sym = []; for (let i = 0; i < 16; i++) if (used & (0x8000 >> i)) { const m = bits(16); for (let j = 0; j < 16; j++) if (m & (0x8000 >> j)) sym.push(i * 16 + j); }
    const groups = bits(3), n = bits(15), order = [...Array(groups).keys()], sel = new Uint8Array(n); for (let i = 0; i < n; i++) { let j = 0; while (bits(1)) j++; const g = order.splice(j, 1)[0]; order.unshift(g); sel[i] = g; }
    const alpha = sym.length + 2, tables = [];
    for (let g = 0; g < groups; g++) { const len = []; let l = bits(5); for (let i = 0; i < alpha; i++) { while (bits(1)) l += bits(1) ? -1 : 1; len.push(l); } const count = new Int32Array(22), first = new Int32Array(22), at = new Int32Array(22), perm = []; for (const x of len) count[x]++; for (let x = 1; x <= 20; x++) for (let i = 0; i < alpha; i++) if (len[i] === x) perm.push(i); let c = 0, k = 0; for (let x = 1; x <= 20; x++) { first[x] = c; at[x] = k; c = (c + count[x]) << 1; k += count[x]; } tables.push({ count, first, at, perm }); }
    const freq = new Uint32Array(256), mtf = Uint8Array.from(sym); let len = 0, run = 0, step = 1, g = -1, left = 0, T = null; const end = alpha - 1;
    for (;;) {
      if (!left) { T = tables[sel[++g]]; left = 50; } left--; let c = 0, x = 0, s = -1; do { c = (c << 1) | ((b[p] >> (7 - bit)) & 1); if (++bit === 8) { bit = 0; p++; } x++; const d = c - T.first[x]; if (d < T.count[x]) { s = T.perm[T.at[x] + d]; break; } } while (x < 20); if (s < 0) throw Error("bad code");
      if (s < 2) { run += step << s; step <<= 1; continue; } if (run) { const v = mtf[0]; freq[v] += run; while (run--) tt[len++] = v; run = 0; step = 1; } if (s === end) break;
      const j = s - 1, v = mtf[j]; mtf.copyWithin(1, 0, j); mtf[0] = v; freq[v]++; tt[len++] = v;
    }
    const base = new Uint32Array(256); for (let i = 0, c = 0; i < 256; i++) { base[i] = c; c += freq[i]; } for (let i = 0; i < len; i++) tt[base[tt[i] & 255]++] |= i << 8;
    let part = new Uint8Array(len * 2), m = 0, q = tt[start] >>> 8, same = 0, was = -1;
    for (let i = 0; i < len; i++) { const e = tt[q], v = e & 255; q = e >>> 8; if (same === 4) { if (m + v > part.length) { const big = new Uint8Array(part.length * 2 + v); big.set(part); part = big; } part.fill(was, m, m + v); m += v; same = 0; was = -1; continue; } if (m === part.length) { const big = new Uint8Array(m * 2 + 16); big.set(part); part = big; } part[m++] = v; if (v === was) same++; else { same = 1; was = v; } }
    out.push(part.subarray(0, m)); total += m;
  }
  const all = new Uint8Array(total); let k = 0; for (const x of out) { all.set(x, k); k += x.length; } return all;
}

/* One product (0.5 degree tilt): 153 rain, 154 wind, 165 what the echoes are -> { code, lat, lon, low, step, bins, rays: 0.1 degree -> which ray, data } */
export function readScan(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let o = 0; while (o < 200 && !(v.getInt16(o + 18) === -1 && v.getInt16(o) > 0 && v.getInt16(o) === v.getInt16(o + 30))) o++; if (o >= 200) throw Error("no header");
  const at = (hw) => o + (hw - 1) * 2, code = v.getInt16(o), offset = v.getUint32(at(55)) * 2, lat = v.getInt32(at(11)) / 1e3, lon = v.getInt32(at(13)) / 1e3, low = v.getInt16(at(31)) / 10, step = v.getInt16(at(32)) / 10; if (!offset) throw Error("empty");
  let s = b.subarray(o + offset); if (s[0] === 0x42 && s[1] === 0x5a) s = bunzip(s); const d = new DataView(s.buffer, s.byteOffset, s.byteLength); let p = 16; // the block's header (10) and the layer's (6)
  if (d.getInt16(0) !== -1 || d.getInt16(p) !== 16) throw Error("not a radial product"); const bins = d.getUint16(p + 4), n = d.getUint16(p + 12), data = new Uint8Array(bins * n), rays = new Int16Array(3600).fill(-1); p += 14;
  for (let i = 0; i < n; i++) { const len = d.getUint16(p), from = d.getInt16(p + 2), wide = d.getInt16(p + 4); data.set(s.subarray(p + 6, p + 6 + Math.min(len, bins)), i * bins); for (let k = 0; k <= wide; k++) rays[(((from + k) % 3600) + 3600) % 3600] = i; p += 6 + len; }
  return { code, lat, lon, low, step, bins, rays, data };
}

/* For each point of a picture (box: web mercator meters) of w x h around a radar: its direction (0.1 degree) and distance (quarter km) */
const R = 6371, W = 6378137, rad = Math.PI / 180;
export function aim(lat, lon, box, w, h) {
  const way = new Uint16Array(w * h), far = new Uint16Array(w * h), a = lat * rad, sa = Math.sin(a), ca = Math.cos(a), sin = new Float64Array(w), cos = new Float64Array(w);
  for (let x = 0; x < w; x++) { const l = (box[0] + ((x + 0.5) / w) * (box[2] - box[0])) / W - lon * rad; sin[x] = Math.sin(l); cos[x] = Math.cos(l); }
  for (let y = 0, i = 0; y < h; y++) { const t = Math.atan(Math.sinh((box[3] - ((y + 0.5) / h) * (box[3] - box[1])) / W)), sb = Math.sin(t), cb = Math.cos(t);
    for (let x = 0; x < w; x++, i++) { const e = sin[x] * cb, n = ca * sb - sa * cb * cos[x], g = Math.atan2(Math.hypot(e, n), sa * sb + ca * cb * cos[x]) * R; let d = Math.atan2(e, n) / rad; if (d < 0) d += 360; way[i] = Math.min(3599, Math.floor(d * 10)); far[i] = Math.min(65535, Math.floor(g * 4)); } }
  return { way, far, w, h };
}
/* value: what the file says -> what the app keeps (a table of 256) */
export function lay(scan, { way, far, w, h }, value) { const out = new Uint8Array(w * h), { rays, bins, data } = scan; for (let i = 0; i < out.length; i++) { const r = rays[way[i]], g = far[i]; if (r >= 0 && g < bins) out[i] = value[data[r * bins + g]]; } return out; }
export const VALUES = {
  rain: (s) => Uint8Array.from({ length: 256 }, (_, n) => { const z = s.low + (n - 2) * s.step; return n < 2 || z < -10 ? 0 : Math.max(1, Math.min(255, Math.round((z + 10) * 3))); }),
  velocity: (s) => Uint8Array.from({ length: 256 }, (_, n) => (n < 2 ? n : Math.max(2, Math.min(255, Math.round((s.low + (n - 2) * s.step) * 2 + 129))))),
  types: () => { const t = new Uint8Array(256); [[10, 1], [20, 2], [30, 5], [40, 6], [50, 7], [60, 8], [70, 9], [80, 10], [90, 11], [100, 12], [110, 13], [120, 14], [140, 3], [150, 4]].forEach(([k, n]) => (t[k] = n)); return t; }, // the same order as KINDS in engine.js
  filter: () => { const t = new Uint8Array(256); [10, 20, 140, 150].forEach((k) => (t[k] = 1)); for (let k = 30; k <= 120; k += 10) t[k] = 2; return t; },
};
/* Which scans make a loop: the closest one to each step of the clock, so the choice stays the same as time goes by, and always the newest. times: oldest first. step 0: all */
export function steps(times, step) { if (!step) return times; const out = new Set(); let i = 0; for (let s = Math.ceil(times[0] / step) * step; s <= times.at(-1); s += step) { while (i < times.length - 1 && Math.abs(times[i + 1] - s) < Math.abs(times[i] - s)) i++; if (Math.abs(times[i] - s) <= step) out.add(times[i]); } out.add(times.at(-1)); return [...out]; }
/* The order to bring them in: the newest, then a few across the whole time, then the ones in between */
export function order(list) { const n = list.length, out = []; for (const k of [n, 8, 4, 2, 1]) for (let i = n - 1; i >= 0; i -= k) if (!out.includes(i)) out.push(i); return out.map((i) => list[i]); }
