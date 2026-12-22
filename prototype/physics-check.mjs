// Drives by script, no training: do hills, rocks, holes, loops and thrusters behave? Takes a second.
// usage: node prototype/physics-check.mjs
import CarMind from './engine.js';
import starter from './starter.js';
const e = CarMind(); e.compile(starter.STARTER); e.newBrain(); let bad = 0;
const ok = (name, pass, extra = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, extra); };
function drive(id, { speed = 25, boost = () => 0, dodge = false, seconds = 60 }) { // steers to the middle of the road
  const L = e.LEVELS.find(l => l.id === id); e.handStart(id); let q = { s: 0, d: 0, phi: 0, speed: 0 }, far = 0, air = 0, top = 0, back = 0;
  for (let t = 0; t < seconds * 20; t++) {
    const i = Math.floor(q.s / L.step) % e.N; let want = 0; if (dodge) for (const o of L.rock) { const a = (o.s - q.s + L.length) % L.length; if (a < 28) { want = o.d > 0 ? o.d - o.r - 2 : o.d + o.r + 2; break; } }
    const steer = Math.max(-1, Math.min(1, (L.bend[i] * q.speed - 0.9 * (q.d - want) / Math.max(5, q.speed) * 4 - 3 * q.phi) / Math.min(Math.max(q.speed, 1) / 5, 14 / Math.max(q.speed, 1)))), before = q.s; let limit = speed; for (let m = 0; m < 30; m += 2) limit = Math.min(limit, Math.sqrt(11 / Math.max(0.001, Math.abs(L.bend[Math.floor((q.s + m) / L.step) % e.N]))) + m * 0.3);
    q = e.handStep(steer, q.speed < limit ? 1 : q.speed > limit + 2 ? -1 : -0.2, boost(q, L)); let ds = q.s - before; if (ds < -L.length / 2) ds += L.length; if (ds > L.length / 2) ds -= L.length; far += ds; back = Math.min(back, ds); air = Math.max(air, q.air ? q.height : 0); top = Math.max(top, q.z);
    if (![q.s, q.d, q.phi, q.z, q.speed].every(Number.isFinite)) return { broken: true };
    if (q.crashed) return { crashed: true, far, air, top, s: q.s }; if (far > L.length) return { lap: t / 20, air, top };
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
const over = (q, L) => { for (let m = 0; m < 3; m++) if (L.hole[Math.floor((q.s + m) / L.step) % e.N]) return q.height < 1 ? 1 : 0; return 0; };
r = drive('leap', { speed: 26 }); ok('leap: speed alone is not enough', r.crashed, show(r)); r = drive('leap', { speed: 26, boost: over }); ok('leap: boost gets across', r.lap, show(r));
r = drive('loop', { speed: 28 }); ok('loops: fast cars go round upside down', r.lap && r.top > 30 && r.air < 0.5, show(r)); r = drive('loop', { speed: 8, seconds: 25 }); ok('loops: slow cars fall off the ceiling', r.air > 3 || r.crashed, show(r));
r = drive('chaos', { speed: 24, dodge: true, boost: over }); ok('chaos: can be driven', r.lap || r.far > 300, show(r));
process.exit(bad ? 1 : 0);
