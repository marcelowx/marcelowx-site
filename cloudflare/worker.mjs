/* The weather app on Cloudflare (marcelowx.com itself stays on Netlify).
   Serves the app's files and runs the same data feeds as netlify/functions. Published from the cloudflare folder with: npx wrangler deploy */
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
import outlooks from "../netlify/functions/outlooks.mjs";
import overlays from "../netlify/functions/overlays.mjs";
export { Watch } from "./watch.mjs"; // phone alerts
export { Past } from "./past.mjs"; // the last 24 hours of the national radar

const SITE = "https://marcelowx.com", SHORTS = ["https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH-2IFehFse-CisJiPlqO9QA", SITE + "/youtube-shorts.xml"]; // YouTube often refuses Cloudflare, so the website's own copy is the second choice
const FEEDS = [[temps, ["/api/temps"]], [flashes, ["/api/flashes/:time"]], [surface, ["/api/surface/:what"]], [storms, [stormPaths.path].flat()], [air, ["/api/air"]], [floods, ["/api/floods", "/api/reports"]], [overlays, ["/api/overlays/:what"]], [outlooks, ["/api/outlook/:what", "/api/marine/:sea"]], [scans, ["/api/past/site/:radar/:kind/:hours", "/api/past/file/:key"]], [goes, ["/api/goes/:side/:band/latest", "/api/goes/:side/:band/:time/:wide"]], [tracks, ["/api/tracks/:radar"]], [risk, ["/api/risk", "/api/ghwo/:hazard/:day"]], [model, ["/api/model/:model/latest", "/api/model/:model/:run/:field/:hour", "/api/near/:model/:run/:field/:hour/:tile", "/api/pair/:model/:run/:field/:hour/:square"]]]
  .flatMap(([run, paths]) => paths.map((p) => [run, new URLPattern({ pathname: p })]));

/* The feeds say how long Netlify may keep an answer. Cloudflare's cache reads its own header, and only max-age lets it answer while it refreshes */
function kept(r) {
  const h = new Headers(r.headers), n = h.get("Netlify-CDN-Cache-Control"), age = /s-maxage=(\d+)/.exec(n || "")?.[1], stale = /stale-while-revalidate=(\d+)/.exec(n || "")?.[1];
  h.delete("Netlify-CDN-Cache-Control"); h.delete("Netlify-Vary");
  if (age) h.set("Cloudflare-CDN-Cache-Control", `public, max-age=${age}${stale ? `, stale-while-revalidate=${stale}` : ""}`);
  return new Response(r.body, { status: r.status, headers: h });
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url), bell = /^\/api\/push\/(key|state|save|stop|test|move)$/.exec(url.pathname)?.[1];
    if (bell) { // phone alerts: reading the key and the last check, or a phone's own request from this same site
      const asks = bell === "key" || bell === "state"; if (req.method !== (asks ? "GET" : "POST")) return new Response("Not like that", { status: 405 });
      if (!asks && req.headers.get("Origin") !== url.origin) return new Response("Only from the app", { status: 403 }); return env.WATCH.getByName("all").fetch(req);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Only reading here", { status: 405 });
    if (/^\/api\/past\/us(\/(conus|carib)\/\d{12})?$/.test(url.pathname)) return env.PAST.getByName("all").fetch(req);
    for (const [run, path] of FEEDS) { const m = path.exec({ pathname: url.pathname }); if (m) return kept(await run(req, { params: m.pathname.groups })); }
    if (url.pathname.startsWith("/api/")) return new Response("Not here", { status: 404 });
    if (url.pathname === "/youtube-shorts.xml") { let r = null; for (const u of SHORTS) if (!r?.ok) r = await fetch(u, { signal: AbortSignal.timeout(8e3) }).catch(() => null); return r?.ok ? new Response(r.body, { headers: { "Content-Type": "application/xml", "Cache-Control": "no-cache", "Cloudflare-CDN-Cache-Control": "public, max-age=600" } }) : new Response("Not available", { status: 502, headers: { "Cache-Control": "no-store" } }); }
    if (url.pathname === "/site/en" || url.pathname === "/site/es") { // the website's home page, as plain text: Marcelo's own words are read from it
      const r = await fetch(SITE + (url.pathname.endsWith("es") ? "/es/" : "/"), { signal: AbortSignal.timeout(8e3) }).catch(() => null);
      return r?.ok ? new Response(r.body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache", "Cloudflare-CDN-Cache-Control": "public, max-age=600" } }) : new Response("Not available", { status: 502, headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname === "/") return Response.redirect(url.origin + "/app/", 302);
    return Response.redirect(SITE + url.pathname, 302); // the articles and the other pages live on the website
  },
  async scheduled(event, env) { await Promise.allSettled([env.WATCH.getByName("all").nudge(), env.PAST.getByName("all").nudge()]); },
};
