/* MarceloWXTV weather app: reading the radar pictures and drawing them.
   The number tables, the clutter filter and the shaders are the ones of the radar page (radar/radar.js), where they were
   checked against raw NWS files. If one is corrected there, correct it here too. */
export const M = 20037508.342789244;
export const FLOOR = 14; // weakest rain echo drawn, in dBZ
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
const pad = typeof document === "undefined" ? null : document.createElement("canvas"), pen = pad?.getContext("2d", { willReadFrequently: true }); // past-worker.js has no page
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

const COLORS = [
  [10, 96, 190, 128], [18, 84, 214, 104], [24, 36, 184, 60], [29, 16, 144, 40], [34, 6, 100, 24], [36, 250, 232, 50], [42, 255, 190, 20], [46, 255, 128, 10],
  [50, 238, 24, 18], [55, 170, 0, 22], [60, 255, 90, 235], [70, 255, 235, 255],
];
const WINDS = [ // mph: below 0 = toward the radar, green; above 0 = away, red
  [-110, 150, 120, 255], [-85, 90, 215, 255], [-65, 160, 255, 215], [-48, 70, 255, 90], [-28, 0, 184, 50], [-12, 0, 100, 36], [-3, 62, 88, 68],
  [0, 116, 116, 114], [3, 104, 72, 70], [12, 118, 8, 14], [28, 205, 0, 10], [48, 255, 66, 34], [65, 255, 160, 70], [85, 255, 230, 140], [110, 255, 255, 245],
];
const mph = (v) => (v - 129) * 1.11847;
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
      if(raw>.1){vec2 o=1.5/size,h=(floor(v*size)+.5)/size;if(min(min(texture2D(a,h+vec2(o.x,0.)).r,texture2D(a,h-vec2(o.x,0.)).r),min(texture2D(a,h+vec2(0.,o.y)).r,texture2D(a,h-vec2(0.,o.y)).r))<.0037)discard;} // models: 0 = outside the model, so its edge is cut clean
    d=soft(a,v);if(fade<1.)d=mix(soft(z,v),d,fade);
      vec2 e=2.2/size;
      s=(texture2D(a,v+vec2(e.x,0.)).r-texture2D(a,v-vec2(e.x,0.)).r)+(texture2D(a,v+vec2(0.,e.y)).r-texture2D(a,v-vec2(0.,e.y)).r);
    }
    vec4 c=texture2D(lut,vec2(d*.99609+.00195,.5));
    vec2 q=min(v,1.-v);c.a*=smoothstep(0.,.035,min(q.x,q.y));if(c.a<.01)discard; // soft edge where the window ends
    gl_FragColor=vec4(min(c.rgb*(1.+clamp(s*.55,-.2,.2)),1.)*c.a,c.a);
  }`;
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
const boltArt = () => { // red = the bolt, green = its dark outline
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 64; g.fillRect(0, 0, 64, 64);
  g.beginPath(); [[38, 5], [15, 36], [29, 36], [24, 59], [49, 26], [34, 26], [44, 5]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
  g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = "#0f0"; g.stroke(); g.fillStyle = "#f00"; g.fill();
  return new Uint8Array(g.getImageData(0, 0, 64, 64).data.buffer);
};

/* Precipitation type, by the radar itself: one number for each NWS colour, painted in the app's colours */
export const KINDS = [ // NWS colour, app colour, group
  [[156, 156, 156], [96, 100, 108], "other"], [[118, 118, 118], [96, 100, 108], "other"], [[231, 0, 255], [96, 100, 108], "other"], [[119, 0, 125], [96, 100, 108], "other"],
  [[255, 176, 176], [196, 170, 255], "ice"], [[0, 255, 255], [70, 190, 255], "snow"], [[0, 144, 255], [30, 120, 255], "wet"], [[0, 251, 144], [60, 214, 90], "rain"],
  [[0, 187, 0], [255, 214, 40], "heavy"], [[208, 208, 96], [255, 150, 40], "drops"], [[210, 132, 132], [240, 130, 190], "graupel"],
  [[255, 0, 0], [255, 40, 40], "hail"], [[160, 20, 20], [255, 40, 40], "hail"], [[255, 255, 0], [255, 40, 40], "hail"],
];
const KIND_READ = reader(KINDS.map((k, i) => [i + 1, ...k[0]]));
export const READ = { rain: reader(rainShades), velocity: reader(windShades), filter: reader(TYPES), types: KIND_READ };
export function learner() { // keeps a picture's own colours: each new one gets the next number. For the storm total
  const seen = new Map(), table = new Uint8Array(1024);
  return { table, value: (r, g, b) => {
    const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    if (!r && !g && !b) return 0;
    if (!seen.has(k)) { if (seen.size > 253) return 255; seen.set(k, seen.size + 1); table.set([r, g, b, 225], seen.size * 4); }
    return seen.get(k);
  } };
}
export function colorTable(kind) {
  const t = new Uint8Array(1024);
  if (kind === "types") { KINDS.forEach((k, i) => t.set([...k[1], k[2] === "other" ? 90 : 225], (i + 1) * 4)); return t; }
  for (let i = 1; i < 256; i++) {
    let c, a;
    if (kind === "velocity") { c = i === 1 ? [104, 48, 146] : mixStops(WINDS, mph(i)); a = i === 1 ? 0.55 : 0.9; }
    else {
      const z = i / 3 - 10;
      c = z < FLOOR ? [118, 150, 172] : mixStops(COLORS, z);
      a = Math.min(1, Math.max(0, (z - FLOOR + 1.5) / 3));
      a = a * a * (3 - 2 * a) * (z < FLOOR ? 0.5 : 0.62 + 0.34 * Math.min(1, (z - FLOOR) / 9));
    }
    t.set([c[0], c[1], c[2], a * 255], i * 4);
  }
  return t;
}
export { decode, hideOthers, mph, code, VERT, FRAG, build, fill, boltArt };
