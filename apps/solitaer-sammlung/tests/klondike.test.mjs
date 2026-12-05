// node --test apps/solitaer-sammlung/tests  (Node ≥ 23: .ts wird per Type-Stripping geladen)
import test from 'node:test';
import assert from 'node:assert/strict';
import { autoStep, bestTarget, canAutoComplete, deal, drawCards, findHint, isValidKlondike, move, picked } from '../src/screens/klondike.ts';

const C = (s, r, up = true) => ({ s, r, up });
const empty = () => ({ stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []], draw: 1, moves: 0, seconds: 0, recycles: 0, seed: 1, won: false });

test('Austeilen: 52 Karten, 7 Spalten, reproduzierbar', () => {
  const a = deal(42), b = deal(42);
  assert.ok(isValidKlondike(a));
  assert.deepEqual(a, b);
  assert.deepEqual(a.tab.map((p) => p.length), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(a.stock.length, 24);
});

test('Tipp: Ass auf Ablagestapel hat Vorrang', () => {
  const g = empty();
  g.tab[0] = [C(0, 5, false), C(1, 1)];
  g.tab[1] = [C(3, 9)];
  g.stock = [C(2, 4, false)];
  const h = findHint(g);
  assert.equal(h.kind, 'move');
  assert.deepEqual(h.src, { kind: 'tab', i: 0, at: 1 });
  assert.equal(h.dst.kind, 'found');
  assert.ok(move(g, h.src, h.dst), 'Tipp ist ein legaler Zug');
});

test('Tipp: Folge verschieben, die eine verdeckte Karte freilegt', () => {
  const g = empty();
  g.tab[0] = [C(0, 13, false), C(1, 7)]; // Herz 7 auf verdeckter Karte
  g.tab[1] = [C(3, 8)];                   // Kreuz 8
  g.stock = [C(2, 4, false)];
  const h = findHint(g);
  assert.deepEqual(h, { kind: 'move', src: { kind: 'tab', i: 0, at: 1 }, dst: { kind: 'tab', i: 1 } });
});

test('Tipp: sonst ziehen; ohne Stapel und Züge null', () => {
  const g = empty();
  g.tab[0] = [C(0, 13, false), C(1, 7)];
  g.tab[1] = [C(3, 2, false), C(2, 9)];
  g.found[0] = [C(0, 1)];
  g.stock = [C(2, 4, false)];
  assert.deepEqual(findHint(g), { kind: 'draw' });
  g.stock = [];
  assert.equal(findHint(g), null);
});

test('Tipps führen über viele Partien nie zu illegalen Zügen', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let g = deal(seed);
    for (let i = 0; i < 300; i++) {
      const h = findHint(g);
      if (!h) break;
      const n = h.kind === 'draw' ? drawCards(g) : move(g, h.src, h.dst);
      assert.ok(n, `Seed ${seed}, Schritt ${i}: Tipp nicht ausführbar`);
      assert.ok(isValidKlondike(n));
      g = n;
      if (g.won) break;
    }
  }
});

test('Automatisch beenden: gewinnt aus offener Endstellung', () => {
  const g = empty();
  for (let s = 0; s < 4; s++) g.found[s] = Array.from({ length: 10 }, (_, i) => C(s, i + 1));
  g.tab[0] = [C(0, 13), C(1, 12), C(0, 11)];
  g.tab[1] = [C(1, 13), C(0, 12), C(1, 11)];
  g.tab[2] = [C(2, 13), C(3, 12), C(2, 11)];
  g.tab[3] = [C(3, 13), C(2, 12), C(3, 11)];
  assert.ok(isValidKlondike(g));
  assert.ok(canAutoComplete(g));
  let cur = g, n = 0;
  while (!cur.won) { const nx = autoStep(cur); assert.ok(nx); cur = nx; n++; }
  assert.equal(n, 12);
  assert.ok(picked(cur, { kind: 'found', i: 0 }).length === 1);
  assert.equal(findHint(cur), null, 'nach dem Sieg kein Tipp');
});
