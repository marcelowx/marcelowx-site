/* Contour lines and centers of highs and lows, from a grid of numbers */
export function smooth(a, w, h, times) { // a small blur, over and over
  let s = a; for (let t = 0; t < times; t++) { const o = new Float32Array(s.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let sum = 0, n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const v = s[Y * w + X]; if (v !== v) continue; const k = (2 - Math.abs(i)) * (2 - Math.abs(j)); sum += v * k; n += k; } o[y * w + x] = n ? sum / n : NaN; } s = o; }
  return s;
}
export function contours(a, w, h, level) { // marching squares, joined into long lines of [x, y]
  const next = new Map(), ends = (k, p) => { const l = next.get(k); l ? l.push(p) : next.set(k, [p]); };
  const segs = [], cut = (p, q) => (level - p) / (q - p);
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, A = a[i], B = a[i + 1], C = a[i + w + 1], D = a[i + w]; if (A !== A || B !== B || C !== C || D !== D) continue;
    const c = (A >= level) | ((B >= level) << 1) | ((C >= level) << 2) | ((D >= level) << 3); if (!c || c === 15) continue;
    const T = () => ["h" + i, x + cut(A, B), y], R = () => ["v" + (i + 1), x + 1, y + cut(B, C)], L = () => ["v" + i, x, y + cut(A, D)], O = () => ["h" + (i + w), x + cut(D, C), y + 1];
    const put = (p, q) => { const n = segs.push([p, q]) - 1; ends(p[0], n); ends(q[0], n); };
    if (c === 5) { put(L(), T()); put(R(), O()); } else if (c === 10) { put(T(), R()); put(L(), O()); }
    else { const k = Math.min(c, 15 - c); if (k === 1) put(L(), T()); else if (k === 2) put(T(), R()); else if (k === 4) put(R(), O()); else if (k === 7) put(L(), O()); else if (k === 3) put(L(), R()); else put(T(), O()); }
  }
  const used = new Uint8Array(segs.length), lines = [];
  const walk = (n, from) => { const out = []; let end = from; for (;;) { const m = (next.get(end[0]) || []).find((k) => !used[k]); if (m === undefined) return out; used[m] = 1; end = segs[m][0][0] === end[0] ? segs[m][1] : segs[m][0]; out.push(end); } };
  for (let n = 0; n < segs.length; n++) { if (used[n]) continue; used[n] = 1; const [p, q] = segs[n]; lines.push([...walk(n, p).reverse(), p, q, ...walk(n, q)].map((e) => [e[1], e[2]])); }
  return lines;
}
export function centers(a, w, h, reach, least) { // points higher or lower than everything within "reach", and by "least" at its edge
  const out = [];
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    const v = a[y * w + x]; if (v !== v || (v < a[y * w + x + 1]) === (v > a[y * w + x - 1]) && v !== a[y * w + x + 1]) continue;
    let hi = true, lo = true, ring = 0, n = 0;
    for (let j = -reach; j <= reach && (hi || lo); j++) for (let i = -reach; i <= reach; i++) {
      const X = x + i, Y = y + j, r = i * i + j * j; if (!r || r > reach * reach || X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const u = a[Y * w + X]; if (u !== u) continue; if (u > v || (u === v && (j > 0 || (!j && i > 0)))) hi = false; if (u < v || (u === v && (j > 0 || (!j && i > 0)))) lo = false; if (r > (reach - 1) ** 2) { ring += u; n++; }
    }
    if ((hi || lo) && n && Math.abs(ring / n - v) >= least) out.push([x, y, v, hi ? "H" : "L"]);
  }
  return out;
}
