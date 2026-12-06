// Interne Maßeinheit: ganze Millimeter (integer). Keine Gleitkommazahlen in der Prüfung.
// Eingabe in cm erlaubt höchstens eine Nachkommastelle (= 1 mm), in mm nur ganze Zahlen.
// Dezimaltrenner: Komma oder Punkt. Tausendertrenner werden nicht akzeptiert (z. B. "1.000" in cm
// wäre mehrdeutig und wird mit Hinweis abgelehnt).

export type Unit = 'cm' | 'mm';
export type Lang = 'de' | 'en';

/** Größtes akzeptiertes Maß: 20 m. Darüber ist es kein Möbel-/Stellplatzmaß mehr. */
export const MAX_MM = 20000;

export type ParseResult =
  | { ok: true; mm: number | null } // null = leer (Angabe fehlt)
  | { ok: false; error: ParseError };

export type ParseError = 'format' | 'negative' | 'zero' | 'too_large' | 'decimals';

export function parseLength(raw: string, unit: Unit, opts: { allowZero?: boolean } = {}): ParseResult {
  const s = (raw ?? '').trim().replace(/\s+/g, '');
  if (s === '') return { ok: true, mm: null };
  if (/^-/.test(s)) return { ok: false, error: 'negative' };
  const m = /^(\d+)(?:[.,](\d*))?$/.exec(s);
  if (!m) return { ok: false, error: 'format' };
  const intPart = m[1];
  // Drei oder mehr Nachkommastellen sehen wie ein Tausendertrenner aus ("1.000") → immer ablehnen.
  if ((m[2] ?? '').length >= 3) return { ok: false, error: 'decimals' };
  const frac = (m[2] ?? '').replace(/0+$/, ''); // "60,0" == "60"
  if (intPart.length > 6) return { ok: false, error: 'too_large' };
  let mm: number;
  if (unit === 'mm') {
    if (frac.length > 0) return { ok: false, error: 'decimals' };
    mm = parseInt(intPart, 10);
  } else {
    if (frac.length > 1) return { ok: false, error: 'decimals' };
    mm = parseInt(intPart, 10) * 10 + (frac.length === 1 ? parseInt(frac, 10) : 0);
  }
  if (mm === 0 && !opts.allowZero) return { ok: false, error: 'zero' };
  if (mm > MAX_MM) return { ok: false, error: 'too_large' };
  return { ok: true, mm };
}

/** Formatiert mm in der gewählten Einheit, ohne Einheitszeichen. cm mit max. 1 Nachkommastelle. */
export function formatNumber(mm: number, unit: Unit, lang: Lang): string {
  const neg = mm < 0;
  const a = Math.abs(Math.round(mm));
  let s: string;
  if (unit === 'mm') s = String(a);
  else {
    const whole = Math.floor(a / 10);
    const tenth = a % 10;
    s = tenth === 0 ? String(whole) : `${whole}${lang === 'de' ? ',' : '.'}${tenth}`;
  }
  return (neg ? '−' : '') + s;
}

export function formatLength(mm: number, unit: Unit, lang: Lang): string {
  return `${formatNumber(mm, unit, lang)} ${unit}`;
}

/** Wert für ein Eingabefeld (ohne Einheit), z. B. beim Bearbeiten oder Einheitenwechsel. */
export function toInput(mm: number | null | undefined, unit: Unit, lang: Lang): string {
  if (mm === null || mm === undefined) return '';
  return formatNumber(mm, unit, lang);
}

/** Preis: optional, Eingabe in Euro, gespeichert in Cent. */
export function parsePrice(raw: string): { ok: true; cents: number | null } | { ok: false } {
  const s = (raw ?? '').trim().replace(/\s|€/g, '');
  if (s === '') return { ok: true, cents: null };
  const m = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m) return { ok: false };
  const cents = parseInt(m[1], 10) * 100 + (m[2] ? parseInt(m[2].padEnd(2, '0'), 10) : 0);
  return { ok: true, cents };
}

export function formatPrice(cents: number, lang: Lang): string {
  const e = Math.floor(cents / 100);
  const c = String(cents % 100).padStart(2, '0');
  return lang === 'de' ? `${e},${c} €` : `€${e}.${c}`;
}
