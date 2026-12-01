import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useStored } from '../kit';
import { conflicts as findConflicts, generate, isSolved, isValidSave, PEERS, type Board, type Difficulty } from './sudokuLogic';

export interface Game {
  id: string;
  difficulty: Difficulty;
  puzzle: Board;
  solution: Board;
  values: Board;
  notes: number[];
  hints: number;
  elapsed: number;
  solved: boolean;
  history: { values: Board; notes: number[] }[];
}

export interface Stats { solved: Record<Difficulty, number>; best: Record<Difficulty, number | null>; noHint: number }
export const EMPTY_STATS: Stats = { solved: { Leicht: 0, Mittel: 0, Schwer: 0 }, best: { Leicht: null, Mittel: null, Schwer: null }, noHint: 0 };

const MAX_UNDO = 120;

/** Game state, persisted after every move. Timer runs only while the app is in the foreground and `active`. */
export function useSudokuGame(active: boolean) {
  const [raw, setRaw, ready] = useStored<Game | null>('lumero:sudoku:game', null);
  const [stats, setStats] = useStored<Stats>('lumero:sudoku:stats', EMPTY_STATS);
  // The clock lives under its own small key: the game (with undo history) is only written on moves.
  const [time, setTime] = useStored<{ id: string; elapsed: number }>('lumero:sudoku:time', { id: '', elapsed: 0 });
  const valid = raw && isValidSave(raw) ? raw : null;
  const elapsed = valid ? (time.id === valid.id ? time.elapsed : valid.elapsed) : 0;
  const game = valid ? { ...valid, elapsed } : null;
  const gameRef = useRef(game);
  gameRef.current = game;

  // Timer: +1 s while visible, foregrounded and unsolved. Persisted, so Home/Resume keeps the time.
  useEffect(() => {
    if (!active || !game || game.solved) return;
    let fg = AppState.currentState === 'active';
    const sub = AppState.addEventListener('change', (s) => { fg = s === 'active'; });
    const id = setInterval(() => {
      const g = gameRef.current;
      if (fg && g && !g.solved) setTime({ id: g.id, elapsed: g.elapsed + 1 });
    }, 1000);
    return () => { clearInterval(id); sub.remove(); };
  }, [active, game?.id, game?.solved, setTime]);

  const newGame = useCallback((difficulty: Difficulty) => {
    const { puzzle, solution } = generate(difficulty, Date.now());
    const id = String(Date.now());
    setTime({ id, elapsed: 0 });
    setRaw({ id, difficulty, puzzle, solution, values: puzzle.slice(), notes: new Array(81).fill(0), hints: 0, elapsed: 0, solved: false, history: [] });
  }, [setRaw, setTime]);

  /** Applies a change, records undo history and handles the win (stats exactly once). */
  const commit = useCallback((next: Partial<Game>) => {
    const g = gameRef.current;
    if (!g || g.solved) return;
    const history = [...g.history, { values: g.values, notes: g.notes }].slice(-MAX_UNDO);
    const merged: Game = { ...g, ...next, history };
    if (isSolved(merged.values)) {
      merged.solved = true;
      setStats((s) => {
        const d = merged.difficulty;
        const best = s.best[d];
        return {
          solved: { ...s.solved, [d]: s.solved[d] + 1 },
          best: { ...s.best, [d]: best === null || merged.elapsed < best ? merged.elapsed : best },
          noHint: s.noHint + (merged.hints === 0 ? 1 : 0),
        };
      });
    }
    gameRef.current = merged;
    setRaw(merged);
  }, [setRaw, setStats]);

  const place = useCallback((i: number, d: number, noteMode: boolean) => {
    const g = gameRef.current;
    if (!g || g.solved || g.puzzle[i] !== 0) return;
    if (noteMode) {
      if (g.values[i]) return;
      const notes = g.notes.slice();
      notes[i] ^= 1 << (d - 1);
      return commit({ notes });
    }
    const values = g.values.slice();
    const notes = g.notes.slice();
    if (values[i] === d) return; // same digit again: nothing to do (no double history entry)
    values[i] = d;
    notes[i] = 0;
    for (const p of PEERS[i]) notes[p] &= ~(1 << (d - 1)); // tidy notes that the new digit rules out
    commit({ values, notes });
  }, [commit]);

  const erase = useCallback((i: number) => {
    const g = gameRef.current;
    if (!g || g.puzzle[i] !== 0 || (!g.values[i] && !g.notes[i])) return;
    const values = g.values.slice();
    const notes = g.notes.slice();
    values[i] = 0;
    notes[i] = 0;
    commit({ values, notes });
  }, [commit]);

  const hint = useCallback((sel: number | null): number | null => {
    const g = gameRef.current;
    if (!g || g.solved) return null;
    const wrongOrEmpty = (i: number) => g.puzzle[i] === 0 && g.values[i] !== g.solution[i];
    const i = sel !== null && wrongOrEmpty(sel) ? sel : g.values.findIndex((_, k) => wrongOrEmpty(k));
    if (i < 0) return null;
    const values = g.values.slice();
    const notes = g.notes.slice();
    values[i] = g.solution[i];
    notes[i] = 0;
    commit({ values, notes, hints: g.hints + 1 });
    return i;
  }, [commit]);

  const undo = useCallback(() => {
    const g = gameRef.current;
    if (!g || g.solved || g.history.length === 0) return;
    const last = g.history[g.history.length - 1];
    const next = { ...g, values: last.values, notes: last.notes, history: g.history.slice(0, -1) };
    gameRef.current = next;
    setRaw(next);
  }, [setRaw]);

  const conflicts = game ? findConflicts(game.values) : new Set<number>();
  const broken = ready && raw !== null && !game; // a damaged save is ignored, never "repaired" into another game
  return { ready, game, stats, conflicts, broken, newGame, place, erase, hint, undo, discard: () => setRaw(null) };
}
