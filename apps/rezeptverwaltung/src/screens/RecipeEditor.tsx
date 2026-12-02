import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTheme } from '../kit';
import type { Item } from '../kit';
import { servingsOf, splitIngredients } from './recipeLogic';

export const CATEGORIES = ['Frühstück', 'Vorspeise', 'Hauptspeise', 'Beilage', 'Nachtisch', 'Backen', 'Getränk'];
export interface RecipeDraft { name: string; category: string; servings: number; prepTime: string; cookTime: string; ingredients: string; instructions: string }

export function RecipeEditor({ visible, initial, onSave, onClose }: { visible: boolean; initial: Item | null; onSave: (d: RecipeDraft) => void; onClose: () => void }) {
  const t = useTheme();
  const blank: RecipeDraft = { name: '', category: 'Hauptspeise', servings: 2, prepTime: '', cookTime: '', ingredients: '', instructions: '' };
  const [d, setD] = useState<RecipeDraft>(blank);
  useEffect(() => {
    if (!visible) return;
    setD(initial ? {
      name: String(initial.name ?? ''), category: String(initial.category ?? 'Hauptspeise'), servings: servingsOf(initial.servings),
      prepTime: initial.prepTime ? String(initial.prepTime) : '', cookTime: initial.cookTime ? String(initial.cookTime) : '',
      ingredients: splitIngredients(initial.ingredients).join('\n'), instructions: String(initial.instructions ?? ''),
    } : blank);
  }, [visible, initial]);
  const ok = d.name.trim().length > 0;
  const box = { borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 12, fontSize: 17, color: t.text, backgroundColor: t.bg } as const;
  const label = (s: string) => <Text style={{ color: t.muted, marginTop: 16, marginBottom: 6 }}>{s}</Text>;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.card }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.border }}>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.muted, fontSize: 16 }}>Abbrechen</Text></Pressable>
          <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 17, fontWeight: '700' }}>{initial ? 'Rezept bearbeiten' : 'Neues Rezept'}</Text>
          <Pressable onPress={() => ok && onSave({ ...d, name: d.name.trim() })} disabled={!ok} accessibilityRole="button" hitSlop={10}>
            <Text style={{ color: ok ? t.primary : t.muted, fontSize: 16, fontWeight: '700' }}>Sichern</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {label('Name')}
          <TextInput value={d.name} onChangeText={(v) => setD({ ...d, name: v })} placeholder="z. B. Linsensuppe" placeholderTextColor={t.muted} style={box} accessibilityLabel="Name des Rezepts" maxLength={60} />
          {label('Kategorie')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {CATEGORIES.map((c) => (
              <Pressable key={c} onPress={() => setD({ ...d, category: c })} accessibilityRole="radio" accessibilityState={{ selected: d.category === c }}
                style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, marginRight: 8, marginBottom: 8, backgroundColor: d.category === c ? t.primary : t.bg, borderWidth: 1, borderColor: d.category === c ? t.primary : t.border }}>
                <Text style={{ color: d.category === c ? t.onPrimary : t.text }}>{c}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              {label('Portionen')}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Pressable onPress={() => setD({ ...d, servings: Math.max(1, d.servings - 1) })} accessibilityRole="button" accessibilityLabel="Eine Portion weniger" style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.text, fontSize: 20 }}>−</Text></Pressable>
                <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', width: 44, textAlign: 'center' }} accessibilityLabel={`${d.servings} Portionen`}>{d.servings}</Text>
                <Pressable onPress={() => setD({ ...d, servings: Math.min(99, d.servings + 1) })} accessibilityRole="button" accessibilityLabel="Eine Portion mehr" style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.text, fontSize: 20 }}>+</Text></Pressable>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              {label('Vorbereitung (Min.)')}
              <TextInput value={d.prepTime} onChangeText={(v) => setD({ ...d, prepTime: v.replace(/\D/g, '') })} keyboardType="number-pad" style={box} accessibilityLabel="Vorbereitungszeit in Minuten" maxLength={4} />
            </View>
            <View style={{ flex: 1 }}>
              {label('Garen (Min.)')}
              <TextInput value={d.cookTime} onChangeText={(v) => setD({ ...d, cookTime: v.replace(/\D/g, '') })} keyboardType="number-pad" style={box} accessibilityLabel="Garzeit in Minuten" maxLength={4} />
            </View>
          </View>
          {label('Zutaten – eine pro Zeile, z. B. „200 g Linsen“')}
          <TextInput testID="recipe-ingredients" value={d.ingredients} onChangeText={(v) => setD({ ...d, ingredients: v })} multiline textAlignVertical="top" placeholder={'200 g Linsen\n1 Zwiebel\n½ TL Salz'} placeholderTextColor={t.muted}
            style={[box, { minHeight: 140 }]} accessibilityLabel="Zutaten" />
          {label('Zubereitung – ein Schritt pro Zeile')}
          <TextInput value={d.instructions} onChangeText={(v) => setD({ ...d, instructions: v })} multiline textAlignVertical="top" placeholder={'Zwiebel würfeln und anschwitzen.\nLinsen und Wasser zugeben, 20 Minuten köcheln.'} placeholderTextColor={t.muted}
            style={[box, { minHeight: 160 }]} accessibilityLabel="Zubereitung" />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
