import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCardHtml, cardContents } from '../src/domain/card';
import { emptyCandidate, Space } from '../src/domain/model';

const space: Space = { id: 's', name: 'Nische <Bad>', width: 600, height: 850, depth: 600, note: 'Geheim-Notiz', photo: 'p.jpg', createdAt: 0, updatedAt: 0 };
const washer = { ...emptyCandidate('s'), name: 'Waschmaschine', width: 595, height: 845, depth: 610, priceCents: 49900, link: 'https://example.com/x',
  clearance: { left: null, right: null, top: null, back: 30, front: null }, photo: 'c.jpg' };

test('Maßkarte enthält Rechenweg und escaped Texte', () => {
  const html = buildCardHtml(space, [washer], { photos: false, candidates: true, notes: false, prices: false }, 'cm', 'de', {});
  assert.match(html, /Nische &lt;Bad&gt;/);
  assert.match(html, /4 cm zu tief/);
  assert.match(html, /61 cm Waschmaschine \+ 3 cm Abstand = 64 cm benötigt\. Verfügbar: 60 cm\./);
});

test('Ausgeschlossenes bleibt draußen (Notiz, Preis, Link, Fotos)', () => {
  const html = buildCardHtml(space, [washer], { photos: false, candidates: true, notes: false, prices: false }, 'cm', 'de', { 'p.jpg': 'AAAA' });
  assert.ok(!html.includes('Geheim-Notiz'));
  assert.ok(!html.includes('499'));
  assert.ok(!html.includes('example.com'));
  assert.ok(!html.includes('base64'));
  const withAll = buildCardHtml(space, [washer], { photos: true, candidates: true, notes: true, prices: true }, 'cm', 'de', { 'p.jpg': 'AAAA' });
  assert.ok(withAll.includes('Geheim-Notiz') && withAll.includes('499,00 €') && withAll.includes('base64,AAAA'));
  assert.ok(!withAll.includes('c.jpg')); // fehlendes Foto erzeugt kein kaputtes Bild
});

test('Ohne Möbel nur Platzmaße; Inhaltsliste passt dazu', () => {
  const o = { photos: false, candidates: false, notes: false, prices: false };
  const html = buildCardHtml(space, [washer], o, 'mm', 'en', {});
  assert.ok(!html.includes('Waschmaschine'));
  assert.match(html, /Width 600 mm/);
  assert.deepEqual(cardContents(space, [washer], o, 'en'), ['Name, Width, Height, Depth']);
});
