/* Keeps the last 24 hours of the national radar mosaic, one small picture every 10 minutes, for the app's longer loops.
   /api/past/us -> { conus: [times], carib: [times] }     /api/past/us/conus/202612300530 -> that picture (mrms.mjs) */
import { DurableObject } from "cloudflare:workers";
import { packed, readMosaic } from "./mrms.mjs";
const HOME = "https://noaa-mrms-pds.s3.amazonaws.com/", NAME = "MergedReflectivityQCComposite_00.50", STEP = 6e5, KEEP = 145, AREAS = { conus: "CONUS", carib: "CARIB" };
const digits = (t) => new Date(t).toISOString().replace(/\D/g, ""), say = (o, s = 200, h = {}) => Response.json(o, { status: s, headers: { "Cache-Control": "no-store", ...h } });
export class Past extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec("CREATE TABLE IF NOT EXISTS pictures (area TEXT, t INTEGER, body BLOB, PRIMARY KEY (area, t)); CREATE TABLE IF NOT EXISTS missing (area TEXT, t INTEGER, tries INTEGER, PRIMARY KEY (area, t))"); }
  todo() { // newest first
    const top = Math.floor((Date.now() - 3 * 6e4) / STEP) * STEP, have = new Set(this.sql.exec("SELECT area || t AS k FROM pictures UNION SELECT area || t FROM missing WHERE tries > 3").toArray().map((r) => r.k)), out = [];
    for (let i = 0; i < KEEP; i++) for (const area in AREAS) if (!have.has(area + (top - i * STEP))) out.push([area, top - i * STEP]); return out;
  }
  async nudge() { if (this.todo().length) { const a = await this.ctx.storage.getAlarm(); if (a === null || a < Date.now() - 6e4) await this.ctx.storage.setAlarm(Date.now() + 100); } }
  async alarm() {
    const old = Math.floor(Date.now() / STEP) * STEP - KEEP * STEP; for (const x of ["pictures", "missing"]) this.sql.exec(`DELETE FROM ${x} WHERE t < ?`, old);
    const jobs = this.todo().slice(0, 4); for (const [area, t] of jobs) try { await this.add(area, t); } catch (e) { console.warn("past", area, digits(t), String(e)); this.sql.exec("INSERT INTO missing VALUES (?, ?, 1) ON CONFLICT (area, t) DO UPDATE SET tries = tries + 1", area, t); }
    if (jobs.length && this.todo().length) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
  async add(area, t) { // the first mosaic of those 10 minutes
    const s = digits(t), at = `${AREAS[area]}/${NAME}/${s.slice(0, 8)}/MRMS_${NAME}_${s.slice(0, 8)}-${s.slice(8, 11)}`, r = await fetch(`${HOME}?list-type=2&max-keys=1&prefix=${at}`, { signal: AbortSignal.timeout(1e4) }), key = /<Key>([^<]+)<\/Key>/.exec(await r.text())?.[1]; if (!key) throw Error("no file");
    const f = await fetch(HOME + key, { signal: AbortSignal.timeout(2e4) }); if (!f.ok) throw Error("file " + f.status); const [, h, m, c] = /-(\d\d)(\d\d)(\d\d)\.grib2/.exec(key), when = Date.UTC(s.slice(0, 4), s.slice(4, 6) - 1, s.slice(6, 8), h, m, c); this.sql.exec("INSERT OR REPLACE INTO pictures VALUES (?, ?, ?)", area, t, await packed(await readMosaic(f.body), when));
  }
  async fetch(req) {
    const [, area, s] = /\/api\/past\/us(?:\/(conus|carib)\/(\d{12}))?$/.exec(new URL(req.url).pathname) || []; if (!area) { await this.nudge(); const o = { conus: [], carib: [] }; for (const r of this.sql.exec("SELECT area, t FROM pictures ORDER BY t")) o[r.area].push(r.t); return say(o); }
    const t = Date.UTC(s.slice(0, 4), s.slice(4, 6) - 1, s.slice(6, 8), s.slice(8, 10), s.slice(10, 12)), r = this.sql.exec("SELECT body FROM pictures WHERE area = ? AND t = ?", area, t).toArray()[0]; if (!r) return say({ error: "none" }, 404);
    return new Response(r.body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "public, max-age=86400, immutable" } });
  }
}
