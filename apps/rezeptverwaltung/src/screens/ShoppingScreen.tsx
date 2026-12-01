import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useCollection, useTheme } from '../kit';

export function ShoppingScreen() {
  const t = useTheme();
  const { items, add, update, remove, setAll } = useCollection('shopping');
  const [text, setText] = useState('');
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const addOne = () => { const v = text.trim(); if (!v) return; add({ name: v, done: false }); setText(''); };
  const clearDone = () => Alert.alert('Erledigte entfernen?', `${done.length} ${done.length === 1 ? 'Eintrag' : 'Einträge'}`, [
    { text: 'Abbrechen', style: 'cancel' }, { text: 'Entfernen', style: 'destructive', onPress: () => setAll((p) => p.filter((i) => !i.done)) }]);
  const row = (i: (typeof items)[number]) => (
    <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.card, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: t.border }}>
      <Pressable onPress={() => update(i.id, { done: !i.done })} accessibilityRole="checkbox" accessibilityState={{ checked: !!i.done }} accessibilityLabel={String(i.name)}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', padding: 14, minHeight: 52 }}>
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: i.done ? t.primary : t.muted, backgroundColor: i.done ? t.primary : 'transparent', marginRight: 12, alignItems: 'center', justifyContent: 'center' }}>{i.done ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}</View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: i.done ? t.muted : t.text, fontSize: 17, textDecorationLine: i.done ? 'line-through' : 'none' }}>{String(i.name ?? '')}</Text>
          {i.from ? <Text style={{ color: t.muted, fontSize: 13 }}>für {String(i.from)}</Text> : null}
        </View>
      </Pressable>
      <Pressable onPress={() => remove(i.id)} accessibilityRole="button" accessibilityLabel={`${String(i.name)} entfernen`} style={{ width: 48, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.muted, fontSize: 18 }}>✕</Text>
      </Pressable>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flexDirection: 'row', padding: 16, paddingBottom: 8, gap: 8 }}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={addOne} returnKeyType="done" placeholder="Etwas hinzufügen" placeholderTextColor={t.muted} accessibilityLabel="Neuer Eintrag für die Einkaufsliste"
          style={{ flex: 1, borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, fontSize: 17, color: t.text, backgroundColor: t.card, minHeight: 48 }} />
        <Pressable onPress={addOne} accessibilityRole="button" accessibilityLabel="Hinzufügen" style={{ width: 52, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.onPrimary, fontSize: 24, fontWeight: '700' }}>＋</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {items.length === 0 ? <Text style={{ color: t.muted, textAlign: 'center', marginTop: 40, fontSize: 16, lineHeight: 22 }}>Die Einkaufsliste ist leer.{'\n'}Im Rezept fügt „🛒 Fehlendes auf die Einkaufsliste“ alle Zutaten hinzu, die du nicht abgehakt hast.</Text> : null}
        {open.map(row)}
        {done.length ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: 8 }}>
              <Text style={{ flex: 1, color: t.muted, fontWeight: '700' }}>Erledigt ({done.length})</Text>
              <Pressable onPress={clearDone} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary }}>Entfernen</Text></Pressable>
            </View>
            {done.map(row)}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
