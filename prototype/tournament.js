// Tournaments: the limits, the line between browsers, and the page of whoever takes part. The organizer's page is in show.js.
// A tournament is a link. Whoever opens it writes to the organizer's browser, which keeps the rules, the clock and everybody's brain.
//   #gara=CODE  take part      #regia=CODE  the organizer      #guarda=CODE  only watch      CODE@host:port  use your own MQTT relay
const WHERE = (() => { const m = /^#(gara|regia|guarda)=([\w-]{4,24})(?:@([\w.:-]+))?$/.exec(location.hash); if (!m) return { role:'', space:'' };
  const code = m[2].toUpperCase().replace(/[^A-Z0-9]/g, ''), near = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(m[3] || ''); // a relay in the same building has no certificate
  return { role:{ gara:'player', regia:'host', guarda:'viewer' }[m[1]], code, at:m[3] ? '@' + m[3] : '', relay:m[3] ? `${near ? 'ws' : 'wss'}://${m[3]}/mqtt` : '', space:`${m[1]}.${code}.` }; })();
const linkTo = (word, code, at = WHERE.at || '') => `${location.href.split('#')[0]}#${word}=${code}${at}`, showCode4 = c => c.replace(/(.{4})(?=.)/g, '$1-');
addEventListener('hashchange', () => location.reload());

// ---------- limits: for a tournament, or for yourself. The engine refuses a brain that is too big, the Worker stops at the others
const LIMITS = { updates:['Aggiornamenti', 100000, 'dopo tanti aggiornamenti il cervello smette di imparare'], laps:['Giri finiti', 100000, 'si ferma dopo tanti giri completi, tra tutte le macchine'], layers:['Strati', 4, 'quanti strati può avere la rete'], neurons:['Neuroni per strato', 64, 'quanto può essere largo uno strato'], inputs:['Ingressi', 64, 'quanti numeri può dare map_inputs'] };
const cleanLimits = l => Object.fromEntries(Object.entries(LIMITS).map(([k, [, max]]) => [k, Math.max(1, Math.min(max, Math.floor(+(l || {})[k] || 0) || max))]).filter(([k, v]) => (l || {})[k] > 0 && (v < LIMITS[k][1] || k === 'updates' || k === 'laps')));
const limitFields = (what, l) => `<div class="limits">${Object.entries(LIMITS).map(([k, [name, max, why]]) => `<label title="${why}"><span>${name}</span><input type="number" inputmode="numeric" min="1" max="${max}" data-limit="${what}.${k}" value="${l[k] || ''}" placeholder="senza limite"></label>`).join('')}</div>`;
const updatesWords = n => n === 1 ? '1 aggiornamento' : `${n} aggiornamenti`;
const limitWords = l => { const w = [l.updates && updatesWords(l.updates), l.laps && `${l.laps} giri finiti`, l.layers && (l.layers === 1 ? '1 strato' : `${l.layers} strati`), l.neurons && `${l.neurons} neuroni per strato`, l.inputs && `${l.inputs} ingressi`].filter(Boolean); return w.length ? 'Al massimo ' + w.join(', ') : 'Nessun limite'; };
const reached = (l, a) => a && l.updates && a.updates >= l.updates ? updatesWords(l.updates) : a && l.laps && a.laps >= l.laps ? `${l.laps} giri` : ''; // why training is over, or ''
const breaks = (l, b) => b.layers.length > (l.layers || 4) || b.layers.some(n => n > (l.neurons || 64)) || b.inputs > (l.inputs || 64) || b.about.updates > (l.updates || Infinity);

// ---------- the rules, as they travel from the organizer. Nothing that arrives is taken for granted
const cleanRules = r => { const known = id => LEVELS.some(l => l.id === id); return { title:String(r.title || 'Gara').slice(0, 40), minutes:Math.max(1, Math.min(10080, +r.minutes || 30)), limits:cleanLimits(r.limits), tracks:inOrder((r.tracks || []).filter(known)), final:known(r.final) ? r.final : '', secret:!!r.secret, enter:r.enter === 'any' ? 'any' : 'new', method:r.method === 'same' ? 'same' : 'own', repeat:Math.max(1, Math.min(5000, Math.floor(+r.repeat || 60))) }; };
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), two = n => String(n).padStart(2, '0'); return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`; };
const spent = s => s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min`;
const rulesList = (r, final = r.final) => `<ul class="rules"><li><b>${limitWords(r.limits)}</b></li><li>Ci si allena su: ${r.tracks.map(id => level(id).name).join(', ') || 'nessuna pista'}</li><li>Finale: ${final ? level(final).name : 'una pista segreta'}</li><li>${r.enter === 'any' ? 'Puoi portare un modello che hai già' : 'Si parte da un cervello nuovo'}</li><li>${r.method === 'same' ? `Vince il codice migliore: alla fine ogni cervello riparte da zero e fa ${r.repeat} aggiornamenti sul computer di chi organizza, uguali per tutti` : 'Vince il cervello che hai allenato tu'}</li></ul>`;

// ---------- the line: link.html is the only page that may use the network, and it never sees a player's code
function talk(role, hear) {
  const f = document.createElement('iframe'), say = m => f.contentWindow && f.contentWindow.postMessage(m, '*'); f.hidden = true; f.src = 'link.html';
  addEventListener('message', ({ source, data:d }) => { if (source !== f.contentWindow || !d) return; if (d.t === 'ready') say({ t:'open', role, code:WHERE.code, relay:WHERE.relay }); else hear(d); });
  document.body.append(f); return { say:(data, to) => say({ t:'send', to, data }), drop:to => say({ t:'close', to }) };
}

// ---------- taking part
const T = { on:false, relays:-1, rules:null, phase:'', end:0, list:[], you:0, joined:false, given:false, sentAt:0, want:false, note:'' };
const player = () => WHERE.role === 'player', running = () => T.phase === 'open' && Date.now() < T.end, may = () => !player() || T.joined && running() && !T.given; // may this page train and drive?
const allowed = () => player() && T.rules ? T.rules.tracks : LEVELS.map(l => l.id);
function startPlayer() {
  T.key = store.get('key') || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); store.set('key', T.key); const old = store.get('gara'); // the rules stay here, so you can go on without the organizer
  if (old) { Object.assign(T, old, { rules:cleanRules(old.rules) }); S.limits = T.rules.limits; S.tracks = inOrder(S.tracks.filter(id => T.rules.tracks.includes(id))); if (!S.tracks.length) S.tracks = T.rules.tracks.slice(0, 1); S.watch = S.tracks[0]; }
  S.page = 'tournament'; T.line = talk('guest', hearHost); setInterval(tickPlayer, 500);
}
const keep = () => store.set('gara', { rules:T.rules, phase:T.phase, end:T.end, joined:T.joined, given:T.given, you:T.you, seal:T.seal });
const hello = (join = T.joined) => T.line.say({ t:'hello', role:WHERE.role, key:T.key, name:S.nick, join }, 'host');
const about = () => [T.on, T.relays > 0, !!T.rules, T.phase, T.joined, T.given, T.note].join(); // when this changes, the page changes
function hearHost(d) {
  const was = about(); if (d.t === 'relays') T.relays = d.n; if (d.t === 'out') T.on = false; if (d.t === 'in') { T.on = true; hello(); }
  if (d.t === 'data') { const m = d.data;
    if (m.t === 'rules') { T.rules = cleanRules(m.rules); S.limits = T.rules.limits; setClock(m); if (Number.isInteger(m.you)) { T.you = m.you; T.seal = String(m.seal); T.joined = T.want = true; T.note = ''; remember('gara', T.rules.title); } worker.postMessage({ t:'limits', limits:S.limits }); if (!S.tracks.every(id => allowed().includes(id))) setTracks(allowed().slice(0, 1)); }
    if (m.t === 'state') { setClock(m); T.list = Array.isArray(m.list) ? m.list : []; }
    if (m.t === 'given') { T.given = !!m.yes; if (T.given && S.mode !== 'idle') setMode('idle'); } if (m.t === 'no') { T.joined = false; T.note = String(m.why); }
    if (m.t === 'final') { T.phase = 'over'; T.rules = cleanRules(m.rules); keep(); render(); return openShow(m); } }
  if (was !== about()) { keep(); render(); } else if (S.page === 'tournament') patch($('#body'), garaPanel());
}
function setClock(m) { T.phase = ['wait', 'open', 'closing', 'final', 'over'].includes(m.phase) ? m.phase : T.phase; T.end = Date.now() + (+m.left || 0); }
function brainOut(b, last) { // the organizer always has your newest brain. With "same training for everybody" it needs the code too
  if (!T.joined || !b || !T.on) return; const files = S.live || store.get('live') || S.files; T.want = false; // "live" is the code this brain was trained with, not what is being typed now
 T.sentAt = Date.now(); T.line.say({ t:'brain', text:core.toBrain(S.nick, files, b), files:T.rules.method === 'same' ? files : undefined, last }, 'host');
}
const newest = () => S.live ? new Promise(r => { const id = ++askId; asks[id] = r; worker.postMessage({ t:'save', id }); }) : Promise.resolve(brain); // the brain as it is now, without loading code that is still being written
let ended = false;
function tickPlayer() {
  if (T.want && brain && Date.now() - T.sentAt > 3000 && (running() || T.phase === 'closing')) brainOut(brain, ended);
  if (T.joined && !ended && (T.phase === 'closing' || T.phase === 'open' && Date.now() >= T.end)) { ended = true; if (S.mode !== 'idle') setMode('idle'); newest().then(b => { T.want = true; brainOut(b || brain, true); }); render(); } // time is up: whatever the brain knows now is what will race
}
async function handIn(yes) { if (yes) { const b = await newest(); if (S.mode !== 'idle') setMode('idle'); brainOut(b); } T.line.say({ t:'give', yes }, 'host'); }

// A file to go on later, or on another computer. It is sealed with a word only this tournament knows, so a brain trained elsewhere can't come in.
// The page runs on the player's own computer, so this stops the curious, not somebody who is determined
const sealKey = async () => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(T.seal + WHERE.code)), 'AES-GCM', false, ['encrypt', 'decrypt']);
const b64 = bytes => { let s = ''; for (const x of new Uint8Array(bytes)) s += String.fromCharCode(x); return btoa(s); }, un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function saveSealed() { const b = await newest(), iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, await sealKey(), new TextEncoder().encode(JSON.stringify({ key:T.key, name:S.nick, files:S.files, brain:b }))); download(`${slug(S.nick)}.gara`, JSON.stringify({ carmind:'gara', code:WHERE.code, iv:b64(iv), data:b64(data) })); }
async function openSealed(f) {
  try { const d = JSON.parse(await f.text()); if (d.carmind !== 'gara' || d.code !== WHERE.code) throw 0; const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:un64(d.iv) }, await sealKey(), un64(d.data)))); T.key = o.key; store.set('key', T.key); S.nick = String(o.name).slice(0, 24); store.set('nick', S.nick); T.note = 'Modello riaperto.'; useModel(o.files, o.brain); S.page = 'tournament'; hello(true); T.want = true; }
  catch { T.note = 'Questo file non viene da questa gara: qui si riaprono solo i modelli salvati da questa pagina.'; } render();
}

// ---------- what a participant sees
const PHASES = { wait:'Si parte tra poco', open:'Si allena', closing:'Tempo scaduto', final:'Finale in corso', over:'Gara finita' };
const lineWords = () => T.on ? '<span class="good">Collegato a chi organizza</span>' : T.relays > 0 ? 'Cerco chi organizza: la sua pagina deve essere aperta.' : 'Mi collego...';
function garaPanel() {
  const r = T.rules, me = T.list.find(p => p.n === T.you); if (!r) return `<h2>Gara ${showCode4(WHERE.code)}</h2><p>${lineWords()}</p><p>Se non succede niente per un minuto, controlla il codice. Alcune reti (uffici, certi telefoni) non lasciano parlare due computer tra loro: prova con un altro Wi-Fi.</p>`;
  const top = `<h2>${esc(r.title)}</h2><p>${lineWords()}</p>${T.note ? `<p class="warn">${esc(T.note)}</p>` : ''}`;
  if (!T.joined) return `${top}${rulesList(r)}${T.phase === 'wait' || T.phase === 'open' ? `<div class="row"><span>Il tuo nome</span><input class="grow" id="nick" value="${esc(S.nick)}" maxlength="24"><button class="yes" data-do="join" ${T.on ? '' : 'disabled'}>Partecipa</button></div><p style="margin-top:10px">${r.method === 'same' ? 'Chi organizza riceve il tuo cervello e il tuo codice, perché alla fine deve rifare l\'allenamento.' : 'Chi organizza riceve il tuo cervello mentre impara. I tuoi punti e la tua formula per imparare restano qui.'}</p>` : '<p>Le iscrizioni sono chiuse.</p>'}`;
  const table = T.list.length ? `<h3>Classifica</h3><table>${T.list.map((p, k) => `<tr class="${p.n === T.you ? 'good' : ''}"><td>${k + 1}</td><td><i class="dot" style="background:${tone(p.n)}"></i>${esc(p.name)}</td><td>${scoreWords(p)}</td><td>${p.given ? 'consegnato' : `${+p.updates || 0} agg.`}</td></tr>`).join('')}</table>` : '';
  if (T.phase === 'wait') return `${top}<p><b class="good">Sei dentro, ${esc(S.nick)}.</b> Il via lo dà chi organizza: intanto leggi le regole.</p>${rulesList(r)}${table}`;
  if (T.phase === 'open') return `${top}<p>${T.given ? '<b class="good">Hai consegnato.</b> Se cambi idea puoi riprendere finché c\'è tempo.' : 'Scrivi le funzioni in <b>Codice</b>, scegli dove allenarti in <b>Piste</b> e premi <b>Allena</b>. Il tuo cervello arriva da solo a chi organizza: non devi mandare niente.'}</p>${rulesList(r)}
    <p><button class="${T.given ? '' : 'yes'}" data-do="${T.given ? 'takeback' : 'handin'}" ${T.on && brain ? '' : 'disabled'}>${T.given ? 'Riprendi il modello' : 'Ho finito: consegna'}</button> ${T.given ? '' : `<button data-do="sealed">Salva per dopo</button> <label class="file">Riapri<input type="file" id="unseal" accept=".gara"></label>${r.enter === 'any' ? ' <button data-do="bring">Porta un tuo modello</button>' : ''}`}</p>${table}`;
  return `${top}<p>${T.phase === 'over' ? 'La gara è finita. Il modello è tuo: puoi continuare a lavorarci.' : 'Nessuno può più cambiare niente. Tra poco qui parte la finale.'}</p>${me ? `<p>Il tuo modello: ${updatesWords(+me.updates || 0)}.</p>` : ''}<p><button class="yes" data-do="mine">Tieni il mio modello</button> <button data-do="project">Scarica il progetto</button> ${T.phase === 'over' && SHOW.final ? '<button data-do="replay">Guarda la finale</button>' : ''}</p>${table}`;
}
const scoreWords = p => p.fault ? esc(p.fault) : p.time ? `${(+p.time).toFixed(2)} s` : p.gates ? `porta ${+p.gates}` : '-';
// The strip above the buttons: how much is left, of time and of training
function paper() {
  const b = $('#limits'), l = S.limits || {}, i = S.info; if (!b) return; const bar = (words, u) => `<span>${words}</span><div class="bar"><i class="${u >= 1 ? 'full' : ''}" style="width:${Math.min(100, u * 100).toFixed(1)}%"></i></div>`, parts = [];
  if (player() && T.joined && T.phase === 'open') parts.push(`<div><b>Tempo: ${clock(T.end - Date.now())}</b>${T.on ? '' : ' <span class="warn">Non collegato: puoi andare avanti lo stesso</span>'}</div>`); if (player() && T.joined && T.phase !== 'open') parts.push(`<b>${PHASES[T.phase] || ''}</b>`);
  if (!player() || T.joined) { if (l.updates) parts.push(bar(`Aggiornamenti: ${i ? i.updates : 0} di ${l.updates}`, (i ? i.updates : 0) / l.updates)); if (l.laps) parts.push(bar(`Giri finiti: ${i ? i.laps : 0} di ${l.laps}`, (i ? i.laps : 0) / l.laps)); }
  const html = parts.join(''); if (html !== paper.old) { paper.old = html; b.hidden = !html; patch(b, html); }
}
