/* Temporary: values of the live models at a few towns. Test link only. */
import model, { PLACE } from "./model.mjs"; import { gunzipSync } from "node:zlib"; import { MODELS, FIELDS } from "../../My website/app/fields.js";
export default async (req, context) => {
  const ask = (params) => model(new Request("https://x/"), { params }), out = [], Y = (l) => Math.asinh(Math.tan((l * Math.PI) / 180)), T = { Harlingen: [-97.65, 26.23], SanJuan: [-66, 18.43], Minneapolis: [-93.2, 44.9], Seattle: [-122.3, 47.45] };
  for (const j of context.params.jobs.split(",")) { const [m, f, h] = j.split("_"), t = Date.now(); try {
    const l = await (await ask({ model: m })).json(), r = await ask({ model: m, run: l.run, field: f, hour: h }); if (!r.ok) { out.push([j, l.run, r.status, await r.text()]); continue; }
    if (f.startsWith("lines")) { const L = await r.json(); out.push([j, l.run, L.lines.length + " lines", L.centers.filter((c) => c[1] > 20 && c[1] < 55 && c[0] > -130 && c[0] < -60), Date.now() - t]); continue; }
    const b = gunzipSync(Buffer.from(await r.arrayBuffer())), c = b.indexOf(10), i = JSON.parse(b.subarray(0, c)), d = b.subarray(c + 1), [W, S, E, N] = MODELS[m].box;
    out.push([j, l.run, new Date(i.valid).toISOString(), Object.entries(T).map(([k, [lon, lat]]) => { const x = Math.floor(((lon - W) / (E - W)) * i.w), y = Math.floor(((Y(N) - Y(lat)) / (Y(N) - Y(S))) * i.h); let v = 0; for (let q = 0; q <= x; q++) v = (v + d[y * i.w + q]) & 255; return k + " " + (v ? FIELDS[f].code.get(v).toFixed(2) : "-"); }).join(", "), Date.now() - t]);
  } catch (e) { out.push([j, String(e)]); } }
  return Response.json(out, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/euro-check/:jobs" };
