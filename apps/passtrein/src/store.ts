// Persistenz: eine JSON-Datei im App-Dokumentordner, atomar über temp + Backup geschrieben,
// Schreibvorgänge strikt nacheinander (Warteschlange), damit schnelles Speichern nichts überschreibt.
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { Data, EMPTY_DATA, parseData, serialize, newId } from './domain/model';

const DIR = FileSystem.documentDirectory as string;
const MAIN = DIR + 'passt-rein.json';
const TMP = DIR + 'passt-rein.tmp';
const BAK = DIR + 'passt-rein.bak';
export const PHOTO_DIR = DIR + 'photos/';

export async function loadData(): Promise<{ data: Data; recovered: boolean }> {
  for (const [file, isBak] of [[MAIN, false], [BAK, true]] as const) {
    const info = await FileSystem.getInfoAsync(file);
    if (!info.exists) continue;
    try {
      const text = await FileSystem.readAsStringAsync(file);
      return { data: parseData(text), recovered: isBak };
    } catch {
      // Unlesbare Datei aufheben statt überschreiben.
      await FileSystem.copyAsync({ from: file, to: `${DIR}defekt-${Date.now()}.json` }).catch(() => {});
    }
  }
  const anyFile = (await FileSystem.getInfoAsync(MAIN)).exists || (await FileSystem.getInfoAsync(BAK)).exists;
  return { data: EMPTY_DATA, recovered: anyFile };
}

let queue: Promise<void> = Promise.resolve();

export function saveData(d: Data): Promise<void> {
  const text = serialize(d);
  const job = queue.then(async () => {
    await FileSystem.writeAsStringAsync(TMP, text);
    const check = await FileSystem.readAsStringAsync(TMP);
    if (check !== text) throw new Error('verify_failed');
    if ((await FileSystem.getInfoAsync(MAIN)).exists) {
      await FileSystem.deleteAsync(BAK, { idempotent: true });
      await FileSystem.moveAsync({ from: MAIN, to: BAK });
    }
    await FileSystem.moveAsync({ from: TMP, to: MAIN });
  });
  queue = job.catch(() => {});
  return job;
}

export function photoUri(name: string | null): string | null {
  return name ? PHOTO_DIR + name : null;
}

/** Verkleinert ein gewähltes Foto (max. 1600 px, JPEG) und legt es im App-Ordner ab. Ohne EXIF/GPS. */
export async function importPhoto(srcUri: string): Promise<string> {
  await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true }).catch(() => {});
  const out = await ImageManipulator.manipulateAsync(srcUri, [{ resize: { width: 1600 } }], {
    compress: 0.75,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  const name = `${newId()}.jpg`;
  await FileSystem.moveAsync({ from: out.uri, to: PHOTO_DIR + name });
  return name;
}

export async function deletePhotos(names: string[]): Promise<void> {
  for (const n of names) await FileSystem.deleteAsync(PHOTO_DIR + n, { idempotent: true }).catch(() => {});
}

export async function photoExists(name: string | null): Promise<boolean> {
  if (!name) return false;
  try {
    return (await FileSystem.getInfoAsync(PHOTO_DIR + name)).exists;
  } catch {
    return false;
  }
}

export async function photoBase64(name: string | null): Promise<string | null> {
  if (!name || !(await photoExists(name))) return null;
  try {
    return await FileSystem.readAsStringAsync(PHOTO_DIR + name, { encoding: FileSystem.EncodingType.Base64 });
  } catch {
    return null;
  }
}
