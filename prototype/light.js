// Light and shadows: they show how high things are and which way they face. Loaded after city.js, before the page's own script.
// The light is fixed, so everything that stands still gets its colour once. A shadow is a little to the side of its car, or the car would
// cover it. It is always the same little, however high the car is: a car lands next to its shadow.
const SUN = [.37, -.28, .886], ASIDE = 3;
const bright = (x, y, z) => .5 + .53 * Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]); // how much light a surface gets, from the direction it faces
const shades = new Map();
function shaded(color, light) { // a '#rrggbb' colour in 32 steps of light, each worked out once
  const step = Math.round(light * 32), key = color + step; let c = shades.get(key);
  if (!c) shades.set(key, c = '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * step / 32)).toString(16).padStart(2, '0')).join('')); return c;
}
// What is under a point: the height of the highest road or ground below it, and which way that surface faces
const FLOOR = [0, 0, 1], CELL = 12, cell = (x, y) => Math.floor(x / CELL) * 4096 + Math.floor(y / CELL);
const BELOW = lazy(l => {
  if (!l.solid3d) return (x, y, z, up) => { const h = LAND(l.id)(x, y); return [h, l.data.ground && z - h < .5 && up[2] > .5 ? up : FLOOR]; };
  const cells = new Map(), road = RIBBON(l.id); road.forEach((a, k) => { const b = road[(k + 1) % road.length], U = l.U[k * 2], q = [a.o, b.o, b.i, a.i]; if (a.hole || a.none || Math.abs(U[2]) < .15) return; // a wall catches no shadow from above
    const x = q.map(p => p[0]), y = q.map(p => p[1]), piece = { q, p:l.pts[k * 2], U:U[2] < 0 ? U.map(v => -v) : U, near:U[2] < 0 ? -.8 : .8 }, used = new Set(); for (let i = Math.min(...x); i < Math.max(...x) + CELL; i += CELL) for (let j = Math.min(...y); j < Math.max(...y) + CELL; j += CELL) used.add(cell(i, j)); for (const c of used) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push(piece); } });
  return (x, y, z) => { let best = 0, face = FLOOR; for (const { q, p, U, near } of cells.get(cell(x, y)) || []) { const h = p[2] - ((x - p[0]) * U[0] + (y - p[1]) * U[1]) / U[2]; if (h > best && h < z + near && /* a car can hang from a road that is upside down */ core.inside(x, y, q)) { best = h; face = U; } } return [best, face]; };
});
function drawShadow(c, k, job) { // the shape of the car on what is under it. In the air there is also a line down to it, as long as the car is high
  const o = scene.at[c.on], [h, N] = BELOW(LEVELS[c.on].id)(c.x - o[0], c.y - o[1], c.z, c.U), { F, U } = c, rx = U[1] * F[2] - U[2] * F[1], ry = U[2] * F[0] - U[0] * F[2];
  const at = (f, r) => { const x = (F[0] * f + rx * r - SUN[0] * ASIDE) * k, y = (F[1] * f + ry * r - SUN[1] * ASIDE) * k; return P(c.x + x, c.y + y, h + .08 - (x * N[0] + y * N[1]) / N[2]); }, q = [at(2.7, 0), at(-1.7, 1.4), at(-1.7, -1.4)], under = P(c.x, c.y, h); if (!under || !q.every(Boolean)) return;
  job(under[2] - 2, () => { g.globalAlpha = .8;fill(q, '#000000'); if (c.z - h > 1) { const m = P(c.x, c.y, c.z); g.globalAlpha = .8; line([...q, q[0]], c.color, 1.2); g.globalAlpha = .45; if (m) line([m, under], c.color, 1.2); } g.globalAlpha = 1; });
}
