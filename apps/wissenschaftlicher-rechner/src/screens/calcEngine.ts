// Safe expression evaluator (no eval/Function) – unit-tested in tests/calc.test.ts.
// Grammar: expr := term (('+'|'-') term)* ; term := unary (('×'|'÷'|'*'|'/'|implicit) unary)* ;
// unary := ('-'|'+') unary | power ; power := postfix ('^' unary)? (right-assoc) ; postfix := primary ('!'|'%'|'²')* ;
// primary := number | const | func '(' expr ')' | '(' expr ')' | '√' unary

export type Angle = 'DEG' | 'RAD';
export class CalcError extends Error {}

const FUNCS = ['asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'ln', 'log', 'sqrt', 'abs'];

type Tok = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'fn'; v: string } | { t: 'id'; v: string } | { t: '(' } | { t: ')' };

export function tokenize(src: string): Tok[] {
  const s = src.replace(/\s+/g, '').replace(/,/g, '.').replace(/−/g, '-').replace(/·/g, '×');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new CalcError('Ungültige Zahl');
      out.push({ t: 'num', v: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    const fn = FUNCS.find((f) => s.startsWith(f, i));
    if (fn) { out.push({ t: 'fn', v: fn }); i += fn.length; continue; }
    if (s.startsWith('Ans', i)) { out.push({ t: 'id', v: 'Ans' }); i += 3; continue; }
    if (ch === 'π' || s.startsWith('pi', i)) { out.push({ t: 'id', v: 'π' }); i += ch === 'π' ? 1 : 2; continue; }
    if (ch === 'e') { out.push({ t: 'id', v: 'e' }); i++; continue; }
    if (ch === '(') { out.push({ t: '(' }); i++; continue; }
    if (ch === ')') { out.push({ t: ')' }); i++; continue; }
    if ('+-*/×÷^!%²√'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
    throw new CalcError(`Unbekanntes Zeichen „${ch}“`);
  }
  return out;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new CalcError('Fakultät nur für natürliche Zahlen');
  if (n > 170) throw new CalcError('Zahl zu groß');
  let r = 1;
  for (let k = 2; k <= n; k++) r *= k;
  return r;
}

export function evaluate(src: string, angle: Angle = 'DEG', ans = 0): number {
  const toks = tokenize(src);
  if (!toks.length) throw new CalcError('Leere Eingabe');
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => { const k = peek(); return !!k && k.t === 'op' && k.v === v; };
  const toRad = (x: number) => (angle === 'DEG' ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (angle === 'DEG' ? (x * 180) / Math.PI : x);
  const fixTrig = (x: number) => (Math.abs(x) < 1e-12 ? 0 : x); // sin(180°) = 0, not 1.2e-16

  function primary(): number {
    const k = peek();
    if (!k) throw new CalcError('Ausdruck unvollständig');
    if (k.t === 'num') { p++; return k.v; }
    if (k.t === 'id') { p++; return k.v === 'π' ? Math.PI : k.v === 'e' ? Math.E : ans; }
    if (k.t === '(') {
      p++;
      const v = expr();
      if (peek()?.t === ')') p++; // a missing closing bracket at the end is tolerated
      else if (p < toks.length) throw new CalcError('Klammer fehlt');
      return v;
    }
    if (k.t === 'op' && k.v === '√') { p++; const v = unary(); if (v < 0) throw new CalcError('Wurzel aus negativer Zahl'); return Math.sqrt(v); }
    if (k.t === 'fn') {
      p++;
      const x = primaryOrParen();
      switch (k.v) {
        case 'sin': return fixTrig(Math.sin(toRad(x)));
        case 'cos': return fixTrig(Math.cos(toRad(x)));
        case 'tan': {
          if (angle === 'DEG' && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-12) throw new CalcError('tan ist hier nicht definiert');
          return fixTrig(Math.tan(toRad(x)));
        }
        case 'asin': if (x < -1 || x > 1) throw new CalcError('asin nur von −1 bis 1'); return fromRad(Math.asin(x));
        case 'acos': if (x < -1 || x > 1) throw new CalcError('acos nur von −1 bis 1'); return fromRad(Math.acos(x));
        case 'atan': return fromRad(Math.atan(x));
        case 'sinh': return Math.sinh(x);
        case 'cosh': return Math.cosh(x);
        case 'tanh': return Math.tanh(x);
        case 'ln': if (x <= 0) throw new CalcError('ln nur für positive Zahlen'); return Math.log(x);
        case 'log': if (x <= 0) throw new CalcError('log nur für positive Zahlen'); return Math.log10(x);
        case 'sqrt': if (x < 0) throw new CalcError('Wurzel aus negativer Zahl'); return Math.sqrt(x);
        case 'abs': return Math.abs(x);
      }
    }
    throw new CalcError('Ausdruck unvollständig');
  }
  function primaryOrParen(): number { return postfix(); }
  function postfix(): number {
    let v = primary();
    for (;;) {
      if (isOp('!')) { p++; v = factorial(v); continue; }
      if (isOp('%')) { p++; v = v / 100; continue; }
      if (isOp('²')) { p++; v = v * v; continue; }
      return v;
    }
  }
  function power(): number {
    const base = postfix();
    if (isOp('^')) { p++; const ex = unary(); return Math.pow(base, ex); }
    return base;
  }
  function unary(): number {
    if (isOp('-')) { p++; return -unary(); }
    if (isOp('+')) { p++; return unary(); }
    return power();
  }
  function term(): number {
    let v = unary();
    for (;;) {
      const k = peek();
      if (k?.t === 'op' && '*/×÷'.includes(k.v)) {
        p++;
        const r = unary();
        if ((k.v === '/' || k.v === '÷') && r === 0) throw new CalcError('Division durch 0');
        v = k.v === '*' || k.v === '×' ? v * r : v / r;
        continue;
      }
      // implicit multiplication: 2π, 3(4), (2)(3), 2sin(30)
      if (k && (k.t === '(' || k.t === 'fn' || k.t === 'id' || (k.t === 'op' && k.v === '√'))) { v = v * unary(); continue; }
      return v;
    }
  }
  function expr(): number {
    let v = term();
    for (;;) {
      if (isOp('+')) { p++; v += term(); continue; }
      if (isOp('-')) { p++; v -= term(); continue; }
      return v;
    }
  }
  const v = expr();
  if (p < toks.length) throw new CalcError(toks[p].t === ')' ? 'Klammer zu viel' : 'Ausdruck unvollständig');
  if (!Number.isFinite(v)) throw new CalcError(Number.isNaN(v) ? 'Nicht definiert' : 'Zahl zu groß');
  return v;
}

/** German formatting: comma, up to 12 significant digits, exponent for very large/small values. */
export function formatResult(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-9) {
    const [m, e] = v.toExponential(9).split('e');
    return `${String(Number(m)).replace('.', ',')} × 10^${Number(e)}`;
  }
  const r = Number(v.toPrecision(12));
  const [int, frac] = String(r).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return frac ? `${grouped},${frac}` : grouped;
}
