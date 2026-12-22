// Drives every brain in brains/ on every track, to see that it works before everybody races against it.
// usage: node tools/referee.mjs            all of them
//        node tools/referee.mjs one.brain  only this one
// A brain contains somebody else's code. Here it runs in its own process, with no secrets, that can only read this
// folder and is stopped after a minute. That is a fence, not a prison: run it on GitHub, not on your own computer.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const me = fileURLToPath(import.meta.url), root = fileURLToPath(new URL('..', import.meta.url)), need = createRequire(import.meta.url);
if (process.argv[2] === '--drive') {
  const e = need('../prototype/engine.js')(need('../prototype/catalog.js').tracks), b = e.fromBrain(readFileSync(root + 'brains/' + process.argv[3], 'utf8'));
  e.compile(b.files); e.restore(b.brain); let done = 0;
  for (const L of e.LEVELS) { const r = e.trace(L.id, 1); if (r.time) done++; console.log(`  ${L.name}: ${r.time ? `un giro in ${r.time.toFixed(2)} s` : r.crashed ? `fuori strada dopo ${r.gates} porte su ${L.gates}` : 'troppo lento'}`); }
  console.log(`  Piste finite: ${done} su ${e.LEVELS.length}`);
} else {
  const files = process.argv[2] ? [process.argv[2]] : readdirSync(root + 'brains').filter(f => /^[a-z0-9-]+\.brain$/.test(f)); let bad = 0;
  await Promise.all(files.map(f => new Promise(end => {
    const p = spawn(process.execPath, ['--permission', `--allow-fs-read=${root}`, me, '--drive', f], { env: {}, stdio: ['ignore', 'pipe', 'pipe'] }), stop = setTimeout(() => { late = true; p.kill('SIGKILL'); }, 60000); let out = '', err = '', late = false;
    p.stdout.on('data', d => { if (out.length < 1e4) out += d; }); p.stderr.on('data', d => { if (err.length < 1e4) err += d; });
    p.on('close', code => { clearTimeout(stop); if (code === 0) console.log(`${f}\n${out}`); else { bad++; console.log(`ERRORE brains/${f}: ${late ? 'ci mette troppo, forse c\'è un ciclo che non finisce' : (/Error: (.*)/.exec(err) || [0, 'si è fermato'])[1]}`); } end(); });
  })));
  console.log(`${files.length - bad} cervelli su ${files.length} sanno guidare`); process.exit(bad ? 1 : 0);
}
