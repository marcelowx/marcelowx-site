/* Temporary: checks the dust numbers against known places. Removed after the check */
import { readGrib } from "../netlify/lib/grib.mjs";
import { pack } from "../netlify/functions/model.mjs";
import { MODELS, FIELDS } from "../My website/app/fields.js";
export default async function peek(url) {
  const run = url.searchParams.get("run"), h = +url.searchParams.get("h"), out = []; if (!/^\d{10}$/.test(run) || !(h >= 0 && h <= 120)) return new Response("no", { status: 400 });
  const base = `https://noaa-gefs-pds.s3.amazonaws.com/gefs.${run.slice(0, 8)}/${run.slice(8)}/chem/pgrb2ap25/gefs.chem.t${run.slice(8)}z.a2d_0p25.f${String(h).padStart(3, "0")}.grib2`;
  const L = (await (await fetch(base + ".idx")).text()).trim().split("\n"), i = L.findIndex((l) => l.includes(FIELDS.dust.idx(h))), from = +L[i].split(":")[1], to = +L[i + 1].split(":")[1] - 1;
  const g = readGrib(new Uint8Array(await (await fetch(base, { headers: { Range: `bytes=${from}-${to}` } })).arrayBuffer())), a = g.values; let hi = -1, at = 0, low = 1e9; for (let k = 0; k < a.length; k++) { if (a[k] > hi) { hi = a[k]; at = k; } if (a[k] < low) low = a[k]; }
  const lon = (k) => { const x = (k % g.nx) / 4; return x > 180 ? x - 360 : x; }; out.push(L[i], `min ${low} max ${hi.toFixed(3)} at ${90 - Math.floor(at / g.nx) / 4} N ${lon(at)} E`);
  const P = { "San Juan": [-66.1, 18.47], Harlingen: [-97.7, 26.2], Dakar: [-17.4, 14.7], "Bodele, Chad": [17.5, 17], "Cape Verde": [-23.6, 15], "mid Atlantic 12N 40W": [-40, 12], Cayenne: [-52.3, 4.9], Paris: [2.3, 48.9], "South Pole": [0, -90], Greenland: [-40, 72] };
  const { out: m } = pack("dust", "dust", g, { valid: 0 }), { box: [w, s, e, n], width: W, height: H } = MODELS.dust, y = (d) => Math.asinh(Math.tan((d * Math.PI) / 180));
  for (const [name, [x, d]] of Object.entries(P)) { const v = a[Math.round((90 - d) * 4) * g.nx + Math.round((((x % 360) + 360) % 360) * 4) % g.nx], c = Math.floor(((x - w) / (e - w)) * W), r = Math.floor(((y(n) - y(d)) / (y(n) - y(s))) * H), q = c >= 0 && c < W && r >= 0 && r < H ? m[r * W + c] : null; out.push(`${name}: file ${v.toFixed(3)}, map ${q ? FIELDS.dust.code.get(q).toFixed(3) : "outside"}`); }
  return new Response(out.join("\n"), { headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
}
