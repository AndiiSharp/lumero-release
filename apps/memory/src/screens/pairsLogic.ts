// Pure memory-game logic (no React) – unit-tested in tests/pairs.test.ts.
export type Level = 'Leicht' | 'Mittel' | 'Schwer';
export const LEVELS: Record<Level, { cols: number; rows: number }> = {
  Leicht: { cols: 3, rows: 4 },  // 6 pairs
  Mittel: { cols: 4, rows: 4 },  // 8 pairs
  Schwer: { cols: 4, rows: 5 },  // 10 pairs
};
// Symbols are system emoji (no third-party artwork); chosen to be easy to tell apart.
export const SYMBOLS = ['🍎', '🌻', '🐢', '⚓', '🎈', '🌙', '🍋', '🦊', '🎵', '❄️', '🚲', '🐝'];

export interface Card { id: number; sym: string; matched: boolean }
export interface PairsGame { level: Level; cards: Card[]; open: number[]; moves: number; seconds: number; won: boolean; seed: number }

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

export function newPairsGame(level: Level, seed: number): PairsGame {
  const { cols, rows } = LEVELS[level];
  const pairs = (cols * rows) / 2;
  const r = rng(seed);
  const pool = [...SYMBOLS];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const syms = pool.slice(0, pairs);
  const deck = [...syms, ...syms];
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return { level, cards: deck.map((sym, id) => ({ id, sym, matched: false })), open: [], moves: 0, seconds: 0, won: false, seed };
}

/**
 * Flip a card. Returns the new state and whether the two open cards must be hidden again later.
 * Rules: max two open cards; flipping a third first hides a pending mismatch; matched/open cards are ignored.
 */
export function flip(g: PairsGame, idx: number): { game: PairsGame; mismatch: boolean } {
  const c = g.cards[idx];
  if (!c || c.matched || g.won || g.open.includes(idx)) return { game: g, mismatch: false };
  let open = g.open.length >= 2 ? [] : g.open; // a pending mismatch is closed by the next tap
  open = [...open, idx];
  if (open.length < 2) return { game: { ...g, open }, mismatch: false };
  const [a, b] = open;
  const moves = g.moves + 1;
  if (g.cards[a].sym === g.cards[b].sym) {
    const cards = g.cards.map((x, i) => (i === a || i === b ? { ...x, matched: true } : x));
    const won = cards.every((x) => x.matched);
    return { game: { ...g, cards, open: [], moves, won }, mismatch: false };
  }
  return { game: { ...g, open, moves }, mismatch: true };
}

export function hideMismatch(g: PairsGame): PairsGame {
  return g.open.length === 2 ? { ...g, open: [] } : g;
}

export function pairsFound(g: PairsGame): number { return g.cards.filter((c) => c.matched).length / 2; }
export function totalPairs(g: PairsGame): number { return g.cards.length / 2; }

export interface Best { moves: number | null; seconds: number | null; wins: number }
export function updateBest(b: Best | undefined, g: PairsGame): Best {
  const cur = b ?? { moves: null, seconds: null, wins: 0 };
  return {
    wins: cur.wins + 1,
    moves: cur.moves === null ? g.moves : Math.min(cur.moves, g.moves),
    seconds: cur.seconds === null ? g.seconds : Math.min(cur.seconds, g.seconds),
  };
}

export function isValidPairsGame(x: unknown): x is PairsGame {
  const g = x as PairsGame;
  return !!g && Array.isArray(g.cards) && g.cards.length >= 12 && Array.isArray(g.open) && typeof g.moves === 'number' && !!LEVELS[g.level];
}

export function clock(s: number): string { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
