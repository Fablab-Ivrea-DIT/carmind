// CarMind engine: tracks, cars, player code and PPO. No page access, so it runs in a Web Worker and in Node.
// Everything lives in one function so the page can hand its source to a Worker even when opened from disk.
// TRACKS is the list of files in tracks/, collected in catalog.js. They are only data: tracks/README.md explains every value.
function CarMind(TRACKS) {
  const DT = 0.05, OUT = 3, VIEW = 40, G = 10, LIFT = 16.5, TOP = 1.5; // TOP = how high a car is
  const CARS = 64, T = 128, B = CARS * T, MB = 512, EPOCHS = 6, GAMMA = 0.99, LAMBDA = 0.95, CLIP = 0.2, ENTROPY = 0.003;
  const FILES = ['map_inputs', 'reward', 'build_brain', 'drive', 'activation', 'update_weight'];
  const LEVELS = TRACKS.map((data, k) => ({ id: data.id, name: `${k + 1}. ${data.name}`, hint: data.hint, data }));
  // ---------- a track is a ribbon in space: at each of its points (L.n of them) a position, forward (T), right (S), up (U), a width, and how it bends
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unitv = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function even(q, n) { // the same closed line, as n evenly spaced points; extra numbers in each point are carried along
    const at = [0]; q.forEach((p, i) => { const b = q[(i + 1) % q.length]; at.push(at[i] + Math.hypot(b[0] - p[0], b[1] - p[1], (b[2] || 0) - (p[2] || 0))); }); let k = 0;
    const out = Array.from({ length: n }, (_, i) => { const d = i / n * at[q.length]; while (at[k + 1] < d) k++; const u = (d - at[k]) / (at[k + 1] - at[k] || 1), a = q[k], b = q[(k + 1) % q.length], last = k === q.length - 1; return a.map((v, j) => j === 6 && last ? v : v + (b[j] - v) * u); }); out.total = at[q.length]; return out;
  }
  const ovalLine = ({ straight, radius: r }) => { const a = straight / 2; return [...Array.from({ length: 100 }, (_, i) => [-a + 2 * a * i / 100, r]), ...Array.from({ length: 100 }, (_, i) => { const t = Math.PI / 2 - Math.PI * i / 100; return [a + r * Math.cos(t), r * Math.sin(t)]; }), ...Array.from({ length: 100 }, (_, i) => [a - 2 * a * i / 100, -r]), ...Array.from({ length: 100 }, (_, i) => { const t = -Math.PI / 2 - Math.PI * i / 100; return [-a + r * Math.cos(t), r * Math.sin(t)]; })]; };
  const roundLine = ({ radius, waves = [] }) => Array.from({ length: 1024 }, (_, i) => { const a = i / 512 * Math.PI, r = waves.reduce((r, [size, count, shift]) => r + size * Math.sin(count * a + shift), radius); return [r * Math.cos(a), r * Math.sin(a)]; });
  const rise = (G, x, y) => { const u = Math.max(0, Math.min(G.rows[0].length - 1.001, (x - G.x) / G.step)), v = Math.max(0, Math.min(G.rows.length - 1.001, (y - G.y) / G.step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, r = G.rows[j], q = G.rows[j + 1]; return ((r[i] * (1 - a) + r[i + 1] * a) * (1 - b) + (q[i] * (1 - a) + q[i + 1] * a) * b) / 10; }; // how high the ground is at a place, in metres
  const inside = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  for (const L of LEVELS) {
    const D = L.data, loops = D.loops || []; let q = D.oval ? ovalLine(D.oval) : D.round ? roundLine(D.round) : D.path;
    const around = q.reduce((sum, p, i) => { const b = q[(i + 1) % q.length]; return sum + Math.hypot(b[0] - p[0], b[1] - p[1]); }, 0); let points = 512; while (around / points > 2.6) points *= 2; const N = L.n = points; // a point at least every 2.6 metres
    const M = 2 * N; q = even(q, N); if (D.path) for (let k = 0; k < 6; k++) q = q.map((p, i) => [0, 1].map(d => (q[(i + N - 1) % N][d] + 2 * p[d] + q[(i + 1) % N][d]) / 4)); q = even(q, M);
    const flat = q.total, ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, line = [];
    const z = D.height && [...D.height, [flat, D.height[0][1]]]; // the heights, closed into a loop. A mountain has hundreds, so we look for the right one by halves
    const height = m => { if (D.hills) return D.hills.middle - D.hills.size * Math.cos(m / flat * 2 * Math.PI * D.hills.count); if (!z) return 0; m = (m + flat) % flat; let k = 0, end = z.length - 1; while (end - k > 1) { const mid = (k + end) >> 1; if (z[mid][0] < m) k = mid; else end = mid; } return z[k][1] + (z[k + 1][1] - z[k][1]) * (m - z[k][0]) / (z[k + 1][0] - z[k][0]); };
    const soft = m => { let t = 0; for (let k = -4; k <= 4; k++) t += height(m + k); return t / 9; }; // round off the corners of the height profile
    for (let i = 0; i < M; i++) { // points: x, y, z, side x, side y, side z, metres on the flat plan
      const m = i / M * flat, a = q[(i + M - 1) % M], b = q[(i + 1) % M], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, 0], S = [-t[1], t[0], 0]; let off = 0;
      for (const [w] of loops) if (Math.abs(m - w) < 45) off += m < w ? -5 * ease((m - w + 45) / 45) : 5 * (1 - ease((m - w) / 45)); // step aside, so a loop does not end where it began
      const p = add([q[i][0], q[i][1], soft(m)], S, off); line.push([...p, ...S, m]);
      for (const [w, R] of loops) if (m <= w && m + flat / M > w) for (let k = 1; k < 60; k++) { const h = k / 60 * 2 * Math.PI, o = -5 + 10 * ease(k / 60); line.push([...add(add(add([q[i][0], q[i][1], soft(m)], S, o), t, R * Math.sin(h)), [0, 0, 1], R * (1 - Math.cos(h))), ...S, m + 0.001 * k]); }
    }
    const e = even(line, N), len = e.total; L.length = len; L.step = len / N; L.pts = e.map(v => v.slice(0, 3)); L.reach = Math.max(...L.pts.map(p => Math.hypot(p[0], p[1]))); L.solid3d = !D.ground && !!(D.hills || D.height || D.loops); // solid3d = the road hangs in the air. With a ground, it lies on it
    L.T = L.pts.map((p, i) => unitv(add(L.pts[(i + 1) % N], L.pts[(i + N - 1) % N], -1))); L.S = e.map((v, i) => { const S = v.slice(3, 6); return unitv(add(S, L.T[i], -dot(S, L.T[i]))); }); L.U = L.T.map((t, i) => cross(t, L.S[i]));
    const turn = i => add(L.T[(i + 1) % N], L.T[(i + N - 1) % N], -1); L.bend = L.pts.map((_, i) => dot(turn(i), L.S[i]) / (2 * L.step)); L.lift = L.pts.map((_, i) => dot(turn(i), L.U[i]) / (2 * L.step));
    const plan = e.map(v => v[6]), find = m => { const k = plan.findIndex(v => v >= m); return (k < 0 ? 0 : k) * L.step; };
    L.hole = plan.map(m => (D.holes || []).some(([a, b]) => m > a && m < b)); L.rock = (D.rocks || []).map(([m, d, size]) => ({ s: find(m), d, r: size, high: 2.4 }));
    L.gaps = []; L.hole.forEach((h, i) => { if (h && !L.hole[(i + N - 1) % N]) { let k = 0; while (L.hole[(i + k) % N]) k++; L.gaps.push({ s: i * L.step, size: k * L.step }); } }); // every hole: where it starts and how long it is
    L.end = D.finish ? find(D.finish) : 0; const run = L.end || len; // end = where the finish line is, 0 on a track that goes round
    L.open = i => !L.end || i * L.step < L.end + 25 || i * L.step > len - 8; // with a finish line there is no road between it and the start
    L.bumps = (D.bumps || []).map(m => ({ s: find(m) })); L.limit = Math.max(2400, Math.round(run / 9 / DT)); // moments a car gets: enough for a lap at 9 metres per second
    // half of the width at every point. narrow = [where along the lap from 0 to 1, how wide, how long]
    const base = L.base = (D.width || 12) / 2;
    L.half = Float64Array.from({ length: N }, (_, i) => !L.open(i) ? 0 : (D.narrow || []).reduce((h, [at, wide, long]) => { let d = Math.abs(i / N - at); d = Math.min(d, 1 - d) / long; return Math.min(h, base - (base - wide / 2) * Math.exp(-d * d * d * d)); }, base));
    L.gates = Math.max(16, Math.round(run / 32)); L.gateAt = Array.from({ length: L.gates }, (_, k) => L.end ? Math.round(k * L.end / L.step / (L.gates - 1)) : Math.round(k * N / L.gates) % N); // the last gate is the finish line, if there is one
    const LATE = ['tall', 'low', 'rows', 'across', 'gateSpan', 'goals']; for (const k of LATE) Object.defineProperty(L, k, { configurable: true, get() { for (const x of LATE) delete L[x]; survey(L); return L[k]; } }); // slow to work out on a big map, so only when somebody uses the track
  }
  function survey(L) {
    const D = L.data, len = L.length, base = L.base;
    // buildings on the road, as two tables: one row per metre along the road, one cell per half metre across. tall = the top of the building there, low = where it starts, above zero in a passage
    L.tall = L.low = null; L.rows = L.across = 0; const solids = [...(D.buildings || []), ...(D.landmarks || [])];
    if (solids.length) {
      const rows = L.rows = Math.ceil(len), across = L.across = Math.ceil(4 * base), box = b => { const x = b.map(p => p[0]), y = b.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; }, all = solids.map(b => ({ ...b, box: box(b.outline) })), ways = (D.passages || []).map(p => ({ ...p, box: box(p.path) }));
      const close = (x, y, by) => ({ box: b }) => x > b[0] - by && x < b[1] + by && y > b[2] - by && y < b[3] + by; L.tall = new Float32Array(rows * across); L.low = new Float32Array(rows * across);
      for (let r = 0; r < rows; r++) {
        const s = (r + 0.5) / rows * len, [x, y] = place(L, s, 0), near = all.filter(close(x, y, base + 2)), under = near.length ? ways.filter(close(x, y, base + 9)) : [];
        if (near.length) for (let c = 0; c < across; c++) {
          const p = place(L, s, (c + 0.5) / 2 - base), k = r * across + c; for (const b of near) if (inside(p[0], p[1], b.outline)) { const from = b.from || 0; L.low[k] = L.tall[k] ? Math.min(L.low[k], from) : from; L.tall[k] = Math.max(L.tall[k], b.height); }
          if (L.tall[k]) for (const w of under) if (toLine(p, w.path) < w.width / 2) L.low[k] = Math.max(L.low[k], w.height);
        }
      }
    }
    // gates fill the widest free part of the road, and the goal is the middle of it: never inside a building
    L.gateSpan = L.gateAt.map(i => { const h = L.half[i]; if (!L.tall) return [-h, h]; let best = [0, 0], from = -h; for (let d = -h; d <= h + 0.25; d += 0.25) if (d > h || bumpsInto(L, i * L.step, d, 0)) { const end = Math.min(d, h); if (end - from > best[1] - best[0]) best = [from, end]; from = d + 0.25; } return best; });
    L.goals = L.gateAt.map((i, k) => add(L.pts[i], L.S[i], (L.gateSpan[k][0] + L.gateSpan[k][1]) / 2));
  }
  function place(L, s, d) { const f = s / L.step, i = Math.floor(f) % L.n, j = (i + 1) % L.n, u = f - Math.floor(f), at = k => (L.pts[i][k] + L.S[i][k] * d) * (1 - u) + (L.pts[j][k] + L.S[j][k] * d) * u; return [at(0), at(1), at(2)]; }
  function toLine(p, line) { let best = 1e9; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], x = b[0] - a[0], y = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); best = Math.min(best, Math.hypot(a[0] + x * u - p[0], a[1] + y * u - p[1])); } return best; }
  function solid(L, s, d, from, to) { // is there a piece of building here, between these two heights?
    const c = Math.floor((d + L.base) * 2); if (c < 0 || c >= L.across) return false; let r = Math.floor(s / L.length * L.rows) % L.rows; if (r < 0) r += L.rows; const k = r * L.across + c; return L.tall[k] > 0 && from < L.tall[k] && to > L.low[k];
  }
  function bumpsInto(L, s, d, h) { if (!L.tall) return false; for (const w of [-0.7, 0, 0.7]) if (solid(L, s, d + w, h, h + TOP) || solid(L, s + 1, d + w, h, h + TOP)) return true; return false; } // would a car here, at this height, touch a building?
  const level = id => LEVELS.find(l => l.id === id);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  // ---------- moving on the ribbon. A car knows s (metres along), d (metres right of the middle), phi (angle to the road), h (height above it)
  const index = (L, s) => { const i = Math.floor(s / L.step) % L.n; return i < 0 ? i + L.n : i; };
  const apart = (L, a, b) => { let d = (a - b) % L.length; if (d > L.length / 2) d -= L.length; if (d < -L.length / 2) d += L.length; return d; };
  const EYE = 1, WALL = 1.8, SIGHT = 100;
  function march(c, side, up, max) { // a laser from the car, metres until a wall, a building, a rock or the road. It bends with the road, so "up" is measured from the road
    const L = c.L, flat = Math.cos(up), climb = Math.sin(up); let s = c.s, d = c.d, a = c.phi + side, h = c.h + EYE;
    for (let m = 1; m <= max; m++) {
      const k = L.bend[index(L, s)], ds = Math.cos(a) * flat / Math.max(0.2, 1 - k * d); s += ds; d += Math.sin(a) * flat; a -= k * ds; h += climb;
      const j = index(L, s), out = Math.abs(d) > L.half[j]; if (!L.hole[j] && (out ? h > 0 && h < WALL : h <= 0)) return m;
      for (const o of L.rock) if (h > 0 && h < o.high && Math.abs(d - o.d) < o.r && Math.abs(apart(L, s, o.s)) < o.r) return m;
      if (L.tall && h > 0 && solid(L, s, d, h, h)) return m;
    }
    return max;
  }
  const NOTHING = { far: SIGHT, size: 0, d: null };
  function ahead(c, list, n) { // the holes, rocks or bumps in front of the car, closest first
    const L = c.L, found = []; for (const o of list) { const past = (c.s - o.s + L.length) % L.length; if (o.size && past < o.size) found.push({ far: 0, size: o.size - past }); else if (L.length - past < SIGHT) found.push({ far: L.length - past, size: o.size || 0, d: o.d }); }
    return found.sort((a, b) => a.far - b.far)[n] || NOTHING;
  }
  function newCar(id) { // every car, every time, starts from the start line
    const c = { id, L: level(id), s: 0, d: 0, phi: 0, h: 0, v: 0, air: false, vel: [0, 0, 0], fuel: 1, i: 0, gate: 1, passed: 0, t: 0, lapFrom: 0, lap: 0, steer: 0, gas: 0, boost: 0, progress: 0, hitGate: false, didLap: false, crashed: false, total: 0, born: Math.random() };
    pose(c); return c;
  }
  function pose(c) { // from road coordinates to a place and a direction in space
    const L = c.L, i = index(L, c.s), j = (i + 1) % L.n, f = c.s / L.step - Math.floor(c.s / L.step), mix = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    const T = mix(L.T[i], L.T[j]), S = mix(L.S[i], L.S[j]), U = unitv(mix(L.U[i], L.U[j])); c.i = i; c.U = U; c.F = unitv(add(add([0, 0, 0], T, Math.cos(c.phi)), S, Math.sin(c.phi)));
    [c.x, c.y, c.z] = add(add(mix(L.pts[i], L.pts[j]), S, c.d), U, c.h);
  }
  const goal = (c, n) => c.L.goals[c.L.end ? Math.min(c.gate + n, c.L.gates - 1) : (c.gate + n) % c.L.gates];
  const unit = v => Math.max(-1, Math.min(1, +v || 0));
  const hitsRock = c => c.L.rock.some(o => c.h < o.high && Math.abs(c.d - o.d) < o.r + 0.7 && Math.abs(apart(c.L, c.s, o.s)) < o.r + 1) || bumpsInto(c.L, c.s, c.d, c.h);
  const KICK = 0.12, CALM = 12; // a speed bump throws the car up by this much of its speed, but not below 12 metres per second
  function roll(c) {
    const L = c.L, n = Math.max(1, Math.ceil(c.v * DT)), dt = DT / n, cap = c.boost > 0 ? 42 : 30;
    for (let k = 0; k < n; k++) {
      const i = index(L, c.s), up = L.T[i][2] * Math.cos(c.phi) + L.S[i][2] * Math.sin(c.phi), push = (c.gas > 0 ? 12 : 20) * c.gas + 8 * c.boost;
      c.v += ((c.v > cap && push > 0 ? -6 : push) - G * up) * dt; c.v = Math.max(0, Math.min(48, c.v));
      const yaw = c.v > 0.1 ? c.steer * Math.min(c.v / 5, 14 / c.v) : 0, along = c.v * Math.cos(c.phi) / Math.max(0.2, 1 - L.bend[i] * c.d); // fast cars turn wide
      c.phi += (yaw - L.bend[i] * along) * dt; c.d += c.v * Math.sin(c.phi) * dt; const was = c.s; c.s += along * dt; if (c.s < 0) c.s += L.length; if (c.s >= L.length) c.s -= L.length;
      const j = index(L, c.s); if (Math.abs(c.d) > L.half[j] || hitsRock(c)) { c.crashed = true; break; }
      const grip = G * L.U[j][2] + (c.v * Math.cos(c.phi)) ** 2 * L.lift[j] - LIFT * c.boost; // what presses the car on the road: gravity and bends, minus thrusters
      if (L.hole[j] || grip < 0) { pose(c); c.air = true; c.h = 0.02; c.vel = [c.F[0] * c.v, c.F[1] * c.v, c.F[2] * c.v]; return; }
      if (c.v > CALM) for (const b of L.bumps) { const a = apart(L, b.s, was), z = apart(L, b.s, c.s); if (a > 0 !== z > 0 && Math.abs(a) < 3) { pose(c); c.air = true; c.h = 0.02; c.vel = add([c.F[0] * c.v, c.F[1] * c.v, c.F[2] * c.v], c.U, KICK * c.v); return; } }
    }
    pose(c);
  }
  function fly(c) {
    const L = c.L, push = c.boost * DT, turn = c.steer * 0.5 * DT, [vx, vy] = c.vel; let v = [vx - vy * turn, vy + vx * turn, c.vel[2] - G * DT];
    v = add(add(v, c.U, LIFT * push), c.F, 8 * push); c.vel = v; const p = add([c.x, c.y, c.z], v, DT), was = c.h; let best = 1e9, i = c.i;
    for (let k = -40; k <= 70; k++) { const j = (c.i + k + L.n) % L.n, q = L.pts[j], e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (e < best) { best = e; i = j; } }
    const rel = add(p, L.pts[i], -1), T = L.T[i], S = L.S[i]; c.i = i; c.s = (i * L.step + Math.max(-L.step, Math.min(L.step, dot(rel, T))) + L.length) % L.length; c.d = dot(rel, S); c.h = dot(rel, L.U[i]); c.phi = Math.atan2(dot(v, S), dot(v, T)); [c.x, c.y, c.z] = p;
    c.U = unitv(add(c.U, L.U[i], 0.15)); const F = add(v, c.U, -dot(v, c.U)); if (Math.hypot(...F) > 0.5) c.F = unitv(F); c.v = Math.hypot(...v);
    if (hitsRock(c) || p[2] < -0.3 || c.h < -6) { c.crashed = true; return; }
    if (c.h <= 0 && !L.hole[i] && Math.abs(c.d) <= L.half[i]) { if (was < -0.4) { c.crashed = true; return; } c.air = false; c.h = 0; c.v = Math.min(48, Math.hypot(dot(v, T), dot(v, S))); pose(c); } // landed, or hit the far edge of the hole
  }
  function move(c, steer, gas, boost) {
    const L = c.L, from = c.s; c.steer = unit(steer); c.gas = unit(gas); c.boost = c.fuel > 0 ? Math.max(0, unit(boost)) : 0; c.t++;
    c.fuel = Math.max(0, Math.min(1, c.fuel + (c.boost > 0 ? -0.7 * c.boost : c.air ? 0 : 0.2) * DT)); if (c.air) fly(c); else roll(c);
    c.progress = apart(L, c.s, from); c.hitGate = c.didLap = false;
    if (!c.crashed && (c.i - L.gateAt[c.gate] + L.n) % L.n < L.n / 4) {
      c.gate = L.end ? Math.min(c.gate + 1, L.gates - 1) : (c.gate + 1) % L.gates; c.passed++; c.hitGate = true;
      if (L.end) { if (c.passed === L.gates - 1) { c.didLap = true; c.lap = c.t * DT; } } // from standing still to the finish line
      else if (c.passed === 1) c.lapFrom = c.t; else if ((c.passed - 1) % L.gates === 0) { c.didLap = true; c.lap = (c.t - c.lapFrom) * DT; c.lapFrom = c.t; }
    }
  }

  // ---------- what player code can ask: one read-only object, so code cannot teleport its car
  let cur = null, lasers = null;
  const nth = n => Math.max(0, Math.min(15, Math.floor(+n || 0)));
  const to = n => { const g = goal(cur, nth(n)); return [g[0] - cur.x, g[1] - cur.y, g[2] - cur.z]; }, bearing = r => Math.atan2(dot(r, cross(cur.U, cur.F)), dot(r, cur.F)), asin = v => Math.asin(Math.max(-1, Math.min(1, v))) * 180 / Math.PI;
  const car = Object.freeze({
    distance: (side = 0, up = 0) => { const a = +side || 0, b = +up || 0, d = march(cur, a * Math.PI / 180, b * Math.PI / 180, VIEW); if (lasers) lasers.push(a, b, d); return d; },
    goal_distance: (n = 0) => Math.hypot(...to(n)),
    goal_angle: (n = 0) => bearing(to(n)) * 180 / Math.PI,
    goal_pitch: (n = 0) => { const r = to(n); return asin(dot(r, cur.U) / (Math.hypot(...r) || 1)); },
    goal_visible: (n = 0) => { const r = to(n), d = Math.max(1, Math.min(VIEW, Math.floor(Math.hypot(...r)))); return march(cur, bearing(r), 0, d) >= d; },
    hole_distance: (n = 0) => ahead(cur, cur.L.gaps, nth(n)).far, hole_size: (n = 0) => ahead(cur, cur.L.gaps, nth(n)).size,
    rock_distance: (n = 0) => ahead(cur, cur.L.rock, nth(n)).far, rock_side: (n = 0) => { const o = ahead(cur, cur.L.rock, nth(n)); return o.d === null ? 0 : o.d - cur.d; },
    bump_distance: (n = 0) => ahead(cur, cur.L.bumps, nth(n)).far,
    speed: () => cur.v, rising: () => cur.air ? cur.vel[2] : cur.v * cur.F[2],
    slope: (metres = 0) => asin(+metres ? cur.L.T[index(cur.L, cur.s + +metres)][2] : cur.F[2]), upright: () => cur.U[2],
    height: () => cur.h, on_ground: () => !cur.air, fuel: () => cur.fuel,
    steering: () => cur.steer, throttle: () => cur.gas, boost: () => cur.boost, time: () => cur.t * DT, gates: () => cur.passed,
    progress: () => cur.progress, passed_gate: () => cur.hitGate, finished_lap: () => cur.didLap, crashed: () => cur.crashed,
  });

  // ---------- player code
  class PlayerError extends Error { constructor(file, message, line) { super(message); this.file = file; this.line = line || 0; } }
  let code = null, starts = null, table = null, inputs = 0, layers = null;
  const join = files => { let n = 1; starts = []; return FILES.map(f => { starts.push(n); n += files[f].split('\n').length; return files[f]; }).join('\n'); };
  const ITALIAN = [ // the browser's own errors, for people who don't read English. Anything else stays as it is
    [/^(.+) is not a function$/, '$1 non è una funzione: hai scritto bene il nome?'], [/^(.+) is not defined$/, '$1 non esiste: hai scritto bene il nome?'],
    [/^Cannot read properties of (undefined|null) \(reading '(.+)'\)$/, 'Stai chiedendo "$2" a qualcosa che non esiste ($1)'], [/^Cannot assign to read only property '(.+?)'.*$/, 'Non puoi cambiare $1: si può solo leggere'],
    [/^Assignment to constant variable\.?$/, 'Non puoi cambiare una const: usa let'], [/^Identifier '(.+)' has already been declared$/, '$1 esiste già: usa un altro nome'], [/^Cannot access '(.+)' before initialization$/, 'Stai usando $1 prima di averla creata'],
    [/^Unexpected end of input$/, 'Il codice finisce troppo presto: manca una parentesi?'], [/^missing \) after argument list$/, 'Manca una ) oppure una virgola'], [/^Unexpected identifier '(.+)'$/, 'Non mi aspettavo $1: manca una virgola?'],
    [/^Unexpected token '(.+)'$/, 'Non mi aspettavo $1: manca qualcosa prima?'], [/^Invalid or unexpected token$/, 'C\'è un simbolo che non capisco: manca un apice?'], [/^Maximum call stack size exceeded$/, 'La funzione chiama se stessa senza fermarsi mai'],
  ];
  const italian = m => { for (const [a, b] of ITALIAN) if (a.test(m)) return m.replace(a, b); return m; };
  function blame(file, e) { // turn a crash inside player code into "this file, this line"
    if (e instanceof PlayerError) return e;
    const m = /(?:<anonymous>|Function):(\d+):\d+/.exec(e && e.stack || ''); let line = 0;
    if (m) { const L = +m[1] - 3; for (let k = FILES.length - 1; k >= 0; k--) if (L >= starts[k]) { file = FILES[k]; line = L - starts[k] + 1; break; } }
    return new PlayerError(file, italian(String(e && e.message || e)), line);
  }
  const call = (file, ...args) => { try { return code[file](...args); } catch (e) { throw blame(file, e); } };
  const number = (file, v, what) => { const n = typeof v === 'boolean' ? +v : v; if (typeof n !== 'number' || !Number.isFinite(n)) throw new PlayerError(file, `${what} deve essere un numero, ma è ${Array.isArray(v) ? 'una lista' : String(v)}`); return n; };
  function readInputs(c, o, p) {
    cur = c; const r = call('map_inputs', car);
    if (!Array.isArray(r)) throw new PlayerError('map_inputs', 'map_inputs() deve restituire una lista, per esempio [car.speed()]');
    if (inputs && r.length !== inputs) throw new PlayerError('map_inputs', `map_inputs() deve restituire sempre la stessa quantità di numeri: prima erano ${inputs}, poi ${r.length}`);
    for (let k = 0; k < r.length; k++) o[p + k] = number('map_inputs', r[k], `Il valore ${k + 1} di map_inputs()`);
    return r.length;
  }
  const readReward = c => { cur = c; return number('reward', call('reward', car), 'Il risultato di reward()'); };
  function steerWith(c, out) {
    cur = c; const r = call('drive', out, car);
    if (!r || typeof r !== 'object') throw new PlayerError('drive', 'drive() deve restituire { steer, throttle }, e se vuoi anche boost');
    move(c, number('drive', r.steer, 'steer'), number('drive', r.throttle, 'throttle'), r.boost === undefined ? 0 : number('drive', r.boost, 'boost'));
  }
  function compile(files) { // all or nothing: a mistake leaves the previous code and brain untouched
    const old = [code, starts, table, inputs, layers];
    try { return tryCompile(files); } catch (e) { [code, starts, table, inputs, layers] = old; throw e; }
  }
  let most = {}; const setLimits = l => { most = l || {}; }; // when somebody set limits: how big a brain may be { inputs, layers, neurons }, and how long it may train { updates, laps }
  function tryCompile(files) {
    for (const f of FILES) { try { new Function('"use strict";\n' + files[f]); } catch (e) { throw new PlayerError(f, italian(e.message)); } }
    const src = '"use strict";\n' + join(files) + `\n;return { ${FILES.map(f => `${f}: typeof ${f} === "function" ? ${f} : null`).join(', ')} };`;
    let next; try { next = new Function(src)(); } catch (e) { throw blame(FILES[0], e); }
    for (const f of FILES) if (!next[f]) throw new PlayerError(f, `Non c'è nessuna funzione che si chiama ${f}`);
    code = next; const tmp = [], c = newCar(LEVELS[0].id), was = inputs; inputs = 0;
    const n = readInputs(c, tmp, 0); if (n < 1 || n > 64) { inputs = was; throw new PlayerError('map_inputs', 'map_inputs() deve restituire da 1 a 64 numeri'); } if (n > (most.inputs || 64)) throw new PlayerError('map_inputs', `Il limite è ${most.inputs} ingressi, ma map_inputs() ne restituisce ${n}`);
    const L = call('build_brain');
    if (!Array.isArray(L) || L.length < 1 || L.length > 4 || L.some(k => !Number.isInteger(k) || k < 1 || k > 64)) throw new PlayerError('build_brain', 'build_brain() deve restituire da 1 a 4 numeri interi tra 1 e 64, per esempio [16, 16]');
    if (L.length > (most.layers || 4)) throw new PlayerError('build_brain', `Il limite è ${most.layers} strati, ma build_brain() ne restituisce ${L.length}`); if (L.some(k => k > (most.neurons || 64))) throw new PlayerError('build_brain', `Il limite è ${most.neurons} neuroni per strato, ma qui ce n'è uno da ${Math.max(...L)}`);
    steerWith(c, [0, 0, 0]); readReward(c); number('update_weight', call('update_weight', 0.1, 0.1, {}), 'Il risultato di update_weight()');
    const t = new Float32Array(4001); for (let i = 0; i <= 4000; i++) t[i] = number('activation', call('activation', (i - 2000) / 200), 'Il risultato di activation()');
    table = t; const same = !!layers && n === was && L.join() === layers.join(); inputs = n; layers = L.slice(); return same;
  }

  // ---------- the brain: a plain network; the activation is read from a table so any function works
  class Net {
    constructor(sz, last) {
      this.sz = sz; this.L = sz.length - 1; this.W = []; this.G = []; this.mem = [];
      for (let l = 0; l < this.L; l++) {
        const n = sz[l], m = sz[l + 1], w = new Float64Array((n + 1) * m), s = (l === this.L - 1 ? last : 1) / Math.sqrt(n);
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) w[j * (n + 1) + i] = gauss() * s;
        this.W.push(w); this.G.push(new Float64Array(w.length)); this.mem.push(Array.from(w, () => ({})));
      }
      this.A = sz.map(n => new Float64Array(n)); this.S = sz.map(n => new Float64Array(n)); this.D = sz.map(n => new Float64Array(n));
    }
    forward(x, o) {
      const A = this.A, n0 = this.sz[0]; for (let i = 0; i < n0; i++) A[0][i] = x[o + i];
      for (let l = 0; l < this.L; l++) {
        const n = this.sz[l], m = this.sz[l + 1], w = this.W[l], a = A[l], b = A[l + 1], s = this.S[l + 1], last = l === this.L - 1;
        for (let j = 0, p = 0; j < m; j++) {
          let z = 0; for (let i = 0; i < n; i++) z += w[p++] * a[i]; z += w[p++];
          if (last) b[j] = z; else { const u = (z + 10) * 200, i = u <= 0 ? 0 : u >= 3999 ? 3999 : u | 0, k = table[i + 1] - table[i]; b[j] = table[i] + (u - i) * k; s[j] = k * 200; }
        }
      }
      return A[this.L];
    }
    backward() {
      for (let l = this.L - 1; l >= 0; l--) {
        const n = this.sz[l], m = this.sz[l + 1], w = this.W[l], g = this.G[l], a = this.A[l], d = this.D[l + 1], e = this.D[l], s = this.S[l]; e.fill(0);
        for (let j = 0, p = 0; j < m; j++) { const dj = d[j]; for (let i = 0; i < n; i++, p++) { g[p] += dj * a[i]; e[i] += dj * w[p]; } g[p++] += dj; }
        if (l > 0) for (let i = 0; i < n; i++) e[i] *= s[i];
      }
    }
    update() { // slopes are limited, then the player's formula decides each new weight
      let q = 0; for (const g of this.G) for (let i = 0; i < g.length; i++) q += g[i] * g[i]; const k = Math.min(1, 0.5 / (Math.sqrt(q) + 1e-8)), f = code.update_weight; let sum = 0;
      try { for (let l = 0; l < this.L; l++) { const w = this.W[l], g = this.G[l], mem = this.mem[l]; for (let i = 0; i < w.length; i++) { w[i] = f(w[i], g[i] * k, mem[i]); sum += w[i]; g[i] = 0; } } } catch (e) { throw blame('update_weight', e); }
      if (!Number.isFinite(sum)) throw new PlayerError('update_weight', 'Il cervello è esploso: un peso è diventato infinito o NaN. Prova con passi più piccoli, poi azzera il cervello nella pagina Piste');
    }
  }

  // ---------- training
  let pi, vf, ls, lm, lt, norm, spread, buf, cars, train = [LEVELS[0].id], school, life, tick, epoch, updates, history, stats, spot, acc, batchReward, boxes;
  const freshStats = () => Object.fromEntries(LEVELS.map(l => [l.id, { best: 0, laps: 0, crashes: 0, runs: 0 }]));
  function newBrain() {
    pi = new Net([inputs, ...layers, OUT], 0.01); vf = new Net([inputs, ...layers, 1], 1);
    ls = Array(OUT).fill(-0.5); lm = Array(2 * OUT).fill(0); lt = 0; updates = 0; history = []; stats = freshStats(); school = Object.fromEntries(LEVELS.map(l => [l.id, 0])); life = { laps: 0, seconds: 0 }; // what this brain has been through: updates on each track, laps finished, seconds of training
    norm = { n: 0, mean: new Float64Array(inputs), sq: new Float64Array(inputs) }; spread = { n: 0, mean: 0, sq: 0 };
    buf = { O: new Float64Array(B * inputs), A: new Float64Array(B * OUT), P: new Float64Array(B), R: new Float64Array(B), D: new Uint8Array(B), V: new Float64Array(B), G: new Float64Array(B), Q: new Float64Array(B), idx: Uint32Array.from({ length: B }, (_, i) => i) };
    placeCars();
  }
  function placeCars() {
    cars = Array.from({ length: CARS }, (_, k) => newCar(train[k % train.length]));
    acc = new Float64Array(CARS); tick = 0; epoch = 0; batchReward = 0; boxes = [];
  }
  function setLevels(a) { train = a.slice(); if (pi) placeCars(); } // same brain, other tracks
  function look(c, o, p, learnScale) { // player inputs, rescaled so metres and degrees can be mixed freely
    readInputs(c, o, p); if (learnScale) norm.n++;
    for (let k = 0; k < inputs; k++) { let v = o[p + k]; if (learnScale) { const d = v - norm.mean[k]; norm.mean[k] += d / norm.n; norm.sq[k] += d * (v - norm.mean[k]); } v = (v - norm.mean[k]) / (Math.sqrt(norm.sq[k] / Math.max(1, norm.n)) + 1e-3); o[p + k] = Math.max(-5, Math.min(5, v)); }
  }
  let spotLasers = [], spotBrain = [];
  const where = c => LEVELS.indexOf(c.L);
  function finish(c) { const s = stats[c.id]; if (c.didLap) { s.laps++; life.laps++; if (!s.best || c.lap < s.best) s.best = c.lap; } if (c.crashed) { s.crashes++; boxes.push(c.x, c.y, c.z, where(c)); } }
  const tmp = new Float64Array(64);
  function step() { // one moment for every car; returns true when it is time to learn
    spot = cars[0]; // the white car: with several tracks it moves to the next one after each lap, the others stay on theirs
    for (let k = 0; k < CARS; k++) {
      const c = cars[k], q = tick * CARS + k, o = q * inputs; if (c === spot) lasers = spotLasers = [];
      look(c, buf.O, o, true); lasers = null; const m = pi.forward(buf.O, o), a = Array(OUT).fill(0); let lp = 0;
      if (c === spot) spotBrain = pi.A.map(x => Array.from(x));
      for (let j = 0; j < OUT; j++) { const z = gauss(); a[j] = buf.A[q * OUT + j] = m[j] + z * Math.exp(ls[j]); lp += -0.5 * z * z - ls[j]; }
      buf.P[q] = lp; buf.V[q] = vf.forward(buf.O, o)[0]; steerWith(c, a); let r = readReward(c); batchReward += r; c.total += r; finish(c);
      acc[k] = acc[k] * GAMMA + r; spread.n++; const d = acc[k] - spread.mean; spread.mean += d / spread.n; spread.sq += d * (acc[k] - spread.mean);
      r = Math.max(-10, Math.min(10, r / (Math.sqrt(spread.sq / spread.n) + 1e-6))); const onward = k === 0 && c.didLap && train.length > 1, late = onward || c.t >= c.L.limit || (c.L.end > 0 && c.didLap);
      if (late && !c.crashed) { look(c, tmp, 0, false); r += GAMMA * vf.forward(tmp, 0)[0]; }
      buf.R[q] = r; buf.D[q] = c.crashed || late ? 1 : 0; if (buf.D[q]) { acc[k] = 0; stats[c.id].runs++; cars[k] = newCar(onward ? train[(train.indexOf(c.id) + 1) % train.length] : c.id); }
    }
    if (++tick < T) return false;
    for (let k = 0; k < CARS; k++) { look(cars[k], tmp, 0, false); let nv = vf.forward(tmp, 0)[0], g = 0; for (let t = T - 1; t >= 0; t--) { const q = t * CARS + k, on = 1 - buf.D[q]; g = buf.R[q] + GAMMA * nv * on - buf.V[q] + GAMMA * LAMBDA * on * g; buf.G[q] = g; buf.Q[q] = g + buf.V[q]; nv = buf.V[q]; } }
    tick = 0; epoch = 0; return true;
  }
  function learn() { // one pass over what just happened; returns true when the update is complete
    const { O, A, P, G, Q, idx } = buf; for (let i = B - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), q = idx[i]; idx[i] = idx[j]; idx[j] = q; }
    for (let b = 0; b < B; b += MB) {
      let mu = 0, sd = 0; for (let i = b; i < b + MB; i++) mu += G[idx[i]]; mu /= MB; for (let i = b; i < b + MB; i++) sd += (G[idx[i]] - mu) ** 2; sd = Math.sqrt(sd / MB) + 1e-8;
      const e = ls.map(Math.exp), sg = Array(OUT).fill(0), z = Array(OUT).fill(0);
      for (let i = b; i < b + MB; i++) {
        const q = idx[i], adv = (G[q] - mu) / sd, m = pi.forward(O, q * inputs); let lp = 0; for (let j = 0; j < OUT; j++) { z[j] = (A[q * OUT + j] - m[j]) / e[j]; lp += -0.5 * z[j] * z[j] - ls[j]; }
        const ratio = Math.exp(lp - P[q]); // the PPO rule: stop pushing once the choice has already changed by 20%
        if (!((adv > 0 && ratio > 1 + CLIP) || (adv < 0 && ratio < 1 - CLIP))) { const w = -adv * ratio / MB; for (let j = 0; j < OUT; j++) { pi.D[pi.L][j] = w * z[j] / e[j]; sg[j] += w * (z[j] * z[j] - 1); } pi.backward(); }
        vf.D[vf.L][0] = (vf.forward(O, q * inputs)[0] - Q[q]) / MB; vf.backward();
      }
      pi.update(); vf.update(); lt++;
      for (let j = 0; j < OUT; j++) { const g = sg[j] - ENTROPY; lm[j] = 0.9 * lm[j] + 0.1 * g; lm[j + OUT] = 0.999 * lm[j + OUT] + 0.001 * g * g; ls[j] = Math.max(-3, Math.min(0.5, ls[j] - 0.0003 * lm[j] / (1 - 0.9 ** lt) / (Math.sqrt(lm[j + OUT] / (1 - 0.999 ** lt)) + 1e-5))); }
    }
    if (++epoch < EPOCHS) return false; updates++; for (const id of train) school[id]++; history.push(batchReward / CARS); batchReward = 0; return true;
  }

  // ---------- driving by hand, through the same player code
  let me = null; const handStart = id => { me = newCar(id); };
  function handStep(steer, gas, boost = 0) {
    if (me.crashed || me.L.end && me.didLap) handStart(me.id); lasers = spotLasers = []; const seen = []; readInputs(me, seen, 0); lasers = null;
    move(me, steer, gas || (me.v > 0.2 ? -0.12 : 0), boost); const r = readReward(me); me.total += r; if (me.crashed) boxes.push(me.x, me.y, me.z, where(me)); return { seen, reward: r, total: me.total, fuel: me.fuel, height: me.h, speed: me.v, air: me.air, s: me.s, d: me.d, phi: me.phi, z: me.z, crashed: me.crashed, lap: me.didLap ? me.lap : 0, gates: me.passed };
  }
  function frame(hand) {
    const list = hand ? [me] : cars, f = new Float32Array(list.length * 12); list.forEach((c, k) => f.set([c.x, c.y, c.z, ...c.F, ...c.U, c.boost, c.born, where(c)], k * 12));
    const b = boxes; boxes = []; return { cars: f, crashes: b, lasers: spotLasers, gate: list[0] ? list[0].gate : 0, brain: hand ? null : spotBrain };
  }
  const SHOWN = 14, wires = () => pi.W.map((w, l) => { const n = pi.sz[l]; return Array.from({ length: Math.min(SHOWN, pi.sz[l + 1]) }, (_, j) => Array.from(w.subarray(j * (n + 1), j * (n + 1) + Math.min(SHOWN, n)))); }); // the weights the page draws: [layer][to][from]
  const info = () => ({ wires: wires(), updates, stats, history: history.slice(-200), inputs, layers, school, ...life, speed: cars.reduce((a, c) => a + c.v, 0) / CARS });
  const pack = n => n.W.map(w => Array.from(w, v => +v.toPrecision(6)));
  const save = () => ({ format: 1, inputs, layers, updates, school, laps: life.laps, seconds: Math.round(life.seconds), noise: ls, scale: { n: norm.n, mean: [...norm.mean], sq: [...norm.sq] }, spread: { ...spread }, drive: pack(pi), judge: pack(vf) });
  function restore(s) {
    const fail = m => { throw new PlayerError('build_brain', m); }, nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
    if (!s || s.format !== 1) fail('Questo non è un cervello di CarMind'); if (s.inputs !== inputs || String(s.layers) !== String(layers)) fail(`Questo cervello ha ${s.inputs} ingressi e strati [${s.layers}], ma il codice crea ${inputs} ingressi e [${layers}]`);
    newBrain(); for (const [net, w] of [[pi, s.drive], ...(s.judge ? [[vf, s.judge]] : [])]) if (!Array.isArray(w) || !net.W.every((x, l) => nums(w[l], x.length))) fail('Il file del cervello è rovinato');
    if (!s.scale || !nums(s.scale.mean, inputs) || !nums(s.scale.sq, inputs) || !(s.scale.n >= 0) || !nums(s.noise, OUT) || !s.spread || !nums([s.spread.n, s.spread.mean, s.spread.sq], 3)) fail('Il file del cervello è rovinato');
    pi.W.forEach((x, l) => x.set(s.drive[l])); if (s.judge) vf.W.forEach((x, l) => x.set(s.judge[l])); for (const l of LEVELS) school[l.id] = +(s.school || {})[l.id] || 0; ls = s.noise.slice(); norm = { n: s.scale.n, mean: Float64Array.from(s.scale.mean), sq: Float64Array.from(s.scale.sq) }; spread = { n: s.spread.n, mean: s.spread.mean, sq: s.spread.sq }; updates = +s.updates || 0; life = { laps: +s.laps || 0, seconds: +s.seconds || 0 };
  }
  function race(id) { // referee: one car, no randomness, from the start line; seconds for a flying lap or null
    const c = newCar(id); while (c.t < c.L.limit) { look(c, tmp, 0, false); const m = pi.forward(tmp, 0); steerWith(c, Array.from(m)); if (c.crashed) return null; if (c.didLap) return +c.lap.toFixed(2); } return null;
  }
  const grades = () => Object.fromEntries(train.filter(id => school[id]).map(id => [id, race(id)])); // how today's brain does on the tracks it is training on, and only there
  function trace(id, laps) { // the whole race of one car, recorded so that many cars can be replayed together
    const c = newCar(id), path = [c.x, c.y, c.z, ...c.F, ...c.U, 0, 0, where(c)]; let time = null;
    const limit = Math.max(6000, c.L.limit * laps); while (c.t < limit && !c.crashed && time === null) { look(c, tmp, 0, false); const m = pi.forward(tmp, 0); steerWith(c, Array.from(m)); path.push(c.x, c.y, c.z, ...c.F, ...c.U, c.boost, c.passed, where(c)); if (c.L.end ? c.didLap : c.passed >= c.L.gates * laps) time = +(c.t * DT).toFixed(2); }
    return { path: Float32Array.from(path), time, gates: c.passed, crashed: c.crashed };
  }

  // ---------- a brain to share: the network plus the three functions it cannot drive without.
  // Those are scrambled, not encrypted: it stops peeking, not a determined person. The whole code is only included if its owner wants it ("open").
  const NEEDED = ['map_inputs', 'drive', 'activation'];
  const scramble = t => { let b = ''; for (const c of new TextEncoder().encode(t)) b += String.fromCharCode(c ^ 90); return btoa(b); };
  const unscramble = t => new TextDecoder().decode(Uint8Array.from(atob(t), c => c.charCodeAt(0) ^ 90));
  const count = v => Math.max(0, Math.min(1e9, Math.round(+v || 0))), past = s => ({ updates: count(s.updates), laps: count(s.laps), seconds: count(s.seconds), school: Object.fromEntries(LEVELS.filter(l => (s.school || {})[l.id] > 0).map(l => [l.id, count(s.school[l.id])])) });
  const toBrain = (name, files, s, open) => JSON.stringify({ carmind: 'brain', format: 1, name, inputs: s.inputs, layers: s.layers, about: past(s), code: open ? Object.fromEntries(FILES.map(f => [f, files[f]])) : undefined, network: s.drive, scale: s.scale, senses: scramble(JSON.stringify(NEEDED.map(f => files[f]))) });
  function fromBrain(text) {
    let d, code; try { d = JSON.parse(text); } catch { d = null; }
    if (!d || d.carmind !== 'brain') throw new Error('Questo non è un cervello di CarMind');
    try { code = JSON.parse(unscramble(d.senses)); if (code.length !== 3 || code.some(c => typeof c !== 'string') || !Array.isArray(d.layers)) throw 0; } catch { throw new Error('Il file del cervello è rovinato'); }
    const files = { reward: 'function reward() { return 0; }', update_weight: 'function update_weight(w) { return w; }', build_brain: `function build_brain() { return ${JSON.stringify(d.layers.map(Number))}; }` }; NEEDED.forEach((f, k) => { files[f] = code[k]; });
    const shown = d.code && FILES.every(f => typeof d.code[f] === 'string') ? Object.fromEntries(FILES.map(f => [f, d.code[f].slice(0, 5e4)])) : null;
    return { name: String(d.name || 'senza nome').slice(0, 24), files, about: past(d.about || {}), code: shown, brain: { format: 1, inputs: Number(d.inputs), layers: d.layers.map(Number), noise: [0, 0, 0], scale: d.scale, spread: { n: 0, mean: 0, sq: 0 }, drive: d.network } };
  }

  // ---------- a project to keep: all the player's code, then the trained brain on the last line
  const toFile = (name, files, brain) => [`//# car ${name}`, ...FILES.map(f => `//# ${f}\n${files[f].trim()}\n`), `//# brain ${JSON.stringify(brain)}`, ''].join('\n');
  function fromFile(text) {
    const files = {}; let name = 'senza nome', brain = null, now = null;
    for (const line of String(text).split(/\r?\n/)) { const m = /^\/\/# (\w+) ?(.*)$/.exec(line); if (!m) { if (now) files[now].push(line); } else if (m[1] === 'car') name = m[2].slice(0, 24); else if (m[1] === 'brain') { try { brain = JSON.parse(m[2]); } catch { throw new Error('Il cervello in questo file è rovinato'); } now = null; } else if (FILES.includes(m[1])) files[now = m[1]] = []; }
    for (const f of FILES) { if (!files[f]) throw new Error(`Questo non è un progetto di CarMind: manca ${f}`); files[f] = files[f].join('\n').trim(); }
    return { name, files, brain };
  }
  return { blocked: bumpsInto, inside, toLine, rise, trace, grades, toBrain, fromBrain, toFile, fromFile, LEVELS, FILES, compile, newBrain, setLevels, setLimits, spend: s => { life.seconds += s; }, over: () => updates >= (most.updates || Infinity) || life.laps >= (most.laps || Infinity), step, learn, handStart, handStep, frame, info, save, restore, race, hasBrain: () => !!pi, PlayerError };
}
if (typeof module !== 'undefined') module.exports = CarMind;
