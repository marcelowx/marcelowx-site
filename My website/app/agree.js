/* Do the American (GFS) and Euro (ECMWF) models agree about one place? No page or network here. */
import { localTime } from "./beach.js";

const H = 36e5, near = (t, step) => Math.round(t / (step * H)) * step * H;
export const tileOf = ([lon, lat]) => [Math.floor(lon / 5) * 5, Math.floor(lat / 5) * 5]; // the server cuts the models in squares of 5 degrees
/* What to compare on a day: the temperature about 3 PM, and the rain from midnight to midnight, at the hours that both models have.
   starts: when each model's run begins */
export function hoursFor(k, tz, starts) {
  let t = near(localTime(k, 15, tz), 3); if (starts.some((s) => (t - s) / H > 144 && ((t - s) / H) % 6)) t -= 3 * H; // from hour 144 the Euro comes every 6 hours
  const from = near(localTime(k, 0, tz), 6); return starts.map((s) => ({ temp: (t - s) / H, from: (from - s) / H, to: (from - s) / H + 24 }));
}
const at = (c, i, j) => c.v[j * c.n + i];
/* A piece of a model: 0.25 degrees between points, from its northwest corner */
export function pointOf(c, [lon, lat]) { const x = (lon - c.w) * 4, y = (c.top - lat) * 4, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; return (at(c, i, j) * (1 - a) + at(c, i + 1, j) * a) * (1 - b) + (at(c, i, j + 1) * (1 - a) + at(c, i + 1, j + 1) * a) * b; }
export function around(c, [lon, lat]) { const i = Math.round((lon - c.w) * 4), j = Math.round((c.top - lat) * 4); let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) s += at(c, i + a, j + b); return s / 9; } // rain: the average of about 50 miles, since models seldom put a shower on the exact town
export const rainWord = (r) => (r < 0.05 ? 0 : r < 0.25 ? 1 : r < 1 ? 2 : 3); // dry, light, moderate, heavy
/* us, eu: { temp, rain } -> level 2 agree, 1 small differences, 0 disagree; and who is warmer and wetter */
export function compare(us, eu) {
  const dt = eu.temp - us.temp, dr = eu.rain - us.rain, gap = Math.abs(dr), lo = Math.min(us.rain, eu.rain), hi = Math.max(us.rain, eu.rain), steps = Math.abs(rainWord(us.rain) - rainWord(eu.rain));
  const temp = Math.abs(dt) < 4.5 ? 2 : Math.abs(dt) < 8.5 ? 1 : 0, rain = gap <= 0.1 || lo >= hi * 0.5 ? 2 : (steps >= 2 && gap > 0.4) || gap > 1.5 ? 0 : 1;
  return { level: Math.min(temp, rain), temp, rain, dt, dr };
}
/* How many days in a row, from the first, reach a level */
export const run = (levels, least) => { const i = levels.findIndex((l) => !(l >= least)); return i < 0 ? levels.length : i; };
