import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model';
import { FS, loadState, saveState, storePhoto, removeFiles, STATE_FILE } from '../src/store';

// in-memory file system with failure switches (simulated storage problems)
function memFS() {
  const files = new Map<string, string>();
  const fail = { write: false, copy: false, move: false };
  const fs: FS & { files: Map<string, string>; fail: typeof fail } = {
    dir: 'doc/', files, fail,
    async read(p) { if (!files.has(p)) throw new Error('missing'); return files.get(p)!; },
    async write(p, d) { if (fail.write) throw new Error('disk full'); files.set(p, d); },
    async exists(p) { return files.has(p) ? { exists: true, size: files.get(p)!.length } : { exists: false }; },
    async move(a, b) { if (fail.move) throw new Error('move'); files.set(b, files.get(a)!); files.delete(a); },
    async copy(a, b) { if (fail.copy) throw new Error('disk full'); files.set(b, files.get(a) ?? 'img'); },
    async remove(p) { files.delete(p); },
    async mkdir() {},
  };
  return fs;
}

const T = 1_700_000_000_000;
function twoPackages() {
  let s = M.emptyState();
  s = (M.createPackage(s, { id: 'A', itemNames: ['Mario Kart 7 mit OVP'], ref: 'K-4711', now: T }) as any).state;
  s = (M.createPackage(s, { id: 'B', itemNames: ['Pokémon Yahtzee Junior'], now: T + 1 }) as any).state;
  return s;
}

test('create: at least one non-empty item, title from first item', () => {
  const r = M.createPackage(M.emptyState(), { id: 'x', itemNames: ['  ', ''], now: T });
  assert.equal(r.ok, false);
  const ok = M.createPackage(M.emptyState(), { id: 'x', itemNames: ['  DS Spiel ', 'Hülle'], now: T });
  assert.ok(ok.ok);
  const p = M.find(ok.state, 'x')!;
  assert.equal(p.title, 'DS Spiel');
  assert.equal(p.items.length, 2);
  assert.equal(p.status, 'draft');
});

test('QA04 double tap on create does not duplicate; double finish is a no-op', () => {
  let s = (M.createPackage(M.emptyState(), { id: 'x', itemNames: ['A'], now: T }) as any).state;
  s = (M.createPackage(s, { id: 'x', itemNames: ['A'], now: T }) as any).state;
  assert.equal(s.packages.length, 1);
  const it = s.packages[0].items[0].id;
  s = M.toggleItem(s, 'x', it, T); s = M.setLabelChecked(s, 'x', true, T);
  const f1 = M.finishPacking(s, 'x', T + 5); assert.ok(f1.ok);
  const f2 = M.finishPacking(f1.state, 'x', T + 9); assert.ok(f2.ok);
  assert.equal(M.find(f2.state, 'x')!.packedAt, T + 5);
});

test('QA02 reference scenario: two parallel packages stay separate', () => {
  let s = twoPackages();
  s = M.startPacking(s, 'A', T).state;
  const a = M.find(s, 'A')!;
  s = M.toggleItem(s, 'A', a.items[0].id, T);
  s = M.setLabelChecked(s, 'A', true, T);
  s = M.addContentPhoto(s, 'A', { id: 'p1', kind: 'content', file: 'photos/p1.jpg', createdAt: T }, T);
  const f = M.finishPacking(s, 'A', T + 10); assert.ok(f.ok); s = f.state;
  s = M.setReceipt(s, 'A', { id: 'r1', kind: 'receipt', file: 'photos/r1.jpg', createdAt: T }, T + 20).state;
  const A = M.find(s, 'A')!, B = M.find(s, 'B')!;
  assert.equal(A.status, 'packed'); assert.equal(A.receipt!.id, 'r1'); assert.equal(A.photos.length, 1);
  assert.equal(B.status, 'draft'); assert.equal(B.items[0].packed, false); assert.equal(B.labelChecked, false);
  assert.equal(B.photos.length, 0); assert.equal(B.receipt, undefined);
  const sec = M.sections(s);
  assert.deepEqual(sec.open.map((p) => p.id), ['B']); assert.deepEqual(sec.packed.map((p) => p.id), ['A']);
});

test('one active packing mode: switching pauses the other and keeps its checks', () => {
  let s = twoPackages();
  s = M.startPacking(s, 'A', T).state;
  s = M.toggleItem(s, 'A', M.find(s, 'A')!.items[0].id, T);
  const r = M.startPacking(s, 'B', T + 1);
  assert.equal(r.paused, 'A');
  s = r.state;
  assert.equal(s.activeId, 'B');
  assert.equal(M.find(s, 'A')!.status, 'draft');
  assert.equal(M.find(s, 'A')!.items[0].packed, true);
  assert.equal(s.packages.filter((p) => p.status === 'packing').length, 1);
});

test('QA03 two items with the same name are independent', () => {
  let s = (M.createPackage(M.emptyState(), { id: 'x', itemNames: ['Würfel', 'Würfel'], now: T }) as any).state;
  const [i1, i2] = M.find(s, 'x')!.items;
  assert.notEqual(i1.id, i2.id);
  s = M.toggleItem(s, 'x', i1.id, T);
  const p = M.find(s, 'x')!;
  assert.equal(p.items[0].packed, true); assert.equal(p.items[1].packed, false);
});

test('QA05 finish is blocked until all items and the label check are done, with a clear list', () => {
  let s = (M.createPackage(M.emptyState(), { id: 'x', itemNames: ['Brettspiel', 'Zubehörbeutel'], now: T }) as any).state;
  let r = M.finishPacking(s, 'x', T); assert.equal(r.ok, false);
  assert.match((r as any).error, /2 Artikel/); assert.match((r as any).error, /Etikett/);
  s = M.toggleItem(s, 'x', M.find(s, 'x')!.items[0].id, T);
  s = M.toggleItem(s, 'x', M.find(s, 'x')!.items[1].id, T);
  r = M.finishPacking(s, 'x', T); assert.equal(r.ok, false); assert.deepEqual(M.missing(M.find(s, 'x')!), ['Etikett noch nicht abgeglichen']);
  s = M.setLabelChecked(s, 'x', true, T);
  assert.ok(M.finishPacking(s, 'x', T).ok);
});

test('QA06 content change resets the affected item; reference change resets the label check; finished package reopens', () => {
  let s = (M.createPackage(M.emptyState(), { id: 'x', itemNames: ['Spiel', 'Anleitung'], ref: 'R1', now: T }) as any).state;
  const [a, b] = M.find(s, 'x')!.items;
  s = M.toggleItem(s, 'x', a.id, T); s = M.toggleItem(s, 'x', b.id, T); s = M.setLabelChecked(s, 'x', true, T);
  s = M.finishPacking(s, 'x', T).state;
  s = (M.renameItem(s, 'x', b.id, 'Anleitung (DE)', T) as any).state;
  let p = M.find(s, 'x')!;
  assert.equal(p.status, 'draft'); assert.equal(p.items[0].packed, true); assert.equal(p.items[1].packed, false); assert.equal(p.labelChecked, true);
  s = M.toggleItem(s, 'x', b.id, T);
  s = M.setDetails(s, 'x', { title: 'Neuer Titel' }, T);
  assert.equal(M.find(s, 'x')!.labelChecked, true, 'title change keeps the label check');
  s = M.setDetails(s, 'x', { ref: 'R2' }, T);
  p = M.find(s, 'x')!;
  assert.equal(p.labelChecked, false); assert.equal(p.items[0].packed, true);
  s = (M.addItem(s, 'x', 'Karte', T, 'new') as any).state;
  assert.equal(M.find(s, 'x')!.items[2].packed, false);
  assert.equal(M.removeItem(s, 'x', 'new', T).ok, true);
});

test('QA07/08 persistence round trip incl. migration; packed never shown as shipped', async () => {
  const fs = memFS();
  let s = twoPackages();
  s = M.startPacking(s, 'A', T).state;
  await saveState(fs, s);
  const loaded = (await loadState(fs)).state;
  assert.deepEqual(JSON.parse(JSON.stringify(loaded)), JSON.parse(JSON.stringify(s)));
  assert.equal(loaded.activeId, 'A');
  const t = M.protocolText(M.find(loaded, 'A')!, () => 'x');
  assert.doesNotMatch(t, /versendet|zugestellt|Nachweis erbracht/);
  assert.match(t, /kein Versandnachweis/);
});

test('migration repairs two "packing" packages and drops broken entries', () => {
  const st = M.migrate({ schema: 1, activeId: 'B', packages: [
    { id: 'A', items: [{ id: 'i', name: 'x' }], status: 'packing' },
    { id: 'B', items: [{ id: 'j', name: 'y' }], status: 'packing' },
    { id: 'C', items: [] }, null,
  ] });
  assert.deepEqual(st.packages.map((p) => [p.id, p.status]), [['A', 'draft'], ['B', 'packing']]);
  assert.equal(M.migrate('garbage').packages.length, 0);
});

test('interrupted save: temp file is used when the main file is missing', async () => {
  const fs = memFS();
  const s = twoPackages();
  fs.fail.move = true;
  await assert.rejects(saveState(fs, s));
  fs.fail.move = false;
  assert.equal(fs.files.has('doc/' + STATE_FILE), false);
  const loaded = await loadState(fs);
  assert.equal(loaded.state.packages.length, 2);
  assert.equal(fs.files.has('doc/' + STATE_FILE), true);
});

test('QA11 unreadable state file gives a clear warning instead of a crash', async () => {
  const fs = memFS();
  fs.files.set('doc/' + STATE_FILE, '{kaputt');
  const r = await loadState(fs);
  assert.equal(r.state.packages.length, 0);
  // falls through to tmp (absent) -> empty state; data file untouched
  assert.equal(fs.files.get('doc/' + STATE_FILE), '{kaputt');
});

test('QA11 simulated full storage: photo is not stored, no half file remains', async () => {
  const fs = memFS();
  fs.fail.copy = true;
  await assert.rejects(storePhoto(fs, 'cache/x.jpg', 'content', T));
  assert.equal([...fs.files.keys()].filter((k) => k.includes('photos/')).length, 0);
});

test('QA12 replacing a receipt: old photo survives a failed write', async () => {
  const fs = memFS();
  let s = twoPackages();
  fs.files.set('cache/old.jpg', 'OLD');
  const old = await storePhoto(fs, 'cache/old.jpg', 'receipt', T);
  s = M.setReceipt(s, 'A', old, T).state;
  await saveState(fs, s);
  // new photo stored, but saving the state fails -> caller must keep the old one and drop the new file
  fs.files.set('cache/new.jpg', 'NEW');
  const neu = await storePhoto(fs, 'cache/new.jpg', 'receipt', T + 1);
  const r = M.setReceipt(s, 'A', neu, T + 1);
  fs.fail.write = true;
  await assert.rejects(saveState(fs, r.state));
  await removeFiles(fs, [neu.file]);          // app does this on failure
  fs.fail.write = false;
  const back = (await loadState(fs)).state;
  assert.equal(M.find(back, 'A')!.receipt!.id, old.id);
  assert.equal(fs.files.get('doc/' + old.file), 'OLD');
  // successful replace: old file is removed only after the save
  const ok = M.setReceipt(back, 'A', neu, T + 2);
  fs.files.set('doc/' + neu.file, 'NEW');
  await saveState(fs, ok.state); await removeFiles(fs, [ok.replacedFile!]);
  assert.equal(fs.files.has('doc/' + old.file), false);
  assert.equal(fs.files.get('doc/' + neu.file), 'NEW');
});

test('QA13 delete returns only the own files; other packages untouched', () => {
  let s = twoPackages();
  s = M.addContentPhoto(s, 'A', { id: 'a1', kind: 'content', file: 'photos/a1.jpg', createdAt: T }, T);
  s = M.addContentPhoto(s, 'B', { id: 'b1', kind: 'content', file: 'photos/b1.jpg', createdAt: T }, T);
  s = M.setReceipt(s, 'A', { id: 'ar', kind: 'receipt', file: 'photos/ar.jpg', createdAt: T }, T).state;
  const r = M.deletePackage(s, 'A');
  assert.deepEqual(r.files.sort(), ['photos/a1.jpg', 'photos/ar.jpg']);
  assert.deepEqual(r.state.packages.map((p) => p.id), ['B']);
  assert.equal(M.find(r.state, 'B')!.photos[0].file, 'photos/b1.jpg');
});

test('removeFiles never touches paths outside the photo folder', async () => {
  const fs = memFS();
  fs.files.set('doc/' + STATE_FILE, '{}');
  await removeFiles(fs, [STATE_FILE, '../x']);
  assert.ok(fs.files.has('doc/' + STATE_FILE));
});
