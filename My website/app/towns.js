/* The towns inside a warned area. The Weather Service names some when it issues a warning and often leaves them out of the updates, so they are also found on the map */
let all = null;
export const loadTowns = (get) => (all ||= get("/app/data/towns.json").then((d) => d.n.split("|").map((n, i) => [n, d.x[i] / 1000, d.y[i] / 1000])).catch((e) => { all = null; throw e; })); // biggest first; GeoNames, places of 500 people or more
export function inside(geo, x, y) { // the first ring of a polygon is its outside, the others are holes
  const one = (rings) => { let odd = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
  return geo.type === "Polygon" ? one(geo.coordinates) : geo.type === "MultiPolygon" ? geo.coordinates.some(one) : false;
}
export function named(text) { // "Some locations that will experience flash flooding include...\nGuayama, Salinas, La\nPlena and Las Ochenta."
  const m = /\b(?:locations?|cities|towns|communities)\b[^.]*?\binclude\.\.\.\s*([\s\S]+?)\.(?:\s|$)/i.exec(text || ""); if (!m) return [];
  return m[1].replace(/\s+/g, " ").split(/,\s*(?:and\s+)?|\s+and\s+/).map((s) => s.trim()).filter((s) => /^[A-ZÀ-Ú][\p{L}\d .'’\-/]{1,38}$/u.test(s));
}
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\d]/g, "");
export function townsIn(geo, text, towns) { // the biggest first, then the ones only the warning names
  const seen = new Set(), out = [], add = (n) => { const k = plain(n); if (!seen.has(k)) { seen.add(k); out.push(n); } };
  for (const [n, x, y] of towns) if (geo && inside(geo, x, y)) add(n);
  named(text).forEach(add); return out;
}
export const spotsIn = (geo, towns) => towns.filter(([, x, y]) => inside(geo, x, y)); // the same, with where they are, for the map
