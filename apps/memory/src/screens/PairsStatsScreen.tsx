import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { EmptyState, useStored, useTheme } from '../kit';
import { LEVELS, clock, type Level } from './pairsLogic';
import type { BestMap } from './PairsScreen';

/** Only real values from finished games – no sample players. */
export function PairsStatsScreen() {
  const t = useTheme();
  const [best] = useStored<BestMap>('lumero:pairs:best', {});
  const levels = Object.keys(LEVELS) as Level[];
  if (!levels.some((l) => best[l]?.wins)) return <EmptyState icon="🏆" title="Noch keine Bestwerte" text="Sobald du ein Spiel gewonnen hast, stehen hier deine Bestwerte pro Stufe." />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16 }}>
      {levels.map((l) => {
        const b = best[l];
        return (
          <View key={l} style={{ backgroundColor: t.card, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: t.border }}
            accessible accessibilityLabel={`${l}: ${b?.wins ?? 0} gewonnen${b?.moves != null ? `, beste ${b.moves} Züge, beste Zeit ${clock(b.seconds ?? 0)}` : ''}`}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{l}</Text>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              {[['Gewonnen', String(b?.wins ?? 0)], ['Wenigste Züge', b?.moves != null ? String(b.moves) : '–'], ['Schnellste Zeit', b?.seconds != null ? clock(b.seconds) : '–']].map(([k, v]) => (
                <View key={k} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{v}</Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>{k}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
