import React from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { EmptyState, useCollection, useStored, useTheme } from '../kit';

export function VerlaufScreen() {
  const t = useTheme();
  const nav = useNavigation<any>();
  const { items, setAll } = useCollection('history');
  const [st, setSt] = useStored<any>('lumero:rechner:state', { expr: '', ans: 0, angle: 'DEG', shown: null });
  const list = items.filter((i) => typeof i.expression === 'string' && typeof i.result === 'string');
  if (!list.length) return <EmptyState icon="🧮" title="Noch keine Rechnungen" text="Jede Rechnung, die du mit „=“ abschließt, erscheint hier. Antippen übernimmt sie in den Rechner." />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16 }}>
      {list.slice(0, 200).map((it) => (
        <Pressable key={it.id} onPress={() => { setSt({ ...st, expr: String(it.expression), shown: null }); nav.navigate('calc'); }} accessibilityRole="button"
          accessibilityLabel={`${it.expression} ist ${it.result}. Übernehmen`}
          style={({ pressed }) => ({ backgroundColor: t.card, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ color: t.muted, fontSize: 15 }}>{String(it.expression).replace(/\./g, ',')}</Text>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '700', marginTop: 2 }}>= {String(it.result)}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => Alert.alert('Verlauf löschen?', undefined, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: () => setAll([]) }])}
        accessibilityRole="button" style={{ alignSelf: 'center', marginTop: 12, minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: t.danger, fontWeight: '600' }}>Verlauf löschen</Text>
      </Pressable>
    </ScrollView>
  );
}
