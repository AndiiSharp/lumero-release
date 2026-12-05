// node --test apps/memory/tests  (Node ≥ 23: .ts per Type-Stripping)
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, SYMBOLS, duoResult, flip, hideMismatch, isValidPairsGame, newPairsGame, symName, updateBest } from '../src/screens/pairsLogic.ts';

const pairOf = (g, i) => g.cards.findIndex((c, j) => j !== i && c.sym === g.cards[i].sym);
const otherThan = (g, i) => g.cards.findIndex((c, j) => j !== i && c.sym !== g.cards[i].sym && !c.matched);

test('Austeilen: jedes Symbol genau zweimal, reproduzierbar', () => {
  for (const l of Object.keys(LEVELS)) {
    const g = newPairsGame(l, 99);
    const n = LEVELS[l].cols * LEVELS[l].rows;
    assert.equal(g.cards.length, n);
    const counts = {};
    g.cards.forEach((c) => (counts[c.sym] = (counts[c.sym] || 0) + 1));
    assert.ok(Object.values(counts).every((x) => x === 2));
    assert.deepEqual(newPairsGame(l, 99), g);
  }
});

test('Solo: Paar bleibt offen, falsches Paar wird verdeckt, dritter Tipp schließt', () => {
  let g = newPairsGame('Leicht', 5);
  const a = 0, b = pairOf(g, 0);
  g = flip(g, a).game; const r = flip(g, b);
  assert.equal(r.mismatch, false); g = r.game;
  assert.ok(g.cards[a].matched && g.cards[b].matched);
  assert.equal(g.moves, 1);
  const x = g.cards.findIndex((c) => !c.matched), y = otherThan(g, x);
  g = flip(g, x).game; const m = flip(g, y);
  assert.equal(m.mismatch, true); g = m.game;
  assert.equal(g.open.length, 2);
  const z = g.cards.findIndex((c, i) => !c.matched && i !== x && i !== y);
  g = flip(g, z).game;
  assert.deepEqual(g.open, [z], 'dritter Tipp schließt das falsche Paar');
  assert.deepEqual(hideMismatch(flip(flip(newPairsGame('Leicht', 5), x).game, y).game).open, []);
  assert.equal(g.players, undefined, 'Solo bleibt im Format von 1.1.0');
});

test('Zu zweit: Punkt und erneuter Zug bei Paar, Wechsel bei Fehlgriff', () => {
  let g = newPairsGame('Leicht', 7, 2);
  assert.ok(isValidPairsGame(g));
  assert.deepEqual(g.scores, [0, 0]); assert.equal(g.turn, 0);
  g = flip(flip(g, 0).game, pairOf(g, 0)).game;
  assert.deepEqual(g.scores, [1, 0]); assert.equal(g.turn, 0, 'nach Paar nochmal dran');
  const x = g.cards.findIndex((c) => !c.matched), y = otherThan(g, x);
  g = flip(flip(g, x).game, y).game;
  assert.equal(g.turn, 1, 'nach Fehlgriff ist Spieler 2 dran');
  assert.deepEqual(g.scores, [1, 0]);
});

test('Zu zweit: komplette Partie endet mit richtigem Ergebnis', () => {
  for (let seed = 1; seed <= 40; seed++) {
    let g = newPairsGame('Schwer', seed, 2);
    let guard = 0;
    while (!g.won && guard++ < 500) {
      const i = g.cards.findIndex((c) => !c.matched);
      // abwechselnd absichtlich daneben greifen, damit beide Spieler punkten
      const wrong = guard % 3 === 0 ? otherThan(g, i) : -1;
      g = flip(g, i).game;
      g = flip(g, wrong >= 0 ? wrong : pairOf(g, i)).game;
    }
    assert.ok(g.won);
    assert.equal(g.scores[0] + g.scores[1], 10);
    const [a, b] = g.scores;
    assert.equal(duoResult(g), a === b ? `Unentschieden, ${a} : ${b}` : `Spieler ${a > b ? 1 : 2} gewinnt, ${Math.max(a, b)} : ${Math.min(a, b)}`);
  }
  assert.equal(duoResult(newPairsGame('Leicht', 1)), null);
});

test('Alte Spielstände (1.1.0) bleiben gültig; kaputtes Zweierformat nicht', () => {
  const old = { level: 'Mittel', cards: newPairsGame('Mittel', 3).cards, open: [], moves: 4, seconds: 30, won: false, seed: 3 };
  assert.ok(isValidPairsGame(old));
  assert.equal(isValidPairsGame({ ...old, players: 2 }), false);
  assert.deepEqual(updateBest(undefined, { ...old, moves: 9, seconds: 40 }), { wins: 1, moves: 9, seconds: 40 });
});

test('VoiceOver-Namen für alle Symbole deutsch', () => {
  for (const s of SYMBOLS) assert.notEqual(symName(s), s, s);
});
