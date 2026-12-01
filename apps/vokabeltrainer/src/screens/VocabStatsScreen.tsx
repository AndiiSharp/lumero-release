import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { EmptyState, useCollection, useStored, useTheme } from '../kit';
import { addDays, buildQueue, dayKeyOf, dueOf, progress } from './vocabLogic';
import { useToday, type DayLog } from './LearnScreen';

/** Real numbers only: learning stages, what is due in the coming days, answers per day. */
export function VocabStatsScreen() {
  const t = useTheme();
  const today = useToday();
  const { items } = useCollection('vocabulary');
  const [log] = useStored<DayLog>('lumero:vocab:log', {});
  if (items.length === 0) return <EmptyState icon="📊" title="Noch keine Zahlen" text="Sobald du Vokabeln anlegst und lernst, siehst du hier deinen Fortschritt." />;
  const p = progress(items);
  const total = items.length;
  const dueToday = buildQueue(items, today, 9999).length;
  const nextDays = Array.from({ length: 7 }, (_, i) => {
    const k = dayKeyOf(addDays(today, i + 1));
    return { k, n: items.filter((c) => dueOf(c, today) === k).length };
  });
  const last14 = Array.from({ length: 14 }, (_, i) => { const d = addDays(today, i - 13); return { d, n: log[dayKeyOf(d)] ?? 0 }; });
  const maxN = Math.max(1, ...last14.map((x) => x.n));
  let streak = 0; { let d = today; if (!log[dayKeyOf(d)]) d = addDays(d, -1); while (log[dayKeyOf(d)]) { streak++; d = addDays(d, -1); } }
  const bucket = (label: string, n: number, color: string) => (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: t.card, borderRadius: 12, paddingVertical: 12, marginHorizontal: 4, borderWidth: 1, borderColor: t.border }}>
      <Text style={{ color, fontSize: 24, fontWeight: '800' }}>{n}</Text>
      <Text style={{ color: t.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{total} Vokabeln · {dueToday} heute dran</Text>
      <Text style={{ color: t.muted, marginTop: 4 }}>{streak > 0 ? `🔥 ${streak} ${streak === 1 ? 'Tag' : 'Tage'} in Folge gelernt` : 'Heute noch nicht gelernt'}</Text>
      <View style={{ flexDirection: 'row', marginTop: 16, marginHorizontal: -4 }}>
        {bucket('neu', p.neu, t.muted)}{bucket('am Lernen', p.lernen, '#F57C00')}{bucket('sicher', p.sicher, '#1E88E5')}{bucket('gemeistert', p.gemeistert, '#2E7D32')}
      </View>
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', marginTop: 24 }}>Antworten der letzten 14 Tage</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, marginTop: 10 }} accessible accessibilityLabel={`Heute ${last14[13].n} Antworten`}>
        {last14.map(({ d, n }) => (
          <View key={dayKeyOf(d)} style={{ flex: 1, alignItems: 'center', marginHorizontal: 2 }}>
            <View style={{ width: '100%', height: Math.max(2, (n / maxN) * 90), backgroundColor: n ? t.primary : t.border, borderRadius: 4 }} />
            <Text style={{ color: t.muted, fontSize: 10, marginTop: 4 }}>{d.getDate()}</Text>
          </View>
        ))}
      </View>
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', marginTop: 24 }}>Demnächst fällig</Text>
      {nextDays.map(({ k, n }) => (
        <View key={k} style={{ flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderColor: t.border }}>
          <Text style={{ flex: 1, color: t.text }}>{new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' })}</Text>
          <Text style={{ color: t.muted }}>{n}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
