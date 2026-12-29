/* Map overlays for the weather app
   /api/overlays/talks    the mesoscale discussions in effect: SPC's (severe storms, heavy snow, ice) and WPC's (heavy rain and flash flooding)
   /api/overlays/tropics  the National Hurricane Center's 7-day outlook: where a tropical system could form */
const AFOS = "https://mesonet.agron.iastate.edu/cgi-bin/afos/retrieve.py?fmt=text&limit=", SPC = "https://mapservices.weather.noaa.gov/vector/rest/services/outlooks/spc_mesoscale_discussion/MapServer/0/query?where=1%3D1&outFields=name,popupinfo&f=geojson", NHC = "https://mapservices.weather.noaa.gov/tropical/rest/services/tropical/NHC_tropical_weather/MapServer/";
const ask = async (url, wait = 9e3) => { const r = await fetch(url, { signal: AbortSignal.timeout(wait), headers: { "User-Agent": "MarceloWXTV weather app (marcelowx.com)" } }); if (!r.ok) throw Error(`${r.status} ${url}`); return r; };
/* "282110" (day, hour, minute, UTC) -> the moment closest to now */
export function moment(s, now) { const n = new Date(now), of = (m) => Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + m, +s.slice(0, 2), +s.slice(2, 4), +s.slice(4, 6)); return [-1, 0, 1].map(of).sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0]; }
const flat = (s) => (s || "").replace(/\s+/g, " ").trim(), paras = (s) => (s || "").replace(/\r/g, "").trim().split(/\n\s*\n/).map(flat).filter(Boolean).join("\n\n");
/* One discussion as the centers write it -> { kind, n, areas, about, from, to, chance, summary, text, ring } or null */
export function readTalk(raw, now = Date.now()) {
  const s = raw.replace(/\r/g, ""), id = /Mesoscale (Precipitation )?Discussion\s+(\d+)/i.exec(s), when = /Valid\s+(\d{6})Z\s*-\s*(\d{6})Z/i.exec(s), spots = /LAT\.\.\.LON((?:\s+\d{8})+)/i.exec(s); if (!id || !when || !spots) return null;
  const ring = spots[1].trim().split(/\s+/).map((c) => { const lat = +c.slice(0, 4) / 100, lon = +c.slice(4) / 100; return [-(lon < 50 ? lon + 100 : lon), lat]; }); if (ring.length < 3) return null;
  if (ring[0].join() !== ring.at(-1).join()) ring.push(ring[0]);
  const part = (re) => flat(re.exec(s)?.[1]), body = /^\s*SUMMARY\.\.\.([\s\S]*?)(?=\n\s*\n)/im.exec(s), more = /^\s*DISCUSSION\.\.\.([\s\S]*?)(?=\n\s*\.\.[A-Za-z/ ]+\.\.|\n\s*\.\.\.Please see|\n\s*ATTN\.\.\.)/im.exec(s);
  return { kind: id[1] ? "rain" : "storm", n: +id[2], areas: part(/Areas affected\.\.\.([\s\S]*?)\n\s*\n/i).replace(/\.\.\./g, ", "), about: part(/Concerning\.\.\.([\s\S]*?)\n\s*\n/i).replace(/\.\.\./g, ", "), from: moment(when[1], now), to: moment(when[2], now), chance: +(/Probability of Watch Issuance\.\.\.\s*(\d+)/i.exec(s)?.[1] ?? -1), summary: flat(body?.[1]), text: paras(more?.[1]).replace(/\n\n[A-Z][\w'./ -]{1,24}$/, '').slice(0, 6000), ring };
}
export const readTalks = (text, now = Date.now()) => { const seen = new Set(); return text.split(/[\x01\x03]/).map((t) => readTalk(t, now)).filter((t) => t && t.to > now && t.from < now + 36e5 && !seen.has(t.kind + t.n) && seen.add(t.kind + t.n)); };
const plain = (html) => (/<pre[^>]*>([\s\S]*?)<\/pre>/i.exec(html)?.[1] || "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
async function storms(now) { // SPC's own list and pages; the copy at Iowa State when that fails
  try { const j = await (await ask(SPC)).json(); if (!Array.isArray(j.features)) throw Error("no list"); return (await Promise.all(j.features.slice(0, 20).map(async ({ properties: p }) => { const n = /\d+/.exec(p.name || "")?.[0]; if (!n) return null; return readTalk(plain(await (await ask(`https://www.spc.noaa.gov/products/md/md${n.padStart(4, "0")}.html`)).text()), now); }))).filter((t) => t && t.to > now); }
  catch (e) { console.error("talks", String(e)); return readTalks(await (await ask(AFOS + "12&pil=SWOMCD")).text(), now); }
}
async function talks() {
  const now = Date.now(), [a, b] = await Promise.all([storms(now), ask(AFOS + "8&pil=FFGMPD").then((r) => r.text()).then((t) => readTalks(t, now))].map((p) => p.catch((e) => { console.error("talks", String(e)); return null; })));
  if (!a && !b) throw Error("both centers"); return [{ at: now, missing: [!a && "storm", !b && "rain"].filter(Boolean), list: [...(a || []), ...(b || [])] }, a && b ? 180 : 60];
}
/* Out of season the outlook sends one speck of 0% as a placeholder: it is left out */
export function readTropics(areas, spots, ways) {
  const P = (p) => ({ basin: p.basin || "", two: parseInt(p.prob2day) || 0, seven: parseInt(p.prob7day) || 0 }), big = (g) => { const c = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).flat(2), x = c.map((p) => p[0]), y = c.map((p) => p[1]); return Math.max(...x) - Math.min(...x) > 0.6 || Math.max(...y) - Math.min(...y) > 0.6; };
  const list = areas.filter((f) => f.geometry && big(f.geometry)).map((f) => ({ ...P(f.properties), geo: f.geometry })), real = (f) => f.geometry && list.some((a) => a.basin === f.properties.basin && a.seven === (parseInt(f.properties.prob7day) || 0));
  return { list, spots: spots.filter(real).map((f) => ({ ...P(f.properties), at: f.geometry.coordinates })), ways: ways.filter(real).map((f) => f.geometry) };
}
async function tropics() {
  const layer = async (n) => { const j = await (await ask(`${NHC}${n}/query?where=1%3D1&outFields=*&outSR=4326&geometryPrecision=2&f=geojson`)).json(); if (!Array.isArray(j.features)) throw Error("layer " + n); return j.features; };
  const [a, b, c] = await Promise.all([layer(3), layer(2), layer(398)]), t = [...a, ...b].map((f) => f.properties.idp_filedate).filter(Boolean); return [{ at: Date.now(), made: t.length ? Math.max(...t) : null, ...readTropics(a, b, c) }, 900];
}
export default async (req, { params }) => {
  const run = { talks, tropics }[params.what]; if (!run) return new Response("Not here", { status: 404 });
  try { const [d, keep] = await run(); return new Response(JSON.stringify(d), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${keep}, stale-while-revalidate=120`, "Netlify-Vary": "query=none" } }); }
  catch (e) { console.error("overlays", params.what, String(e)); return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } }); }
};
export const config = { path: "/api/overlays/:what" };
