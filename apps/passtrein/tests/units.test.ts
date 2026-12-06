import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatLength, formatPrice, parseLength, parsePrice, toInput } from '../src/domain/units';

const mm = (s: string, u: 'cm' | 'mm' = 'cm') => {
  const r = parseLength(s, u);
  return r.ok ? r.mm : (r as any).error;
};

test('Dezimalkomma und Dezimalpunkt', () => {
  assert.equal(mm('59,5'), 595);
  assert.equal(mm('59.5'), 595);
  assert.equal(mm(' 60 '), 600);
  assert.equal(mm('60,0'), 600);
  assert.equal(mm('0,1'), 1);
  assert.equal(mm('595', 'mm'), 595);
});

test('leer bedeutet "Angabe fehlt", nicht 0', () => {
  assert.equal(mm(''), null);
  assert.equal(mm('   '), null);
});

test('ungültige, negative, null und unrealistisch große Werte', () => {
  assert.equal(mm('abc'), 'format');
  assert.equal(mm('5x'), 'format');
  assert.equal(mm('1,2,3'), 'format');
  assert.equal(mm('-5'), 'negative');
  assert.equal(mm('0'), 'zero');
  assert.equal(mm('2000,1'), 'too_large');
  assert.equal(mm('2000'), 20000);
  assert.equal(mm('99999999'), 'too_large');
  assert.equal(mm('20001', 'mm'), 'too_large');
  assert.equal(parseLength('0', 'cm', { allowZero: true }).ok, true);
});

test('Nachkommastellen: cm max. 1, mm keine; "1.000" wird nicht als Tausend gelesen', () => {
  assert.equal(mm('59,55'), 'decimals');
  assert.equal(mm('1.000'), 'decimals');
  assert.equal(mm('59,5', 'mm'), 'decimals');
  assert.equal(mm('59,50'), 595);
});

test('Formatierung je Sprache und Einheit ohne Gleitkommafehler', () => {
  assert.equal(formatLength(595, 'cm', 'de'), '59,5 cm');
  assert.equal(formatLength(595, 'cm', 'en'), '59.5 cm');
  assert.equal(formatLength(600, 'cm', 'de'), '60 cm');
  assert.equal(formatLength(595, 'mm', 'de'), '595 mm');
  assert.equal(formatLength(1, 'cm', 'de'), '0,1 cm');
  for (let v = 1; v <= 20000; v++) {
    const r = parseLength(toInput(v, 'cm', 'de'), 'cm');
    assert.ok(r.ok && r.mm === v, `Roundtrip cm de ${v}`);
    const r2 = parseLength(toInput(v, 'cm', 'en'), 'cm');
    assert.ok(r2.ok && r2.mm === v, `Roundtrip cm en ${v}`);
  }
});

test('Einheitenwechsel cm ↔ mm verlustfrei', () => {
  const v = (parseLength('59,5', 'cm') as any).mm;
  const asMm = toInput(v, 'mm', 'de');
  assert.equal(asMm, '595');
  assert.equal((parseLength(asMm, 'mm') as any).mm, 595);
  assert.equal(toInput(null, 'cm', 'de'), '');
});

test('Preis optional, Komma und Punkt', () => {
  assert.deepEqual(parsePrice(''), { ok: true, cents: null });
  assert.deepEqual(parsePrice('499'), { ok: true, cents: 49900 });
  assert.deepEqual(parsePrice('499,9'), { ok: true, cents: 49990 });
  assert.deepEqual(parsePrice('499.99 €'), { ok: true, cents: 49999 });
  assert.deepEqual(parsePrice('-1'), { ok: false });
  assert.equal(formatPrice(49990, 'de'), '499,90 €');
  assert.equal(formatPrice(49990, 'en'), '€499.90');
});
