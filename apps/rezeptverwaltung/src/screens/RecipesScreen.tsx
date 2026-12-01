import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useCollection, useTheme } from '../kit';
import type { Item } from '../kit';
import { RecipeEditor, type RecipeDraft } from './RecipeEditor';
import { RecipeView } from './RecipeView';
import { formatMinutes, matches, splitIngredients, totalMinutes } from './recipeLogic';

const EXAMPLE: RecipeDraft = {
  name: 'Linsensuppe', category: 'Hauptspeise', servings: 4, prepTime: '10', cookTime: '30',
  ingredients: '250 g rote Linsen\n1 Zwiebel\n2 Karotten\n1 l Gemüsebrühe\n1 EL Olivenöl\n½ TL Kreuzkümmel\nSalz und Pfeffer',
  instructions: 'Zwiebel und Karotten würfeln.\nIm Öl 5 Minuten anschwitzen.\nLinsen, Kreuzkümmel und Brühe zugeben.\n20 Minuten köcheln lassen, bis die Linsen weich sind.\nFein pürieren und mit Salz und Pfeffer abschmecken.',
};

export function RecipesScreen() {
  const t = useTheme();
  const { items, add, update, remove } = useCollection('recipes');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Item | null | undefined>(undefined);
  const cats = useMemo(() => [...new Set(items.map((r) => String(r.category ?? '')).filter(Boolean))].sort(), [items]);
  const list = useMemo(() => items.filter((r) => (!cat || r.category === cat) && matches(r, q)).sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'de')), [items, q, cat]);
  const save = (d: RecipeDraft) => {
    const data = { ...d, prepTime: d.prepTime ? Number(d.prepTime) : null, cookTime: d.cookTime ? Number(d.cookTime) : null };
    if (edit) update(edit.id, data as any); else add(data);
    setEdit(undefined);
  };
  const current = items.find((r) => r.id === open) ?? null;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {items.length ? (
        <View style={{ padding: 16, paddingBottom: 4 }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Rezept oder Zutat suchen" placeholderTextColor={t.muted} accessibilityLabel="Rezept oder Zutat suchen" clearButtonMode="while-editing"
            style={{ borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, fontSize: 17, color: t.text, backgroundColor: t.card, minHeight: 48 }} />
          {cats.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
              {['', ...cats].map((c) => (
                <Pressable key={c || 'alle'} onPress={() => setCat(c)} accessibilityRole="button" accessibilityState={{ selected: cat === c }}
                  style={{ paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', borderRadius: 19, marginRight: 8, backgroundColor: cat === c ? t.primary : t.card, borderWidth: 1, borderColor: cat === c ? t.primary : t.border }}>
                  <Text style={{ color: cat === c ? t.onPrimary : t.text }}>{c || 'Alle'}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        {items.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 50, paddingHorizontal: 16 }}>
            <Text style={{ fontSize: 48 }}>🍲</Text>
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 12 }}>Noch keine Rezepte</Text>
            <Text style={{ color: t.muted, fontSize: 16, textAlign: 'center', marginTop: 8, lineHeight: 22 }}>Trag deine Lieblingsrezepte ein. Portionen rechnet die App um, im Kochmodus siehst du jeden Schritt groß.</Text>
            <Pressable onPress={() => add({ ...EXAMPLE, prepTime: 10, cookTime: 30 })} accessibilityRole="button" style={{ marginTop: 18, minHeight: 48, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1.5, borderColor: t.primary, justifyContent: 'center' }}>
              <Text style={{ color: t.primary, fontWeight: '700', fontSize: 16 }}>Beispielrezept „Linsensuppe“ anlegen</Text>
            </Pressable>
          </View>
        ) : null}
        {items.length > 0 && list.length === 0 ? <Text style={{ color: t.muted, textAlign: 'center', marginTop: 20 }}>Kein Rezept gefunden.</Text> : null}
        {list.map((r) => {
          const mins = totalMinutes(r.prepTime, r.cookTime);
          const n = splitIngredients(r.ingredients).length;
          return (
            <Pressable key={r.id} onPress={() => setOpen(r.id)} accessibilityRole="button"
              style={({ pressed }) => ({ backgroundColor: t.card, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.75 : 1 })}>
              <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{String(r.name ?? '')}</Text>
              <Text style={{ color: t.muted, marginTop: 4 }}>{[r.category, formatMinutes(mins), n ? `${n} Zutaten` : ''].filter(Boolean).map(String).join(' · ')}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable onPress={() => setEdit(null)} accessibilityRole="button" accessibilityLabel="Neues Rezept"
        style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: 24, height: 58, paddingHorizontal: 22, borderRadius: 29, backgroundColor: t.primary, flexDirection: 'row', alignItems: 'center',
          elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: t.onPrimary, fontSize: 24, fontWeight: '700', marginRight: 6 }}>＋</Text>
        <Text style={{ color: t.onPrimary, fontSize: 17, fontWeight: '700' }}>Rezept</Text>
      </Pressable>
      <RecipeView recipe={current} onClose={() => setOpen(null)} onEdit={() => { setEdit(current); setOpen(null); }} onDelete={() => { if (current) remove(current.id); setOpen(null); }} />
      <RecipeEditor visible={edit !== undefined} initial={edit ?? null} onSave={save} onClose={() => setEdit(undefined)} />
    </View>
  );
}
