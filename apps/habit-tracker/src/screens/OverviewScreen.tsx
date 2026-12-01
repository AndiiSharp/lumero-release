import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { EmptyState, useCollection, useTheme } from '../kit';
import { cleanDays, completionRate, currentStreak, bestStreak, dayKeyOf, lastDays, weekdayShort } from './habitLogic';
import { useToday } from './TodayScreen';

/** Overview: the last 4 weeks of all habits side by side, plus honest numbers (no sample data). */
export function OverviewScreen() {
  const t = useTheme();
  const today = useToday();
  const { items } = useCollection('habits');
  if (items.length === 0) return <EmptyState icon="📈" title="Noch keine Gewohnheiten" text="Lege unter „Heute“ eine Gewohnheit an. Hier siehst du dann deine Serien und die letzten vier Wochen auf einen Blick." />;
  const days = lastDays(today, 28);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {items.map((h) => {
        const color = typeof h.color === 'string' && h.color ? String(h.color) : t.primary;
        const set = new Set(cleanDays(h.done));
        const weekly = h.frequency === 'Wöchentlich';
        const cur = currentStreak(h.done, h.frequency as string, today);
        const best = bestStreak(h.done, h.frequency as string);
        const rate = completionRate(h.done, h.frequency as string, today, weekly ? 8 : 30, h.createdAt);
        return (
          <View key={h.id} style={{ backgroundColor: t.card, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: t.border }}
            accessible accessibilityLabel={`${String(h.name)}: aktuelle Serie ${cur}, Rekord ${best}, Quote ${Math.round(rate * 100)} Prozent`}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color, marginRight: 8 }} />
              <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '700' }}>{String(h.name ?? '')}</Text>
              <Text style={{ color: t.muted }}>{Math.round(rate * 100)} %</Text>
            </View>
            <Text style={{ color: t.muted, marginTop: 4 }}>Serie {cur} · Rekord {best} {weekly ? '(Wochen)' : '(Tage)'}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
              {days.map((d) => (
                <View key={dayKeyOf(d)} style={{ width: `${100 / 14}%`, aspectRatio: 1, padding: 2 }}>
                  <View style={{ flex: 1, borderRadius: 4, backgroundColor: set.has(dayKeyOf(d)) ? color : t.border }} />
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
              <Text style={{ color: t.muted, fontSize: 12 }}>{weekdayShort(days[0])} {days[0].getDate()}.{days[0].getMonth() + 1}.</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>heute</Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
