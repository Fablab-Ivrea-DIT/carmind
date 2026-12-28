// The tournament on the big screen. The organizer's browser (HOST) keeps the clock and everybody's newest brain, and lets each one race.
// The page to watch (SHOW) is the same for the organizer, for whoever only watches, and for the players when the final starts.
const tone = n => n < 7 ? ['#14d4ff', '#ff14c9', '#71c913', '#ff8214', '#8f7bff', '#ffd166', '#ff9d9d'][n] : (h => '#' + [0, 8, 4].map(k => { const a = (k + h / 30) % 12; return Math.round(255 * (.62 - .34 * Math.max(-1, Math.min(a - 3, 9 - a, 1)))).toString(16).padStart(2, '0'); }).join(''))(n * 137.5 % 360);
const SHOW = { on:false, rules:null, phase:'wait', end:0, list:[], runs:new Map(), history:new Map(), news:[], level:'', pick:0, pickAt:0, auto:true, shotAt:0, shot:0, star:0, final:null, stage:'', bare:false };
const value = r => !r || r.fault ? -1 : r.time ? 1e6 - r.time : +r.gates || 0; // bigger is better: first who finishes, by time, then who gets further
const news = (text, n = 0) => { SHOW.news.unshift({ text, n, at:Date.now() }); SHOW.news.length = Math.min(SHOW.news.length, 6); };

// ---------- a recorded race, small enough to send: ten moments a second instead of twenty, in whole numbers
function pack(path) { const n = Math.floor((path.length / F9 - 1) / 2) + 1, v = new DataView(new ArrayBuffer(n * 15)); for (let k = 0; k < n; k++) { const p = k * 2 * F9, q = k * 15; for (let j = 0; j < 3; j++) v.setInt16(q + j * 2, Math.round(path[p + j] * 8)); for (let j = 0; j < 6; j++) v.setInt8(q + 6 + j, Math.round(path[p + 3 + j] * 120)); v.setUint8(q + 12, Math.round(path[p + 9] * 200)); v.setUint16(q + 13, path[p + 10]); } return b64(v.buffer); }
function unpack(text, track) { const b = un64(String(text)), v = new DataView(b.buffer), n = Math.floor(b.length / 15), out = new Float32Array(Math.max(1, n * 2 - 1) * F9), at = (k, to) => { const q = k * 15; for (let j = 0; j < 3; j++) out[to + j] = v.getInt16(q + j * 2) / 8; for (let j = 0; j < 6; j++) out[to + 3 + j] = v.getInt8(q + 6 + j) / 120; out[to + 9] = v.getUint8(q + 12) / 200; out[to + 10] = v.getUint16(q + 13); out[to + 11] = track; };
  for (let k = 0; k < n; k++) at(k, k * 2 * F9); for (let k = 0; k < n - 1; k++) for (let j = 0; j < F9; j++) { const a = out[k * 2 * F9 + j], c = out[(k * 2 + 2) * F9 + j]; out[(k * 2 + 1) * F9 + j] = j < 9 ? (a + c) / 2 : a; } return out; }
const netOf = b => { const s = [b.inputs, ...b.layers, 3]; return { inputs:b.inputs, layers:b.layers, wires:b.drive.map((w, l) => Array.from({ length:Math.min(14, s[l + 1]) }, (_, j) => w.slice(j * (s[l] + 1), j * (s[l] + 1) + Math.min(14, s[l])).map(x => +x.toFixed(2)))) }; };

// ---------- the organizer
const HOST = { players:[], out:[], secret:null, busy:0, sentAt:0, savedAt:0, last:'', until:0, full:false }; // full = the browser has no room left to remember the tournament
const place = code => 'regia.' + code + '.'; // where the browser keeps a tournament
function startHost() {
  const old = store.get('gara'); if (!old) return false; Object.assign(HOST, { players:old.players.map(p => ({ ...p, on:null, dirty:!!p.text })), secret:old.seal }); Object.assign(SHOW, { rules:cleanRules(old.rules), phase:old.phase, end:old.end, final:old.final, live:old.live }); S.nick = 'regia';
  if (SHOW.phase === 'final') SHOW.phase = 'closing'; if (SHOW.phase === 'closing' || SHOW.phase === 'open' && Date.now() > SHOW.end) { SHOW.phase = 'closing'; HOST.until = Date.now() + 20000; } // reopened after the time was up: a moment for everybody to come back
  HOST.out = old.out || []; remember('regia', SHOW.rules.title); showTracks(); HOST.line = talk('host', hearGuest); setInterval(tickHost, 250); return true;
}
const saveHost = () => { HOST.savedAt = Date.now(); HOST.full = !store.set('gara', { rules:SHOW.rules, phase:SHOW.phase, end:SHOW.end, final:SHOW.final, live:SHOW.live, seal:HOST.secret, out:HOST.out, players:HOST.players.map(({ on, dirty, running, net, packed, live, trained, ...p }) => p) }); };
const showTracks = () => { if (SHOW.runs.size || SHOW.final || !SHOW.rules.tracks.length) return; S.tracks = SHOW.rules.tracks; S.watch = S.tracks[0]; arrange(); }; // before anybody has a brain: the tracks to train on
const liveTrack = () => { const r = SHOW.rules, known = [...r.tracks, ...(r.secret && SHOW.phase !== 'over' ? [] : [r.final])]; return known.includes(SHOW.live) ? SHOW.live : r.secret ? r.tracks[0] : r.final; };
const open4 = () => { const r = SHOW.rules, hidden = r.secret && !SHOW.final; return { ...r, final:hidden ? '' : r.final }; }; // a secret track stays secret, also inside the messages
const timing = () => ({ phase:SHOW.phase, left:SHOW.phase === 'open' ? SHOW.end - Date.now() : 0 });
const publicList = () => [...HOST.players].map(p => ({ n:p.n, name:p.name, updates:p.about.updates, laps:p.about.laps, seconds:p.about.seconds, layers:p.layers, given:!!p.given, on:!!p.on, time:p.result.time, gates:p.result.gates, fault:p.bad || p.result.fault || '' })).sort((a, b) => value(b) - value(a) || a.n - b.n);
const runOut = p => ({ t:'run', n:p.n, level:p.runOn, data:p.packed, time:p.result.time, gates:p.result.gates, crashed:p.result.crashed, net:p.net });
const sendRules = (to, p) => HOST.line.say({ t:'rules', rules:open4(), ...timing(), ...(p ? { you:p.n, seal:HOST.secret } : {}) }, to);
function hearGuest(d) {
  if (d.t === 'relays') SHOW.relays = d.n; if (d.t === 'out') for (const p of HOST.players) if (p.on === d.from) p.on = null;
  if (d.t !== 'data' || !d.data || typeof d.data !== 'object') return; const m = d.data, p = HOST.players.find(p => p.on === d.from);
  if (m.t === 'hello') { if (m.role === 'viewer') { sendRules(d.from); if (SHOW.final) return HOST.line.say(SHOW.final, d.from); for (const x of HOST.players) if (x.packed && x.runOn === liveTrack()) HOST.line.say(runOut(x), d.from); return; } hello4(d.from, m); }
  if (!p) return;
  if (m.t === 'brain') take(p, m); if (m.t === 'give' && SHOW.phase === 'open') { p.given = !!m.yes; if (p.given) news('ha consegnato', p.n); HOST.line.say({ t:'given', yes:p.given }, d.from); if (HOST.players.length && HOST.players.every(x => x.given)) news('Tutti hanno consegnato: si può correre la finale'); }
}
function hello4(from, m) {
  const key = String(m.key || '').slice(0, 60); let p = HOST.players.find(p => p.key === key); const name = String(m.name || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) || 'senza nome', no = why => { sendRules(from); HOST.line.say({ t:'no', why }, from); };
  if (!m.join && !p) return sendRules(from); if (!key || HOST.out.includes(key)) return no('Chi organizza ti ha tolto dalla gara.');
  if (!p) { if (SHOW.phase !== 'wait' && SHOW.phase !== 'open') return no('Le iscrizioni sono chiuse.'); if (HOST.players.length >= 60) return no('La gara è piena.'); let own = name, k = 2; while (HOST.players.some(x => x.name === own)) own = `${name.slice(0, 20)} ${k++}`;
    p = { key, n:Math.max(-1, ...HOST.players.map(x => x.n)) + 1, name:own, about:{ updates:0, laps:0, seconds:0 }, layers:[], result:{}, given:false }; HOST.players.push(p); news('entra in gara', p.n); }
  if (p.on && p.on !== from) HOST.line.drop(p.on); p.on = from; sendRules(from, p); HOST.line.say({ t:'given', yes:p.given }, from); if (SHOW.final) HOST.line.say(SHOW.final, from); HOST.last = ''; saveHost();
}
function take(p, m) { // a new brain has arrived. The code inside never runs here: only in a Worker, later
  if (SHOW.phase !== 'open' && SHOW.phase !== 'closing' || typeof m.text !== 'string') return; let b; try { b = core.fromBrain(m.text); if (!b.brain.layers.every(n => n >= 1 && n <= 64)) throw 0; } catch { p.bad = 'cervello rovinato'; return; }
  p.bad = breaks(SHOW.rules.limits, { ...b.brain, about:b.about }) ? 'fuori dalle regole' : ''; p.text = m.text; p.about = b.about; p.layers = b.brain.layers; if (m.files && FILES.every(f => typeof m.files[f] === 'string' && m.files[f].length < 5e4)) p.files = m.files; p.last = !!m.last; p.dirty = !p.bad;
}
function judge() { // every new brain drives one lap, alone in its Worker. That recording is what everybody sees
  const p = HOST.busy < 3 && HOST.players.find(p => p.dirty && !p.running); if (!p) return; const track = liveTrack(); p.dirty = false; p.running = true; HOST.busy++; const b = core.fromBrain(p.text);
  recordCar(b, track, 1).then(r => { p.running = false; HOST.busy--; if (SHOW.phase !== 'open' && SHOW.phase !== 'closing' || !HOST.players.includes(p)) return; if (track !== liveTrack()) { p.dirty = true; return; } const was = p.result, top = Math.max(0, ...HOST.players.filter(x => x !== p).map(x => value(x.result))); p.result = { time:r.time || null, gates:r.gates || 0, crashed:!!r.crashed, fault:r.fault || '' }; if (!r.path) return;
    p.runOn = track; p.packed = pack(r.path); p.net = netOf(b.brain); addRun(runOut(p), r.path); HOST.line.say(runOut(p));
    if (r.time && !was.time) news(`finisce il primo giro: ${r.time.toFixed(2)} s`, p.n); else if (value(p.result) > top && value(was) <= top && HOST.players.length > 1) news(r.time ? `è in testa con ${r.time.toFixed(2)} s` : `è in testa: porta ${r.gates}`, p.n); });
}
function tickHost() {
  if (SHOW.phase === 'open' && Date.now() >= SHOW.end) closeTime(); if (SHOW.phase === 'closing' && (Date.now() > HOST.until || HOST.players.length && HOST.players.every(p => p.last && p.on))) return runFinal();
  if (SHOW.phase === 'open' || SHOW.phase === 'closing') { judge(); judge(); } SHOW.list = publicList(); if (SHOW.phase === 'final') for (const x of SHOW.list) { const p = HOST.players.find(p => p.n === x.n); if (p.again !== undefined) x.again = p.again; }
  const m = { t:'state', ...timing(), stage:SHOW.stage, list:SHOW.list }, now = JSON.stringify([m.phase, m.stage, m.list]); if (Date.now() - HOST.sentAt > (now === HOST.last ? 5000 : 1000)) { HOST.sentAt = Date.now(); HOST.last = now; HOST.line.say(m); } if (Date.now() - HOST.savedAt > 5000) saveHost();
}
function go4() { SHOW.phase = 'open'; SHOW.end = Date.now() + SHOW.rules.minutes * 60000; HOST.last = ''; news('Via! Il tempo corre'); saveHost(); }
function closeTime() { SHOW.phase = 'closing'; HOST.until = Date.now() + 8000; for (const p of HOST.players) p.last = false; HOST.last = ''; news('Tempo scaduto: arrivano gli ultimi cervelli'); saveHost(); }

// "The same training for everybody": each brain starts again from nothing on this computer, with the same luck, and everybody can watch
function trainAgain(p) {
  return new Promise(done => { const w = new Worker(workerUrl), r = SHOW.rules; let b = null, heard = Date.now(); const end = bad => { clearInterval(t); w.terminate(); p.live = null; if (bad) p.bad = bad; done(b); }, t = setInterval(() => Date.now() - heard > 8000 && end('ci ha messo troppo'), 1000);
    w.onmessage = ({ data:d }) => { heard = Date.now(); if (d.info) p.again = d.info.updates; if (d.t === 'loaded') { w.postMessage({ t:'speed', speed:1000 }); w.postMessage({ t:'mode', mode:'train' }); } if (d.t === 'frame') p.live = d.cars; if (d.t === 'saved') b = d.brain; if (d.t === 'limit') end(); if (d.t === 'error') end('codice rotto'); };
    w.postMessage({ t:'load', files:p.files, fresh:true, train:r.tracks, seed:7, limits:{ ...r.limits, laps:0, updates:r.repeat } }); });
}
function mixFrame(list) { // the first cars of everybody who is training now, in their own colours
  const cars = [], colors = []; for (const p of list) if (p.live) { const n = Math.min(p.live.length, 8 * F9); for (let k = 0; k < n; k += F9) { cars.push(...p.live.subarray(k, k + 10), p.n * 1000 + p.live[k + 10] % 1000, p.live[k + 11]); colors.push(tone(p.n)); } } /* every Worker counts its cars from zero: here each needs a number of its own */ if (!cars.length) return;
  const f = { cars:Float32Array.from(cars), colors, lasers:[], gate:0, brain:null, at:performance.now() }; if (onScene(f.cars)) { prev = next; next = f; track(f.cars); }
}
async function runFinal() {
  const r = SHOW.rules, list = HOST.players.filter(p => p.text && !p.bad); SHOW.phase = 'final'; HOST.last = ''; saveHost();
  if (r.method === 'same') { SHOW.stage = 'train'; for (const p of list) p.again = 0; S.results = null; S.mode = 'train'; S.tracks = r.tracks; S.watch = r.tracks[0]; prev = next = null; trails.clear(); arrange(); freeView();
    for (const p of list) if (!p.files) p.bad = 'manca il codice'; const mix = setInterval(() => mixFrame(list), 60);
    await inTurns(list.filter(p => !p.bad), Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)), async p => { const b = await trainAgain(p); if (b && !p.bad) p.text = core.toBrain(p.name, p.files, b); }); clearInterval(mix); }
  SHOW.stage = 'grid'; const runs = []; await inTurns(list.filter(p => !p.bad), 4, async p => { const x = await recordCar(core.fromBrain(p.text), r.final); p.result = { time:x.time || null, gates:x.gates || 0, crashed:!!x.crashed, fault:x.fault || '' }; runs.push({ n:p.n, name:p.name, ...p.result, data:x.path ? pack(x.path) : '' }); });
  for (const p of HOST.players) if (p.bad || !p.text) runs.push({ n:p.n, name:p.name, gates:0, time:null, fault:p.bad || 'nessun cervello', data:'' });
  SHOW.final = { t:'final', level:r.final, rules:{ ...r }, runs }; SHOW.phase = 'over'; HOST.line.say(SHOW.final); HOST.last = ''; saveHost(); playFinal(SHOW.final);
}

// ---------- watching
function startViewer() { SHOW.line = talk('guest', d => { if (d.t === 'relays') SHOW.relays = d.n; if (d.t === 'in') { SHOW.up = true; SHOW.line.say({ t:'hello', role:'viewer' }, 'host'); } if (d.t === 'out') SHOW.up = false; if (d.t !== 'data') return; const m = d.data, was = SHOW.phase;
  if (m.t === 'rules') { SHOW.rules = cleanRules(m.rules); showTracks(); } if (m.t === 'rules' || m.t === 'state') { SHOW.phase = PHASES[m.phase] ? m.phase : was; SHOW.end = Date.now() + (+m.left || 0); if (m.t === 'state') { SHOW.stage = String(m.stage || ''); const old = new Map(SHOW.list.map(p => [p.n, p])); SHOW.list = Array.isArray(m.list) ? m.list : []; for (const p of SHOW.list) { const o = old.get(p.n); if (old.size && !o) news('entra in gara', p.n); if (o && p.time && !o.time) news(`finisce il primo giro: ${(+p.time).toFixed(2)} s`, p.n); if (o && p.given && !o.given) news('ha consegnato', p.n); } } }
  if (m.t === 'run' && LEVELS.some(l => l.id === m.level)) addRun(m, unpack(m.data, LEVELS.indexOf(level(m.level)))); if (m.t === 'final') playFinal(m); }); }
function addRun(m, path) { if (SHOW.level !== m.level) { SHOW.level = m.level; SHOW.runs.clear(); S.results = null; } SHOW.runs.set(m.n, { ...m, path }); const h = SHOW.history.get(m.n) || []; h.push(value(m)); SHOW.history.set(m.n, h.slice(-60)); }
const nameOf = n => (SHOW.list.find(p => p.n === n) || (SHOW.final ? SHOW.final.runs.find(p => p.n === n) : null) || {}).name || '';
const racer = r => { const since = [], p = r.path; let g = -1, at = 0; for (let k = 0; k < p.length / F9; k++) { if (p[k * F9 + 10] !== g) { g = p[k * F9 + 10]; at = k; } since.push(at); } return { ...r, since, name:nameOf(r.n), color:tone(r.n) }; };
function heat() { // everybody's newest brain, together from the start line, again and again
  S.raceOn = S.watch = SHOW.level; S.results = [...SHOW.runs.values()].map(racer); S.mode = 'race'; S.raceT = 0; trails.clear(); prev = next = null; const was = scene.key; arrange(); if (was !== scene.key) freeView();
}
function openShow(m) { document.body.dataset.view = 'show'; SHOW.on = true; SHOW.rules = SHOW.rules || T.rules; if (S.mode !== 'idle') worker.postMessage({ t:'mode', mode:'idle' }); S.hand = null; $('#pad').hidden = true; if (m) playFinal(m); resize(); drawShow(); }
function closeShow() { delete document.body.dataset.view; SHOW.on = false; $('#show').hidden = true; S.results = null; S.mode = 'idle'; S.watch = training()[0]; Object.assign(cam, { follow:false, eye:false }); resize(); arrange(); render(); }
function playFinal(m) {
  if (!LEVELS.some(l => l.id === m.level)) return; const k = LEVELS.indexOf(level(m.level)); SHOW.final = m; SHOW.phase = 'over'; SHOW.stage = 'race'; SHOW.rules = cleanRules(m.rules); SHOW.level = m.level; SHOW.done = false;
  SHOW.runs = new Map(m.runs.map(r => [+r.n, { ...r, name:String(r.name), path:r.data ? unpack(r.data, k) : null }])); S.raceOn = S.watch = m.level; S.results = [...SHOW.runs.values()].filter(r => r.path).map(racer); S.mode = 'race'; S.raceT = -5; trails.clear(); prev = next = null; arrange(); freeView(); SHOW.shotAt = performance.now();
}
const long = () => Math.max(0, ...(S.results || []).map(r => r.path.length / F9 - 1)) / 20; // seconds
const liveGates = r => { const k = Math.max(0, Math.min(r.path.length / F9 - 1, Math.floor(S.raceT * 20))); return [r.path[k * F9 + 10], r.since[k], k >= r.path.length / F9 - 1]; };
function standing() { // who is ahead at this very moment of the race
  if (S.mode !== 'race' || !S.results) return SHOW.list.map(p => ({ p })); const all = new Map(SHOW.list.map(p => [p.n, p]));
  return [...SHOW.runs.values()].map(r => { const x = r.path && S.results.find(q => q.n === r.n), p = all.get(r.n) || r; if (!x) return { p, r, key:r.path ? -1 : -2, words:r.fault || 'arriva' }; const [g4, at, over] = liveGates(x); return { p, r:x, key:over && r.time ? 1e6 - r.time : g4 - at / 1e6, words:over ? r.time ? `${(+r.time).toFixed(2)} s` : `fuori, porta ${g4}` : `porta ${g4}`, out:over && !r.time }; }).sort((a, b) => b.key - a.key || a.p.n - b.p.n).concat(SHOW.final ? [] : SHOW.list.filter(p => !SHOW.runs.has(p.n)).map(p => ({ p, words:p.fault || (p.updates ? 'si prepara' : 'scrive il codice') })));
}

// ---------- the direction: the camera changes by itself, until somebody drags the track
const SHOTS = ['above', 'behind', 'seat', 'behind', 'above', 'other'];
const freeView = () => { Object.assign(cam, home(), { follow:false, eye:false, away:1 }); SHOW.shot = 0; SHOW.shotAt = performance.now(); };
function direct(now) {
  if (!SHOW.on) return; const racing = S.mode === 'race' && S.results; if (racing && S.raceT > long() + (SHOW.final ? 1.5 : 2.5)) { if (!SHOW.final) return SHOW.runs.size ? heat() : null; if (!SHOW.done) { SHOW.done = true; freeView(); } }
  if (racing && !SHOW.final && S.raceT > 4 && SHOW.runs.size >= S.results.length * 2) return heat(); // many have just arrived: don't make them wait for the end of this lap
  if (!racing && SHOW.phase !== 'final' && SHOW.runs.size) heat(); if (!SHOW.auto || !racing || SHOW.done || S.raceT < 0) return;
  if (now - SHOW.shotAt < (SHOTS[SHOW.shot] === 'above' ? 9000 : 11000)) return; const was = SHOTS[SHOW.shot]; SHOW.shot = (SHOW.shot + 1) % SHOTS.length; SHOW.shotAt = now; const s = SHOTS[SHOW.shot], live = S.results.filter(r => !liveGates(r)[2]);
  if (s === 'above') { Object.assign(cam, home(), { follow:false, eye:false }); return; } SHOW.star = s === 'other' && live.length ? live[Math.floor(Math.random() * live.length)].n : -1; cam.follow = true; cam.eye = s === 'seat'; if (was === 'above') cam.away = 1.3;
}
function leader(list) { // which car the camera follows during a race
  const alive = list.filter(c => !c.over), of = alive.length ? alive : list, star = SHOW.on && of.find(c => c.n === SHOW.star); return star || of.reduce((a, b) => !a || b.gates - b.since / 1e6 > a.gates - a.since / 1e6 ? b : a, null);
}

// ---------- the screen around the race
let showKey = '';
function drawShow() {
  const box = $('#show'); box.hidden = !SHOW.on; if (!SHOW.on) return; const r = SHOW.rules, host = WHERE.role === 'host', left = SHOW.end - Date.now(), rows = standing(), l = r ? r.limits : {};
  if (!r) { patch(box, `<div class="poster"><h1>Gara ${showCode4(WHERE.code || '')}</h1><p>Cerco la pagina di chi organizza...</p></div>`); return; }
  if (rows.length && (performance.now() - SHOW.pickAt > 8000 || !rows.some(x => x.p.n === SHOW.pick))) { SHOW.pickAt = performance.now(); const k = rows.findIndex(x => x.p.n === SHOW.pick); SHOW.pick = rows[(k + 1) % rows.length].p.n; }
  const best = rows.find(x => x.p.n === SHOW.pick), run = SHOW.runs.get(SHOW.pick), p = best && best.p, again = SHOW.stage === 'train', count = SHOW.final && S.raceT < 0 && S.raceT > -3.2 ? Math.ceil(-S.raceT) : '', title = SHOW.final ? 'Finale' : SHOW.phase === 'wait' ? 'Iscrizioni aperte' : again ? 'Stesso allenamento per tutti' : SHOW.phase === 'closing' ? 'Tempo scaduto' : SHOW.stage === 'grid' ? 'Tutti in griglia' : 'Dal vivo';
  const html = `<header><img src="logo.svg" alt=""><div class="grow"><b>${esc(r.title)}</b><small>${SHOW.level && S.mode === 'race' ? level(SHOW.level).name : 'Fablab Ivrea'}</small></div><span class="live ${SHOW.phase}">${title}</span>${SHOW.phase === 'open' || SHOW.phase === 'wait' ? `<time class="${SHOW.phase === 'open' && left < 60000 ? 'hot' : ''}">${SHOW.phase === 'wait' ? clock(r.minutes * 60000) : clock(left)}</time>` : ''}</header>
    <ol class="ranks">${rows.slice(0, 14).map((x, k) => { const t = again ? r.repeat : l.updates, u = again ? x.p.again || 0 : +x.p.updates || 0; return `<li data-look="${+x.p.n}" class="${x.p.n === SHOW.pick ? 'on' : ''} ${x.out ? 'out' : ''}" style="--c:${tone(+x.p.n)}"><b>${k + 1}</b><span class="grow"><strong>${esc(x.p.name)}</strong>${SHOW.final ? '' : `<i class="load"><i style="width:${t ? Math.min(100, u / t * 100).toFixed(1) : u ? 100 : 0}%"></i></i>`}</span><em>${again ? `${u} di ${t}` : esc(x.words || (x.p.updates ? `${+x.p.updates} agg.` : 'pronto'))}</em>${x.p.given && !SHOW.final ? '<u title="Ha consegnato">✓</u>' : x.p.on === false && !SHOW.final ? '<u title="Non collegato">…</u>' : ''}</li>`; }).join('')}${rows.length > 14 ? `<li class="more">e altri ${rows.length - 14}</li>` : ''}</ol>
    ${p && !SHOW.final && !again && run && run.net ? `<section class="focus" style="--c:${tone(p.n)}"><h2>${esc(p.name)}</h2><canvas id="star" width="466" height="330" aria-label="La rete di ${esc(p.name)}"></canvas><p>${[run.net.inputs, ...run.net.layers, 3].map(Number).join(' → ')} neuroni</p><canvas id="grow" width="300" height="56" aria-label="Come migliora"></canvas><p>${updatesWords(+p.updates || 0)} in ${spent(+p.seconds || 0)}</p></section>` : ''}
    ${SHOW.phase === 'wait' ? `<div class="poster"><h1>Entra in gara</h1><p>Apri <b>${location.host ? esc(location.host + location.pathname) : 'CarMind'}</b>, premi <b>Partecipa a una gara</b> e scrivi</p><div class="code">${showCode4(WHERE.code)}</div><p>${rows.length ? `${rows.length} ${rows.length === 1 ? 'iscritto' : 'iscritti'}` : 'Ancora nessun iscritto'}</p>${rulesList(r, host && r.secret ? '' : r.final)}</div>` : ''}${SHOW.phase === 'open' && !SHOW.runs.size ? '<div class="poster"><h1>Si scrive il codice</h1><p>Qui corrono i cervelli, appena il primo comincia a imparare.</p></div>' : ''}
    ${count ? `<div class="count">${count}</div>` : SHOW.final && S.raceT >= 0 && S.raceT < 1 ? '<div class="count">VIA!</div>' : ''}${SHOW.done ? `<div class="podium">${rows.filter(x => value(x.r) >= 0).slice(0, 3).map((x, k) => `<div class="p${k + 1}" style="--c:${tone(x.p.n)}"><b>${esc(x.p.name)}</b><span>${esc(x.words)}</span><i>${k + 1}</i></div>`).join('')}</div>` : ''}
    <div class="news">${SHOW.final ? '' : SHOW.news.filter(x => Date.now() - x.at < 15000).slice(0, 3).map(x => `<p style="--c:${tone(x.n)}">${nameOf(x.n) && !/^[A-Z]/.test(x.text) ? `<b>${esc(nameOf(x.n))}</b> ` : ''}${esc(x.text)}</p>`).join('')}</div>
    ${SHOW.bare ? '<button class="peek" data-host="bare" aria-label="Mostra i comandi">⋯</button>' : `<footer>${host ? hostButtons(rows) : ''}<button data-host="auto" aria-pressed="${SHOW.auto}">Regia automatica</button>${SHOW.final ? '<button data-host="again">Rivedi la finale</button>' : ''}${player() ?'<button data-host="back">Torna alla tua pagina</button>' : ''}<button data-host="full">Schermo intero</button><button data-host="bare">Nascondi</button>${host || WHERE.role === 'viewer' ? `<small class="warn">${HOST.full ? 'Il browser non ha più posto: non chiudere questa pagina' : SHOW.relays || SHOW.up ? '' : 'Non collegato'}</small>` : ''}</footer>`}`;
  if (html !== showKey) { showKey = html; patch(box, html); }
  if ($('#star')) { drawNet($('#star'), run.net); const h = SHOW.history.get(SHOW.pick) || [], c = $('#grow'), x = c.getContext('2d'), top = Math.max(1, ...h.map(v => v > 9e5 ? 0 : v)), y = v => v > 9e5 ? 1.15 : Math.max(0, v) / top; x.clearRect(0, 0, 300, 56); x.fillStyle = tone(SHOW.pick); h.forEach((v, k) => { const t = Math.max(2, y(v) * 46); x.globalAlpha = v > 9e5 ? 1 : .55; x.fillRect(k * 5, 56 - t, 4, t); }); }
}
const hostButtons = rows => { const r = SHOW.rules, all = HOST.players.length && HOST.players.every(p => p.given), sure = SHOW.sure > Date.now(); return (SHOW.phase === 'wait' ? '<button class="yes" data-host="go">Via!</button>' : '') + (SHOW.phase === 'open' ? `<button class="${all ? 'yes' : ''}" data-host="close">${all ? 'Hanno consegnato tutti: finale!' : sure ? 'Davvero? Premi ancora' : 'Chiudi e corri la finale'}</button><button data-host="more">+5 minuti</button>${r.tracks.length > 1 || !r.secret ? `<select data-live aria-label="Pista da mostrare">${inOrder([...r.tracks, ...(r.secret ? [] : [r.final])]).map(id => `<option value="${id}" ${id === liveTrack() ? 'selected' : ''}>${level(id).name}</option>`).join('')}</select>` : ''}` : '') + (SHOW.phase === 'closing' ? '<button class="yes" data-host="now">Corri subito</button>' : '') + (SHOW.phase === 'over' ? '<button data-host="brains">Scarica i cervelli</button><button data-host="new">Un\'altra gara</button>' : '<button data-host="link">Link per chi gioca</button><button data-host="watch">Link per chi guarda</button>') + (SHOW.phase === 'over' || !rows.some(x => x.p.n === SHOW.pick) ? '' : `<button data-host="kick">Togli ${esc(nameOf(SHOW.pick))}</button>`) + (SHOW.said > Date.now() ? '<small class="good">Link copiato</small>' : ''); };
async function hostDo(what) {
  const copy = async t => { try { await navigator.clipboard.writeText(t); } catch { const i = document.createElement('textarea'); i.value = t; document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); } SHOW.said = Date.now() + 2000; };
  if (what === 'go') go4(); if (what === 'close') { if (HOST.players.every(p => p.given) || SHOW.sure > Date.now()) closeTime(); else SHOW.sure = Date.now() + 4000; } if (what === 'now') HOST.until = 0; if (what === 'more') { SHOW.end += 300000; HOST.last = ''; news('Cinque minuti in più per tutti'); }
  if (what === 'link') copy(linkTo('gara', WHERE.code)); if (what === 'watch') copy(linkTo('guarda', WHERE.code)); if (what === 'auto') { SHOW.auto = !SHOW.auto; SHOW.shotAt = 0; } if (what === 'bare') SHOW.bare = !SHOW.bare; if (what === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
  if (what === 'again') playFinal(SHOW.final); if (what === 'back') closeShow(); if (what === 'new') goHome(); if (what === 'brains') for (const p of HOST.players) if (p.text) { download(slug(p.name) + '.brain', p.text); await new Promise(r => setTimeout(r, 300)); }
  if (what === 'kick') { const p = HOST.players.find(p => p.n === SHOW.pick); if (p) { if (p.on) { HOST.line.say({ t:'no', why:'Chi organizza ti ha tolto dalla gara.' }, p.on); } SHOW.runs.delete(p.n); HOST.out.push(p.key); HOST.players = HOST.players.filter(x => x !== p); saveHost(); } } drawShow();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-host]'), li = e.target.closest('[data-look]'); if (b) hostDo(b.dataset.host); if (li) { SHOW.pick = SHOW.star = +li.dataset.look; SHOW.pickAt = performance.now() + 20000; if (S.mode === 'race') cam.follow = true; drawShow(); } }); // a name in the list: look at that player for a while
document.addEventListener('change', e => { if (!('live' in e.target.dataset)) return; SHOW.live = e.target.value; for (const p of HOST.players) p.dirty = !!p.text && !p.bad; });
