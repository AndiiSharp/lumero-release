import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useCollection, useTheme } from '../kit';
import type { Item } from '../kit';
import { formatMinutes, parseIngredient, scaleIngredient, servingsOf, splitIngredients, splitSteps, totalMinutes } from './recipeLogic';

export function RecipeView({ recipe, onClose, onEdit, onDelete }: { recipe: Item | null; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const t = useTheme();
  const shop = useCollection('shopping');
  const base = servingsOf(recipe?.servings);
  const [servings, setServings] = useState(base);
  const [have, setHave] = useState<Set<number>>(new Set());
  const [cook, setCook] = useState<number | null>(null);
  useEffect(() => { setServings(servingsOf(recipe?.servings)); setHave(new Set()); setCook(null); }, [recipe?.id]);
  if (!recipe) return null;
  const factor = servings / base;
  const ingredients = splitIngredients(recipe.ingredients).map((l) => scaleIngredient(parseIngredient(l), factor));
  const steps = splitSteps(recipe.instructions);
  const mins = totalMinutes(recipe.prepTime, recipe.cookTime);
  const toShopping = () => {
    const missing = ingredients.filter((_, i) => !have.has(i));
    missing.forEach((x) => shop.add({ name: x, from: String(recipe.name ?? ''), done: false }));
    Alert.alert('Auf die Einkaufsliste gesetzt', `${missing.length} ${missing.length === 1 ? 'Zutat' : 'Zutaten'}${have.size ? ' (ohne die abgehakten)' : ''}.`);
  };
  const ask = () => Alert.alert(String(recipe.name), undefined, [
    { text: 'Bearbeiten', onPress: onEdit },
    { text: 'Löschen', style: 'destructive', onPress: () => Alert.alert('Rezept löschen?', 'Das lässt sich nicht rückgängig machen.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: onDelete }]) },
    { text: 'Abbrechen', style: 'cancel' },
  ]);

  if (cook !== null && steps.length) {
    const s = Math.min(cook, steps.length - 1);
    return (
      <Modal visible animationType="fade" onRequestClose={() => setCook(null)}>
        <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, paddingTop: 60 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => setCook(null)} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary, fontSize: 17, fontWeight: '700' }}>Beenden</Text></Pressable>
            <Text style={{ flex: 1, textAlign: 'right', color: t.muted, fontSize: 16 }}>Schritt {s + 1} von {steps.length}</Text>
          </View>
          <View style={{ height: 6, backgroundColor: t.border, borderRadius: 3, marginTop: 12 }}><View style={{ width: `${((s + 1) / steps.length) * 100}%`, height: 6, borderRadius: 3, backgroundColor: t.primary }} /></View>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 24 }}>
            <Text style={{ color: t.text, fontSize: 30, lineHeight: 42, fontWeight: '600' }} accessibilityLiveRegion="polite">{steps[s]}</Text>
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable onPress={() => setCook(Math.max(0, s - 1))} disabled={s === 0} accessibilityRole="button" accessibilityLabel="Vorheriger Schritt"
              style={{ flex: 1, minHeight: 64, borderRadius: 16, borderWidth: 2, borderColor: t.primary, alignItems: 'center', justifyContent: 'center', opacity: s === 0 ? 0.3 : 1 }}>
              <Text style={{ color: t.primary, fontSize: 18, fontWeight: '700' }}>Zurück</Text>
            </Pressable>
            <Pressable onPress={() => (s === steps.length - 1 ? setCook(null) : setCook(s + 1))} accessibilityRole="button" accessibilityLabel={s === steps.length - 1 ? 'Fertig gekocht' : 'Nächster Schritt'}
              style={{ flex: 2, minHeight: 64, borderRadius: 16, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.onPrimary, fontSize: 18, fontWeight: '700' }}>{s === steps.length - 1 ? 'Fertig 🎉' : 'Weiter'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: t.card }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.border }}>
          <Pressable onPress={ask} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary, fontSize: 16 }}>Bearbeiten</Text></Pressable>
          <View style={{ flex: 1 }} />
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary, fontSize: 16, fontWeight: '700' }}>Fertig</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
          <Text style={{ color: t.text, fontSize: 28, fontWeight: '800' }} accessibilityRole="header">{String(recipe.name ?? '')}</Text>
          <Text style={{ color: t.muted, marginTop: 4, fontSize: 15 }}>{[recipe.category, formatMinutes(mins)].filter(Boolean).map(String).join(' · ')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, backgroundColor: t.bg, borderRadius: 14, padding: 10 }}>
            <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '600' }}>Portionen</Text>
            <Pressable onPress={() => setServings(Math.max(1, servings - 1))} accessibilityRole="button" accessibilityLabel="Eine Portion weniger" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: 22 }}>−</Text></Pressable>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', width: 48, textAlign: 'center' }} accessibilityLabel={`${servings} Portionen`}>{servings}</Text>
            <Pressable onPress={() => setServings(Math.min(99, servings + 1))} accessibilityRole="button" accessibilityLabel="Eine Portion mehr" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: 22 }}>+</Text></Pressable>
          </View>
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '800', marginTop: 22, marginBottom: 6 }} accessibilityRole="header">Zutaten</Text>
          {ingredients.length === 0 ? <Text style={{ color: t.muted }}>Noch keine Zutaten eingetragen.</Text> : null}
          {ingredients.map((x, i) => {
            const on = have.has(i);
            return (
              <Pressable key={i} onPress={() => { const n = new Set(have); on ? n.delete(i) : n.add(i); setHave(n); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={x}
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: 1, borderColor: t.border }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? t.primary : t.muted, backgroundColor: on ? t.primary : 'transparent', marginRight: 12, alignItems: 'center', justifyContent: 'center' }}>{on ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>✓</Text> : null}</View>
                <Text style={{ flex: 1, color: on ? t.muted : t.text, fontSize: 17 }}>{x}</Text>
              </Pressable>
            );
          })}
          {ingredients.length ? (
            <Pressable onPress={toShopping} accessibilityRole="button" style={{ marginTop: 12, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.primary, fontWeight: '700', fontSize: 16 }}>🛒 Fehlendes auf die Einkaufsliste</Text>
            </Pressable>
          ) : null}
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '800', marginTop: 24, marginBottom: 6 }} accessibilityRole="header">Zubereitung</Text>
          {steps.length === 0 ? <Text style={{ color: t.muted }}>Noch keine Schritte eingetragen.</Text> : null}
          {steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', marginBottom: 12 }}>
              <Text style={{ color: t.primary, fontWeight: '800', fontSize: 17, width: 28 }}>{i + 1}.</Text>
              <Text style={{ flex: 1, color: t.text, fontSize: 17, lineHeight: 24 }}>{s}</Text>
            </View>
          ))}
          {steps.length ? (
            <Pressable onPress={() => setCook(0)} accessibilityRole="button" style={{ marginTop: 8, minHeight: 56, borderRadius: 14, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 17 }}>👩‍🍳 Kochmodus starten</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
