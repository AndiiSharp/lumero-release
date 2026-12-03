import React, { useEffect, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../appstate';
import * as M from '../model';
import { deviceFS, pickPhoto, shareText, takePhoto, PhotoResult } from '../device';
import { photoUri } from '../store';
import { MIN_TOUCH, space, useTheme } from '../theme';
import { Badge, Button, Card, CheckRow, Divider, Field, H, Notice, P, SmoothInput, styles } from '../ui';
import { fmtDate } from '../format';

function Thumb({ uri, label, missing, onPress, onMissing }: { uri: string; label: string; missing: boolean; onPress: () => void; onMissing: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={missing ? `${label}, Datei fehlt` : label} onPress={onPress}
      style={{ width: 96, height: 96, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: t.border, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
      {missing ? <Text style={{ color: t.warning, textAlign: 'center', fontSize: 13, padding: 4 }}>! Foto fehlt</Text>
        : <Image source={{ uri }} style={{ width: 96, height: 96 }} onError={onMissing} accessibilityIgnoresInvertColors />}
    </Pressable>
  );
}

export default function PackageView({ id }: { id: string }) {
  const t = useTheme();
  const { state, commit, go, back, reset, showError } = useApp();
  const p = M.find(state, id);
  const [edit, setEdit] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [details, setDetails] = useState<{ title: string; ref: string; platform: string }>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'info' | 'warn' | 'error' | 'ok'; title: string; text?: string; settings?: boolean }>();
  const [missingFiles, setMissing] = useState<Record<string, boolean>>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});

  // applies pending renames (also when leaving edit mode, so nothing typed gets lost); empty names are rejected
  async function applyNames(ids: string[]) {
    const pending = ids.filter((k) => names[k] !== undefined);
    if (!pending.length) return;
    let rejected = false;
    await commit((s) => pending.reduce((acc, k) => {
      const r = M.renameItem(acc, id, k, names[k], Date.now());
      if (!r.ok) rejected = true;
      return r.state;
    }, s));
    setNames((n) => { const c = { ...n }; pending.forEach((k) => delete c[k]); return c; });
    if (rejected) setNote({ kind: 'warn', title: 'Leerer Name nicht übernommen.', text: 'Ein Artikel braucht einen Namen. Der bisherige Name bleibt.' });
  }

  // detect photo files that are gone (e.g. removed outside the app)
  useEffect(() => {
    if (!p) return;
    const all = [...p.photos, ...(p.receipt ? [p.receipt] : [])];
    Promise.all(all.map(async (ph) => [ph.id, !(await deviceFS.exists(photoUri(deviceFS, ph.file)).catch(() => ({ exists: false }))).exists] as const))
      .then((r) => setMissing(Object.fromEntries(r.filter(([, m]) => m))));
  }, [p?.photos.length, p?.receipt?.id]);

  if (!p) {
    return (
      <View style={[styles(t).screen, { padding: space.l }]}>
        <Notice kind="warn" title="Dieses Paket gibt es nicht mehr.">Es wurde gelöscht. Deine anderen Pakete sind unverändert.</Notice>
        <Button label="Zur Übersicht" onPress={() => reset({ name: 'home' })} />
      </View>
    );
  }

  const isActive = state.activeId === p.id;
  const packed = p.status === 'packed';
  const missingList = M.missing(p);
  const now = () => Date.now();

  async function handlePhoto(res: PhotoResult, kind: M.PhotoKind) {
    if ('canceled' in res) { setNote({ kind: 'info', title: 'Kein Foto aufgenommen.', text: 'Es wurde nichts verändert. Du kannst ohne Foto weitermachen.' }); return; }
    if ('denied' in res) { setNote({ kind: 'warn', title: 'Kein Kamerazugriff.', text: 'Dein Paket ist unverändert, und du kannst ohne Foto weitermachen. Für Fotos erlaube die Kamera in den Einstellungen.', settings: true }); return; }
    if ('error' in res) { setNote({ kind: 'error', title: 'Foto nicht gespeichert.', text: res.error }); return; }
    const photo = res.photo;
    let replaced: string | undefined;
    const ok = await commit((s) => {
      if (kind === 'receipt') { const r = M.setReceipt(s, p.id, photo, now()); replaced = r.replacedFile; return r.state; }
      return M.addContentPhoto(s, p.id, photo, now());
    });
    if (!ok) { await deviceFS.remove(photoUri(deviceFS, photo.file)).catch(() => {}); return; } // old receipt stays untouched
    if (replaced) await deviceFS.remove(photoUri(deviceFS, replaced)).catch(() => {});
    setNote({ kind: 'ok', title: kind === 'receipt' ? 'Beleg abgelegt.' : 'Foto gespeichert.' });
  }

  async function photo(kind: M.PhotoKind, source: 'camera' | 'library') {
    if (busy) return;
    setBusy(true); setNote(undefined);
    try { await handlePhoto(source === 'camera' ? await takePhoto(kind) : await pickPhoto(kind), kind); } finally { setBusy(false); }
  }

  function receiptAction(source: 'camera' | 'library') {
    Alert.alert('Vor dem Foto', 'Fotografiere nur, was du brauchst: Namen, Adressen und lesbare Sendungscodes möglichst nicht mit aufs Bild.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Weiter', onPress: () => photo('receipt', source) },
    ]);
  }

  async function finish() {
    if (busy) return;
    setBusy(true);
    const r = M.finishPacking(state, p.id, now());
    if (!r.ok) { setNote({ kind: 'warn', title: 'Noch nicht fertig.', text: (r as any).error }); setBusy(false); return; }
    const ok = await commit((s) => M.finishPacking(s, p.id, now()).state);
    setBusy(false);
    if (ok) setNote({ kind: 'ok', title: 'Packen abgeschlossen.', text: 'Das heißt: von dir fertig gepackt, nicht versendet. Den Einlieferungsbeleg kannst du später hier ablegen.' });
  }

  async function start() {
    const prev = state.activeId && state.activeId !== p.id ? M.find(state, state.activeId) : undefined;
    const doIt = async () => { await commit((s) => M.startPacking(s, p.id, now()).state); if (prev) setNote({ kind: 'info', title: `„${prev.title}“ pausiert.`, text: 'Alle Häkchen dort bleiben erhalten. Es steht jetzt unter „Offen“.' }); };
    if (prev && prev.status === 'packing') {
      Alert.alert('Zu diesem Paket wechseln?', `„${prev.title}“ wird pausiert. Seine Häkchen bleiben erhalten.`, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Wechseln', onPress: doIt }]);
    } else await doIt();
  }

  function confirmDelete() {
    const n = p.photos.length + (p.receipt ? 1 : 0);
    Alert.alert('Paket löschen?', `„${p.title}“${n ? ` und ${n === 1 ? 'das zugehörige Foto werden' : `die ${n} zugehörigen Fotos werden`}` : ' wird'} aus der App gelöscht. Andere Pakete bleiben unverändert.`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: async () => {
        const r = M.deletePackage(state, p.id);
        const ok = await commit((s) => M.deletePackage(s, p.id).state, r.files);
        if (ok) reset({ name: 'home' });
      } },
    ]);
  }

  async function saveDetails() {
    if (!details) return;
    const refChanged = details.ref.trim() !== p.ref || details.platform.trim() !== p.platform;
    const ok = await commit((s) => M.setDetails(s, p.id, details, now()));
    if (ok) { setDetails(undefined); if (refChanged && p.labelChecked) setNote({ kind: 'info', title: 'Referenz geändert.', text: 'Bitte gleich das Etikett noch einmal ab.' }); }
  }

  const statusLabel = packed ? 'Gepackt' : isActive ? 'Wird gepackt' : 'Offen';
  const done = p.items.filter((i) => i.packed).length;

  return (
    <ScrollView style={styles(t).screen} contentContainerStyle={styles(t).content} keyboardShouldPersistTaps="handled">
      <H level={1}>{p.title}</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginBottom: space.m, alignItems: 'center' }}>
        <Badge kind={packed ? 'packed' : isActive ? 'packing' : 'draft'} label={statusLabel} />
        {p.ref ? <Badge kind="info" label={`Referenz ${p.ref}`} /> : null}
        {p.platform ? <Badge kind="info" label={p.platform} /> : null}
      </View>
      {packed ? <P muted style={{ marginBottom: space.m }}>Fertig gepackt am {fmtDate(p.packedAt!)}. Nicht als versendet oder zugestellt markiert.</P> : null}

      {note ? (
        <Notice kind={note.kind} title={note.title} onClose={() => setNote(undefined)}>
          {note.text}
        </Notice>
      ) : null}
      {note?.settings ? <Button kind="quiet" label="Einstellungen öffnen" onPress={() => Linking.openSettings()} style={{ marginBottom: space.m }} /> : null}

      {!packed && !isActive ? (
        <Card>
          <P style={{ marginBottom: space.s }}>{state.activeId ? 'Gerade wird ein anderes Paket gepackt.' : 'Dieses Paket wird gerade nicht gepackt.'}</P>
          <Button testID="start-packing" label="Dieses Paket packen" onPress={start} />
        </Card>
      ) : null}

      <H level={2}>Inhalt {packed ? '' : `(${done} von ${p.items.length} abgehakt)`}</H>
      {p.items.map((it, i) => (
        <View key={it.id}>
          {edit ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, marginBottom: space.s }}>
              <SmoothInput
                accessibilityLabel={`Artikel ${i + 1} umbenennen`}
                selectTextOnFocus
                clearButtonMode="while-editing"
                value={names[it.id] ?? it.name}
                onChangeText={(v) => setNames((n) => ({ ...n, [it.id]: v }))}
                onEndEditing={() => applyNames([it.id])}
                style={{ flex: 1, minHeight: MIN_TOUCH, borderWidth: 1.5, borderColor: t.border, borderRadius: 10, paddingHorizontal: 12, color: t.text, fontSize: 17, backgroundColor: t.surface }}
                maxLength={120}
              />
              <Button kind="danger" label="Entfernen" disabled={p.items.length <= 1} onPress={() => commit((s) => M.removeItem(s, p.id, it.id, now()).state)} />
            </View>
          ) : (
            <CheckRow testID={`check-${i}`} label={it.name} checked={it.packed} disabled={packed || !isActive}
              sub={!isActive && !packed ? (it.packed ? 'eingepackt' : 'noch offen – erst „Dieses Paket packen“') : undefined}
              onToggle={() => commit((s) => M.toggleItem(s, p.id, it.id, now()))} />
          )}
        </View>
      ))}
      {edit ? (
        <View style={{ marginTop: space.s }}>
          <Field label="Artikel hinzufügen" value={newItem} onChangeText={setNewItem} placeholder="Name des Artikels" maxLength={120} />
          <Button kind="secondary" label="Hinzufügen" disabled={!newItem.trim()} onPress={async () => { const ok = await commit((s) => M.addItem(s, p.id, newItem, now()).state); if (ok) setNewItem(''); }} />
          <P muted style={{ marginTop: space.s, fontSize: 14 }}>Geänderte Artikel musst du neu abhaken. Ein fertig gepacktes Paket wird dadurch wieder offen.</P>
          <Button kind="quiet" label="Bearbeiten beenden" onPress={async () => { await applyNames(Object.keys(names)); setEdit(false); }} style={{ marginTop: space.s }} />
        </View>
      ) : (
        <Button kind="quiet" label="Inhalt bearbeiten" onPress={() => setEdit(true)} />
      )}

      <Divider />
      <H level={2}>Etikett</H>
      <CheckRow testID="label-check" label="Etikett mit deinem Auftrag abgeglichen" checked={p.labelChecked} disabled={packed || !isActive}
        sub={p.labelChecked ? 'von dir abgeglichen' : p.ref ? `Prüfe selbst, ob das Etikett zu „${p.ref}“ passt` : 'Prüfe selbst, ob das Etikett zu diesem Verkauf passt'}
        onToggle={() => commit((s) => M.setLabelChecked(s, p.id, !p.labelChecked, now()))} />
      <P muted style={{ fontSize: 14 }}>Die App liest kein Etikett aus. Das Häkchen bedeutet nur: du hast es selbst verglichen.</P>

      <Divider />
      <H level={2}>Fotos vom Inhalt (optional)</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginBottom: space.s }}>
        {p.photos.map((ph, i) => (
          <Thumb key={ph.id} uri={photoUri(deviceFS, ph.file)} label={`Inhaltsfoto ${i + 1}`} missing={!!missingFiles[ph.id]}
            onMissing={() => setMissing((m) => ({ ...m, [ph.id]: true }))} onPress={() => go({ name: 'photo', pkgId: p.id, photoId: ph.id })} />
        ))}
      </View>
      <Button kind="secondary" testID="content-photo" label={busy ? 'Bitte warten …' : 'Foto vom Inhalt aufnehmen'} disabled={busy} onPress={() => photo('content', 'camera')} />

      {!packed ? (
        <>
          <Divider />
          {missingList.length ? (
            <Notice kind="warn" title="Noch nötig zum Abschließen:">{missingList.map((m) => `• ${m}`).join('\n')}</Notice>
          ) : <Notice kind="ok" title="Alles abgehakt und Etikett abgeglichen." />}
          <Button testID="finish" label="Packen abschließen" disabled={!M.canFinish(p) || busy || !isActive} onPress={finish}
            hint={M.canFinish(p) ? 'Markiert das Paket als fertig gepackt, nicht als versendet' : 'Erst alle Artikel abhaken und das Etikett abgleichen'} />
          {isActive ? <Button kind="quiet" label="Packen pausieren" onPress={() => commit((s) => M.pausePacking(s, now()))} style={{ marginTop: space.s }} /> : null}
        </>
      ) : (
        <>
          <Divider />
          <H level={2}>Einlieferungsbeleg (optional)</H>
          {p.receipt ? (
            <View style={{ marginBottom: space.s }}>
              <Thumb uri={photoUri(deviceFS, p.receipt.file)} label="Einlieferungsbeleg" missing={!!missingFiles[p.receipt.id]}
                onMissing={() => setMissing((m) => ({ ...m, [p.receipt!.id]: true }))} onPress={() => go({ name: 'photo', pkgId: p.id, photoId: p.receipt!.id })} />
              <P muted style={{ fontSize: 14, marginTop: 4 }}>Abgelegt am {fmtDate(p.receipt.createdAt)}. Ändert keinen Versand- oder Zustellstatus.</P>
            </View>
          ) : <P muted style={{ marginBottom: space.s }}>Noch kein Beleg abgelegt.</P>}
          <Button testID="receipt-camera" label={p.receipt ? 'Beleg ersetzen (Kamera)' : 'Beleg hinzufügen'} disabled={busy} onPress={() => receiptAction('camera')} />
          <Button kind="quiet" testID="receipt-library" label={p.receipt ? 'Beleg ersetzen (aus Fotos)' : 'Beleg aus Fotos wählen'} disabled={busy} onPress={() => receiptAction('library')} style={{ marginTop: space.s }} />
        </>
      )}

      <Divider />
      {details ? (
        <Card>
          <H level={3}>Angaben ändern</H>
          <Field label="Titel" value={details.title} onChangeText={(x) => setDetails({ ...details, title: x })} placeholder={p.items[0].name} maxLength={80} />
          <Field label="Kurzreferenz" value={details.ref} onChangeText={(x) => setDetails({ ...details, ref: x })} maxLength={24} note="Ändert sich die Referenz, musst du das Etikett neu abgleichen." />
          <Field label="Plattform" value={details.platform} onChangeText={(x) => setDetails({ ...details, platform: x })} maxLength={30} />
          <Button label="Speichern" onPress={saveDetails} />
          <Button kind="quiet" label="Abbrechen" onPress={() => setDetails(undefined)} style={{ marginTop: space.s }} />
        </Card>
      ) : (
        <Button kind="quiet" label="Titel, Referenz, Plattform ändern" onPress={() => setDetails({ title: p.titleCustom ? p.title : '', ref: p.ref, platform: p.platform })} />
      )}
      <View style={{ height: space.s }} />
      {shareOpen ? (
        <Card>
          <H level={3}>Das wird geteilt</H>
          <P muted style={{ fontSize: 14, marginBottom: space.s }}>Nur dieser Text, keine Fotos. Du wählst danach selbst, wohin.</P>
          <Text selectable style={{ color: t.text, fontSize: 15, fontFamily: undefined, backgroundColor: t.surface2, padding: space.m, borderRadius: 10 }}>{M.protocolText(p, fmtDate)}</Text>
          <View style={{ height: space.s }} />
          <Button label="Text teilen" onPress={async () => { const e = await shareText(M.protocolText(p, fmtDate)); if (e) showError(e); setShareOpen(false); }} />
          <Button kind="quiet" label="Abbrechen" onPress={() => setShareOpen(false)} style={{ marginTop: space.s }} />
        </Card>
      ) : <Button kind="quiet" label="Packnotiz als Text teilen" onPress={() => setShareOpen(true)} />}
      <View style={{ height: space.s }} />
      <Button kind="danger" label="Paket löschen" onPress={confirmDelete} />
      <View style={{ height: space.s }} />
      <Button kind="quiet" label="Zur Übersicht" onPress={() => (back() ? null : reset({ name: 'home' }))} />
    </ScrollView>
  );
}
