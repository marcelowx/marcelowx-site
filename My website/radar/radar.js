/* MarceloWXTV live radar: rain, wind velocity and lightning for the Rio Grande Valley and Puerto Rico.
   Rain and velocity: National Weather Service (opengeo.ncep.noaa.gov), read by the visitor's own browser.
   Lightning: NOAA's GOES-19 satellite, by way of /api/lightning/ (netlify/functions/lightning.mjs).
   Warnings: api.weather.gov. Map: NASA Blue Marble. No keys and no accounts.
   window.RADAR may set: base (folder of these files), demo (recorded storms, for a preview).
   With ?embed in the address it is the small version for the cards on the home and forecast pages (tools/radar.py, card). */
{
  const CFG = { base: "/radar/", demo: null, ...window.RADAR };
  const DEMO = CFG.demo;
  const EMBED = document.documentElement.classList.contains("embed"); // set at the top of the page
  const $ = (id) => document.getElementById(id);
  const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NWS = "https://opengeo.ncep.noaa.gov/geoserver/";
  const M = 20037508.342789244;
  const lonLat = (x, y) => [(x / M) * 180, (Math.atan(Math.sinh((y / M) * Math.PI)) * 180) / Math.PI];

  /* ---------- What each view shows ---------- */
  // radar: the NWS radar. site: where it stands. bbox: map window asked from the NWS, in web-mercator metres.
  const REGIONS = {
    valley: {
      radar: "kbro", site: [-97.4189, 25.916], bbox: [-11234633.5, 2655836.1, -10454633.5, 3321525.7], size: [1740, 1485],
      tz: "America/Chicago", view: [[-99.3, 25.6], [-96.6, 26.95]], area: "TX,GM",
    },
    "puerto-rico": {
      radar: "tjua", site: [-66.0781, 18.1156], bbox: [-7745780.4, 1718238.9, -6965780.4, 2383928.6], size: [1740, 1485],
      tz: "America/Puerto_Rico", view: [[-67.62, 17.5], [-65.02, 19.05]], area: "PR,VI,AM",
    },
  };
  if (DEMO) for (const k in DEMO.box) REGIONS[k].bbox = DEMO.box[k];
  if (EMBED) { // a card shows a little less of the map, so it asks for smaller, lighter pictures around the same radar
    REGIONS.valley.view = [[-99.2, 25.6], [-96.75, 26.9]]; REGIONS["puerto-rico"].view = [[-67.5, 17.6], [-65.1, 19]];
    for (const r of Object.values(REGIONS)) {
      const x = (r.bbox[0] + r.bbox[2]) / 2, y = (r.bbox[1] + r.bbox[3]) / 2;
      r.bbox = [x - 25e4, y - 24e4, x + 25e4, y + 24e4]; r.size = [834, 801];
    }
  }
  const LAYERS = { rain: "sr_bref", velocity: "sr_bvel", types: "bdhc" }; // the NWS names for each radar's lowest, sharpest scan, and for what each of its echoes is
  const FRAMES = EMBED ? 7 : 10; // scans in the loop
  const FLOOR = 14; // weakest rain echo drawn, in dBZ

  // [lon, lat, name, where the name sits, 1 = also on phones]. First in the list wins the space.
  const CITIES = {
    valley: [
      [-97.4975, 25.9017, "Brownsville", "bottom", 1], [-98.23, 26.2034, "McAllen", "top-left", 1],
      [-97.6961, 26.1906, "Harlingen", "top-left", 1], [-97.1681, 26.1118, "South Padre\nIsland", "top", 1],
      [-98.8203, 26.3798, "Rio Grande City", "top", 1], [-97.9908, 26.1595, "Weslaco", "bottom", 1],
      [-97.3964, 27.8006, "Corpus Christi", "left", 0], [-99.5075, 27.5064, "Laredo", "right", 0], [-100.3161, 25.6866, "Monterrey", "bottom", 1],
    ],
    "puerto-rico": [
      [-66.1057, 18.4655, "San Juan", "top", 1], [-66.6141, 18.0111, "Ponce", "bottom", 1], [-67.1396, 18.2011, "Mayagüez", "right", 1],
      [-66.7157, 18.4725, "Arecibo", "top", 1], [-66.0485, 18.2341, "Caguas", "bottom", 1],
      [-65.4418, 18.1263, "Vieques", "bottom", 1], [-65.3, 18.31, "Culebra", "top", 1],
      [-64.9307, 18.3419, "St. Thomas", "bottom", 0], [-68.3725, 18.5601, "Punta Cana", "left", 0],
    ],
  };
  // [lon, lat, English, Spanish, "sea" or "land", 1 = phones, 2 = wide screens, 3 = both]
  const PLACES = {
    valley: [
      [EMBED ? -96.98 : -96.9, EMBED ? 26.57 : 26.66, "Gulf of\nMexico", "Golfo de\nMéxico", "sea", 1], [-96.45, 26.4, "Gulf of\nMexico", "Golfo de\nMéxico", "sea", 2],
      [-98.75, 25.86, "MEXICO", "MÉXICO", "land", 3], [-98.55, 26.78, "TEXAS", "TEXAS", "land", 3],
    ],
    "puerto-rico": [[-66.35, 18.86, "Atlantic Ocean", "Océano Atlántico", "sea", 3], [-66.35, 17.62, "Caribbean Sea", "Mar Caribe", "sea", 3]],
  };

  /* ---------- Words ---------- */
  const many = (n) => n.toLocaleString("en-US");
  const TEXT = {
    en: {
      title: { rain: { valley: "Valley Radar", "puerto-rico": "Puerto Rico Radar" }, velocity: { valley: "Valley Velocity", "puerto-rico": "Puerto Rico Velocity" } },
      tab: { valley: "Valley", "puerto-rico": "Puerto Rico" }, layer: { rain: "Rain", velocity: "Velocity", bolt: "Lightning" },
      live: "Live", late: "Delayed", rec: "Recorded", other: "Español", light: "Light", heavy: "Heavy", toward: "Toward radar", away: "Away", radar: "Radar",
      play: "Play", pause: "Pause", time: "Radar time", tabs: "Choose a place", layers: "Choose what to show", map: "Radar map",
      weak: "Show everything the radar sees", tilt: "Tilt the map", clean: "Clean screen for recording", in: "Zoom in", out: "Zoom out",
      load: "Loading the radar…", old: "This browser can't draw the radar map. Try Safari or Chrome.",
      fail: "The radar isn't answering. Trying again…", site: "Open radar.weather.gov", open: "Open the full radar", leave: "Tap the map to go back",
      flashes: (n) => (n === 1 ? "1 lightning flash" : many(n) + " lightning flashes") + " in 10 min", noFlash: "No lightning in 10 min", badFlash: "Lightning isn't available right now",
      dry: "No rain here", quiet: "No rain or lightning here", badWarn: "Warnings couldn't be checked. See weather.gov",
      until: "Until", one: "warning on the map", many: "warnings on the map", now: "Latest", min: "min",
    },
    es: {
      title: { rain: { valley: "Radar del Valle", "puerto-rico": "Radar de Puerto Rico" }, velocity: { valley: "Velocidad en el Valle", "puerto-rico": "Velocidad en Puerto Rico" } },
      tab: { valley: "Valle", "puerto-rico": "Puerto Rico" }, layer: { rain: "Lluvia", velocity: "Velocidad", bolt: "Rayos" },
      live: "En vivo", late: "Atrasado", rec: "Grabado", other: "English", light: "Ligera", heavy: "Fuerte", toward: "Hacia el radar", away: "Se aleja", radar: "Radar",
      play: "Reproducir", pause: "Pausar", time: "Hora del radar", tabs: "Escoge un lugar", layers: "Escoge qué ver", map: "Mapa del radar",
      weak: "Mostrar todo lo que ve el radar", tilt: "Inclinar el mapa", clean: "Pantalla limpia para grabar", in: "Acercar", out: "Alejar",
      load: "Cargando el radar…", old: "Este navegador no puede mostrar el mapa del radar. Prueba con Safari o Chrome.",
      fail: "El radar no responde. Intentando otra vez…", site: "Abrir radar.weather.gov", open: "Abrir el radar completo", leave: "Toca el mapa para salir",
      flashes: (n) => (n === 1 ? "1 descarga eléctrica" : many(n) + " descargas eléctricas") + " en 10 min", noFlash: "Sin rayos en 10 min", badFlash: "Los datos de rayos no están disponibles",
      dry: "Sin lluvia aquí", quiet: "Sin lluvia ni rayos aquí", badWarn: "No se pudieron verificar los avisos. Mira weather.gov",
      until: "Hasta", one: "aviso en el mapa", many: "avisos en el mapa", now: "Último", min: "min",
    },
  };
  // event: [Spanish name (as on the alerts page), outline colour]
  const WARNINGS = {
    "Tornado Warning": ["Aviso de tornado", "#ff2d2d"], "Severe Thunderstorm Warning": ["Aviso de tormenta eléctrica severa", "#ffdc1a"],
    "Flash Flood Warning": ["Aviso de inundaciones repentinas", "#3dff6a"], "Special Marine Warning": ["Aviso marítimo especial", "#ff9b2f"],
    "Snow Squall Warning": ["Aviso de ráfagas de nieve", "#8fd6ff"], "Flood Advisory": ["Advertencia de inundaciones", "#1fd0bf"],
  };

  let lang = document.documentElement.lang === "es" ? "es" : "en";
  let T = TEXT[lang];
  const zone = (t, tz) => new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(t).find((p) => p.type === "timeZoneName").value;
  const clock = (t, tz) => {
    const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(t).replace(/\s/g, " ");
    return (lang === "es" ? s.replace("AM", "a.m.").replace("PM", "p.m.") : s) + " " + zone(t, tz);
  };
  const day = (t, tz) => {
    const s = new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { timeZone: tz, month: "short", day: "numeric", ...(DEMO ? { year: "numeric" } : { weekday: "short" }) }).format(t);
    return s[0].toUpperCase() + s.slice(1);
  };

  /* ---------- NWS colours back to numbers ----------
     The NWS paints its images with tables that move in straight lines between these stops.
     Rain: one shade per 0.5 dBZ, checked against the same San Juan scan from Iowa State's archive (within 1 dBZ).
     Velocity: one shade per 0.5 m/s, 129 = no motion, lower = toward the radar. Checked against the raw NWS files from five radars. */
  const STOPS = [
    [-10, 210, 212, 180], [-5, 175, 182, 180], [0, 147, 155, 181], [5, 98, 118, 168], [10, 67, 95, 160], [15, 93, 174, 207], [20, 82, 214, 162],
    [25, 14, 214, 20], [30, 11, 136, 15], [35, 9, 94, 9], [40, 255, 226, 0], [45, 255, 177, 0], [50, 255, 0, 0], [55, 177, 0, 0],
    [59.5, 113, 0, 0], [60, 255, 255, 255], [64.5, 255, 117, 255], [65, 228, 116, 252], [69.5, 225, 11, 227], [70, 178, 0, 255], [75, 105, 0, 219],
  ];
  const WIND_STOPS = [
    [2, 130, 4, 148], [26, 93, 5, 153], [36, 31, 2, 153], [37, 28, 8, 155], [47, 31, 102, 185], [57, 48, 224, 227],
    [75, 166, 236, 239], [77, 178, 238, 241], [78, 176, 239, 233], [88, 45, 251, 51], [98, 4, 204, 4], [115, 4, 119, 3],
    [118, 5, 105, 3], [119, 9, 102, 6], [128, 126, 117, 108], [129, 138, 116, 124], [130, 136, 104, 118], [139, 111, 3, 4],
    [141, 119, 0, 0], [154, 192, 0, 0], [160, 227, 1, 2], [170, 251, 86, 128], [180, 255, 156, 200], [181, 255, 163, 201],
    [190, 255, 223, 162], [191, 255, 227, 158], [209, 253, 146, 87], [212, 250, 133, 77], [232, 177, 70, 40], [255, 165, 60, 34],
  ];
  const mixStops = (stops, z) => {
    let i = 1;
    while (i < stops.length - 1 && stops[i][0] < z) i++;
    const a = stops[i - 1], b = stops[i], f = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
    return a.slice(1).map((v, k) => v + (b[k + 1] - v) * f);
  };
  const code = (z) => Math.max(1, Math.round((z + 10) * 3)); // rain: -10..75 dBZ -> 1..255. In both, 0 = nothing there
  function reader(shades) { // [[value to store, r, g, b], ...]
    const seen = new Int16Array(1 << 18).fill(-1); // colour (6 bits each) -> value
    return (r, g, b) => {
      const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
      if (seen[k] < 0) {
        let best = 1e9;
        for (const s of shades) { const d = (r - s[1]) ** 2 + (g - s[2]) ** 2 + (b - s[3]) ** 2; if (d < best) { best = d; seen[k] = s[0]; } }
      }
      return seen[k];
    };
  }
  const rainShades = [], windShades = [[1, 254, 0, 254]]; // 1 = the radar can't tell the speed there
  for (let z = -10; z <= 75; z += 0.5) rainShades.push([code(z), ...mixStops(STOPS, z)]);
  for (let v = 2; v < 256; v++) windShades.push([v, ...mixStops(WIND_STOPS, v)]);
  const TYPES = [ // 1 = birds and insects, ground, unknown. 2 = ice crystals, dry snow, wet snow, rain, heavy rain, big drops, graupel, hail, large hail, giant hail
    [1, 156, 156, 156], [1, 118, 118, 118], [1, 231, 0, 255], [1, 119, 0, 125], [2, 255, 176, 176], [2, 0, 255, 255], [2, 0, 144, 255], [2, 0, 251, 144],
    [2, 0, 187, 0], [2, 208, 208, 96], [2, 210, 132, 132], [2, 255, 0, 0], [2, 160, 20, 20], [2, 255, 255, 0],
  ];
  const READ = { rain: reader(rainShades), velocity: reader(windShades), types: reader(TYPES) };
  const pad = document.createElement("canvas"), pen = pad.getContext("2d", { willReadFrequently: true });
  async function decode(blob, value) {
    let im;
    try { im = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); } catch { im = await createImageBitmap(blob); }
    const w = (pad.width = im.width), h = (pad.height = im.height);
    pen.drawImage(im, 0, 0);
    if (im.close) im.close();
    const px = new Uint32Array(pen.getImageData(0, 0, w, h).data.buffer), out = new Uint8Array(w * h);
    let last = 0, v = 0;
    for (let i = 0; i < px.length; i++) {
      const p = px[i];
      if (p !== last) { last = p; v = p >>> 24 < 128 ? 0 : value(p & 255, (p >> 8) & 255, (p >> 16) & 255); }
      out[i] = v;
    }
    return { w, h, data: out };
  }

  // What isn't rain, snow or hail (wind turbines, birds, insects, ground) is hidden, by the types the radar itself gives its echoes.
  // It is kept only for the "everything" view, in gray. Tried on 11 radars: where it was raining, 96 to 99% of the rain stayed.
  function hideOthers(f, types, gap, km) { // gap: minutes between the scan and its types. km: how wide the picture is
    const { w, h, data } = f, hide = code(FLOOR - 4);
    if (!types || !types.data.some(Boolean)) { // no types to go by: only the weak echoes go
      for (let i = 0, weakest = code(18); i < data.length; i++) if (data[i] > hide && data[i] < weakest) data[i] = hide;
      return;
    }
    const W = types.w, H = types.h, rain = types.data.map((v) => +(v === 2)), on = code(FLOOR);
    const may = gap ? around(rain, W, H, Math.round((gap * W) / km)) : rain; // types from an earlier scan reach as far as a storm moves, about 1 km a minute
    const wet = rain.map((_, i) => +(may[i] > 0 && data[Math.floor(((Math.floor(i / W) + 0.5) * h) / H) * w + Math.floor((((i % W) + 0.5) * w) / W)] >= on));
    const near = around(wet, W, H, 2), keep = around(wet.map((v, i) => +(v && near[i] > 4)), W, H, 2); // a stray point doesn't count
    const far = ((w * 288) / km) ** 2; // past that the radar gives no types
    for (let y = 0, i = 0; y < h; y++) {
      const row = Math.floor((y * H) / h) * W, dy = (y - h / 2) ** 2;
      for (let x = 0; x < w; x++, i++) if (data[i] > hide && !keep[row + Math.floor((x * W) / w)] && (x - w / 2) ** 2 + dy < far) data[i] = hide;
    }
  }
  function around(on, W, H, R) { // how many points are set in the square that reaches R points out from each one
    const row = new Uint16Array(W * H), all = new Uint16Array(W * H);
    for (let y = 0; y < H; y++) for (let x = -R, n = 0; x < W; x++) {
      if (x + R < W) n += on[y * W + x + R];
      if (x > R) n -= on[y * W + x - R - 1];
      if (x >= 0) row[y * W + x] = n;
    }
    for (let x = 0; x < W; x++) for (let y = -R, n = 0; y < H; y++) {
      if (y + R < H) n += row[(y + R) * W + x];
      if (y > R) n -= row[(y - R - 1) * W + x];
      if (y >= 0) all[y * W + x] = n;
    }
    return all;
  }

  /* ---------- MarceloWXTV colour tables ---------- */
  const COLORS = [
    [10, 96, 190, 128], [18, 84, 214, 104], [24, 36, 184, 60], [29, 16, 144, 40], [34, 6, 100, 24], [36, 250, 232, 50], [42, 255, 190, 20], [46, 255, 128, 10],
    [50, 238, 24, 18], [55, 170, 0, 22], [60, 255, 90, 235], [70, 255, 235, 255],
  ];
  const WINDS = [ // mph: below 0 = toward the radar, green; above 0 = away, red
    [-110, 150, 120, 255], [-85, 90, 215, 255], [-65, 160, 255, 215], [-48, 70, 255, 90], [-28, 0, 184, 50], [-12, 0, 100, 36], [-3, 62, 88, 68],
    [0, 116, 116, 114], [3, 104, 72, 70], [12, 118, 8, 14], [28, 205, 0, 10], [48, 255, 66, 34], [65, 255, 160, 70], [85, 255, 230, 140], [110, 255, 255, 245],
  ];
  const mph = (v) => (v - 129) * 1.11847;
  let weak = false;
  function colorTable(kind) {
    const t = new Uint8Array(256 * 4);
    for (let i = 1; i < 256; i++) {
      let c, a;
      if (kind === "velocity") { c = i === 1 ? [104, 48, 146] : mixStops(WINDS, mph(i)); a = i === 1 ? 0.55 : 0.9; }
      else {
        const z = i / 3 - 10, low = weak ? 2 : FLOOR;
        c = z < FLOOR ? [118, 150, 172] : mixStops(COLORS, z);
        a = Math.min(1, Math.max(0, (z - low + 1.5) / 3));
        a = a * a * (3 - 2 * a) * (z < FLOOR ? 0.5 : 0.62 + 0.34 * Math.min(1, (z - FLOOR) / 9)); // thin at the edges, solid in the cores
      }
      t.set([c[0], c[1], c[2], a * 255], i * 4);
    }
    return t;
  }

  /* ---------- Map ---------- */
  const line = (id, k, color, width, more = {}) => ({ id, type: "line", source: "lines", filter: ["==", ["get", "k"], k], paint: { "line-color": color, "line-width": width }, layout: { "line-join": "round" }, ...more });
  const box = ([w, s, e, n]) => [lonLat(w, n), lonLat(e, n), lonLat(e, s), lonLat(w, s)];
  const picture = { "raster-brightness-max": 0.66, "raster-saturation": -0.12, "raster-contrast": 0.06, "raster-fade-duration": 0 };
  const sources = { lines: { type: "geojson", data: CFG.base + "borders.json" }, warnings: { type: "geojson", data: { type: "FeatureCollection", features: [] } } };
  const base = [];
  if (DEMO) {
    for (const [i, b] of DEMO.base.entries()) {
      sources["base" + i] = { type: "image", url: CFG.base + b.url, coordinates: box(b.bbox) };
      base.push({ id: "base" + i, type: "raster", source: "base" + i, paint: picture });
    }
  } else {
    sources.base = {
      type: "raster", tileSize: 256, maxzoom: 8,
      tiles: ["https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/2004-08-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg"],
    };
    base.push({ id: "base", type: "raster", source: "base", paint: { ...picture, "raster-fade-duration": 200 } });
  }
  let map;
  const options = {
    container: "map", attributionControl: false, interactive: !EMBED, minZoom: 1.1, maxZoom: 10.4, maxPitch: 66, renderWorldCopies: false, fadeDuration: 0,
    maxBounds: [[-178, -38], [-18, 79]], center: [-98, 26.2], zoom: 6,
    style: {
      version: 8, sources,
      sky: { "sky-color": "#04070d", "horizon-color": "#2d66ab", "fog-color": "#0a1422", "sky-horizon-blend": 0.75, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.75, "atmosphere-blend": 0 },
      layers: [
        { id: "ground", type: "background", paint: { "background-color": "#070b12" } }, ...base,
        line("county", "county", "rgba(255,255,255,.26)", 0.8, { minzoom: 5.4 }),
        line("edge", "edge", "rgba(255,255,255,.62)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.5]),
        line("state", "state", "rgba(255,255,255,.72)", ["interpolate", ["linear"], ["zoom"], 3, 0.7, 7, 1.6]),
        { id: "warn-fill", type: "fill", source: "warnings", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.1 } },
        { id: "warn-case", type: "line", source: "warnings", paint: { "line-color": "#000", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2.2, 6.5, 5.5], "line-opacity": 0.85 }, layout: { "line-join": "round" } },
        { id: "warn-line", type: "line", source: "warnings", paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 6.5, 2.8] }, layout: { "line-join": "round" } },
      ],
    },
  };
  try { map = new maplibregl.Map(options); } catch (e) { // no 3D graphics on this device, or the map library was blocked
    if (EMBED) { // a card shows the plain loop instead
      const r = REGIONS[location.hash.startsWith("#puerto-rico") ? "puerto-rico" : "valley"];
      document.body.replaceChildren(Object.assign(new Image(), { className: "loop", alt: document.title, src: `https://radar.weather.gov/ridge/standard/${r.radar.toUpperCase()}_loop.gif` }));
    } else { document.body.classList.add("bare"); note(T.old, true); }
    throw e;
  }
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  /* ---------- Radar layer: rain is smoothed, then coloured. Velocity is drawn as measured, since blending would invent speeds ---------- */
  const VERT = "attribute vec2 p;attribute vec2 q;uniform mat4 m;varying vec2 v;void main(){v=q;gl_Position=m*vec4(p,0.,1.);}";
  const FRAG = `precision highp float;varying vec2 v;uniform sampler2D a,z,lut;uniform vec2 size;uniform float fade,raw;
    float soft(sampler2D t,vec2 u){ // cubic B-spline in four reads, with some of the plain value kept so cores hold
      vec2 p=u*size-.5,f=fract(p),i=floor(p),g=1.-f;
      vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3;
      vec2 a0=(i+w1/s0-.5)/size,a1=(i+w3/s1+1.5)/size;
      float b=s0.y*(s0.x*texture2D(t,a0).r+s1.x*texture2D(t,vec2(a1.x,a0.y)).r)+s1.y*(s0.x*texture2D(t,vec2(a0.x,a1.y)).r+s1.x*texture2D(t,a1).r);
      return mix(b,texture2D(t,u).r,.28);
    }
    void main(){
      float d,s=0.;
      if(raw>.5)d=texture2D(a,(floor(v*size)+.5)/size).r;
      else{
        d=soft(a,v);if(fade<1.)d=mix(soft(z,v),d,fade);
        vec2 e=2.2/size;
        s=(texture2D(a,v+vec2(e.x,0.)).r-texture2D(a,v-vec2(e.x,0.)).r)+(texture2D(a,v+vec2(0.,e.y)).r-texture2D(a,v-vec2(0.,e.y)).r);
      }
      vec4 c=texture2D(lut,vec2(d*.99609+.00195,.5));
      vec2 q=min(v,1.-v);c.a*=smoothstep(0.,.035,min(q.x,q.y));if(c.a<.01)discard; // soft edge where the window ends
      gl_FragColor=vec4(min(c.rgb*(1.+clamp(s*.55,-.2,.2)),1.)*c.a,c.a);
    }`;
  const now = { region: null, product: "rain", i: 0, before: null, fadeAt: 0, table: null };
  const shelf = {}; // "valley rain" -> its scans, oldest first: { t, data, w, h, tex }
  const frames = () => shelf[now.region + " " + now.product] || [];
  const build = (gl, vs, fs, names) => {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
  };
  const fill = (gl, tex, format, w, h, data, filter) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE], ["MIN_FILTER", filter], ["MAG_FILTER", filter]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], v);
  };
  const layer = {
    id: "radar", type: "custom", renderingMode: "2d",
    onAdd(_, gl) {
      Object.assign(this, build(gl, VERT, FRAG, ["m", "a", "z", "lut", "size", "fade", "raw"]));
      this.at = [gl.getAttribLocation(this.p, "p"), gl.getAttribLocation(this.p, "q")];
      this.quad = gl.createBuffer(); this.lut = gl.createTexture();
    },
    render(gl, args) {
      const list = frames(), f = list[now.i];
      if (!f) return;
      gl.activeTexture(gl.TEXTURE0);
      if (now.table) { fill(gl, this.lut, gl.RGBA, 256, 1, now.table, gl.NEAREST); now.table = null; }
      let sent = 0;
      for (const g of [f, ...list]) { // the scan on screen first, then one more per draw
        if (!g.data || sent > 1) continue;
        fill(gl, (g.tex = gl.createTexture()), gl.LUMINANCE, g.w, g.h, g.data, gl.LINEAR); g.data = null; sent++;
      }
      const [w, s, e, n] = REGIONS[now.region].bbox.map((v, k) => (k % 2 ? (M - v) / (2 * M) : (v + M) / (2 * M)));
      gl.useProgram(this.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([w, n, 0, 0, e, n, 1, 0, w, s, 0, 1, e, s, 1, 1]), gl.DYNAMIC_DRAW);
      this.at.forEach((a, k) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, k * 8); });
      gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix);
      const raw = now.product === "velocity", old = now.before && now.before.tex ? now.before : f, fade = CALM || raw ? 1 : Math.min(1, (performance.now() - now.fadeAt) / 170);
      [[f.tex, "a"], [old.tex, "z"], [this.lut, "lut"]].forEach(([t, u], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.u[u], k); });
      gl.uniform2f(this.u.size, f.w, f.h); gl.uniform1f(this.u.fade, fade); gl.uniform1f(this.u.raw, raw ? 1 : 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.at.forEach((a) => gl.disableVertexAttribArray(a));
      if (fade < 1 || list.some((g) => g.data)) map.triggerRepaint();
    },
  };

  /* ---------- Lightning layer: a bolt on every spot with flashes, bigger where there are more, white when new, then violet ---------- */
  const STEP = 5 * 60e3, SPAN = 10 * 60e3; // lightning comes in five-minute pieces, and each flash stays on the map ten minutes
  const flash = { on: true, tried: false, got: {}, list: [], shown: "", data: null, sent: 0, t0: 0 };
  const boltArt = () => { // red = the bolt, green = its dark outline
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = 64; g.fillRect(0, 0, 64, 64);
    g.beginPath(); [[38, 5], [15, 36], [29, 36], [24, 59], [49, 26], [34, 26], [44, 5]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
    g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = "#0f0"; g.stroke(); g.fillStyle = "#f00"; g.fill();
    return new Uint8Array(g.getImageData(0, 0, 64, 64).data.buffer);
  };
  const bolts = {
    id: "bolts", type: "custom", renderingMode: "2d",
    onAdd(_, gl) {
      Object.assign(this, build(gl,
        "attribute vec4 p;uniform mat4 m;uniform float t,px;varying float age;void main(){age=clamp((t-p.z)/600.,0.,1.);gl_Position=m*vec4(p.xy,0.,1.);gl_PointSize=px*mix(1.,.72,age)*(1.+.16*min(log2(p.w),3.));}",
        `precision mediump float;varying float age;uniform sampler2D art;void main(){vec2 k=texture2D(art,gl_PointCoord).rg;float a=min(1.,k.r+k.g);if(a<.04)discard;
          vec3 c=age<.3?mix(vec3(1.),vec3(.74,.91,1.),age/.3):mix(vec3(.74,.91,1.),vec3(.6,.47,1.),(age-.3)/.7);
          float f=a*mix(1.,.75,age);gl_FragColor=vec4(c*k.r/max(a,.01)*f,f);}`, ["m", "t", "px", "art"]));
      this.at = gl.getAttribLocation(this.p, "p"); this.spots = gl.createBuffer();
    },
    render(gl, args) {
      if (!flash.on) return;
      const px = Math.min(25, Math.max(12, 13 + (map.getZoom() - 6.6) * 4)), t = (endOf() - flash.t0) / 1e3;
      pickBolts(t, px * 1.2);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spots);
      if (flash.data) { gl.bufferData(gl.ARRAY_BUFFER, flash.data, gl.DYNAMIC_DRAW); flash.sent = flash.data.length / 4; flash.data = null; }
      if (!flash.sent) return;
      gl.activeTexture(gl.TEXTURE0);
      if (!this.art) fill(gl, (this.art = gl.createTexture()), gl.RGBA, 64, 64, boltArt(), gl.LINEAR);
      gl.useProgram(this.p);
      gl.enableVertexAttribArray(this.at); gl.vertexAttribPointer(this.at, 4, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(this.u.m, false, args.defaultProjectionData.mainMatrix);
      gl.uniform1f(this.u.t, t); gl.uniform1f(this.u.px, px * map.getPixelRatio());
      gl.bindTexture(gl.TEXTURE_2D, this.art); gl.uniform1i(this.u.art, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.POINTS, 0, flash.sent);
      gl.disableVertexAttribArray(this.at);
    },
  };
  function endOf() { // lightning runs up to the next scan, or up to now on the latest one
    const list = frames(), f = list[now.i], next = list[now.i + 1];
    return f ? Math.min(next ? next.t : DEMO ? f.t + STEP : Date.now(), f.t + 12 * 60e3) : Date.now();
  }
  function sortFlashes() { // the pieces on hand, as one list for the place on screen, oldest first
    const keys = Object.keys(flash.got), all = [];
    flash.t0 = Math.min(...keys.map(Number));
    for (const k of keys) for (const [x, y, s] of flash.got[k][now.region] || []) all.push([x / 1e3, y / 1e3, (k - flash.t0) / 1e3 + s]);
    flash.list = all.sort((a, b) => a[2] - b[2]); flash.shown = "";
  }
  function pickBolts(t, size) { // one bolt per spot about its own size, for the newest flash there, so the radar stays readable
    const cell = size / (512 * 2 ** (Math.round(map.getZoom() * 4) / 4)), key = t + " " + cell;
    if (key === flash.shown) return;
    flash.shown = key;
    const spots = new Map();
    for (let i = flash.list.length - 1; i >= 0; i--) {
      const [lon, lat, s] = flash.list[i];
      if (s > t) continue;
      if (s < t - SPAN / 1e3) break;
      const x = (lon + 180) / 360, y = 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI), k = Math.floor(x / cell) + "," + Math.floor(y / cell), was = spots.get(k);
      if (was) was[3]++; else spots.set(k, [x, y, s, 1]);
    }
    flash.data = new Float32Array([...spots.values()].reverse().flat()); // newest drawn last, on top
  }
  function countFlashes() { // on the part of the map in view. null = not known
    const end = endOf();
    let files = DEMO ? Object.keys(flash.got).length : 0;
    for (const k in flash.got) if (+k > end - SPAN - STEP && +k <= end) files += flash.got[k].files;
    if (!files) return null;
    const b = map.getBounds(), [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], t = (end - flash.t0) / 1e3;
    let c = 0;
    for (const [x, y, z] of flash.list) if (z <= t && z >= t - SPAN / 1e3 && x > w && x < e && y > s && y < n) c++;
    return c;
  }
  let bolting = 0;
  async function loadFlashes() {
    if (!flash.on || !now.region) return;
    const mine = ++bolting, name = now.region;
    if (DEMO) {
      flash.got = {}; const d = await get(CFG.base + DEMO.flashes[name], "json").catch(() => null);
      if (mine !== bolting) return;
      if (d) flash.got[Date.parse(d.from)] = d;
    } else {
      const first = (frames()[0] || { t: Date.now() - 36e5 }).t - SPAN, want = [];
      for (let t = Math.floor(Date.now() / STEP) * STEP; t > first - STEP; t -= STEP) if (!(flash.got[t] && flash.got[t].final)) want.push(t);
      for (const k in flash.got) if (+k < first - 2 * STEP) delete flash.got[k];
      let good = 0;
      const next = async () => {
        while (want.length && mine === bolting) {
          const t = want.shift(), d = await get(`/api/lightning/${new Date(t).toISOString().slice(0, 16).replace(/\D/g, "")}`, "json", 20e3).catch(() => null);
          if (d && mine === bolting) { flash.got[t] = d; good++; if (good === 2) { sortFlashes(); info(); map.triggerRepaint(); } }
        }
      };
      await Promise.all([next(), next(), next(), next()]);
      if (mine !== bolting) return;
    }
    flash.tried = true;
    if (Object.keys(flash.got).length) sortFlashes();
    info(); map.triggerRepaint();
  }

  /* ---------- Getting the scans ---------- */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function get(url, type, ms = 25e3) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
    try {
      const r = await fetch(url, { signal: stop.signal, ...(type === "blob" || DEMO ? {} : { cache: "no-cache" }) });
      if (!r.ok) throw Error(r.status + " " + url);
      return await r[type]();
    } finally { clearTimeout(t); }
  }
  const pathOf = (name, kind) => { const r = REGIONS[name].radar; return `${r}/${r}_${LAYERS[kind]}`; };
  const typed = {}; // "valley" -> the scans whose echoes already have their types. The newest one gets them a minute or two later
  async function timesOf(path) { // oldest first
    const xml = await get(`${NWS}${path}/ows?service=wms&version=1.3.0&request=GetCapabilities`, "text");
    return (/<Dimension[^>]*name="time"[^>]*>([^<]+)</.exec(xml) || ["", ""])[1].split(",").map((s) => s.trim()).filter((s) => Date.parse(s)).sort();
  }
  async function scanTimes(name, kind) { // the scans the NWS holds right now
    if (DEMO) return DEMO.frames[name][kind].map((f) => f.t);
    const [all, sorted] = await Promise.all([timesOf(pathOf(name, kind)), kind === "rain" ? timesOf(pathOf(name, "types")).catch(() => []) : []]);
    if (!all.length) throw Error("No radar times");
    if (kind === "rain") typed[name] = sorted;
    return all.slice(-FRAMES);
  }
  // png8: under half the size of the plain PNG, with colours at most 7 of 255 apart (checked on 11 radars, two of them ours)
  const mapUrl = (path, r, size, t) => `${NWS}${path}/ows?service=WMS&version=1.1.1&request=GetMap&layers=${path.split("/")[1]}&styles=&format=image/png8&transparent=true&srs=EPSG:3857&width=${size[0]}&height=${size[1]}&bbox=${r.bbox}&time=${t}`;
  async function readImage(url, value) {
    for (let go = 0; ; go++) {
      try {
        const blob = await get(url, "blob");
        if (!/image/.test(blob.type)) throw Error("Not an image");
        return await decode(blob, value);
      } catch (e) { if (go) throw e; await wait(1200); }
    }
  }
  async function getFrame(name, kind, t) {
    const r = REGIONS[name], rec = DEMO && DEMO.frames[name][kind].find((f) => f.t === t), at = Date.parse(t);
    const [w, s, e, n] = r.bbox, wide = (e - w) / 1e3, tall = (n - s) / 1e3;
    let when = null, gap = 0; // the types of this scan, or of the closest one within 12 minutes
    if (kind === "rain" && !DEMO) for (const v of typed[name] || []) { const m = Math.abs(Date.parse(v) - at) / 6e4; if (m < 12 && (!when || m < gap)) { when = v; gap = m; } }
    const [f, types] = await Promise.all([
      readImage(rec ? CFG.base + rec.url : mapUrl(pathOf(name, kind), r, r.size, t), READ[kind]),
      when ? readImage(mapUrl(pathOf(name, "types"), r, [wide, tall].map((v) => Math.round(v / 0.9)), when), READ.types).catch(() => null) : null,
    ]);
    if (kind === "rain") { hideOthers(f, types, gap, wide); f.rain = countRain(f); }
    return { t: at, id: t, rough: kind === "rain" && !DEMO && (!types || gap > 0), ...f }; // rough: to be read again when its own types arrive
  }
  const CELL = 30;
  function countRain({ w, h, data }) { // how many points have rain in each square of 30 by 30
    const W = Math.ceil(w / CELL), n = new Uint16Array(W * Math.ceil(h / CELL)), on = code(FLOOR);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0, row = Math.floor(y / CELL) * W; x < w; x++, i++) if (data[i] >= on) n[row + Math.floor(x / CELL)]++;
    return n;
  }
  function anyRain() { // on the part of the map in view, in any scan of the loop
    const b = map.getBounds(), [w, s, e, n] = REGIONS[now.region].bbox;
    const across = (lon) => ((lon / 180) * M - w) / (e - w), down = (lat) => (n - (M / Math.PI) * Math.asinh(Math.tan((lat * Math.PI) / 180))) / (n - s);
    return frames().some((f) => {
      const W = Math.ceil(f.w / CELL), H = Math.ceil(f.h / CELL), cell = (v, size) => (v * size) / CELL;
      const x0 = Math.max(0, Math.floor(cell(across(b.getWest()), f.w))), x1 = Math.min(W, Math.ceil(cell(across(b.getEast()), f.w)));
      const y0 = Math.max(0, Math.floor(cell(down(b.getNorth()), f.h))), y1 = Math.min(H, Math.ceil(cell(down(b.getSouth()), f.h)));
      let c = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c += f.rain[y * W + x];
      return c > 36;
    });
  }
  function drop(f) { const gl = map.painter && map.painter.context && map.painter.context.gl; if (f.tex && gl) gl.deleteTexture(f.tex); f.data = f.tex = null; }

  let job = 0;
  async function load(name, kind, first, near) { // near: the moment on screen when another layer was chosen
    const mine = ++job, id = name + " " + kind;
    try {
      const want = await scanTimes(name, kind);
      if (mine !== job) return;
      const list = (shelf[id] = shelf[id] || []);
      const missing = want.filter((t) => !list.some((f) => f.id === t && !(f.rough && typed[name].includes(t)))).reverse(); // newest first
      if (near) missing.sort((a, b) => Math.abs(Date.parse(a) - near) - Math.abs(Date.parse(b) - near));
      const add = async (t) => {
        const f = await getFrame(name, kind, t).catch(() => null);
        if (!f || mine !== job) return;
        const again = list.findIndex((g) => g.id === t);
        if (again >= 0) { drop(list[again]); list[again] = f; return paint(); }
        const shown = frames()[now.i], onLast = !near && now.i >= list.length - 1;
        list.push(f); list.sort((a, b) => a.t - b.t);
        now.i = first && !shown ? list.length - 1 : onLast && f === list.at(-1) ? list.length - 1 : Math.max(0, list.indexOf(shown));
        note(); paint();
      };
      if (missing.length) await add(missing.shift());
      const next = async () => { while (missing.length && mine === job) await add(missing.shift()); };
      await Promise.all([next(), next(), next()]);
      if (mine !== job) return;
      const shown = list[now.i];
      for (const f of list.filter((f) => !want.includes(f.id))) { drop(f); list.splice(list.indexOf(f), 1); }
      now.i = Math.max(0, shown && list.includes(shown) ? list.indexOf(shown) : list.length - 1); now.before = null;
      if (!list.length) throw Error("No scans");
      paint(); run(); info(); if (first && !DEMO) loadFlashes();
    } catch (e) {
      if (mine !== job) return;
      if (!(shelf[id] || []).length) { note(T.fail, true); setTimeout(() => mine === job && load(name, kind, first, near), 15e3); }
      paint();
    }
  }

  /* ---------- Warnings, and the box that sums it all up ---------- */
  let warnings = null; // null = not checked yet, false = could not check, array = checked
  const corners = (g) => g.coordinates.flat(g.type === "Polygon" ? 1 : 2);
  async function loadWarnings(name) {
    const r = REGIONS[name];
    try {
      const all = DEMO ? { features: DEMO.warnings[name] || [] }
        : JSON.parse(await get(`https://api.weather.gov/alerts/active?status=actual&event=${encodeURIComponent(Object.keys(WARNINGS).join(","))}&area=${r.area}`, "text", 15e3));
      if (name !== now.region) return;
      const [w, n] = lonLat(r.bbox[0], r.bbox[3]), [e, s] = lonLat(r.bbox[2], r.bbox[1]);
      warnings = all.features.filter((f) => f.geometry && WARNINGS[f.properties.event] && corners(f.geometry).some(([x, y]) => x > w && x < e && y > s && y < n))
        .map((f) => ({ type: "Feature", geometry: f.geometry, properties: { event: f.properties.event, color: WARNINGS[f.properties.event][1], ends: f.properties.ends || f.properties.expires, area: f.properties.areaDesc || "" } }));
    } catch { if (name === now.region) warnings = false; }
    if (name === now.region) paintWarnings();
  }
  function paintWarnings() {
    const src = map.getSource("warnings");
    if (src) src.setData({ type: "FeatureCollection", features: warnings || [] });
    info();
  }
  const BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 1.5 5.5 13.5H11L9 22.5 18.5 10H12.8L16.8 1.5z"/></svg>';
  let said = "";
  function info() {
    const w = $("warn"), list = frames(), n = warnings ? warnings.length : 0, lines = [];
    const dry = now.product === "rain" && list.length && !anyRain(), z = flash.on ? countFlashes() : null;
    if (z === 0 && dry) lines.push(["", T.quiet]);
    else {
      if (z !== null) lines.push(["bolt", z ? T.flashes(z) : T.noFlash]);
      else if (flash.on && flash.tried) lines.push(["bolt", T.badFlash]);
      if (dry) lines.push(["", T.dry]);
    }
    if (n) lines.push([String(n), n === 1 ? T.one : T.many]); // it never says "no warnings": hurricane, surf or cold warnings cover whole counties and aren't drawn here
    else if (warnings === false) lines.push(["", T.badWarn]);
    w.classList.toggle("calm", !n && !z && warnings !== false);
    const text = lines.join("|");
    if (text === said) return;
    said = text; w.hidden = !lines.length;
    w.replaceChildren(...lines.map(([mark, words]) => {
      const row = el("span", words);
      if (mark === "bolt") row.insertAdjacentHTML("afterbegin", BOLT); else if (mark) row.prepend(el("b", mark));
      return row;
    }));
    tidy();
  }
  $("warn").onclick = () => {
    if (warnings === false) return void open("https://www.weather.gov/", "_blank", "noopener");
    if (!warnings || !warnings.length) return;
    const b = new maplibregl.LngLatBounds();
    warnings.forEach((f) => corners(f.geometry).forEach((c) => b.extend(c)));
    map.fitBounds(b, { padding: room(26), maxZoom: 9, pitch: map.getPitch() });
  };

  /* ---------- Banner, controls and labels ---------- */
  let playing = !CALM, timer = 0, asked = 0, pins = [], stamped = ""; // asked: when the scans were last looked for
  const wide = () => innerWidth >= 760 && innerHeight > 480;
  const room = (x = 0) => ({ top: 8 + x, bottom: (EMBED ? 60 : 8) + x, left: 8 + x, right: 8 + x }); // in a card, the box with the lightning count covers the bottom
  function note(text, link) {
    const n = $("note"); n.hidden = !text; n.replaceChildren(text || "");
    if (text && link) { const a = el("a", T.site); a.href = "https://radar.weather.gov/"; a.rel = "noopener"; if (EMBED) a.target = "_blank"; n.append(document.createElement("br"), a); }
  }
  function paint() {
    const r = REGIONS[now.region], list = frames(), f = list[now.i], last = list.at(-1);
    $("clock").textContent = f ? clock(f.t, r.tz) : ""; $("day").textContent = f ? day(f.t, r.tz) : "";
    const late = last && Date.now() - last.t > 25 * 60e3, b = $("badge");
    b.hidden = !last; b.className = "badge" + (DEMO ? " rec" : late ? " late" : ""); b.textContent = DEMO ? T.rec : late ? T.late : T.live;
    const s = $("time"); s.max = Math.max(1, list.length - 1); s.value = now.i; s.disabled = list.length < 2;
    s.style.setProperty("--p", (list.length > 1 ? (now.i / (list.length - 1)) * 100 : 100) + "%");
    s.setAttribute("aria-valuetext", f ? clock(f.t, r.tz) : "");
    $("ago").textContent = !f ? "" : f === last ? T.now : `−${Math.round((last.t - f.t) / 60e3)} ${T.min}`;
    const long = [$("badge"), $("clock"), $("day")].map((n) => n.textContent.length).join();
    if (long !== stamped) { stamped = long; sizes(); }
    info(); map.triggerRepaint();
  }
  function show(i) {
    const list = frames(); if (!list.length) return;
    now.before = list[now.i]; now.i = (i + list.length) % list.length; now.fadeAt = performance.now(); paint();
  }
  function run() {
    clearTimeout(timer);
    const p = $("go"); p.setAttribute("aria-label", playing ? T.pause : T.play);
    p.firstElementChild.innerHTML = playing ? '<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>' : '<path d="M6 3l15 9-15 9z"/>';
    if (!playing || resting() || frames().length < 2) return;
    timer = setTimeout(() => { show(now.i + 1); run(); }, now.i >= frames().length - 1 ? 1900 : 460);
  }
  function drawKey() {
    const c = $("scale"), wind = now.product === "velocity", t = colorTable(now.product), g = c.getContext("2d");
    const d = Math.min(3, devicePixelRatio || 1), w = (c.width = Math.max(60, c.clientWidth) * d), h = (c.height = Math.max(13, c.clientHeight) * d), TOP = 80;
    for (let x = 0; x < w; x++) {
      const f = x / (w - 1), k = Math.min(255, Math.max(2, Math.round(wind ? 129 + ((f * 2 - 1) * TOP) / 1.11847 : (FLOOR + 1 + (62 - FLOOR) * f + 10) * 3))) * 4;
      g.fillStyle = `rgb(${t[k]},${t[k + 1]},${t[k + 2]})`; g.fillRect(x, 0, 1, h);
    }
    if (wind && w / d > 120) { // speeds, in mph
      g.font = `800 ${11.5 * d}px "Inter Display","Segoe UI",Arial,sans-serif`; g.textBaseline = "middle"; g.lineWidth = 3 * d; g.strokeStyle = "rgba(0,0,0,.75)"; g.fillStyle = "#fff"; g.lineJoin = "round";
      for (const [v, s] of [[-80, "80"], [-40, "40"], [0, "0 mph"], [40, "40"], [80, "80"]]) {
        const x = ((v / TOP + 1) / 2) * w, a = v === -80 ? "left" : v === 80 ? "right" : "center"; g.textAlign = a;
        const at = [s, x + (a === "left" ? 5 : a === "right" ? -5 : 0) * d, h / 2 + 0.5 * d]; g.strokeText(...at); g.fillText(...at);
      }
    }
    now.table = t;
  }
  const HUG = { top: "bottom", bottom: "top", left: "right", right: "left", "top-left": "bottom-right" };
  const OFF = { top: [0, -8], bottom: [0, 8], left: [-10, 0], right: [10, 0], "top-left": [2, -6] };
  function pin(at, node, anchor, offset) { node.setAttribute("role", node.textContent ? "note" : "presentation"); node.setAttribute("aria-label", node.textContent); pins.push(new maplibregl.Marker({ element: node, anchor, offset }).setLngLat(at).addTo(map)); }
  let names = []; // [name, its dot], most important first
  function labels() {
    pins.forEach((p) => p.remove()); pins = []; names = [];
    const big = wide(), es = lang === "es" ? 3 : 2;
    const place = (at, text, side, kind) => {
      const d = el("div", ""), n = el("div", text); d.className = kind + "dot"; n.className = "city"; n.style.textAlign = "center";
      pin(at, d, "center"); pin(at, n, HUG[side], OFF[side]); names.push([n, d]);
    };
    if (now.product === "velocity") place(REGIONS[now.region].site, T.radar, "right", "site"); // speeds are toward or away from here
    for (const c of CITIES[now.region]) if (big || c[4]) place([c[0], c[1]], c[2], c[3], "");
    for (const p of PLACES[now.region]) if (p[5] & (big ? 2 : 1)) { const n = el("div", p[es]); n.className = p[4]; pin([p[0], p[1]], n, "center"); names.push([n]); }
    tidy();
  }
  function tidy() { // a name that would run off the map, under a button or into another name is left out
    const m = $("map").getBoundingClientRect(), used = [$("warn"), document.querySelector(".tools"), $("open").firstElementChild].filter((n) => n.offsetWidth).map((n) => n.getBoundingClientRect());
    for (const group of names) {
      const r = group[0].getBoundingClientRect();
      const ok = r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= m.bottom && !used.some((u) => r.left < u.right && u.left < r.right && r.top < u.bottom && u.top < r.bottom);
      if (ok) used.push(r);
      group.forEach((n) => (n.style.visibility = ok ? "" : "hidden"));
    }
  }
  function words() {
    T = TEXT[lang]; said = "";
    const wind = now.product === "velocity", set = (id, text) => ($(id).textContent = text);
    document.documentElement.lang = lang;
    document.body.classList.toggle("wind", wind);
    set("title", T.title[now.product][now.region]);
    document.querySelectorAll("#tabs button").forEach((b) => { b.textContent = T.tab[b.value]; b.setAttribute("aria-selected", b.value === now.region); });
    document.querySelectorAll("#layers button").forEach((b) => { b.lastElementChild.textContent = T.layer[b.value]; b.setAttribute("aria-pressed", b.value === "bolt" ? flash.on : b.value === now.product); });
    for (const k of ["tabs", "layers", "time", "map"]) $(k).setAttribute("aria-label", T[k]);
    for (const k of ["weak", "tilt", "clean", "in", "out"]) { $(k).setAttribute("aria-label", T[k]); $(k).title = T[k]; }
    set("kind", T.layer[now.product]); set("light", wind ? T.toward : T.light); set("heavy", wind ? T.away : T.heavy);
    const a = $("lang"), full = $("open"); a.textContent = T.other; a.lang = lang === "es" ? "en" : "es";
    full.href = location.pathname + "#" + now.region + (wind ? "-velocity" : ""); full.setAttribute("aria-label", T.open);
    sizes(); drawKey(); run(); labels(); paint();
  }
  function sizes() { // the title fits its line, and the map fills what the two bars leave
    const h = $("title"), stamp = $("clock").parentNode; h.style.fontSize = stamp.style.fontSize = "";
    if (innerWidth < 560) for (let s = parseFloat(getComputedStyle(stamp).fontSize), low = s * 0.75; s > low && stamp.scrollWidth > stamp.clientWidth + 1; ) stamp.style.fontSize = --s + "px";
    let px = parseFloat(getComputedStyle(h).fontSize);
    const least = px * 0.62, tight = () => h.scrollWidth > h.clientWidth + 1 || stamp.scrollWidth > stamp.clientWidth + 1;
    while (px > least && tight()) h.style.fontSize = --px + "px";
    const css = document.documentElement.style, top = $("banner").offsetHeight + "px", low = $("deck").offsetHeight + "px";
    if (css.getPropertyValue("--top") === top && css.getPropertyValue("--deck") === low) return;
    css.setProperty("--top", top); css.setProperty("--deck", low); map.resize();
  }
  function home(ms) { map.fitBounds(REGIONS[now.region].view, { padding: room(), pitch: map.getPitch(), bearing: 0, duration: CALM ? 0 : ms }); }
  function choose(name, kind) {
    const moved = now.region !== name, was = moved ? null : frames()[now.i], last = frames().at(-1);
    if (!moved && now.product === kind) return;
    clearTimeout(timer);
    now.region = name; now.product = kind; now.before = null; asked = Date.now();
    const list = frames(); now.i = Math.max(0, list.length - 1); // another layer opens on the same moment
    if (was) list.forEach((f, i) => { if (Math.abs(f.t - was.t) < Math.abs(list[now.i].t - was.t)) now.i = i; });
    if (moved) { warnings = null; if (Object.keys(flash.got).length) sortFlashes(); }
    note(list.length ? "" : T.load); words();
    if (moved) { home(0); loadWarnings(name); loadFlashes(); }
    load(name, kind, true, was && was !== last ? was.t : 0);
  }
  const address = () => location.replace("#" + now.region + (now.product === "velocity" ? "-velocity" : ""));
  document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { if (b.value === now.region) home(700); else { choose(b.value, now.product); address(); } }));
  document.querySelectorAll("#layers button").forEach((b) => (b.onclick = () => {
    if (b.value !== "bolt") { choose(now.region, b.value); return address(); }
    flash.on = !flash.on; b.setAttribute("aria-pressed", flash.on); info(); map.triggerRepaint(); loadFlashes();
  }));
  $("go").onclick = () => { playing = !playing; if (playing && now.i >= frames().length - 1) show(0); run(); };
  $("time").oninput = (e) => { playing = false; run(); show(+e.target.value); };
  $("weak").onclick = (e) => { weak = !weak; e.currentTarget.setAttribute("aria-pressed", weak); drawKey(); paint(); };
  $("tilt").onclick = (e) => { const up = map.getPitch() < 20; e.currentTarget.setAttribute("aria-pressed", up); map.easeTo({ pitch: up ? 58 : 0, duration: CALM ? 0 : 900 }); };
  $("in").onclick = () => map.zoomIn(); $("out").onclick = () => map.zoomOut();
  const clean = (on) => {
    document.body.classList.toggle("clean", on); sizes(); drawKey();
    if (on && !playing) { playing = true; run(); }
    if (on) { note(T.leave); setTimeout(() => $("note").textContent === T.leave && note(), 2200); }
    const go = on ? document.documentElement.requestFullscreen : document.exitFullscreen && document.fullscreenElement && document.exitFullscreen;
    if (go) Promise.resolve(go.call(on ? document.documentElement : document)).catch(() => {});
    setTimeout(() => home(500), 250);
  };
  $("clean").onclick = () => clean(true);
  if (EMBED) { $("open").hidden = false; document.querySelector(".brand").removeAttribute("href"); } // a tap on a card's map opens the full page, and a swipe still scrolls
  map.on("click", (e) => {
    if (document.body.classList.contains("clean")) return clean(false);
    const f = map.getLayer("warn-fill") && map.queryRenderedFeatures(e.point, { layers: ["warn-fill"] })[0];
    if (!f) return;
    const n = document.createElement("div"), p = f.properties;
    n.append(el("strong", lang === "es" ? WARNINGS[p.event][0] : p.event), el("p", `${T.until} ${clock(Date.parse(p.ends), REGIONS[now.region].tz)}`), ...(p.area ? [el("p", p.area)] : []));
    const card = new maplibregl.Popup({ maxWidth: "270px" }).setLngLat(e.lngLat).setDOMContent(n).addTo(map);
    document.body.classList.add("card"); // the side buttons step aside while it is open
    card.on("close", () => setTimeout(() => document.querySelector(".maplibregl-popup") || document.body.classList.remove("card")));
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("clean")) clean(false);
    if (e.target.closest("button,a,input,.maplibregl-canvas")) return;
    if (e.key === " ") { e.preventDefault(); $("go").click(); }
  });
  $("lang").onclick = (e) => { if (DEMO) { e.preventDefault(); lang = lang === "es" ? "en" : "es"; words(); } else e.currentTarget.href = e.currentTarget.pathname + location.hash; };
  let was = innerWidth, tick = 0;
  addEventListener("resize", () => { clearTimeout(tick); tick = setTimeout(() => { sizes(); drawKey(); if (Math.abs(innerWidth - was) > 40) { was = innerWidth; labels(); home(0); } map.triggerRepaint(); }, 160); });
  let away = false; // a card scrolled out of view
  function resting() { return document.hidden || away; }
  const refresh = () => { if (now.region && !resting()) { asked = Date.now(); load(now.region, now.product); loadWarnings(now.region); } };
  const wake = () => { if (resting()) return clearTimeout(timer); if (!DEMO && Date.now() - asked > 30e3) { refresh(); loadFlashes(); } if (now.region) run(); };
  document.addEventListener("visibilitychange", wake);
  if (EMBED) new IntersectionObserver((seen) => { away = !seen.at(-1).isIntersecting; wake(); }).observe($("map"));
  if (!DEMO) { setInterval(refresh, 90e3); setInterval(() => resting() || loadFlashes(), 45e3); }
  setInterval(() => now.region && paint(), 60e3);
  map.on("moveend", () => { tidy(); info(); });
  if (document.fonts) document.fonts.ready.then(() => { if (now.region) { sizes(); drawKey(); tidy(); map.triggerRepaint(); } });
  map.on("webglcontextrestored", () => location.reload());

  const start = () => { const h = location.hash.slice(1), fast = h.endsWith("-velocity"), r = fast ? h.slice(0, -9) : h; choose(REGIONS[r] ? r : now.region || CFG.start || "valley", fast ? "velocity" : "rain"); };
  map.on("load", () => { map.addLayer(layer, "county"); map.addLayer(bolts); start(); addEventListener("hashchange", start); });
  window.RADAR_MAP = map;
}
