// Lumvero Packklar – pure package logic (no React, no device APIs). Every function returns a new state.
// Meaning of the flags: "packed" on an item and "labelChecked" are always the user's own manual check.
// status "packed" means "packing finished" – never "shipped" or "delivered".

export const SCHEMA = 1;

export type PackageStatus = 'draft' | 'packing' | 'packed';
export type PhotoKind = 'content' | 'receipt';

export interface Item { id: string; name: string; packed: boolean }
export interface Photo { id: string; kind: PhotoKind; file: string; createdAt: number }
export interface Pkg {
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;          // shown name; defaults to the first item
  titleCustom: boolean;   // false: title follows the first item
  ref: string;            // optional neutral short reference from the order
  platform: string;       // optional hint only
  items: Item[];
  labelChecked: boolean;
  status: PackageStatus;
  packedAt?: number;
  photos: Photo[];        // content photos
  receipt?: Photo;        // optional drop-off receipt (separate attribute)
}
export interface State { schema: number; packages: Pkg[]; activeId?: string }

export const emptyState = (): State => ({ schema: SCHEMA, packages: [] });

let counter = 0;
export function newId(prefix: string, now = Date.now(), rnd = Math.random): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${now.toString(36)}${counter.toString(36)}${Math.floor(rnd() * 1e9).toString(36)}`;
}

const clean = (s: string | undefined) => (s || '').replace(/\s+/g, ' ').trim();

export interface NewPackageInput { id: string; itemNames: string[]; title?: string; ref?: string; platform?: string; now: number; itemIds?: string[] }
export type Result = { ok: true; state: State } | { ok: false; state: State; error: string };

export function createPackage(s: State, inp: NewPackageInput): Result {
  if (s.packages.some((p) => p.id === inp.id)) return { ok: true, state: s }; // double tap: same form token, no duplicate
  const names = inp.itemNames.map(clean).filter(Boolean);
  if (!names.length) return { ok: false, state: s, error: 'Trag mindestens einen Artikel ein.' };
  const items: Item[] = names.map((name, i) => ({ id: inp.itemIds?.[i] || newId('it', inp.now + i), name, packed: false }));
  const title = clean(inp.title);
  const p: Pkg = {
    id: inp.id, createdAt: inp.now, updatedAt: inp.now,
    title: title || names[0], titleCustom: !!title,
    ref: clean(inp.ref), platform: clean(inp.platform),
    items, labelChecked: false, status: 'draft', photos: [],
  };
  return { ok: true, state: { ...s, packages: [p, ...s.packages] } };
}

export const find = (s: State, id: string) => s.packages.find((p) => p.id === id);

function update(s: State, id: string, now: number, fn: (p: Pkg) => Pkg): State {
  return { ...s, packages: s.packages.map((p) => (p.id === id ? { ...fn(p), updatedAt: now } : p)) };
}

// A finished package that is changed afterwards is no longer "packed": it goes back to an open state.
function reopenIfPacked(p: Pkg, s: State): Pkg {
  if (p.status !== 'packed') return p;
  return { ...p, status: s.activeId === p.id ? 'packing' : 'draft', packedAt: undefined };
}

/** Bring exactly one package into packing mode. The previously active one keeps all its checks and becomes a draft again. */
export function startPacking(s: State, id: string, now: number): { state: State; paused?: string } {
  const p = find(s, id);
  if (!p || p.status === 'packed') return { state: s };
  const prev = s.activeId && s.activeId !== id ? find(s, s.activeId) : undefined;
  let next: State = { ...s, activeId: id };
  if (prev && prev.status === 'packing') next = update(next, prev.id, now, (q) => ({ ...q, status: 'draft' }));
  next = update(next, id, now, (q) => ({ ...q, status: 'packing' }));
  return { state: next, paused: prev?.status === 'packing' ? prev.id : undefined };
}

export function pausePacking(s: State, now: number): State {
  if (!s.activeId) return s;
  const id = s.activeId;
  const p = find(s, id);
  let next: State = { ...s, activeId: undefined };
  if (p && p.status === 'packing') next = update(next, id, now, (q) => ({ ...q, status: 'draft' }));
  return next;
}

export function toggleItem(s: State, pkgId: string, itemId: string, now: number): State {
  return update(s, pkgId, now, (p) => {
    if (p.status === 'packed') return p; // finished: change the content first (that reopens it)
    return { ...p, items: p.items.map((it) => (it.id === itemId ? { ...it, packed: !it.packed } : it)) };
  });
}

/** Content changes: adding, renaming or removing an item. A renamed item loses its check; the package reopens. */
export function addItem(s: State, pkgId: string, name: string, now: number, itemId = newId('it', now)): Result {
  const n = clean(name);
  if (!n) return { ok: false, state: s, error: 'Der Artikel braucht einen Namen.' };
  return { ok: true, state: update(s, pkgId, now, (p) => reopenIfPacked({ ...p, items: [...p.items, { id: itemId, name: n, packed: false }] }, s)) };
}

export function renameItem(s: State, pkgId: string, itemId: string, name: string, now: number): Result {
  const n = clean(name);
  if (!n) return { ok: false, state: s, error: 'Der Artikel braucht einen Namen.' };
  const p = find(s, pkgId);
  const it = p?.items.find((i) => i.id === itemId);
  if (!p || !it || it.name === n) return { ok: true, state: s };
  return { ok: true, state: update(s, pkgId, now, (q) => {
    const items = q.items.map((i) => (i.id === itemId ? { ...i, name: n, packed: false } : i));
    const title = q.titleCustom ? q.title : items[0].name;
    return reopenIfPacked({ ...q, items, title }, s);
  }) };
}

export function removeItem(s: State, pkgId: string, itemId: string, now: number): Result {
  const p = find(s, pkgId);
  if (!p) return { ok: true, state: s };
  if (p.items.length <= 1) return { ok: false, state: s, error: 'Ein Paket braucht mindestens einen Artikel.' };
  return { ok: true, state: update(s, pkgId, now, (q) => {
    const items = q.items.filter((i) => i.id !== itemId);
    const title = q.titleCustom ? q.title : items[0].name;
    return reopenIfPacked({ ...q, items, title }, s);
  }) };
}

/** Reference or platform changed: the manual label check no longer applies. Title changes do not touch any check. */
export function setDetails(s: State, pkgId: string, d: { title?: string; ref?: string; platform?: string }, now: number): State {
  const p = find(s, pkgId);
  if (!p) return s;
  const ref = d.ref === undefined ? p.ref : clean(d.ref);
  const platform = d.platform === undefined ? p.platform : clean(d.platform);
  const refChanged = ref !== p.ref || platform !== p.platform;
  return update(s, pkgId, now, (q) => {
    let next: Pkg = { ...q, ref, platform };
    if (d.title !== undefined) {
      const t = clean(d.title);
      next = { ...next, title: t || q.items[0].name, titleCustom: !!t };
    }
    if (refChanged) next = reopenIfPacked({ ...next, labelChecked: false }, s);
    return next;
  });
}

export function setLabelChecked(s: State, pkgId: string, checked: boolean, now: number): State {
  return update(s, pkgId, now, (p) => (p.status === 'packed' ? p : { ...p, labelChecked: checked }));
}

export function missing(p: Pkg): string[] {
  const out: string[] = [];
  const open = p.items.filter((i) => !i.packed);
  if (open.length === 1) out.push(`„${open[0].name}“ ist noch nicht abgehakt`);
  else if (open.length > 1) out.push(`${open.length} Artikel sind noch nicht abgehakt`);
  if (!p.labelChecked) out.push('Etikett noch nicht abgeglichen');
  return out;
}

export const canFinish = (p: Pkg) => p.items.length > 0 && missing(p).length === 0;

/** Idempotent: a second tap on a finished package changes nothing. */
export function finishPacking(s: State, pkgId: string, now: number): Result {
  const p = find(s, pkgId);
  if (!p) return { ok: false, state: s, error: 'Paket nicht gefunden.' };
  if (p.status === 'packed') return { ok: true, state: s };
  if (!canFinish(p)) return { ok: false, state: s, error: missing(p).join(' · ') };
  const next = update(s, pkgId, now, (q) => ({ ...q, status: 'packed', packedAt: now }));
  return { ok: true, state: { ...next, activeId: s.activeId === pkgId ? undefined : s.activeId } };
}

export function addContentPhoto(s: State, pkgId: string, photo: Photo, now: number): State {
  return update(s, pkgId, now, (p) => ({ ...p, photos: [...p.photos, { ...photo, kind: 'content' }] }));
}

/** Sets or replaces the receipt. Returns the file of the replaced photo so the caller deletes it only after the new state is saved. */
export function setReceipt(s: State, pkgId: string, photo: Photo, now: number): { state: State; replacedFile?: string } {
  const p = find(s, pkgId);
  if (!p) return { state: s };
  return { state: update(s, pkgId, now, (q) => ({ ...q, receipt: { ...photo, kind: 'receipt' } })), replacedFile: p.receipt?.file };
}

export function removePhoto(s: State, pkgId: string, photoId: string, now: number): { state: State; file?: string } {
  const p = find(s, pkgId);
  if (!p) return { state: s };
  if (p.receipt?.id === photoId) return { state: update(s, pkgId, now, (q) => ({ ...q, receipt: undefined })), file: p.receipt.file };
  const ph = p.photos.find((x) => x.id === photoId);
  if (!ph) return { state: s };
  return { state: update(s, pkgId, now, (q) => ({ ...q, photos: q.photos.filter((x) => x.id !== photoId) })), file: ph.file };
}

/** Deletes one package; returns exactly its own files (no files of other packages). */
export function deletePackage(s: State, pkgId: string): { state: State; files: string[] } {
  const p = find(s, pkgId);
  if (!p) return { state: s, files: [] };
  const files = [...p.photos.map((x) => x.file), ...(p.receipt ? [p.receipt.file] : [])];
  return { state: { ...s, packages: s.packages.filter((x) => x.id !== pkgId), activeId: s.activeId === pkgId ? undefined : s.activeId }, files };
}

export function sections(s: State) {
  const active = s.activeId ? find(s, s.activeId) : undefined;
  const open = s.packages.filter((p) => p.status !== 'packed' && p.id !== active?.id);
  const packed = s.packages.filter((p) => p.status === 'packed').sort((a, b) => (b.packedAt || 0) - (a.packedAt || 0));
  return { active: active && active.status !== 'packed' ? active : undefined, open, packed };
}

/** Neutral text record for the system share sheet. No address, no full tracking number (the app never stores them). */
export function protocolText(p: Pkg, fmt: (t: number) => string): string {
  const lines = [`Paket: ${p.title}`];
  if (p.ref) lines.push(`Referenz: ${p.ref}`);
  if (p.platform) lines.push(`Plattform: ${p.platform}`);
  lines.push('Inhalt (von mir abgehakt):');
  p.items.forEach((i) => lines.push(`- ${i.name}${i.packed ? '' : ' (nicht abgehakt)'}`));
  lines.push(`Etikett von mir abgeglichen: ${p.labelChecked ? 'ja' : 'nein'}`);
  if (p.packedAt) lines.push(`Packen abgeschlossen: ${fmt(p.packedAt)}`);
  lines.push(`Fotos vom Inhalt: ${p.photos.length}`);
  lines.push(`Einlieferungsbeleg abgelegt: ${p.receipt ? 'ja' : 'nein'}`);
  lines.push('Erstellt mit Lumvero Packklar. Persönliche Packnotiz, kein Versandnachweis.');
  return lines.join('\n');
}

/** Validates and migrates loaded data. Unknown or broken entries are dropped instead of crashing the app. */
export function migrate(raw: unknown): State {
  const r = raw as Partial<State> | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.packages)) return emptyState();
  const okStatus = (x: unknown): x is PackageStatus => x === 'draft' || x === 'packing' || x === 'packed';
  const packages = r.packages.filter((p: any) => p && typeof p.id === 'string' && Array.isArray(p.items) && p.items.length > 0)
    .map((p: any): Pkg => ({
      id: p.id, createdAt: +p.createdAt || 0, updatedAt: +p.updatedAt || 0,
      title: String(p.title || p.items[0]?.name || 'Paket'), titleCustom: !!p.titleCustom,
      ref: String(p.ref || ''), platform: String(p.platform || ''),
      items: p.items.filter((i: any) => i && typeof i.id === 'string').map((i: any) => ({ id: i.id, name: String(i.name || ''), packed: !!i.packed })),
      labelChecked: !!p.labelChecked, status: okStatus(p.status) ? p.status : 'draft', packedAt: p.packedAt ? +p.packedAt : undefined,
      photos: Array.isArray(p.photos) ? p.photos.filter((x: any) => x && x.file).map((x: any) => ({ id: String(x.id), kind: 'content' as const, file: String(x.file), createdAt: +x.createdAt || 0 })) : [],
      receipt: p.receipt && p.receipt.file ? { id: String(p.receipt.id), kind: 'receipt', file: String(p.receipt.file), createdAt: +p.receipt.createdAt || 0 } : undefined,
    }));
  const activeId = packages.some((p) => p.id === r.activeId && p.status === 'packing') ? r.activeId : undefined;
  // never two visible packing modes: anything else marked "packing" goes back to draft
  const fixed = packages.map((p) => (p.status === 'packing' && p.id !== activeId ? { ...p, status: 'draft' as const } : p));
  return { schema: SCHEMA, packages: fixed, activeId };
}
