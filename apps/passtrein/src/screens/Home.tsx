import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../appstate';
import { candidatesOf, recentSpaces } from '../domain/model';
import { checkFit, compareResults } from '../domain/fit';
import { Btn, Card, DimLine, Screen, VerdictBadge } from '../ui';

export default function Home() {
  const { data, L, th, push, loadWarning } = useApp();
  const spaces = recentSpaces(data);
  return (
    <Screen
      title={`${L.brand} ${L.appName}`}
      testID="home"
      right={
        <Pressable onPress={() => push({ name: 'settings' })} accessibilityRole="button" accessibilityLabel={L.settings} hitSlop={10} testID="open-settings"
          style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: th.primary, fontSize: 22 }}>⚙</Text>
        </Pressable>
      }
      footer={<Btn label={L.newSpace} onPress={() => push({ name: 'spaceForm' })} testID="new-space" />}
    >
      {loadWarning ? (
        <Card style={{ borderColor: th.danger }}>
          <Text style={{ color: th.danger }}>{L.loadError}</Text>
        </Card>
      ) : null}
      {spaces.length === 0 ? (
        <View style={{ paddingVertical: 24 }}>
          <EmptyArt />
          <Text style={{ color: th.text, fontSize: 26, fontWeight: '800', marginTop: 20 }} accessibilityRole="header">{L.homeEmptyTitle}</Text>
          <Text style={{ color: th.muted, fontSize: 17, marginTop: 10, lineHeight: 24 }}>{L.homeEmptyBody}</Text>
        </View>
      ) : (
        <>
          <Text style={{ color: th.muted, fontWeight: '700', fontSize: 13, marginBottom: 8, letterSpacing: 0.6 }} accessibilityRole="header">
            {L.homeTitle.toUpperCase()}
          </Text>
          {spaces.map((s) => {
            const cands = candidatesOf(data, s.id);
            const best = cands.length
              ? compareResults(cands.map((c) => ({ key: c, result: checkFit(s, c, c.clearance, c.rotated) })))[0]
              : null;
            return (
              <Card key={s.id} onPress={() => push({ name: 'space', id: s.id })} label={`${s.name}`} testID={`space-${s.name}`}>
                <Text style={{ color: th.text, fontSize: 19, fontWeight: '800' }} numberOfLines={2}>{s.name}</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                  <DimLine space={s} />
                  <Text style={{ color: th.muted }}>{cands.length ? L.candidatesCount(cands.length) : L.noCandidates}</Text>
                </View>
                {best ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={{ color: th.muted, marginBottom: 4 }} numberOfLines={1}>{best.key.name}</Text>
                    <VerdictBadge result={best.result} compact />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}

/** Eigene kleine Illustration aus Maßlinien (keine Fremd-Assets). */
function EmptyArt() {
  const { th } = useApp();
  return (
    <View style={{ height: 150, alignItems: 'center', justifyContent: 'flex-end' }} importantForAccessibility="no-hide-descendants">
      <View style={{ width: 200, height: 120, borderWidth: 2, borderStyle: 'dashed', borderColor: th.line, borderBottomWidth: 3, borderBottomColor: th.text }} />
      <View style={{ position: 'absolute', bottom: 3, width: 150, height: 96, backgroundColor: th.verdict.fits.bg, borderWidth: 2, borderColor: th.primary, borderRadius: 4 }} />
      <View style={{ position: 'absolute', top: 6, width: 200, flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: th.line }}>◂</Text>
        <View style={{ flex: 1, height: 2, backgroundColor: th.line }} />
        <Text style={{ color: th.line }}>▸</Text>
      </View>
    </View>
  );
}
