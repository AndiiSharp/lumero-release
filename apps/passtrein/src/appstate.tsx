import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, useColorScheme } from 'react-native';
import { getLocales } from 'expo-localization';
import { Data, EMPTY_DATA, orphaned } from './domain/model';
import type { Lang, Unit } from './domain/units';
import { loadData, saveData, deletePhotos } from './store';
import { t, T } from './i18n';
import { dark, light, Theme } from './theme';

export type Route =
  | { name: 'home' }
  | { name: 'spaceForm'; id?: string }
  | { name: 'space'; id: string }
  | { name: 'candForm'; spaceId: string; id?: string }
  | { name: 'cand'; id: string }
  | { name: 'share'; spaceId: string }
  | { name: 'settings' };

interface Ctx {
  ready: boolean;
  loadWarning: boolean;
  data: Data;
  /** Wendet eine Änderung an und speichert. Wirft bei Speicherfehler; dann bleibt der alte Stand aktiv. */
  commit: (fn: (d: Data) => { data: Data; orphanPhotos?: string[] } | Data) => Promise<void>;
  lang: Lang;
  unit: Unit;
  L: T;
  th: Theme;
  route: Route;
  push: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => void;
  resetTo: (r: Route[]) => void;
  /** Formular kann das Verlassen abfangen (z. B. ungespeicherte Änderungen). true = Verlassen erlaubt. */
  setLeaveGuard: (g: (() => boolean) | null) => void;
  toast: string | null;
  showToast: (s: string) => void;
}

const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

function systemLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode;
    return code === 'de' ? 'de' : 'en';
  } catch {
    return 'de';
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [loadWarning, setLoadWarning] = useState(false);
  const [data, setData] = useState<Data>(EMPTY_DATA);
  const dataRef = useRef<Data>(EMPTY_DATA);
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const guard = useRef<(() => boolean) | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<any>(null);

  useEffect(() => {
    loadData()
      .then(({ data, recovered }) => {
        dataRef.current = data;
        setData(data);
        setLoadWarning(recovered);
      })
      .finally(() => setReady(true));
  }, []);

  const commit = useCallback(async (fn: (d: Data) => any) => {
    const res = fn(dataRef.current);
    const next: Data = res && 'spaces' in res ? res : res.data;
    // Nur Fotos löschen, die nach der Änderung wirklich niemand mehr referenziert (z. B. Duplikate).
    const orphans: string[] = orphaned(next, res && 'spaces' in res ? [] : res.orphanPhotos ?? []);
    await saveData(next); // erst nach erfolgreichem Schreiben übernehmen
    dataRef.current = next;
    setData(next);
    if (orphans.length) deletePhotos(orphans);
  }, []);

  const lang: Lang = data.settings.lang === 'system' ? systemLang() : data.settings.lang;
  const unit = data.settings.unit;
  const th = scheme === 'dark' ? dark : light;

  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const replace = useCallback((r: Route) => setStack((s) => [...s.slice(0, -1), r]), []);
  const resetTo = useCallback((r: Route[]) => setStack(r), []);
  const back = useCallback(() => {
    if (guard.current && !guard.current()) return;
    guard.current = null;
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);
  const setLeaveGuard = useCallback((g: (() => boolean) | null) => {
    guard.current = g;
  }, []);
  const showToast = useCallback((s: string) => {
    setToast(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }, []);

  const depth = stack.length;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (depth <= 1) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [depth, back]);

  const value = useMemo<Ctx>(
    () => ({
      ready, loadWarning, data, commit, lang, unit, L: t(lang), th, route: stack[stack.length - 1],
      push, replace, back, resetTo, setLeaveGuard, toast, showToast,
    }),
    [ready, loadWarning, data, commit, lang, unit, th, stack, push, replace, back, resetTo, setLeaveGuard, toast, showToast],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}
