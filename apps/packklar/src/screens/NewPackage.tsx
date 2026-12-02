import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useApp } from '../appstate';
import { createPackage, newId, startPacking } from '../model';
import { deviceFS } from '../device';
import { space, useTheme } from '../theme';
import { Button, Field, H, Notice, P, styles } from '../ui';

const DRAFT = 'packklar-form-draft.json';
interface Draft { token: string; items: string[]; title: string; ref: string; platform: string }

export default function NewPackage() {
  const t = useTheme();
  const { state, commit, reset } = useApp();
  const [d, setD] = useState<Draft>({ token: newId('pk'), items: [''], title: '', ref: '', platform: '' });
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const loaded = useRef(false);

  // unsaved form text survives app switch / process end
  useEffect(() => {
    deviceFS.read(deviceFS.dir + DRAFT).then((raw) => {
      const x = JSON.parse(raw);
      if (x && Array.isArray(x.items) && x.items.some((s: string) => s.trim())) {
        setD({ token: x.token || newId('pk'), items: x.items.length ? x.items : [''], title: x.title || '', ref: x.ref || '', platform: x.platform || '' });
        if (x.title || x.ref || x.platform) setMore(true);
      }
    }).catch(() => {}).finally(() => { loaded.current = true; });
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    const h = setTimeout(() => { deviceFS.write(deviceFS.dir + DRAFT, JSON.stringify(d)).catch(() => {}); }, 300);
    return () => clearTimeout(h);
  }, [d]);

  const setItem = (i: number, v: string) => setD((x) => ({ ...x, items: x.items.map((s, j) => (j === i ? v : s)) }));
  const valid = d.items.some((s) => s.trim());

  async function submit() {
    if (busy) return;
    if (!valid) { setErr('Trag mindestens einen Artikel ein.'); return; }
    setBusy(true); setErr(undefined);
    const now = Date.now();
    let created = false;
    const ok = await commit((s) => {
      const r = createPackage(s, { id: d.token, itemNames: d.items, title: d.title, ref: d.ref, platform: d.platform, now });
      if (!r.ok) return s;
      created = true;
      // start packing right away unless another package is being packed
      return r.state.activeId ? r.state : startPacking(r.state, d.token, now).state;
    });
    if (ok && (created || state.packages.some((p) => p.id === d.token))) {
      await deviceFS.remove(deviceFS.dir + DRAFT).catch(() => {});
      reset({ name: 'pkg', id: d.token });
    } else setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles(t).screen} contentContainerStyle={styles(t).content} keyboardShouldPersistTaps="handled">
        <H level={1}>Paket anlegen</H>
        <P muted style={{ marginBottom: space.l }}>Was gehört in dieses Paket? Ein Artikel pro Zeile. Gleiche Namen sind erlaubt.</P>
        {d.items.map((v, i) => (
          <Field
            key={i}
            testID={`item-${i}`}
            label={i === 0 ? 'Artikel' : `Artikel ${i + 1}`}
            value={v}
            onChangeText={(x) => setItem(i, x)}
            placeholder={i === 0 ? 'z. B. Spiel mit Originalhülle' : 'weiterer Artikel'}
            autoFocus={i === 0 && !v}
            returnKeyType="done"
            maxLength={120}
          />
        ))}
        <Button kind="secondary" testID="add-item" label="+ Weiteren Artikel" onPress={() => setD((x) => ({ ...x, items: [...x.items, ''] }))} />
        <View style={{ height: space.m }} />
        {more ? (
          <View>
            <Field label="Titel (optional)" value={d.title} onChangeText={(x) => setD((y) => ({ ...y, title: x }))} placeholder={d.items[0]?.trim() || 'sonst der erste Artikel'} maxLength={80} />
            <Field label="Kurzreferenz (optional)" value={d.ref} onChangeText={(x) => setD((y) => ({ ...y, ref: x }))} placeholder="z. B. letzte 4 Zeichen der Bestellung" maxLength={24}
              note="Nur eine neutrale Kurzreferenz, mit der du das Etikett abgleichst. Keine Namen, Adressen oder vollständigen Sendungsnummern." />
            <Field label="Plattform (optional)" value={d.platform} onChangeText={(x) => setD((y) => ({ ...y, platform: x }))} placeholder="nur als Hinweis für dich" maxLength={30} />
          </View>
        ) : (
          <Button kind="quiet" label="Titel, Referenz, Plattform (optional)" onPress={() => setMore(true)} />
        )}
        <View style={{ height: space.l }} />
        {err ? <Notice kind="error" title={err} /> : null}
        <Button testID="create" label={busy ? 'Wird gespeichert …' : 'Paket anlegen'} onPress={submit} disabled={!valid || busy} hint={valid ? undefined : 'Erst einen Artikel eintragen'} />
        {!valid ? <Text style={{ color: t.muted, fontSize: 14, marginTop: space.s }}>Noch nötig: mindestens ein Artikel.</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
