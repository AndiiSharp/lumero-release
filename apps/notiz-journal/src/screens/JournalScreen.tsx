import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useCollection, useTheme } from '../kit';
import type { Item } from '../kit';
import { EntryEditor, type EntryData } from './EntryEditor';
import { MOODS, checklist, displayTitle, entryDay, entryText, formatDay, groupByMonth, moodOf, search } from './journalLogic';

export function useJournal() {
  const { items, add, update, remove } = useCollection('notes');
  const save = (id: string | null, d: EntryData): string => {
    const data = { title: d.title, text: d.text, content: d.text, date: d.date, mood: d.mood };
    if (id) { update(id, data as any); return id; }
    return add(data).id;
  };
  return { items, save, remove };
}

export function EntryRow({ e, onPress }: { e: Item; onPress: () => void }) {
  const t = useTheme();
  const text = entryText(e);
  const tasks = checklist(text);
  const open = tasks.filter((x) => !x.checked).length;
  const preview = text.split('\n').filter((l) => !/^\s*- \[[ xX]\]/.test(l)).join(' ').replace(/\s+/g, ' ').trim();
  const mood = moodOf(e);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${displayTitle(e)}, ${formatDay(entryDay(e))}`}
      style={({ pressed }) => ({ backgroundColor: t.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.75 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: t.muted, fontSize: 13 }}>{formatDay(entryDay(e))}</Text>
        {mood !== null ? <Text style={{ fontSize: 18 }}>{MOODS[mood]}</Text> : null}
      </View>
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', marginTop: 4 }} numberOfLines={1}>{displayTitle(e)}</Text>
      {preview && preview !== displayTitle(e) ? <Text style={{ color: t.muted, marginTop: 3, lineHeight: 20 }} numberOfLines={2}>{preview}</Text> : null}
      {tasks.length ? <Text style={{ color: open ? t.primary : t.muted, marginTop: 6, fontSize: 13, fontWeight: '600' }}>☑ {tasks.length - open}/{tasks.length} erledigt</Text> : null}
    </Pressable>
  );
}

export function JournalScreen() {
  const t = useTheme();
  const { items, save, remove } = useJournal();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Item | 'new' | null>(null);
  const groups = useMemo(() => groupByMonth(search(items, q)), [items, q]);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {items.length > 0 ? (
        <View style={{ padding: 16, paddingBottom: 6 }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Im Journal suchen" placeholderTextColor={t.muted} accessibilityLabel="Im Journal suchen" clearButtonMode="while-editing"
            style={{ borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, fontSize: 17, color: t.text, backgroundColor: t.card, minHeight: 48 }} />
        </View>
      ) : null}
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        {items.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 20 }}>
            <Text style={{ fontSize: 48 }}>📔</Text>
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 12 }}>Dein Journal ist leer</Text>
            <Text style={{ color: t.muted, fontSize: 16, textAlign: 'center', marginTop: 8, lineHeight: 22 }}>Halte fest, was dich beschäftigt – mit Stimmung, Datum und Aufgaben zum Abhaken. Alles bleibt auf deinem Gerät.</Text>
          </View>
        ) : null}
        {items.length > 0 && groups.length === 0 ? <Text style={{ color: t.muted, textAlign: 'center', marginTop: 20 }}>Nichts gefunden für „{q}“.</Text> : null}
        {groups.map((g) => (
          <View key={g.key}>
            <Text style={{ color: t.muted, fontWeight: '700', fontSize: 13, marginTop: 8, marginBottom: 8, textTransform: 'uppercase' }} accessibilityRole="header">{g.label}</Text>
            {g.items.map((e) => <EntryRow key={e.id} e={e} onPress={() => setOpen(e)} />)}
          </View>
        ))}
      </ScrollView>
      <Pressable onPress={() => setOpen('new')} accessibilityRole="button" accessibilityLabel="Neuer Eintrag"
        style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: 24, height: 58, paddingHorizontal: 22, borderRadius: 29, backgroundColor: t.primary, flexDirection: 'row', alignItems: 'center',
          elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: t.onPrimary, fontSize: 22, fontWeight: '700', marginRight: 6 }}>✎</Text>
        <Text style={{ color: t.onPrimary, fontSize: 17, fontWeight: '700' }}>Schreiben</Text>
      </Pressable>
      <EntryEditor entry={open} onChange={save} onDelete={remove} onClose={() => setOpen(null)} />
    </View>
  );
}
