/**
 * Sudoku core (pure TypeScript, unit-tested in tests/sudoku.test.ts).
 * Boards are flat arrays of 81 numbers, 0 = empty. Candidates are 9-bit masks (bit d-1 = digit d).
 * Every generated puzzle is checked for a unique solution before it is handed out.
 */
export type Board = number[];
export type Difficulty = 'Leicht' | 'Mittel' | 'Schwer';

/** Target number of givens per difficulty (fewer givens = harder). */
export const CLUES: Record<Difficulty, number> = { Leicht: 40, Mittel: 32, Schwer: 26 };

const ROW = (i: number) => Math.floor(i / 9);
const COL = (i: number) => i % 9;
const BOX = (i: number) => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);

/** The 20 cells that share a row, column or box with cell i. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const out: number[] = [];
  for (let j = 0; j < 81; j++) if (j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))) out.push(j);
  return out;
});

/** Small seeded RNG (mulberry32) so tests can reproduce a puzzle. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function candidates(b: Board, i: number): number {
  let used = 0;
  for (const p of PEERS[i]) if (b[p]) used |= 1 << (b[p] - 1);
  return ~used & 0x1ff;
}

const bits = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

/**
 * Counts solutions up to `limit` (2 is enough to prove uniqueness). Picks the empty cell with the
 * fewest candidates first, which keeps the search fast enough for a phone.
 */
export function countSolutions(board: Board, limit = 2, out?: Board[], rand?: () => number): number {
  const b = board.slice();
  let found = 0;
  const go = (): boolean => {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (b[i]) continue;
      const m = candidates(b, i);
      const n = bits(m);
      if (n === 0) return false;
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n === 1) break; }
    }
    if (best < 0) {
      found++;
      if (out && out.length === 0) out.push(b.slice());
      return found >= limit;
    }
    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) if (bestMask & (1 << (d - 1))) digits.push(d);
    if (rand) for (let k = digits.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [digits[k], digits[j]] = [digits[j], digits[k]]; }
    for (const d of digits) {
      b[best] = d;
      if (go()) return true;
    }
    b[best] = 0;
    return false;
  };
  go();
  return found;
}

export function solve(board: Board): Board | null {
  const out: Board[] = [];
  countSolutions(board, 1, out);
  return out[0] ?? null;
}

/** Generates a puzzle with exactly one solution. Returns givens and the solution. */
export function generate(diff: Difficulty, seed = Date.now()): { puzzle: Board; solution: Board } {
  const rand = rng(seed);
  const full: Board[] = [];
  countSolutions(new Array(81).fill(0), 1, full, rand);
  const solution = full[0];
  const puzzle = solution.slice();
  const order = Array.from({ length: 81 }, (_, i) => i);
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  let clues = 81;
  for (const i of order) {
    if (clues <= CLUES[diff]) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, 2) !== 1) puzzle[i] = keep; // removing this cell would allow a second solution
    else clues--;
  }
  return { puzzle, solution };
}

/** Cells whose value clashes with a peer (rule conflict, independent of the solution). */
export function conflicts(b: Board): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (!b[i]) continue;
    for (const p of PEERS[i]) if (b[p] === b[i]) { out.add(i); break; }
  }
  return out;
}

/** Solved = every cell filled and no rule conflict (not merely "all cells full"). */
export function isSolved(b: Board): boolean {
  return b.every((v) => v >= 1 && v <= 9) && conflicts(b).size === 0;
}

/** How often each digit is already placed (for the number pad). */
export function digitCounts(b: Board): number[] {
  const c = new Array(10).fill(0);
  for (const v of b) c[v]++;
  return c;
}

/** Validates a stored game so a broken save never crashes the app or replaces another game. */
export function isValidSave(g: any): boolean {
  const ok = (a: any) => Array.isArray(a) && a.length === 81 && a.every((v: any) => Number.isInteger(v) && v >= 0 && v <= 9);
  return !!g && ok(g.puzzle) && ok(g.solution) && ok(g.values) && Array.isArray(g.notes) && g.notes.length === 81
    && g.solution.every((v: number) => v > 0) && g.puzzle.every((v: number, i: number) => v === 0 || v === g.solution[i]);
}
