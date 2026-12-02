import React, { useState } from 'react';
import { Alert, Image, ScrollView, Text, View } from 'react-native';
import { useApp } from '../appstate';
import * as M from '../model';
import { deviceFS, sharePhoto } from '../device';
import { photoUri } from '../store';
import { space, useTheme } from '../theme';
import { Badge, Button, Card, CheckRow, H, Notice, P, styles } from '../ui';
import { fmtDate } from '../format';

export function PhotoView({ pkgId, photoId }: { pkgId: string; photoId: string }) {
  const t = useTheme();
  const { state, commit, back, showError } = useApp();
  const p = M.find(state, pkgId);
  const ph = p ? (p.receipt?.id === photoId ? p.receipt : p.photos.find((x) => x.id === photoId)) : undefined;
  const [broken, setBroken] = useState(false);
  const [confirmShare, setConfirmShare] = useState(false);
  if (!p || !ph) return <View style={[styles(t).screen, { padding: space.l }]}><Notice kind="warn" title="Foto nicht mehr vorhanden." /><Button label="Zurück" onPress={back} /></View>;
  const uri = photoUri(deviceFS, ph.file);
  const kind = ph.kind === 'receipt' ? 'Einlieferungsbeleg' : 'Foto vom Inhalt';
  return (
    <ScrollView style={styles(t).screen} contentContainerStyle={styles(t).content}>
      <H level={1}>{kind}</H>
      <P muted style={{ marginBottom: space.m }}>{p.title} · aufgenommen {fmtDate(ph.createdAt)}</P>
      {broken ? (
        <Notice kind="error" title="Bilddatei nicht gefunden.">Der Eintrag ist noch da, deine anderen Daten sind lesbar. Du kannst das Foto entfernen und neu aufnehmen.</Notice>
      ) : (
        <Image source={{ uri }} onError={() => setBroken(true)} resizeMode="contain" accessibilityLabel={kind}
          style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: t.surface2 }} />
      )}
      <View style={{ height: space.l }} />
      {!broken ? (confirmShare ? (
        <Card>
          <P style={{ marginBottom: space.s }}>Geteilt wird genau dieses eine Foto ({kind}). Prüfe vorher, ob Namen, Adressen oder Codes darauf zu sehen sind.</P>
          <Button label="Foto teilen" onPress={async () => { const e = await sharePhoto(uri); if (e) showError(e); setConfirmShare(false); }} />
          <Button kind="quiet" label="Abbrechen" onPress={() => setConfirmShare(false)} style={{ marginTop: space.s }} />
        </Card>
      ) : <Button kind="secondary" label="Dieses Foto teilen …" onPress={() => setConfirmShare(true)} />) : null}
      <View style={{ height: space.s }} />
      <Button kind="danger" label="Foto entfernen" onPress={() => Alert.alert('Foto entfernen?', `Das ${kind === 'Einlieferungsbeleg' ? 'Belegfoto' : 'Foto'} wird aus der App gelöscht. Das Paket bleibt erhalten.`, [
        { text: 'Abbrechen', style: 'cancel' },
        { text: 'Entfernen', style: 'destructive', onPress: async () => {
          const r = M.removePhoto(state, pkgId, photoId, Date.now());
          if (await commit((s) => M.removePhoto(s, pkgId, photoId, Date.now()).state, r.file ? [r.file] : [])) back();
        } },
      ])} />
      <View style={{ height: space.s }} />
      <Button kind="quiet" label="Zurück zum Paket" onPress={back} />
    </ScrollView>
  );
}

// Examples are rendered from constants only. They are never written to storage and never mixed with real packages.
const EX: { title: string; status: 'draft' | 'packing' | 'packed'; items: [string, boolean][]; label: boolean; note: string }[] = [
  { title: 'Beispiel: DS-Spiel mit Originalhülle', status: 'packing', items: [['DS-Spiel mit Originalhülle', true]], label: false, note: 'Artikel abgehakt, Etikett fehlt noch: „Packen abschließen“ bleibt gesperrt.' },
  { title: 'Beispiel: Brettspiel mit Zubehör', status: 'draft', items: [['Brettspiel', false], ['Zubehörbeutel', false]], label: false, note: 'Liegt offen bereit, bis du es packst.' },
  { title: 'Beispiel: zwei Artikel einer vereinbarten Sendung', status: 'packed', items: [['Buch', true], ['Buch', true]], label: true, note: 'Fertig gepackt. Beleg kann später abgelegt werden.' },
];

export function Examples() {
  const t = useTheme();
  const { back } = useApp();
  return (
    <ScrollView style={styles(t).screen} contentContainerStyle={styles(t).content}>
      <H level={1}>Beispiele</H>
      <Notice kind="info" title="Nur Beispiele">Erfundene Pakete zum Ansehen. Sie werden nicht gespeichert und erscheinen nie bei deinen Paketen.</Notice>
      {EX.map((e) => (
        <Card key={e.title}>
          <Badge kind="info" label="BEISPIEL" />
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', marginVertical: space.s }}>{e.title}</Text>
          <Badge kind={e.status} label={e.status === 'packed' ? 'Gepackt' : e.status === 'packing' ? 'Wird gepackt' : 'Offen'} />
          <View style={{ height: space.s }} />
          {e.items.map(([n, c], i) => <CheckRow key={i} label={n} checked={c} disabled onToggle={() => {}} />)}
          <CheckRow label="Etikett mit deinem Auftrag abgeglichen" checked={e.label} disabled onToggle={() => {}} sub={e.label ? 'von dir abgeglichen' : 'noch nicht abgeglichen'} />
          <P muted style={{ fontSize: 14 }}>{e.note}</P>
        </Card>
      ))}
      <Button label="Zurück" onPress={back} />
    </ScrollView>
  );
}

export function Info() {
  const t = useTheme();
  const { back } = useApp();
  return (
    <ScrollView style={styles(t).screen} contentContainerStyle={styles(t).content}>
      <H level={1}>Deine Daten</H>
      <Card>
        <H level={3}>Wo liegen sie?</H>
        <P>Pakete und Fotos speichert die App nur in ihrem eigenen Speicher auf diesem Gerät. Die App lädt nichts hoch, hat kein Konto und keine Werbung und nutzt keine Analyse.</P>
      </Card>
      <Card>
        <H level={3}>Backups</H>
        <P>Auf dem iPhone kann ein iCloud- oder Computer-Backup des Geräts auch die Daten dieser App enthalten. Das steuert das System, nicht die App. Unter Android ist die automatische App-Sicherung abgeschaltet.</P>
      </Card>
      <Card>
        <H level={3}>Löschen</H>
        <P>Ein gelöschtes Paket entfernt auch seine Fotos. Wenn du die App löschst, sind alle Pakete und Fotos weg. Wichtige Belege teile oder sichere vorher selbst.</P>
      </Card>
      <Card>
        <H level={3}>Was die Häkchen bedeuten</H>
        <P>Ein Häkchen heißt: von dir geprüft. Die App liest keine Etiketten aus und verfolgt keine Sendungen. „Gepackt“ heißt nicht „versendet“. Fotos sind deine persönliche Dokumentation, kein fälschungssicherer Nachweis.</P>
      </Card>
      <Card>
        <H level={3}>Kamera</H>
        <P>Die Kamera wird erst gefragt, wenn du ein Foto aufnimmst. Ohne Kamera funktioniert alles andere genauso. Fotos werden verkleinert als neue Datei im privaten App-Speicher abgelegt, nicht in deiner Mediathek.</P>
      </Card>
      <Button label="Zurück" onPress={back} />
    </ScrollView>
  );
}
