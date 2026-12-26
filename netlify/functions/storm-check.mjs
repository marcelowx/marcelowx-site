/* Temporary: looks at NHC files. Test link only. */
import { inflateRawSync, gunzipSync } from "node:zlib";
const unzip = (b) => { const out = {}; let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; let p = b.readUInt32LE(e + 16); for (let n = b.readUInt16LE(e + 10); n--; ) { const m = b.readUInt16LE(p + 10), c = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), h = b.readUInt32LE(p + 42), name = b.toString("utf8", p + 46, p + 46 + nl), s = h + 30 + b.readUInt16LE(h + 26) + b.readUInt16LE(h + 28), d = b.subarray(s, s + c); out[name] = m ? inflateRawSync(d) : d; p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32); } return out; };
export default async (req) => {
  const q = new URL(req.url).searchParams, u = q.get("u"), from = +(q.get("from") || 0), len = +(q.get("len") || 3000), grep = q.get("grep");
  if (!/^https:\/\/(www\.nhc\.noaa\.gov|ftp\.nhc\.noaa\.gov|mapservices\.weather\.noaa\.gov)\//.test(u)) return new Response("no", { status: 400 });
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(9e3) }); let b = Buffer.from(await r.arrayBuffer()), t = `${r.status} ${b.length}\n`;
    if (!r.ok) return new Response(t + b.toString("utf8").slice(0, 200));
    if (b[0] === 0x50 && b[1] === 0x4b) { const f = unzip(b); for (const k in f) t += `[${k} ${f[k].length}] `; b = f[Object.keys(f).find((k) => k.endsWith(".kml"))] || Buffer.from(""); }
    if (b[0] === 0x1f) b = gunzipSync(b);
    let s = b.toString("utf8"); if (grep) s = s.split("\n").filter((l) => new RegExp(grep).test(l)).join("\n");
    return new Response(t + s.length + "\n" + s.slice(from, from + len), { headers: { "Content-Type": "text/plain" } });
  } catch (e) { return new Response(String(e)); }
};
export const config = { path: "/api/storm-check" };
