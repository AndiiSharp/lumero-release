import React from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { EmptyState, useCollection, useStored, useTheme } from '../kit';
import type { Item } from '../kit';
import { START, type ConvState } from './ConverterScreen';
import { convert, errText, findCategory, findUnit, formatNumber, resolveLegacyUnit } from './units';

/** Resolves a saved entry – also entries written by version 1.0, which stored free-text unit names. */
function resolve(it: Item): ConvState | null {
  if (it.catId && it.fromId && it.toId) return { cat: it.catId, from: it.fromId, to: it.toId, input: String(it.value ?? 1).replace('.', ',') };
  const a = resolveLegacyUnit(String(it.fromUnit ?? ''));
  const b = resolveLegacyUnit(String(it.toUnit ?? ''));
  if (!a || !b || a.cat.id !== b.cat.id) return null;
  return { cat: a.cat.id, from: a.unit.id, to: b.unit.id, input: '1' };
}

export function SavedScreen() {
  const t = useTheme();
  const nav = useNavigation<any>();
  const { items, remove } = useCollection('conversions');
  const [, setConv] = useStored<ConvState>('lumero:converter', START);

  const open = (st: ConvState) => {
    setConv(st);
    nav.navigate('convert');
  };
  const del = (it: Item) =>
    Alert.alert('Eintrag entfernen?', String(it.name ?? ''), [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Entfernen', style: 'destructive', onPress: () => remove(it.id) },
    ]);

  if (items.length === 0) {
    return <EmptyState icon="📌" title="Noch nichts gemerkt" text="Tippe beim Umrechnen auf „Merken“. Häufige Umrechnungen findest du dann hier mit einem Tipp wieder." />;
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {items.map((it) => {
        const st = resolve(it);
        let line = 'Alter Eintrag ohne erkennbare Einheiten';
        if (st) {
          const c = findCategory(st.cat);
          const f = findUnit(c, st.from);
          const to = findUnit(c, st.to);
          const v = Number(String(st.input).replace(',', '.'));
          const r = convert(v, f, to);
          line = r.ok ? `${formatNumber(v)} ${f.short} = ${formatNumber(r.value)} ${to.short}` : errText(r);
        }
        return (
          <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.card, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: t.border }}>
            <Pressable onPress={() => st && open(st)} disabled={!st} accessibilityRole="button" accessibilityHint="Öffnet die Umrechnung"
              style={({ pressed }) => ({ flex: 1, padding: 14, minHeight: 56, opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{String(it.name ?? '')}</Text>
              <Text style={{ color: st ? t.muted : t.danger, marginTop: 2 }}>{line}</Text>
            </Pressable>
            <Pressable onPress={() => del(it)} accessibilityRole="button" accessibilityLabel={`${String(it.name ?? 'Eintrag')} entfernen`}
              style={{ width: 52, minHeight: 56, alignItems: 'center', justifyContent: 'center' }} hitSlop={4}>
              <Text style={{ fontSize: 20, color: t.muted }}>✕</Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}
