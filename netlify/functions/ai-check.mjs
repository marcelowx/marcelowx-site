import { readGrib } from "../lib/grib.mjs";
const get = async (u, h) => { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(15e3) }); if (!r.ok) throw Error(r.status + " " + u); return r; };
const A = "https://noaa-nws-graphcastgfs-pds.s3.amazonaws.com/", E = "https://storage.googleapis.com/ecmwf-open-data/";
const stat = (g) => { let lo = 1e30, hi = -1e30, s = 0; for (const v of g.values) { if (v < lo) lo = v; if (v > hi) hi = v; s += v; } return { nx: g.nx, ny: g.ny, lon0: g.lon0, lat0: g.lat0, lo, hi, mean: s / g.values.length }; };
export default async (req, { params: { what } }) => {
  const d = new Date(Date.now() - 12 * 36e5), day = d.toISOString().slice(0, 10).replace(/-/g, ""), out = {}, tr = async (k, f) => { try { out[k] = await f(); } catch (e) { out[k] = "ERR " + e.message; } };
  if (what === "noaa") {
    const l = await (await get(`${A}?list-type=2&prefix=aigfs.${day}/&max-keys=1000`)).text(), keys = [...l.matchAll(/<Key>([^<]+)</g)].map((m) => m[1]); out.keys = keys.filter((k, i) => i < 6 || /f0(00|06|12)\.|f(240|384)/.test(k)); out.count = keys.length;
    const base = `${A}aigfs.${day}/00/model/atmos/grib2/aigfs.t00z.`;
    for (const h of ["000", "006", "024", "240"]) await tr("sfc" + h, async () => (await (await get(`${base}sfc.f${h}.grib2.idx`)).text()));
    await tr("pres", async () => (await (await get(`${base}pres.f024.grib2.idx`)).text()).split("\n").filter((x) => /:500 mb/.test(x)));
    await tr("dec", async () => { const L = out.sfc024.trim().split("\n"), o = {}; for (let i = 0; i < L.length; i++) { const a = +L[i].split(":")[1], b = L[i + 1] ? +L[i + 1].split(":")[1] - 1 : ""; try { o[L[i]] = stat(readGrib(new Uint8Array(await (await get(`${base}sfc.f024.grib2`, { Range: `bytes=${a}-${b}` })).arrayBuffer()))); } catch (e) { o[L[i]] = "ERR " + e.message; } } return o; });
  } else {
    for (const m of ["aifs-single", "ifs"]) for (const h of m === "ifs" ? [24] : [0, 6, 24, 240]) await tr(m + h, async () => {
      const base = `${E}${day}/00z/${m}/0p25/oper/${day}000000-${h}h-oper-fc`, L = (await (await get(base + ".index")).text()).trim().split("\n").map((x) => JSON.parse(x)), o = { sfc: L.filter((x) => x.levtype !== "pl").map((x) => x.param + "/" + x.levtype + "/" + (x.step || "")).join(" "), p500: L.filter((x) => x.levelist === "500").map((x) => x.param).join(" "), first: L[0] };
      if (h === 24) for (const p of ["tp", "2t", "2d", "msl", "sf"]) { const x = L.find((q) => q.param === p); if (x) try { o[p] = stat(readGrib(new Uint8Array(await (await get(base + ".grib2", { Range: `bytes=${x._offset}-${x._offset + x._length - 1}` })).arrayBuffer()))); } catch (e) { o[p] = "ERR " + e.message; } }
      return o; });
    await tr("last", async () => { const o = {}; for (const c of ["00", "06", "12", "18"]) for (const back of [0, 1]) { const dd = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10).replace(/-/g, ""); o[dd + c] = (await fetch(`${E}${dd}/${c}z/aifs-single/0p25/oper/${dd}${c}0000-240h-oper-fc.index`, { method: "HEAD" })).status; } return o; });
  }
  return Response.json(out, { headers: { "Cache-Control": "no-store" } });
};
