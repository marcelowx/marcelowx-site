/* Reads one GRIB2 field: the packing that NOAA uses for HRRR and GFS (templates 5.0, 5.2 and 5.3) and the one ECMWF uses (5.42, CCSDS). Checked against ECMWF's ecCodes. */
export function readGrib(buf) { // -> { grid, nx, ny, values: Float32Array } in the file's own order, NaN = missing
  const v = new DataView(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength), b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  if (v.getUint32(0) !== 0x47524942) throw Error("not GRIB");
  const signed = (at, n) => { let x = b[at] & 127; for (let i = 1; i < n; i++) x = x * 256 + b[at + i]; return b[at] & 128 ? -x : x; };
  const s = {}; let map = null;
  for (let p = 16; p < b.length - 4; ) { const n = v.getUint32(p), k = b[p + 4]; s[k] = p; if (k === 6 && b[p + 5] === 0) map = p + 6; p += n; if (k === 7) break; }
  const g = s[3], q = s[5], total = v.getUint32(g + 6), n = v.getUint32(q + 5), kind = v.getUint16(q + 9);
  const R = v.getFloat32(q + 11), E = 2 ** signed(q + 15, 2), D = 10 ** -signed(q + 17, 2), bits = b[q + 19], out = new Float32Array(n);
  let at = (s[7] + 5) * 8;
  const take = (w) => { let x = 0; while (w > 0) { const free = 8 - (at & 7), t = Math.min(free, w); x = x * (1 << t) + ((b[at >> 3] >> (free - t)) & ((1 << t) - 1)); at += t; w -= t; } return x; };
  if (kind === 0) for (let i = 0; i < n; i++) out[i] = (R + take(bits) * E) * D;
  else if (kind === 2 || kind === 3) {
    const missing = b[q + 22], NG = v.getUint32(q + 31), wRef = b[q + 35], wBits = b[q + 36], lRef = v.getUint32(q + 37), lInc = b[q + 41], lLast = v.getUint32(q + 42), lBits = b[q + 46];
    const order = kind === 3 ? b[q + 47] : 0, size = kind === 3 ? b[q + 48] : 0, first = []; let low = 0;
    if (order) { const o = s[7] + 5; for (let i = 0; i < order; i++) first.push(signed(o + i * size, size)); low = signed(o + order * size, size); at += (order + 1) * size * 8; }
    const align = () => { at = Math.ceil(at / 8) * 8; }, list = (w, f) => { const a = new Float64Array(NG); for (let i = 0; i < NG; i++) a[i] = f(take(w)); align(); return a; };
    const refs = list(bits, (x) => x), widths = list(wBits, (x) => x + wRef), lens = list(lBits, (x) => x * lInc + lRef); lens[NG - 1] = lLast;
    const X = new Float64Array(n), none = new Uint8Array(n); let i = 0;
    for (let k = 0; k < NG; k++) {
      const w = widths[k], r = refs[k], hole = 2 ** w - 1;
      for (let j = 0; j < lens[k]; j++, i++) { const x = w ? take(w) : 0; if (missing && (w ? x === hole || (missing === 2 && x === hole - 1) : r === 2 ** bits - 1 || (missing === 2 && r === 2 ** bits - 2))) none[i] = 1; else X[i] = r + x; }
    }
    if (order) { // undo the differences, stepping over missing points
      let a = 0, c = 0, seen = 0;
      for (let k = 0; k < n; k++) { if (none[k]) continue; if (seen < order) X[k] = first[seen]; else X[k] += low + (order === 1 ? c : 2 * c - a); seen++; a = c; c = X[k]; }
    }
    for (let k = 0; k < n; k++) out[k] = none[k] ? NaN : (R + X[k] * E) * D;
  } else if (kind === 42) { const X = aec(take, () => { at = Math.ceil(at / 8) * 8; }, n, bits, b[q + 21], b[q + 22], v.getUint16(q + 23)); for (let k = 0; k < n; k++) out[k] = (R + X[k] * E) * D; }
  else throw Error("packing " + kind);
  let values = out;
  if (map !== null) { values = new Float32Array(total).fill(NaN); for (let i = 0, j = 0; i < total; i++) if ((b[map + (i >> 3)] >> (7 - (i & 7))) & 1) values[i] = out[j++]; }
  return { grid: v.getUint16(g + 12), nx: v.getUint32(g + 30), ny: v.getUint32(g + 34), lon0: v.getUint32(g + 50) / 1e6, scan: b[g + (v.getUint16(g + 12) === 30 ? 64 : 71)], values };
}

function aec(take, align, n, bits, flags, J, rsi) { // CCSDS 121.0-B lossless code: blocks of J numbers, "rsi" blocks after each full reference
  const out = new Float64Array(n), idLen = bits > 16 ? 5 : bits > 8 ? 4 : flags & 16 && bits <= 4 ? (bits <= 2 ? 1 : 2) : 3, top = 2 ** idLen - 1, step = !!(flags & 8), max = 2 ** bits - 1, mid = 2 ** (bits - 1);
  const zeros = () => { let c = 0; while (!take(1)) c++; return c; }, d = new Float64Array(J * rsi);
  for (let done = 0; done < n; ) {
    const from = done; let i = 0, block = 0; const need = Math.min(J * rsi, n - from);
    while (i < need) {
      const first = step && block === 0 ? 1 : 0, id = take(idLen);
      if (id === 0) {
        const pairs = take(1); if (first) d[i++] = take(bits);
        if (pairs) for (let k = first; k < J; ) { const m = zeros(); let g = Math.floor((Math.sqrt(8 * m + 1) - 1) / 2); while (((g + 1) * (g + 2)) / 2 <= m) g++; while ((g * (g + 1)) / 2 > m) g--; const y = m - (g * (g + 1)) / 2; if (!(k & 1)) { d[i++] = g - y; k++; } d[i++] = y; k++; }
        else { let z = zeros() + 1; if (z === 5) z = Math.min(rsi - block, 64 - (block % 64)); else if (z > 5) z--; for (let k = z * J - first; k > 0; k--) d[i++] = 0; block += z - 1; }
      } else if (id === top) for (let k = 0; k < J; k++) d[i++] = take(bits);
      else { const w = id - 1; if (first) d[i++] = take(bits); const s = i; for (let k = first; k < J; k++) d[i++] = zeros(); if (w) for (let k = s; k < i; k++) d[k] = d[k] * 2 ** w + take(w); }
      block++;
    }
    if (flags & 32) align();
    let x = 0;
    for (let k = 0; k < need; k++) { // from steps back to numbers
      if (!step || k === 0) x = d[k];
      else { const e = d[k], far = x < mid ? x : max - x; if (Math.ceil(e / 2) <= far) x += e % 2 ? -(e + 1) / 2 : e / 2; else x = x < mid ? e : max - e; }
      out[from + k] = x;
    }
    done += need;
  }
  return out;
}
