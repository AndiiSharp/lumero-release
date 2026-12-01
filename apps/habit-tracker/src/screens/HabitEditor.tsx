import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTheme } from '../kit';
import type { Item } from '../kit';

export const COLORS = ['#43A047', '#1E88E5', '#8E24AA', '#F4511E', '#00897B', '#D81B60', '#FDD835', '#6D4C41'];

export interface HabitDraft { name: string; question: string; frequency: string; color: string; }

export function HabitEditor({ visible, initial, onSave, onClose }: {
  visible: boolean; initial?: Item | null; onSave: (d: HabitDraft) => void; onClose: () => void;
}) {
  const t = useTheme();
  const [d, setD] = useState<HabitDraft>({ name: '', question: '', frequency: 'Täglich', color: COLORS[0] });
  useEffect(() => {
    if (visible) setD({
      name: String(initial?.name ?? ''), question: String(initial?.question ?? ''),
      frequency: initial?.frequency === 'Wöchentlich' ? 'Wöchentlich' : 'Täglich',
      color: typeof initial?.color === 'string' && initial.color ? String(initial.color) : COLORS[0],
    });
  }, [visible, initial]);
  const ok = d.name.trim().length > 0;
  const input = { borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 12, fontSize: 17, color: t.text, backgroundColor: t.bg, minHeight: 48 } as const;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <View style={{ backgroundColor: t.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.border }}>
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.muted, fontSize: 16 }}>Abbrechen</Text></Pressable>
            <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 17, fontWeight: '700' }}>{initial ? 'Gewohnheit bearbeiten' : 'Neue Gewohnheit'}</Text>
            <Pressable onPress={() => ok && onSave({ ...d, name: d.name.trim(), question: d.question.trim() })} disabled={!ok} accessibilityRole="button" hitSlop={10}>
              <Text style={{ color: ok ? t.primary : t.muted, fontSize: 16, fontWeight: '700' }}>Sichern</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
            <Text style={{ color: t.muted, marginBottom: 6 }}>Name</Text>
            <TextInput value={d.name} onChangeText={(v) => setD({ ...d, name: v })} placeholder="z. B. Wasser trinken" placeholderTextColor={t.muted}
              style={input} maxLength={40} autoFocus={!initial} accessibilityLabel="Name der Gewohnheit" />
            <Text style={{ color: t.muted, marginTop: 16, marginBottom: 6 }}>Frage an dich (optional)</Text>
            <TextInput value={d.question} onChangeText={(v) => setD({ ...d, question: v })} placeholder="z. B. Hast du heute 2 Liter getrunken?" placeholderTextColor={t.muted}
              style={input} maxLength={80} accessibilityLabel="Frage" />
            <Text style={{ color: t.muted, marginTop: 16, marginBottom: 6 }}>Wie oft?</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['Täglich', 'Wöchentlich'].map((f) => {
                const on = d.frequency === f;
                return (
                  <Pressable key={f} onPress={() => setD({ ...d, frequency: f })} accessibilityRole="radio" accessibilityState={{ selected: on }}
                    style={{ flex: 1, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? t.primary : t.border, backgroundColor: on ? t.primary : t.card }}>
                    <Text style={{ color: on ? t.onPrimary : t.text, fontWeight: '600', fontSize: 16 }}>{f === 'Täglich' ? 'Jeden Tag' : 'Einmal pro Woche'}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: t.muted, marginTop: 16, marginBottom: 6 }}>Farbe</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {COLORS.map((c) => (
                <Pressable key={c} onPress={() => setD({ ...d, color: c })} accessibilityRole="radio" accessibilityLabel={`Farbe ${COLORS.indexOf(c) + 1}`} accessibilityState={{ selected: d.color === c }}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: d.color === c ? 3 : 0, borderColor: t.text }} />
              ))}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
