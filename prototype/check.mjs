// Uses the page like a player would, in headless Chrome and saves a screenshot per step.
// usage: node prototype/check.mjs [chrome command] [speed | play]     needs Node 22+ and Chrome
// speed = only the speed buttons, play = everything else. Run both at the same time to finish sooner.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), shots = here + 'shots/';
mkdirSync(shots, { recursive: true });
const chrome = spawn(process.argv[2] || 'google-chrome', ['--headless=new', '--remote-debugging-port=0', '--window-size=1440,900', `--user-data-dir=${here}shots/profile-${process.argv[3] || 'all'}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, extra = '') => { if (!pass) failed++; console.log(pass ? 'ok  ' : 'FAIL', name, extra); };
try {
  const port = await new Promise((res, rej) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) res(m[1]); }); chrome.on('error', rej); setTimeout(() => rej(new Error('Chrome did not start: ' + b)), 15000); });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const pending = {}, errors = [], requests = [], blocked = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) pending[d.id](d); else if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url); else if (d.method === 'Audits.issueAdded' || d.method === 'Log.entryAdded') { if (/Content Security|contentSecurity/i.test(JSON.stringify(d.params)) && /example\.com/.test(JSON.stringify(d.params))) blocked.push(d); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  const send = (method, params = {}) => new Promise(r => { pending[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const js = async expression => { const r = (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
  const click = sel => js(`document.querySelector(${JSON.stringify(sel)}).click()`);
  const shot = async n => writeFileSync(`${shots}${n}.png`, Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64'));
  // GitHub's computers have no graphics card, so there the speed of the drawing is written down but cannot fail
  const quick = (name, pass, extra) => process.env.CI && !pass ? console.log('note', name, extra, '(not counted here: no graphics card)') : ok(name, pass, extra);
  const smooth = async name => { const n = await js(`new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 1000 ? r(n) : requestAnimationFrame(f); }; f(); })`); quick(name, n > 30, `${n} frames per second`); };
  const key = (type, k) => send('Input.dispatchKeyEvent', { type, key: k, code: k });
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Log.enable'); await send('Audits.enable');
  await send('Page.navigate', { url: 'file://' + here + 'index.html' }); await wait(700);

  const until = async (what, cond, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await js(cond)) return ok(what, true); await wait(200); } ok(what, false, await js('JSON.stringify([S.mode, S.error, S.notice])')); };
  const write = (file, text) => js(`{ document.querySelector('[data-file=${file}]').click(); const t = document.querySelector('#src'); t.focus(); t.select(); insert(${JSON.stringify(text)}); }`);
  const SENSES = `function map_inputs(car) {\n  return [\n    car.speed(),\n    car.goal_distance(),\n    car.goal_angle(),\n    car.goal_angle(1),\n    car.distance(-60),\n    car.distance(-20),\n    car.distance(0),\n    car.distance(20),\n    car.distance(60),\n  ];\n}`;
  const REWARD = `function reward(car) {\n  let points = 0;\n  points += car.progress();\n  if (car.passed_gate()) points += 10;\n  if (car.crashed()) points -= 50;\n  return points;\n}`;
  await js('localStorage.clear()'); await send('Page.reload'); await wait(700); ok('starts with no saved brain', await js('brain === null && S.files.reward === STARTER.reward'));
  // Real mouse, held for a moment like a person does.
  const press = async sel => { const b = await js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); const at = { x: b[0], y: b[1], button: 'left', clickCount: 1 }; await send('Input.dispatchMouseEvent', { type: 'mousePressed', buttons: 1, ...at }); await wait(130); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at }); await wait(60); };
  await press('#go'); await until('training starts with a real click', `S.mode === 'train' && !!next`, 4000);
  if (!process.argv.includes('play')) {
  let works = 0, slow = 0; const seen = [];
  for (let k = 0; k < 4; k++) { await press('[data-set=speed][data-val="1000"]'); await wait(2500); const fps = await js(`new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 1000 ? r(n) : requestAnimationFrame(f); }; f(); })`); await press('[data-set=speed][data-val="1"]'); const s1 = await js('S.speed'); if (s1 === 1) works++; else await js('S.speed = 1; worker.postMessage({ t: "speed", speed: 1 })'); await wait(500); const u = await js('S.info.updates'); await wait(2000); const more = await js('S.info.updates') - u; if (more <= 1) slow++; seen.push([fps, s1, more]); }
  ok('Normal can be clicked while at Max', works === 4, `${works} of 4`); ok('and training really slows down again', slow === 4, JSON.stringify(seen)); quick('the page stays smooth at Max', seen.every(x => x[0] > 30), 'frames per second: ' + seen.map(x => x[0]).join(' '));
  await press('[data-page=levels]'); await press('[data-track=curvy]'); await press('[data-track=circle]'); await wait(1500); await press('[data-set=speed][data-val="1000"]'); await wait(6000);
  const cards = await js(`[...document.querySelectorAll('.card .mark')].map(e => e.textContent)`), where = await js('S.info.school'); await shot('4-levels');
  ok('only the chosen track is trained and scored', /Si allena qui/.test(cards[1]) && cards[2] === 'Mai allenato' && !/Si allena qui/.test(cards[0]) && where.clover === 0 && where.curvy > 0, JSON.stringify([cards, where])); await press('[data-set=speed][data-val="1"]');
  }
  if (process.argv.includes('speed')) { ws.close(); process.exitCode = failed ? 1 : 0; throw 'done'; }
  await press('[data-page=levels]'); await js(`setTracks(['circle'])`); await press('#go'); await press('[data-do=reset]'); await press('[data-do=reset]'); await wait(400); await press('[data-page=code]');
  await shot('1-code'); await click('[data-page=levels]'); await click('#go'); await until('the sample code trains without touching anything', `S.mode === 'train' && !!next`, 4000);
  await click('[data-set=speed][data-val="1000"]'); await until('the sample learns the circle', 'S.grades && S.grades.circle > 0', 40000); await wait(500);
  const before = await js('S.info.updates'); await click('[data-track=curvy]'); await wait(300); const tour = await js('({ tracks:S.tracks, seen:[...new Set(Array.from(next.cars).filter((_, k) => k % 12 === 11))].length })'); ok('two ticked tracks train side by side', tour.tracks.length === 2 && tour.seen === 2, JSON.stringify(tour));
  await click('#follow'); await until('the white car moves to the next track after a lap', `S.watch === 'curvy'`, 20000); await click('[data-set=speed][data-val="1"]'); await wait(1500); ok('and the camera went with it', await js(`(() => { const c = carsNow(performance.now())[0]; return Math.hypot(cam.x - c.x, cam.y - c.y) < 60; })()`)); await shot('11-next-track'); await click('#follow'); await wait(200); await shot('12-two-tracks'); await click('[data-set=speed][data-val="1000"]');
  await click('#all'); await wait(1500); ok('one tick selects every track', await js('S.tracks.length === LEVELS.length && new Set(Array.from(next.cars).filter((_, k) => k % 12 === 11)).size === LEVELS.length')); await click('[data-set=speed][data-val="1"]'); await wait(500); await smooth('all tracks at once stay smooth'); await shot('13-all-tracks'); await click('[data-page=brain]'); await wait(600); await shot('7-brain-lines'); await click('[data-page=levels]');
  await click('#all'); await wait(300); ok('untick all: training stops and Train is off', await js(`S.tracks.length === 0 && S.mode === 'idle' && document.querySelector('#go').disabled`)); await click('[data-track=curvy]'); await click('#go'); await until('training goes on with the same brain', `S.mode === 'train' && S.info.updates > ${before}`, 5000); await click('[data-set=speed][data-val="1000"]'); await wait(1500);
  const moved = await js('({ mode:S.mode, watch:S.watch, n:S.info.updates, school:S.info.school })'); ok('switching track keeps the same brain training', moved.mode === 'train' && moved.watch === 'curvy' && moved.n > before && moved.school.circle >= before && moved.school.curvy > 0, JSON.stringify(moved)); const card = `document.querySelector('[data-only=circle] .mark').innerText`, still = await js(card), n0 = await js('S.info.updates'); await wait(6000); ok('a track that is not ticked keeps its last result while others train', still === await js(card) && await js('S.info.updates') > n0 + 5, still); await shot('4-levels');
  await click('[data-do=reset]'); ok('reset asks first', await js('S.sure && S.info.updates > 0')); await click('[data-do=reset]'); await until('reset empties the brain and training goes on', `S.mode === 'train' && S.info.updates < ${before}`, 4000); await click('[data-set=speed][data-val="1"]'); await click('#go'); await click('[data-page=code]');
  const DRIVE = 'function drive(outputs, car) {\n  return { steer: outputs[0], throttle: outputs[1] };\n}'; await write('build_brain', 'function build_brain() { return [16, 16]; }'); await write('drive', DRIVE); await js(`document.querySelector('[data-file=update_weight]').click()`); await click('[data-ready=Adam]');
  await write('map_inputs', SENSES); await write('reward', REWARD.replace('car.crashed', 'car.crushed'));
  await click('#go'); await until('a typo is shown on its line', `S.error && S.error.file === 'reward' && S.error.line === 5`, 4000); await shot('2-typo');
  await write('reward', REWARD); await click('#drive'); await until('driving by hand works', `S.mode === 'drive' && !!S.hand`, 4000);
  await key('keyDown', 'ArrowUp'); await wait(1500); await key('keyUp', 'ArrowUp'); ok('driving uses the player code', await js('S.hand.seen.length === 9 && S.hand.total > 0')); await shot('3-drive');
  await click('[data-page=levels]'); await click('#follow'); await press('[data-only=clover]'); await wait(300); ok('pressing a track shows only that one, and leaves "follow" off while driving', await js(`S.tracks.join() === 'clover' && S.mode === 'drive' && !cam.follow`));
  await press('[data-track=curvy]'); await wait(200); ok('its checkbox adds a track to the others', await js(`S.tracks.join() === 'curvy,clover' && !cam.follow`)); await click('#go'); await until('training starts on both', `S.mode === 'train' && !!next`, 4000); await press('[data-only=curvy]'); await wait(300); ok('while training too, "follow" stays off', await js(`S.tracks.join() === 'curvy' && !cam.follow`)); await click('#follow'); await press('[data-only=clover]'); await wait(300); ok('and stays on if it was on', await js('cam.follow')); await click('#follow'); await click('#go');
  await js(`setTracks(['curvy'])`);
  await click('[data-page=code]'); await click('#go'); await until('training starts', `S.mode === 'train' && !!next`, 4000);
  ok('all cars start together', await js(`(() => { const f = next.cars; let far = 0; for (let k = 0; k < f.length; k += 12) far = Math.max(far, Math.hypot(f[k] - f[0], f[k + 1] - f[1])); return far < 15; })()`)); await wait(2500); await shot('5-train-early');
  const yaw = await js('cam.yaw'); await wait(500); ok('the camera orbits by itself', await js('cam.yaw') > yaw);
  await click('[data-set=speed][data-val="1000"]'); await until('the cars really learn to lap', 'S.info.stats.curvy.laps > 40 && S.grades && S.grades.curvy > 0', 60000); // grades = without luck, exactly like a race
  await click('[data-set=speed][data-val="1"]'); await wait(5000); await shot('6-train-late'); await click('[data-page=brain]'); await wait(1500); await shot('7-brain');
  const m = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...o }); const c0 = await js('({ ...cam })');
  await m('mousePressed', 1000, 400, { button: 'left', buttons: 1, clickCount: 1 }); await m('mouseMoved', 1100, 440, { button: 'left', buttons: 1 }); await m('mouseReleased', 1100, 440, { button: 'left' });
  await m('mousePressed', 1000, 400, { button: 'right', buttons: 2, clickCount: 1 }); await m('mouseMoved', 1050, 430, { button: 'right', buttons: 2 }); await m('mouseReleased', 1050, 430, { button: 'right' }); await m('mouseWheel', 1000, 400, { deltaX: 0, deltaY: -300 }); await wait(200);
  const c1 = await js('({ ...cam })'); ok('drag rotates, right-drag moves, wheel zooms', Math.abs(c1.yaw - c0.yaw) > .3 && c1.pitch > c0.pitch && Math.hypot(c1.x, c1.y) > 5 && c1.dist < c0.dist, JSON.stringify([c1.yaw - c0.yaw, c1.pitch, c1.x, c1.y, c1.dist])); await click('#reset');
  await click('#follow'); await wait(2500); await shot('8-follow'); const d0 = await js('cam.dist'); for (let k = 0; k < 5; k++) await m('mouseWheel', 1000, 400, { deltaX: 0, deltaY: 300 }); await wait(1500); const z = await js('[cam.follow, cam.dist]'); ok('zooming out keeps following the car, from further away', z[0] && z[1] > d0 * 1.5, JSON.stringify([d0, ...z])); await click('#eye'); await wait(400);
  ok('first person sits in the white car', await js(`!!eye && cam.follow && Math.hypot(Ox - lead.x, Oy - lead.y, Oz - lead.z) < 4`)); await shot('15-first-person'); await click('#follow'); await wait(200); ok('"follow" goes back behind the car', await js('!eye && cam.follow')); await click('#eye'); await wait(200);
  await m('mousePressed', 1000, 400, { button: 'left', buttons: 1, clickCount: 1 }); await m('mouseMoved', 1060, 410, { button: 'left', buttons: 1 }); await m('mouseReleased', 1060, 410, { button: 'left' }); await wait(200); ok('dragging gets out of the car', await js('!eye && !cam.follow && !cam.eye')); await click('#reset');
  await js(`setTracks(['ivrea-officine'])`); await click('#eye'); await wait(1500); await smooth('the town stays smooth in first person'); await shot('16-first-person-town'); await click('#eye'); ok('its button gives back the view from before', await js('!cam.follow && !cam.eye')); await js(`setTracks(['curvy'])`);
  await click('#go'); await js(`0`);
  await js(`setTracks(['loop'])`); await click('#drive'); await until('3D track can be driven by hand', `S.mode === 'drive' && !!S.hand`, 4000); await key('keyDown', ' '); await wait(900); ok('space fires the thrusters and lifts the car', await js('S.hand.height > 0.3 && S.hand.fuel < 0.7')); await shot('10-thrusters'); await key('keyUp', ' '); await click('#drive'); await js(`setTracks(['curvy'])`);
  // Learning has ups and downs: train until this very brain finishes a whole race. The same brain always drives the same race.
  const finishes = () => js(`askSave().then(b => recordCar({ files:S.files, brain:b }, 'curvy')).then(r => !!r.time)`); let ready = await finishes();
  for (let k = 0; k < 15 && !ready; k++) { await click('#go'); await until('trains a bit more before the race', `S.mode === 'train' && !!next`, 4000); await click('[data-set=speed][data-val="1000"]'); await wait(3000); await click('[data-set=speed][data-val="1"]'); await click('#go'); await wait(300); ready = await finishes(); }
  ok('the brain can finish a whole race', ready);
  const rival = await js('core.toBrain("rival", S.files, brain)');
  await js(`addFiles([new File([${JSON.stringify(rival)}], 'rival.brain'), new File([core.toBrain('cheat', { ...S.files, drive: 'function drive() { while (true); }' }, brain)], 'cheat.brain'), new File(['hello'], 'bad.js')])`); await wait(300);
  ok('a wrong file is refused with a reason', await js('S.racers.length === 2 && /bad.js: Questo non è/.test(S.fileError)')); await js(`S.raceOn = 'curvy'; race()`);
  await until('a race starts even if one car hangs', `S.mode === 'race' && S.results.length === 3`, 15000); ok('two cars finish, the hanging one is out', await js('S.results.filter(r => r.time).length === 2 && S.results[2].fault === "ci ha messo troppo"'), JSON.stringify(await js('S.results.map(r => [r.name, r.time, r.gates, r.crashed, r.fault])')));
  await wait(6000); await shot('9-race');
  for (const id of ['interlagos', 'hills', 'slalom', 'gap', 'leap', 'loop', 'chaos']) { await js(`setTracks(['${id}'])`); await wait(150); await shot('track-' + id); }
  await js(`setTracks(['ivrea-officine']); S.guests = CATALOG.brains.map(b => b.id); S.raceOn = 'ivrea-officine'; race()`); await until('a whole town can be raced, also against the shared brains', `S.mode === 'race' && S.results.length === 3 + CATALOG.brains.length`, 15000); const town = await js('S.results.map(r => [r.name, r.gates, r.fault])'); ok('and only the hanging car is out of time', town.filter(r => r[2]).length === 1, JSON.stringify(town)); await wait(800); await shot('14-town'); await js(`S.guests = []; S.raceOn = 'curvy'; setTracks(['curvy'])`);
  await click('[data-do=export]'); await until('exporting a brain works', `/salvato turbo-lince.brain/.test(S.shared || '')`, 12000);
  await js(`document.querySelector('#me').click()`); await js('race()'); await until('a projector can race without its own car', `S.results && S.results.length === 2`, 15000);
  await click('[data-page=code]'); await write('map_inputs', `function map_inputs(car) { fetch('https://example.com/?x=1').catch(() => {}); return [1]; }`); await click('#drive'); await wait(1500);
  ok('player code cannot reach the network', requests.filter(u => u.includes('example.com')).length === 0 && blocked.length > 0, `${blocked.length} blocked`);
  await write('map_inputs', 'function map_inputs(car) { while (true) {} }'); await click('#go'); await until('an endless loop is caught', `S.error && /non finisce mai/.test(S.error.message)`, 12000);
  await write('map_inputs', SENSES); await click('#go'); await until('and the page recovers', `S.mode === 'train' && !!next`, 5000);
  ok('no page errors', errors.length === 0, errors.join('\n'));
  ws.close();
} catch (e) { if (e !== 'done') throw e; } finally { chrome.kill(); }
process.exit(failed ? 1 : 0);
