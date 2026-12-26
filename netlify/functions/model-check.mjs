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
  return Response.json(await Promise.all([
    T("hrrr reflectivity f06", () => grib(hr("06"), ".idx", ":REFC:")), T("hrrr temp f18", () => grib(hr("18"), ".idx", ":TMP:2 m above")), T("hrrr cape", () => grib(hr("06"), ".idx", ":CAPE:surface")), T("hrrr mslma", () => grib(hr("06"), ".idx", ":MSLMA:")),
    T("hrrr puerto rico? nam nest", () => grib(`https://noaa-nam-pds.s3.amazonaws.com/nam.${D(g)}/nam.t${gh}z.priconest.hiresf12.tm00.grib2`, ".idx", ":REFC:")),
    T("gfs prmsl", () => grib(gf, ".idx", ":PRMSL:")), T("gfs precip", () => grib(gf, ".idx", ":APCP:surface")), T("gfs 500", () => grib(gf, ".idx", ":HGT:500 mb:")),
    T("ecmwf msl", async () => { const l = (await (await get(ec + ".index")).text()).trim().split("\n").map((x) => JSON.parse(x)), m = l.find((x) => x.param === "msl"), b = await (await get(ec + ".grib2", { Range: `bytes=${m._offset}-${m._offset + m._length - 1}` })).arrayBuffer(); return { bytes: b.byteLength, params: [...new Set(l.map((x) => x.param))].join(" "), ...sections(b) }; }),
  ]), { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/model-check" };
