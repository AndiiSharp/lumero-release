import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Data, EMPTY_DATA, Space, deleteCandidate, deleteSpace, duplicateSpace, emptyCandidate, isValidLink,
  parseData, serialize, upsertCandidate, upsertSpace, candidatesOf, recentSpaces,
} from '../src/domain/model';

const sp = (id: string, photo: string | null = null, t = 1): Space => ({
  id, name: id, width: 600, height: 850, depth: 600, note: '', photo, createdAt: t, updatedAt: t,
});

function sample(): Data {
  let d = EMPTY_DATA;
  d = upsertSpace(d, sp('a', 'pa.jpg', 1));
  d = upsertSpace(d, sp('b', 'pb.jpg', 2));
  d = upsertCandidate(d, { ...emptyCandidate('a'), id: 'c1', name: 'W1', width: 595, photo: 'pc1.jpg' });
  d = upsertCandidate(d, { ...emptyCandidate('a'), id: 'c2', name: 'W2' });
  d = upsertCandidate(d, { ...emptyCandidate('b'), id: 'c3', name: 'Sofa', photo: 'pc3.jpg' });
  return d;
}

test('Speichern → Neustart (Serialisierung) liefert identische Daten', () => {
  const d = sample();
  const re = parseData(serialize(d));
  assert.deepEqual(re, d);
});

test('Bearbeiten ändert nur den betroffenen Eintrag', () => {
  const d = sample();
  const e = upsertSpace(d, { ...d.spaces[0], name: 'Neu', width: 610 });
  assert.equal(e.spaces[0].name, 'Neu');
  assert.deepEqual(e.spaces[1], d.spaces[1]);
  assert.deepEqual(e.candidates, d.candidates);
});

test('Platz löschen entfernt nur diesen Platz, seine Möbel und deren Fotos', () => {
  const d = sample();
  const { data, orphanPhotos } = deleteSpace(d, 'a');
  assert.deepEqual(data.spaces.map((s) => s.id), ['b']);
  assert.deepEqual(data.candidates.map((c) => c.id), ['c3']);
  assert.deepEqual(orphanPhotos.sort(), ['pa.jpg', 'pc1.jpg']);
});

test('Möbel löschen lässt anderes unberührt', () => {
  const d = sample();
  const { data, orphanPhotos } = deleteCandidate(d, 'c1');
  assert.deepEqual(data.candidates.map((c) => c.id), ['c2', 'c3']);
  assert.deepEqual(data.spaces, d.spaces);
  assert.deepEqual(orphanPhotos, ['pc1.jpg']);
});

test('Duplikat teilt Fotos: Löschen des Originals löscht kein noch genutztes Foto', () => {
  const d = sample();
  const { data: dup, newId } = duplicateSpace(d, 'a', 'Kopie', 99);
  assert.equal(dup.spaces.length, 3);
  assert.equal(candidatesOf(dup, newId).length, 2);
  assert.equal(dup.spaces.find((s) => s.id === newId)!.name, 'a (Kopie)');
  const { data, orphanPhotos } = deleteSpace(dup, 'a');
  assert.deepEqual(orphanPhotos, []); // Kopie nutzt pa.jpg und pc1.jpg noch
  assert.equal(candidatesOf(data, newId).length, 2);
  // Kopie-Möbel ändern lässt Original unberührt
  const copyCand = candidatesOf(dup, newId)[0];
  const changed = upsertCandidate(dup, { ...copyCand, clearance: { ...copyCand.clearance, back: 30 } });
  assert.equal(candidatesOf(changed, 'a')[0].clearance.back, null);
});

test('Möbel ohne existierenden Platz wird abgelehnt', () => {
  assert.throws(() => upsertCandidate(EMPTY_DATA, emptyCandidate('nope')));
});

test('Zuletzt genutzte Plätze zuerst', () => {
  assert.deepEqual(recentSpaces(sample()).map((s) => s.id), ['b', 'a']);
});

test('Beschädigte oder fremde Daten werden bereinigt statt zu crashen', () => {
  const bad = JSON.stringify({
    version: 1,
    spaces: [{ id: 'x', name: 5, width: -3, height: 1.5, depth: 999999, photo: '../../etc/passwd' }, null, { noid: true }],
    candidates: [{ id: 'k', spaceId: 'zzz' }, { id: 'k2', spaceId: 'x', priceCents: -5, rotated: 'yes' }],
    settings: { unit: 'inch', lang: 'fr' },
  });
  const d = parseData(bad);
  assert.equal(d.spaces.length, 1);
  assert.deepEqual([d.spaces[0].width, d.spaces[0].height, d.spaces[0].depth, d.spaces[0].photo], [null, null, null, null]);
  assert.equal(d.candidates.length, 1);
  assert.equal(d.candidates[0].priceCents, null);
  assert.equal(d.candidates[0].rotated, false);
  assert.deepEqual(d.settings, { unit: 'cm', lang: 'system' });
  assert.throws(() => parseData('{nicht json'));
  assert.throws(() => parseData(JSON.stringify({ version: 99 })), /newer_version/);
});

test('Links: nur http(s) oder leer', () => {
  assert.ok(isValidLink(''));
  assert.ok(isValidLink('https://example.com/sofa?id=3'));
  assert.ok(!isValidLink('javascript:alert(1)'));
  assert.ok(!isValidLink('example.com'));
});

test('Lange Texte werden gekappt, nicht verworfen', () => {
  const d = upsertSpace(EMPTY_DATA, { ...sp('l'), note: 'x'.repeat(9000), name: 'n'.repeat(500) });
  const re = parseData(serialize(d));
  assert.equal(re.spaces[0].note.length, 5000);
  assert.equal(re.spaces[0].name.length, 200);
});
