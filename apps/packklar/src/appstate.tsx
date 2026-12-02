// App state holder: every change is saved before it is shown. If saving fails, the previous state stays
// and the user gets a clear message. Saves are serialised so two quick taps cannot overtake each other.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { State, emptyState } from './model';
import { loadState, saveState, removeFiles } from './store';
import { deviceFS } from './device';

export type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'pkg'; id: string }
  | { name: 'photo'; pkgId: string; photoId: string }
  | { name: 'examples' }
  | { name: 'info' };

interface Ctx {
  ready: boolean;
  state: State;
  /** apply a change, save it, then show it; resolves false if saving failed */
  commit: (fn: (s: State) => State, filesToDeleteAfter?: string[]) => Promise<boolean>;
  error?: string;
  clearError: () => void;
  showError: (m: string) => void;
  route: Route;
  stack: Route[];
  go: (r: Route) => void;
  back: () => boolean;
  reset: (r: Route) => void;
}

const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

export const SAVE_ERROR = 'Konnte nicht speichern. Deine bisherigen Daten sind unverändert. Prüfe den freien Speicher und versuch es noch einmal.';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>(emptyState());
  const [error, setError] = useState<string>();
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const ref = useRef(state);
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    loadState(deviceFS).then(({ state: s, warning }) => {
      ref.current = s; setState(s); setReady(true);
      if (warning) setError(warning);
    });
  }, []);

  const commit = useCallback((fn: (s: State) => State, after?: string[]) => {
    const job = chain.current.then(async () => {
      const prev = ref.current;
      const next = fn(prev);
      if (next === prev) return true;
      try {
        await saveState(deviceFS, next);
      } catch {
        setError(SAVE_ERROR);
        return false;
      }
      ref.current = next; setState(next);
      if (after?.length) await removeFiles(deviceFS, after);
      return true;
    });
    chain.current = job.catch(() => {});
    return job as Promise<boolean>;
  }, []);

  const stackRef = useRef(stack);
  const setNav = (s: Route[]) => { stackRef.current = s; setStack(s); };
  const go = useCallback((r: Route) => setNav([...stackRef.current, r]), []);
  const back = useCallback(() => {
    if (stackRef.current.length <= 1) return false;
    setNav(stackRef.current.slice(0, -1));
    return true;
  }, []);
  const reset = useCallback((r: Route) => setNav(r.name === 'home' ? [r] : [{ name: 'home' }, r]), []);

  return (
    <C.Provider value={{ ready, state, commit, error, clearError: () => setError(undefined), showError: setError, route: stack[stack.length - 1], stack, go, back, reset }}>
      {children}
    </C.Provider>
  );
}
