// First person: the world seen from the driver's seat. Used by index.html after city.js, with the same camera (P, seen, polygon).
// From above, the ground can be painted first and everything else on top. From the seat a hill can hide the road behind it,
// and walls pass right beside the camera: so here everything is sorted by distance, and cut where it goes behind us.
const SEAT = 2, WIDER = .62, SIGHT = 900; // height of the eyes, how much wider the view is, how far we see (metres)
let seat = null; // where the driver is and which way they look
function sit(dt, c) { // puts the camera in the car, and turns it a little later than the car: otherwise every small correction shakes the view
  const jump = !seat || Math.hypot(seat.x - c.x, seat.y - c.y, seat.z - c.z) > 15, k = jump ? 1 : 1 - Math.exp(-dt * 12), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * k), long = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = long(mix(jump ? c.F : seat.f, c.F)); let u = mix(jump ? c.U : seat.u, c.U); const lean = dot(u, f); u = long(u.map((v, i) => v - f[i] * lean)); seat = { x:c.x, y:c.y, z:c.z, f, u };
  const down = .07, b = f.map((v, i) => -v * Math.cos(down) + u[i] * Math.sin(down)), q = u.map((v, i) => v * Math.cos(down) + f[i] * Math.sin(down)); // looking a little down, at the road
  Ox = c.x + u[0] * SEAT; Oy = c.y + u[1] * SEAT; Oz = c.z + u[2] * SEAT; back = 0; NEAR = .6; F = zoomed * WIDER;
  [Bx, By, Bz] = b; [Qx, Qy, Qz] = q; Rx = u[1] * f[2] - u[2] * f[1]; Ry = u[2] * f[0] - u[0] * f[2]; Rz = u[0] * f[1] - u[1] * f[0]; return seat;
}
const depth = (q, ox, oy) => { let a = 0; for (const p of q) a -= (p[0] + ox - Ox) * Bx + (p[1] + oy - Oy) * By + (p[2] - Oz) * Bz; return a / q.length; }; // how far ahead the middle of a shape is
const cut = (p, q, ox, oy) => { const f = polygon([p, q, q], 0, ox, oy); return f.length < 2 ? null : [f[0], f.find(a => Math.abs(a[0] - f[0][0]) + Math.abs(a[1] - f[0][1]) > .01) || f[0]]; }; // a line, without the part behind us
function drawFromSeat(L, ribbon, C, job, ox, oy) {
  // things lying on each other are at the same distance: the second number says how much earlier to paint them
  const lay = (q, early, color, alpha = 1, far = SIGHT) => { const z = depth(q, ox, oy); if (z > far) return; const f = polygon(q, 0, ox, oy); if (f.length > 2) job(z + early, () => { g.globalAlpha = alpha; g.beginPath(); outline(f); g.fillStyle = g.strokeStyle = color; g.fill(); if (alpha === 1) { g.lineWidth = 1; g.stroke(); } g.globalAlpha = 1; }); };
  const tiled = (list, early, color, alpha, far) => { for (const t of list) if (seen(t.x + ox, t.y + oy, t.z, t.r)) for (const q of t.list) lay(q, early, color, alpha, far); };
  if (C) {
    for (const c of C.wild || []) if (seen(c.x + ox, c.y + oy, c.z, c.r)) lay(c.q, c.early, c.color);
    C.land.forEach((list, k) => { for (const c of list) if (seen(c.x + ox, c.y + oy, c.z, c.r)) lay(c.q, c.r + 40, shade(k)); });
    tiled(C.water, 44, '#0a3f63'); tiled(C.streets, 19, '#3a28a6'); tiled(C.stripes, 5, '#d9d5f2', 1, 300); tiled(C.dashes, 5, '#ffffff', .6, 200); C.bumps.forEach((b, k) => tiled(b, 4, k ? '#ffffff' : '#ff8214', 1, 300)); if (C.start) tiled(C.start, 4, '#ffffff', 1, 300);
    for (const [p, q] of C.rails) { const z = depth([p, q], ox, oy); if (z < -30 || z > 400) continue; const s = cut(p, q, ox, oy); if (s) job(z + 4, () => line(s, '#8c86b8', Math.min(3, 60 / Math.max(1, z)))); }
  } else drawLogo(SPOT(L.id), [ox, oy]);
  const n = ribbon.length; for (let k = 0; k < n; k++) {
    const a = ribbon[k], b = ribbon[(k + 1) % n], i = k * 2, p = L.pts[i], z = depth([a.o, a.i, b.o, b.i], ox, oy); if (z > SIGHT || !seen(p[0] + ox, p[1] + oy, p[2], L.base + 6)) continue;
    if (a.none) continue; if (a.hole) { for (const e of ['o', 'i']) { const s = k % 2 && cut(a[e], b[e], ox, oy); if (s) job(z, () => line(s, '#ff8214', 1.5)); } continue; }
    const U = L.U[i], above = (Ox - p[0] - ox) * U[0] + (Oy - p[1] - oy) * U[1] + (Oz - p[2]) * U[2] > 0, stripe = k % 4 < 2; // light and dark stripes, to feel the speed
    lay([a.o, b.o, b.i, a.i], C ? 36 : 0, !above ? '#170b52' : L.data.ground ? SLOPES[Math.round(Math.max(-3, Math.min(3, L.T[i][2] * 14))) + 3] : stripe ? '#2a1580' : '#241172');
    for (const [e, E, c] of [['o', 'O', '#14d4ff'], ['i', 'I', '#ff14c9']]) { if (a.off && a.off[e]) continue; const far = depth([a[e], b[e]], ox, oy), f = polygon([a[e], b[e], b[E], a[E]], 0, ox, oy), s = cut(a[E], b[E], ox, oy); if (f.length < 3) continue; const w = Math.max(1, Math.min(3, 330 / Math.max(1, far)));
      job(far, () => { g.globalAlpha = .16; fill(f, c); if (s) { g.globalAlpha = .28; line(s, c, w * 4); g.globalAlpha = 1; line(s, c, w); } g.globalAlpha = 1; }); }
  }
}
function drawWalls(b, walls, [wall, , edge], job, ox, oy) { // the walls of a building near the road, cut where they pass beside us
  for (const [p, q, from] of walls) {
    const at = (v, h) => [v[0], v[1], h], up = (v, k) => at(v, v[2] + (b.top - v[2]) * k), f = polygon([at(p, p[2] + from), at(q, q[2] + from), at(q, b.top), at(p, b.top)], 0, ox, oy); if (f.length < 3) continue;
    const z = depth([p, q], ox, oy), top = cut(at(p, b.top), at(q, b.top), ox, oy), gate = from && cut(at(p, p[2] + from), at(q, q[2] + from), ox, oy);
    job(z, () => { fill(f, wall); if (b.windows && b.floors && detail === 2) { g.beginPath(); for (let k = 0; k < b.floors; k++) if ((k + .3) / b.floors * b.h > from) outline(polygon([up(p, (k + .3) / b.floors), up(q, (k + .3) / b.floors), up(q, (k + .85) / b.floors), up(p, (k + .85) / b.floors)], 0, ox, oy)); g.globalAlpha = .75; g.fillStyle = b.windows; g.fill(); g.globalAlpha = 1; } if (top) line(top, edge, 1.4); if (gate) line(gate, '#ffd166', 3); });
  }
}
function drawBonnet(c) { // the nose of our own car, at the bottom of the screen
  const at = (f, s, h) => combine({ ...c, F:eye.f, U:eye.u }, f, s, h), q = [at(.9, -.62, .95), at(.9, .62, .95), at(2.7, .16, .8), at(2.7, -.16, .8)]; if (!q.every(Boolean)) return; fill(q, '#ffffff'); fill([at(.9, -.09, .95), at(.9, .09, .95), at(2.7, .035, .8), at(2.7, -.035, .8)], '#71c913'); line([...q, q[0]], '#0006', 1);
  if (c.boost > .05) { g.globalAlpha = c.boost * .5; line([[0, H], [W, H]], '#ff8214', 26); g.globalAlpha = 1; } // thrusters: a glow from below
}
