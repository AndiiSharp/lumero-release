// Persistence: one JSON file with schema version in the app's private document folder, written atomically
// (temp file -> move). Photos live in <doc>/photos/. The file system is injected so tests can simulate failures.
import { migrate, emptyState, State, Photo, PhotoKind, newId } from './model';

export interface FS {
  dir: string;                                              // private document directory, ends with '/'
  read(path: string): Promise<string>;
  write(path: string, data: string): Promise<void>;
  exists(path: string): Promise<{ exists: boolean; size?: number }>;
  move(from: string, to: string): Promise<void>;
  copy(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;                      // must not throw if missing
  mkdir(path: string): Promise<void>;                       // idempotent
}

export const STATE_FILE = 'packklar-state.json';
const TMP = 'packklar-state.tmp.json';
export const PHOTO_DIR = 'photos/';

export async function loadState(fs: FS): Promise<{ state: State; warning?: string }> {
  for (const name of [STATE_FILE, TMP]) {
    const info = await fs.exists(fs.dir + name).catch(() => ({ exists: false }));
    if (!info.exists) continue;
    try {
      const state = migrate(JSON.parse(await fs.read(fs.dir + name)));
      if (name === TMP) await saveState(fs, state).catch(() => {}); // interrupted save: finish it
      return { state };
    } catch {
      if (name === STATE_FILE) continue; // try the temp copy before giving up
      return { state: emptyState(), warning: 'Gespeicherte Pakete konnten nicht gelesen werden. Die Datei wurde nicht verändert.' };
    }
  }
  return { state: emptyState() };
}

export async function saveState(fs: FS, state: State): Promise<void> {
  const data = JSON.stringify(state);
  await fs.write(fs.dir + TMP, data);
  const check = await fs.exists(fs.dir + TMP);
  if (!check.exists || (check.size !== undefined && check.size < data.length / 4)) throw new Error('write-check');
  await fs.remove(fs.dir + STATE_FILE);
  await fs.move(fs.dir + TMP, fs.dir + STATE_FILE);
}

/** Copies a picked/processed image into private storage. Throws without leaving a half file behind. */
export async function storePhoto(fs: FS, srcUri: string, kind: PhotoKind, now: number): Promise<Photo> {
  await fs.mkdir(fs.dir + PHOTO_DIR);
  const id = newId(kind === 'receipt' ? 'rc' : 'ph', now);
  const file = PHOTO_DIR + id + '.jpg';
  try {
    await fs.copy(srcUri, fs.dir + file);
    const info = await fs.exists(fs.dir + file);
    if (!info.exists || info.size === 0) throw new Error('empty');
  } catch (e) {
    await fs.remove(fs.dir + file).catch(() => {});
    throw e;
  }
  return { id, kind, file, createdAt: now };
}

export async function removeFiles(fs: FS, files: string[]): Promise<void> {
  for (const f of files) if (f && f.startsWith(PHOTO_DIR)) await fs.remove(fs.dir + f).catch(() => {});
}

export const photoUri = (fs: FS, file: string) => fs.dir + file;
