import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTheme } from '../kit';
import type { Category, Unit } from './units';

/** Full-height unit list with search. Big rows (56 dp) so the thumb hits the right unit. */
export function UnitPicker({ visible, cat, selected, onPick, onClose, title }: {
  visible: boolean; cat: Category; selected: string; onPick: (u: Unit) => void; onClose: () => void; title: string;
}) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const n = q.trim().toLowerCase();
  const list = n ? cat.units.filter((x) => (x.label + ' ' + x.short).toLowerCase().includes(n)) : cat.units;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: t.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', paddingBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
            <Text style={{ flex: 1, color: t.text, fontSize: 18, fontWeight: '700' }}>{title}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Schließen" hitSlop={12}>
              <Text style={{ color: t.primary, fontSize: 16, fontWeight: '600' }}>Fertig</Text>
            </Pressable>
          </View>
          {cat.units.length > 6 ? (
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Einheit suchen"
              placeholderTextColor={t.muted}
              style={{ marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: t.border, color: t.text, backgroundColor: t.card }}
            />
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled">
            {list.map((x) => {
              const on = x.id === selected;
              return (
                <Pressable
                  key={x.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => { setQ(''); onPick(x); }}
                  style={({ pressed }) => ({ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', backgroundColor: pressed ? t.border : on ? t.card : 'transparent' })}
                >
                  <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: on ? '700' : '400' }}>{x.label}</Text>
                  <Text style={{ color: t.muted, fontSize: 15, marginRight: 8 }}>{x.short}</Text>
                  <Text style={{ color: t.primary, fontSize: 18, width: 20 }}>{on ? '✓' : ''}</Text>
                </Pressable>
              );
            })}
            {list.length === 0 ? <Text style={{ color: t.muted, padding: 16 }}>Keine Einheit passt zu „{q}“.</Text> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
