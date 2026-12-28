// Checks every file in tracks/ and brains/, then collects them in prototype/catalog.js, so the page also works from disk.
// usage: node tools/catalog.mjs            check and write prototype/catalog.js
//        node tools/catalog.mjs check      only check
// It reads the brains but never runs the code inside them: tools/referee.mjs does that, on GitHub.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import CarMind from '../prototype/engine.js';

const root = fileURLToPath(new URL('..', import.meta.url)), problems = [];
const files = (folder, end) => readdirSync(root + folder).filter(f => !f.startsWith('.') && f !== 'README.md').sort().filter(f => {
  if (!f.endsWith(end) || !/^[a-z0-9-]+$/.test(f.slice(0, -end.length))) { problems.push(`${folder}/${f}: il nome deve finire con ${end} e può avere solo lettere minuscole, numeri e trattini`); return false; }
  if (!statSync(`${root}${folder}/${f}`).isFile() || statSync(`${root}${folder}/${f}`).size > 1e6) { problems.push(`${folder}/${f}: deve essere un file più piccolo di 1 MB`); return false; } return true;
});

// ---------- tracks: every value has a type, and the road must really be drivable
const num = (lo, hi) => v => typeof v === 'number' && v >= lo && v <= hi || `deve essere un numero tra ${lo} e ${hi}`;
const text = max => v => typeof v === 'string' && v.length > 0 && v.length <= max && !/[<>&"\n]/.test(v) || `deve essere un testo di al massimo ${max} lettere, senza < > & "`;
const list = (min, max, one) => v => { if (!Array.isArray(v) || v.length < min || v.length > max) return `deve essere una lista con ${min}-${max} elementi`; for (let k = 0; k < v.length; k++) { const r = one(v[k]); if (r !== true) return `elemento ${k + 1}: ${r}`; } return true; };
const row = (...parts) => v => { if (!Array.isArray(v) || v.length !== parts.length) return `deve avere ${parts.length} numeri`; for (let k = 0; k < parts.length; k++) { const r = parts[k](v[k]); if (r !== true) return `numero ${k + 1}: ${r}`; } return true; };
const shape = (need, more = {}) => v => { if (!v || typeof v !== 'object' || Array.isArray(v)) return 'deve essere un oggetto { ... }'; for (const k in need) if (!(k in v)) return `manca ${k}`; for (const k in v) { const f = need[k] || more[k]; if (!f) return `${k} non esiste`; const r = f(v[k]); if (r !== true) return `${k}: ${r}`; } return true; };
const yes = v => v === true || v === false || 'deve essere true o false', far = num(-3000, 3000), metres = num(0, 6000), point = row(far, far), outline = list(3, 300, point), line = list(2, 600, point);
const TRACK = shape({ name: text(24), hint: text(60) }, {
  order: num(0, 1e6), credits: text(80), start: text(24), width: num(4, 40), narrow: list(0, 40, row(num(0, 1), num(2.5, 40), num(0.002, 0.5))),
  round: shape({ radius: num(15, 300) }, { waves: list(0, 12, row(num(-100, 100), num(1, 30), num(-10, 10))) }), oval: shape({ straight: num(0, 1000), radius: num(12, 300) }), path: list(8, 2000, point),
  hills: shape({ middle: num(0, 50), size: num(0, 50), count: num(1, 40) }), height: list(1, 800, row(metres, num(0, 1000))), finish: num(150, 6000), look: v => ['canyon', 'lava', 'snow'].includes(v) || 'deve essere canyon, lava o snow', ground: shape({ x: far, y: far, step: num(5, 100), rows: list(2, 300, list(2, 300, num(0, 15000))) }), holes: list(0, 30, row(metres, metres)), rocks: list(0, 100, row(metres, num(-20, 20), num(0.3, 8))), loops: list(0, 8, row(metres, num(8, 40))),
  bumps: list(0, 60, metres), crossings: list(0, 300, row(far, far, num(-360, 360), num(1, 40))), lights: list(0, 100, point), rails: list(0, 60, line), trees: list(0, 500, point), parks: list(0, 100, outline), water: list(0, 300, outline), names: list(0, 80, row(text(40), far, far)),
  streets: list(0, 1000, shape({ width: num(1, 40), path: line }, { line: yes })), passages: list(0, 20, shape({ width: num(2, 40), height: num(2, 20), path: line })),
  buildings: list(0, 1500, shape({ height: num(1.2, 60), outline }, { island: yes, from: num(0, 50) })),
  landmarks: list(0, 60, shape({ name: text(40), height: num(1, 80), outline }, { floors: num(1, 30), facade: v => ['glass', 'bands', 'brick'].includes(v) || 'deve essere glass, bands o brick', logo: yes, towers: list(0, 12, row(far, far, num(0.5, 20), num(1, 100))) })),
});
function drivable(L, e) { // returns what is wrong, or ''
  const N = L.n; if (L.length < 150 || L.length > 6000) return `la pista è lunga ${L.length.toFixed(0)} m: deve essere tra 150 e 6000`;
  const bend = i => { let b = 0; for (let k = -3; k <= 3; k++) b += L.bend[(i + k + N) % N] / 7; return Math.abs(b); }; // over a few metres, because one point alone is jumpy
  for (let i = 0; i < N; i++) if (bend(i) * L.half[i] > 0.97) return `a ${(i * L.step).toFixed(0)} m dalla partenza la curva è troppo stretta per una strada così larga`;
  if (L.hole[0] || L.rock.some(r => Math.min(r.s, L.length - r.s) < 15)) return 'lascia liberi i primi e gli ultimi 15 metri: da lì partono le macchine';
  if (L.data.finish && !(L.end > 0 && L.end < L.length - 40)) return 'finish, il traguardo, deve stare almeno 40 metri prima di dove la pista si chiude'; if (L.data.look && !L.data.ground) return 'look colora il terreno, quindi serve anche ground';
  if (!L.tall) return ''; if (L.solid3d) return 'per avere i palazzi su una pista che sale e scende serve anche ground, il terreno. Senza, togli height, hills e loops';
  // buildings: from the start line, is there a way all round for a car that never flies? Cells of 1 m by 25 cm
  const rows = Math.floor(L.length), across = Math.floor(8 * L.base), free = (s, c) => { const d = c / 4 - L.base; return Math.abs(d) < L.half[Math.min(N - 1, Math.floor(s / L.step))] - 0.2 && !e.blocked(L, s, d, 0); };
  let now = Array.from({ length: across }, (_, c) => Math.abs(c / 4 - L.base) < 0.2); if (!now.some((v, c) => v && free(0, c))) return 'c\'è un palazzo sulla linea di partenza'; for (let s = 0; s < 15; s++) for (const c of now.keys()) if (now[c] && !free(s, c)) return 'lascia liberi i primi 15 metri: da lì partono le macchine';
  for (let s = 1; s < rows; s++) { const next = Array.from({ length: across }, (_, c) => (now[c - 1] || now[c] || now[c + 1] || false) && free(s, c)); if (!next.some(Boolean)) return `a ${s} m dalla partenza i palazzi chiudono la strada`; now = next; }
  return '';
}
const tracks = [];
for (const f of files('tracks', '.json')) {
  let t; try { t = JSON.parse(readFileSync(`${root}tracks/${f}`, 'utf8')); } catch (e) { problems.push(`tracks/${f}: non è JSON valido (${e.message})`); continue; }
  const r = TRACK(t); if (r !== true) { problems.push(`tracks/${f}: ${r}`); continue; }
  if (['round', 'oval', 'path'].filter(k => t[k]).length !== 1) { problems.push(`tracks/${f}: serve una sola forma tra round, oval e path`); continue; }
  if ((t.narrow || []).some(n => n[1] > (t.width || 12))) { problems.push(`tracks/${f}: una strettoia è più larga della strada`); continue; }
  const track = { id: f.slice(0, -5), ...t }, e = CarMind([track]), bad = drivable(e.LEVELS[0], e); if (bad) problems.push(`tracks/${f}: ${bad}`); else tracks.push(track);
}
tracks.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || (a.id < b.id ? -1 : 1));

// ---------- brains: well formed, and small enough to race
const brains = [], reader = CarMind(tracks);
for (const f of files('brains', '.brain')) {
  try {
    const d = JSON.parse(readFileSync(`${root}brains/${f}`, 'utf8')), b = reader.fromBrain(JSON.stringify(d)); if (/[<>&"\n]/.test(b.name)) throw new Error('il nome non può contenere < > & "');
    const s = [b.brain.inputs, ...b.brain.layers, 3]; if (s.length > 6 || s.some(n => !Number.isInteger(n) || n < 1 || n > 64)) throw new Error('gli strati devono essere da 1 a 4, con 1-64 neuroni');
    if (!Array.isArray(d.network) || d.network.length !== s.length - 1 || d.network.some((w, l) => !Array.isArray(w) || w.length !== (s[l] + 1) * s[l + 1] || !w.every(Number.isFinite))) throw new Error('la rete non ha la grandezza giusta');
    brains.push({ id: f.slice(0, -6), carmind: 'brain', format: 1, name: b.name, inputs: d.inputs, layers: d.layers, about: d.about && b.about, code: b.code || undefined, network: d.network, scale: d.scale, senses: d.senses });
  } catch (e) { problems.push(`brains/${f}: ${e.message}`); }
}

if (problems.length) { console.error(problems.map(p => 'ERRORE ' + p).join('\n')); process.exit(1); }
console.log(`${tracks.length} piste e ${brains.length} cervelli, tutto a posto`);
if (process.argv[2] !== 'check') {
  const lines = (name, a) => `  ${name}: [\n${a.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ],`;
  writeFileSync(root + 'prototype/catalog.js', `// Made by tools/catalog.mjs from tracks/ and brains/. Don't edit it: change those files instead.\nconst CATALOG = {\n${lines('tracks', tracks)}\n${lines('brains', brains)}\n};\nif (typeof module !== 'undefined') module.exports = CATALOG;\n`);
}
