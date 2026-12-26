/* Temporary: which free model files can be read, how fast, and how they are packed. Test link only. */
const T = async (name, f) => { const s = Date.now(); try { return { name, ...(await f()), ms: Date.now() - s }; } catch (e) { return { name, error: String(e), ms: Date.now() - s }; } };
const pad = (n, k = 2) => String(n).padStart(k, "0"), get = async (u, h) => { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(9e3) }); if (!r.ok) throw Error(r.status + " " + u); return r; };
function sections(b) { const v = new DataView(b), out = {}; let p = 16; while (p < b.byteLength - 4) { const n = v.getUint32(p), s = v.getUint8(p + 4); if (s === 3) out.grid = v.getUint16(p + 12), out.points = v.getUint32(p + 6); if (s === 5) out.packing = v.getUint16(p + 9); p += n; if (s === 7) break; } return out; }
async function grib(base, idx, want) {
  const lines = (await (await get(base + idx)).text()).trim().split("\n"), i = lines.findIndex((l) => l.includes(want)); if (i < 0) throw Error("no field, have " + lines.slice(0, 3).join(" | "));
  const a = +lines[i].split(":")[1], z = lines[i + 1] ? +lines[i + 1].split(":")[1] - 1 : "", b = await (await get(base, { Range: `bytes=${a}-${z}` })).arrayBuffer();
  return { line: lines[i], bytes: b.byteLength, ...sections(b) };
}
export default async () => {
  const back = (h) => new Date(Date.now() - h * 36e5), D = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`, h1 = back(2), g = back(6), gh = pad(Math.floor(g.getUTCHours() / 6) * 6), e = back(9), eh = pad(Math.floor(e.getUTCHours() / 12) * 12);
  const hr = (f) => `https://noaa-hrrr-bdp-pds.s3.amazonaws.com/hrrr.${D(h1)}/conus/hrrr.t${pad(h1.getUTCHours())}z.wrfsfcf${f}.grib2`, gf = `https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.${D(g)}/${gh}/atmos/gfs.t${gh}z.pgrb2.0p25.f024`;
  const ec = `https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com/${D(e)}/${eh}z/ifs/0p25/oper/${D(e)}${eh}0000-24h-oper-fc`;
  const em = async (base) => { const l = (await (await get(base + ".index")).text()).trim().split("\n").map((x) => JSON.parse(x)), m = l.find((x) => x.param === "msl"), b = await (await get(base + ".grib2", { Range: `bytes=${m._offset}-${m._offset + m._length - 1}` })).arrayBuffer(); return { bytes: b.byteLength, params: [...new Set(l.map((x) => x.param))].join(" "), ...sections(b) }; };
  const p = `${D(e)}/${eh}z/ifs/0p25/oper/${D(e)}${eh}0000-24h-oper-fc`;
  return Response.json(await Promise.all([
    T("ecmwf aws", () => em("https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com/" + p)), T("ecmwf google", () => em("https://storage.googleapis.com/ecmwf-open-data/" + p)), T("ecmwf site", () => em("https://data.ecmwf.int/forecasts/" + p)),
    T("hiresw pr", async () => ({ text: (await (await get(`https://nomads.ncep.noaa.gov/pub/data/nccf/com/hiresw/prod/hiresw.${D(g)}/`)).text()).match(/hiresw[^"<>]*\.pr\.grib2/g)?.slice(-4) })),
    T("hiresw idx", () => grib(`https://nomads.ncep.noaa.gov/pub/data/nccf/com/hiresw/prod/hiresw.${D(back(12))}/hiresw.t${pad(back(12).getUTCHours() < 18 ? 6 : 18)}z.arw_2p5km.f12.pr.grib2`, ".idx", ":REFC:")),
    T("nam list", async () => ({ text: (await (await get(`https://noaa-nam-pds.s3.amazonaws.com/?list-type=2&prefix=nam.${D(g)}/nam.t${gh}z.prico&max-keys=6`)).text()).match(/<Key>[^<]+/g) })),
  ]), { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/model-check" };
