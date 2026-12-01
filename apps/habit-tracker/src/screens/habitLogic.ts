// Pure habit logic (no React) – unit-tested in tests/habits.test.ts.
// A habit stores the days it was done as local day keys 'YYYY-MM-DD' in `done`.

export type Frequency = 'Täglich' | 'Wöchentlich';

export function dayKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shift(d: Date, days: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + days);
  return r;
}

/** Normalises whatever is stored (undefined, duplicates, junk) into a sorted unique list of valid keys. */
export function cleanDays(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const ok = v.filter((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) as string[];
  return [...new Set(ok)].sort();
}

/** Adds or removes a day. Future days cannot be checked. */
export function toggleDay(done: unknown, key: string, today: Date): string[] {
  const days = cleanDays(done);
  if (key > dayKeyOf(today)) return days;
  return days.includes(key) ? days.filter((d) => d !== key) : [...days, key].sort();
}

/** Monday-based week key, e.g. the Monday's day key. */
export function weekKey(d: Date): string {
  const wd = (d.getDay() + 6) % 7; // 0 = Monday
  return dayKeyOf(shift(d, -wd));
}

/**
 * Current streak.
 * Daily: consecutive days ending today; if today is not done yet, the streak ending yesterday still counts.
 * Weekly: consecutive weeks with at least one done day, same grace for the current week.
 */
export function currentStreak(done: unknown, freq: Frequency | string | undefined, today: Date): number {
  const days = new Set(cleanDays(done));
  if (freq === 'Wöchentlich') {
    const weeks = new Set([...days].map((k) => weekKey(parseKey(k))));
    let w = shift(parseKey(weekKey(today)), 0);
    if (!weeks.has(dayKeyOf(w))) w = shift(w, -7);
    let n = 0;
    while (weeks.has(dayKeyOf(w))) { n++; w = shift(w, -7); }
    return n;
  }
  let d = today;
  if (!days.has(dayKeyOf(d))) d = shift(d, -1);
  let n = 0;
  while (days.has(dayKeyOf(d))) { n++; d = shift(d, -1); }
  return n;
}

export function bestStreak(done: unknown, freq: Frequency | string | undefined): number {
  const days = cleanDays(done);
  const keys = freq === 'Wöchentlich' ? [...new Set(days.map((k) => weekKey(parseKey(k))))].sort() : days;
  const step = freq === 'Wöchentlich' ? 7 : 1;
  let best = 0, run = 0, prev: string | null = null;
  for (const k of keys) {
    run = prev && dayKeyOf(shift(parseKey(prev), step)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** Share of the last `span` days (daily) or weeks (weekly) that were done, counting only since the habit existed. */
export function completionRate(done: unknown, freq: Frequency | string | undefined, today: Date, span: number, createdAt?: number): number {
  const days = new Set(cleanDays(done));
  const start = createdAt ? dayKeyOf(new Date(createdAt)) : null;
  let hit = 0, total = 0;
  if (freq === 'Wöchentlich') {
    const weeks = new Set([...days].map((k) => weekKey(parseKey(k))));
    let w = parseKey(weekKey(today));
    for (let i = 0; i < span; i++) {
      const k = dayKeyOf(w);
      if (start && dayKeyOf(shift(w, 6)) < start) break;
      total++; if (weeks.has(k)) hit++;
      w = shift(w, -7);
    }
  } else {
    let d = today;
    for (let i = 0; i < span; i++) {
      const k = dayKeyOf(d);
      if (start && k < start) break;
      total++; if (days.has(k)) hit++;
      d = shift(d, -1);
    }
  }
  return total === 0 ? 0 : hit / total;
}

/** Is the habit "due" today, i.e. not yet fulfilled for the current period? */
export function isDoneForPeriod(done: unknown, freq: Frequency | string | undefined, today: Date): boolean {
  const days = cleanDays(done);
  if (freq === 'Wöchentlich') { const wk = weekKey(today); return days.some((k) => weekKey(parseKey(k)) === wk); }
  return days.includes(dayKeyOf(today));
}

/** The last `n` days ending today, oldest first. */
export function lastDays(today: Date, n: number): Date[] {
  return Array.from({ length: n }, (_, i) => shift(today, i - n + 1));
}

/** 6x7 month grid (Monday first) for the month of `month`; cells outside the month are null. */
export function monthGrid(month: Date): (Date | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysIn; d++) cells.push(new Date(month.getFullYear(), month.getMonth(), d));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export function weekdayShort(d: Date): string { return WEEKDAY_SHORT[(d.getDay() + 6) % 7]; }
