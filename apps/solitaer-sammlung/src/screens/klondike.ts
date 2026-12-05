// Klondike patience – pure logic (no React), unit-tested in tests/klondike.test.ts.
export interface Card { s: number; r: number; up: boolean } // s: 0 ♠, 1 ♥, 2 ♦, 3 ♣ ; r: 1..13
export interface Klondike {
  stock: Card[]; waste: Card[]; found: Card[][]; tab: Card[][];
  draw: 1 | 3; moves: number; seconds: number; recycles: number; seed: number; won: boolean;
}
export type Src = { kind: 'waste' } | { kind: 'found'; i: number } | { kind: 'tab'; i: number; at: number };
export type Dst = { kind: 'found'; i: number } | { kind: 'tab'; i: number };

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'];
export const isRed = (c: Card) => c.s === 1 || c.s === 2;
export const label = (c: Card) => `${RANKS[c.r]}${SUITS[c.s]}`;
export const SUIT_NAMES = ['Pik', 'Herz', 'Karo', 'Kreuz'];
export const RANK_NAMES = ['', 'Ass', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Bube', 'Dame', 'König'];
export const speak = (c: Card) => `${SUIT_NAMES[c.s]} ${RANK_NAMES[c.r]}`;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deal(seed: number, draw: 1 | 3 = 1): Klondike {
  const deck: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
  const rand = rng(seed);
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const tab: Card[][] = [];
  let k = 0;
  for (let i = 0; i < 7; i++) {
    const pile: Card[] = [];
    for (let j = 0; j <= i; j++) pile.push({ ...deck[k++], up: j === i });
    tab.push(pile);
  }
  return { stock: deck.slice(k).map((c) => ({ ...c, up: false })), waste: [], found: [[], [], [], []], tab, draw, moves: 0, seconds: 0, recycles: 0, seed, won: false };
}

const top = <T,>(a: T[]) => a[a.length - 1];

export function canFound(c: Card, f: Card[]): boolean {
  const t = top(f);
  return t ? t.s === c.s && c.r === t.r + 1 : c.r === 1;
}
export function canTab(c: Card, pile: Card[]): boolean {
  const t = top(pile);
  if (!t) return c.r === 13;
  return t.up && isRed(t) !== isRed(c) && c.r === t.r - 1;
}

/** Cards that would move from a source (a run for tableau, else one card). */
export function picked(g: Klondike, src: Src): Card[] {
  if (src.kind === 'waste') return g.waste.length ? [top(g.waste)] : [];
  if (src.kind === 'found') return g.found[src.i].length ? [top(g.found[src.i])] : [];
  const pile = g.tab[src.i];
  if (src.at < 0 || src.at >= pile.length || !pile[src.at].up) return [];
  return pile.slice(src.at);
}

export function canMove(g: Klondike, src: Src, dst: Dst): boolean {
  const cards = picked(g, src);
  if (!cards.length) return false;
  if (dst.kind === 'found') return cards.length === 1 && src.kind !== 'found' && canFound(cards[0], g.found[dst.i]);
  if (src.kind === 'tab' && src.i === dst.i) return false;
  return canTab(cards[0], g.tab[dst.i]);
}

const clone = (g: Klondike): Klondike => ({ ...g, stock: [...g.stock], waste: [...g.waste], found: g.found.map((f) => [...f]), tab: g.tab.map((p) => p.map((c) => ({ ...c }))) });

export function move(g: Klondike, src: Src, dst: Dst): Klondike | null {
  if (!canMove(g, src, dst)) return null;
  const n = clone(g);
  let cards: Card[];
  if (src.kind === 'waste') cards = [n.waste.pop()!];
  else if (src.kind === 'found') cards = [n.found[src.i].pop()!];
  else cards = n.tab[src.i].splice(src.at);
  if (dst.kind === 'found') n.found[dst.i].push(cards[0]);
  else n.tab[dst.i].push(...cards);
  if (src.kind === 'tab') { const t = top(n.tab[src.i]); if (t && !t.up) t.up = true; }
  n.moves++;
  n.won = n.found.every((f) => f.length === 13);
  return n;
}

/** Tap on the stock: turn 1 or 3 cards, or recycle the waste when the stock is empty. */
export function drawCards(g: Klondike): Klondike | null {
  if (!g.stock.length && !g.waste.length) return null;
  const n = clone(g);
  if (!n.stock.length) {
    n.stock = n.waste.reverse().map((c) => ({ ...c, up: false }));
    n.waste = [];
    n.recycles++;
  } else {
    for (let i = 0; i < n.draw && n.stock.length; i++) n.waste.push({ ...n.stock.pop()!, up: true });
  }
  n.moves++;
  return n;
}

/** Best destination for a tapped card/run: foundation first (single card), then a tableau pile (non-empty before empty). */
export function bestTarget(g: Klondike, src: Src): Dst | null {
  const cards = picked(g, src);
  if (!cards.length) return null;
  if (cards.length === 1 && src.kind !== 'found') {
    const fi = g.found.findIndex((f) => canFound(cards[0], f));
    if (fi >= 0) return { kind: 'found', i: fi };
  }
  const order = [...g.tab.keys()].sort((a, b) => Number(g.tab[a].length === 0) - Number(g.tab[b].length === 0));
  for (const i of order) {
    if (src.kind === 'tab' && i === src.i) continue;
    // moving a king from an otherwise empty pile to another empty pile is pointless
    if (src.kind === 'tab' && src.at === 0 && g.tab[i].length === 0) continue;
    if (canMove(g, src, { kind: 'tab', i })) return { kind: 'tab', i };
  }
  return null;
}

export type Hint = { kind: 'move'; src: Src; dst: Dst } | { kind: 'draw' } | null;

/**
 * Sinnvoller nächster Zug für „Tipp“. Reihenfolge: auf Ablagestapel, Karte aufdecken, Ablage ins Spiel,
 * König in leere Spalte (nur wenn darunter etwas aufgedeckt wird), sonst ziehen. null = kein Zug mehr möglich.
 */
export function findHint(g: Klondike): Hint {
  if (g.won) return null;
  const tabSrc: Src[] = [];
  g.tab.forEach((p, i) => p.forEach((c, at) => { if (c.up) tabSrc.push({ kind: 'tab', i, at }); }));
  // 1. Ablagestapel (oberste Spaltenkarte oder Ablage)
  for (const src of [...tabSrc.filter((s) => s.kind === 'tab' && s.at === g.tab[s.i].length - 1), ...(g.waste.length ? [{ kind: 'waste' } as Src] : [])]) {
    const c = picked(g, src)[0];
    const fi = g.found.findIndex((f) => canFound(c, f));
    if (fi >= 0) return { kind: 'move', src, dst: { kind: 'found', i: fi } };
  }
  // 2. Folge verschieben, die eine verdeckte Karte freilegt
  for (const src of tabSrc) {
    if (src.kind !== 'tab' || src.at === 0 || g.tab[src.i][src.at - 1].up) continue;
    for (let i = 0; i < 7; i++) if (canMove(g, src, { kind: 'tab', i })) return { kind: 'move', src, dst: { kind: 'tab', i } };
  }
  // 3. Ablage ins Spiel
  if (g.waste.length) for (let i = 0; i < 7; i++) if (canMove(g, { kind: 'waste' }, { kind: 'tab', i })) return { kind: 'move', src: { kind: 'waste' }, dst: { kind: 'tab', i } };
  // 4. ziehen bzw. Ablage zurücklegen, solange es noch Karten gibt
  if (g.stock.length || g.waste.length) return { kind: 'draw' };
  return null;
}

export function canAutoComplete(g: Klondike): boolean {
  return !g.won && g.stock.length === 0 && g.waste.length === 0 && g.tab.every((p) => p.every((c) => c.up));
}

/** One automatic step to a foundation (used repeatedly for the finish animation). */
export function autoStep(g: Klondike): Klondike | null {
  for (let i = 0; i < 7; i++) {
    const p = g.tab[i];
    if (!p.length) continue;
    const t = bestTarget(g, { kind: 'tab', i, at: p.length - 1 });
    if (t && t.kind === 'found') return move(g, { kind: 'tab', i, at: p.length - 1 }, t);
  }
  if (g.waste.length) { const t = bestTarget(g, { kind: 'waste' }); if (t && t.kind === 'found') return move(g, { kind: 'waste' }, t); }
  return null;
}

export function isValidKlondike(x: unknown): x is Klondike {
  const g = x as Klondike;
  if (!g || !Array.isArray(g.tab) || g.tab.length !== 7 || !Array.isArray(g.found) || g.found.length !== 4) return false;
  const count = g.stock.length + g.waste.length + g.found.reduce((a, f) => a + f.length, 0) + g.tab.reduce((a, p) => a + p.length, 0);
  return count === 52;
}
