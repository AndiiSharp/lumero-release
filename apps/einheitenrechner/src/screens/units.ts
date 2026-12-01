/**
 * Unit data and conversion core (pure TypeScript, unit-tested in tests/units.test.ts).
 * Linear units carry a factor to the category base unit. Temperature and fuel consumption are not
 * linear (offset / reciprocal), so they carry explicit toBase/fromBase functions.
 */
export interface Unit {
  id: string;
  label: string;
  short: string;
  factor?: number;
  toBase?: (v: number) => number;
  fromBase?: (v: number) => number;
  /** Lowest allowed input (e.g. absolute zero). */
  min?: number;
  /** Older app versions stored free-text unit names; these map them back. */
  aliases?: string[];
}

export interface Category {
  id: string;
  label: string;
  icon: string;
  units: Unit[];
}

const u = (id: string, label: string, short: string, factor: number, aliases?: string[]): Unit => ({ id, label, short, factor, aliases });

export const CATEGORIES: Category[] = [
  { id: 'length', label: 'Länge', icon: '📏', units: [
    u('mm', 'Millimeter', 'mm', 0.001), u('cm', 'Zentimeter', 'cm', 0.01), u('m', 'Meter', 'm', 1),
    u('km', 'Kilometer', 'km', 1000), u('in', 'Zoll', 'in', 0.0254), u('ft', 'Fuß', 'ft', 0.3048),
    u('yd', 'Yard', 'yd', 0.9144), u('mi', 'Meile', 'mi', 1609.344), u('nmi', 'Seemeile', 'sm', 1852),
  ] },
  { id: 'mass', label: 'Gewicht', icon: '⚖️', units: [
    u('mg', 'Milligramm', 'mg', 1e-6), u('g', 'Gramm', 'g', 0.001), u('kg', 'Kilogramm', 'kg', 1),
    u('t', 'Tonne', 't', 1000), u('oz', 'Unze', 'oz', 0.028349523125), u('lb', 'Pfund (US/UK)', 'lb', 0.45359237),
    u('st', 'Stone', 'st', 6.35029318),
  ] },
  { id: 'temperature', label: 'Temperatur', icon: '🌡️', units: [
    { id: 'c', label: 'Celsius', short: '°C', toBase: (v) => v + 273.15, fromBase: (k) => k - 273.15, min: -273.15 },
    { id: 'f', label: 'Fahrenheit', short: '°F', toBase: (v) => ((v - 32) * 5) / 9 + 273.15, fromBase: (k) => ((k - 273.15) * 9) / 5 + 32, min: -459.67 },
    { id: 'k', label: 'Kelvin', short: 'K', toBase: (v) => v, fromBase: (k) => k, min: 0 },
  ] },
  { id: 'volume', label: 'Volumen', icon: '💧', units: [
    u('ml', 'Milliliter', 'ml', 0.001), u('cl', 'Zentiliter', 'cl', 0.01), u('l', 'Liter', 'l', 1),
    u('m3', 'Kubikmeter', 'm³', 1000), u('tsp', 'Teelöffel', 'TL', 0.005), u('tbsp', 'Esslöffel', 'EL', 0.015),
    u('cup', 'Tasse (US)', 'cup', 0.2365882365), u('floz', 'Flüssigunze (US)', 'fl oz', 0.0295735295625),
    u('gal', 'Gallone (US)', 'gal', 3.785411784), u('galuk', 'Gallone (UK)', 'gal UK', 4.54609),
  ] },
  { id: 'area', label: 'Fläche', icon: '📐', units: [
    u('cm2', 'Quadratzentimeter', 'cm²', 1e-4), u('m2', 'Quadratmeter', 'm²', 1), u('a', 'Ar', 'a', 100),
    u('ha', 'Hektar', 'ha', 10000), u('km2', 'Quadratkilometer', 'km²', 1e6), u('ft2', 'Quadratfuß', 'ft²', 0.09290304),
    u('ac', 'Acre', 'ac', 4046.8564224),
  ] },
  { id: 'speed', label: 'Tempo', icon: '🚗', units: [
    u('ms', 'Meter pro Sekunde', 'm/s', 1, ['Meter/sekunde']), u('kmh', 'Kilometer pro Stunde', 'km/h', 1 / 3.6, ['Kilometer/stunde']),
    u('mph', 'Meilen pro Stunde', 'mph', 0.44704, ['Meile/stunde']), u('kn', 'Knoten', 'kn', 1852 / 3600),
    u('fts', 'Fuß pro Sekunde', 'ft/s', 0.3048, ['Fuß/sekunde']),
  ] },
  { id: 'time', label: 'Zeit', icon: '⏱️', units: [
    u('ms_', 'Millisekunde', 'ms', 0.001), u('s', 'Sekunde', 's', 1), u('min', 'Minute', 'min', 60),
    u('h', 'Stunde', 'h', 3600), u('d', 'Tag', 'd', 86400), u('wk', 'Woche', 'Wo', 604800),
    u('yr', 'Jahr (365 Tage)', 'a', 31536000, ['Jahr']),
  ] },
  { id: 'data', label: 'Daten', icon: '💾', units: [
    u('bit', 'Bit', 'bit', 0.125), u('B', 'Byte', 'B', 1), u('kB', 'Kilobyte', 'kB', 1e3, ['Kilobyte']),
    u('MB', 'Megabyte', 'MB', 1e6), u('GB', 'Gigabyte', 'GB', 1e9), u('TB', 'Terabyte', 'TB', 1e12),
    u('KiB', 'Kibibyte', 'KiB', 1024), u('MiB', 'Mebibyte', 'MiB', 1048576), u('GiB', 'Gibibyte', 'GiB', 1073741824),
  ] },
  { id: 'pressure', label: 'Druck', icon: '🎈', units: [
    u('pa', 'Pascal', 'Pa', 1), u('hpa', 'Hektopascal', 'hPa', 100), u('kpa', 'Kilopascal', 'kPa', 1000),
    u('bar', 'Bar', 'bar', 1e5), u('mbar', 'Millibar', 'mbar', 100), u('atm', 'Atmosphäre', 'atm', 101325),
    u('psi', 'PSI', 'psi', 6894.757293168),
  ] },
  { id: 'energy', label: 'Energie', icon: '⚡', units: [
    u('j', 'Joule', 'J', 1), u('kj', 'Kilojoule', 'kJ', 1000), u('cal', 'Kalorie', 'cal', 4.184),
    u('kcal', 'Kilokalorie', 'kcal', 4184), u('wh', 'Wattstunde', 'Wh', 3600), u('kwh', 'Kilowattstunde', 'kWh', 3.6e6),
    u('ev', 'Elektronenvolt', 'eV', 1.602176634e-19),
  ] },
  { id: 'power', label: 'Leistung', icon: '🔌', units: [
    u('w', 'Watt', 'W', 1), u('kw', 'Kilowatt', 'kW', 1000), u('ps', 'Pferdestärke (PS)', 'PS', 735.49875),
    u('hp', 'Horsepower (mech.)', 'hp', 745.69987158227),
  ] },
  { id: 'fuel', label: 'Verbrauch', icon: '⛽', units: [
    // Base: litres per 100 km. mpg is the reciprocal of consumption.
    { id: 'l100', label: 'Liter pro 100 km', short: 'l/100 km', toBase: (v) => v, fromBase: (b) => b, min: 0 },
    { id: 'kml', label: 'Kilometer pro Liter', short: 'km/l', toBase: (v) => 100 / v, fromBase: (b) => 100 / b, min: 0 },
    { id: 'mpg', label: 'Meilen pro Gallone (US)', short: 'mpg', toBase: (v) => 235.214583 / v, fromBase: (b) => 235.214583 / b, min: 0 },
  ] },
];

export function findCategory(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function findUnit(cat: Category, id: string): Unit {
  return cat.units.find((x) => x.id === id) ?? cat.units[0];
}

/** Maps a unit name stored by older versions ("Meter", "km/h") to a unit, or null. */
export function resolveLegacyUnit(name: string): { cat: Category; unit: Unit } | null {
  const n = name.trim().toLowerCase();
  for (const cat of CATEGORIES) {
    for (const unit of cat.units) {
      const names = [unit.label, unit.short, unit.id, ...(unit.aliases ?? [])].map((s) => s.toLowerCase());
      if (names.includes(n)) return { cat, unit };
    }
  }
  return null;
}

export type ConvertResult = { ok: true; value: number } | { ok: false; error: string };

/** Error text of a failed result (the app compiles without strictNullChecks, so no union narrowing). */
export const errText = (r: ConvertResult): string => (r.ok ? '' : (r as { error: string }).error);

export function convert(value: number, from: Unit, to: Unit): ConvertResult {
  if (!Number.isFinite(value)) return { ok: false, error: 'Bitte eine Zahl eingeben, z. B. 12,5' };
  if (from.min !== undefined && value < from.min) {
    return { ok: false, error: from.min === 0 ? 'Der Wert darf nicht negativ sein.' : `Unter dem absoluten Nullpunkt (${formatNumber(from.min)} ${from.short}).` };
  }
  if ((from.id === 'kml' || from.id === 'mpg') && value === 0) return { ok: false, error: 'Bei 0 gibt es keinen Verbrauchswert.' };
  const base = from.toBase ? from.toBase(value) : value * (from.factor as number);
  const out = to.fromBase ? to.fromBase(base) : base / (to.factor as number);
  if (!Number.isFinite(out)) return { ok: false, error: 'Das Ergebnis ist zu groß für eine sinnvolle Anzeige.' };
  return { ok: true, value: out };
}

/**
 * Parses German and English number input: "12,5", "12.5", "1.234,5", "-3", "1,5e-3".
 * Returns NaN for empty or invalid input.
 */
export function parseNumber(raw: string): number {
  let s = raw.trim().replace(/\s/g, '').replace(/−/g, '-');
  if (!s) return NaN;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) {
    if ((s.match(/,/g) ?? []).length > 1) return NaN;
    s = s.replace(',', '.');
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  return Number(s);
}

/** German display: up to 10 significant digits, thousands grouping, scientific for extreme values. */
export function formatNumber(v: number, group = true): string {
  if (v === 0 || Object.is(v, -0)) return '0';
  const abs = Math.abs(v);
  if (abs >= 1e15 || abs < 1e-6) {
    const [m, e] = v.toExponential(6).split('e');
    return `${trimZeros(m).replace('.', ',')} × 10^${Number(e)}`;
  }
  const fixed = Number(v.toPrecision(10));
  const decimals = Math.max(0, 10 - Math.floor(Math.log10(abs)) - 1);
  const [int, frac] = trimZeros(fixed.toFixed(Math.min(decimals, 10))).split('.');
  const neg = int.startsWith('-');
  const digits = neg ? int.slice(1) : int;
  const grouped = group ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : digits;
  return (neg ? '-' : '') + grouped + (frac ? ',' + frac : '');
}

function trimZeros(s: string): string {
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}
