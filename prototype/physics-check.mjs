// Drives by script, no training: do hills, rocks, holes, loops and thrusters behave? Takes a second.
// usage: node prototype/physics-check.mjs
import CarMind from './engine.js';
import catalog from './catalog.js';
import starter from './starter.js';
const e = CarMind(catalog.tracks); e.compile(starter.STARTER); e.newBrain(); let bad = 0;
const ok = (name, pass, extra = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, extra); };
function drive(id, { speed = 25, boost = () => 0, dodge = false, seconds = 60 }) { // steers to the middle of the road
  const L = e.LEVELS.find(l => l.id === id); e.handStart(id); let q = { s: 0, d: 0, phi: 0, speed: 0 }, far = 0, air = 0, top = 0, back = 0;
  for (let t = 0; t < seconds * 20; t++) {
    const i = Math.floor(q.s / L.step) % L.n; let want = 0; if (dodge) for (const o of L.rock) { const a = (o.s - q.s + L.length) % L.length; if (a < 28) { want = o.d > 0 ? o.d - o.r - 2 : o.d + o.r + 2; break; } }
    const steer = Math.max(-1, Math.min(1, (L.bend[i] * q.speed - 0.9 * (q.d - want) / Math.max(5, q.speed) * 4 - 3 * q.phi) / Math.min(Math.max(q.speed, 1) / 5, 14 / Math.max(q.speed, 1)))), before = q.s; let limit = speed; for (let m = 0; m < 30; m += 2) limit = Math.min(limit, Math.sqrt(11 / Math.max(0.001, Math.abs(L.bend[Math.floor((q.s + m) / L.step) % L.n]))) + m * 0.3);
    q = e.handStep(steer, q.speed < limit ? 1 : q.speed > limit + 2 ? -1 : -0.2, boost(q, L)); let ds = q.s - before; if (ds < -L.length / 2) ds += L.length; if (ds > L.length / 2) ds -= L.length; far += ds; back = Math.min(back, ds); air = Math.max(air, q.air ? q.height : 0); top = Math.max(top, q.z);
    if (![q.s, q.d, q.phi, q.z, q.speed].every(Number.isFinite)) return { broken: true };
    if (q.crashed) return { crashed: true, far, air, top, s: q.s }; if (q.lap || far > L.length) return { lap: t / 20, air, top };
  }
  return { far, air, top };
}
const show = r => JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v);
const L = id => e.LEVELS.find(l => l.id === id); let r;
for (const id of ['circle', 'curvy', 'clover', 'hourglass', 'monza', 'spa', 'interlagos']) { r = drive(id, { speed: 8, seconds: 150 }); ok(`${id}: a slow careful car gets round`, r.lap, show(r)); }
r = drive('hills', { speed: 9 }); ok('hills: slow cars stay on the road', r.lap && r.air < 0.1, show(r)); r = drive('hills', { speed: 30, seconds: 8 }); ok('hills: fast cars fly over the top', r.air > 0.3, show(r));
r = drive('slalom', { speed: 10 }); ok('slalom: going straight hits a rock', r.crashed, show(r)); r = drive('slalom', { speed: 10, dodge: true, seconds: 90 }); ok('slalom: dodging works', r.lap, show(r));
const hop = (q, L) => L.rock.some(o => { const a = (o.s - q.s + L.length) % L.length; return a < 16; }) || (q.air && q.height < 3 && q.speed > 0 && L.rock.some(o => Math.abs(o.s - q.s) < 8)) ? 1 : 0;
r = drive('slalom', { speed: 14, boost: hop, seconds: 6 }); ok('slalom: thrusters lift the car', r.air > 1.5, show(r));
r = drive('gap', { speed: 24 }); ok('gap: fast cars clear the holes without boost', r.lap && r.air > 0.2, show(r)); r = drive('gap', { speed: 6 }); ok('gap: slow cars fall in', r.crashed, show(r));
const over = (q, L) => { for (let m = 0; m < 3; m++) if (L.hole[Math.floor((q.s + m) / L.step) % L.n]) return q.height < 1 ? 1 : 0; return 0; };
r = drive('leap', { speed: 26 }); ok('leap: speed alone is not enough', r.crashed, show(r)); r = drive('leap', { speed: 26, boost: over }); ok('leap: boost gets across', r.lap, show(r));
r = drive('loop', { speed: 28 }); ok('loops: fast cars go round upside down', r.lap && r.top > 30 && r.air < 0.5, show(r)); r = drive('loop', { speed: 8, seconds: 25 }); ok('loops: slow cars fall off the ceiling', r.air > 3 || r.crashed, show(r));
r = drive('chaos', { speed: 24, dodge: true, boost: over }); ok('chaos: can be driven', r.lap || r.far > 300, show(r));
// real mountains. A gorge is too long for speed alone: the thrusters burn everything over it
const glide = (q, L) => L.hole[Math.floor((q.s + 1.5) / L.step) % L.n] && q.height < 8 ? 1 : 0; // but burning too much throws the car over the other side
for (const id of ['canyon', 'vesuvio']) { r = drive(id, { speed: 30, seconds: 200 }); ok(`${id}: speed alone is not enough`, r.crashed && L(id).gaps.some(g => r.s >= g.s && r.s <= g.s + g.size + 2), show(r)); r = drive(id, { speed: 30, boost: glide, seconds: 200 }); ok(`${id}: thrusters get across every gorge`, r.lap, show(r)); }
r = drive('streif', { speed: 14, seconds: 300 }); ok('streif: a careful car reaches the finish line, and the run ends there', r.lap && Math.abs(L('streif').gateAt.at(-1) * L('streif').step - L('streif').end) < 3, show(r));
r = drive('streif', { speed: 48, seconds: 120 }); ok('streif: a fast car flies off the famous jumps', r.air > 1, show(r));
e.handStart('streif'); { const S = L('streif'), i = Math.round((S.end + 60) / S.step); ok('streif: after the finish line the road ends', S.half[i] === 0 && S.half[0] > 0 && !S.open(i)); }
// the senses in 3D
const feel = (id, list, go) => { e.compile({ ...starter.STARTER, map_inputs: `function map_inputs(car) { return [${list}]; }` }); if (go) { const all = []; const old = e.handStep; e.handStep = (...a) => { const q = old(...a); all.push(q.seen); return q; }; drive(id, go); e.handStep = old; return all; } e.handStart(id); return e.handStep(0, 0).seen; };
const near = (a, b, by) => Math.abs(a - b) <= by; let v;
v = feel('leap', 'car.hole_distance(), car.hole_size(), car.hole_size(1), car.rock_distance(), car.distance(0, -10), car.distance(0, 20), car.goal_pitch()'); ok('leap: sees how far and how big the hole is', near(v[0], 85, 2) && near(v[1], 36, 2), show(v)); ok('a laser pointing down finds the road, one pointing up finds nothing', near(v[4], 6, 1) && v[5] === 40 && near(v[6], 0, 1), show(v));
v = feel('leap', 'car.hole_distance(), car.hole_size(), car.distance(0, -10), car.rising()', { speed: 26, boost: over, seconds: 9 }); const inside = v.filter(x => x[0] === 0); ok('over a hole: distance 0 and the size shrinks', inside.length > 5 && inside[0][1] > inside.at(-1)[1] + 10, show([inside[0], inside.at(-1)])); ok('at the edge, a laser pointing down finds no road', v.some(x => x[0] > 0 && x[0] < 5 && x[2] > 20));
v = feel('loop', 'car.goal_pitch(), car.upright(), car.slope(20)', { speed: 28, seconds: 12 }); ok('loop: the gate is above, the road ahead climbs, and the car knows it is upside down', Math.max(...v.map(x => x[0])) > 20 && Math.max(...v.map(x => x[2])) > 60 && Math.min(...v.map(x => x[1])) < -0.95, show([Math.max(...v.map(x => x[0])), Math.max(...v.map(x => x[2])), Math.min(...v.map(x => x[1]))]));
v = feel('slalom', 'car.rock_distance(), car.rock_side(), car.rock_side(1), car.hole_distance()'); ok('slalom: sees the rocks and their side', near(v[0], 45, 2) && near(v[1], -3, .3) && near(v[2], 3, .3) && v[3] === 100, show(v));
// Ivrea: buildings, roundabouts and speed bumps. The way round is searched on the map, then driven
for (const id of ['ivrea', 'ivrea-officine']) { const I = L(id), rows = Math.floor(I.length), ways = 8 * I.base, open = (s, c) => { const d = c / 4 - I.base; return Math.abs(d) < I.base - 3 && !e.blocked(I, s, d, 0) && !e.blocked(I, s, d - .4, 0) && !e.blocked(I, s, d + .4, 0); };
  let cost = Array.from({ length: ways + 1 }, (_, c) => Math.abs(c / 4 - I.base) < .2 ? 0 : Infinity); const back = [];
  for (let s = 1; s <= rows + 40; s++) { const from = [], next = cost.map((_, c) => { let best = Infinity; for (const k of [-1, 0, 1]) { const v = (cost[c + k] ?? Infinity) + (k ? .3 : 0); if (v < best) { best = v; from[c] = c + k; } } let room = 0; while (room < 12 && open(s % rows, c - room) && open(s % rows, c + room)) room++; return open(s % rows, c) ? best + 1 / (1 + room) : Infinity; }); back.push(from); cost = next; }
  let c = cost.indexOf(Math.min(...cost)); const way = []; for (let s = back.length - 1; s >= 0; s--) { way[s] = c / 4 - I.base; c = back[s][c]; }
  const tour = (speed, seconds) => { e.compile(starter.STARTER); e.handStart(id); let q = { s: 0, d: 0, phi: 0, speed: 0 }, far = 0, air = 0, bumped = 0; for (let t = 0; t < seconds * 20; t++) { const near = 2 + q.speed * .3, want = way[Math.floor((q.s + near) % I.length)] ?? 0, i = Math.floor(q.s / I.step) % I.n, aim = Math.atan2(want - q.d, near), turn = I.bend[i] * q.speed / Math.max(.3, 1 - I.bend[i] * q.d) + 4 * (aim - q.phi), was = q.s; q = e.handStep(Math.max(-1, Math.min(1, turn / Math.min(Math.max(q.speed, 1) / 5, 14 / Math.max(q.speed, 1)))), q.speed < speed ? 1 : -.2); let ds = q.s - was; if (ds < -I.length / 2) ds += I.length; far += ds; if (q.air) { air = Math.max(air, q.height); bumped++; } if (q.crashed) return { crashed: true, far, s: q.s, d: q.d, air }; if (far > I.length) return { lap: t / 20, air }; } return { far }; };
  r = tour(6, 1000); ok(id + ': a careful car gets round between the buildings, and bumps do nothing to it', r.lap && r.air === 0, show(r));
  if (id !== 'ivrea') { const at = I.data.passages[0].path, k = I.pts.findIndex(p => Math.hypot(p[0] - at[0][0], p[1] - at[0][1]) < 30), s = [...Array(80).keys()].map(m => k * I.step - 40 + m).find(s => !e.blocked(I, s, 0, 0) && e.blocked(I, s, 0, I.data.passages[0].height - 1)); ok('underpass: a car on the ground goes through, one that flies hits the ceiling', s !== undefined, show(s)); const up = m => I.pts[Math.round(m / I.step) % I.n][2]; ok('underpass: the road goes down into it and climbs back to the start', up(s) < up(0) - 4 && up(s) < up(100) - 10, show([up(s), up(0), up(100)])); continue; }
  const real = I.tall; I.tall = null; r = drive('ivrea', { speed: 25, seconds: 60 }); I.tall = real; ok('ivrea: a bump throws a fast car into the air', r.air > .3, show(r));
  r = drive('ivrea', { speed: 12, seconds: 150 }); ok('ivrea: staying in the middle hits a building or a roundabout', r.crashed, show(r));
  v = feel('ivrea', 'car.bump_distance(), car.distance(-90), car.distance(90), car.hole_distance()'); ok('ivrea: at the start the bump is too far to be seen, and the lasers see the sides', v[0] === 100 && v[1] <= 18 && v[2] <= 18 && v[3] === 100, show(v)); }
for (const [file, all] of Object.entries(starter.READY)) for (const [name, text] of Object.entries(all)) { let fine = true; try { e.compile({ ...starter.STARTER, [file]: text }); } catch (x) { fine = x.message; } ok(`ready-made ${file} "${name}" runs`, fine === true, fine === true ? '' : fine); }
{ const asked = starter.HELP.filter(h => h[1]).map(h => h[0]); let fine = true; try { e.compile({ ...starter.STARTER, map_inputs: `function map_inputs(car) { return [${asked}].map(Number); }` }); } catch (x) { fine = x.message; } ok(`all ${asked.length} functions in the list under the editor exist`, fine === true, fine === true ? '' : fine); }
for (const l of e.LEVELS.filter(l => l.data.ground)) { let up = 0; for (let m = 0; m < 15; m++) up = Math.max(up, l.T[Math.round(m / l.step) % l.n][2]); ok(`${l.id}: the start is not uphill, so a car that knows nothing can leave`, up < .05, show(up)); }
process.exit(bad ? 1 : 0);
