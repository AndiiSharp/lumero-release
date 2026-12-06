import React, { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useApp } from './appstate';
import { importPhoto } from './store';
import { Btn, Photo, Segmented } from './ui';
import { parseLength, toInput, Unit } from './domain/units';

/** Entwürfe überleben Zurückspringen und erneutes Öffnen, solange die App läuft. */
const drafts = new Map<string, any>();
export function useDraft<T>(key: string, init: () => T): [T, (fn: (d: T) => T) => void, () => void] {
  const [d, setD] = useState<T>(() => drafts.get(key) ?? init());
  const set = (fn: (d: T) => T) =>
    setD((prev) => {
      const next = fn(prev);
      drafts.set(key, next);
      return next;
    });
  const clear = () => drafts.delete(key);
  return [d, set, clear];
}

/** Fragt vor dem Verlassen mit ungespeicherten Änderungen nach. */
export function useLeaveGuard(dirty: boolean, onDiscard: () => void) {
  const { setLeaveGuard, L, back } = useApp();
  const allow = useRef(false);
  useEffect(() => {
    setLeaveGuard(() => {
      if (allow.current || !dirty) return true;
      Alert.alert(L.discardTitle, L.discardBody, [
        { text: L.keepEditing, style: 'cancel' },
        { text: L.discard, style: 'destructive', onPress: () => { allow.current = true; onDiscard(); back(); } },
      ]);
      return false;
    });
    return () => setLeaveGuard(null);
  }, [dirty]);
  return () => { allow.current = true; };
}

/** Rechnet Formularwerte beim Einheitenwechsel verlustfrei um (nur gültige Werte). */
export function convertInputs<T extends Record<string, string>>(vals: T, from: Unit, to: Unit, lang: 'de' | 'en'): T {
  const out: any = {};
  for (const k of Object.keys(vals)) {
    const r = parseLength(vals[k], from, { allowZero: true });
    out[k] = r.ok && r.mm != null ? toInput(r.mm, to, lang) : vals[k];
  }
  return out;
}

export function UnitSwitch({ onChange }: { onChange: (from: Unit, to: Unit) => void }) {
  const { unit, L, commit } = useApp();
  return (
    <View style={{ marginBottom: 14 }}>
      <Segmented label={L.unit} value={unit} options={[{ value: 'cm', label: 'cm' }, { value: 'mm', label: 'mm' }]}
        onChange={(u) => {
          if (u === unit) return;
          onChange(unit, u);
          commit((d) => ({ ...d, settings: { ...d.settings, unit: u } })).catch(() => {});
        }} />
    </View>
  );
}

export function PhotoPicker({ value, onChange }: { value: string | null; onChange: (n: string | null) => void }) {
  const { L, th } = useApp();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const pick = async (camera: boolean) => {
    setMsg(null);
    try {
      if (camera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) { setMsg(L.photoDenied); return; }
      }
      const res = camera
        ? await ImagePicker.launchCameraAsync({ quality: 0.8, exif: false })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, exif: false });
      if (res.canceled || !res.assets?.[0]) return;
      setBusy(true);
      const name = await importPhoto(res.assets[0].uri);
      onChange(name);
    } catch {
      setMsg(L.photoError);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: th.text, fontWeight: '700', fontSize: 15, marginBottom: 6 }}>{L.photo}</Text>
      {value ? <Photo name={value} height={160} /> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: value ? 8 : 0 }}>
        <Btn small kind="secondary" label={L.takePhoto} onPress={() => pick(true)} busy={busy} style={{ flex: 1 }} testID="photo-camera" />
        <Btn small kind="secondary" label={L.pickPhoto} onPress={() => pick(false)} disabled={busy} style={{ flex: 1 }} testID="photo-library" />
        {value ? <Btn small kind="ghost" label={L.removePhoto} onPress={() => onChange(null)} style={{ flex: 1 }} /> : null}
      </View>
      {msg ? <Text style={{ color: th.danger, marginTop: 6 }} accessibilityLiveRegion="polite">{msg}</Text> : null}
    </View>
  );
}
