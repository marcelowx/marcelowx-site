/* The model maps: which fields there are, how each number travels (1 to 255) and its colours.
   Used by the app and by netlify/functions/model.mjs, so both always agree. */
export const MODELS = {
  hrrr: { name: "HRRR", hours: Array.from({ length: 19 }, (_, i) => i), box: [-134.2, 20.9, -60.7, 53], width: 1500, height: 844, cover: [-125, 23, -66, 50] },
  gfs: { name: "GFS", hours: Array.from({ length: 41 }, (_, i) => i * 6), box: [-170, 0, -40, 66], width: 780, height: 532, cover: [-170, 0, -40, 66] },
  ecmwf: { name: "Euro", hours: Array.from({ length: 41 }, (_, i) => i * 6), box: [-170, 0, -40, 66], width: 780, height: 532, cover: [-170, 0, -40, 66] },
  aigfs: { name: "AIGFS", hours: Array.from({ length: 41 }, (_, i) => i * 6), box: [-170, 0, -40, 66], width: 780, height: 532, cover: [-170, 0, -40, 66] }, // made with artificial intelligence, by NOAA
  aifs: { name: "AI Euro", hours: Array.from({ length: 41 }, (_, i) => i * 6), box: [-170, 0, -40, 66], width: 780, height: 532, cover: [-170, 0, -40, 66] }, // the same, by ECMWF: its name is AIFS
  dust: { name: "NOAA", hours: Array.from({ length: 21 }, (_, i) => i * 6), box: [-125, 0, 0, 50], width: 500, height: 232, cover: [-125, 0, 0, 50] },
};
const THREES = Array.from({ length: 40 }, (_, i) => i * 3 + 3); // every 3 hours, to 5 days
const F = (k) => (k - 273.15) * 1.8 + 32;
const line = (lo, hi) => ({ put: (v) => 1 + Math.round((Math.min(hi, Math.max(lo, v)) - lo) * 254 / (hi - lo)), get: (n) => lo + ((n - 1) * (hi - lo)) / 254 });
const T = line(-60, 130), G = line(0, 110), C = line(0, 6000), V = line(-10, 60), Z = { put: (z) => Math.max(1, Math.min(255, Math.round((z + 10) * 3))), get: (n) => n / 3 - 10 };
const RAIN = { put: (v) => 1 + Math.round(254 * Math.sqrt(Math.min(20, Math.max(0, v)) / 20)), get: (n) => 20 * ((n - 1) / 254) ** 2 }; // finer steps for little rain
const TEMPS = [[-40, 236, 220, 255], [-20, 176, 130, 235], [0, 110, 80, 215], [15, 60, 90, 225], [32, 90, 190, 255], [33, 40, 165, 190], [45, 40, 175, 120], [55, 120, 200, 70], [65, 220, 220, 60], [75, 255, 180, 40], [85, 250, 110, 30], [95, 220, 40, 30], [105, 150, 10, 40], [120, 235, 90, 200]];
const RAINS = [[0.01, 130, 210, 150], [0.1, 60, 190, 80], [0.25, 20, 140, 50], [0.5, 250, 235, 60], [1, 255, 175, 30], [2, 250, 90, 25], [3, 215, 20, 30], [5, 150, 0, 60], [8, 225, 70, 215], [12, 255, 205, 255]];
// idx: what the NWS calls it in the list of the file. to: from its units to ours. ends: numbers under the colour bar
// euro: ECMWF's name for it, its level, and a factor that puts it in NOAA's units. since: rain is counted from the start, so take away the map from 6 hours before
// turn: ECMWF gives relative vorticity, and the Earth's own turn is added to match NOAA's
export const FIELDS = {
  // GFS has its own radar field, like HRRR. The free Euro files have none: it is worked out from the rate of rain or snow (kg/m2 each second -> mm an hour -> dBZ, Marshall and Palmer)
  refl: { models: ["hrrr", "gfs", "ecmwf"], hours: { gfs: THREES, ecmwf: THREES }, euro: ["tprate", null, 3600], dbz: true, idx: () => ":REFC:entire atmosphere:", to: (v) => v, code: Z, radar: true, none: 5, ends: ["15", "25", "35", "45", "55", "65 dBZ"] },
  rain6: { models: ["gfs", "ecmwf", "aigfs", "aifs"], from: 6, euro: ["tp", null, 1000], since: 6, idx: (h) => `:APCP:surface:${h - 6}-${h} hour acc`, to: (v) => v / 25.4, code: RAIN, stops: RAINS, none: 0.01, lines: "mslp", unit: "in", scale: [0.01, 5], ends: ["0.01", "0.25", "1", "2.5", "5 in"] },
  total: { models: ["hrrr", "gfs", "ecmwf", "aigfs", "aifs"], from: { hrrr: 1, gfs: 6, ecmwf: 6, aigfs: 6, aifs: 6 }, euro: ["tp", null, 1000], idx: (h) => (h % 24 ? `:APCP:surface:0-${h} hour acc` : `:APCP:surface:0-${h / 24} day acc`), to: (v) => v / 25.4, code: RAIN, stops: RAINS, none: 0.01, unit: "in", scale: [0.01, 12], ends: ["0.01", "0.75", "3", "6.5", "12 in"] },
  temp: { models: ["hrrr", "gfs", "ecmwf", "aigfs", "aifs"], euro: ["2t"], idx: () => ":TMP:2 m above ground:", to: F, code: T, stops: TEMPS, unit: "°", scale: [-20, 120], ends: ["−20°", "15°", "50°", "85°", "120°"] },
  dew: { models: ["hrrr", "gfs", "ecmwf", "aigfs", "aifs"], euro: ["2d"], idx: () => ":DPT:2 m above ground:", to: F, code: T, stops: [[-20, 110, 80, 60], [20, 170, 135, 95], [40, 215, 200, 160], [50, 150, 200, 150], [60, 40, 160, 90], [70, 0, 110, 140], [80, 90, 40, 170]], unit: "°", scale: [-10, 85], ends: ["−10°", "14°", "38°", "61°", "85°"] },
  gust: { models: ["hrrr", "gfs", "ecmwf"], from: { hrrr: 0, gfs: 0, ecmwf: 6 }, euro: ["10fg"], idx: () => ":GUST:surface:", to: (v) => v * 2.23694, code: G, stops: [[0, 40, 60, 90], [15, 60, 130, 170], [25, 80, 190, 130], [35, 235, 220, 70], [45, 250, 150, 40], [58, 225, 45, 40], [74, 170, 30, 140], [100, 245, 200, 255]], none: 8, unit: "mph", scale: [10, 90], ends: ["10", "30", "50", "70", "90 mph"] },
  cape: { models: ["hrrr", "gfs", "ecmwf"], euro: ["mucape"], idx: () => ":CAPE:surface:", to: (v) => v, code: C, stops: [[100, 90, 120, 140], [500, 80, 180, 110], [1000, 235, 225, 70], [2000, 250, 150, 40], [3000, 225, 45, 40], [4000, 190, 30, 150], [5500, 245, 190, 255]], none: 100, unit: "J/kg", scale: [100, 5000], ends: ["100", "1300", "2500", "3800", "5000 J/kg"] },
  upper: { models: ["gfs", "ecmwf", "aigfs", "aifs"], euro: ["vo", "500"], turn: true, idx: () => ":ABSV:500 mb:", to: (v) => v * 1e5, code: V, stops: [[12, 90, 110, 80], [16, 235, 225, 80], [22, 250, 150, 40], [30, 220, 40, 40], [40, 170, 40, 170]], none: 12, lines: "hgt", unit: "", scale: [12, 45], ends: ["12", "20", "29", "37", "45"] },
  // how much light the dust overhead takes away (aerosol optical depth at 550 nm)
  dust: { models: ["dust"], idx: (h) => `:AOTK:entire atmosphere:${h ? h + " hour fcst" : "anl"}:aerosol=Dust dry:`, to: (v) => v, code: line(0, 2.54), stops: [[0.08, 120, 100, 70], [0.2, 205, 170, 90], [0.4, 245, 190, 60], [0.6, 245, 135, 40], [0.9, 215, 65, 35], [1.4, 150, 30, 60]], none: 0.08, unit: "", scale: [0.08, 1.2], words: true, ends: ["", "", "", ""] },
};
export const hoursOf = (model, field) => { const f = FIELDS[field].from, from = typeof f === "object" ? f[model] : f || 0; return (FIELDS[field].hours?.[model] || MODELS[model].hours).filter((h) => h >= from); };
export const LINES = { // isobars every 4 mb, 500 mb heights every 6 dam
  mslp: { ecmwf: ["msl"], aifs: ["msl"], aigfs: ":PRMSL:mean sea level:", gfs: ":PRMSL:mean sea level:", hrrr: ":MSLMA:mean sea level:", to: (v) => v / 100, step: 4, blur: { gfs: 4, aigfs: 4, aifs: 4, ecmwf: 4, hrrr: 30 }, reach: 12, least: 2 },
  hgt: { ecmwf: ["gh", "500"], aifs: ["gh", "500"], aigfs: ":HGT:500 mb:", gfs: ":HGT:500 mb:", to: (v) => v / 10, step: 6, blur: { gfs: 3, aigfs: 3, aifs: 3, ecmwf: 3 }, reach: 12, least: 3 },
};
export const mixAt = (stops, v) => { let i = 1; while (i < stops.length - 1 && stops[i][0] < v) i++; const a = stops[i - 1], b = stops[i], f = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * f); };
