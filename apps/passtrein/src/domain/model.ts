// Datenmodell + reine Operationen (anlegen, duplizieren, löschen, (De-)Serialisierung, Migration).
// Persistenz-I/O liegt in src/store.ts; hier nichts Plattformabhängiges.
import { Clearance, Dims, NO_CLEARANCE } from './fit';
import type { Lang, Unit } from './units';

export const SCHEMA_VERSION = 1;

export interface Space extends Dims {
  id: string;
  name: string;
  note: string;
  photo: string | null; // Dateiname im App-Fotoordner, nicht absoluter Pfad
  createdAt: number;
  updatedAt: number;
}

export interface Candidate extends Dims {
  id: string;
  spaceId: string;
  name: string;
  clearance: Clearance;
  rotated: boolean;
  priceCents: number | null;
  link: string;
  note: string;
  photo: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  unit: Unit;
  lang: Lang | 'system';
}

export interface Data {
  version: number;
  spaces: Space[];
  candidates: Candidate[];
  settings: Settings;
}

export const EMPTY_DATA: Data = { version: SCHEMA_VERSION, spaces: [], candidates: [], settings: { unit: 'cm', lang: 'system' } };

let counter = 0;
export function newId(now = Date.now()): string {
  counter = (counter + 1) % 1e6;
  return `${now.toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function upsertSpace(d: Data, s: Space): Data {
  const exists = d.spaces.some((x) => x.id === s.id);
  return { ...d, spaces: exists ? d.spaces.map((x) => (x.id === s.id ? s : x)) : [...d.spaces, s] };
}

export function upsertCandidate(d: Data, c: Candidate): Data {
  if (!d.spaces.some((s) => s.id === c.spaceId)) throw new Error('space_missing');
  const exists = d.candidates.some((x) => x.id === c.id);
  return { ...d, candidates: exists ? d.candidates.map((x) => (x.id === c.id ? c : x)) : [...d.candidates, c] };
}

/** Löscht genau einen Platz und seine Möbel. Liefert die Fotodateien, die danach von niemandem mehr referenziert werden. */
export function deleteSpace(d: Data, spaceId: string): { data: Data; orphanPhotos: string[] } {
  const removedPhotos = [
    ...d.spaces.filter((s) => s.id === spaceId).map((s) => s.photo),
    ...d.candidates.filter((c) => c.spaceId === spaceId).map((c) => c.photo),
  ].filter(Boolean) as string[];
  const data: Data = { ...d, spaces: d.spaces.filter((s) => s.id !== spaceId), candidates: d.candidates.filter((c) => c.spaceId !== spaceId) };
  return { data, orphanPhotos: orphaned(data, removedPhotos) };
}

export function deleteCandidate(d: Data, candId: string): { data: Data; orphanPhotos: string[] } {
  const removedPhotos = d.candidates.filter((c) => c.id === candId).map((c) => c.photo).filter(Boolean) as string[];
  const data: Data = { ...d, candidates: d.candidates.filter((c) => c.id !== candId) };
  return { data, orphanPhotos: orphaned(data, removedPhotos) };
}

/** Nur Fotos, die nach der Änderung niemand mehr nutzt, dürfen gelöscht werden. */
export function orphaned(d: Data, photos: string[]): string[] {
  const used = new Set<string>([...d.spaces.map((s) => s.photo), ...d.candidates.map((c) => c.photo)].filter(Boolean) as string[]);
  return [...new Set(photos)].filter((p) => !used.has(p));
}

/** Dupliziert einen Platz mit allen Möbeln. Fotos werden geteilt referenziert (Löschen prüft Referenzen). */
export function duplicateSpace(d: Data, spaceId: string, suffix: string, now = Date.now()): { data: Data; newId: string } {
  const src = d.spaces.find((s) => s.id === spaceId);
  if (!src) throw new Error('space_missing');
  const id = newId(now);
  const copy: Space = { ...src, id, name: `${src.name} (${suffix})`, createdAt: now, updatedAt: now };
  const cands = d.candidates
    .filter((c) => c.spaceId === spaceId)
    .map((c) => ({ ...c, clearance: { ...c.clearance }, id: newId(now), spaceId: id, createdAt: now, updatedAt: now }));
  return { data: { ...d, spaces: [...d.spaces, copy], candidates: [...d.candidates, ...cands] }, newId: id };
}

export function candidatesOf(d: Data, spaceId: string): Candidate[] {
  return d.candidates.filter((c) => c.spaceId === spaceId);
}

export function recentSpaces(d: Data): Space[] {
  return [...d.spaces].sort((a, b) => b.updatedAt - a.updatedAt);
}

// ---------- Serialisierung mit Validierung ----------

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 20000 ? v : null);
const str = (v: unknown, max = 5000): string => (typeof v === 'string' ? v.slice(0, max) : '');
const photo = (v: unknown): string | null => (typeof v === 'string' && /^[\w.-]+$/.test(v) ? v : null);

export function parseData(json: string): Data {
  const raw = JSON.parse(json);
  if (!raw || typeof raw !== 'object') throw new Error('invalid');
  const v = typeof raw.version === 'number' ? raw.version : 0;
  if (v > SCHEMA_VERSION) throw new Error('newer_version');
  const spaces: Space[] = (Array.isArray(raw.spaces) ? raw.spaces : [])
    .filter((s: any) => s && typeof s.id === 'string')
    .map((s: any) => ({
      id: s.id,
      name: str(s.name, 200),
      width: num(s.width),
      height: num(s.height),
      depth: num(s.depth),
      note: str(s.note),
      photo: photo(s.photo),
      createdAt: Number(s.createdAt) || 0,
      updatedAt: Number(s.updatedAt) || 0,
    }));
  const ids = new Set(spaces.map((s) => s.id));
  const candidates: Candidate[] = (Array.isArray(raw.candidates) ? raw.candidates : [])
    .filter((c: any) => c && typeof c.id === 'string' && ids.has(c.spaceId))
    .map((c: any) => ({
      id: c.id,
      spaceId: c.spaceId,
      name: str(c.name, 200),
      width: num(c.width),
      height: num(c.height),
      depth: num(c.depth),
      clearance: {
        left: num(c.clearance?.left),
        right: num(c.clearance?.right),
        top: num(c.clearance?.top),
        back: num(c.clearance?.back),
        front: num(c.clearance?.front),
      },
      rotated: c.rotated === true,
      priceCents: typeof c.priceCents === 'number' && Number.isInteger(c.priceCents) && c.priceCents >= 0 ? c.priceCents : null,
      link: str(c.link, 2000),
      note: str(c.note),
      photo: photo(c.photo),
      createdAt: Number(c.createdAt) || 0,
      updatedAt: Number(c.updatedAt) || 0,
    }));
  const st = raw.settings ?? {};
  const settings: Settings = {
    unit: st.unit === 'mm' ? 'mm' : 'cm',
    lang: st.lang === 'de' || st.lang === 'en' ? st.lang : 'system',
  };
  return { version: SCHEMA_VERSION, spaces, candidates, settings };
}

export function serialize(d: Data): string {
  return JSON.stringify({ ...d, version: SCHEMA_VERSION });
}

export function emptyCandidate(spaceId: string, now = Date.now()): Candidate {
  return {
    id: newId(now), spaceId, name: '', width: null, height: null, depth: null,
    clearance: { ...NO_CLEARANCE }, rotated: false, priceCents: null, link: '', note: '', photo: null, createdAt: now, updatedAt: now,
  };
}

export function isValidLink(s: string): boolean {
  if (!s.trim()) return true;
  return /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(s.trim());
}
