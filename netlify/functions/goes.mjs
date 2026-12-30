/* The GOES satellites' single bands, for the weather app's map: NOAA's own pictures (STAR): the whole Earth as the satellite sees it, and a sharper one of the U.S., Mexico and the Caribbean.
   /api/goes/east/05/latest               -> { t }: the newest picture that is ready
   /api/goes/east/05/202612300501/1250    -> the sharper picture, 1250 or 2500 pixels wide, taken at minutes 1, 11, 21...
   /api/goes/east/05/202612300500/1808    -> the whole Earth, taken at minutes 0, 10, 20... */
const BIRDS = { east: "GOES19", west: "GOES18" }, UA = { "User-Agent": "MarceloWXTV weather app (marcelowx.com)" };
const address = (side, band, t, wide) => { const d = new Date(t), day = Math.floor((t - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, two = (n) => String(n).padStart(2, "0"), sector = wide === 1808 ? "FD" : "CONUS", tall = wide === 1808 ? wide : wide * 0.6; return `https://cdn.star.nesdis.noaa.gov/${BIRDS[side]}/ABI/${sector}/${band}/${d.getUTCFullYear()}${String(day).padStart(3, "0")}${two(d.getUTCHours())}${two(d.getUTCMinutes())}_${BIRDS[side]}-ABI-${sector}-${band}-${wide}x${tall}.jpg`; };
const no = (words, status, keep) => new Response(words, { status, headers: { "Cache-Control": keep ? `public, max-age=${keep}` : "no-store" } });
export default async (req, { params: { side, band, time, wide } }) => {
  if (!BIRDS[side] || !/^(0[1-9]|1[0-6])$/.test(band)) return no("Not here", 404);
  try {
    if (!wide) { // the whole Earth takes 10 minutes to scan and a few more to be ready
      let t = Math.floor(Date.now() / 6e5) * 6e5 - 6e5;
      for (let k = 0; k < 5; k++, t -= 6e5) { const r = await fetch(address(side, band, t, 1808), { method: "HEAD", headers: UA, signal: AbortSignal.timeout(8e3) }).catch(() => null); if (r?.ok) return new Response(JSON.stringify({ t }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=60", "Netlify-Vary": "query=none" } }); }
      throw Error("nothing in the last hour");
    }
    const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d[01])$/.exec(time), t = m && Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5]); if (!t || !(m[5][1] === "0" ? /^1808$/ : /^(1250|2500)$/).test(wide) || Date.now() - t > 864e5 || t > Date.now()) return no("Not here", 404);
    const r = await fetch(address(side, band, t, +wide), { headers: UA, signal: AbortSignal.timeout(15e3) }); if (!r.ok) return no("Not ready", 404, 60);
    return new Response(r.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=14400, immutable", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=14400", "Netlify-Vary": "query=none" } });
  } catch (e) { console.error("goes", side, band, String(e)); return no("This isn't available right now.", 502); }
};
export const config = { path: ["/api/goes/:side/:band/latest", "/api/goes/:side/:band/:time/:wide"] };
