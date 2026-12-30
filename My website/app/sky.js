/* The satellite's single bands. NOAA's pictures come as the satellite sees them, with map lines, a logo and a caption on them:
   here they lose all that, and each point of the map learns where it is in the picture. No page or network here. */

/* The kinds of picture that are made here -> the bands they need */
export const STAR = { dlc: ["05", "03", "02"], ...Object.fromEntries("01 03 04 05 06 07 08 09 10 11 12 14 15 16".split(" ").map((b) => ["b" + b, [b]])) };
export const sunny = (kind) => kind === "dlc" || /^b0[1-6]$/.test(kind); // these need daylight

/* Where the satellite looks to see a place: two small angles, to the right and down from the middle of the Earth. From the GOES-R user's guide (fixed grid). null: it can't see it */
const OVER = { east: -75, west: -137 }, H = 42164160, A = 6378137, B = 6356752.31414, E2 = 1 - (B * B) / (A * A), rad = Math.PI / 180;
export function lookAt(side, lon, lat) {
  const l = (lon - OVER[side]) * rad, c = Math.atan(((B * B) / (A * A)) * Math.tan(lat * rad)), r = B / Math.sqrt(1 - E2 * Math.cos(c) ** 2);
  const x = H - r * Math.cos(c) * Math.cos(l), y = -r * Math.cos(c) * Math.sin(l), z = r * Math.sin(c); if (H * (H - x) < y * y + ((A * A) / (B * B)) * z * z) return null;
  return [Math.asin(-y / Math.hypot(x, y, z)), -Math.atan(z / x)];
}
/* What each picture covers, in those angles: [left, top, width, height] */
export const DISK = [-0.151872, -0.151872, 0.303744, 0.303744], CLOSE = { east: [-0.10136, -0.12824, 0.14, 0.084], west: [-0.07, -0.12824, 0.14, 0.084] };
export const within = ([x, y], [l, t, w, h]) => [(x - l) / w, (y - t) / h];
/* All that the satellite sees, cut in small triangles: [mercator x, y (0 to 1), its angles] */
export function meshOf(side) {
  const w = Math.max(-180, OVER[side] - 80), e = OVER[side] + 80, s = -80, n = 80, cols = e - w, rows = n - s, at = [], tri = [], ok = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const lon = w + i, lat = n - j, q = lookAt(side, lon, lat); ok.push(!!q); at.push((lon + 180) / 360, 0.5 - Math.asinh(Math.tan(lat * rad)) / (2 * Math.PI), ...(q || [9, 9])); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; if (ok[a] && ok[b] && ok[c]) tri.push(a, b, c); if (ok[b] && ok[c] && ok[d]) tri.push(b, c, d); }
  return { at: new Float32Array(at), tri: new Uint16Array(tri) };
}

/* Where the map lines are. They are at the same pixels in every band, and on a gray band they are the only color. d: RGBA of a gray band, w x h -> 1 on a line or next to it */
export function linesOf(d, w, h) {
  const n = w * h, hit = new Uint8Array(n), out = new Uint8Array(n);
  for (let i = 0, k = 0; i < n; i++, k += 4) if ((d[k] + d[k + 1]) / 2 - d[k + 2] > 14) hit[i] = 1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (hit[i]) for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) out[b * w + a] = 1;
  return out;
}
/* Takes the lines, the logo and the caption off. d: RGBA of w x h, a piece of the picture that starts at (x0, y0) of one that is "wide" pixels wide. bad: from linesOf. The logo and the caption turn clear */
export function clean(d, w, h, bad, look, x0 = 0, y0 = 0, wide = 1250) {
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (bad[i]) {
    let r = 0, g = 0, b = 0, m = 0;
    for (let far = 2; far <= 12 && !m; far++) for (let q = Math.max(0, y - far); q <= Math.min(h - 1, y + far); q++) for (let p = x - far; p <= x + far; p += q === y - far || q === y + far ? 1 : 2 * far) { if (p < 0 || p >= w) continue; const j = q * w + p; if (!bad[j]) { const k = j * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; m++; } }
    if (m) { const k = i * 4; d[k] = r / m; d[k + 1] = g / m; d[k + 2] = b / m; }
  }
  const gray = look === "gray"; if (look === "short") for (let k = 0; k < d.length; k += 4) { const r = d[k], g = d[k + 1], b = d[k + 2], more = (r + g) / 2 - b; if (more > 4 && more < 64 && Math.abs(r - g) < 14) d[k] = d[k + 1] = d[k + 2] = (r + g + b) / 3; } // the glow that the yellow lines leave on gray
  if (gray) for (let k = 0; k < d.length; k += 4) d[k] = d[k + 1] = d[k + 2] = Math.round(d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11);
  const [lx, ly, size, under] = wide === 1808 ? [89, 1704, 80, 1778] : wide > 1250 ? [87, 1396, 80, 1469] : [52, 685, 43, 725], foot = under - y0, cx = lx - x0, cy = ly - y0, rr = size ** 2; // where NOAA puts the logo and the caption
  for (let y = Math.max(0, Math.floor(cy - size)); y < h; y++) for (let x = 0; x < w; x++) if (y >= foot || (x - cx) ** 2 + (y - cy) ** 2 < rr) d.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 4);
  return d;
}
/* Day Land Cloud: three bands as red, green and blue. Ice clouds and snow are cyan, low clouds white, plants green */
export function blend([r, g, b]) { for (let k = 0; k < r.length; k += 4) { r[k + 1] = g[k]; r[k + 2] = b[k]; r[k + 3] = Math.min(r[k + 3], g[k + 3], b[k + 3]); } return r; }
/* Is the sun up at a place? */
export function sunAt(t, lon, lat) { const d = t / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * rad, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad, dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), ha = (280.46062 + 360.98564737 * d + lon) * rad - ra; return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad; }
