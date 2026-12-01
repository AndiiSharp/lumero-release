import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useCollection, useTheme } from '../kit';
import type { Item } from '../kit';
import { HabitEditor, type HabitDraft } from './HabitEditor';
import { HabitDetail } from './HabitDetail';
import { currentStreak, dayKeyOf, isDoneForPeriod, lastDays, toggleDay, weekdayShort, cleanDays } from './habitLogic';

const SUGGESTIONS: HabitDraft[] = [
  { name: 'Wasser trinken', question: 'Hast du heute genug getrunken?', frequency: 'Täglich', color: '#1E88E5' },
  { name: 'Spazieren gehen', question: 'Warst du heute draußen?', frequency: 'Täglich', color: '#43A047' },
  { name: 'Lesen', question: 'Hast du heute gelesen?', frequency: 'Täglich', color: '#8E24AA' },
  { name: 'Sport', question: 'Hast du diese Woche Sport gemacht?', frequency: 'Wöchentlich', color: '#F4511E' },
];

/** Today's date, refreshed when the screen gets focus or the app returns to the foreground (midnight rollover). */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  const refresh = useCallback(() => setToday((p) => (dayKeyOf(p) === dayKeyOf(new Date()) ? p : new Date())), []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useEffect(() => {
    const s = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    return () => s.remove();
  }, [refresh]);
  return today;
}

export function TodayScreen() {
  const t = useTheme();
  const today = useToday();
  const { items, add, update, remove } = useCollection('habits');
  const [editing, setEditing] = useState<Item | null | undefined>(undefined); // undefined = closed, null = new
  const [detail, setDetail] = useState<string | null>(null);
  const week = lastDays(today, 7);
  const todayKey = dayKeyOf(today);
  const doneCount = items.filter((h) => isDoneForPeriod(h.done, h.frequency as string, today)).length;
  const dateLabel = today.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  const toggle = (h: Item, key: string) => update(h.id, { done: toggleDay(h.done, key, today) });
  const save = (d: HabitDraft) => {
    if (editing) update(editing.id, d as any);
    else add({ ...d, done: [] });
    setEditing(undefined);
  };
  const ask = (h: Item) => Alert.alert(String(h.name), undefined, [
    { text: 'Bearbeiten', onPress: () => setEditing(h) },
    { text: 'Löschen', style: 'destructive', onPress: () => Alert.alert('Gewohnheit löschen?', 'Der ganze Verlauf geht dabei verloren.', [
      { text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: () => remove(h.id) }]) },
    { text: 'Abbrechen', style: 'cancel' },
  ]);

  const detailItem = items.find((h) => h.id === detail) ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
        <Text style={{ color: t.muted, fontSize: 15 }}>{dateLabel}</Text>
        <Text style={{ color: t.text, fontSize: 26, fontWeight: '800', marginTop: 2 }} accessibilityRole="header">
          {items.length === 0 ? 'Leg los' : doneCount === items.length ? 'Alles erledigt 🎉' : `${doneCount} von ${items.length} erledigt`}
        </Text>

        {items.length === 0 ? (
          <View style={{ marginTop: 20 }}>
            <Text style={{ color: t.muted, fontSize: 16, lineHeight: 22 }}>Lege deine erste Gewohnheit an – oder tippe auf einen Vorschlag:</Text>
            {SUGGESTIONS.map((s) => (
              <Pressable key={s.name} onPress={() => add({ ...s, done: [] })} accessibilityRole="button" accessibilityLabel={`Vorschlag ${s.name} hinzufügen`}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', backgroundColor: t.card, borderRadius: 14, padding: 16, marginTop: 10, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: s.color, marginRight: 12 }} />
                <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '600' }}>{s.name}</Text>
                <Text style={{ color: t.primary, fontSize: 22, fontWeight: '700' }}>＋</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {items.map((h) => {
          const color = typeof h.color === 'string' && h.color ? String(h.color) : t.primary;
          const weekly = h.frequency === 'Wöchentlich';
          const doneNow = isDoneForPeriod(h.done, h.frequency as string, today);
          const days = cleanDays(h.done);
          const streak = currentStreak(h.done, h.frequency as string, today);
          return (
            <View key={h.id} style={{ backgroundColor: t.card, borderRadius: 16, marginTop: 14, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 6, alignSelf: 'stretch', backgroundColor: color }} />
                <Pressable onPress={() => setDetail(h.id)} onLongPress={() => ask(h)} accessibilityRole="button" accessibilityHint="Öffnet Verlauf und Statistik. Lange drücken zum Bearbeiten."
                  style={({ pressed }) => ({ flex: 1, padding: 14, opacity: pressed ? 0.7 : 1 })}>
                  <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{String(h.name ?? '')}</Text>
                  <Text style={{ color: t.muted, marginTop: 2 }}>
                    {weekly ? 'Wöchentlich' : 'Täglich'} · {streak > 0 ? `🔥 ${streak} ${weekly ? (streak === 1 ? 'Woche' : 'Wochen') : (streak === 1 ? 'Tag' : 'Tage')} in Folge` : 'noch keine Serie'}
                  </Text>
                </Pressable>
                <Pressable onPress={() => toggle(h, todayKey)} accessibilityRole="checkbox" accessibilityState={{ checked: days.includes(todayKey) }}
                  accessibilityLabel={`${String(h.name)} heute erledigt`} hitSlop={6}
                  style={{ width: 56, height: 56, borderRadius: 28, marginRight: 14, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: days.includes(todayKey) ? color : 'transparent', borderWidth: 3, borderColor: doneNow ? color : t.border }}>
                  <Text style={{ fontSize: 26, color: days.includes(todayKey) ? '#fff' : doneNow ? color : t.border, fontWeight: '800' }}>✓</Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 12, paddingLeft: 20 }}>
                {week.map((d) => {
                  const k = dayKeyOf(d);
                  const on = days.includes(k);
                  const isToday = k === todayKey;
                  return (
                    <Pressable key={k} onPress={() => toggle(h, k)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                      accessibilityLabel={`${String(h.name)}, ${d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}`}
                      style={{ alignItems: 'center', minWidth: 40, minHeight: 48, justifyContent: 'center' }}>
                      <Text style={{ color: isToday ? t.text : t.muted, fontSize: 12, fontWeight: isToday ? '800' : '400' }}>{weekdayShort(d)}</Text>
                      <View style={{ width: 26, height: 26, borderRadius: 13, marginTop: 4, backgroundColor: on ? color : 'transparent', borderWidth: 2, borderColor: on ? color : t.border, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: on ? '#fff' : t.muted, fontSize: 11, fontWeight: '700' }}>{d.getDate()}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
        {items.length > 0 ? <Text style={{ color: t.muted, textAlign: 'center', marginTop: 16, fontSize: 13 }}>Tipp: Tage der letzten Woche lassen sich nachträglich antippen. Lange drücken zum Bearbeiten.</Text> : null}
      </ScrollView>

      <Pressable onPress={() => setEditing(null)} accessibilityRole="button" accessibilityLabel="Neue Gewohnheit"
        style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: 24, height: 58, paddingHorizontal: 22, borderRadius: 29, backgroundColor: t.primary,
          flexDirection: 'row', alignItems: 'center', elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: t.onPrimary, fontSize: 24, fontWeight: '700', marginRight: 6 }}>＋</Text>
        <Text style={{ color: t.onPrimary, fontSize: 17, fontWeight: '700' }}>Neu</Text>
      </Pressable>

      <HabitEditor visible={editing !== undefined} initial={editing ?? null} onSave={save} onClose={() => setEditing(undefined)} />
      <HabitDetail habit={detailItem} today={today} onClose={() => setDetail(null)}
        onToggle={(k) => detailItem && toggle(detailItem, k)} onEdit={() => { const h = detailItem; setDetail(null); if (h) setEditing(h); }} />
    </View>
  );
}
