// Pure block-puzzle logic (no React) – unit-tested in tests/blocks.test.ts.
// Board: N x N cells, 0 = empty, otherwise a colour index (1..). Pieces are lists of [row, col] offsets.

export const N = 8;
export type Board = number[];
export type Cell = [number, number];
export interface Piece { id: string; cells: Cell[]; color: number }

export const SHAPES: Cell[][] = [
  [[0, 0]],
  [[0, 0], [0, 1]], [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 1], [1, 1], [2, 1], [2, 0]], [[0, 0], [0, 1], [0, 2], [1, 0]], [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 1]], [[0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [1, 2]], [[0, 1], [0, 2], [1, 0], [1, 1]],
];
export const COLORS = 6;

export function emptyBoard(): Board { return new Array(N * N).fill(0); }

/** Deterministic PRNG (mulberry32) so a saved game can be resumed with the same piece sequence. */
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

export function makePiece(r: () => number, n: number): Piece {
  const shape = SHAPES[Math.floor(r() * SHAPES.length)];
  return { id: `p${n}`, cells: shape, color: 1 + Math.floor(r() * COLORS) };
}

export function canPlace(b: Board, p: Piece, row: number, col: number): boolean {
  for (const [dr, dc] of p.cells) {
    const r = row + dr, c = col + dc;
    if (r < 0 || c < 0 || r >= N || c >= N) return false;
    if (b[r * N + c]) return false;
  }
  return true;
}

export interface PlaceResult { board: Board; cleared: number; gained: number; clearedCells: number[] }

/** Places a piece, clears full rows and columns (simultaneously), returns score gained. */
export function place(b: Board, p: Piece, row: number, col: number): PlaceResult | null {
  if (!canPlace(b, p, row, col)) return null;
  const nb = b.slice();
  for (const [dr, dc] of p.cells) nb[(row + dr) * N + col + dc] = p.color;
  const fullRows: number[] = [], fullCols: number[] = [];
  for (let i = 0; i < N; i++) {
    let row = true, colFull = true;
    for (let j = 0; j < N; j++) { if (!nb[i * N + j]) row = false; if (!nb[j * N + i]) colFull = false; }
    if (row) fullRows.push(i);
    if (colFull) fullCols.push(i);
  }
  const clear = new Set<number>();
  for (const r of fullRows) for (let j = 0; j < N; j++) clear.add(r * N + j);
  for (const c of fullCols) for (let j = 0; j < N; j++) clear.add(j * N + c);
  clear.forEach((i) => (nb[i] = 0));
  const lines = fullRows.length + fullCols.length;
  // points: one per placed cell, 10 per line, combo bonus for several lines at once
  const gained = p.cells.length + lines * 10 + (lines > 1 ? (lines - 1) * 10 : 0);
  return { board: nb, cleared: lines, gained, clearedCells: [...clear] };
}

export function fitsAnywhere(b: Board, p: Piece): boolean {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(b, p, r, c)) return true;
  return false;
}

/** Game over when none of the remaining tray pieces fits anywhere. */
export function isGameOver(b: Board, tray: (Piece | null)[]): boolean {
  const left = tray.filter(Boolean) as Piece[];
  return left.length > 0 && !left.some((p) => fitsAnywhere(b, p));
}

export function pieceSize(p: Piece): { rows: number; cols: number } {
  return { rows: Math.max(...p.cells.map((c) => c[0])) + 1, cols: Math.max(...p.cells.map((c) => c[1])) + 1 };
}

export interface Game { board: Board; tray: (Piece | null)[]; score: number; seed: number; drawn: number; over: boolean }

export function newGame(seed: number): Game {
  const r = rng(seed);
  const tray = [makePiece(r, 0), makePiece(r, 1), makePiece(r, 2)];
  return { board: emptyBoard(), tray, score: 0, seed, drawn: 3, over: false };
}

/** Next three pieces, reproducible from seed + count already drawn. */
export function refill(g: Game): (Piece | null)[] {
  const r = rng(g.seed);
  for (let i = 0; i < g.drawn * 2; i++) r(); // each makePiece consumes two random numbers
  return [makePiece(r, g.drawn), makePiece(r, g.drawn + 1), makePiece(r, g.drawn + 2)];
}

export function play(g: Game, slot: number, row: number, col: number): { game: Game; result: PlaceResult } | null {
  const p = g.tray[slot];
  if (!p || g.over) return null;
  const res = place(g.board, p, row, col);
  if (!res) return null;
  let tray = g.tray.map((x, i) => (i === slot ? null : x));
  let drawn = g.drawn;
  if (tray.every((x) => !x)) { tray = refill(g); drawn += 3; }
  const next: Game = { ...g, board: res.board, tray, score: g.score + res.gained, drawn, over: false };
  next.over = isGameOver(next.board, next.tray);
  return { game: next, result: res };
}

export function isValidGame(g: unknown): g is Game {
  const x = g as Game;
  return !!x && Array.isArray(x.board) && x.board.length === N * N && Array.isArray(x.tray) && x.tray.length === 3 && typeof x.score === 'number';
}
