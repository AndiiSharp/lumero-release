import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from '../kit';
import type { Item } from '../kit';
import { MONTHS, WEEKDAY_SHORT, bestStreak, cleanDays, completionRate, currentStreak, dayKeyOf, monthGrid } from './habitLogic';

export function MonthCalendar({ done, color, month, today, onToggle, label }: {
  done: unknown; color: string; month: Date; today: Date; onToggle?: (key: string) => void; label: string;
}) {
  const t = useTheme();
  const days = new Set(cleanDays(done));
  const todayKey = dayKeyOf(today);
  const cells = monthGrid(month);
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAY_SHORT.map((w) => <Text key={w} style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 12, marginBottom: 4 }}>{w}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, aspectRatio: 1 }} />;
            const k = dayKeyOf(d);
            const on = days.has(k);
            const future = k > todayKey;
            return (
              <Pressable key={i} disabled={future || !onToggle} onPress={() => onToggle?.(k)} accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: future }} accessibilityLabel={`${label}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`}
                style={{ flex: 1, aspectRatio: 1, padding: 3 }}>
                <View style={{ flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color : 'transparent',
                  borderWidth: k === todayKey ? 2 : 0, borderColor: t.text, opacity: future ? 0.35 : 1 }}>
                  <Text style={{ color: on ? '#fff' : t.text, fontWeight: on ? '700' : '400', fontSize: 14 }}>{d.getDate()}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function HabitDetail({ habit, today, onClose, onToggle, onEdit }: {
  habit: Item | null; today: Date; onClose: () => void; onToggle: (key: string) => void; onEdit: () => void;
}) {
  const t = useTheme();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  useEffect(() => { if (habit) setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); }, [habit?.id]);
  if (!habit) return null;
  const color = typeof habit.color === 'string' && habit.color ? String(habit.color) : t.primary;
  const weekly = habit.frequency === 'Wöchentlich';
  const unit = (n: number) => (weekly ? (n === 1 ? 'Woche' : 'Wochen') : n === 1 ? 'Tag' : 'Tage');
  const cur = currentStreak(habit.done, habit.frequency as string, today);
  const best = bestStreak(habit.done, habit.frequency as string);
  const rate = completionRate(habit.done, habit.frequency as string, today, weekly ? 8 : 30, habit.createdAt);
  const total = cleanDays(habit.done).length;
  const canNext = month.getFullYear() < today.getFullYear() || month.getMonth() < today.getMonth();
  const Stat = ({ v, l }: { v: string; l: string }) => (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: t.bg, borderRadius: 12, paddingVertical: 12, marginHorizontal: 4 }}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{v}</Text>
      <Text style={{ color: t.muted, fontSize: 12, marginTop: 2, textAlign: 'center' }}>{l}</Text>
    </View>
  );
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: t.card }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.border }}>
          <Pressable onPress={onEdit} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary, fontSize: 16 }}>Bearbeiten</Text></Pressable>
          <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 17, fontWeight: '700' }} numberOfLines={1}>{String(habit.name ?? '')}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary, fontSize: 16, fontWeight: '700' }}>Fertig</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {habit.question ? <Text style={{ color: t.muted, fontSize: 16, marginBottom: 14 }}>{String(habit.question)}</Text> : null}
          <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
            <Stat v={`${cur}`} l={`${unit(cur)} aktuell`} />
            <Stat v={`${best}`} l={`${unit(best)} Rekord`} />
            <Stat v={`${Math.round(rate * 100)} %`} l={weekly ? 'letzte 8 Wochen' : 'letzte 30 Tage'} />
          </View>
          <Text style={{ color: t.muted, textAlign: 'center', marginTop: 8 }}>Insgesamt {total}× erledigt</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 8 }}>
            <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} accessibilityRole="button" accessibilityLabel="Voriger Monat" hitSlop={10}
              style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: 22 }}>‹</Text></Pressable>
            <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 17, fontWeight: '700' }}>{MONTHS[month.getMonth()]} {month.getFullYear()}</Text>
            <Pressable onPress={() => canNext && setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} disabled={!canNext} accessibilityRole="button" accessibilityLabel="Nächster Monat" hitSlop={10}
              style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center', opacity: canNext ? 1 : 0.3 }}><Text style={{ color: t.primary, fontSize: 22 }}>›</Text></Pressable>
          </View>
          <MonthCalendar done={habit.done} color={color} month={month} today={today} onToggle={onToggle} label={String(habit.name)} />
          <Text style={{ color: t.muted, textAlign: 'center', marginTop: 12, fontSize: 13 }}>Tippe auf einen Tag, um ihn nachzutragen oder zu entfernen.</Text>
        </ScrollView>
      </View>
    </Modal>
  );
}
