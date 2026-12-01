import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from '../kit';
import type { Item } from '../kit';
import { EntryEditor } from './EntryEditor';
import { EntryRow, useJournal } from './JournalScreen';
import { MONTHS, MOODS, dayKeyOf, entryDay, moodOf, onThisDay, sortEntries, writingStreak } from './journalLogic';

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function ReviewScreen() {
  const t = useTheme();
  const { items, save, remove } = useJournal();
  const today = new Date();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState<Item | 'new' | null>(null);
  const byDay = new Map<string, Item[]>();
  for (const e of items) { const k = entryDay(e); byDay.set(k, [...(byDay.get(k) ?? []), e]); }
  const lead = (month.getDay() + 6) % 7;
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const monthItems = items.filter((e) => entryDay(e).startsWith(dayKeyOf(month).slice(0, 7)));
  const moods = monthItems.map(moodOf).filter((m): m is number => m !== null);
  const avg = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null;
  const streak = writingStreak(items, today);
  const memories = onThisDay(items, today);
  const selItems = sel ? sortEntries(byDay.get(sel) ?? []) : [];
  const canNext = month < new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{streak > 0 ? `✍️ ${streak} ${streak === 1 ? 'Tag' : 'Tage'} in Folge geschrieben` : `${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'} insgesamt`}</Text>
      <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 12, marginTop: 14, borderWidth: 1, borderColor: t.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} accessibilityRole="button" accessibilityLabel="Voriger Monat" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: 22 }}>‹</Text></Pressable>
          <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 17, fontWeight: '700' }}>{MONTHS[month.getMonth()]} {month.getFullYear()}</Text>
          <Pressable onPress={() => canNext && setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} disabled={!canNext} accessibilityRole="button" accessibilityLabel="Nächster Monat" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: canNext ? 1 : 0.3 }}><Text style={{ color: t.primary, fontSize: 22 }}>›</Text></Pressable>
        </View>
        <View style={{ flexDirection: 'row' }}>{WD.map((w) => <Text key={w} style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 12 }}>{w}</Text>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {cells.slice(r * 7, r * 7 + 7).map((n, i) => {
              if (!n) return <View key={i} style={{ flex: 1, aspectRatio: 1 }} />;
              const k = dayKeyOf(new Date(month.getFullYear(), month.getMonth(), n));
              const list = byDay.get(k) ?? [];
              const m = list.map(moodOf).find((x) => x !== null);
              return (
                <Pressable key={i} onPress={() => setSel(sel === k ? null : k)} disabled={!list.length} accessibilityRole="button"
                  accessibilityLabel={`${n}. ${MONTHS[month.getMonth()]}${list.length ? `, ${list.length} ${list.length === 1 ? 'Eintrag' : 'Einträge'}` : ''}`}
                  style={{ flex: 1, aspectRatio: 1, padding: 2 }}>
                  <View style={{ flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: sel === k ? t.primary : list.length ? t.primary + '22' : 'transparent',
                    borderWidth: k === dayKeyOf(today) ? 1.5 : 0, borderColor: t.text }}>
                    <Text style={{ color: sel === k ? t.onPrimary : t.text, fontSize: 13 }}>{n}</Text>
                    {list.length ? <Text style={{ fontSize: 12 }}>{m !== undefined && m !== null ? MOODS[m] : '•'}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Text style={{ color: t.muted, textAlign: 'center', marginTop: 8 }}>
          {monthItems.length} {monthItems.length === 1 ? 'Eintrag' : 'Einträge'} in diesem Monat{avg !== null ? ` · Stimmung im Schnitt ${MOODS[Math.round(avg)]}` : ''}
        </Text>
      </View>
      {selItems.length ? <View style={{ marginTop: 14 }}>{selItems.map((e) => <EntryRow key={e.id} e={e} onPress={() => setOpen(e)} />)}</View> : null}
      {memories.length ? (
        <>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', marginTop: 22, marginBottom: 8 }} accessibilityRole="header">An diesem Tag</Text>
          {memories.slice(0, 5).map((e) => <EntryRow key={e.id} e={e} onPress={() => setOpen(e)} />)}
        </>
      ) : null}
      <EntryEditor entry={open} onChange={save} onDelete={remove} onClose={() => setOpen(null)} />
    </ScrollView>
  );
}
