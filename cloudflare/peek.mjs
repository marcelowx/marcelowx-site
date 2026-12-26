/* Temporary: shows how the dust and air quality files look. Removed after the check */
const G = "https://noaa-gefs-pds.s3.amazonaws.com/gefs.", A = "https://s3-us-west-1.amazonaws.com/files.airnowtech.org/airnow/";
const text = (u) => fetch(u, { signal: AbortSignal.timeout(9e3) }).then(async (r) => (r.ok ? r.text() : `${r.status} ${u}`)).catch((e) => String(e));
export default async function peek() {
  const day = new Date(Date.now() - 12 * 36e5).toISOString().slice(0, 10).replace(/-/g, ""), base = `${G}${day}/12/chem/pgrb2ap25/gefs.chem.t12z.a2d_0p25.f024.grib2`, idx = await text(base + ".idx"), L = idx.trim().split("\n"), out = [base, idx];
  for (const want of [/AOTK.*Dust/, /PMTC|PM10|MASSDEN|PMTF/]) {
    const i = L.findIndex((l) => want.test(l)); if (i < 0) continue; const from = +L[i].split(":")[1], to = L[i + 1] ? +L[i + 1].split(":")[1] - 1 : from + 3e6;
    const r = await fetch(base, { headers: { Range: `bytes=${from}-${to}` } }), b = new Uint8Array(await r.arrayBuffer()), v = new DataView(b.buffer), s = []; let p = 16;
    while (p < b.length - 4) { const n = v.getUint32(p), k = b[p + 4]; s.push(`s${k}:${n}${k === 5 ? " tmpl " + v.getUint16(p + 9) + " points " + v.getUint32(p + 5) : k === 3 ? " grid " + [...b.slice(p, p + 72)].map((x) => x.toString(16).padStart(2, "0")).join("") : k === 4 ? " prod " + v.getUint16(p + 7) : ""}`); if (k === 7) break; p += n; }
    out.push(L[i], b.length + " " + s.join(" | "));
  }
  for (let k = 1; k < 4; k++) {
    const t = new Date(Date.now() - k * 36e5).toISOString().slice(0, 13).replace(/\D/g, ""), csv = await text(`${A}${t.slice(0, 4)}/${t.slice(0, 8)}/HourlyAQObs_${t}.dat`); if (/^\d{3} http/.test(csv)) { out.push(csv); continue; }
    const c = csv.split("\n"); out.push(t + " lines " + c.length, c[0], ...c.filter((l) => /,"?(PR|VI)"?,/.test(l) || (/,"?TX"?,/.test(l) && /,"?2[56]\.\d+"?,/.test(l)))); break;
  }
  out.push((await text(A + "today/reportingarea.dat")).split("\n").filter((l) => /\|(PR|VI)\||Brownsville|McAllen|Harlingen|Laredo/.test(l)).join("\n"));
  return new Response(out.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
