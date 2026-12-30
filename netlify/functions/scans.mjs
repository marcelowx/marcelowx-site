/* Older scans of one radar, for the app's longer loops. NOAA's Level III files, from their public copy at Amazon
   /api/past/site/bro/rain/6     -> { scans: [[time, file, file with what the echoes are, minutes between them]] }, oldest first, for the last 6 hours
   /api/past/file/BRO_N0B_2026_12_30_05_33_08  -> that file, as it is */
const HOME = "https://unidata-nexrad-level3.s3.amazonaws.com/", CODE = { rain: "N0B", velocity: "N0G", types: "N0H" }, pad = (n) => String(n).padStart(2, "0");
const stamp = (t) => { const d = new Date(t); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].map(pad).join("_"); };
const timeOf = (key) => { const [y, mo, d, h, mi, s] = key.split("_").slice(2).map(Number); return Date.UTC(y, mo - 1, d, h, mi, s); };
async function list(id, code, from) { const r = await fetch(`${HOME}?list-type=2&prefix=${id}_${code}_&start-after=${id}_${code}_${stamp(from)}`, { signal: AbortSignal.timeout(9e3) }); if (!r.ok) throw Error("list " + r.status); return [...(await r.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]).sort(); }
export function pair(keys, others) { // the echo types of the same scan, or of the closest one within 12 minutes
  const o = others.map((k) => [timeOf(k), k]); let i = 0; return keys.map((k) => { const t = timeOf(k); while (i < o.length - 1 && Math.abs(o[i + 1][0] - t) <= Math.abs(o[i][0] - t)) i++; const gap = o.length ? Math.abs(o[i][0] - t) / 6e4 : 99; return gap < 12 ? [t, k, o[i][1], Math.round(gap * 10) / 10] : [t, k]; });
}
export default async (req, { params }) => {
  const no = (s) => new Response("Not available", { status: s, headers: { "Cache-Control": "no-store" } });
  try {
    if (params.key) { if (!/^[A-Z0-9]{3}_N0[BGH](_\d\d(\d\d)?){6}$/.test(params.key)) return no(404); const r = await fetch(HOME + params.key, { signal: AbortSignal.timeout(15e3) }); if (!r.ok) return no(r.status === 404 ? 404 : 502); return new Response(r.body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "public, max-age=86400, immutable", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400", "Netlify-Vary": "query=none" } }); }
    const id = (params.radar || "").toUpperCase(), code = CODE[params.kind], hours = +params.hours; if (!/^[A-Z0-9]{3}$/.test(id) || !code || ![3, 6, 12, 24].includes(hours)) return no(404);
    const from = Date.now() - hours * 36e5, [a, b] = await Promise.all([list(id, code, from), params.kind === "rain" ? list(id, "N0H", from).catch(() => []) : []]);
    return new Response(JSON.stringify({ scans: pair(a, b) }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=60, stale-while-revalidate=60", "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("scans", params.radar || params.key, String(e)); return no(502); }
};
export const config = { path: ["/api/past/site/:radar/:kind/:hours", "/api/past/file/:key"] };
