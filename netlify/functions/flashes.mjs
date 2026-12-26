/* Lightning for the weather app: /api/flashes/202612240310
   The same as lightning.mjs (read that one first), for the whole map of the app instead of two boxes:
   the United States, Mexico, the Gulf of Mexico, Central America and the Caribbean. Places are in hundredths of a degree. */
import { File } from "../lib/jsfive.mjs";

const SAT = 19; // GOES-East. When NOAA replaces that satellite, change this number.
const FOLDER = `https://noaa-goes${SAT}.s3.amazonaws.com/`;
const STEP = 5 * 60e3;
const BOXES = { all: [-130, 9, -55, 52] }; // west, south, east, north

const startOf = (key) => {
  const m = /_s(\d{4})(\d{3})(\d\d)(\d\d)(\d\d)/.exec(key);
  return m ? Date.UTC(+m[1], 0, +m[2], +m[3], +m[4], +m[5]) : NaN;
};

async function files(from) {
  const d = new Date(from), year = d.getUTCFullYear(), hour = String(d.getUTCHours()).padStart(2, "0");
  const day = String(Math.floor((from - Date.UTC(year, 0, 1)) / 864e5) + 1).padStart(3, "0");
  const name = `OR_GLM-L2-LCFA_G${SAT}_s${year}${day}${hour}${Math.floor(d.getUTCMinutes() / 10)}`; // the ten minutes it is in
  const r = await fetch(`${FOLDER}?list-type=2&prefix=GLM-L2-LCFA/${year}/${day}/${hour}/${name}`);
  if (!r.ok) throw Error(`list ${r.status}`);
  return [...(await r.text()).matchAll(/<Key>([^<]+)</g)].map((m) => m[1]).filter((k) => startOf(k) >= from && startOf(k) < from + STEP);
}

async function flashes(key, from) {
  const r = await fetch(FOLDER + key);
  if (!r.ok) throw Error(`file ${r.status}`);
  const f = new File(await r.arrayBuffer(), key);
  const [lat, lon, doubt, time] = ["flash_lat", "flash_lon", "flash_quality_flag", "flash_time_offset_of_first_event"].map((n) => f.get(n).value || []);
  const out = {}, start = (startOf(key) - from) / 1e3;
  for (const place in BOXES) {
    const [w, s, e, n] = BOXES[place];
    out[place] = [];
    for (let i = 0; i < lat.length; i++) {
      if (doubt[i] || !(lon[i] > w && lon[i] < e && lat[i] > s && lat[i] < n)) continue; // NOAA marks the doubtful ones
      const sec = Math.min(20, Math.max(-5, (time[i] & 65535) * 0.00038148 - 5)); // stored as 0..65535 for -5..20 s from the file's start
      out[place].push([Math.round(lon[i] * 1e2), Math.round(lat[i] * 1e2), Math.round(start + sec)]); // hundredths of a degree, seconds
    }
  }
  return out;
}

export default async (req, context) => {
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(context.params.time || "");
  const from = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : NaN, age = Date.now() - from;
  if (!(age >= 0 && age < 3 * 36e5) || from % STEP) return new Response("Ask for a five-minute mark in the last three hours.", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  try {
    const keys = await files(from), got = await Promise.allSettled(keys.map((k) => flashes(k, from))), good = got.filter((g) => g.status === "fulfilled").map((g) => g.value);
    if (keys.length && !good.length) throw got[0].reason;
    const final = age > (keys.length ? STEP + 90e3 : 30 * 60e3) && good.length === keys.length; // nothing more will come for these five minutes
    const answer = { from: new Date(from).toISOString(), files: good.length, final };
    for (const place in BOXES) answer[place] = good.flatMap((g) => g[place]).sort((a, b) => a[2] - b[2]);
    return Response.json(answer, { headers: {
      "Cache-Control": final ? "public, max-age=3600" : "no-cache",
      "Netlify-CDN-Cache-Control": final ? "public, durable, s-maxage=86400" : "public, durable, s-maxage=20, stale-while-revalidate=40",
      "Netlify-Vary": "query=none", // anything after a ? is ignored
    } });
  } catch (e) {
    console.error("flashes", context.params.time, e);
    return new Response("Lightning data isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/api/flashes/:time" };
