import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { Item } from './types';
import { uid } from './utils';

/** Tiny persistent store: in-memory cache + AsyncStorage + change listeners. */
const cache: Record<string, unknown> = {};
const listeners: Record<string, Set<() => void>> = {};

function emit(key: string) {
  listeners[key]?.forEach((fn) => fn());
}

export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  if (key in cache) return cache[key] as T;
  try {
    const raw = await AsyncStorage.getItem(key);
    cache[key] = raw == null ? fallback : JSON.parse(raw);
  } catch {
    cache[key] = fallback;
  }
  return cache[key] as T;
}

export function saveJSON<T>(key: string, value: T) {
  cache[key] = value;
  emit(key);
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => undefined);
}

export async function allKeys(): Promise<string[]> {
  return [...(await AsyncStorage.getAllKeys())];
}

export async function clearAll() {
  await AsyncStorage.clear();
  Object.keys(cache).forEach((k) => {
    delete cache[k];
    emit(k);
  });
}

/** useState that survives app restarts. Returns [value, setValue, ready]. */
export function useStored<T>(key: string, fallback: T): [T, (v: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>((key in cache ? cache[key] : fallback) as T);
  const [ready, setReady] = useState(key in cache);

  useEffect(() => {
    let alive = true;
    const sync = () => alive && setValue((key in cache ? cache[key] : fallback) as T);
    (listeners[key] ??= new Set()).add(sync);
    loadJSON(key, fallback).then((v) => {
      if (!alive) return;
      setValue(v);
      setReady(true);
    });
    return () => {
      alive = false;
      listeners[key]?.delete(sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const prev = (key in cache ? cache[key] : fallback) as T;
      const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
      saveJSON(key, next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set, ready];
}

export function useSetting<T>(name: string, fallback: T) {
  return useStored<T>('setting:' + name, fallback);
}

/** CRUD collection of Items stored under 'col:<key>'. */
export function useCollection(key: string) {
  const [items, setItems, ready] = useStored<Item[]>('col:' + key, []);

  const add = useCallback(
    (data: Record<string, unknown>): Item => {
      const now = Date.now();
      const item: Item = { ...data, id: uid(), createdAt: now, updatedAt: now };
      setItems((prev) => [item, ...prev]);
      return item;
    },
    [setItems],
  );

  const update = useCallback(
    (id: string, patch: Partial<Item>) =>
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch, id, updatedAt: Date.now() } : it))),
    [setItems],
  );

  const remove = useCallback((id: string) => setItems((prev) => prev.filter((it) => it.id !== id)), [setItems]);

  const get = useCallback((id?: string) => items.find((it) => it.id === id), [items]);

  return { items, ready, add, update, remove, get, setAll: setItems };
}
