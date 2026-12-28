/* Storm tracks: the arithmetic only, no map and no screen, so it can be tested by itself */
const R = 3440.065, rad = Math.PI / 180; // the Earth's radius in nautical miles
export function spot([lon, lat], [deg, nm]) { // the point so many nautical miles away in that direction
  const d = nm / R, a = deg * rad, p = lat * rad, q = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(a));
  return [lon + Math.atan2(Math.sin(a) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(q)) / rad, q / rad];
}
const flat = (a, b) => [(b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * rad) * 111.2, (b[1] - a[1]) * 111.2]; // km east and north from a to b
export function tracks(d, radar) { // the radar's table -> [{ id, t, line: [[lon, lat] …], every 15 minutes, to: heading in degrees, mph }]. Only cells that are moving
  return d.cells.filter((c) => c.kt >= 3 && c.next.length).map((c) => ({ id: c.id, t: d.t, line: [c.at, ...c.next].map((p) => spot(radar, p)), to: (c.from + 180) % 360, mph: Math.round((c.kt * 1.15078) / 5) * 5 || 5 }));
}
export function apart(list, km = 14) { // two radars see the same storm: the first one counts
  const out = []; for (const c of list) if (!out.some((o) => Math.hypot(...flat(o.line[0], c.line[0])) < km)) out.push(c); return out;
}
/* The towns near its way: [{ place, t }], soonest first. A track is less sure the farther it goes, so the reach grows a little */
export function onTheWay(c, places, at = ([, lon, lat]) => [lon, lat]) {
  const out = [];
  for (const p of places) {
    let best = null;
    for (let i = 0; i < c.line.length - 1; i++) {
      const s = flat(c.line[i], c.line[i + 1]), q = flat(c.line[i], at(p)), n = s[0] ** 2 + s[1] ** 2, k = n ? Math.max(0, Math.min(1, (q[0] * s[0] + q[1] * s[1]) / n)) : 0, min = (i + k) * 15, off = Math.hypot(q[0] - k * s[0], q[1] - k * s[1]);
      if (off < 6 + min / 15 && (!best || off < best.off)) best = { place: p, t: c.t + min * 6e4, min, off };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.min - b.min);
}
