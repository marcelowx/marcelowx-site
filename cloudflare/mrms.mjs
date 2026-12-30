/* NOAA's national radar mosaic (MRMS, quality controlled, a GRIB2 file with a PNG inside) -> a small picture of numbers for the app: 1 to 255 = (dBZ + 10) x 3, 0 = nothing */
export const SMALLER = 4; // 0.01 degree -> 0.04
export async function readMosaic(gz) { // gz: a stream
  const b = new Uint8Array(await new Response(gz.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), v = new DataView(b.buffer), big = (p) => v.getUint32(p), small = (p) => { const n = v.getUint16(p); return n & 0x8000 ? -(n & 0x7fff) : n; }; let p = 16, W, H, north, west, dx, dy, R, E, D, png;
  while (p < b.length - 4) {
    const len = big(p), sec = b[p + 4]; if (!len) break;
    if (sec === 3) { if (v.getUint16(p + 12) !== 0 || b[p + 71] !== 0) throw Error("another grid"); W = big(p + 30); H = big(p + 34); dx = big(p + 63) / 1e6; dy = big(p + 67) / 1e6; north = big(p + 46) / 1e6 + dy / 2; west = big(p + 50) / 1e6 - dx / 2; if (west > 180) west -= 360; }
    if (sec === 5) { if (v.getUint16(p + 9) !== 41) throw Error("another packing " + v.getUint16(p + 9)); R = v.getFloat32(p + 11); E = small(p + 15); D = small(p + 17); if (b[p + 19] !== 16) throw Error("bits " + b[p + 19]); }
    if (sec === 7) png = b.subarray(p + 5, p + len); p += len;
  }
  if (!png || !W) throw Error("incomplete"); const pv = new DataView(png.buffer, png.byteOffset, png.byteLength); if (png[24] !== 16 || png[25] !== 0 || png[28] !== 0 || pv.getUint32(16) !== W) throw Error("another png");
  const table = new Uint8Array(65536); for (let x = 0; x < 65536; x++) { const z = (R + x * 2 ** E) / 10 ** D; table[x] = z < 5 ? 0 : Math.min(255, Math.round((z + 10) * 3)); }
  const idat = new ReadableStream({ start(c) { for (let q = 8; q < png.length; ) { const n = pv.getUint32(q), type = String.fromCharCode(...png.subarray(q + 4, q + 8)); if (type === "IDAT") c.enqueue(png.subarray(q + 8, q + 8 + n)); if (type === "IEND") break; q += n + 12; } c.close(); } });
  const S = SMALLER, w = Math.floor(W / S), h = Math.floor(H / S), out = new Uint8Array(w * h), top = new Uint8Array(w), sum = new Uint32Array(w), cnt = new Uint8Array(w), line = W * 2; let row = new Uint8Array(line), was = new Uint8Array(line), got = -1, filter = 0, y = 0;
  const done = () => {
    if (filter === 1) for (let i = 2; i < line; i++) row[i] += row[i - 2]; else if (filter === 2) for (let i = 0; i < line; i++) row[i] += was[i]; else if (filter === 3) for (let i = 0; i < line; i++) row[i] += ((i > 1 ? row[i - 2] : 0) + was[i]) >> 1;
    else if (filter === 4) for (let i = 0; i < line; i++) { const a = i > 1 ? row[i - 2] : 0, u = was[i], c = i > 1 ? was[i - 2] : 0, e = a + u - c, pa = Math.abs(e - a), pu = Math.abs(e - u), pc = Math.abs(e - c); row[i] += pa <= pu && pa <= pc ? a : pu <= pc ? u : c; }
    for (let x = 0, i = 0, n = w * S; x < n; x++, i += 2) { const z = table[(row[i] << 8) | row[i + 1]]; if (z) { const k = (x / S) | 0; if (z > top[k]) top[k] = z; sum[k] += z; cnt[k]++; } }
    if (++y % S === 0) { const j = y / S - 1; if (j < h) for (let k = 0; k < w; k++) if (cnt[k] > 4) out[j * w + k] = (top[k] + sum[k] / cnt[k]) / 2; top.fill(0); sum.fill(0); cnt.fill(0); } // a lone point is not rain
    [row, was] = [was, row];
  };
  for await (const part of idat.pipeThrough(new DecompressionStream("deflate"))) for (let q = 0; q < part.length; ) { if (got < 0) { filter = part[q++]; got = 0; continue; } const n = Math.min(line - got, part.length - q); row.set(part.subarray(q, q + n), got); got += n; q += n; if (got === line) { got = -1; done(); } }
  if (y !== H) throw Error("cut short"); return { w, h, box: [west, north - H * dy, west + W * dx, north], data: out };
}
/* Packed for the trip: a line of JSON, then each row as steps from point to point, all gzipped. map.js "numbers" reads it */
export async function packed({ w, h, box, data }, valid) {
  const head = new TextEncoder().encode(JSON.stringify({ valid, w, h, box }) + "\n"), all = new Uint8Array(head.length + data.length); all.set(head); for (let y = 0, i = 0, o = head.length; y < h; y++) for (let x = 0, last = 0; x < w; x++, i++, o++) { all[o] = data[i] - last; last = data[i]; }
  return new Uint8Array(await new Response(new Blob([all]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
}
