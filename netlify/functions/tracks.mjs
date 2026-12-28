/* Where storms are heading, for the weather app: /api/tracks/:radar (bro, jua …)
   The National Weather Service radar's own "Storm Tracking Information" (NST, Level III product 58): every cell it follows, how it moves,
   and where it would be in 15, 30, 45 and 60 minutes if it kept going the same way. Read from Unidata's public copy at Amazon. */
const HOME = "https://unidata-nexrad-level3.s3.amazonaws.com/", pad = (n) => String(n).padStart(2, "0");
const stamp = (t) => { const d = new Date(t); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].map(pad).join("_"); };
/* The table inside the file: "Q0  252/ 29  245/ 22  251/ 25  250/ 21  NO DATA  NO DATA  0.5/ 1.2". Degrees and nautical miles from the radar;
   the movement is where it comes from, in degrees and knots. NEW = not followed long enough yet. -> [{ id, at: [deg, nm], from, kt, next: [[deg, nm] …] }] */
export function readTracks(text) {
  const P = "(\\d{1,3}\\/\\s*\\d{1,3}|NO DATA|NEW)", row = new RegExp(`([A-Z]\\d)\\s+(\\d{1,3}\\/\\s*\\d{1,3})\\s+${P}\\s+${P}\\s+${P}\\s+${P}\\s+${P}`, "g"), pair = (s) => (/\//.test(s) ? s.split("/").map(Number) : null), out = new Map();
  for (const m of text.matchAll(row)) { const at = pair(m[2]), go = pair(m[3]), next = []; for (const s of m.slice(4, 8)) { const p = pair(s); if (!p) break; next.push(p); } if (at[0] <= 360 && at[1] <= 250) out.set(m[1], { id: m[1], at, from: go ? go[0] : null, kt: go ? go[1] : null, next }); }
  return [...out.values()];
}
export default async (req, { params }) => {
  const id = (params.radar || "").toUpperCase(), no = (s) => new Response("Not available", { status: s, headers: { "Cache-Control": "no-store" } });
  if (!/^[A-Z]{3}$/.test(id)) return no(404);
  try {
    const now = Date.now(), list = await fetch(`${HOME}?list-type=2&prefix=${id}_NST_&start-after=${id}_NST_${stamp(now - 35 * 6e4)}`, { signal: AbortSignal.timeout(8e3) }); if (!list.ok) throw Error("list " + list.status);
    const key = [...(await list.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]).sort().at(-1), keep = { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=60, stale-while-revalidate=60", "Netlify-Vary": "query=none" };
    if (!key) return new Response(JSON.stringify({ t: null, cells: [] }), { headers: keep }); // this radar has sent nothing lately
    const f = await fetch(HOME + key, { signal: AbortSignal.timeout(8e3) }); if (!f.ok) throw Error("file " + f.status);
    const text = new TextDecoder("latin1").decode(await f.arrayBuffer()), [y, mo, d, h, mi, s] = key.split("_").slice(2).map(Number);
    if (!/STORM/.test(text)) throw Error("no table in " + key);
    return new Response(JSON.stringify({ t: Date.UTC(y, mo - 1, d, h, mi, s), cells: readTracks(text) }), { headers: keep });
  } catch (e) { console.error("tracks", id, e); return no(502); }
};
export const config = { path: "/api/tracks/:radar" };
