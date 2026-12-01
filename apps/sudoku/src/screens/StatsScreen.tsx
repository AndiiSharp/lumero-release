import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useStored, useTheme } from '../kit';
import { EMPTY_STATS, type Stats } from './useSudokuGame';
import type { Difficulty } from './sudokuLogic';

const LEVELS: Difficulty[] = ['Leicht', 'Mittel', 'Schwer'];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Only numbers this device actually recorded – no sample data. */
export function StatsScreen() {
  const t = useTheme();
  const [stats] = useStored<Stats>('lumero:sudoku:stats', EMPTY_STATS);
  const total = LEVELS.reduce((n, d) => n + stats.solved[d], 0);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16 }}>
      <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 20, marginBottom: 12, borderWidth: 1, borderColor: t.border }}>
        <Text style={{ color: t.muted }}>Gelöste Rätsel</Text>
        <Text style={{ color: t.text, fontSize: 40, fontWeight: '800' }}>{total}</Text>
        <Text style={{ color: t.muted }}>davon {stats.noHint} ganz ohne Hinweis</Text>
      </View>
      {LEVELS.map((d) => (
        <View key={d} style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 12, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: t.border }}>
          <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700' }}>{d}</Text>
          <Text style={{ color: t.muted, width: 90 }}>{stats.solved[d]} gelöst</Text>
          <Text style={{ color: t.text, width: 90, textAlign: 'right' }}>{stats.best[d] !== null ? `Best ${clock(stats.best[d] as number)}` : '–'}</Text>
        </View>
      ))}
      {total === 0 ? <Text style={{ color: t.muted, textAlign: 'center', marginTop: 16 }}>Löse dein erstes Rätsel – hier siehst du dann deine Bestzeiten.</Text> : null}
    </ScrollView>
  );
}
