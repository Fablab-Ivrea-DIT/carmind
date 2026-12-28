// Tries the game in browsers other than Chrome: write code, train, drive, race. Talks to the browser's own driver, no library.
// usage: node prototype/browsers.mjs firefox geckodriver     or: safari safaridriver     or: MicrosoftEdge msedgedriver
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { relay } from '../tools/relay.mjs';

const [, , browser = 'firefox', driver = 'geckodriver'] = process.argv, here = fileURLToPath(new URL('.', import.meta.url)), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml' };
const site = createServer((q, r) => { const f = q.url === '/' ? 'index.html' : q.url.slice(1); if (!/^[a-z-]+\.(html|js|svg)$/.test(f)) { r.writeHead(404); return r.end(); } try { const body = readFileSync(here + f); r.writeHead(200, { 'content-type': TYPES[f.split('.')[1]] }); r.end(body); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => site.listen(0, '127.0.0.1', r));
const port = 4500 + process.pid % 400, p = spawn(driver, browser === 'safari' ? ['-p', port] : ['--port=' + port], { stdio: 'ignore' }), base = `http://127.0.0.1:${port}`;
let failed = 0, session = ''; const ok = (name, pass, extra = '') => { if (!pass) failed++; console.log(pass ? 'ok  ' : 'FAIL', name, extra); };
const ask = async (method, path, body) => { const r = await (await fetch(base + path, { method, body: body && JSON.stringify(body), headers: body && { 'content-type': 'application/json' } })).json(); if (r.value && r.value.error) throw new Error(`${r.value.error}: ${r.value.message}`); return r.value; };
const picture = async () => Buffer.from(await ask('GET', session + '/screenshot'), 'base64');
function colours(png) { // how many different ones are in a picture of the screen
  let at = 8, w = 0, h = 0, deep = 1, each = 4; const parts = []; while (at < png.length) { const n = png.readUInt32BE(at), kind = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + n); if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); deep = body[8] / 8; each = (body[9] === 2 ? 3 : 4) * deep; } if (kind === 'IDAT') parts.push(body); at += n + 12; }
  const d = inflateSync(Buffer.concat(parts)), row = w * each, seen = new Set(); let up = Buffer.alloc(row);
  for (let y = 0; y < h; y++) { const how = d[y * (row + 1)], now = d.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)); for (let k = 0; k < row; k++) { const a = k < each ? 0 : now[k - each], b = up[k], c = k < each ? 0 : up[k - each], p = a + b - c, A = Math.abs(p - a), B = Math.abs(p - b), C = Math.abs(p - c); now[k] += [0, a, b, a + b >> 1, A <= B && A <= C ? a : B <= C ? b : c][how]; } for (let k = 0; k < row; k += each * 7) seen.add(now[k] >> 4 << 8 | now[k + deep] >> 4 << 4 | now[k + 2 * deep] >> 4); up = now; }
  return seen.size;
}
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
  await click('[data-menu=fresh]'); ok('the first screen starts a new model', await js(`!MENU.on && S.page === 'missions'`));
  await js(`document.querySelector('#panel').style.visibility = 'hidden'; 0`); await wait(500); const first = await picture(), drawn = colours(first); mkdirSync(here + 'shots', { recursive: true }); writeFileSync(`${here}shots/browser-${browser}-first.png`, first); ok('the page is drawn', drawn > 20, `${drawn} colours`); await js(`document.querySelector('#panel').style.visibility = ''; 0`); // only the track is left on the screen
  ok('a newcomer sees the missions', await js(`document.querySelectorAll('.step').length === MISSIONS.length && !!document.querySelector('.step.now details')`)); await click('.step.now summary'); ok('and can open the explanation', await js(`document.querySelector('.step.now details').open`));
  await click('#go'); await until('training starts with a click', `S.mode === 'train' && next`, 8000); await click('[data-set=speed][data-val="1000"]'); await until('the brain learns', 'S.info.updates > 5', 30000);
  await click('[data-set=speed][data-val="1"]'); await js('window.frames1 = 0; { const t = performance.now(), f = () => { frames1++; if (performance.now() - t < 1000) requestAnimationFrame(f); }; f(); } 0'); await wait(1300); console.log('note frames per second', await js('frames1'));
  await click('#eye'); await until('first person works', 'eye', 4000); await click('#eye'); await click('#hud .fold'); ok('the numbers fold', await js('folded.hud')); await click('#hud .fold');
  await click('#go'); await click('[data-page=levels]'); await click('#next'); ok('the next step leads to the missions', await js(`S.page === 'missions'`)); await click('[data-page=code]'); await js(`insert('// ciao\\n'); 0`); ok('the editor takes text', await js(`S.files.map_inputs.includes('// ciao')`)); await click('#drive'); await until('driving works', `S.mode === 'drive' && S.hand`, 8000);
  await js(`dispatchEvent(new Event('blur')); keyState.arrowup = 1; steerKeys(); 0`); await until('the car moves', 'S.hand.speed > 3', 6000); await click('#drive');
  await click('[data-page=levels]'); await js(`setTracks(['ivrea-officine']); 0`); await wait(1200); ok('the town is drawn', await js('scene.city && broken.length === 0')); await js(`setTracks(['streif']); 0`); await wait(1200); ok('the mountain is drawn', await js('scene.city && broken.length === 0')); await click('[data-page=race]'); await js(`S.guests = CATALOG.brains.map(b => b.id); S.raceOn = 'circle'; race(); 0`);
  await until('a race works', `S.mode === 'race' && S.results.length === CATALOG.brains.length + 1 && S.results.filter(r => r.time).length >= 1`, 20000); await js('board(); 0'); await until('the leaderboard works', 'S.board && S.board.filter(r => !r.fault).length > CATALOG.brains.length', 60000);
  // the line of the tournaments: an organizer and a player find each other through a relay on this computer, and talk directly
  const mail = await relay(0, '127.0.0.1'); await js(`WHERE.code = 'PROVA123'; WHERE.relay = 'ws://127.0.0.1:${mail.port}/mqtt'; window.heard = []; { const a = talk('host', d => { if (d.t === 'data') a.say({ back:d.data.hi.length }, d.from); }), b = talk('guest', d => { heard.push(d); if (d.t === 'in') b.say({ hi:'x'.repeat(2e5) }, 'host'); }); } 0`); await until('two pages of a tournament can talk', `heard.some(d => d.t === 'data' && d.data.back === 2e5)`, 40000); mail.close();
  const bad = await js('broken.join(" | ")'); ok('no page errors', !bad, bad); mkdirSync(here + 'shots', { recursive: true }); writeFileSync(`${here}shots/browser-${browser}.png`, Buffer.from(await ask('GET', session + '/screenshot'), 'base64'));
} catch (e) { ok('the browser can be used', false, e.message); } finally { if (session) await ask('DELETE', session).catch(() => {}); p.kill(); site.close(); }
process.exit(failed ? 1 : 0);
