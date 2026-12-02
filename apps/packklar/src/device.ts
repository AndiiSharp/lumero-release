// Device bindings: private file storage, camera / photo picker, re-encoding (drops EXIF incl. GPS), share sheet.
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';
import { FS, storePhoto } from './store';
import { Photo, PhotoKind } from './model';

export const deviceFS: FS = {
  dir: FileSystem.documentDirectory || '',
  read: (p) => FileSystem.readAsStringAsync(p),
  write: (p, d) => FileSystem.writeAsStringAsync(p, d),
  async exists(p) {
    const i = await FileSystem.getInfoAsync(p);
    return i.exists ? { exists: true, size: (i as any).size } : { exists: false };
  },
  move: (from, to) => FileSystem.moveAsync({ from, to }),
  copy: (from, to) => FileSystem.copyAsync({ from, to }),
  remove: (p) => FileSystem.deleteAsync(p, { idempotent: true }),
  async mkdir(p) {
    const i = await FileSystem.getInfoAsync(p);
    if (!i.exists) await FileSystem.makeDirectoryAsync(p, { intermediates: true });
  },
};

export type PhotoResult =
  | { photo: Photo }
  | { canceled: true }
  | { denied: true }
  | { error: string };

async function finish(uri: string, kind: PhotoKind): Promise<PhotoResult> {
  let processed: string | undefined;
  try {
    // re-encode: limits size and writes a fresh JPEG without the original metadata (EXIF/GPS)
    const r = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1600 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
    processed = r.uri;
    const photo = await storePhoto(deviceFS, processed, kind, Date.now());
    return { photo };
  } catch {
    return { error: 'Das Foto konnte nicht gespeichert werden. Dein Paket ist unverändert. Prüfe den freien Speicher und versuch es noch einmal.' };
  } finally {
    FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    if (processed) FileSystem.deleteAsync(processed, { idempotent: true }).catch(() => {});
  }
}

/** Camera permission is requested only here, when the user taps a photo action. */
export async function takePhoto(kind: PhotoKind): Promise<PhotoResult> {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { denied: true };
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85, exif: false, allowsEditing: false });
    if (res.canceled || !res.assets?.length) return { canceled: true };
    return finish(res.assets[0].uri, kind);
  } catch {
    return { error: 'Die Kamera ließ sich nicht öffnen. Dein Paket ist unverändert. Du kannst ohne Foto weitermachen.' };
  }
}

/** System photo picker (no library permission needed), e.g. for a receipt screenshot. */
export async function pickPhoto(kind: PhotoKind): Promise<PhotoResult> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85, exif: false, allowsMultipleSelection: false });
    if (res.canceled || !res.assets?.length) return { canceled: true };
    return finish(res.assets[0].uri, kind);
  } catch {
    return { error: 'Die Fotoauswahl ließ sich nicht öffnen. Dein Paket ist unverändert.' };
  }
}

export async function sharePhoto(uri: string): Promise<string | undefined> {
  try {
    if (!(await Sharing.isAvailableAsync())) return 'Teilen ist auf diesem Gerät nicht verfügbar.';
    await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: 'Foto teilen' });
  } catch {
    return 'Das Foto konnte nicht geteilt werden. Es ist weiterhin in der App gespeichert.';
  }
}

export async function shareText(message: string): Promise<string | undefined> {
  try { await Share.share({ message }); } catch { return 'Teilen hat nicht geklappt. Es wurde nichts verändert.'; }
}
