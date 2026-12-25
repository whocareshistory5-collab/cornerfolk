{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('cornerfolk.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cornerfolk.' + k, JSON.stringify(v)); } catch {} },
};
/* ---------- Settings, kept on this device ---------- */
const P = { look: 'plum', colours: 'bright', size: 'normal', faces: true, motion: true, sound: store.get('sound', true), volume: 70, buzz: true, dots: true, speed: 'normal', ...store.get('settings', {}) };
const LOOKS_LIKE = { // page colours, then the board
  plum: { bg: '#2b1836', lift: '#3d264b', line: '#5b4169', ink: '#fff7ee', soft: '#d3bfdc', go: '#8df2cd', goink: '#12352b', bad: '#ffb3a8', board: '#efe6f4', cell: '#e0d2e9', edge: '#24122e' },
  day: { bg: '#f6eff9', lift: '#e3d5ec', line: '#b79fc6', ink: '#2b1836', soft: '#614c74', go: '#157a5a', goink: '#ffffff', bad: '#b3261e', board: '#fffdfb', cell: '#eae0ef', edge: '#24122e' },
  black: { bg: '#000000', lift: '#26222b', line: '#5d5566', ink: '#ffffff', soft: '#cfc7d6', go: '#8df2cd', goink: '#0b2b21', bad: '#ffb3a8', board: '#1b181f', cell: '#2e2935', edge: '#ffffff' },
};
const PAINT = {
  bright: [['#3f7bff', '#ffc21f', '#f4503f', '#22b06b'], ['#1f4fc4', '#d18c00', '#b52a1f', '#0f7a45']],
  clear: [['#0a78c2', '#f2e23a', '#e0620d', '#5fd0b5'], ['#07507f', '#b5a60f', '#96400a', '#2e8f78']], // easier to tell apart with colour blindness
};
let LOOK, HEX, DARK;
function applyLook() {
  LOOK = LOOKS_LIKE[P.look] || LOOKS_LIKE.plum; [HEX, DARK] = PAINT[P.colours] || PAINT.bright;
  const r = document.documentElement.style; for (const k of ['bg', 'lift', 'line', 'ink', 'soft', 'go', 'goink', 'bad']) r.setProperty('--' + k, LOOK[k]);
  HEX.forEach((c, i) => r.setProperty('--c' + i, c)); r.colorScheme = P.look === 'day' ? 'light' : 'dark';
  document.querySelector('meta[name=theme-color]').content = LOOK.bg;
}
applyLook();
// How much to enlarge: phones in "Desktop site" mode claim to be about 980 wide, and tablets held upright have room to spare.
let K = 1;
function scaleUp() {
  const w = innerWidth, tall = innerHeight > w, small = Math.min(window.screen.width, window.screen.height), side = tall ? small : Math.max(window.screen.width, window.screen.height);
  K = 1;
  if (matchMedia('(pointer:coarse)').matches && w >= 700) {
    if (small < 600 && w > side * 1.3) K = w / side;
    else if (tall) K = /Linux x86_64|X11/.test(navigator.userAgent) ? w / 430 : w / 600;
  }
  if (K === 1 && !tall) K = Math.min(w / 1240, innerHeight / 720); // big monitors: grow everything to fill the window
  K = Math.max(1, Math.min(3, K)) * (P.size === 'large' ? 1.12 : 1);
  document.documentElement.classList.toggle('big', K > 1); document.documentElement.style.setProperty('--k', K);
}
scaleUp(); addEventListener('resize', () => { scaleUp(); fit(); });
const calm = () => !P.motion || matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- Drawing ---------- */
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
// Each piece is one creature. The eyes differ by colour, so colour is never the only clue.
function creature(g, cells, c, s, look = 0) {
  const has = new Set(cells.map(q => q[0] + ',' + q[1])), i = s * .05, d = s - 2 * i;
  const body = off => { for (const [x, y] of cells) {
    const X = x * s + i, Y = y * s + i + off, R = has.has(x + 1 + ',' + y), D = has.has(x + ',' + (y + 1));
    rr(g, X, Y, d, d, s * .24);
    if (R) g.fillRect(X + d / 2, Y, s, d);
    if (D) g.fillRect(X, Y + d / 2, d, s);
    if (R && D && has.has(x + 1 + ',' + (y + 1))) g.fillRect(X + d / 2, Y + d / 2, s, s);
  } };
  g.fillStyle = DARK[c]; body(s * .05); g.fillStyle = HEX[c]; body(-s * .03);
  if (!P.faces) { marks(g, cells, c, s); return; }
  const cx = cells.reduce((t, q) => t + q[0], 0) / cells.length;
  const head = [...cells].sort((a, b) => a[1] - b[1] || Math.abs(a[0] - cx) - Math.abs(b[0] - cx))[0];
  const hx = (head[0] + .5) * s, hy = (head[1] + .45) * s;
  const eye = (x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#24122e'; g.beginPath(); g.arc(x + look * r * .35, y + r * .12, r * .55, 0, 7); g.fill(); };
  if (c === 0) { eye(hx - s * .17, hy, s * .14); eye(hx + s * .17, hy, s * .14); }
  if (c === 1) eye(hx, hy, s * .23);
  if (c === 2) { eye(hx - s * .17, hy + s * .03, s * .14); eye(hx + s * .17, hy + s * .03, s * .14); g.strokeStyle = '#24122e'; g.lineWidth = Math.max(1, s * .07); g.lineCap = 'round'; g.beginPath(); g.moveTo(hx - s * .31, hy - s * .2); g.lineTo(hx - s * .07, hy - s * .09); g.moveTo(hx + s * .31, hy - s * .2); g.lineTo(hx + s * .07, hy - s * .09); g.stroke(); }
  if (c === 3) { eye(hx - s * .24, hy + s * .05, s * .11); eye(hx, hy - s * .06, s * .11); eye(hx + s * .24, hy + s * .05, s * .11); }
}
// With faces off, a small shape on each square still tells the colours apart.
function marks(g, cells, c, s) {
  g.fillStyle = '#ffffffb8'; const r = s * .15;
  for (const [x, y] of cells) { const X = (x + .5) * s, Y = (y + .47) * s; g.beginPath();
    if (c === 0) g.arc(X, Y, r, 0, 7); else if (c === 1) g.rect(X - r * .9, Y - r * .9, r * 1.8, r * 1.8); else if (c === 2) { g.moveTo(X, Y - r * 1.2); g.lineTo(X + r * 1.2, Y + r); g.lineTo(X - r * 1.2, Y + r); } else { g.moveTo(X, Y - r * 1.4); g.lineTo(X + r * 1.4, Y); g.lineTo(X, Y + r * 1.4); g.lineTo(X - r * 1.4, Y); }
    g.fill(); }
}
function size(cv, w, h) { const r = Math.min(3, (devicePixelRatio || 1) * K); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * r); cv.height = Math.round(h * r); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); return g; }
const cellsOf = m => ORI[m.p][m.o].cells.map(q => [q[0] + m.x, q[1] + m.y]);
function ground(g, W, s, n = N) {
  g.clearRect(0, 0, W, W); g.fillStyle = LOOK.board; rr(g, 0, 0, W, W, s * .3);
  g.fillStyle = LOOK.cell; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) rr(g, x * s + s * .07, y * s + s * .07, s * .86, s * .86, s * .2);
}

/* ---------- Sound ---------- */
let ac; const buzz = n => { if (P.buzz) try { navigator.vibrate?.(n); } catch {} };
function blip(f, len = .09, type = 'triangle') {
  if (!P.sound || !P.volume) return; const loud = .17 * (P.volume / 100) ** 1.5;
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + len); v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len); } catch {}
}

/* ---------- Session: one log, either local or online ---------- */
let S = null, log = [], me = 'me', mode = null, room = null, lastSeen = 0, busy = false, viewC = null, sel = null, ghost = null, ended = false;
function rebuild() { S = newGame(); for (const e of log) reduce(S, e); }
function act(a) {
  if (mode === 'local') { const e = { by: 'me', at: Date.now(), a }; if (reduce(S, e)) { log.push(e); store.set('save', S.phase === 'play' ? log : null); changed(a); } return; }
  if (busy) return; busy = true; if (S.phase === 'play') draw();
  const free = () => { busy = false; if (S && S.phase === 'play') draw(); }, game = S, ply = S.ply;
  net.send(room, a).then(() => { // a move stays locked until it comes back from the room
    if (a.t === 'move' && S === game && S.ply === ply) setTimeout(() => { if (busy && S === game && S.ply === ply) free(); }, 4000); else free();
  }, e => { busy = false; netFail(e); });
}
function netFail(e) { const t = e && e.message ? e.message : 'Can’t reach the room right now. Try again.'; for (const id of ['netErr', 'lobErr']) $(id).textContent = t; note = t; if (S && S.phase === 'play') draw(); }
let note = '';
// Online: take the full log as it now stands and replay whatever is new.
function receive(full) {
  if (mode !== 'online') return;
  const fresh = !S || full.length < log.length || log.some((e, i) => e.by !== full[i].by || e.at !== full[i].at), from = fresh ? 0 : log.length;
  if (fresh) S = newGame();
  let a = null;
  for (let i = from; i < full.length; i++) if (reduce(S, full[i])) { a = full[i].a; lastSeen = Date.now(); }
  log = full.slice();
  $('netErr').textContent = $('lobErr').textContent = '';
  if (S.phase === 'none') return;
  if (S.phase === 'lobby') { show('lobby'); drawLobby(); return; }
  if (a || fresh) changed(a || {});
}
function changed(a) {
  if (a.t === 'move') { busy = false; const bot = isBot(S.seats[S.moves.at(-1).seat]); blip(bot ? 260 : 420); if (!bot) buzz(15); viewC = null; sel = null; ghost = null; }
  if (['again', 'new', 'start'].includes(a.t)) { ended = false; sel = null; viewC = null; $('end').open && $('end').close(); }
  note = '';
  show('game'); if (sel) autoSpot(); draw(); think();
  if (S.phase === 'over' && !ended) { ended = true; setTimeout(finish, calm() ? 0 : 700); }
}
const mySeat = () => S.seats.findIndex(s => s && s.kind === 'human' && s.id === me);
const myTurn = () => { if (!S || S.phase !== 'play') return false; const s = S.seats[seatOf(S)]; return !isBot(s) && s.id === me; };

/* ---------- Bots ---------- */
let worker, jobs = {}, jobId = 0, botTimer;
try { worker = new Worker('engine.js'); worker.onmessage = e => { jobs[e.data.id]?.(e.data.m); delete jobs[e.data.id]; }; worker.onerror = () => { worker = null; const w = jobs; jobs = {}; for (const k in w) w[k](undefined); }; } catch { worker = null; }
function ask(state, level, ms) {
  const here = () => botMove(state, level, Math.min(ms, 350));
  if (!worker) return Promise.resolve(here());
  return new Promise(r => { const id = ++jobId; jobs[id] = m => r(m === undefined ? here() : m); worker.postMessage({ id, S: state, level, ms }); });
}
function think() {
  clearTimeout(botTimer);
  if (!S || S.phase !== 'play') return;
  const s = S.seats[seatOf(S)];
  if (!isBot(s)) return;
  let wait = { slow: 1300, normal: 550, fast: 120 }[P.speed] ?? 550;
  if (mode === 'online') { // one player’s device runs the bots; the others step in if it goes quiet
    const line = S.seats.map((x, i) => x.kind === 'human' && !x.sub ? i : -1).filter(i => i >= 0), k = line.indexOf(mySeat());
    if (k < 0) return; wait += k * 6000;
  }
  const game = S, ply = S.ply;
  botTimer = setTimeout(async () => {
    const m = await ask(S, s.level || 'medium', 3500);
    if (S !== game || S.ply !== ply || S.phase !== 'play' || !m) return;
    if (busy) { think(); return; }
    act({ t: 'move', ply, ...m });
    if (mode === 'online') botTimer = setTimeout(think, 5000);
  }, wait);
}

/* ---------- Screens ---------- */
let screen = '';
function show(id) {
  if (screen === id) return; screen = id;
  for (const s of ['home', 'setup', 'online', 'lobby', 'game']) $(s).hidden = s !== id;
  $('back').hidden = id === 'home';
  $('where').textContent = id === 'home' || (id === 'game' && innerWidth / K < 480) ? '' : 'Cornerfolk';
  if (id === 'home') { $('resume').hidden = !store.get('save', null); demoStart(); } else demoStop();
  scrollTo(0, 0);
  if (id === 'game') fit();
}
function goHome() { clearTimeout(botTimer); net?.close(); mode = null; room = null; S = null; log = []; sel = null; $('end').open && $('end').close(); if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } show('home'); }
$('back').onclick = () => { if (mode === 'online' && S && S.phase === 'play' && mySeat() >= 0) $('quit').showModal(); else { if (mode === 'online' && S?.phase === 'lobby' && S.host !== me && mySeat() >= 0) net.send(room, { t: 'leave' }).catch(() => {}); goHome(); } };
$('stay').onclick = () => $('quit').close(); $('leave').onclick = () => { $('quit').close(); goHome(); };
$('help').onclick = () => { $('rules').showModal(); drawPairs(); $('rules').scrollTop = 0; }; $('rclose').onclick = () => $('rules').close();
function drawPairs() {
  for (const [id, b] of [['good', [[2, 2], [3, 2], [3, 3]]], ['bad', [[2, 1], [2, 2], [3, 2]]]]) { const cv = $(id), w = cv.parentNode.clientWidth, s = w / 5; const g = size(cv, w, w * .8); g.fillStyle = LOOK.board; rr(g, 0, 0, w, w * .8, 10); creature(g, [[0, 0], [1, 0], [1, 1]].map(q => q), 0, s); creature(g, b, 0, s, -1); }
}
const pick = (el, opts, val, fn) => { el.innerHTML = opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v == val}">${t}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; for (const x of el.children) x.setAttribute('aria-pressed', x === b); fn(b.dataset.v); }; };
const dots = (n, i, two) => `<span class="dots">${(n === 2 && two !== 'shared' ? [i, i + 2] : [i]).map(c => `<i style="background:var(--c${c})"></i>`).join('')}</span>`;
const LV = [['easy', 'Easy bot'], ['medium', 'Medium bot'], ['tricky', 'Tricky bot'], ['hard', 'Hard bot'], ['expert', 'Expert bot']];
const TW = [['shared', 'NPC colours'], ['two', 'Two colours each']];
const twoNote = v => v === 'shared' ? 'You each own one colour and take turns playing the NPC colours, red and green, which don’t score.' : 'The rulebook way: blue and red against yellow and green. Both your colours count.';
const SC = [['basic', 'Basic'], ['advanced', 'Advanced']], CN = [[2, '2'], [3, '3'], [4, '4']];

let cfg = store.get('cfg', { n: 4, scoring: 'basic', name: 'You', lv: ['', 'medium', 'medium', 'medium'], names: ['Player 1', 'Player 2', 'Player 3', 'Player 4'] }), solo = true;
cfg.two ||= 'shared';
function openSetup(isSolo) {
  solo = isSolo; show('setup'); $('setupTitle').textContent = solo ? 'Play the bots' : 'Share this device';
  pick($('count'), CN, cfg.n, v => { cfg.n = +v; drawSeats(); });
  pick($('two'), TW, cfg.two, v => { cfg.two = v; drawSeats(); });
  pick($('scoring'), SC, cfg.scoring, v => { cfg.scoring = v; drawSeats(); }); drawSeats();
}
function drawSeats() {
  $('two').hidden = cfg.n !== 2;
  $('countNote').textContent = { 2: twoNote(cfg.two), 3: 'One colour each. You take turns playing the NPC colour, green, which doesn’t score.', 4: 'One colour each.' }[cfg.n];
  $('scoreNote').textContent = cfg.scoring === 'basic' ? 'Fewest squares left over wins.' : 'Minus one per square left over, with a bonus for placing everything.';
  $('seats').innerHTML = Array.from({ length: cfg.n }, (_, i) => {
    const human = i === 0 || (!solo && !cfg.mix?.[i]);
    return `<div class="seat">${dots(cfg.n, i, cfg.two)}${human ? `<input id="nm${i}" data-n="${i}" maxlength="16" aria-label="Name of player ${i + 1}" value="${esc(solo ? cfg.name : cfg.names[i])}">` : `<b>${BOTS[i]}</b>`}${i === 0 ? '<span></span>' : `<select id="lv${i}" data-l="${i}" aria-label="Who plays seat ${i + 1}">${solo ? '' : `<option value="">Person</option>`}${LV.map(([v, t]) => `<option value="${v}"${!human && cfg.lv[i] === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`}</div>`;
  }).join('');
}
$('seats').oninput = e => { const { n } = e.target.dataset; if (n) solo ? cfg.name = e.target.value : cfg.names[n] = e.target.value; };
$('seats').onchange = e => { const l = e.target.dataset.l; if (!l) return; cfg.mix = { ...cfg.mix, ...(solo ? {} : { [l]: !!e.target.value }) }; if (e.target.value) cfg.lv[l] = e.target.value; if (!solo) drawSeats(); };
$('goSolo').onclick = () => openSetup(true); $('goPass').onclick = () => openSetup(false);
$('begin').onclick = () => {
  store.set('cfg', cfg); mode = 'local'; me = 'me'; S = newGame(); log = [];
  act({ t: 'new', n: cfg.n, two: cfg.two, scoring: cfg.scoring, seats: Array.from({ length: cfg.n }, (_, i) => i === 0 || (!solo && !cfg.mix?.[i]) ? { kind: 'human', name: solo ? cfg.name : cfg.names[i] } : { kind: 'bot', level: cfg.lv[i], name: BOTS[i] }) });
};
function resume(l) { mode = 'local'; me = 'me'; log = l; rebuild(); ended = false; changed({}); }
$('resume').onclick = () => resume(store.get('save', []));

/* ---------- Online ---------- */
let net = null, info = null, ocfg = { n: 2, two: 'shared', scoring: 'basic' };
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), v => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[v % 31]).join('');
let key = store.get('key', null); if (!key) { key = Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join(''); store.set('key', key); }
async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, ...body }) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error || 'The game server did not answer.'); return j;
}
async function serverNet() { // our own program or hosted server
  const r = await fetch('api/info'); if (!r.ok) throw 0; info = await r.json(); if (info.app !== 'cornerfolk') throw 0;
  for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'icon.png']]) { const l = document.createElement('link'); l.rel = rel; l.href = href; document.head.append(l); }
  const id = (await post('api/id', {})).id; let es, beat = info.local ? new EventSource('api/alive') : null;
  return { id, base: (info.local && info.lan[0]) || location.origin + location.pathname, beat,
    async create(a) { return (await post('api/rooms', { a })).code; },
    send: (c, a) => post('api/rooms/' + c, { a }),
    open(c, cb, bad) { es?.close(); let l = []; let live = false; es = new EventSource('api/rooms/' + c + '/events');
      es.onmessage = e => { const m = JSON.parse(e.data); if (m.all) { l = m.all; live = true; } else if (m.n === l.length) l.push(m.e); else return; cb(l); };
      es.onerror = () => { if (!live) { es.close(); bad(Error('There is no room with that code.')); } else netFail(Error('Connection lost. Trying to get back in…')); }; },
    close() { es?.close(); } };
}
async function claudeNet() { // this page as a Claude artifact: rooms live in its shared database
  const db = await claude.use('db'); if (!db) return null;
  const id = key.slice(0, 12), wait = ms => new Promise(r => setTimeout(r, ms)); let off;
  const ro = () => Error('This page is view-only for you, so you can’t join. Ask its owner to invite you as an editor.');
  const nice = e => e?.code === 'invalid_argument' ? ro() : Error('Can’t reach the room right now. Try again.');
  return { id, base: null,
    async create(a) { const c = newCode(); try { await db.doc('rooms/' + c).set({ log: [{ by: id, at: Date.now(), a }] }); } catch (e) { throw nice(e); } return c; },
    async send(c, a) {
      const d = db.doc('rooms/' + c);
      try { for (let i = 0; i < 12; i++) {
        // Seats can be contested, so they need a short lock. Moves don’t: only one player can move.
        if (a.t !== 'move' && !(await d.acquire({ holder: id, ttlMs: 1000 })).acquired) { await wait(250 + Math.random() * 300); continue; }
        const s = await d.get(), l = s.data()?.log; if (!l) return;
        const t = newGame(); for (const e of l) reduce(t, e); const e = { by: id, at: Date.now(), a };
        if (reduce(t, e)) await d.set({ log: a.t === 'again' ? [...l.filter(x => x.a.t !== 'move'), e] : [...l, e] });
        return;
      } } catch (e) { throw nice(e); }
      throw Error('The room is busy. Try again.');
    },
    open(c, cb, bad) { off?.(); let seen = false; const t = setTimeout(() => !seen && netFail(Error('Still trying to reach the room…')), 10000);
      off = db.doc('rooms/' + c).onSnapshot(s => { if (s.exists) { seen = true; clearTimeout(t); cb(s.data().log); } else if (!s.metadata.fromCache) { clearTimeout(t); bad(Error('There is no room with that code.')); } }, e => { clearTimeout(t); bad(nice(e)); }); },
    close() { off?.(); off = null; } };
}
const netReady = (async () => {
  try { if (window.relayNet) throw 0; net = await serverNet(); } catch { try { if (window.claude?.use) net = await claudeNet(); else if (window.relayNet && window.mqtt && crypto.subtle) net = relayNet({ id: key.slice(0, 12), newCode }); } catch {} }
  drawNet(); return net;
})();
function drawNet() {
  $('netForm').hidden = !net;
  $('netNote').textContent = !net ? 'Online rooms need the Cornerfolk program, a hosted server, or this page opened while signed in to Claude. The bots and shared-device games work anywhere.'
    : info?.local ? 'Rooms you open here run on this computer. Anyone on the same Wi-Fi can join from a phone, tablet or computer browser.'
    : info || net.relay ? 'Open a room and send the link. Friends can join from any device.'
    : 'Friends need to have this same page open. Ones outside your team must be invited to it as editors.';
}
$('goOnline').onclick = () => {
  show('online'); $('nick').value = store.get('nick', ''); $('netErr').textContent = '';
  if (!net) { $('netNote').textContent = 'Connecting…'; $('netForm').hidden = true; netReady.then(drawNet); }
  pick($('ocount'), [[2, '2 players'], [3, '3 players'], [4, '4 players']], ocfg.n, v => { ocfg.n = +v; drawTwo(); }); pick($('otwo'), TW, ocfg.two, v => { ocfg.two = v; drawTwo(); }); drawTwo(); pick($('oscoring'), [['basic', 'Basic scoring'], ['advanced', 'Advanced scoring']], ocfg.scoring, v => ocfg.scoring = v);
};
function drawTwo() { $('otwo').hidden = ocfg.n !== 2; $('otwoNote').textContent = ocfg.n === 2 ? twoNote(ocfg.two) : ocfg.n === 3 ? 'You take turns playing the NPC colour, green, which doesn’t score.' : 'One colour each.'; }
const nick = () => { const n = cleanName($('nick').value || store.get('nick', '')); store.set('nick', n); return n; };
function enter(c) {
  mode = 'online'; room = c; me = net.id; S = null; log = []; ended = false; sel = null; lastSeen = Date.now();
  try { history.replaceState(null, '', '#' + c); } catch { location.hash = c; }
  $('netErr').textContent = 'Joining the room…';
  net.open(c, receive, e => { goHome(); $('goOnline').click(); netReady.then(() => netFail(e)); });
}
$('open').onclick = async () => { $('open').disabled = true; $('netErr').textContent = 'Opening a room…'; try { enter(await net.create({ t: 'new', ...ocfg, name: nick() })); } catch (e) { netFail(e); } $('open').disabled = false; };
$('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) { $('netErr').textContent = 'Room codes have five letters or numbers.'; return; } nick(); enter(c); };
$('code').onkeydown = e => e.key === 'Enter' && $('join').click();
const link = () => net.base ? net.base.replace(/\/?$/, '/') + '#' + room : null;
function drawLobby() {
  const host = S.host === me, mine = mySeat(), full = S.seats.every(Boolean);
  $('lcode').textContent = room; $('linvite').textContent = link() || 'Friends open this same page, choose Play online and enter the code.';
  const active = document.activeElement?.id;
  $('lseats').innerHTML = S.seats.map((s, i) => `<div class="seat">${dots(S.n, i, S.npc.length && 'shared')}<b>${s ? esc(s.name) + (i === mine ? ' (you)' : '') : 'Empty seat'}</b>${
    host && i !== mine ? `<select id="ls${i}" data-s="${i}" aria-label="Seat ${i + 1}"><option value="">${s?.kind === 'human' ? 'Person' : 'Open'}</option>${s?.kind === 'human' ? '<option value="kick">Remove</option>' : ''}${LV.map(([v, t]) => `<option value="${v}"${s?.level === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`
    : (!s || s.kind === 'bot') && !host ? `<button data-sit="${i}">${mine >= 0 ? 'Move here' : 'Sit here'}</button>` : '<span></span>'}</div>`).join('');
  if (active) $(active)?.focus();
  $('lstart').hidden = !host; $('lstart').disabled = !full;
  $('lnote').textContent = host ? (full ? 'Everyone is seated.' : 'Wait for friends, or set empty seats to bots.') : mine >= 0 ? 'Waiting for the host to start.' : 'Pick a seat to join.';
}
$('lseats').onchange = e => { const s = e.target.dataset.s; if (s) act({ t: 'bot', seat: +s, level: e.target.value }); };
$('lseats').onclick = e => { const s = e.target.dataset.sit; if (s) act({ t: 'sit', seat: +s, name: nick() }); };
$('lstart').onclick = () => act({ t: 'start' });
const shell = window.CornerfolkApp; // present inside the Android app
if (shell) $('copy').textContent = 'Send invite';
$('copy').onclick = async () => { const t = link() || `Cornerfolk room code: ${room}`; if (shell) { shell.share(`Join my Cornerfolk game: ${t}`); return; } let ok = true; try { await navigator.clipboard.writeText(t); } catch { const i = document.createElement('textarea'); i.value = t; document.body.append(i); i.select(); ok = document.execCommand('copy'); i.remove(); } $('copy').textContent = ok ? 'Copied' : 'Select and copy the text above'; setTimeout(() => $('copy').textContent = 'Copy invite', 1800); };

/* ---------- Game screen ---------- */
let cell = 20, moves = [], movesKey = '', Z = null;
function colour() { // whose pieces the tray shows
  if (viewC != null) return viewC;
  if (S.phase !== 'play') return 0;
  if (mode === 'local') { if (myTurn()) return S.turn; }
  const seat = mode === 'online' ? mySeat() : S.seats.findIndex(s => s.kind === 'human');
  if (seat < 0) return S.turn;
  for (let k = 0; k < 4; k++) { const c = (S.turn + k) % 4; if (seatOf(S, c) === seat && !S.b.out[c]) return c; }
  return coloursOf(S, seat)[0];
}
function legalMoves() { const k = S.ply + ':' + S.turn; if (movesKey !== k || Z?.S !== S) { moves = genMoves(S.b, S.turn); Z = { S, ...zones(S.b, S.turn) }; movesKey = k; } return moves; }
function draw() {
  if (screen !== 'game' || !S) return;
  const seat = seatOf(S), who = S.seats[seat], mine = myTurn(), c = colour(), play = S.phase === 'play';
  if (sel && (!mine || c !== S.turn)) { sel = null; ghost = null; }
  $('chips').innerHTML = [0, 1, 2, 3].map(k => { const shared = S.npc.includes(k), s = S.seats[seatOf(S, k)], l = left(S.b, k); return `<button data-c="${k}" class="${play && S.turn === k ? 'now' : ''} ${S.b.out[k] ? 'out' : ''}" aria-pressed="${viewC === k}" aria-label="${COLORS[k]}, ${esc(shared ? 'NPC, shared' : s.name)}, ${l} squares left"><i style="background:var(--c${k})"></i><b>${shared ? 'NPC' : esc(s.name)}</b><small>${S.b.out[k] ? `Done, ${l}` : l + ' left'}</small></button>`; }).join('');
  // Message line
  let t = '', btn = '';
  if (!play) { t = 'Game over'; btn = '<button data-a="res">Results</button>'; }
  else if (note) t = esc(note);
  else if (busy) t = 'Sending…';
  else if (mine) {
    const why = sel && ghost ? whyNot(S.b, S.turn, sel.p, sel.o, ghost.x, ghost.y, (legalMoves(), Z)) : '';
    const humans = S.seats.filter(s => s.kind === 'human').length;
    t = why ? why : sel ? 'Good spot. Place it, or move it.' : `${mode === 'local' && humans > 1 ? esc(who.name) + ', play' : 'Your turn: play'} ${S.npc.includes(S.turn) ? 'the NPC ' : ''}${COLORS[S.turn].toLowerCase()}`;
  } else {
    t = `${esc(who.name)} is ${isBot(who) ? 'thinking' : 'choosing'}${S.npc.includes(S.turn) ? ' for the NPC ' + COLORS[S.turn].toLowerCase() : ''}…`;
    const i = mySeat();
    if (mode === 'online' && i >= 0 && S.seats[i].sub) btn = '<button data-a="back">Take my seat back</button>';
    else if (mode === 'online' && i >= 0 && !isBot(who) && Date.now() - lastSeen > TAKEOVER_MS + 2000) btn = '<button data-a="sub">Let a bot play</button>';
  }
  $('say').innerHTML = `<span>${t}</span>${btn}`;
  // Controls
  const can = mine && !busy;
  $('rot').disabled = $('flip').disabled = !sel || !can;
  $('place').disabled = !can || !sel || !ghost || !!whyNot(S.b, S.turn, sel.p, sel.o, ghost.x, ghost.y, Z || undefined);
  $('hint').hidden = $('undo').hidden = mode === 'online'; $('ctl').style.gridTemplateColumns = mode === 'online' ? 'repeat(2,minmax(0,1fr)) minmax(0,1.5fr)' : '';
  $('hint').disabled = !can; $('undo').disabled = mode !== 'local' || !S.moves.some(m => S.seats[m.seat].kind === 'human');
  drawTray(c, mine && c === S.turn); drawBoard();
}
$('say').onclick = e => { const a = e.target.dataset.a; if (a === 'res') finish(); else if (a) act({ t: a }); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; const c = +b.dataset.c; viewC = viewC === c ? null : c; draw(); };
let trayKey = ''; const roomy = matchMedia('(min-width:820px) and (min-height:600px) and (orientation:landscape)');
roomy.onchange = () => S && draw();
function drawTray(c, active) {
  const can = active ? new Set(legalMoves().map(m => m.p)) : null;
  const k = [c, active, S.b.used[c].join(''), sel ? sel.p + ':' + sel.o : '', can ? [...can].join() : '', roomy.matches].join('|');
  if (k === trayKey) return;
  const el = $('tray'), prevC = trayKey.split('|')[0], x = el.scrollLeft, y = el.scrollTop; trayKey = k; el.textContent = '';
  let any = false;
  for (let p = 20; p >= 0; p--) {
    if (S.b.used[c][p]) continue; any = true;
    const on = sel && sel.p === p && active, O = ORI[p][on ? sel.o : 0], b = document.createElement('button'), cv = document.createElement('canvas');
    b.dataset.p = p; b.setAttribute('aria-pressed', !!on); b.setAttribute('aria-label', `${COLORS[c]} piece of ${PIECES[p].length} square${PIECES[p].length > 1 ? 's' : ''}, number ${p + 1}${can && !can.has(p) ? ', no legal spot' : ''}`);
    if (can && !can.has(p)) b.className = 'no'; if (!active) b.disabled = true;
    const s = roomy.matches ? Math.min(19, 64 / Math.max(O.w, O.h)) : Math.min(16, 54 / Math.max(O.w, O.h)); const g = size(cv, O.w * s, O.h * s + 1); creature(g, O.cells, c, s); b.append(cv); el.append(b);
  }
  if (!any) { const q = document.createElement('p'); q.textContent = `Every ${COLORS[c].toLowerCase()} piece is on the board.`; el.append(q); }
  if (prevC === String(c)) { el.scrollLeft = x; el.scrollTop = y; } else el.scrollLeft = el.scrollTop = 0;
}
$('tray').onclick = e => { const b = e.target.closest('button'); if (!b || busy || !myTurn()) return; const p = +b.dataset.p; note = ''; blip(600, .04); viewC = null; if (sel?.p === p) { turn('rot'); return; } sel = { p, o: 0 }; autoSpot(true); draw(); };
// Puts a newly chosen piece on a legal square if there is one, turning it if needed.
function autoSpot(any) {
  const mv = legalMoves().filter(m => m.p === sel.p), same = mv.filter(m => m.o === sel.o), list = same.length ? same : any ? mv : [];
  if (list.length) { const mid = m => Math.abs(m.x - 8) + Math.abs(m.y - 8); const m = list.reduce((a, b) => mid(b) < mid(a) ? b : a); sel.o = m.o; ghost = { x: m.x, y: m.y }; } else ghost ||= { x: 8, y: 8 };
  clampGhost();
}
function clampGhost() { const O = ORI[sel.p][sel.o]; ghost.x = Math.max(0, Math.min(N - O.w, ghost.x)); ghost.y = Math.max(0, Math.min(N - O.h, ghost.y)); }
function snap(fx, fy, r) { // nearest legal spot within r squares, otherwise exactly where asked
  let best = null, bd = r * r; for (const m of legalMoves()) if (m.p === sel.p && m.o === sel.o) { const d = (m.x - fx) ** 2 + (m.y - fy) ** 2; if (d <= bd) { bd = d; best = m; } }
  ghost = best ? { x: best.x, y: best.y } : { x: Math.round(fx), y: Math.round(fy) }; clampGhost();
}
function turn(k) {
  if (!sel || !myTurn()) return; const A = ORI[sel.p][sel.o], cx = ghost.x + A.w / 2, cy = ghost.y + A.h / 2; sel.o = A[k]; const B = ORI[sel.p][sel.o];
  snap(cx - B.w / 2, cy - B.h / 2, 1.6); note = ''; draw();
}
$('rot').onclick = () => turn('rot'); $('flip').onclick = () => turn('flip');
function commit() { if (!sel || !ghost || busy || !myTurn()) return; const why = whyNot(S.b, S.turn, sel.p, sel.o, ghost.x, ghost.y); if (why) { blip(140, .12, 'square'); buzz([20, 40, 20]); draw(); return; } const m = { t: 'move', ply: S.ply, p: sel.p, o: sel.o, ...ghost }; act(m); }
$('place').onclick = commit;
$('undo').onclick = () => { // back to just before your last move
  clearTimeout(botTimer); let k = S.moves.length - 1; while (k >= 0 && S.seats[S.moves[k].seat].kind !== 'human') k--; if (k < 0) return;
  let n = -1; log = log.filter(e => e.a.t !== 'move' || ++n < k); rebuild(); ended = false; sel = null; ghost = null; viewC = null; trayKey = movesKey = ''; note = ''; store.set('save', log); draw(); think();
};
$('hint').onclick = async () => { const g = S, p = S.ply; $('hint').disabled = true; const m = await ask(S, 'expert', 1200); if (S !== g || S.ply !== p || !m || !myTurn()) return; sel = { p: m.p, o: m.o }; ghost = { x: m.x, y: m.y }; viewC = null; draw(); $('tray').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); };

function drawBoard() {
  const W = cell * N, cv = $('board'), g = cv.getContext('2d'); ground(g, W, cell);
  const mine = myTurn();
  if (S.phase === 'play' && mine) { // squares where a corner touch is possible
    legalMoves(); g.fillStyle = HEX[S.turn]; if (P.dots)
    for (const i of Z.list) { g.globalAlpha = .55; g.beginPath(); g.arc((i % N + .5) * cell, ((i / N | 0) + .5) * cell, cell * .17, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  S.moves.forEach((m, i) => creature(g, cellsOf(m), m.c, cell, i % 3 - 1));
  const l = S.moves.at(-1); if (l) outline(g, cellsOf(l), LOOK.edge, cell * .1);
  if (sel && ghost && mine) {
    const m = { ...sel, ...ghost }, bad = whyNot(S.b, S.turn, sel.p, sel.o, ghost.x, ghost.y, Z);
    g.globalAlpha = bad ? .45 : 1; creature(g, cellsOf(m), S.turn, cell); g.globalAlpha = 1;
    outline(g, cellsOf(m), bad ? LOOK.edge : '#fff', cell * .16, bad); if (!bad) outline(g, cellsOf(m), LOOK.edge, cell * .05);
  }
}
function outline(g, cells, col, w, dash) {
  const has = new Set(cells.map(q => q[0] + ',' + q[1])); g.strokeStyle = col; g.lineWidth = Math.max(1, w); g.lineCap = 'round'; g.setLineDash(dash ? [cell * .22, cell * .22] : []); g.beginPath();
  for (const [x, y] of cells) { const X = x * cell, Y = y * cell, L = (a, b, c, d) => { g.moveTo(X + a * cell, Y + b * cell); g.lineTo(X + c * cell, Y + d * cell); }; if (!has.has(x + ',' + (y - 1))) L(0, 0, 1, 0); if (!has.has(x + ',' + (y + 1))) L(0, 1, 1, 1); if (!has.has(x - 1 + ',' + y)) L(0, 0, 0, 1); if (!has.has(x + 1 + ',' + y)) L(1, 0, 1, 1); }
  g.stroke(); g.setLineDash([]);
}
function fit() { if (screen !== 'game') return; const h = $('hold'), w = Math.floor(Math.min(h.clientWidth - 4, h.clientHeight - 2)); if (w < 40) return; cell = w / N; size($('board'), w, w); if (S) drawBoard(); }
const sizeWatch = new ResizeObserver(fit); sizeWatch.observe($('hold'));

// Mouse: the piece follows the pointer, click places. Touch: tap jumps there, drag nudges, Place confirms.
let drag = null; const at = e => { const r = $('board').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
const centre = ([x, y], r) => { const O = ORI[sel.p][sel.o]; snap(x - O.w / 2, y - O.h / 2, r); };
$('board').onpointermove = e => {
  if (!sel || !myTurn()) return; note = '';
  if (e.pointerType === 'mouse') { const b = ghost && ghost.x + ',' + ghost.y; centre(at(e), .75); if (b !== ghost.x + ',' + ghost.y) draw(); return; }
  if (!drag) return; const [x, y] = at(e), dx = x - drag.x, dy = y - drag.y; if (Math.abs(dx) + Math.abs(dy) > .5) drag.moved = true;
  if (drag.moved) { const b = ghost.x + ',' + ghost.y; ghost = { x: Math.round(drag.gx + dx), y: Math.round(drag.gy + dy) }; clampGhost(); if (b !== ghost.x + ',' + ghost.y) draw(); }
};
$('board').onpointerdown = e => { if (!sel || !myTurn()) { if (myTurn()) { note = 'Choose a piece below first.'; draw(); note = ''; } return; } if (e.pointerType === 'mouse') { if (e.button) return; centre(at(e), .75); commit(); return; } const [x, y] = at(e); drag = { x, y, gx: ghost.x, gy: ghost.y }; try { $('board').setPointerCapture(e.pointerId); } catch {} };
$('board').onpointerup = e => { if (drag && !drag.moved && sel) { centre(at(e), 2); blip(600, .03); draw(); } drag = null; };
$('board').onpointercancel = () => drag = null;
$('board').oncontextmenu = e => { e.preventDefault(); turn('flip'); };
$('board').addEventListener('wheel', e => { if (!sel) return; e.preventDefault(); const n = Date.now(); if (n - (turn.t || 0) > 140) { turn.t = n; turn('rot'); } }, { passive: false });
addEventListener('keydown', e => {
  if (screen !== 'game' || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k === 'r') turn('rot'); else if (k === 'f') turn('flip'); else if (k === 'escape') { sel = null; draw(); }
  else if (k === 'enter' && document.activeElement?.tagName !== 'BUTTON') commit();
  else if (sel && ghost && k.startsWith('arrow')) { e.preventDefault(); ghost.x += (k === 'arrowright') - (k === 'arrowleft'); ghost.y += (k === 'arrowdown') - (k === 'arrowup'); clampGhost(); draw(); }
});
function finish() {
  if (!S || S.phase !== 'over' || $('end').open) return; const r = results(S), w = r.filter(x => x.rank === 1);
  const human = mode === 'online' ? mySeat() : S.seats.filter(s => s.kind === 'human').length === 1 ? 0 : -1;
  $('et').textContent = w.length > 1 ? 'It’s a tie' : w[0].seat === human ? 'You win!' : `${w[0].name} wins`;
  $('rows').innerHTML = r.map(x => `<div class="res">${dots(S.n, x.seat, S.npc.length && 'shared')}<b>${esc(x.name)}</b><span class="num">${x.score < 0 ? '−' + -x.score : x.score}</span></div>`).join('') + `<p class="small" style="margin-top:10px">${S.scoring === 'basic' ? 'Squares left over. Fewest wins.' : 'Points. Highest wins.'}</p>`;
  $('again').hidden = mode === 'online' && mySeat() < 0; $('end').showModal(); [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, .2), i * 130));
}
$('look').onclick = () => $('end').close(); $('again').onclick = () => { $('end').close(); act({ t: 'again' }); };
setInterval(() => { if (mode === 'online' && screen === 'game' && S?.phase === 'play' && !myTurn()) draw(); }, 5000);

/* ---------- Home: a small game that plays itself ---------- */
let D, demoTimer, demoN = 0;
function demoStep(paint) {
  if (!D || D.phase !== 'play') { D = newGame(); reduce(D, { by: 'd', a: { t: 'new', n: 4, seats: [{}, {}, {}, {}] } }); demoN++; }
  const o = genMoves(D.b, D.turn); let m = D.b.count[D.turn] ? botMove(D, 'medium') : o.filter(v => v.p > 8 && v.x + v.y * 3 >= 0 && (CORNERS[(D.turn + demoN) % 4][0] ? v.x > 9 : v.x < 9) && (CORNERS[(D.turn + demoN) % 4][1] ? v.y > 9 : v.y < 9))[demoN * 7 % 40 + D.turn * 9] || o[0];
  reduce(D, { by: 'd', a: { t: 'move', ply: D.ply, ...m } }); if (paint) demoDraw();
}
function demoDraw() { const cv = $('demo'), w = cv.clientWidth; if (!w) return; const r = Math.min(3, (devicePixelRatio || 1) * K); cv.width = cv.height = Math.round(w * r); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); ground(g, w, w / N); D.moves.forEach((m, i) => creature(g, cellsOf(m), m.c, w / N, i % 3 - 1)); }
function demoStart() { if (!D) for (let i = 0; i < 30; i++) demoStep(); demoDraw(); clearInterval(demoTimer); if (!calm()) demoTimer = setInterval(() => document.hidden || demoStep(true), 1500); }
function demoStop() { clearInterval(demoTimer); }
const demoWatch = new ResizeObserver(() => screen === 'home' && D && demoDraw()); demoWatch.observe($('home'));

/* ---------- Settings page ---------- */
const NOTES = [
  [10, 'Desktop app', ['Install app button on the start screen and in Settings.', 'Full screen button in Settings, or press F11.', 'Right-click the installed icon to jump straight to bots or online play.']],
  [9, 'Settings', ['New Settings page: themes, clearer colours, size, faces, sound volume, vibration, bot speed and update notes.']],
  [8, 'Big screens', ['Everything grows to fill large monitors.', 'Mouse wheel rotates and right-click flips.']],
  [7, 'A proper web app', ['Works offline after the first visit.', 'Can be installed from the browser, and shared links show a picture.']],
  [6, 'Better on phones', ['Bigger board, with the pieces in a grid below it.', 'Looks right in “Desktop site” mode and on tablets.']],
  [5, 'Fairer bots', ['Medium is gentler. The old Medium is now called Tricky.']],
  [4, 'Online rooms', ['Play friends on other devices with a link or room code.']],
];
const VERSION = +document.querySelector('meta[name=cornerfolk-version]').content;
function saveSettings() { store.set('settings', P); applyLook(); scaleUp(); trayKey = ''; if (screen === 'game') { fit(); draw(); } if (D && screen === 'home') demoStart(); }
const yes = [['1', 'On'], ['', 'Off']];
function drawSettings() {
  const choose = (id, k, o) => pick($(id), o, typeof P[k] === 'boolean' ? (P[k] ? '1' : '') : P[k], v => { P[k] = typeof P[k] === 'boolean' ? !!v : v; saveSettings(); if (k === 'sound') $('sVol').disabled = !P.sound; if (k === 'sound' || k === 'volume') blip(500); if (k === 'buzz') buzz(30); });
  choose('sLook', 'look', [['plum', 'Plum'], ['day', 'Light'], ['black', 'Black']]); choose('sColours', 'colours', [['bright', 'Bright'], ['clear', 'Colour-blind']]); choose('sSize', 'size', [['normal', 'Normal'], ['large', 'Large']]);
  choose('sFaces', 'faces', yes); choose('sMotion', 'motion', yes); choose('sSound', 'sound', yes); choose('sBuzz', 'buzz', yes); choose('sDots', 'dots', yes); choose('sSpeed', 'speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]);
  $('sVol').value = P.volume; $('sVol').disabled = !P.sound; $('sBuzzRow').hidden = !navigator.vibrate || !!shell || !matchMedia('(pointer:coarse)').matches;
  $('sName').value = store.get('nick', '') || (cfg.name === 'You' ? '' : cfg.name);
  $('sFull').hidden = !document.fullscreenEnabled || !!shell;
  $('sVer').textContent = 'Version ' + VERSION; $('sCheck').hidden = !window.relayNet || !!shell;
  $('sUpd').textContent = shell ? 'Updates arrive by themselves. Close and reopen the app to check.' : window.relayNet ? 'Updates arrive by themselves when you open the game.' : 'This copy doesn’t update itself. The website always has the newest version.';
  $('sNotes').innerHTML = NOTES.map(([v, t, l], i) => `<details${i ? '' : ' open'}><summary>Version ${v}: ${t}</summary><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></details>`).join('');
}
$('gear').onclick = () => { drawSettings(); $('settings').showModal(); $('settings').scrollTop = 0; }; $('sClose').onclick = () => $('settings').close();
$('sVol').oninput = e => { P.volume = +e.target.value; }; $('sVol').onchange = () => { saveSettings(); blip(500); };
$('sName').onchange = e => { if (!e.target.value.trim()) return; const n = cleanName(e.target.value); e.target.value = n; store.set('nick', n); $('nick').value = n; cfg.name = n; store.set('cfg', cfg); };
$('sFull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().then(() => $('settings').close(), () => {}); };
addEventListener('fullscreenchange', () => $('sFull').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen');
$('sReset').onclick = () => { Object.assign(P, { look: 'plum', colours: 'bright', size: 'normal', faces: true, motion: true, sound: true, volume: 70, buzz: true, dots: true, speed: 'normal' }); saveSettings(); drawSettings(); };
$('sCheck').onclick = async () => {
  const b = $('sCheck'); if (b.dataset.go) { location.reload(); return; }
  b.disabled = true; $('sUpd').textContent = 'Checking…';
  try {
    const r = await fetch('index.html?now=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0;
    const v = +(await r.text()).match(/cornerfolk-version" content="(\d+)"/)[1];
    if (v > VERSION) { $('sUpd').textContent = `Version ${v} is ready. A game against bots is kept.`; b.textContent = 'Update now'; b.dataset.go = 1; } else $('sUpd').textContent = 'You have the newest version.';
  } catch { $('sUpd').textContent = 'Couldn’t check. Are you online?'; }
  b.disabled = false;
};
{ const seen = store.get('seen', 0); if (seen !== VERSION) { store.set('seen', VERSION); if (seen || store.get('cfg', null)) $('fresh').hidden = false; } }
$('fresh').onclick = () => { $('fresh').hidden = true; $('gear').click(); $('sNotesHead').scrollIntoView(); };

/* ---------- Start ---------- */
const hot = window.claude?.hot;
function joinHash() { const c = location.hash.slice(1).toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c) || c === room) return false; $('goOnline').click(); $('code').value = c; netReady.then(n => { if (!n) return; if (store.get('nick', '')) enter(c); else { $('netErr').textContent = 'Enter your name, then press Join.'; $('nick').focus(); } }); return true; }
hot?.snapshot?.(() => ({ local: mode === 'local' && S?.phase === 'play' ? log : null }));
const start = d => { if (!document.querySelector('link[rel=icon]')) { const i = document.createElement('link'); i.rel = 'icon'; i.href = 'icon.png'; document.head.append(i); } if (joinHash()) return; if (d?.local?.length) resume(d.local); else show('home'); };
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
addEventListener('hashchange', joinHash);
window.cornerfolkBack = () => { // the phone's back button; false means leave the app
  const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; }
  if (screen === 'home') return false; $('back').click(); return true;
};
// Website version: works offline once visited, and can be installed from the browser.
if (window.relayNet && !shell && !window.claude) {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ua = navigator.userAgent, ios = /iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), inApp = () => navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  let ask = null; const showInstall = () => { for (const id of ['install', 'sInstall']) $(id).hidden = inApp(); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; showInstall(); });
  addEventListener('appinstalled', () => { ask = null; for (const id of ['install', 'sInstall']) $(id).hidden = true; });
  const install = async () => {
    if (ask) { const a = ask; ask = null; try { await a.prompt(); } catch {} return; }
    $('howSteps').innerHTML = (ios ? ['Tap the Share button.', 'Choose Add to Home Screen.']
      : /Android/.test(ua) ? ['Open your browser’s menu.', 'Choose Install app or Add to Home screen.']
      : /Edg\//.test(ua) ? ['Click the three dots at the top right.', 'Choose More tools, then Apps, then Install this site as an app.']
      : /Chrome\//.test(ua) ? ['Click the three dots at the top right.', 'Choose Cast, save and share, then Install page as app.', 'If you see Open in Cornerfolk there, it’s already installed.']
      : /Safari/.test(ua) ? ['Click File in the menu bar.', 'Choose Add to Dock.']
      : ['Open this page in Chrome or Edge.', 'Click Install app again.']).map(t => `<li>${t}</li>`).join('');
    $('how').showModal();
  };
  $('install').onclick = $('sInstall').onclick = install; $('howClose').onclick = () => $('how').close(); showInstall();
  // Shortcuts on the installed app's icon.
  const go = new URLSearchParams(location.search).get('go'); if (go) { history.replaceState(null, '', location.pathname + location.hash); if (!location.hash) setTimeout(() => $({ bots: 'goSolo', online: 'goOnline' }[go])?.click()); }
}
if (shell) shell.ready();
else if (/Android/.test(navigator.userAgent) && !window.claude) fetch('app.json').then(r => r.ok && r.json()).then(j => { if (j && j.apk) $('getApp').hidden = false; }).catch(() => {});
}
