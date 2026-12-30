/* The app's data feeds. The light ones run in the Worker itself. The heavy ones (they read big NOAA files) run at a "desk", a Durable Object:
   on the free plan a Worker gets 10 milliseconds of work for each request and a Durable Object 30 seconds. There are several desks, so jobs don't wait for each other. */
import { DurableObject } from "cloudflare:workers";
import flashes from "../netlify/functions/flashes.mjs";
import surface from "../netlify/functions/surface.mjs";
import storms, { config as stormPaths } from "../netlify/functions/storms.mjs";
import model from "../netlify/functions/model.mjs";
import air from "../netlify/functions/air.mjs";
import risk from "../netlify/functions/risk.mjs";
import floods from "../netlify/functions/floods.mjs";
import tracks from "../netlify/functions/tracks.mjs";
import temps from "../netlify/functions/temps.mjs";
import scans from "../netlify/functions/scans.mjs";
import goes from "../netlify/functions/goes.mjs";
import aicheck from "../netlify/functions/ai-check.mjs";
import outlooks from "../netlify/functions/outlooks.mjs";
import overlays from "../netlify/functions/overlays.mjs";

const LIGHT = [[scans, ["/api/past/file/:key"]], [goes, ["/api/goes/:side/:band/latest", "/api/goes/:side/:band/:time/:wide"]]]; // they only pass a file along
const HEAVY = [[aicheck, ["/api/ai-check/:what"]], [temps, ["/api/temps"]], [flashes, ["/api/flashes/:time"]], [surface, ["/api/surface/:what"]], [storms, [stormPaths.path].flat()], [air, ["/api/air"]], [floods, ["/api/floods", "/api/reports"]], [overlays, ["/api/overlays/:what"]], [outlooks, ["/api/outlook/:what", "/api/marine/:sea"]], [scans, ["/api/past/site/:radar/:kind/:hours"]], [tracks, ["/api/tracks/:radar"]], [risk, ["/api/risk", "/api/ghwo/:hazard/:day"]], [model, ["/api/model/:model/latest", "/api/model/:model/:run/:field/:hour", "/api/near/:model/:run/:field/:hour/:tile", "/api/pair/:model/:run/:field/:hour/:square"]]];
const FEEDS = [[LIGHT, false], [HEAVY, true]].flatMap(([all, heavy]) => all.flatMap(([run, paths]) => paths.map((p) => ({ run, heavy, path: new URLPattern({ pathname: p }) }))));
const DESKS = 12, AT_ONCE = 3; // jobs at one desk share its memory
const find = (pathname) => { for (const f of FEEDS) { const m = f.path.exec({ pathname }); if (m) return { ...f, params: m.pathname.groups }; } return null; };

/* The answer to a feed's address, or null when it isn't one */
export async function feed(req, env) {
  const { origin, pathname } = new URL(req.url), f = find(pathname); if (!f) return null; if (!f.heavy) return f.run(req, { params: f.params });
  let n = 7; for (const c of pathname) n = (n * 31 + c.charCodeAt(0)) % 1000003;
  try { return await env.DESK.getByName("desk " + (n % DESKS)).fetch(origin + pathname); } catch (e) { console.error("desk", pathname, String(e)); return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } }); }
}
export class Desk extends DurableObject {
  busy = 0; line = [];
  async fetch(req) {
    const f = find(new URL(req.url).pathname); if (!f) return new Response("Not here", { status: 404 });
    if (this.busy >= AT_ONCE) await new Promise((go) => this.line.push(go)); else this.busy++;
    try { return await f.run(req, { params: f.params }); } finally { const next = this.line.shift(); if (next) next(); else this.busy--; }
  }
}
