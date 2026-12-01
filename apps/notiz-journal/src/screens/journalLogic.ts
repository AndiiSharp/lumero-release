// Pure journal logic (no React) – unit-tested in tests/journal.test.ts.
export interface Entry { id: string; title?: unknown; content?: unknown; text?: unknown; date?: unknown; createdAt?: unknown; mood?: unknown; }

export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function dayKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseKey(k: string): Date { const [y, m, d] = k.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
export function shiftDay(k: string, n: number): string { const d = parseKey(k); d.setDate(d.getDate() + n); return dayKeyOf(d); }

/** Day of an entry. 1.0 stored only createdAt (ms or ISO/'TT.MM.JJJJ' string). */
export function entryDay(e: Entry): string {
  if (typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) return e.date;
  const c = e.createdAt;
  if (typeof c === 'number' && Number.isFinite(c)) return dayKeyOf(new Date(c));
  if (typeof c === 'string') {
    const de = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(c.trim());
    if (de) return dayKeyOf(new Date(Number(de[3]), Number(de[2]) - 1, Number(de[1])));
    const t = Date.parse(c);
    if (Number.isFinite(t)) return dayKeyOf(new Date(t));
  }
  return dayKeyOf(new Date());
}

/** Text body. 1.0 used `content`. */
export function entryText(e: Entry): string {
  return typeof e.text === 'string' ? e.text : typeof e.content === 'string' ? e.content : '';
}

export function moodOf(e: Entry): number | null {
  const m = Number(e.mood);
  return Number.isInteger(m) && m >= 0 && m < MOODS.length ? m : null;
}

/** Title shown in lists: own title, else first non-empty line, else "Ohne Titel". */
export function displayTitle(e: Entry): string {
  const t = typeof e.title === 'string' ? e.title.trim() : '';
  if (t) return t;
  const line = entryText(e).split('\n').map((l) => l.replace(/^- \[[ xX]\]\s*/, '').trim()).find(Boolean);
  return line ? (line.length > 60 ? line.slice(0, 57) + '…' : line) : 'Ohne Titel';
}

export function sortEntries<T extends Entry>(list: T[]): T[] {
  return [...list].sort((a, b) => entryDay(b).localeCompare(entryDay(a)) || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

export function groupByMonth<T extends Entry>(list: T[]): Array<{ key: string; label: string; items: T[] }> {
  const out: Array<{ key: string; label: string; items: T[] }> = [];
  for (const e of sortEntries(list)) {
    const k = entryDay(e).slice(0, 7);
    let g = out[out.length - 1];
    if (!g || g.key !== k) { const d = parseKey(k + '-01'); g = { key: k, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, items: [] }; out.push(g); }
    g.items.push(e);
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
export function search<T extends Entry>(list: T[], q: string): T[] {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((e) => { const hay = norm(`${typeof e.title === 'string' ? e.title : ''} ${entryText(e)}`); return words.every((w) => hay.includes(w)); });
}

export interface CheckLine { index: number; text: string; checked: boolean }
export function checklist(text: string): CheckLine[] {
  const out: CheckLine[] = [];
  text.split('\n').forEach((l, i) => { const m = /^\s*- \[([ xX])\]\s?(.*)$/.exec(l); if (m) out.push({ index: i, text: m[2], checked: m[1] !== ' ' }); });
  return out;
}
export function toggleLine(text: string, index: number): string {
  const lines = text.split('\n');
  const l = lines[index];
  if (l === undefined) return text;
  lines[index] = l.replace(/^(\s*- \[)([ xX])(\])/, (_, a, b, c) => a + (b === ' ' ? 'x' : ' ') + c);
  return lines.join('\n');
}

/** Entries from the same calendar day in earlier months/years ("Auf diesen Tag"). */
export function onThisDay<T extends Entry>(list: T[], today: Date): T[] {
  const md = dayKeyOf(today).slice(8);
  const tk = dayKeyOf(today);
  return sortEntries(list.filter((e) => { const k = entryDay(e); return k !== tk && k < tk && k.slice(8) === md; }));
}

export function writingStreak(list: Entry[], today: Date): number {
  const days = new Set(list.map(entryDay));
  let k = dayKeyOf(today);
  if (!days.has(k)) k = shiftDay(k, -1);
  let n = 0;
  while (days.has(k)) { n++; k = shiftDay(k, -1); }
  return n;
}

export function formatDay(k: string): string {
  return parseKey(k).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
}
