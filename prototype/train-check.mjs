// Trains one player recipe without graphics and reports when it learned to lap.
// usage: node prototype/train-check.mjs <recipe> <levels, e.g. circle+curvy, or circle>monza to move on> [seconds] [save car to file]      or: ... errors, or: ... tracks
import CarMind from './engine.js';
import catalog from './catalog.js';
import starter from './starter.js';
import { writeFileSync } from 'node:fs';
const { STARTER, READY } = starter;
const [, , recipe = 'good', levels = 'curvy', seconds = '40', out = ''] = process.argv;
const senses = `function map_inputs(car) { return [car.speed(), car.goal_distance(), car.goal_angle(), car.goal_angle(1), car.distance(-60), car.distance(-20), car.distance(0), car.distance(20), car.distance(60)]; }`;
const reward = body => `function reward(car) { let points = 0; ${body} return points; }`;
const tuned = { ...STARTER, build_brain: 'function build_brain() { return [16, 16]; }', drive: STARTER.drive.replace(/  \/\/ Modalità nonna[^]*?0\);\n/, ''), update_weight: READY.update_weight.Adam };
const good = { ...tuned, map_inputs: senses, reward: reward('points += car.progress(); if (car.passed_gate()) points += 10; if (car.crashed()) points -= 50;') };
const RECIPES = {
  good,
  gates: { ...good, reward: reward('if (car.passed_gate()) points += 1;') },
  laps: { ...good, reward: reward('if (car.finished_lap()) points += 100;') },
  huge: { ...good, reward: reward('points += 100000 * car.progress(); if (car.crashed()) points -= 1000000;') },
  speed: { ...good, reward: reward('points += car.speed();') },
  punish: { ...good, reward: reward('if (car.crashed()) points -= 50;') },
  starter: STARTER, careful: { ...good, drive: STARTER.drive },
  relu: { ...good, activation: READY.activation.ReLU }, sine: { ...good, activation: READY.activation.Seno },
  momentum: { ...good, update_weight: READY.update_weight.Momentum }, sgd: { ...good, update_weight: READY.update_weight.SGD },
};
const e = CarMind(catalog.tracks);

if (recipe === 'errors') {
  let bad = 0; const expect = (name, files, file, pattern, line) => { let got; try { e.compile({ ...good, ...files }); e.newBrain(); for (let k = 0; k < 40; k++) e.step(); } catch (x) { got = x; } const ok = got && got.file === file && pattern.test(got.message) && (line === undefined || got.line === line); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, '->', got ? `${got.file}:${got.line} ${got.message}` : 'no error'); };
  expect('typo in a function name', { reward: 'function reward(car) {\n  return car.sped();\n}' }, 'reward', /sped/, 2);
  expect('typo on line 3 of the first file', { map_inputs: 'function map_inputs(car) {\n  const a = 1;\n  return [oops];\n}' }, 'map_inputs', /oops/, 3);
  expect('syntax error', { drive: 'function drive(outputs, car) { return {' }, 'drive', /./);
  expect('missing function', { activation: 'function activate(x) { return x; }' }, 'activation', /nessuna funzione che si chiama activation/);
  expect('not a list', { map_inputs: 'function map_inputs(car) { return 3; }' }, 'map_inputs', /deve restituire una lista/);
  expect('forgot to return', { reward: 'function reward(car) { }' }, 'reward', /undefined/);
  expect('list changes length', { map_inputs: 'function map_inputs(car) { return car.speed() > 1 ? [1] : [1, 2]; }' }, 'map_inputs', /stessa quantità/);
  expect('silly brain', { build_brain: 'function build_brain() { return [5000]; }' }, 'build_brain', /da 1 a 4/);
  expect('cheating', { map_inputs: 'function map_inputs(car) { car.speed = () => 99; return [1]; }' }, 'map_inputs', /si può solo leggere/);
  e.compile(good); e.newBrain(); const s = JSON.parse(JSON.stringify(e.save())); e.restore(s); const same = JSON.stringify(e.save().drive) === JSON.stringify(s.drive); if (!same) bad++; console.log(same ? 'ok  ' : 'FAIL', 'save and restore gives the same brain');
  const text = e.toBrain('x', good, s), b = e.fromBrain(text), f = CarMind(catalog.tracks); f.compile(b.files); f.restore(b.brain);
  const alike = f.race('circle') === e.race('circle') && JSON.stringify(f.trace('circle', 1)) === JSON.stringify(e.trace('circle', 1)); if (!alike) bad++; console.log(alike ? 'ok  ' : 'FAIL', 'a shared brain drives exactly like the original');
  const hidden = !/reward|update_weight|build_brain|car\.|function/.test(text) && !/points|rate/.test(JSON.stringify(b.files)); if (!hidden) bad++; console.log(hidden ? 'ok  ' : 'FAIL', 'a shared brain shows no code, and never contains rewards or the learning formula');
  process.exit(bad ? 1 : 0);
}
if (recipe === 'tracks') { // is every track drivable? tightest bend, room between neighbouring stretches, narrowest point
  let bad = 0;
  for (const l of e.LEVELS) {
    const p = l.pts, n = p.length, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), s = l.length / n; let bend = 1e9, room = 1e9;
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 6) % n], b = p[i], c = p[(i + 6) % n], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; bend = Math.min(bend, d(a, b) * d(b, c) * d(a, c) / (4 * area + 1e-9) - l.half[i]);
      for (let k = Math.ceil(38 / s); k < n / 2; k++) { const j = (i + k) % n; room = Math.min(room, d(b, p[j]) - l.half[i] - l.half[j]); }
    }
    const lo = Math.min(...l.half) * 2, hi = Math.max(...l.half) * 2, ok = bend > 0 && room > (l.data.loops || l.data.buildings ? 0.5 : 2); // the two ends of a loop are side by side on purpose, and so are some streets in a town
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', l.name, `length ${l.length.toFixed(0)} m, ${l.gates} gates, width ${lo.toFixed(1)} to ${hi.toFixed(1)} m, inside of the tightest bend ${bend.toFixed(1)} m, room between stretches ${room.toFixed(1)} m`);
  }
  process.exit(bad ? 1 : 0);
}
e.compile(RECIPES[recipe]); const stages = levels.split('>').map(x => x.split('+')); let train = stages[0], stage = 0; e.setLevels(train); e.newBrain();
const t0 = performance.now(); let first = null, learnMs = 0, steps = 0, ok = 0, n = 0, error = null; const timeline = [];
try {
  while (performance.now() - t0 < seconds * 1000) { // circle>monza: same brain, equal time on each
    const now = Math.floor((performance.now() - t0) / 1000 / seconds * stages.length); if (now > stage && stages[now]) { stage = now; train = stages[now]; e.setLevels(train); first = null; ok = n = 0; }
    while (!e.step()) steps++; steps++; const a = performance.now(); while (!e.learn()); learnMs += performance.now() - a; n++; const laps = train.map(e.race); if ([10, 20, 30, 40, 60, 80, 120].includes(n)) timeline.push(`${Math.round(steps / 20)}s: ${laps.map(l => l ?? 'out').join('/')}`); if (laps.every(l => l !== null)) { ok++; first ??= { sec: Math.round((performance.now() - t0) / 1000), watchedAt1x: Math.round(steps / 20) }; } }
} catch (x) { error = `${x.file}: ${x.message}`; }
const i = e.info(); console.log(JSON.stringify({ recipe, train, firstLap: first, watched: timeline.join('  '), racesWithLap: `${ok}/${n}`, thinkSecPerUpdate: +(learnMs / n / 1000).toFixed(2), races: Object.fromEntries(e.LEVELS.map(l => [l.id, error ? null : e.race(l.id)])), crashes: i.stats[train[0]].crashes, error }));
if (out && !error) writeFileSync(out, e.toFile(recipe, RECIPES[recipe], e.save()));
