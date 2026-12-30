/* Reads older radar scans away from the screen, so the map stays smooth */
import { readScan, aim, lay, VALUES } from "./past.js";
import { hideOthers } from "./engine.js";
const aims = {};
const file = async (key) => { const r = await fetch("/api/past/file/" + key, { signal: AbortSignal.timeout(25e3) }); if (!r.ok) throw Error(key + " " + r.status); return readScan(new Uint8Array(await r.arrayBuffer())); };
onmessage = async ({ data: { n, kind, key, types, gap, box, w, h } }) => {
  try {
    const [s, k] = await Promise.all([file(key), types ? file(types).catch(() => null) : null]), point = (w, h) => (aims[[s.lat, s.lon, w].join()] ||= aim(s.lat, s.lon, box, w, h)), data = lay(s, point(w, h), VALUES[kind](s));
    if (kind === "rain") hideOthers({ w, h, data }, k && { w: w / 2, h: h / 2, data: lay(k, point(w / 2, h / 2), VALUES.filter()) }, gap, 780);
    postMessage({ n, data }, [data.buffer]); if (Object.keys(aims).length > 6) for (const x of Object.keys(aims).slice(0, 2)) delete aims[x];
  } catch (e) { postMessage({ n, error: String(e) }); }
};
