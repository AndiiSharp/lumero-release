import React from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { useApp } from '../appstate';
import { deleteCandidate } from '../domain/model';
import { checkFit, orientedItem } from '../domain/fit';
import { formatLength, formatPrice } from '../domain/units';
import { AxisRows, Btn, Card, DimLine, Photo, Screen, SectionTitle, Sketch, VerdictBadge } from '../ui';

export default function CandidateView({ id }: { id: string }) {
  const { data, L, th, unit, lang, push, back, commit, showToast } = useApp();
  const c = data.candidates.find((x) => x.id === id);
  const s = c ? data.spaces.find((x) => x.id === c.spaceId) : undefined;
  if (!c || !s) return <Screen title="" onBack={back}><Text style={{ color: th.muted }}>{L.deleted}</Text></Screen>;
  const result = checkFit(s, c, c.clearance, c.rotated);
  const f = (v: number | null) => (v == null ? L.unknown : formatLength(v, unit, lang));

  const onDelete = () =>
    Alert.alert(L.deleteCandTitle, L.deleteCandBody, [
      { text: L.cancel, style: 'cancel' },
      { text: L.delete, style: 'destructive', onPress: async () => {
        try { await commit((d) => deleteCandidate(d, c.id)); showToast(L.deleted); back(); } catch { Alert.alert(L.saveError); }
      } },
    ]);

  return (
    <Screen title={c.name} onBack={back} testID="cand-view"
      footer={<Btn label={L.edit} onPress={() => push({ name: 'candForm', spaceId: s.id, id: c.id })} testID="edit-cand" />}>
      <Text style={{ color: th.muted, marginBottom: 8 }}>{s.name} · <DimLine space={s} /></Text>
      <Card>
        <VerdictBadge result={result} />
        <Sketch space={s} item={orientedItem(c, c.rotated)} result={result} size={130} />
        <AxisRows result={result} itemName={c.name} />
      </Card>
      {c.rotated ? (
        <Card><Text style={{ color: th.text }}>↻ {L.rotatedNote(f(c.depth), f(c.width))}</Text></Card>
      ) : null}
      <SectionTitle>{L.details}</SectionTitle>
      <Card>
        <DimLine space={c} />
        {c.priceCents != null ? <Text style={{ color: th.text, marginTop: 6 }}>{L.price}: {formatPrice(c.priceCents, lang)}</Text> : null}
        {c.note ? <Text style={{ color: th.text, marginTop: 6 }}>{c.note}</Text> : null}
        {c.link ? (
          <View style={{ marginTop: 8 }}>
            <Text style={{ color: th.muted }} numberOfLines={2}>{c.link}</Text>
            <Btn small kind="secondary" label={L.openLink} onPress={() => Linking.openURL(c.link).catch(() => {})} style={{ marginTop: 6 }} />
          </View>
        ) : null}
        {c.photo ? <View style={{ marginTop: 10 }}><Photo name={c.photo} /></View> : null}
      </Card>
      <Btn kind="danger" label={L.delete} onPress={onDelete} style={{ marginTop: 12 }} testID="delete-cand" />
    </Screen>
  );
}
