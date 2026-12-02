// Tile-matching solitaire on a small pyramid – pure logic, unit-tested in tests/stones.test.ts.
// A tile is free when nothing lies on it and its left or right neighbour on the same layer is missing.
// Boards are generated backwards from a valid removal order, so every new deal is solvable.

export interface Pos { z: number; r: number; c: number } // c and r in full-tile units, upper layers are offset by whole tiles
export interface Tile extends Pos { id: number; sym: number; gone: boolean }
export interface Stones { tiles: Tile[]; moves: number; seconds: number; seed: number; won: boolean; shuffles: number; hints: number }

// Symbols: own simple glyph set (no traditional tile artwork).
export const SYMBOLS = ['🌸', '🍀', '🌙', '⭐', '🔥', '💧', '🍁', '🐚', '🍒', '🔔', '🎐', '🪁', '🌵', '🍄', '🐟', '🦋', '🌈', '❄️', '🍇', '🎲', '🧩', '🎵', '🪶', '⚓', '🌻', '🦉', '🍋', '🔷'];

/** Pyramid: 6x6, 4x4, 2x2, 1 on top would be odd -> 6x6 + 4x4 + 2x2 = 56 tiles = 28 pairs. */
export function layout(): Pos[] {
  const out: Pos[] = [];
  const layer = (z: number, n: number, off: number) => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push({ z, r: r + off, c: c + off }); };
  layer(0, 6, 0); layer(1, 4, 1); layer(2, 2, 2);
  return out;
}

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

const key = (z: number, r: number, c: number) => `${z}|${r}|${c}`;

export function isFree(tiles: Tile[], t: Tile): boolean {
  if (t.gone) return false;
  const live = new Set(tiles.filter((x) => !x.gone).map((x) => key(x.z, x.r, x.c)));
  if (live.has(key(t.z + 1, t.r, t.c))) return false;
  const left = live.has(key(t.z, t.r, t.c - 1));
  const right = live.has(key(t.z, t.r, t.c + 1));
  return !left || !right;
}

export function freeTiles(tiles: Tile[]): Tile[] { return tiles.filter((t) => isFree(tiles, t)); }

/** Assign symbols to the given (live) positions by repeatedly removing two random free tiles. Null if stuck. */
function assign(positions: Pos[], rand: () => number, symbolPool: number[]): Tile[] | null {
  const tiles: Tile[] = positions.map((p, id) => ({ ...p, id, sym: -1, gone: false }));
  const work = tiles.map((t) => ({ ...t }));
  let pair = 0;
  while (work.some((t) => !t.gone)) {
    const free = freeTiles(work);
    if (free.length < 2) return null;
    const i = Math.floor(rand() * free.length);
    let j = Math.floor(rand() * (free.length - 1));
    if (j >= i) j++;
    const sym = symbolPool[pair % symbolPool.length];
    pair++;
    for (const f of [free[i], free[j]]) { f.gone = true; tiles[f.id].sym = sym; }
  }
  return tiles;
}

export function newStones(seed: number): Stones {
  const pos = layout();
  for (let attempt = 0; attempt < 200; attempt++) {
    const rand = rng(seed + attempt * 7919);
    const pool = SYMBOLS.map((_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const tiles = assign(pos, rand, pool);
    if (tiles) return { tiles, moves: 0, seconds: 0, seed, won: false, shuffles: 0, hints: 0 };
  }
  throw new Error('could not generate');
}

export function canMatch(tiles: Tile[], a: number, b: number): boolean {
  if (a === b) return false;
  const ta = tiles[a], tb = tiles[b];
  return !!ta && !!tb && ta.sym === tb.sym && isFree(tiles, ta) && isFree(tiles, tb);
}

export function remove(g: Stones, a: number, b: number): Stones | null {
  if (!canMatch(g.tiles, a, b)) return null;
  const tiles = g.tiles.map((t) => (t.id === a || t.id === b ? { ...t, gone: true } : t));
  return { ...g, tiles, moves: g.moves + 1, won: tiles.every((t) => t.gone) };
}

export function findPair(tiles: Tile[]): [number, number] | null {
  const free = freeTiles(tiles);
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (free[i].sym === free[j].sym) return [free[i].id, free[j].id];
  return null;
}

/** Re-deal the symbols of the remaining tiles so that the rest is solvable again (positions stay). */
export function reshuffle(g: Stones, seed: number): Stones {
  const live = g.tiles.filter((t) => !t.gone);
  const syms = live.map((t) => t.sym);
  const pairsSyms: number[] = [];
  const seen = new Map<number, number>();
  for (const s of syms) { const n = (seen.get(s) ?? 0) + 1; seen.set(s, n); if (n % 2 === 0) pairsSyms.push(s); }
  for (let attempt = 0; attempt < 200; attempt++) {
    const rand = rng(seed + attempt * 104729);
    const pool = [...pairsSyms];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const assigned = assign(live.map(({ z, r, c }) => ({ z, r, c })), rand, pool);
    if (!assigned) continue;
    const tiles = g.tiles.map((t) => ({ ...t }));
    live.forEach((t, k) => { tiles[t.id].sym = assigned[k].sym; });
    return { ...g, tiles, shuffles: g.shuffles + 1 };
  }
  return g;
}

export function remaining(g: Stones): number { return g.tiles.filter((t) => !t.gone).length; }

export function isValidStones(x: unknown): x is Stones {
  const g = x as Stones;
  return !!g && Array.isArray(g.tiles) && g.tiles.length === layout().length && typeof g.moves === 'number';
}
