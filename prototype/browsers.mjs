// Tries the game in browsers other than Chrome: write code, train, drive, race. Talks to the browser's own driver, no library.
// usage: node prototype/browsers.mjs firefox geckodriver     or: safari safaridriver     or: MicrosoftEdge msedgedriver
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [, , browser = 'firefox', driver = 'geckodriver'] = process.argv, here = fileURLToPath(new URL('.', import.meta.url)), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml' };
const site = createServer((q, r) => { const f = q.url === '/' ? 'index.html' : q.url.slice(1); if (!/^[a-z-]+\.(html|js|svg)$/.test(f)) { r.writeHead(404); return r.end(); } try { const body = readFileSync(here + f); r.writeHead(200, { 'content-type': TYPES[f.split('.')[1]] }); r.end(body); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => site.listen(0, '127.0.0.1', r));
const port = 4500 + process.pid % 400, p = spawn(driver, browser === 'safari' ? ['-p', port] : ['--port=' + port], { stdio: 'ignore' }), base = `http://127.0.0.1:${port}`;
let failed = 0, session = ''; const ok = (name, pass, extra = '') => { if (!pass) failed++; console.log(pass ? 'ok  ' : 'FAIL', name, extra); };
const ask = async (method, path, body) => { const r = await (await fetch(base + path, { method, body: body && JSON.stringify(body), headers: body && { 'content-type': 'application/json' } })).json(); if (r.value && r.value.error) throw new Error(`${r.value.error}: ${r.value.message}`); return r.value; };
try {
  for (let k = 0; ; k++) try { await fetch(base + '/status'); break; } catch (e) { if (k > 50) throw new Error(driver + ' did not start'); await wait(200); }
  const options = { firefox: { 'moz:firefoxOptions': { args: ['-headless'] } }, MicrosoftEdge: { 'ms:edgeOptions': { args: ['--headless=new'] } } }[browser] || {};
  const s = await ask('POST', '/session', { capabilities: { alwaysMatch: { browserName: browser, ...options } } }); session = '/session/' + s.sessionId; console.log(s.capabilities.browserName, s.capabilities.browserVersion);
  await ask('POST', session + '/window/rect', { width: 1440, height: 900 }).catch(() => {}); await ask('POST', session + '/url', { url: `http://127.0.0.1:${site.address().port}/` }); await wait(1000);
  // The driver can't see the page's own names. A script added to the page can, and leaves its answer in the page
  const js = async code => { const r = await ask('POST', session + '/execute/sync', { script: `const s = document.createElement('script'); s.textContent = arguments[0]; document.body.append(s); s.remove(); return document.documentElement.dataset.answer;`, args: [`try { document.documentElement.dataset.answer = JSON.stringify([(0, eval)(${JSON.stringify(code)})]); } catch (e) { document.documentElement.dataset.answer = JSON.stringify({ error: String(e) }); }`] }); const a = JSON.parse(r); if (a.error) throw new Error(a.error + ' in ' + code); return a[0]; };
  const click = async css => { const e = await ask('POST', session + '/element', { using: 'css selector', value: css }); await ask('POST', `${session}/element/${Object.values(e)[0]}/click`, {}); await wait(250); };
  const until = async (name, code, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await js(`!!(${code})`)) return ok(name, true); await wait(250); } ok(name, false, await js('JSON.stringify([S.mode, S.error, S.notice])')); };
  await js(`window.broken = []; addEventListener('error', e => broken.push(e.message)); addEventListener('unhandledrejection', e => broken.push(String(e.reason))); 0`);
  ok('the page is drawn', await js(`(() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 800; c.height = 500; draw(carsNow(0)); x.drawImage(cv, 0, 0, 800, 500); const d = x.getImageData(0, 0, 800, 500).data, seen = new Set(); for (let k = 0; k < d.length; k += 404) seen.add(d[k] << 16 | d[k + 1] << 8 | d[k + 2]); return seen.size > 5; })()`));
  ok('a newcomer sees the missions', await js(`document.querySelectorAll('.step').length === MISSIONS.length && !!document.querySelector('.step.now details')`)); await click('.step.now summary'); ok('and can open the explanation', await js(`document.querySelector('.step.now details').open`));
  await click('#go'); await until('training starts with a click', `S.mode === 'train' && next`, 8000); await click('[data-set=speed][data-val="1000"]'); await until('the brain learns', 'S.info.updates > 5', 30000);
  await click('[data-set=speed][data-val="1"]'); await js('window.frames1 = 0; { const t = performance.now(), f = () => { frames1++; if (performance.now() - t < 1000) requestAnimationFrame(f); }; f(); } 0'); await wait(1300); console.log('note frames per second', await js('frames1'));
  await click('#eye'); await until('first person works', 'eye', 4000); await click('#eye'); await click('#hud .fold'); ok('the numbers fold', await js('folded.hud')); await click('#hud .fold');
  await click('#go'); await click('[data-page=levels]'); await click('#next'); ok('the next step leads to the missions', await js(`S.page === 'missions'`)); await click('[data-page=code]'); await js(`insert('// ciao\\n'); 0`); ok('the editor takes text', await js(`S.files.map_inputs.includes('// ciao')`)); await click('#drive'); await until('driving works', `S.mode === 'drive' && S.hand`, 8000);
  await js(`dispatchEvent(new Event('blur')); keyState.arrowup = 1; steerKeys(); 0`); await until('the car moves', 'S.hand.speed > 3', 6000); await click('#drive');
  await click('[data-page=levels]'); await js(`setTracks(['ivrea-officine']); 0`); await wait(1200); ok('the town is drawn', await js('scene.city && broken.length === 0')); await js(`setTracks(['streif']); 0`); await wait(1200); ok('the mountain is drawn', await js('scene.city && broken.length === 0')); await click('[data-page=race]'); await js(`S.guests = CATALOG.brains.map(b => b.id); S.raceOn = 'circle'; race(); 0`);
  await until('a race works', `S.mode === 'race' && S.results.length === CATALOG.brains.length + 1 && S.results.filter(r => r.time).length >= 1`, 20000); await js('board(); 0'); await until('the leaderboard works', 'S.board && S.board.filter(r => !r.fault).length > CATALOG.brains.length', 60000);
  const bad = await js('broken.join(" | ")'); ok('no page errors', !bad, bad); mkdirSync(here + 'shots', { recursive: true }); writeFileSync(`${here}shots/browser-${browser}.png`, Buffer.from(await ask('GET', session + '/screenshot'), 'base64'));
} catch (e) { ok('the browser can be used', false, e.message); } finally { if (session) await ask('DELETE', session).catch(() => {}); p.kill(); site.close(); }
process.exit(failed ? 1 : 0);
