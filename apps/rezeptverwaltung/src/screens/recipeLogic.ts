// Pure recipe logic (no React) – unit-tested in tests/recipes.test.ts.

export interface Ingredient { raw: string; qty: number | null; qty2: number | null; unit: string; name: string }

const UNICODE_FRAC: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const UNITS = ['kg', 'g', 'mg', 'l', 'ml', 'cl', 'dl', 'el', 'tl', 'msp', 'prise', 'prisen', 'pck', 'pck.', 'päckchen', 'dose', 'dosen', 'becher', 'bund', 'stk', 'stk.', 'stück', 'scheibe', 'scheiben', 'zehe', 'zehen', 'tasse', 'tassen', 'glas', 'gläser', 'handvoll', 'cup', 'cups', 'oz', 'lb'];

/** Parses "1,5 kg Mehl", "½ TL Salz", "2-3 Zehen Knoblauch", "Salz" → quantity, unit, name. */
export function parseNumberToken(t: string): number | null {
  t = t.trim();
  if (!t) return null;
  if (t in UNICODE_FRAC) return UNICODE_FRAC[t];
  const mixed = /^(\d+)\s*([½¼¾⅓⅔⅛])$/.exec(t);
  if (mixed) return Number(mixed[1]) + UNICODE_FRAC[mixed[2]];
  const frac = /^(\d+)\/(\d+)$/.exec(t);
  if (frac) return Number(frac[2]) ? Number(frac[1]) / Number(frac[2]) : null;
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return null;
}

export function parseIngredient(line: string): Ingredient {
  const raw = line.replace(/^\s*[-•*]\s*/, '').trim();
  const m = /^((?:\d+\s*[½¼¾⅓⅔⅛]|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛]))(?:\s*[-–]\s*((?:\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛])))?\s*(.*)$/.exec(raw);
  if (!m) return { raw, qty: null, qty2: null, unit: '', name: raw };
  const qty = parseNumberToken(m[1]);
  const qty2 = m[2] ? parseNumberToken(m[2]) : null;
  let rest = m[3].trim();
  let unit = '';
  const um = /^([A-Za-zÄÖÜäöüß.]+)\s+(.+)$/.exec(rest) || /^([A-Za-zÄÖÜäöüß.]+)$/.exec(rest);
  const glued = /^(\d+)?(kg|g|ml|l|cl|dl)\b\s*(.*)$/i.exec(rest);
  if (glued && !um) { unit = glued[2]; rest = glued[3]; }
  else if (um && UNITS.includes(um[1].toLowerCase()) && um[2]) { unit = um[1]; rest = um[2]; }
  return { raw, qty, qty2, unit, name: rest };
}

/** Splits stored ingredient text: one per line; a single 1.0-style line "200g Tomaten, 1 Zwiebel, Salz" is split at commas. */
export function splitIngredients(text: unknown): string[] {
  const s = typeof text === 'string' ? text : '';
  const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length === 1 && lines[0].includes(',') && !/\d,\d/.test(lines[0])) return lines[0].split(',').map((x) => x.trim()).filter(Boolean);
  return lines;
}

export function splitSteps(text: unknown): string[] {
  const s = typeof text === 'string' ? text : '';
  const lines = s.split('\n').map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim()).filter(Boolean);
  if (lines.length === 1) return lines[0].split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])/).map((x) => x.trim()).filter(Boolean);
  return lines;
}

/** Rounds to something a cook can measure: grams to whole numbers/5s, small amounts to halves/quarters. */
export function niceNumber(v: number, unit: string): string {
  const u = unit.toLowerCase();
  let r: number;
  if (['g', 'ml', 'mg'].includes(u)) r = v >= 100 ? Math.round(v / 5) * 5 : Math.round(v);
  else if (['kg', 'l'].includes(u)) r = Math.round(v * 100) / 100;
  else r = Math.round(v * 4) / 4;
  if (r === 0 && v > 0) r = ['g', 'ml', 'mg'].includes(u) ? 1 : 0.25;
  const whole = Math.floor(r);
  const frac = r - whole;
  const fracSym = Math.abs(frac - 0.5) < 1e-9 ? '½' : Math.abs(frac - 0.25) < 1e-9 ? '¼' : Math.abs(frac - 0.75) < 1e-9 ? '¾' : '';
  if (fracSym && !['kg', 'l'].includes(u)) return whole ? `${whole}${fracSym}` : fracSym;
  return String(r).replace('.', ',');
}

export function scaleIngredient(i: Ingredient, factor: number): string {
  if (i.qty === null) return i.raw;
  const a = niceNumber(i.qty * factor, i.unit);
  const b = i.qty2 !== null ? `–${niceNumber(i.qty2 * factor, i.unit)}` : '';
  return [`${a}${b}`, i.unit, i.name].filter(Boolean).join(' ');
}

export function servingsOf(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 && n <= 99 ? n : 2;
}

export function totalMinutes(prep: unknown, cook: unknown): number {
  const p = Number(prep), c = Number(cook);
  return (Number.isFinite(p) && p > 0 ? p : 0) + (Number.isFinite(c) && c > 0 ? c : 0);
}

export function formatMinutes(m: number): string {
  if (m <= 0) return '';
  if (m < 60) return `${m} Min.`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} Std. ${r} Min.` : `${h} Std.`;
}

const norm = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Search in name, category and ingredients; every word must match. */
export function matches(r: { [k: string]: unknown }, q: string): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(`${r.name ?? ''} ${r.category ?? ''} ${r.ingredients ?? ''} ${r.tags ?? ''}`);
  return words.every((w) => hay.includes(w));
}
