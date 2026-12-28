// The pen: draws with the graphics card, using the same words as an ordinary canvas (beginPath, lineTo, fill, fillText...).
// A canvas prepares every shape on its own, and a town has thousands. The pen cuts them all into triangles and hands them over in
// one go when the picture is finished: show(). It only knows the words this game uses, plus a few of its own:
// - blank(color): a new picture, all of one colour. The card does this much faster than filling the whole screen;
// - moveTo and lineTo take a third number, how far the point is from the camera. For words and circles it is `deep`;
// - stage('ground' | 'solid' | 'over'): in 'solid' what is closer hides what is further, point by point, whatever is drawn first.
//   The other two are painted one thing on top of the other. What is see-through is painted after all the solid things;
// - piece(): a new object starts. Shapes of one object lying on each other (a wall, its windows) are painted in their order.
// A computer without a graphics card gets an ordinary canvas: there it is faster than imitating the card, but it can only paint
// one thing on top of the other. That is why the page still draws from the furthest to the closest.
const ordinary = canvas => { const c = canvas.getContext('2d'); return Object.assign(c, { blank(color) { c.fillStyle = color; c.fillRect(0, 0, canvas.width, canvas.height); }, show() {}, stage() {}, piece() {}, near:1, deep:1 }); };
function pen(canvas) {
  const gl = canvas.getContext('webgl2', { alpha:false, antialias:true, failIfMajorPerformanceCaveat:true });
  if (!gl) return ordinary(canvas);

  // ---------- the card's side: one little program, one picture with all the words written so far
  const SHEET = 2048, page = document.createElement('canvas'), ink = page.getContext('2d', { willReadFrequently:true }); page.width = page.height = SHEET; let place, size;
  function start() {
    const prog = gl.createProgram(), part = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\n' + src); gl.compileShader(s); gl.attachShader(prog, s); };
    part(gl.VERTEX_SHADER, 'uniform vec2 size; in vec3 at; in vec2 word; in vec4 color; out vec2 w; out vec4 c; void main() { gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 1. - at.z * 2., 1); w = word; c = vec4(color.rgb * color.a, color.a); }');
    part(gl.FRAGMENT_SHADER, 'precision mediump float; uniform sampler2D sheet; in vec2 w; in vec4 c; out vec4 o; void main() { o = c * texture(sheet, w).a; }');
    gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); size = gl.getUniformLocation(prog, 'size');
    for (const [name, n, type, whole, from] of [['at', 3, gl.FLOAT, false, 0], ['word', 2, gl.UNSIGNED_SHORT, true, 12], ['color', 4, gl.UNSIGNED_BYTE, true, 16]]) { const a = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, type, whole, 20, from); }
    gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); clean();
  }
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', start); // a computer that wakes up may forget everything

  // ---------- triangles: five numbers a corner (place on the screen, how close from 0 to 1, place on the sheet, colour)
  const full = (Math.round(65535 / SHEET) * 65537) >>> 0; // the first corner of the sheet is always full
  let room = 1 << 16, F = new Float32Array(room * 5), I = new Uint32Array(F.buffer), n = 0, now = 0, spot = full, layer = 0, lift = 1;
  let glass = { room:1 << 14, F:new Float32Array(5 << 14), n:0 }, clear = false; glass.I = new Uint32Array(glass.F.buffer); // the see-through triangles wait here, apart from the solid ones
  function side(want) { if (want === clear) return; const old = { room, F, I, n }; ({ room, F, I, n } = glass); glass = old; clear = want; }
  const grow = () => { room *= 2; const old = F; F = new Float32Array(room * 5); F.set(old); I = new Uint32Array(F.buffer); };
  function corner(x, y, d) { if (n === room) grow(); const k = n++ * 5; F[k] = x; F[k + 1] = y; F[k + 2] = d * lift; I[k + 3] = spot; I[k + 4] = now; }
  const known = new Map(); // '#rrggbb', '#rgb', '#rrggbbaa' or 'rgb(r, g, b)' as the card wants them
  function color(c, alpha, word) { // starts a new shape, a hair closer than the last one of the same object
    let v = known.get(c); if (!v) { const h = c[0] === '#' ? c.length < 6 ? [...c.slice(1)].map(x => parseInt(x + x, 16)) : c.slice(1).match(/../g).map(x => parseInt(x, 16)) : c.match(/[\d.]+/g).map(Number); v = [h[0] | h[1] << 8 | h[2] << 16, h[3] ?? 255]; known.set(c, v); }
    const a = Math.round(v[1] * alpha); now = (v[0] | a << 24) >>> 0; spot = full; lift = .97 * (1 + ++layer * .0003); if (stage === 'solid') side(word || a < 255);
  }
  function flat(q) { // fills one shape, even a hollow one: cuts off one ear at a time
    const m = q.length / 3; if (m < 3) return; if (m === 4) { const [a, b, i, c, d, j, e, f, k, g, h, o] = q, s = (c - a) * (f - b) - (d - b) * (e - a), t = (e - a) * (h - b) - (f - b) * (g - a), u = (e - c) * (h - d) - (f - d) * (g - c), v = (c - a) * (h - b) - (d - b) * (g - a); // most shapes have four corners
      if (s >= 0 && t >= 0 && u >= 0 && v >= 0 || s <= 0 && t <= 0 && u <= 0 && v <= 0) { corner(a, b, i); corner(c, d, j); corner(e, f, k); corner(a, b, i); corner(e, f, k); corner(g, h, o); return; } }
    const turn = (a, b, c) => (q[b * 3] - q[a * 3]) * (q[c * 3 + 1] - q[a * 3 + 1]) - (q[b * 3 + 1] - q[a * 3 + 1]) * (q[c * 3] - q[a * 3]), tri = (a, b, c) => { corner(q[a * 3], q[a * 3 + 1], q[a * 3 + 2]); corner(q[b * 3], q[b * 3 + 1], q[b * 3 + 2]); corner(q[c * 3], q[c * 3 + 1], q[c * 3 + 2]); };
    let area = 0, left = 0, right = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, s = turn(i, j, (i + 2) % m); if (s > 1e-6) left++; else if (s < -1e-6) right++; area += q[i * 3] * q[j * 3 + 1] - q[j * 3] * q[i * 3 + 1]; }
    if (!left || !right) { for (let i = 2; i < m; i++) tri(0, i - 1, i); return; }
    const sign = Math.sign(area) || 1, list = Array.from({ length:m }, (_, i) => i); let i = 0, tries = 0;
    while (list.length > 3 && tries <= list.length) { const k = list.length, a = list[(i + k - 1) % k], b = list[i % k], c = list[(i + 1) % k];
      if (turn(a, b, c) * sign >= 0 && !list.some(p => p !== a && p !== b && p !== c && turn(a, b, p) * sign > 0 && turn(b, c, p) * sign > 0 && turn(c, a, p) * sign > 0)) { tri(a, b, c); list.splice(i % k, 1); tries = 0; } else { i++; tries++; } i %= list.length; }
    for (let k = 2; k < list.length; k++) tri(list[0], list[k - 1], list[k]);
  }
  let spots = new Float64Array(384), ways = new Float64Array(384);
  function band(q, closed, half) { // a line with a width: pieces share their corners, so a see-through line has no darker joints
    if (q.length === 6) { const [a, b, i, c, d, j] = q, x = c - a, y = d - b, l = Math.sqrt(x * x + y * y); if (l < .01) return; const u = -y / l * half, v = x / l * half; corner(a + u, b + v, i); corner(a - u, b - v, i); corner(c + u, d + v, j); corner(c + u, d + v, j); corner(a - u, b - v, i); corner(c - u, d - v, j); return; }
    if (spots.length < q.length) { spots = new Float64Array(q.length * 2); ways = new Float64Array(q.length * 2); } const p = spots, d = ways; // used again for every line: this runs thousands of times a picture
    let e = 3; p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; for (let i = 3; i < q.length; i += 3) if (Math.abs(q[i] - p[e - 3]) + Math.abs(q[i + 1] - p[e - 2]) > .01) { p[e++] = q[i]; p[e++] = q[i + 1]; p[e++] = q[i + 2]; }
    if (closed && Math.abs(p[0] - p[e - 3]) + Math.abs(p[1] - p[e - 2]) <= .01) e -= 3; if (e < 6) return; if (e < 9) closed = false;
    for (let i = 0; i < e; i += 3) { const b = i + 3 === e ? 0 : i + 3, x = p[b] - p[i], y = p[b + 1] - p[i + 1], l = Math.sqrt(x * x + y * y); d[i] = x / l * half; d[i + 1] = y / l * half; } // where each piece goes
    let ax = 0, ay = 0, bx = 0, by = 0, far = 0; const end = closed ? e : e - 3; // the two corners where the last piece ended
    for (let i = 0; i <= end; i += 3) { const at = i === e ? 0 : i, into = i ? i - 3 : closed ? e - 3 : 0, out = !closed && i === end ? into : at, x = p[at], y = p[at + 1], z = p[at + 2], nx = -d[into + 1] - d[out + 1], ny = d[into] + d[out], l = (nx * nx + ny * ny) / half / half, sharp = l < .7, k = 2 / l; // too sharp for one shared corner: two square ends
      const u = sharp ? -d[into + 1] : nx * k, v = sharp ? d[into] : ny * k; if (i) { corner(ax, ay, far); corner(bx, by, far); corner(x + u, y + v, z); corner(x + u, y + v, z); corner(bx, by, far); corner(x - u, y - v, z); }
      const s = sharp ? -d[out + 1] : u, t = sharp ? d[out] : v; ax = x + s; ay = y + t; bx = x - s; by = y - t; far = z; }
  }

  // ---------- words: each is written once on the sheet, then stamped
  let sheet, sx, sy, tall, fresh, still = [1, 0, 0, 1, 0, 0], kept = null;
  const clean = () => { sheet = new Map(); ink.clearRect(0, 0, SHEET, SHEET); ink.fillStyle = '#fff'; ink.fillRect(0, 0, 4, 4); sx = 8; sy = tall = 0; fresh = true; };
  function word(t, x, y, wide, lined) {
    const zoom = Math.max(1, Math.min(4, place * Math.hypot(still[0], still[1]))), key = [t, pen.font, lined && pen.lineWidth, wide, zoom.toFixed(1)].join('|'); let w = sheet.get(key);
    if (!w) { ink.font = pen.font; const m = ink.measureText(t), edge = lined ? pen.lineWidth : 1, up = m.actualBoundingBoxAscent + edge, down = m.actualBoundingBoxDescent + edge, squeeze = wide && m.width > wide ? wide / m.width : 1, W = m.width + edge * 2 + 2, H = up + down, cw = Math.ceil(W * zoom) + 2, ch = Math.ceil(H * zoom) + 2; if (cw > SHEET || ch > SHEET) return;
      if (sx + cw > SHEET) { sx = 8; sy += tall; tall = 0; } if (sy + ch > SHEET) { send(); clean(); } ink.save(); ink.setTransform(zoom, 0, 0, zoom, sx + (edge + 1) * zoom, sy + up * zoom); ink.lineJoin = 'round'; ink.lineWidth = pen.lineWidth; ink.fillStyle = ink.strokeStyle = '#fff'; if (lined) ink.strokeText(t, 0, 0); else ink.fillText(t, 0, 0); ink.restore();
      w = { u:sx, v:sy, W, H, up, edge, squeeze, wide:m.width, zoom }; sheet.set(key, w); sx += cw; tall = Math.max(tall, ch); fresh = true; }
    const l = x - (pen.textAlign === 'center' ? w.wide / 2 * w.squeeze : pen.textAlign === 'right' ? w.wide * w.squeeze : 0) - (w.edge + 1) * w.squeeze, r = l + w.W * w.squeeze, a = y - w.up, b = a + w.H, [A, B, C, D, E, G] = still, u = w.u / SHEET, v = w.v / SHEET, U = u + w.W * w.zoom / SHEET, V = v + w.H * w.zoom / SHEET, d = pen.near / pen.deep;
    color(lined ? pen.strokeStyle : pen.fillStyle, pen.globalAlpha, true); for (const [px, py, pu, pv] of [[l, a, u, v], [r, a, U, v], [l, b, u, V], [l, b, u, V], [r, a, U, v], [r, b, U, V]]) { spot = (Math.round(pu * 65535) | Math.round(pv * 65535) << 16) >>> 0; corner(px * A + py * C + E, px * B + py * D + G, d); }
  }

  // ---------- handing over
  let stage = 'ground', parts = [['ground', 0]], begun = false, back = [0, 0, 0];
  function pour() { // the see-through triangles go after the solid ones
    side(false); if (!glass.n) return; parts.push(['glass', n]); while (n + glass.n > room) grow(); F.set(glass.F.subarray(0, glass.n * 5), n * 5); n += glass.n; glass.n = 0;
  }
  function send() { // everything drawn since the last time
    pour(); if (fresh) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page); fresh = false; }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width / place, canvas.height / place); if (!begun) { gl.depthMask(true); gl.clearColor(...back, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); begun = true; }
    gl.bufferData(gl.ARRAY_BUFFER, F.subarray(0, n * 5), gl.STREAM_DRAW);
    parts.forEach(([what, from], k) => { const to = k + 1 < parts.length ? parts[k + 1][1] : n; if (to === from) return; if (what === 'solid' || what === 'glass') { gl.enable(gl.DEPTH_TEST); gl.depthMask(what === 'solid'); } else gl.disable(gl.DEPTH_TEST); if (what === 'solid') gl.disable(gl.BLEND); else gl.enable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, from, to - from); });
    n = 0; parts = [[stage, 0]];
  }

  // ---------- the words of a canvas
  let paths = [], last = null; const point = (x, y, z) => { last.push(x, y, z ? pen.near / z : 1); };
  const pen = { fillStyle:'#000', strokeStyle:'#000', globalAlpha:1, lineWidth:1, font:'10px sans-serif', textAlign:'left', near:1, deep:1, // near = the closest distance the camera sees
    beginPath() { paths = []; last = null; }, moveTo(x, y, z) { paths.push(last = []); point(x, y, z); }, lineTo(x, y, z) { last ? point(x, y, z) : pen.moveTo(x, y, z); }, closePath() { if (last) last.closed = true; },
    arc(x, y, r) { const m = Math.max(12, Math.min(48, Math.ceil(r * 2))); paths.push(last = []); last.closed = true; for (let k = 0; k < m; k++) { const a = k / m * 2 * Math.PI; point(x + r * Math.cos(a), y + r * Math.sin(a), pen.deep); } }, // always a whole circle
    fill() { color(pen.fillStyle, pen.globalAlpha); for (const q of paths) flat(q); }, stroke() { color(pen.strokeStyle, pen.globalAlpha); for (const q of paths) band(q, q.closed, pen.lineWidth / 2); },
    fillRect(x, y, w, h) { color(pen.fillStyle, pen.globalAlpha); flat([x, y, 1, x + w, y, 1, x + w, y + h, 1, x, y + h, 1]); },
    fillText(t, x, y, wide = 0) { word(t, x, y, wide, false); }, strokeText(t, x, y, wide = 0) { word(t, x, y, wide, true); }, measureText(t) { ink.font = pen.font; return ink.measureText(t); },
    save() { kept = still; }, restore() { still = kept; }, transform(...m) { still = m; }, setTransform(d) { place = d; }, // only words are ever turned
    blank(c) { color(c, 1); back = [now & 255, now >> 8 & 255, now >> 16 & 255].map(v => v / 255); }, stage(name) { pour(); stage = name; parts.push([name, n]); }, piece() { layer = 0; },
    show() { if (gl.isContextLost()) { side(false); n = glass.n = 0; parts = [[stage, 0]]; } else send(); begun = false; } };
  start(); return pen;
}
