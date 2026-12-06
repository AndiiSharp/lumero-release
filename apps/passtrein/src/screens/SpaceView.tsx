import React from 'react';
import { Alert, Text, View } from 'react-native';
import { useApp } from '../appstate';
import { candidatesOf, deleteSpace, duplicateSpace } from '../domain/model';
import { checkFit, compareResults } from '../domain/fit';
import { formatPrice } from '../domain/units';
import { Btn, Card, DimLine, Photo, Screen, SectionTitle, Sketch, VerdictBadge } from '../ui';

export default function SpaceView({ id }: { id: string }) {
  const { data, L, th, lang, push, back, commit, resetTo, showToast } = useApp();
  const s = data.spaces.find((x) => x.id === id);
  if (!s) {
    return <Screen title="" onBack={back}><Text style={{ color: th.muted }}>{L.deleted}</Text></Screen>;
  }
  const cands = candidatesOf(data, s.id);
  const rows = compareResults(cands.map((c) => ({ key: c, result: checkFit(s, c, c.clearance, c.rotated) })));

  const onDelete = () =>
    Alert.alert(L.deleteSpaceTitle, L.deleteSpaceBody(cands.length), [
      { text: L.cancel, style: 'cancel' },
      {
        text: L.delete, style: 'destructive',
        onPress: async () => {
          try {
            await commit((d) => deleteSpace(d, s.id));
            showToast(L.deleted);
            resetTo([{ name: 'home' }]);
          } catch { Alert.alert(L.saveError); }
        },
      },
    ]);
  const onDuplicate = async () => {
    let nid = '';
    try {
      await commit((d) => { const r = duplicateSpace(d, s.id, L.copySuffix); nid = r.newId; return r.data; });
      showToast(L.duplicated);
      resetTo([{ name: 'home' }, { name: 'space', id: nid }]);
    } catch { Alert.alert(L.saveError); }
  };

  return (
    <Screen title={s.name} onBack={back} testID="space-view"
      footer={<Btn label={L.addCandidate} onPress={() => push({ name: 'candForm', spaceId: s.id })} testID="add-cand" />}>
      <Card>
        <DimLine space={s} />
        <Sketch space={s} size={120} />
        {s.note ? <Text style={{ color: th.text, marginTop: 6 }}>{s.note}</Text> : null}
        {s.photo ? <View style={{ marginTop: 10 }}><Photo name={s.photo} /></View> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn small kind="secondary" label={L.edit} onPress={() => push({ name: 'spaceForm', id: s.id })} style={{ flexGrow: 1 }} testID="edit-space" />
        <Btn small kind="secondary" label={L.duplicate} onPress={onDuplicate} style={{ flexGrow: 1 }} testID="dup-space" />
        <Btn small kind="secondary" label={L.share} onPress={() => push({ name: 'share', spaceId: s.id })} style={{ flexGrow: 1 }} testID="share-space" />
      </View>

      {rows.length > 0 ? (
        <>
          <SectionTitle>{rows.length > 1 ? L.compare : L.liveResult}</SectionTitle>
          {rows.length > 1 ? <Text style={{ color: th.muted, marginBottom: 8 }}>{L.compareHint}</Text> : null}
          {rows.map(({ key: c, result }, i) => (
            <Card key={c.id} onPress={() => push({ name: 'cand', id: c.id })} label={c.name} testID={`cand-${c.name}`}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
                <Text style={{ color: th.text, fontWeight: '800', fontSize: 17, flex: 1 }} numberOfLines={2}>
                  {rows.length > 1 ? `${i + 1}. ` : ''}{c.name}
                </Text>
                {c.priceCents != null ? <Text style={{ color: th.muted }}>{formatPrice(c.priceCents, lang)}</Text> : null}
              </View>
              <VerdictBadge result={result} compact />
              <View style={{ marginTop: 6 }}><DimLine space={c} /></View>
              {c.rotated ? <Text style={{ color: th.muted, fontSize: 13 }}>↻ {L.rotate}</Text> : null}
            </Card>
          ))}
        </>
      ) : (
        <Text style={{ color: th.muted, marginTop: 18, fontSize: 16 }}>{L.noCandidates}</Text>
      )}
      <Btn kind="danger" label={L.delete} onPress={onDelete} style={{ marginTop: 24 }} testID="delete-space" />
    </Screen>
  );
}
