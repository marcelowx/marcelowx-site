/* Living hurricane behind the home page title: the clouds turn around the eye, lightning glows
   inside them, and a storm track draws itself. Decoration only; the still picture stays if
   anything here can't run. A pause button is always there, and "reduce motion" starts paused. */
(function () {
  var header = document.querySelector('header');
  if (!header || !window.requestAnimationFrame) return;
  var es = (document.documentElement.lang || '').slice(0, 2) === 'es';
  var W = 1916, H = 821, EYE = [1310, 632];
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');

  var sky = document.createElement('canvas'), art = document.createElement('canvas');
  sky.className = art.className = 'hero-fx';
  sky.setAttribute('aria-hidden', 'true'); art.setAttribute('aria-hidden', 'true');
  var gl = sky.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  var pen = art.getContext('2d');
  if (!gl || !pen) return;

  var VERT = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;varying vec2 v;uniform sampler2D pic;uniform vec4 box;uniform float t;',
    'uniform vec4 bolt[3];uniform vec2 calm;uniform float mid;',
    'const vec2 S=vec2(1916.,821.);const vec2 E=vec2(1310.,632.);const float K=.56;',
    'vec2 turn(vec2 p,float w,float s){vec2 d=(p-E)/vec2(1.,K);float a=w*s;float c=cos(a),n=sin(a);',
    ' return E+vec2(c*d.x-n*d.y,n*d.x+c*d.y)*vec2(1.,K);}',
    'vec3 at(vec2 p){p.y=804.-abs(804.-p.y);return texture2D(pic,clamp(p/S,.001,.999)).rgb;}',
    'void main(){vec2 p=box.xy+vec2(v.x,1.-v.y)*box.zw;vec2 d=(p-E)/vec2(1.,K);float r=length(d);',
    ' float w=.20/(1.+r/230.)*(1.-smoothstep(560.,980.,r));',
    ' float T=7.;float f=fract(t/T),g=fract(t/T+.5);',
    /* sampling clockwise from each point makes the clouds move counterclockwise, as in the Northern Hemisphere */
    ' vec3 A=at(turn(p,w,(f-.5)*T)),B=at(turn(p,w,(g-.5)*T));vec3 c=mix(A,B,abs(f*2.-1.));',
    ' float l=max(c.r,max(c.g,c.b));',
    ' c=pow(c,vec3(.80))*1.28;',
    ' for(int i=0;i<3;i++){vec2 q=(p-bolt[i].xy)/vec2(1.,.7);float k=exp(-dot(q,q)/(2.*bolt[i].z*bolt[i].z))*bolt[i].w;',
    '  c+=vec3(1.,.80,.78)*k*(.10+1.25*l*l+.55*l);}',
    ' vec2 m=(v-vec2(.5,mid))/calm;float q=1.-smoothstep(.45,1.25,length(m));',
    ' c*=mix(.95,.27,q);c*=mix(1.,.72,smoothstep(.75,1.,v.y));gl_FragColor=vec4(c,1.);}'
  ].join('\n');

  function shader(type, text) {
    var s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  var vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  var prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog); gl.useProgram(prog);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['box', 't', 'bolt', 'calm', 'mid'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  /* which part of the picture is showing: always fills the header and keeps the eye in view */
  var box = [0, 0, W, H], wide = 0, tall = 0, unit = 1;
  function fit() {
    wide = header.clientWidth; tall = header.clientHeight;
    var narrow = wide < 700, k = Math.max(wide / W, tall / H) * (narrow ? 1.2 : 1.25), w = wide / k, h = tall / k;
    var x = EYE[0] - w * (narrow ? 0.5 : 0.83), y = EYE[1] - h * (narrow ? 0.87 : 0.62);
    box = [Math.min(Math.max(x, 0), W - w), Math.max(Math.min(y, H - 17 - h), 0), w, h];
    unit = k;
    var d = Math.min(window.devicePixelRatio || 1, 1.5);
    sky.width = Math.round(wide * Math.min(d, 1.25)); sky.height = Math.round(tall * Math.min(d, 1.25));
    art.width = Math.round(wide * d * 1.0); art.height = Math.round(tall * d);
    pen.setTransform(art.width / wide, 0, 0, art.height / tall, 0, 0);
    gl.viewport(0, 0, sky.width, sky.height);
    gl.uniform4fv(U.box, box);
    gl.uniform2f(U.calm, narrow ? 0.66 : Math.min(0.66, 570 / wide), narrow ? 0.46 : 0.60);
    gl.uniform1f(U.mid, narrow ? 0.60 : 0.52);
  }
  function X(p) { return [(p[0] - box[0]) * unit, (p[1] - box[1]) * unit]; }

  /* ---- lightning: at most one storm cell flickers at a time, softly, never more than twice a second ---- */
  var spots = [[1180, 520], [1420, 470], [1090, 680], [1200, 745], [1690, 560], [1760, 650], [1040, 590], [1500, 700], [1380, 545]];
  var flash = null, next = 1.2, seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function strike(t) {
    var s, i = 0;
    do { s = spots[Math.floor(rnd() * spots.length)]; i++; } while (i < 12 && (s[0] < box[0] + 20 || s[0] > box[0] + box[2] - 20 || s[1] < box[1] + 10 || s[1] > box[1] + box[3] - 10));
    var arms = [], n = 2 + Math.floor(rnd() * 2);
    for (var a = 0; a < n; a++) {
      var dir = rnd() * 6.283, p = [s[0], s[1]], line = [p.slice()];
      for (var j = 0; j < 9; j++) { dir += (rnd() - 0.5) * 1.1; p = [p[0] + Math.cos(dir) * (9 + rnd() * 12), p[1] + Math.sin(dir) * (5 + rnd() * 8)]; line.push(p); }
      arms.push(line);
    }
    flash = { at: t, p: s, size: 70 + rnd() * 55, arms: arms, twin: rnd() > 0.4 };
    next = t + 2.2 + rnd() * 2.4;
  }
  function glow(t) {
    if (!flash) return 0;
    var d = t - flash.at, g = Math.exp(-d * 3.4) * Math.min(d / 0.04, 1);
    if (flash.twin && d > 0.55) g += 0.75 * Math.exp(-(d - 0.55) * 4) * Math.min((d - 0.55) / 0.04, 1);
    if (d > 2) { flash = null; return 0; }
    return g;
  }

  /* ---- the track: where it has been, where it is, and a cone of where it could go. Not a real storm. ---- */
  var past = [[1990, 806], [1830, 764], [1660, 716], [1490, 672], EYE];
  var ahead = [EYE, [1130, 578], [950, 505], [790, 405], [675, 275], [610, 120]];
  function curve(P, n) {
    var o = [];
    for (var i = 0; i < P.length - 1; i++) {
      var a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
      for (var j = 0; j < n; j++) {
        var u = j / n, q = [];
        for (var k = 0; k < 2; k++) q[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u);
        o.push(q);
      }
    }
    o.push(P[P.length - 1]); return o;
  }
  var been = curve(past, 24), going = curve(ahead, 24);
  function path(L, m) { pen.beginPath(); for (var i = 0; i < m; i++) { var p = X(L[i]); i ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1]); } }
  function storm(p, r, color, turnBy) {
    pen.save(); pen.translate(p[0], p[1]); pen.rotate(turnBy); pen.strokeStyle = color; pen.fillStyle = color; pen.lineWidth = r * 0.52;
    pen.beginPath(); pen.arc(0, 0, r * 0.72, 0, 6.2832); pen.stroke();
    for (var k = 0; k < 2; k++) {
      pen.rotate(Math.PI); pen.beginPath();
      for (var i = 0; i <= 14; i++) { var u = i / 14, a = -1.9 + 1.75 * u, R = r * (1 + 0.75 * Math.pow(u, 1.25)); pen.lineTo(R * Math.cos(a), R * Math.sin(a)); }
      for (i = 14; i >= 0; i--) { u = i / 14; a = -1.9 + 1.75 * u; R = r * Math.min(0.8 + 0.95 * Math.pow(u, 1.5), 1 + 0.75 * Math.pow(u, 1.25)); pen.lineTo(R * Math.cos(a), R * Math.sin(a)); }
      pen.fill();
    }
    pen.restore();
  }
  function ease(x) { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); }
  /* fades the forecast part of the track where the words are */
  function quiet() {
    var narrow = wide < 700, rx = narrow ? wide * 0.7 : Math.min(wide * 0.5, 480), ry = tall * (narrow ? 0.36 : 0.52);
    pen.save(); pen.globalCompositeOperation = 'destination-out'; pen.translate(wide / 2, tall * (narrow ? 0.34 : 0.47)); pen.scale(rx, ry);
    var g = pen.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(0.8, 'rgba(0,0,0,.68)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = g; pen.beginPath(); pen.arc(0, 0, 1, 0, 6.2832); pen.fill(); pen.restore();
  }
  /* hidden June 1 to November 30, so nobody takes it for a real forecast in hurricane season (Marcelo, Dec 31, 2026) */
  var month = new Date().getMonth(), season = month >= 5 && month <= 10;
  function track(t) {
    if (season) return;
    var small = wide < 700, s = small ? 0.8 : 1, i, p;
    var a = ease(t / 2.4), b = ease((t - 2.2) / 3.2);
    if (b > 0) {
      var m = Math.max(2, Math.floor(going.length * b)), L = [], R = [];
      for (i = 0; i < m; i++) {
        p = X(going[i]); var q = X(going[Math.min(i + 1, going.length - 1)]), o = X(going[Math.max(i - 1, 0)]);
        var dx = q[0] - o[0], dy = q[1] - o[1], n = Math.hypot(dx, dy) || 1, w = (6 + 118 * Math.pow(i / going.length, 0.9)) * unit * 1.1;
        L.push([p[0] - dy / n * w, p[1] + dx / n * w]); R.push([p[0] + dy / n * w, p[1] - dx / n * w]);
      }
      pen.beginPath(); L.concat(R.reverse()).forEach(function (c, i) { i ? pen.lineTo(c[0], c[1]) : pen.moveTo(c[0], c[1]); }); pen.closePath();
      pen.fillStyle = 'rgba(255,255,255,0.075)'; pen.fill(); pen.strokeStyle = 'rgba(255,255,255,0.28)'; pen.lineWidth = 1.2; pen.stroke();
      path(going, m); pen.setLineDash([7, 7]); pen.lineDashOffset = -t * 9; pen.strokeStyle = 'rgba(255,255,255,0.5)'; pen.lineWidth = 2 * s; pen.stroke(); pen.setLineDash([]);
      for (i = 1; i < ahead.length; i++) if (i * 24 < m) { p = X(ahead[i]); pen.beginPath(); pen.arc(p[0], p[1], 4.2 * s, 0, 6.2832); pen.fillStyle = 'rgba(255,255,255,0.62)'; pen.fill(); }
    }
    quiet();
    path(been, Math.max(2, Math.floor(been.length * a))); pen.strokeStyle = 'rgba(255,181,46,0.95)'; pen.lineWidth = 3 * s; pen.stroke();
    for (i = 0; i < past.length - 1; i++) if (i * 24 < been.length * a) { p = X(past[i]); pen.beginPath(); pen.arc(p[0], p[1], 5.4 * s, 0, 6.2832); pen.fillStyle = '#ffb52e'; pen.fill(); pen.strokeStyle = 'rgba(0,0,0,.6)'; pen.lineWidth = 1.5; pen.stroke(); }
    p = X(EYE);
    if (a > 0.97) {
      var u = (t % 2.6) / 2.6; pen.beginPath(); pen.arc(p[0], p[1], (16 + 26 * u) * s, 0, 6.2832); pen.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - u)).toFixed(3) + ')'; pen.lineWidth = 2; pen.stroke();
      storm(p, 13 * s, '#ffffff', -t * 1.3);
    }
  }

  function draw(t) {
    if (t >= next && !paused) strike(t);
    var g = glow(t), f = flash;
    gl.uniform1f(U.t, t);
    gl.uniform4fv(U.bolt, [f ? f.p[0] : 0, f ? f.p[1] : 0, f ? f.size : 1, g, 0, 0, 1, 0, 0, 0, 1, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pen.clearRect(0, 0, wide, tall);
    if (f && g > 0.12) f.arms.forEach(function (L) {
      path(L, L.length); pen.lineJoin = 'round'; pen.strokeStyle = 'rgba(255,225,220,' + Math.min(g * 0.28, 0.28).toFixed(3) + ')'; pen.lineWidth = 5; pen.stroke();
      pen.strokeStyle = 'rgba(255,255,255,' + Math.min(g, 0.95).toFixed(3) + ')'; pen.lineWidth = 1.3; pen.stroke();
    });
    track(t);
  }

  /* ---- running, pausing ---- */
  var clock = 0, last = 0, frame = 0, seen = true, paused = still.matches;
  function tick(now) {
    frame = 0; if (paused || !seen || document.hidden) { last = 0; return; }
    if (!last) last = now;
    if (now - last >= 30) { clock += Math.min((now - last) / 1000, 0.1); last = now; draw(clock); }
    frame = requestAnimationFrame(tick);
  }
  function go() { if (!frame && !paused && seen && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); } }

  var button = document.createElement('button');
  button.type = 'button'; button.className = 'hero-pause';
  function label() {
    var words = paused ? (es ? 'Activar movimiento' : 'Play motion') : (es ? 'Pausar movimiento' : 'Pause motion');
    button.setAttribute('aria-label', words); button.title = words;
    button.innerHTML = paused ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
  }
  button.addEventListener('click', function () { paused = !paused; label(); if (paused) { flash = null; draw(clock); } go(); });

  var pic = new Image();
  pic.onload = function () {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
    header.insertBefore(art, header.firstChild); header.insertBefore(sky, art); header.appendChild(button); header.classList.add('hero-live');
    if (paused) clock = 6.2;
    label(); fit(); draw(clock); go();
    if (window.ResizeObserver) new ResizeObserver(function () { if (header.clientWidth !== wide || header.clientHeight !== tall) { fit(); draw(clock); } }).observe(header);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; go(); }).observe(header);
    document.addEventListener('visibilitychange', go);
    sky.addEventListener('webglcontextlost', function () { paused = true; sky.remove(); art.remove(); button.remove(); header.classList.remove('hero-live'); });
  };
  pic.src = '/img/hurricane-radar-bg.webp';
})();
