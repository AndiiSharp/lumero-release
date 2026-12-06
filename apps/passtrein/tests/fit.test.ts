import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFit, compareResults, NO_CLEARANCE, orientedItem } from '../src/domain/fit';
import { axisExplanation, headline } from '../src/domain/explain';

const niche = { width: 600, height: 850, depth: 600 };
const washer = { width: 595, height: 845, depth: 610 };
const cl = (o: Partial<typeof NO_CLEARANCE>) => ({ ...NO_CLEARANCE, ...o });

test('Abnahmefall Waschmaschine: 4 cm zu tief mit Rechenweg', () => {
  const r = checkFit(niche, washer, cl({ back: 30 }));
  assert.equal(r.verdict, 'too_big');
  const [w, h, d] = r.axes;
  assert.equal(w.status, 'fits'); assert.equal(w.diff, 5);
  assert.equal(h.status, 'fits'); assert.equal(h.diff, 5);
  assert.equal(d.status, 'over'); assert.equal(d.required, 640); assert.equal(d.diff, -40);
  assert.equal(headline(r, 'cm', 'de').title, '4 cm zu tief');
  const ex = axisExplanation(d, 'Waschmaschine', 'cm', 'de');
  assert.equal(ex.calc, '61 cm Waschmaschine + 3 cm Abstand = 64 cm benötigt. Verfügbar: 60 cm.');
  assert.equal(ex.outcome, '4 cm fehlen');
  assert.equal(headline(r, 'cm', 'en').title, '4 cm too deep');
});

test('passt auf allen Achsen', () => {
  const r = checkFit(niche, { width: 500, height: 800, depth: 550 });
  assert.equal(r.verdict, 'fits');
  assert.equal(r.minMargin, 50);
  assert.equal(headline(r, 'cm', 'de').sub, 'Mindestens 5 cm Luft');
});

test('exaktes Aufgehen ist "kein Spielraum", nicht "passt"', () => {
  const r = checkFit(niche, { width: 600, height: 800, depth: 500 });
  assert.equal(r.verdict, 'no_margin');
  assert.equal(r.axes[0].status, 'exact');
  assert.match(headline(r, 'cm', 'de').sub!, /Breite geht genau auf/);
});

test('knapp (<= 10 mm) bleibt "passt", aber mit Hinweis', () => {
  const r = checkFit(niche, { width: 595, height: 800, depth: 500 });
  assert.equal(r.verdict, 'fits');
  assert.equal(headline(r, 'mm', 'de').sub, 'Knapp: nur 5 mm Luft');
});

test('mehrere Achsen zu groß', () => {
  const r = checkFit(niche, { width: 610, height: 900, depth: 500 });
  assert.equal(r.verdict, 'too_big');
  assert.deepEqual(r.overAxes, ['width', 'height']);
  assert.equal(r.worstMissing, 50);
  assert.equal(headline(r, 'cm', 'de').title, '5 cm zu hoch, 1 cm zu breit');
});

test('unvollständig ist nie "passt"', () => {
  const r = checkFit({ width: 600, height: null, depth: 600 }, { width: 500, height: 800, depth: 500 });
  assert.equal(r.verdict, 'incomplete');
  assert.deepEqual(r.missingAxes, ['height']);
  assert.equal(headline(r, 'cm', 'de').sub, 'Es fehlt: Höhe');
  assert.equal(axisExplanation(r.axes[1], 'X', 'cm', 'de').outcome, 'Maß des Platzes fehlt');
});

test('bekannte zu große Achse wird auch bei fehlenden Angaben gezeigt', () => {
  const r = checkFit({ width: 600, height: null, depth: null }, { width: 650, height: 800, depth: null });
  assert.equal(r.verdict, 'too_big');
  const h = headline(r, 'cm', 'de');
  assert.equal(h.title, '5 cm zu breit');
  assert.equal(h.sub, 'Außerdem fehlt: Höhe, Tiefe');
});

test('Abstand kippt das Ergebnis', () => {
  assert.equal(checkFit(niche, { width: 580, height: 800, depth: 500 }).verdict, 'fits');
  assert.equal(checkFit(niche, { width: 580, height: 800, depth: 500 }, cl({ left: 10, right: 10 })).verdict, 'no_margin');
  const r = checkFit(niche, { width: 580, height: 800, depth: 500 }, cl({ left: 10, right: 15 }));
  assert.equal(r.verdict, 'too_big');
  assert.equal(r.axes[0].extra, 25); // links + rechts addiert
  assert.equal(axisExplanation(r.axes[0], 'Regal', 'cm', 'de').calc, '58 cm Regal + 2,5 cm Abstand = 60,5 cm benötigt. Verfügbar: 60 cm.');
});

test('Abstand oben und vorne gehen auf die richtigen Achsen', () => {
  const r = checkFit(niche, { width: 500, height: 840, depth: 580 }, cl({ top: 10, front: 20 }));
  assert.equal(r.axes[1].status, 'exact');
  assert.equal(r.axes[2].status, 'exact');
});

test('Drehen nur bewusst: tauscht Breite und Tiefe, nie automatisch', () => {
  const space = { width: 2000, height: 900, depth: 900 };
  const sofa = { width: 850, height: 800, depth: 1900 };
  const normal = checkFit(space, sofa);
  assert.equal(normal.verdict, 'too_big'); // keine stille Drehung
  assert.equal(normal.rotated, false);
  const rot = checkFit(space, sofa, NO_CLEARANCE, true);
  assert.equal(rot.verdict, 'fits');
  assert.equal(rot.axes[0].item, 1900);
  assert.equal(rot.axes[2].item, 850);
  assert.deepEqual(orientedItem(sofa, true), { width: 1900, height: 800, depth: 850 });
  assert.deepEqual(sofa, { width: 850, height: 800, depth: 1900 }); // Original unverändert
});

test('Rundungsgrenze: 1 mm zu groß wird erkannt', () => {
  const r = checkFit({ width: 600, height: 600, depth: 600 }, { width: 601, height: 500, depth: 500 });
  assert.equal(r.verdict, 'too_big');
  assert.equal(headline(r, 'cm', 'de').title, '0,1 cm zu breit');
  assert.equal(headline(r, 'mm', 'en').title, '1 mm too wide');
});

test('Vergleich: passt vor knapp vor fehlt vor zu groß; Preis spielt keine Rolle', () => {
  const rows = [
    { key: 'big', result: checkFit(niche, { width: 700, height: 800, depth: 500 }) },
    { key: 'missing', result: checkFit(niche, { width: 500, height: null, depth: 500 }) },
    { key: 'exact', result: checkFit(niche, { width: 600, height: 800, depth: 500 }) },
    { key: 'fitsLittle', result: checkFit(niche, { width: 590, height: 800, depth: 500 }) },
    { key: 'fitsLots', result: checkFit(niche, { width: 400, height: 400, depth: 400 }) },
    { key: 'slightlyBig', result: checkFit(niche, { width: 610, height: 800, depth: 500 }) },
  ];
  assert.deepEqual(compareResults(rows).map((r) => r.key), ['fitsLots', 'fitsLittle', 'exact', 'missing', 'slightlyBig', 'big']);
});
