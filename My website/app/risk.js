/* Flood and severe weather risk: finds one place in the official outlooks. No page or network here. */

const inRing = ([x, y], r) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [c, d] = r[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit; } return hit; };
export const inShape = (p, rings) => rings.reduce((hit, r) => (inRing(p, r) ? !hit : hit), false); // a ring inside a ring is a hole
/* The highest level over a place. null: that day didn't answer */
export const levelAt = (day, p) => (day ? Math.max(0, ...day.areas.filter((a) => a.shapes.some((s) => inShape(p, s))).map((a) => a.level)) : null);

/* The San Juan office's map is a picture of 1024 x 768 in the Mercator projection. These numbers come from matching the municipal borders on it (within about 1 pixel) */
const K = 328.4377, X0 = 22124.65, Y0 = 6426.43;
export const onPicture = ([lon, lat]) => [X0 + lon * K, Y0 - (Math.asinh(Math.tan((lat * Math.PI) / 180)) * 180 / Math.PI) * K];
export function hue(r, g, b) { // -> [hue 0-360, saturation 0-1, brightness 0-1]
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; if (!d) return [0, 0, hi / 255];
  return [((hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360, d / hi, hi / 255];
}
/* 0: land without a color. 1 yellow, 2 orange, 3 red, 4 purple. null: a line, water or lettering */
export function levelOf(r, g, b) {
  const [h, s, v] = hue(r, g, b);
  if (v < 0.5) return null;
  if (s > 0.5) return h >= 50 && h <= 72 ? 1 : h >= 15 && h < 46 ? 2 : h < 14 || h > 345 ? 3 : h >= 265 && h <= 335 ? 4 : null;
  return v > 0.68 && s < 0.24 && !(h > 185 && h < 260 && s > 0.08) ? 0 : null;
}
/* A small square of the picture around the place -> its level, or null when it can't be read with confidence */
export function levelIn(rgba) {
  const n = [0, 0, 0, 0, 0]; let all = 0; for (let i = 0; i < rgba.length; i += 4) { const l = levelOf(rgba[i], rgba[i + 1], rgba[i + 2]); if (l !== null) { n[l]++; all++; } }
  if (all < 12 || all < (rgba.length / 4) * 0.08) return null;
  for (let l = 4; l > 0; l--) if (n[l] >= all * 0.3) return l; // on a border between two colors, the higher one
  return n[0] >= all * 0.7 ? 0 : null;
}
/* The whole picture -> a level for every pixel of land, or null when it can't be trusted.
   Border lines and lettering (no color of their own) take the level next to them, and a last pass smooths the edges */
export function trace(rgba, land, w, h, from = 0, to = w) { // the shares count only what lies between these two columns
  const at = new Int8Array(w * h).fill(-1), queue = new Int32Array(w * h); let end = 0, all = 0, read = 0, strange = 0;
  for (let i = 0, p = 0; i < at.length; i++, p += 4) {
    if (land[p + 3] < 128) continue; all++;
    const l = levelOf(rgba[p], rgba[p + 1], rgba[p + 2]); if (l !== null) { at[i] = l; queue[end++] = i; read++; continue; }
    const [a, s, v] = hue(rgba[p], rgba[p + 1], rgba[p + 2]); if (v >= 0.5 && s > 0.5 && !(a > 185 && a < 260)) strange++; // a color this map never had
  }
  if (!all || read < all * 0.5 || strange > all * 0.02) return null;
  for (let i = 0; i < end; i++) { const q = queue[i], x = q % w; for (const n of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (n >= 0 && n < at.length && at[n] < 0) { at[n] = at[q]; queue[end++] = n; } } // the nearest level, over the water too, so the coast has no gaps
  const out = new Uint8Array(w * h), share = [0, 0, 0, 0, 0], R = 3; let shown = 0;
  for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { const n = [0, 0, 0, 0, 0]; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) n[at[(y + b) * w + x + a]]++; const l = n.indexOf(Math.max(...n)); out[y * w + x] = l; if (x >= from && x < to && land[(y * w + x) * 4 + 3] >= 128) { share[l]++; shown++; } }
  return { levels: out, share: share.map((n) => n / (shown || 1)) };
}
/* Is this still the same kind of map? The bar on top and the ocean must be where they were */
export const sameMap = (w, h, bar, sea) => { const [a, , c] = hue(...bar), [d, e] = hue(...sea); return w === 1024 && h === 768 && a > 200 && a < 250 && c < 0.6 && d > 195 && d < 230 && e > 0.15; };
