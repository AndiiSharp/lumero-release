import React, { useState } from 'react';
import { Text } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { useApp } from '../appstate';
import { candidatesOf } from '../domain/model';
import { buildCardHtml, cardContents, CardOptions } from '../domain/card';
import { photoBase64 } from '../store';
import { Btn, Card, Screen, SectionTitle, Toggle } from '../ui';

export default function Share({ spaceId }: { spaceId: string }) {
  const { data, L, th, unit, lang, back } = useApp();
  const s = data.spaces.find((x) => x.id === spaceId);
  const [o, setO] = useState<CardOptions>({ photos: true, candidates: true, notes: false, prices: false });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!s) return <Screen title="" onBack={back}><Text style={{ color: th.muted }}>{L.deleted}</Text></Screen>;
  const cands = candidatesOf(data, s.id);
  const set = (k: keyof CardOptions) => (v: boolean) => setO((x) => ({ ...x, [k]: v }));

  const share = async () => {
    setMsg(null);
    if (!(await Sharing.isAvailableAsync())) { setMsg(L.shareUnavailable); return; }
    setBusy(true);
    try {
      const names = [s.photo, ...(o.candidates ? cands.map((c) => c.photo) : [])].filter(Boolean) as string[];
      const photos: Record<string, string | null> = {};
      if (o.photos) for (const n of names) photos[n] = await photoBase64(n);
      const html = buildCardHtml(s, cands, o, unit, lang, photos);
      const { uri } = await Print.printToFileAsync({ html });
      const safe = s.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'Platz';
      const target = `${FileSystem.cacheDirectory}${lang === 'de' ? 'Masskarte' : 'Measurement-card'}-${safe}.pdf`;
      await FileSystem.deleteAsync(target, { idempotent: true });
      await FileSystem.moveAsync({ from: uri, to: target });
      await Sharing.shareAsync(target, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: L.share });
      // Abbruch des Teilen-Menüs ist kein Fehler: shareAsync kehrt einfach zurück.
    } catch {
      setMsg(L.shareError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={L.sharePreview} onBack={back} testID="share"
      footer={<>
        {msg ? <Text style={{ color: th.danger, marginBottom: 8 }} accessibilityLiveRegion="assertive">{msg}</Text> : null}
        <Btn label={busy ? L.shareBusy : L.shareButton} onPress={share} busy={busy} testID="share-pdf" />
      </>}>
      <Text style={{ color: th.text, fontSize: 20, fontWeight: '800' }}>{s.name}</Text>
      <Toggle value={o.candidates} onChange={set('candidates')} label={L.shareIncludeCands} testID="opt-cands" />
      <Toggle value={o.photos} onChange={set('photos')} label={L.shareIncludePhoto} testID="opt-photos" />
      <Toggle value={o.notes} onChange={set('notes')} label={L.shareIncludeNotes} testID="opt-notes" />
      {o.candidates ? <Toggle value={o.prices} onChange={set('prices')} label={L.shareIncludePrices} testID="opt-prices" /> : null}
      <SectionTitle>{L.shareContains}</SectionTitle>
      <Card>
        {cardContents(s, cands, o, lang).map((line) => (
          <Text key={line} style={{ color: th.text, marginVertical: 2 }}>• {line}</Text>
        ))}
      </Card>
      <Text style={{ color: th.muted }}>{L.disclaimer}</Text>
    </Screen>
  );
}
