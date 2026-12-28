// The pen: draws with the graphics card, using the same words as an ordinary canvas (beginPath, lineTo, fill, fillText...).
// A canvas prepares every shape on its own, and a town has thousands. The pen cuts them all into triangles, in the order they are
// drawn, and hands them over in one go when the picture is finished: show(). It only knows the words this game uses.
// A computer without a graphics card gets an ordinary canvas, which draws the same picture: there it is faster than imitating the card.
function pen(canvas) {
  const gl = canvas.getContext('webgl2', { alpha:false, antialias:true, failIfMajorPerformanceCaveat:true });
  if (!gl) return Object.assign(canvas.getContext('2d'), { show() {} });

  // ---------- the card's side: one little program, one picture with all the words written so far
  const SHEET = 2048, page = document.createElement('canvas'), ink = page.getContext('2d', { willReadFrequently:true }); page.width = page.height = SHEET; let place, size;
  function start() {
    const prog = gl.createProgram(), part = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\n' + src); gl.compileShader(s); gl.attachShader(prog, s); };
    part(gl.VERTEX_SHADER, 'uniform vec2 size; in vec2 at; in vec2 word; in vec4 color; out vec2 w; out vec4 c; void main() { gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0, 1); w = word; c = vec4(color.rgb * color.a, color.a); }');
    part(gl.FRAGMENT_SHADER, 'precision mediump float; uniform sampler2D sheet; in vec2 w; in vec4 c; out vec4 o; void main() { o = c * texture(sheet, w).a; }');
    gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); size = gl.getUniformLocation(prog, 'size');
    for (const [name, n, type, whole, from] of [['at', 2, gl.FLOAT, false, 0], ['word', 2, gl.FLOAT, false, 8], ['color', 4, gl.UNSIGNED_BYTE, true, 16]]) { const a = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, type, whole, 20, from); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); clean();
  }
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', start); // a computer that wakes up may forget everything

  // ---------- triangles: five numbers a corner (place, place on the sheet, colour)
  let room = 1 << 16, F = new Float32Array(room * 5), I = new Uint32Array(F.buffer), n = 0, now = 0, wx = 0, wy = 0;
  const grow = () => { room *= 2; const old = F; F = new Float32Array(room * 5); F.set(old); I = new Uint32Array(F.buffer); };
  function corner(x, y) { if (n === room) grow(); const k = n++ * 5; F[k] = x; F[k + 1] = y; F[k + 2] = wx; F[k + 3] = wy; I[k + 4] = now; }
  const known = new Map(); // '#rrggbb', '#rgb', '#rrggbbaa' or 'rgb(r, g, b)' as the card wants them
  function color(c, alpha) {
    let v = known.get(c); if (!v) { const h = c[0] === '#' ? c.length < 6 ? [...c.slice(1)].map(x => parseInt(x + x, 16)) : c.slice(1).match(/../g).map(x => parseInt(x, 16)) : c.match(/[\d.]+/g).map(Number); v = [h[0] | h[1] << 8 | h[2] << 16, h[3] ?? 255]; known.set(c, v); }
    now = (v[0] | Math.round(v[1] * alpha) << 24) >>> 0; wx = wy = 1 / SHEET; // the first corner of the sheet is always full
  }
  function flat(q) { // fills one shape, even a hollow one: cuts off one ear at a time
    const m = q.length / 2; if (m < 3) return; if (m === 4) { const [a, b, c, d, e, f, g, h] = q, s = (c - a) * (f - b) - (d - b) * (e - a), t = (e - a) * (h - b) - (f - b) * (g - a), u = (e - c) * (h - d) - (f - d) * (g - c), v = (c - a) * (h - b) - (d - b) * (g - a); // most shapes have four corners
      if (s >= 0 && t >= 0 && u >= 0 && v >= 0 || s <= 0 && t <= 0 && u <= 0 && v <= 0) { corner(a, b); corner(c, d); corner(e, f); corner(a, b); corner(e, f); corner(g, h); return; } } const side = (a, b, c) => (q[b * 2] - q[a * 2]) * (q[c * 2 + 1] - q[a * 2 + 1]) - (q[b * 2 + 1] - q[a * 2 + 1]) * (q[c * 2] - q[a * 2]), tri = (a, b, c) => { corner(q[a * 2], q[a * 2 + 1]); corner(q[b * 2], q[b * 2 + 1]); corner(q[c * 2], q[c * 2 + 1]); };
    let area = 0, left = 0, right = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, s = side(i, j, (i + 2) % m); if (s > 1e-6) left++; else if (s < -1e-6) right++; area += q[i * 2] * q[j * 2 + 1] - q[j * 2] * q[i * 2 + 1]; }
    if (!left || !right) { for (let i = 2; i < m; i++) tri(0, i - 1, i); return; }
    const sign = Math.sign(area) || 1, list = Array.from({ length:m }, (_, i) => i); let i = 0, tries = 0;
    while (list.length > 3 && tries <= list.length) { const k = list.length, a = list[(i + k - 1) % k], b = list[i % k], c = list[(i + 1) % k];
      if (side(a, b, c) * sign >= 0 && !list.some(p => p !== a && p !== b && p !== c && side(a, b, p) * sign > 0 && side(b, c, p) * sign > 0 && side(c, a, p) * sign > 0)) { tri(a, b, c); list.splice(i % k, 1); tries = 0; } else { i++; tries++; } i %= list.length; }
    for (let k = 2; k < list.length; k++) tri(list[0], list[k - 1], list[k]);
  }
  function band(q, closed, half) { // a line with a width: pieces share their corners, so a see-through line has no darker joints
    if (q.length === 4) { const [a, b, c, d] = q, x = c - a, y = d - b, l = Math.sqrt(x * x + y * y); if (l < .01) return; const u = -y / l * half, v = x / l * half; corner(a + u, b + v); corner(a - u, b - v); corner(c + u, d + v); corner(c + u, d + v); corner(a - u, b - v); corner(c - u, d - v); return; }
    const p = [q[0], q[1]]; for (let i = 2; i < q.length; i += 2) if (Math.abs(q[i] - p.at(-2)) + Math.abs(q[i + 1] - p.at(-1)) > .01) p.push(q[i], q[i + 1]);
    if (closed && Math.abs(p[0] - p.at(-2)) + Math.abs(p[1] - p.at(-1)) <= .01) p.length -= 2; const m = p.length / 2; if (m < 2) return; if (m < 3) closed = false;
    const dir = i => { const a = (i + m) % m * 2, b = (i + 1 + m) % m * 2, x = p[b] - p[a], y = p[b + 1] - p[a + 1], l = Math.hypot(x, y); return [x / l, y / l]; };
    const joint = i => { const first = !closed && i === 0, end = !closed && i === m - 1, a = first ? dir(0) : dir(i - 1), b = end ? a : dir(i), x = p[i * 2], y = p[i * 2 + 1]; let nx = -a[1] - b[1], ny = a[0] + b[0]; const l = nx * nx + ny * ny, k = l < .7 ? 0 : 2 * half / l; // too sharp for one shared corner: two square ends
      return k ? [[x + nx * k, y + ny * k, x - nx * k, y - ny * k]] : [a, b].map(d => [x - d[1] * half, y + d[0] * half, x + d[1] * half, y - d[0] * half]); };
    const J = Array.from({ length:m }, (_, i) => joint(i)); for (let i = 0; i < (closed ? m : m - 1); i++) { const a = J[i].at(-1), b = J[(i + 1) % m][0]; corner(a[0], a[1]); corner(a[2], a[3]); corner(b[0], b[1]); corner(b[0], b[1]); corner(a[2], a[3]); corner(b[2], b[3]); }
  }

  // ---------- words: each is written once on the sheet, then stamped
  let sheet, sx, sy, tall, fresh, still = [1, 0, 0, 1, 0, 0], kept = null;
  const clean = () => { sheet = new Map(); ink.clearRect(0, 0, SHEET, SHEET); ink.fillStyle = '#fff'; ink.fillRect(0, 0, 4, 4); sx = 8; sy = tall = 0; fresh = true; };
  function word(t, x, y, wide, lined) {
    const zoom = Math.max(1, Math.min(4, place * Math.hypot(still[0], still[1]))), key = [t, pen.font, lined && pen.lineWidth, wide, zoom.toFixed(1)].join('|'); let w = sheet.get(key);
    if (!w) { ink.font = pen.font; const m = ink.measureText(t), edge = lined ? pen.lineWidth : 1, up = m.actualBoundingBoxAscent + edge, down = m.actualBoundingBoxDescent + edge, squeeze = wide && m.width > wide ? wide / m.width : 1, W = m.width + edge * 2 + 2, H = up + down, cw = Math.ceil(W * zoom) + 2, ch = Math.ceil(H * zoom) + 2; if (cw > SHEET || ch > SHEET) return;
      if (sx + cw > SHEET) { sx = 8; sy += tall; tall = 0; } if (sy + ch > SHEET) { send(); clean(); } ink.save(); ink.setTransform(zoom, 0, 0, zoom, sx + (edge + 1) * zoom, sy + up * zoom); ink.lineJoin = 'round'; ink.lineWidth = pen.lineWidth; ink.fillStyle = ink.strokeStyle = '#fff'; if (lined) ink.strokeText(t, 0, 0); else ink.fillText(t, 0, 0); ink.restore();
      w = { u:sx, v:sy, W, H, up, edge, squeeze, wide:m.width, zoom }; sheet.set(key, w); sx += cw; tall = Math.max(tall, ch); fresh = true; }
    const l = x - (pen.textAlign === 'center' ? w.wide / 2 * w.squeeze : pen.textAlign === 'right' ? w.wide * w.squeeze : 0) - (w.edge + 1) * w.squeeze, r = l + w.W * w.squeeze, a = y - w.up, b = a + w.H, [A, B, C, D, E, G] = still, u = w.u / SHEET, v = w.v / SHEET, U = u + w.W * w.zoom / SHEET, V = v + w.H * w.zoom / SHEET;
    color(lined ? pen.strokeStyle : pen.fillStyle, pen.globalAlpha); for (const [px, py, pu, pv] of [[l, a, u, v], [r, a, U, v], [l, b, u, V], [l, b, u, V], [r, a, U, v], [r, b, U, V]]) { wx = pu; wy = pv; corner(px * A + py * C + E, px * B + py * D + G); }
  }
  function send() { // everything drawn since the last time
    if (fresh) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page); fresh = false; }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width / place, canvas.height / place); gl.bufferData(gl.ARRAY_BUFFER, F.subarray(0, n * 5), gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n); n = 0;
  }

  // ---------- the words of a canvas
  let paths = [], last = null; const point = (x, y) => { last.push(x, y); };
  const pen = { fillStyle:'#000', strokeStyle:'#000', globalAlpha:1, lineWidth:1, font:'10px sans-serif', textAlign:'left',
    beginPath() { paths = []; last = null; }, moveTo(x, y) { paths.push(last = [x, y]); }, lineTo(x, y) { last ? point(x, y) : pen.moveTo(x, y); }, closePath() { if (last) last.closed = true; },
    arc(x, y, r) { const m = Math.max(12, Math.min(48, Math.ceil(r * 2))); paths.push(last = []); last.closed = true; for (let k = 0; k < m; k++) { const a = k / m * 2 * Math.PI; point(x + r * Math.cos(a), y + r * Math.sin(a)); } }, // always a whole circle
    fill() { color(pen.fillStyle, pen.globalAlpha); for (const q of paths) flat(q); }, stroke() { color(pen.strokeStyle, pen.globalAlpha); for (const q of paths) band(q, q.closed, pen.lineWidth / 2); },
    fillRect(x, y, w, h) { color(pen.fillStyle, pen.globalAlpha); flat([x, y, x + w, y, x + w, y + h, x, y + h]); },
    fillText(t, x, y, wide = 0) { word(t, x, y, wide, false); }, strokeText(t, x, y, wide = 0) { word(t, x, y, wide, true); }, measureText(t) { ink.font = pen.font; return ink.measureText(t); },
    save() { kept = still; }, restore() { still = kept; }, transform(...m) { still = m; }, setTransform(d) { place = d; }, // only words are ever turned
    show() { if (gl.isContextLost()) n = 0; else send(); } };
  start(); return pen;
}
