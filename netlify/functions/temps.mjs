/* Highs and lows of the 48 connected states' capitals for the weather app's national temperature map: /api/temps -> { at, states: { TX: { "2026-12-30|1": high, "2026-12-30|0": low of that morning } } }
   One official answer of the National Weather Service (digital forecast). The order of the points is the order of ORDER */
const ORDER = "AL AZ AR CA CO CT DE FL GA ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
const NDFD = "https://digital.weather.gov/xml/sample_products/browser_interface/ndfdXMLclient.php?whichClient=NDFDgenLatLonList&listLatLon=32.38,-86.30%2033.45,-112.07%2034.75,-92.29%2038.58,-121.49%2039.74,-104.99%2041.76,-72.68%2039.16,-75.52%2030.44,-84.28%2033.75,-84.39%2043.62,-116.20%2039.78,-89.65%2039.77,-86.16%2041.59,-93.60%2039.05,-95.68%2038.19,-84.88%2030.46,-91.19%2044.31,-69.78%2038.98,-76.49%2042.36,-71.06%2042.73,-84.56%2044.95,-93.09%2032.30,-90.18%2038.58,-92.17%2046.59,-112.04%2040.81,-96.70%2039.16,-119.77%2043.21,-71.54%2040.22,-74.77%2035.68,-105.94%2042.65,-73.76%2035.78,-78.64%2046.82,-100.78%2039.96,-83.00%2035.49,-97.50%2044.94,-123.04%2040.26,-76.88%2041.83,-71.41%2034.00,-81.03%2044.37,-100.35%2036.17,-86.78%2030.27,-97.74%2040.78,-111.89%2044.26,-72.58%2037.54,-77.43%2047.04,-122.90%2038.34,-81.61%2043.07,-89.38%2041.14,-104.82&product=time-series&Unit=e&maxt=maxt&mint=mint";
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1].trim());
export function read(xml, now = Date.now()) {
  const layouts = {}, states = {};
  for (const t of all(xml, /<time-layout[^>]*>([\s\S]*?)<\/time-layout>/g)) layouts[all(t, /<layout-key>([^<]*)</g)[0]] = all(t, /<end-valid-time[^>]*>([^<]*)</g);
  for (const m of xml.matchAll(/<parameters applicable-location="point(\d+)">([\s\S]*?)<\/parameters>/g)) {
    const code = ORDER[m[1] - 1], temps = {};
    for (const t of m[2].matchAll(/<temperature([^>]*)>([\s\S]*?)<\/temperature>/g)) {
      const ends = layouts[/time-layout="([^"]*)"/.exec(t[1])?.[1]] || [], day = /type="maximum"/.test(t[1]);
      [...t[2].matchAll(/<value(?:\s[^>]*)?(?:\/>|>([^<]*)<\/value>)/g)].forEach(([, v], i) => { if (v?.trim() && ends[i] && Date.parse(ends[i]) > now) temps[ends[i].slice(0, 10) + (day ? "|1" : "|0")] = Number(v); });
    }
    if (code && Object.keys(temps).length) states[code] = temps;
  }
  return states;
}
export default async () => {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(NDFD, { signal: AbortSignal.timeout(14e3), headers: { "User-Agent": "MarceloWXTV weather app (marcelowx.com)" } }); if (!r.ok) throw Error(r.status);
      const states = read(await r.text()); if (Object.keys(states).length < ORDER.length * 0.7) throw Error("incomplete");
      return new Response(JSON.stringify({ at: Date.now(), states }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, durable, s-maxage=1800, stale-while-revalidate=600", "Netlify-Vary": "query=none" } });
    } catch (e) { console.error("temps", String(e)); }
  }
  return new Response("This isn't available right now.", { status: 502, headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/temps" };
