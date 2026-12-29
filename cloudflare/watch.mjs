/* The watch: one object that keeps the list of phones, asks the National Weather Service every minute about their places, and tells each phone once about each warning */
import { DurableObject } from "cloudflare:workers";
import { KINDS, known, message, newKeys, send, trial, wanted } from "./push.mjs";
const MINUTE = 6e4, PHONES = 10, SPOTS = 9, POINTS = 36; // small on purpose while it is a test: the free plan allows 50 requests each time
const say = (o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
const words = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const idOf = async (endpoint) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
const goodSub = (s) => s && known(s.endpoint) && s.endpoint.length < 1200 && /^[\w-]{86,88}$/.test(s.keys?.p256dh || "") && /^[\w-]{20,24}$/.test(s.keys?.auth || "");

export class Watch extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS phones (id TEXT PRIMARY KEY, sub TEXT, lang TEXT, kinds TEXT, places TEXT, origin TEXT, saved INTEGER, test INTEGER); CREATE TABLE IF NOT EXISTS told (phone TEXT, what TEXT, at INTEGER, PRIMARY KEY (phone, what)); CREATE TABLE IF NOT EXISTS notes (k TEXT PRIMARY KEY, v TEXT)");
  }
  note(k, v) { if (v === undefined) return JSON.parse(this.sql.exec("SELECT v FROM notes WHERE k = ?", k).toArray()[0]?.v ?? "null"); this.sql.exec("INSERT OR REPLACE INTO notes VALUES (?, ?)", k, JSON.stringify(v)); }
  async keys() { return this.note("keys") || (await this.ctx.blockConcurrencyWhile(async () => { if (!this.note("keys")) this.note("keys", await newKeys()); return this.note("keys"); })); } // made here once; the private half never leaves
  phones() { return this.sql.exec("SELECT * FROM phones ORDER BY saved").toArray().map((p) => ({ ...p, sub: JSON.parse(p.sub), kinds: JSON.parse(p.kinds), places: JSON.parse(p.places) })); }
  drop(id) { this.sql.exec("DELETE FROM phones WHERE id = ?", id); this.sql.exec("DELETE FROM told WHERE phone = ?", id); }
  async wake(at = Date.now() + 500) { const t = await this.ctx.storage.getAlarm(); if (t === null || t > at || t < Date.now() - 3 * MINUTE) await this.ctx.storage.setAlarm(at); }
  async nudge() { if (this.phones().length) await this.wake(Date.now() + MINUTE); } // every 10 minutes from outside, in case the chain ever broke

  async fetch(req) {
    const what = new URL(req.url).pathname.split("/").pop();
    if (req.method === "GET") return what === "key" ? say({ key: (await this.keys()).pub }) : say({ checked: this.note("checked"), failed: this.note("failed") });
    let d; try { const t = await req.text(); if (t.length > 8e3) throw 0; d = JSON.parse(t); } catch { return say({ error: "bad" }, 400); }
    if (!d || typeof d !== "object" || typeof d.endpoint !== "string") return say({ error: "bad" }, 400); const id = await idOf(d.endpoint);
    if (what === "stop") { this.drop(id); return say({ ok: true }); }
    if (what === "test") { const p = this.phones().find((x) => x.id === id); if (!p) return say({ error: "unknown" }, 404); const at = Date.now() + 1e4; this.sql.exec("UPDATE phones SET test = ? WHERE id = ?", at, id); await this.wake(at); return say({ ok: true }); }
    if (what === "move") { const p = this.phones().find((x) => x.id === id); if (!p || !goodSub(d.sub)) return say({ error: "unknown" }, 404); const to = await idOf(d.sub.endpoint); this.sql.exec("UPDATE OR REPLACE phones SET id = ?, sub = ? WHERE id = ?", to, JSON.stringify(d.sub), id); this.sql.exec("UPDATE OR REPLACE told SET phone = ? WHERE phone = ?", to, id); return say({ ok: true }); }
    if (what !== "save" || !goodSub(d.sub) || d.sub.endpoint !== d.endpoint) return say({ error: "bad" }, 400);
    const kinds = Object.keys(KINDS).filter((k) => Array.isArray(d.kinds) && d.kinds.includes(k));
    const places = (Array.isArray(d.places) ? d.places : []).slice(0, SPOTS).filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && /^[\w-]{1,24}$/.test(p.id)).map((p) => ({ id: p.id, name: words(p.name, 40), lat: +p.lat.toFixed(3), lon: +p.lon.toFixed(3) }));
    if (!kinds.length || !places.length) return say({ error: "empty" }, 400);
    const all = this.phones(), had = all.find((p) => p.id === id); if (!had && all.length >= PHONES) return say({ error: "full" }, 409);
    this.sql.exec("INSERT OR REPLACE INTO phones VALUES (?, ?, ?, ?, ?, ?, ?, ?)", id, JSON.stringify({ endpoint: d.sub.endpoint, keys: { p256dh: d.sub.keys.p256dh, auth: d.sub.keys.auth } }), d.lang === "es" ? "es" : "en", JSON.stringify(kinds), JSON.stringify(places), new URL(req.url).origin, Date.now(), had?.test ?? null);
    await this.wake(); return say({ ok: true });
  }

  async alarm() {
    const now = Date.now(); try { await this.round(now); } catch (e) { console.error("watch", String(e)); }
    const left = this.phones(); if (!left.length) return; const last = this.note("tried") || 0, next = Math.max(Date.now() + 1e3, last + MINUTE); await this.ctx.storage.setAlarm(Math.min(next, ...left.filter((p) => p.test).map((p) => Math.max(p.test, Date.now() + 1e3))));
  }
  async tell(keys, p, m, ttl) { try { const s = await send(keys, p.sub, m, ttl); if (s === 404 || s === 410) this.drop(p.id); return s; } catch (e) { console.warn("push", String(e)); return 0; } }
  async round(now) {
    const keys = await this.keys(), phones = this.phones();
    for (const p of phones) if (p.test && p.test <= now + 500) { this.sql.exec("UPDATE phones SET test = NULL WHERE id = ?", p.id); await this.tell(keys, p, trial(p.lang, p.origin), 300); }
    if (now - (this.note("tried") || 0) < 5e4 && !phones.some((p) => p.saved > (this.note("tried") || 0))) return; this.note("tried", now);
    const spots = new Map(); for (const p of phones) for (const q of p.places) { const k = q.lat + "," + q.lon; if (spots.has(k) || spots.size < POINTS) spots.set(k, null); }
    await Promise.all([...spots.keys()].map(async (k) => { try { const r = await fetch("https://api.weather.gov/alerts/active?status=actual&point=" + k, { signal: AbortSignal.timeout(15e3), headers: { "User-Agent": "MarceloWXTV weather app (marcelowx.com)", Accept: "application/geo+json" } }); if (!r.ok) throw Error(String(r.status)); const j = await r.json(); if (!Array.isArray(j.features)) throw Error("no list"); spots.set(k, j); } catch (e) { console.warn("alerts", String(e)); } }));
    const got = [...spots.values()].filter(Boolean).length; got === spots.size ? (this.note("checked", now), this.note("failed", null)) : this.note("failed", now);
    for (const p of phones) for (const q of p.places) {
      const j = spots.get(q.lat + "," + q.lon); if (!j) continue;
      for (const a of wanted(j, p.kinds, now)) {
        const base = q.id + " " + a.key, what = base + (a.top ? " E" : ""); if (this.sql.exec("SELECT 1 FROM told WHERE phone = ? AND what = ?", p.id, what).toArray().length) continue;
        const s = await this.tell(keys, p, message(a, q, p.lang, p.origin, now), (Date.parse(a.ends) - now) / 1e3);
        if (s >= 200 && s < 300) for (const w of new Set([base, what])) this.sql.exec("INSERT OR REPLACE INTO told VALUES (?, ?, ?)", p.id, w, now); // otherwise it is tried again in a minute
      }
    }
    this.sql.exec("DELETE FROM told WHERE at < ?", now - 15 * 864e5);
  }
}
