// Draws a town: buildings, streets, river, railway, signs. Loaded before the page's own script, whose camera and canvas it uses.
const lazy = make => { const kept = {}; return id => id in kept ? kept[id] : kept[id] = make(level(id)); }; // big maps are only prepared when somebody looks at them
// The city, only for tracks that have one: buildings as walls and roofs, and everything painted on the ground.
// Speed matters here. Things are kept in tiles of 100 metres, tiles off the screen are skipped, and one colour is painted in one go.
const turned = q => { let a = 0; q.forEach((p, i) => { const b = q[(i + 1) % q.length]; a += p[0] * b[1] - p[1] * b[0]; }); return a < 0 ? [...q].reverse() : q; }; // corners always in the same order: we know which side is outside, and shapes painted together never cancel out
const round = q => { const x = q.map(p => p[0]), y = q.map(p => p[1]), mid = [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; return { mid, r:Math.max(...q.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]))) }; };
// How high the ground is at a place. Next to the road it is as high as the road, further away it is the real hill
const LAND = lazy(l => { const G = l.data.ground; if (!G) return () => 0; const cells = new Map(), key = (i, j) => i + ' ' + j; for (const p of l.pts) { const k = key(Math.floor(p[0] / 40), Math.floor(p[1] / 40)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  return (x, y) => { let best = 1e9, at = null; const a = Math.floor(x / 40), b = Math.floor(y / 40); for (let i = a - 2; i <= a + 2; i++) for (let j = b - 2; j <= b + 2; j++) for (const p of cells.get(key(i, j)) || []) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; at = p; } }
    const real = core.rise(G, x, y); if (!at) return real; const u = Math.max(0, Math.min(1, (Math.sqrt(best) - l.base - 1) / 35)), w = u * u * (3 - 2 * u); return at[2] * (1 - w) + real * w; }; });
const SHADES = 10, shade = k => `rgb(${10 + k * 5}, ${9 + k * 5}, ${26 + k * 10})`;
const mean = q => q.reduce((a, p) => a + p[2], 0) / q.length;
const tiles = (list, z) => { const all = new Map(); for (const q of list.map(q => turned(q).map(p => [p[0], p[1], z(p[0], p[1])]))) { const { mid, r } = round(q), key = Math.floor(mid[0] / 100) + ' ' + Math.floor(mid[1] / 100); if (!all.has(key)) all.set(key, { x:(Math.floor(mid[0] / 100) + .5) * 100, y:(Math.floor(mid[1] / 100) + .5) * 100, z:q[0][2], r:0, list:[] }); const t = all.get(key); t.list.push(q); t.r = Math.max(t.r, Math.hypot(mid[0] - t.x, mid[1] - t.y) + r + Math.abs(q[0][2] - t.z)); } return [...all.values()]; };
const strip = (p, q, wide, more = 0) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[0] - p[0]) / l, y = (q[1] - p[1]) / l, w = wide / 2, m = (o, f, s) => [o[0] + x * f - y * s, o[1] + y * f + x * s]; return [m(p, -more, w), m(q, more, w), m(q, more, -w), m(p, -more, -w)]; };
const pieces = (path, long) => path.slice(1).flatMap((q, i) => { const p = path[i], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / long) || 1, m = k => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]; return Array.from({ length:n }, (_, k) => [m(k), m(k + 1)]); });
const PAINT = { island:['#1c4a05', '#2a6b08', '#71c913'], road:['#4a35c8', '#6a55ea', '#c9c0ff'], town:['#17103a', '#21184f', '#3f3391'], castle:['#8a3606', '#d05f12', '#ffb066'], brick:['#8f2f1a', '#d05f12', '#ffb066'] }; // wall, roof, edge
const WINDOWS = { glass:'#14d4ff', bands:'#ffe3c2', brick:'#2b0c05' };
const CITY = lazy(l => {
  const D = l.data, z = LAND(l.id), on = p => [p[0], p[1], z(p[0], p[1])]; if (!D.buildings && !D.landmarks) return null;
  const at = (s, d) => { const f = (s + l.length) % l.length / l.step, i = Math.floor(f) % l.n, j = (i + 1) % l.n, u = f - Math.floor(f); return [0, 1].map(k => (l.pts[i][k] + l.S[i][k] * d) * (1 - u) + (l.pts[j][k] + l.S[j][k] * d) * u); }, box = BOX[LEVELS.indexOf(l)], under = D.passages || [];
  const block = (b, kind) => { const roof = turned(b.outline), { mid, r } = round(roof), ways = under.filter(w => w.path.some(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < r + 10)), long = kind === 'town' ? 1e9 : ways.length ? 3 : 14; // long walls in pieces, so each is sorted at its own distance
    const walls = pieces([...roof, roof[0]], long).map(([p, q]) => { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], w = ways.find(w => core.toLine(m, w.path) < w.width / 2); return [on(p), on(q), w ? w.height : b.from || 0]; }), feet = roof.map(on), floor = mean(feet), top = Math.max(floor, Math.max(...feet.map(p => p[2])) - b.height * .35) + b.height;
    return { walls, roof, top, floor, h:b.height, kind, mid, r:Math.hypot(r, top - floor), floors:b.floors || 0, windows:WINDOWS[b.facade], logo:b.logo, name:b.name, far:Math.abs(mid[0] - box.x) > box.w / 2 || Math.abs(mid[1] - box.y) > box.h / 2 }; };
  const some = l.pts.filter((_, i) => i % 4 === 0), near = b => { const { mid, r } = round(b.outline); return some.some(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < l.base + r) && b.outline.some(q => some.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < l.base)); };
  const blocks = (D.buildings || []).map(b => block(b, b.island ? 'island' : near(b) ? 'road' : 'town')); for (const m of D.landmarks || []) { blocks.push(block(m, m.facade === 'brick' ? 'brick' : 'castle')); for (const [x, y, r, h] of m.towers || []) blocks.push(block({ height:h, outline:Array.from({ length:10 }, (_, k) => [x + r * Math.cos(k * TAU / 10), y + r * Math.sin(k * TAU / 10)]) }, 'castle')); }
  const bumps = l.bumps.flatMap(b => Array.from({ length:Math.ceil(l.base) }, (_, k) => [at(b.s - 1, k * 2 - l.base), at(b.s + 1, k * 2 - l.base), at(b.s + 1, Math.min(l.base, k * 2 + 2 - l.base)), at(b.s - 1, Math.min(l.base, k * 2 + 2 - l.base))]));
  const G = D.ground, hills = m => { const land = Array.from({ length:SHADES }, () => []); if (G) for (let j = 0; j + m < G.rows.length; j += m) for (let i = 0; i + m < G.rows[0].length; i += m) { // the hills, in squares of m steps. Slopes that look north-west are lighter
    const x = G.x + i * G.step, y = G.y + j * G.step, s = m * G.step, q = turned([[x, y], [x + s, y], [x + s, y + s], [x, y + s]]).map(on), [a, b, c] = [on([x, y]), on([x + s, y]), on([x, y + s])], light = (b[2] - a[2]) / s * 7 + (c[2] - a[2]) / s * 7, k = Math.round(Math.max(0, Math.min(SHADES - 1, 2 + mean(q) / 22 + light))); land[k].push({ q, x:x + s / 2, y:y + s / 2, z:mean(q), r:s * .8 + Math.abs(q[0][2] - q[2][2]) }); } return land; };
  const tops = new Map(blocks.filter(b => b.name).map(b => [b.name, b.top])), names = [...(D.names || [])].map(([t, x, y]) => ({ t, x, y, big:tops.has(t), z:tops.has(t) ? tops.get(t) + 5 : z(x, y) + 1 })).sort((a, b) => b.big - a.big);
  return { blocks, land:hills(2), farLand:hills(4), names, parks:(D.parks || []).map(q => ({ q:q.map(on), z:z(...round(q).mid), ...round(q) })), water:tiles(D.water || [], z), rails:(D.rails || []).flatMap(q => pieces(q, 25)).map(s => s.map(on)), trees:(D.trees || []).map(on), lights:(D.lights || []).map(on),
    streets:tiles((D.streets || []).flatMap(s => pieces(s.path, 25).map(([p, q]) => strip(p, q, s.width, s.width * .2))), z), dashes:tiles((D.streets || []).filter(s => s.line).flatMap(s => pieces(s.path, 8).map(([p, q]) => strip(p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], .35))), z),
    stripes:tiles((D.crossings || []).flatMap(([x, y, a, wide]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), n = Math.max(2, Math.floor(wide)); return Array.from({ length:n }, (_, k) => { const d = k - (n - 1) / 2; return strip([x - c * 1.5 - s * d, y - s * 1.5 + c * d], [x + c * 1.5 - s * d, y + s * 1.5 + c * d], .55); }); }), z),
    bumps:[0, 1].map(o => tiles(bumps.filter((_, k) => k % 2 === o), z)), start:D.start && tiles(Array.from({ length:Math.floor(l.base) }, (_, k) => { const s = k % 2 * 2 - 2, d = k * 2 - l.base; return [at(s, d), at(s + 2, d), at(s + 2, d + 2), at(s, d + 2)]; }), z) };
});
function seen(x, y, h, r) { // how far a ball is from the camera, or 0 if no part of it can be on the screen
  x -= Ox; y -= Oy; h -= Oz; const rx = x * Rx + y * Ry + h * Rz, z = back - x * Bx - y * By - h * Bz, up = x * Qx + y * Qy + h * Qz, k = (z + r) / F;
  return z + r > NEAR && rx + r > -cx * k && rx - r < (W - cx) * k && up + r > -(H - cy) * k && up - r < cy * k ? Math.max(NEAR, z) : 0;
}
function polygon(q, h, ox, oy) { // a flat shape on the screen, cut where it passes behind the camera
  const c = q.map(p => { const x = p[0] + ox - Ox, y = p[1] + oy - Oy, u = h + (p[2] || 0) - Oz; return [x * Rx + y * Ry + u * Rz, x * Qx + y * Qy + u * Qz, back - x * Bx - y * By - u * Bz]; }), out = [], put = a => out.push([cx + F * a[0] / a[2], cy - F * a[1] / a[2], a[2]]);
  c.forEach((a, i) => { const b = c[(i + 1) % c.length]; if (a[2] >= NEAR) put(a); if (a[2] >= NEAR !== b[2] >= NEAR) { const u = (NEAR - a[2]) / (b[2] - a[2]); put([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, NEAR]); } }); return out;
}
const outline = q => { if (q.length > 2) { g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < q.length; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); } };
function fillTiles(list, color, ox, oy) { g.fillStyle = color; for (const t of list) if (seen(t.x + ox, t.y + oy, t.z, t.r)) { g.beginPath(); for (const q of t.list) outline(polygon(q, 0, ox, oy)); g.fill(); } } // one fill for the whole town is slower than one for each tile
function drawLand(C, ox, oy, many) { // under the road
  (many ? C.farLand : C.land).forEach((list, k) => { g.beginPath(); for (const c of list) if (seen(c.x + ox, c.y + oy, c.z, c.r)) outline(polygon(c.q, 0, ox, oy)); g.fillStyle = shade(k); g.fill(); g.strokeStyle = shade(many ? k : k + 2.5); g.lineWidth = .8; g.stroke(); });
  for (const p of C.parks) if (seen(p.mid[0] + ox, p.mid[1] + oy, p.z, p.r + 30)) { g.beginPath(); outline(polygon(p.q, 0, ox, oy)); g.globalAlpha = .55; g.fillStyle = '#124a1c'; g.fill(); g.globalAlpha = 1; } fillTiles(C.water, '#0a3f63', ox, oy);
}
function drawGround(C, ox, oy) { // painted on the road, before anything that stands up
  fillTiles(C.streets, '#3a28a6', ox, oy);
  g.beginPath(); for (const [p, q] of C.rails) { const a = P(p[0] + ox, p[1] + oy, p[2]), b = P(q[0] + ox, q[1] + oy, q[2]); if (a && b) { g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } } g.strokeStyle = '#8c86b8'; g.lineWidth = Math.max(.6, Math.min(2.5, F * .7 / cam.dist)); g.stroke();
  if (cam.dist < 700) { g.globalAlpha = .6; fillTiles(C.dashes, '#ffffff', ox, oy); g.globalAlpha = 1; } if (cam.dist < 1400) fillTiles(C.stripes, '#d9d5f2', ox, oy);
  C.bumps.forEach((b, k) => fillTiles(b, k ? '#ffffff' : '#ff8214', ox, oy)); if (C.start) fillTiles(C.start, '#ffffff', ox, oy);
}
function hides(b, c, ox, oy) { // does this building stand between the camera and the car?
  if (eye || Math.hypot(b.mid[0] + ox - c.x, b.mid[1] + oy - c.y) > b.r + 40) return false; for (let k = 0; k <= 6; k++) { const m = (b.top - c.z) * k / 6 * cp / sp; if (core.inside(c.x - syaw * m - ox, c.y + cyaw * m - oy, b.roof)) return true; } return false;
}
let roofs = []; // the big buildings on the screen now: a car behind one must be painted before its roof
const behind = (c, z) => { for (const [b, ox, oy, far] of roofs) if (far > z && hides(b, c, ox, oy)) z = far + .1; return z; };
function drawCity(C, job, ox, oy, many) {
  const ex = Ox + Bx * back - ox, ey = Oy + By * back - oy, ez = Oz + Bz * back, V = (p, h) => P(p[0] + ox, p[1] + oy, h); // ex, ey = where the camera is, to skip the walls it can't see
  for (const b of C.blocks) {
    if (many && b.far || !detail && b.kind === 'town') continue; const z = seen(b.mid[0] + ox, b.mid[1] + oy, (b.floor + b.top) / 2, b.r); if (!z) continue;
    const [wall, top, edge] = PAINT[b.kind], px = F * b.h / z, thin = cam.follow && lead && hides(b, lead, ox, oy) ? .3 : 1, w = b.kind === 'town' ? .8 : 1.4, walls = b.walls.filter(([p, q]) => (q[1] - p[1]) * (ex - p[0]) - (q[0] - p[0]) * (ey - p[1]) > 0);
    const roof = () => { if (ez < b.top) return; /* seen from below there is no roof */ const q = polygon(b.roof, b.top, ox, oy); g.globalAlpha = thin; g.beginPath(); outline(q); g.fillStyle = top; g.fill(); if (px > 18) { g.strokeStyle = edge; g.lineWidth = w; g.stroke(); } if (b.logo) drawLogo([...b.mid, .17], [ox, oy], b.top, Math.min(1, 260 / z)); g.globalAlpha = 1; };
    if (eye && b.kind !== 'town' && px >= 28) { drawWalls(b, walls, PAINT[b.kind], job, ox, oy); job(z, roof); continue; }
    const side = ([p, q, from]) => eye ? polygon([[p[0], p[1], p[2] + from], [q[0], q[1], q[2] + from], [q[0], q[1], b.top], [p[0], p[1], b.top]], 0, ox, oy) : [V(p, p[2] + from), V(q, q[2] + from), V(q, b.top), V(p, b.top)];
    if (b.kind === 'town' || px < 28) { job(z, () => { g.globalAlpha = thin; g.beginPath(); for (const x of walls) { const f = side(x); if (f.every(Boolean)) outline(f); } g.fillStyle = wall; g.fill('nonzero'); roof(); }); continue; } // far away or simple: the whole building in two strokes
    for (const x of walls) { const f = side(x); if (!f.every(Boolean)) continue; job((f[0][2] + f[1][2]) / 2, () => { g.globalAlpha = thin; fill(f, wall);
      if (b.windows && b.floors && px > 45 && detail === 2) { const n = b.floors; g.globalAlpha = thin * .75; g.beginPath(); for (let k = 0; k < n; k++) { const up = (p, f) => V(p, p[2] + (b.top - p[2]) * (k + f) / n); if ((k + .3) / n * b.h > x[2]) outline([up(x[0], .3), up(x[1], .3), up(x[1], .85), up(x[0], .85)].filter(Boolean)); } g.fillStyle = b.windows; g.fill(); g.globalAlpha = thin; }
      line([f[2], f[3]], edge, w); if (x[2]) line([f[0], f[1]], '#ffd166', 3); g.globalAlpha = 1; }); } // a yellow line where a street goes under
    const top3 = P(b.mid[0] + ox, b.mid[1] + oy, b.top)?.[2] ?? z; job(top3, roof); if (b.kind !== 'island') roofs.push([b, ox, oy, top3]);
  }
  if (cam.dist > 1000) return; const now = performance.now() / 1000;
  C.lights.forEach((p, k) => { const a = V(p, p[2]), b = V(p, p[2] + 8); if (!a || !b) return; const t = (now + k * 3) % 11, c = t < 5 ? '#71c913' : t < 6 ? '#ffd166' : '#ff2d2d'; job(a[2] - 1, () => { line([a, b], '#8c86b8', Math.max(1, 200 / a[2])); g.fillStyle = c; g.beginPath(); g.arc(b[0], b[1], Math.max(2, 700 / b[2]), 0, TAU); g.fill(); }); }); // only to be looked at: cars may ignore them
  for (const p of C.trees) { const a = V(p, p[2]), b = V(p, p[2] + 10); if (a && b) job(a[2], () => { line([a, b], '#5c2a00', Math.max(1, 250 / a[2])); g.fillStyle = '#3c8a10'; g.beginPath(); g.arc(b[0], b[1], F * 2.6 / b[2], 0, TAU); g.fill(); }); }
}
function drawStart(L, job, ox, oy) { // the arch over the start line, with its name on it
  const p = L.pts[0], S = L.S[0], v = (d, h) => P(p[0] + S[0] * d + ox, p[1] + S[1] * d + oy, p[2] + h), [l, r] = L.gateSpan[0], feet = [v(l, 0), v(r, 0)], q = [v(l, 18), v(r, 18), v(r, 12), v(l, 12)]; if (![...feet, ...q].every(Boolean)) return;
  job((feet[0][2] + feet[1][2]) / 2 - 2, () => { const [a, b, c, d] = q[0][0] < q[1][0] ? q : [q[1], q[0], q[3], q[2]]; line([feet[0], q[0]], '#71c913', Math.max(1.5, 900 / feet[0][2])); line([feet[1], q[1]], '#71c913', Math.max(1.5, 900 / feet[1][2])); fill([a, b, c, d], '#71c913'); line([a, b, c, d, a], '#ffffff', 1.5);
    if (Math.abs(b[0] - a[0]) < 60) return; g.save(); g.transform((b[0] - a[0]) / 600, (b[1] - a[1]) / 600, (d[0] - a[0]) / 100, (d[1] - a[1]) / 100, a[0], a[1]); g.fillStyle = '#000'; g.font = '800 70px system-ui'; g.textAlign = 'center'; g.fillText(L.data.start, 300, 75, 570); g.restore(); });
}
function drawNames(L, ox, oy) { // names of streets and buildings, the most important first; one that would cover another is left out
  const used = [], room = (x, y, w) => { if (x < 0 || x > W || y < 0 || y > H || used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 + 6 && Math.abs(u[1] - y) < 18)) return false; used.push([x, y, w]); return true; }; g.textAlign = 'center';
  if (L.data.start) { // a flag on a pole that is always tall enough to be seen
    const p = L.pts[0], a = P(p[0] + ox, p[1] + oy, p[2]), b = P(p[0] + ox, p[1] + oy, p[2] + Math.max(22, cam.dist * .07)); if (a && b) { g.font = '800 15px system-ui'; const t = L.data.start, w = g.measureText(t).width + 20; line([a, b], '#ffffff', 2); g.fillStyle = '#71c913'; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] + w + 10, b[1]); g.lineTo(b[0] + w, b[1] + 13); g.lineTo(b[0] + w + 10, b[1] + 26); g.lineTo(b[0], b[1] + 26); g.fill(); g.fillStyle = '#000'; g.fillText(t, b[0] + w / 2, b[1] + 18); room(b[0] + w / 2, b[1] + 13, w); } }
  g.lineWidth = 3.5; g.strokeStyle = '#000';
  for (const { t, x, y, z, big } of CITY(L.id).names) { if (!big && cam.dist > 1100) continue; const p = P(x + ox, y + oy, z); if (!p || eye && p[2] > 130) continue; g.font = big ? '650 13px system-ui' : '500 12px system-ui'; if (!room(p[0], p[1], g.measureText(t).width)) continue; g.strokeText(t, p[0], p[1]); g.fillStyle = big ? '#ffb066' : t === 'Dora Baltea' ? '#7fd6ff' : '#cfcaf0'; g.fillText(t, p[0], p[1]); }
}
