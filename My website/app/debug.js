import { MODELS, FIELDS } from "./fields.js"; import { modelTable } from "./map.js"; import { FLOOR } from "./engine.js";
const o = document.getElementById("o"), q = new URLSearchParams(location.search), jobs = (q.get("m") || "hrrr temp 1,hrrr refl 1,gfs rain6 24,gfs upper 24").split(","), SPOTS = { Harlingen: [-97.65, 26.23], SanJuan: [-66.0, 18.43], Denver: [-104.76, 39.71], Minneapolis: [-93.2, 44.9], Atlanta: [-84.4, 33.7] };
const Y = (l) => Math.asinh(Math.tan((l * Math.PI) / 180)), lines = await (await fetch("/radar/borders.json")).json();
for (const j of jobs) { const [m, f, h] = j.split(" "); try {
  const { run, start } = await (await fetch(`/api/model/${m}/latest`)).json(), t0 = performance.now(), b = await (await fetch(`/api/model/${m}/${run}/${f}/${h}`)).blob(), t1 = performance.now();
  const all = new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), c = all.indexOf(10), info = JSON.parse(new TextDecoder().decode(all.subarray(0, c))), d = all.slice(c + 1);
  for (let y = 0, p = 0; y < info.h; y++) for (let x = 0, w = 0; x < info.w; x++, p++) w = d[p] = (d[p] + w) & 255;
  const [W, S, E, N] = MODELS[m].box, at = ([lon, lat]) => [((lon - W) / (E - W)) * info.w, ((Y(N) - Y(lat)) / (Y(N) - Y(S))) * info.h];
  o.textContent += `${j} run ${run} valid ${new Date(info.valid).toISOString()} ${(b.size / 1024) | 0}KB ${(t1 - t0) | 0}ms | ` + Object.entries(SPOTS).map(([k, v]) => { const [x, y] = at(v), n = d[(y | 0) * info.w + (x | 0)]; return k + " " + (n ? FIELDS[f].code.get(n).toFixed(1) : "-"); }).join(", ") + "\n";
  const cv = Object.assign(document.createElement("canvas"), { width: info.w, height: info.h }), g = cv.getContext("2d"), im = g.createImageData(info.w, info.h), T = modelTable(f);
  for (let i = 0; i < d.length; i++) im.data.set(T.subarray(d[i] * 4, d[i] * 4 + 4), i * 4);
  g.putImageData(im, 0, 0); g.lineWidth = info.w / 700; g.strokeStyle = "#fff"; const draw = (c) => { g.beginPath(); c.forEach((p) => g.lineTo(...at(p))); g.stroke(); };
  for (const F of lines.features) if (F.properties.k !== "county") { const G = F.geometry; (G.type === "LineString" ? [G.coordinates] : G.coordinates).forEach(draw); }
  if (FIELDS[f].lines) { const L = await (await fetch(`/api/model/${m}/${run}/lines-${FIELDS[f].lines}/${h}`)).json(); g.strokeStyle = "#ff0"; g.fillStyle = "#ff0"; g.font = "bold 13px sans-serif"; for (const [v, c] of L.lines) { draw(c); g.fillText(v, ...at(c[c.length >> 1])); } g.font = "bold 20px sans-serif"; for (const [x, y, v, k] of L.centers) { g.fillStyle = k === "H" ? "#6af" : "#f55"; g.fillText(k + v, ...at([x, y])); } }
  cv.style.cssText = "width:590px;display:block;margin:4px 0"; document.body.append(j, cv);
} catch (e) { o.textContent += j + " " + e + "\n"; } }
o.textContent += "DONE";
