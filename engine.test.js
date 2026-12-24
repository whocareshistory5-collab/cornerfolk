// Run with: node engine.test.js
const E = require('./web/engine.js'), A = require('assert');
function play(n, two, scoring) {
  const S = E.newGame(), go = a => E.reduce(S, { by: 'me', at: 0, a });
  A(go({ t: 'new', n, two, scoring, seats: Array(n).fill({}) }));
  while (S.phase === 'play') A(go({ t: 'move', ply: S.ply, ...E.botMove(S, 'medium') }));
  return S;
}
const takers = (S, c) => S.moves.filter(m => m.c === c).map(m => m.seat);
let S = play(2, 'shared');
takers(S, 0).forEach(s => A.equal(s, 0)); takers(S, 1).forEach(s => A.equal(s, 1));
takers(S, 2).forEach((s, i) => A.equal(s, i % 2)); takers(S, 3).forEach((s, i) => A.equal(s, (i + 1) % 2));
E.results(S).forEach(r => { A.deepEqual(r.cs, [r.seat]); A.equal(r.score, E.left(S.b, r.seat)); });
for (const two of ['two', undefined]) { S = play(2, two); S.moves.forEach(m => A.equal(m.seat, m.c % 2)); E.results(S).forEach(r => A.equal(r.score, E.left(S.b, r.seat) + E.left(S.b, r.seat + 2))); }
S = play(3); takers(S, 3).forEach((s, i) => A.equal(s, i % 3)); A.equal(E.results(S).length, 3); E.results(S).forEach(r => A.deepEqual(r.cs, [r.seat]));
S = play(4); S.moves.forEach(m => A.equal(m.seat, m.c));
// Every level only ever offers legal moves, in every kind of game.
for (const level of ['easy', 'medium', 'tricky', 'hard', 'expert']) for (const [n, two] of [[2, 'shared'], [2, 'two'], [3], [4]]) {
  const G = E.newGame(); E.reduce(G, { by: 'me', at: 0, a: { t: 'new', n, two, seats: Array(n).fill({}) } });
  while (G.phase === 'play') A(E.reduce(G, { by: 'me', at: 0, a: { t: 'move', ply: G.ply, ...E.botMove(G, level, 25) } }), level);
}
console.log('all rules tests passed');
