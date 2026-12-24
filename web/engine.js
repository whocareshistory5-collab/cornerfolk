// Rules, scoring and bots. No page code here, so it can be tested on its own.
const N = 20;
const COLORS = ['Blue', 'Yellow', 'Red', 'Green']; // also the order of play
const PIECES = [
  '0,0', '0,0 1,0', '0,0 1,0 2,0', '0,0 0,1 1,1',
  '0,0 1,0 2,0 3,0', '0,0 0,1 1,1 2,1', '1,0 0,1 1,1 2,1', '0,0 1,0 0,1 1,1', '0,0 1,0 1,1 2,1',
  '1,0 2,0 0,1 1,1 1,2', '0,0 1,0 2,0 3,0 4,0', '0,0 0,1 1,1 2,1 3,1', '0,0 1,0 1,1 2,1 3,1',
  '0,0 1,0 0,1 1,1 0,2', '0,0 1,0 2,0 1,1 1,2', '0,0 2,0 0,1 1,1 2,1', '0,0 0,1 0,2 1,2 2,2',
  '0,0 0,1 1,1 1,2 2,2', '1,0 0,1 1,1 2,1 1,2', '1,0 0,1 1,1 2,1 3,1', '0,0 1,0 1,1 1,2 2,2',
].map(s => s.split(' ').map(c => c.split(',').map(Number)));

const norm = cells => {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
// Every distinct orientation of every piece, with rotate and flip links between them.
const ORI = PIECES.map(p => {
  const list = [], keys = {};
  const rot = c => norm(c.map(([x, y]) => [-y, x])), flip = c => norm(c.map(([x, y]) => [-x, y]));
  const add = c => { const k = JSON.stringify(c); if (!(k in keys)) { keys[k] = list.length; list.push({ cells: c }); } return keys[k]; };
  let c = norm(p);
  for (let f = 0; f < 2; f++) { for (let r = 0; r < 4; r++) { add(c); c = rot(c); } c = flip(c); }
  for (const o of list) {
    o.rot = add(rot(o.cells)); o.flip = add(flip(o.cells));
    o.w = 1 + Math.max(...o.cells.map(q => q[0])); o.h = 1 + Math.max(...o.cells.map(q => q[1]));
  }
  return list;
});
const CORNERS = [[0, 0], [N - 1, 0], [N - 1, N - 1], [0, N - 1]];

const newBoard = () => ({
  cells: new Int8Array(N * N).fill(-1),
  used: [0, 1, 2, 3].map(() => new Uint8Array(21)),
  count: [0, 0, 0, 0], last: [-1, -1, -1, -1], out: [false, false, false, false],
});
const cloneBoard = b => ({ cells: b.cells.slice(), used: b.used.map(u => u.slice()), count: [...b.count], last: [...b.last], out: [...b.out] });

// ok[i]: colour c may cover the square. anchor: squares that would make the required corner touch.
function zones(b, c) {
  const ok = new Uint8Array(N * N), an = new Uint8Array(N * N), list = [], g = b.cells;
  const own = (x, y) => x >= 0 && y >= 0 && x < N && y < N && g[y * N + x] === c;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    if (g[i] >= 0 || own(x - 1, y) || own(x + 1, y) || own(x, y - 1) || own(x, y + 1)) continue;
    ok[i] = 1;
    const a = b.count[c] === 0 ? (x === 0 || x === N - 1) && (y === 0 || y === N - 1)
      : own(x - 1, y - 1) || own(x + 1, y - 1) || own(x - 1, y + 1) || own(x + 1, y + 1);
    if (a) { an[i] = 1; list.push(i); }
  }
  return { ok, an, list };
}
// Returns '' when the move is legal, otherwise the reason it is not.
function whyNot(b, c, p, o, x, y, z = zones(b, c)) {
  if (!ORI[p] || !ORI[p][o] || !Number.isInteger(x) || !Number.isInteger(y)) return 'Not a real piece.';
  if (b.used[c][p]) return 'That piece is already on the board.';
  const cells = ORI[p][o].cells.map(q => [q[0] + x, q[1] + y]);
  if (cells.some(([a, d]) => a < 0 || d < 0 || a >= N || d >= N)) return 'Part of it is off the board.';
  if (cells.some(([a, d]) => b.cells[d * N + a] >= 0)) return 'Another piece is in the way.';
  if (cells.some(([a, d]) => !z.ok[d * N + a])) return 'Your own colour can’t touch side to side.';
  if (!cells.some(([a, d]) => z.an[d * N + a])) return b.count[c] ? 'It must touch your colour at a corner.' : 'Your first piece must cover a corner square of the board.';
  return '';
}
// All legal moves. With stopAtOne, returns as soon as one is found.
function genMoves(b, c, stopAtOne) {
  const z = zones(b, c), out = [];
  if (!z.list.length) return out;
  for (let p = 0; p < 21; p++) {
    if (b.used[c][p]) continue;
    for (let o = 0; o < ORI[p].length; o++) {
      const O = ORI[p][o], cs = O.cells, seen = new Set();
      for (const i of z.list) {
        const ax = i % N, ay = (i - ax) / N;
        for (const k of cs) {
          const x = ax - k[0], y = ay - k[1];
          if (x < 0 || y < 0 || x + O.w > N || y + O.h > N) continue;
          let good = true;
          for (const q of cs) if (!z.ok[(y + q[1]) * N + x + q[0]]) { good = false; break; }
          if (!good) continue;
          const key = y * N + x;
          if (seen.has(key)) continue;
          seen.add(key); out.push({ p, o, x, y });
          if (stopAtOne) return out;
        }
      }
    }
  }
  return out;
}
function put(b, c, m) {
  for (const [x, y] of ORI[m.p][m.o].cells) b.cells[(m.y + y) * N + m.x + x] = c;
  b.used[c][m.p] = 1; b.count[c]++; b.last[c] = m.p;
}
const left = (b, c) => PIECES.reduce((s, p, i) => s + (b.used[c][i] ? 0 : p.length), 0);

/* A game is a log of entries {by, at, a}. Everyone replays the same log through
   reduce(), which ignores anything not allowed, so every screen agrees. */
const TAKEOVER_MS = 60000;
const LEVELS = ['easy', 'medium', 'tricky', 'hard', 'expert'];
// Easy never looks ahead. Medium does on some turns and goes by instinct on the rest, like a casual player.
const LOOKS = { easy: 14, medium: 60 }, PLANS = { easy: 0, medium: .4 };
// How many games each level plays out in its head before moving. Counting games, not
// seconds, keeps a level about as strong on a phone as on a fast computer.
const DEPTH = { tricky: 250, hard: 4000, expert: 40000 };
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player';
const newGame = () => ({ phase: 'none', n: 4, scoring: 'basic', host: null, seats: [], b: newBoard(), turn: 0, npc: [], ply: 0, moves: [], lastAt: 0 });

// With fewer than four players the spare colours can be shared: players take turns moving them, and they don't score.
// Two players sharing red and green swap over each round, so both get a go with each.
const sharedColours = (n, two) => n === 3 ? [3] : n === 2 && two === 'shared' ? [2, 3] : [];
const seatOf = (S, c = S.turn) => S.npc.includes(c) ? (S.b.count[c] + (S.n === 2 && c === 3 ? 1 : 0)) % S.n : S.n === 2 ? c % 2 : c;
const coloursOf = (S, seat) => S.n === 2 && !S.npc.length ? [seat, seat + 2] : [seat];
const isBot = s => !!s && (s.kind === 'bot' || !!s.sub);

function advance(S) {
  for (let k = 1; k <= 4; k++) {
    const c = (S.turn + k) % 4;
    if (S.b.out[c]) continue;
    // Once a colour is stuck it stays stuck: the board only fills up.
    if (!genMoves(S.b, c, true).length) { S.b.out[c] = true; continue; }
    S.turn = c; return;
  }
  S.phase = 'over';
}
function deal(S) { S.b = newBoard(); S.turn = 0; S.ply = 0; S.moves = []; S.phase = 'play'; }

function reduce(S, e) {
  const { by, at = 0, a } = e || {};
  if (!a || typeof a !== 'object') return false;
  const mine = S.seats.find(s => s && s.kind === 'human' && s.id === by), host = by === S.host;
  switch (a.t) {
    case 'new':
      if (S.phase !== 'none' || ![2, 3, 4].includes(a.n)) return false;
      S.n = a.n; S.npc = sharedColours(a.n, a.two); S.scoring = a.scoring === 'advanced' ? 'advanced' : 'basic'; S.host = by; S.phase = 'lobby';
      S.seats = Array(a.n).fill(null);
      if (Array.isArray(a.seats)) { // same-device game: all seats at once
        S.seats = S.seats.map((_, i) => { const s = a.seats[i] || {}; return s.kind === 'bot'
          ? { kind: 'bot', level: LEVELS.includes(s.level) ? s.level : 'medium', name: cleanName(s.name) }
          : { kind: 'human', id: by, name: cleanName(s.name) }; });
        deal(S);
      } else S.seats[0] = { kind: 'human', id: by, name: cleanName(a.name) };
      break;
    case 'sit': {
      if (S.phase !== 'lobby' || !(a.seat in S.seats)) return false;
      const s = S.seats[a.seat];
      if (s && s.kind === 'human') return false;
      if (mine) S.seats[S.seats.indexOf(mine)] = null;
      S.seats[a.seat] = { kind: 'human', id: by, name: cleanName(a.name) };
      break;
    }
    case 'leave':
      if (S.phase !== 'lobby' || !mine || host) return false;
      S.seats[S.seats.indexOf(mine)] = null; break;
    case 'bot': {
      if (S.phase !== 'lobby' || !host || !(a.seat in S.seats)) return false;
      const s = S.seats[a.seat];
      if (s && s.id === by) return false;
      S.seats[a.seat] = LEVELS.includes(a.level) ? { kind: 'bot', level: a.level, name: BOTS[a.seat] } : null; break;
    }
    case 'start':
      if (S.phase !== 'lobby' || !host || S.seats.some(s => !s)) return false;
      deal(S); break;
    case 'move': {
      if (S.phase !== 'play' || a.ply !== S.ply || !mine) return false;
      const s = S.seats[seatOf(S)];
      if (!isBot(s) && s.id !== by) return false;
      if (whyNot(S.b, S.turn, a.p, a.o, a.x, a.y)) return false;
      if (s.id === by) s.sub = false;
      S.moves.push({ c: S.turn, p: a.p, o: a.o, x: a.x, y: a.y, seat: seatOf(S) });
      put(S.b, S.turn, a);
      S.ply++; advance(S); break;
    }
    case 'sub': { // a waiting player hands an absent player's turns to a bot
      const s = S.seats[seatOf(S)];
      if (S.phase !== 'play' || !mine || isBot(s) || s === mine || at - S.lastAt < TAKEOVER_MS) return false;
      s.sub = true; break;
    }
    case 'back': if (!mine || !mine.sub) return false; mine.sub = false; break;
    case 'again': if (S.phase !== 'over' || !mine) return false; deal(S); break;
    default: return false;
  }
  S.lastAt = at;
  return true;
}
function results(S) {
  const adv = S.scoring === 'advanced';
  const one = c => { const l = left(S.b, c); return !adv ? l : l ? -l : S.b.last[c] === 0 ? 20 : 15; };
  const r = S.seats.map((s, i) => ({ seat: i, name: s.name, cs: coloursOf(S, i), score: coloursOf(S, i).reduce((t, c) => t + one(c), 0) }));
  r.sort((a, b) => adv ? b.score - a.score : a.score - b.score);
  r.forEach((x, i) => { x.rank = i && r[i - 1].score === x.score ? r[i - 1].rank : i + 1; });
  return r;
}

/* Bots */
const BOTS = ['Pip', 'Marlow', 'Bramble', 'Fig'];
function botMove(S, level, ms = 3500) {
  const c = S.turn, seat = seatOf(S), rand = Math.random; // so no two games go the same way
  const all = genMoves(S.b, c);
  if (!all.length) return null;
  const size = m => PIECES[m.p].length;
  // How much each colour's freedom matters to this player.
  const w = [0, 1, 2, 3].map(k => S.npc.includes(k) ? 0 : coloursOf(S, seat).includes(k) ? 1 : -.55);
  const early = S.b.count[c] < 5, mid = (N - 1) / 2;
  const count = b => [0, 1, 2, 3].map(k => w[k] && !b.out[k] ? zones(b, k).list.length : 0);
  const base = count(S.b);
  const scored = all.map(m => {
    const O = ORI[m.p][m.o];
    const d = Math.abs(m.x + (O.w - 1) / 2 - mid) + Math.abs(m.y + (O.h - 1) / 2 - mid);
    return { m, s: size(m) * 3 - (early ? d * .9 : 0) + rand() * .5 };
  }).sort((a, b) => b.s - a.s).slice(0, 160);
  for (const e of scored) {
    const b = cloneBoard(S.b); put(b, c, e.m); e.b = b;
    count(b).forEach((v, k) => { e.s += (v - base[k]) * w[k] * .8; });
  }
  scored.sort((a, b) => b.s - a.s);
  if (LOOKS[level] && rand() >= PLANS[level]) { // sensible but short-sighted: weighs up only some of the moves it could make
    let best = null; for (let i = 0; i < LOOKS[level]; i++) { const e = scored[Math.floor(rand() * scored.length)]; if (!best || e.s > best.s) best = e; }
    return best.m;
  }
  return treeSearch(S, w, scored, rand, ms, DEPTH[level] || DEPTH.tricky);
}

/* Fast look-ahead. A padded board with one bit per colour records which squares each
   colour can no longer use, and each colour's open corners are kept in a growing list. */
const W = N + 2, at22 = (x, y) => (y + 1) * W + x + 1, SIDE = [1, -1, W, -W], DIAG = [W + 1, W - 1, -W + 1, -W - 1];
const LEN = PIECES.map(p => p.length), BY_SIZE = [5, 4, 3, 2, 1].map(n => PIECES.map((p, i) => i).filter(i => LEN[i] === n));
// Every way to lay a piece so that one of its squares covers a given corner.
const LAY = ORI.map(list => list.flatMap(o => o.cells.map(k => Int16Array.from(o.cells, q => (q[1] - k[1]) * W + q[0] - k[0]))));
const MAXC = 400;
const newFast = () => ({ block: new Uint8Array(W * W), open: new Uint8Array(W * W), an: new Int16Array(4 * MAXC), na: new Int32Array(4), used: new Uint8Array(84), tried: new Int16Array(84), left: new Int32Array(4), out: new Uint8Array(4), cnt: new Uint8Array(4) });
function copyFast(to, f) { for (const k in f) to[k].set(f[k]); return to; }
function toFast(b) {
  const f = newFast();
  for (let i = 0; i < W * W; i++) { const x = i % W, y = i / W | 0; if (!x || !y || x > N || y > N) f.block[i] = 15; }
  for (let c = 0; c < 4; c++) {
    const z = zones(b, c);
    for (let i = 0; i < N * N; i++) if (!z.ok[i]) f.block[at22(i % N, i / N | 0)] |= 1 << c;
    for (const i of z.list) { const k = at22(i % N, i / N | 0); f.open[k] |= 1 << c; f.an[c * MAXC + f.na[c]++] = k; }
    f.used.set(b.used[c], c * 21); f.left[c] = left(b, c); f.cnt[c] = b.count[c]; f.out[c] = b.out[c] ? 1 : 0;
  }
  return f;
}
function layFast(f, c, p, i, L) {
  const bit = 1 << c, { block, open } = f;
  for (let k = 0; k < L.length; k++) block[i + L[k]] = 15;
  for (let k = 0; k < L.length; k++) { const q = i + L[k]; block[q + 1] |= bit; block[q - 1] |= bit; block[q + W] |= bit; block[q - W] |= bit; }
  for (let k = 0; k < L.length; k++) for (let d = 0; d < 4; d++) { const q = i + L[k] + DIAG[d]; if (!((block[q] | open[q]) & bit)) { open[q] |= bit; f.an[c * MAXC + f.na[c]++] = q; } }
  f.used[c * 21 + p] = 1; f.left[c] -= L.length; f.cnt[c]++;
}
const BITS = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
// Plays the rest of the game quickly: big pieces first, preferring moves that open corners and shut rivals out.
function playOut(f, turn, rnd, foes) {
  const { block, open, an, na, used, tried, out } = f, fits = (L, i, bit) => { for (let k = 0; k < L.length; k++) if (block[i + L[k]] & bit) return false; return true; };
  let going = 4 - out[0] - out[1] - out[2] - out[3];
  for (let c = (turn + 1) & 3; going; c = (c + 1) & 3) {
    if (out[c]) continue;
    const bit = 1 << c, base = c * MAXC, rival = foes[c];
    let bp = -1, bi = 0, bl = null, bv = -1;
    // Forget corners that have been covered.
    for (let g = 0; g < 5 && bp < 0; g++) {
      const group = BY_SIZE[g], G = group.length;
      let found = 0;
      for (let t = 0; t < X.probe && found < X.samples; t++) {
        const p = group[rnd() * G | 0], u = c * 21 + p; if (used[u]) continue;
        const from = tried[u], n = na[c] - from; if (n <= 0) continue;
        const i = an[base + from + (rnd() * n | 0)]; if (block[i] & bit) continue;
        const L = LAY[p][rnd() * LAY[p].length | 0]; if (!fits(L, i, bit)) continue;
        let v = 0;
        for (let k = 0; k < L.length; k++) { const q = i + L[k]; v += BITS[open[q] & ~block[q] & rival] * X.shut; for (let d = 0; d < 4; d++) if (!((block[q + DIAG[d]] | open[q + DIAG[d]]) & bit)) v++; }
        found++; if (v > bv) { bv = v; bp = p; bi = i; bl = L; }
      }
      if (bp >= 0) break;
      // Nothing by chance: search properly, skipping corners already ruled out for that piece.
      for (let s = rnd() * G | 0, t = 0; t < G && bp < 0; t++, s++) {
        const p = group[s % G], u = c * 21 + p; if (used[u]) continue;
        const LP = LAY[p];
        find: for (let a = tried[u]; a < na[c]; a++) { const i = an[base + a]; if (!(block[i] & bit)) for (let k = 0; k < LP.length; k++) if (fits(LP[k], i, bit)) { bp = p; bi = i; bl = LP[k]; break find; } tried[u] = a + 1; }
      }
    }
    if (bp < 0) { out[c] = 1; going--; } else layFast(f, c, bp, bi, bl);
  }
}
/* Move tree: my move, the likely replies, my answers to those, and so on. Promising lines
   are searched deeper, and every line ends in a quickly played-out game. */
function genFast(f, c, foes) {
  const bit = 1 << c, { block, open } = f, out = [], seen = new Set(), early = f.cnt[c] < 5;
  for (let p = 20; p >= 0; p--) {
    const u = c * 21 + p; if (f.used[u]) continue;
    if (out.length > 40 && LEN[p] < 4) break; // small pieces are saved until they are needed
    for (let a = f.tried[u]; a < f.na[c]; a++) {
      const i = f.an[c * MAXC + a]; if (block[i] & bit) continue;
      next: for (let l = 0; l < LAY[p].length; l++) {
        const L = LAY[p][l]; for (let k = 0; k < L.length; k++) if (block[i + L[k]] & bit) continue next;
        const key = (LAYO[p][l] * W * W + i + L[0]) * 21 + p; if (seen.has(key)) continue; seen.add(key);
        let v = L.length * 3;
        for (let k = 0; k < L.length; k++) { const q = i + L[k]; v += BITS[open[q] & ~block[q] & foes] * .5; for (let d = 0; d < 4; d++) if (!((block[q + DIAG[d]] | open[q + DIAG[d]]) & bit)) v += .6; }
        if (early) v -= (Math.abs(i % W - 10.5) + Math.abs((i / W | 0) - 10.5)) * .7;
        out.push({ p, i, L, s: v, n: 0, sum: 0, node: null });
      }
    }
  }
  return out.sort((a, b) => b.s - a.s).slice(0, X.branch);
}
const LAYO = ORI.map(list => list.flatMap((o, i) => o.cells.map(() => i)));
function treeSearch(S, w, scored, rand, ms, games) {
  const c0 = S.turn, stop = Date.now() + ms, sides = S.seats.map((_, i) => coloursOf(S, i)), n = sides.length;
  const mates = k => (sides.find(cs => cs.includes(k)) || [k]).reduce((t, j) => t | 1 << j, 0), npc = S.npc.reduce((t, k) => t | 1 << k, 0);
  const mover = (f, c) => S.npc.includes(c) ? (f.cnt[c] + (S.n === 2 && c === 3 ? 1 : 0)) % S.n : sides.findIndex(cs => cs.includes(c));
  const foesOf = (f, c) => 15 & ~npc & ~mates(S.npc.includes(c) ? sides[mover(f, c)][0] : c), still = [0, 1, 2, 3].map(k => 15 & ~npc & ~mates(k));
  const root = toFast(S.b), f = newFast();
  const mk = (c, kids) => { const hi = kids.length ? kids[0].s : 0; for (const k of kids) k.pr = (k.s - hi) * X.pull; return { c, kids, n: 0 }; };
  const top = mk(c0, scored.slice(0, X.branch * 2).map(e => ({ m: e.m, p: e.m.p, i: at22(e.m.x, e.m.y), L: Int16Array.from(ORI[e.m.p][e.m.o].cells, q => q[1] * W + q[0]), s: e.s, n: 0, sum: 0, node: null })));
  if (top.kids.length === 1) return top.kids[0].m;
  const val = new Float64Array(n);
  for (let it = 0; it < games && (it % 16 || Date.now() < stop); it++) {
    copyFast(f, root); let node = top, c = c0; const path = [];
    while (node && node.kids.length) {
      const who = mover(f, c), K = node.kids, lim = Math.min(K.length, 3 + (node.n ** .5 * X.wide | 0)), ln = Math.log(node.n + 1);
      let pick = null, pv = -1e9;
      for (let j = 0; j < lim; j++) { const e = K[j]; if (!e.n) { pick = e; break; } const v = e.sum / e.n + X.curio * Math.sqrt(ln / e.n) + e.pr / (1 + e.n * X.fade); if (v > pv) { pv = v; pick = e; } }
      path.push(node, pick, who); layFast(f, c, pick.p, pick.i, pick.L);
      if (!pick.node) {
        if (pick.n < X.grow) break;
        for (let t = 0; t < 4 && !pick.node; t++) { c = (c + 1) & 3; if (f.out[c]) continue; const g = genFast(f, c, foesOf(f, c)); if (g.length) pick.node = mk(c, g); else f.out[c] = 1; }
        if (!pick.node) break;
        node = pick.node; continue;
      }
      node = pick.node; for (let k = (c + 1) & 3; k !== node.c; k = (k + 1) & 3) f.out[k] = 1; c = node.c;
    }
    playOut(f, c, rand, still); X.count++;
    for (let s = 0; s < n; s++) { val[s] = 0; for (const k of sides[s]) val[s] += f.left[k]; }
    for (let q = 0; q < path.length; q += 3) {
      const who = path[q + 2]; let best = 999, sum = 0;
      for (let s = 0; s < n; s++) if (s !== who) { sum += val[s]; if (val[s] < best) best = val[s]; }
      const me = val[who], d = (best + sum / (n - 1)) * .5 * X.spite - me;
      path[q].n++; path[q + 1].n++; path[q + 1].sum += d / 20 + (me < best ? X.edge : me > best ? -X.edge : 0);
    }
  }
  return top.kids.reduce((a, b) => b.n > a.n ? b : a).m;
}
const X = { spite: 1, branch: 32, wide: .9, curio: .3, fade: .05, grow: 4, pull: .06, edge: .15, probe: 14, samples: 3, shut: 4, count: 0 };
if (typeof module !== 'undefined') module.exports = { N, PIECES, ORI, newBoard, zones, whyNot, genMoves, put, left, newGame, reduce, seatOf, results, botMove, X, DEPTH, LOOKS, PLANS, isBot, coloursOf };
// Loaded as a worker, it thinks in the background so the board never freezes.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => postMessage({ id: e.data.id, m: botMove(e.data.S, e.data.level, e.data.ms) });
