// Pure vocabulary logic (no React) – unit-tested in tests/vocab.test.ts.
// Scheduling: a small, predictable spaced-repetition scheme (Leitner-style stages with growing intervals).
// Stage 0 = new/forgotten, due again today. Each "known" moves one stage up, "easy" two, "again" back to 0.

export const INTERVALS = [0, 1, 3, 7, 14, 30, 60, 120]; // days per stage
export const MAX_STAGE = INTERVALS.length - 1;

export type Grade = 'again' | 'good' | 'easy';

export interface Card { id: string; name?: unknown; translation?: unknown; language?: unknown; category?: unknown; stage?: unknown; due?: unknown; nextReview?: unknown; reviews?: unknown; lapses?: unknown; }

export function dayKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

export function stageOf(c: Card): number {
  const s = Number(c.stage);
  return Number.isFinite(s) ? Math.max(0, Math.min(MAX_STAGE, Math.round(s))) : 0;
}

/** Due day of a card. Cards from 1.0 (no `due`, or an unreadable nextReview like '05.12.2026') are due today. */
export function dueOf(c: Card, today: Date): string {
  if (typeof c.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.due)) return c.due;
  const nr = typeof c.nextReview === 'string' ? c.nextReview.trim() : '';
  const de = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(nr);
  if (de) return dayKeyOf(new Date(Number(de[3]), Number(de[2]) - 1, Number(de[1])));
  if (/^\d{4}-\d{2}-\d{2}$/.test(nr)) return nr;
  return dayKeyOf(today);
}

export function isDue(c: Card, today: Date): boolean {
  return dueOf(c, today) <= dayKeyOf(today);
}

/** New scheduling after an answer. */
export function grade(c: Card, g: Grade, today: Date): { stage: number; due: string; reviews: number; lapses: number; lastReviewed: string } {
  const s = stageOf(c);
  const next = g === 'again' ? 0 : g === 'easy' ? Math.min(MAX_STAGE, s + 2) : Math.min(MAX_STAGE, s + 1);
  const days = g === 'again' ? 0 : Math.max(1, INTERVALS[next]);
  return {
    stage: next,
    due: dayKeyOf(addDays(today, days)),
    reviews: (Number(c.reviews) || 0) + 1,
    lapses: (Number(c.lapses) || 0) + (g === 'again' ? 1 : 0),
    lastReviewed: dayKeyOf(today),
  };
}

/** Lower-case, trim, drop punctuation and repeated spaces; normalise ß and typographic quotes. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[„“"'’`´.!?¿¡,;:()\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ARTICLES = /^(der|die|das|ein|eine|the|a|an|le|la|les|l|el|los|las|il|lo|gli)\s+/;

/** All accepted answers of a field like "Haus, Gebäude / Heim". */
export function variants(answer: string): string[] {
  return answer.split(/[,;/|]/).map((x) => normalize(x)).filter(Boolean);
}

export function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

export type Check = { result: 'correct' | 'typo' | 'wrong'; expected: string };

/** Compares a typed answer with the stored one. Articles are optional, one typo is tolerated in longer words. */
export function checkAnswer(typed: string, answer: string): Check {
  const t = normalize(typed);
  const opts = variants(answer);
  const expected = answer.trim();
  if (!t) return { result: 'wrong', expected };
  const strip = (x: string) => x.replace(ARTICLES, '');
  for (const o of opts) if (t === o || strip(t) === strip(o)) return { result: 'correct', expected };
  for (const o of opts) {
    const a = strip(t), b = strip(o);
    if (b.length >= 5 && levenshtein(a, b) <= 1) return { result: 'typo', expected };
  }
  return { result: 'wrong', expected };
}

/** Builds today's queue: due cards first (oldest due first, then lower stage), limited to `limit`. */
export function buildQueue<T extends Card>(cards: T[], today: Date, limit = 50, filter?: (c: T) => boolean): T[] {
  return cards
    .filter((c) => String(c.name ?? '').trim() && String(c.translation ?? '').trim())
    .filter((c) => (filter ? filter(c) : true))
    .filter((c) => isDue(c, today))
    .sort((a, b) => dueOf(a, today).localeCompare(dueOf(b, today)) || stageOf(a) - stageOf(b))
    .slice(0, limit);
}

/** Distribution of cards over stages (new / learning / known / mastered). */
export function progress(cards: Card[]): { neu: number; lernen: number; sicher: number; gemeistert: number } {
  const r = { neu: 0, lernen: 0, sicher: 0, gemeistert: 0 };
  for (const c of cards) {
    const s = stageOf(c);
    if (s === 0 && !Number(c.reviews)) r.neu++;
    else if (s <= 2) r.lernen++;
    else if (s <= 4) r.sicher++;
    else r.gemeistert++;
  }
  return r;
}

export const STARTER_EN: Array<[string, string]> = [
  ['hello', 'hallo'], ['thank you', 'danke'], ['please', 'bitte'], ['good morning', 'guten Morgen'], ['goodbye', 'auf Wiedersehen'],
  ['water', 'Wasser'], ['bread', 'Brot'], ['house', 'Haus'], ['car', 'Auto'], ['friend', 'Freund, Freundin'],
  ['to eat', 'essen'], ['to drink', 'trinken'], ['to go', 'gehen'], ['to know', 'wissen, kennen'], ['to learn', 'lernen'],
  ['today', 'heute'], ['tomorrow', 'morgen'], ['yesterday', 'gestern'], ['always', 'immer'], ['never', 'nie, niemals'],
];
