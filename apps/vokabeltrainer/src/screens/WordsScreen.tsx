import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useCollection, useTheme } from '../kit';
import type { Item } from '../kit';
import { STARTER_EN, dayKeyOf, dueOf, normalize, stageOf } from './vocabLogic';
import { useToday } from './LearnScreen';

interface Draft { name: string; translation: string; language: string; category: string }

function WordEditor({ visible, initial, lastLang, onSave, onClose }: { visible: boolean; initial: Item | null; lastLang: string; onSave: (d: Draft, again: boolean) => void; onClose: () => void }) {
  const t = useTheme();
  const empty = { name: '', translation: '', language: lastLang, category: '' };
  const [d, setD] = useState<Draft>(empty);
  useEffect(() => {
    if (visible) setD(initial ? { name: String(initial.name ?? ''), translation: String(initial.translation ?? ''), language: String(initial.language ?? ''), category: String(initial.category ?? '') } : empty);
  }, [visible, initial]);
  const ok = d.name.trim() && d.translation.trim();
  const field = (label: string, key: keyof Draft, ph: string, a11y: string) => (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: t.muted, marginBottom: 6 }}>{label}</Text>
      <TextInput value={d[key]} onChangeText={(v) => setD({ ...d, [key]: v })} placeholder={ph} placeholderTextColor={t.muted} accessibilityLabel={a11y}
        autoCapitalize="none" autoCorrect={false} maxLength={80}
        style={{ borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 12, fontSize: 17, color: t.text, backgroundColor: t.bg, minHeight: 48 }} />
    </View>
  );
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <View style={{ backgroundColor: t.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.border }}>
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.muted, fontSize: 16 }}>Abbrechen</Text></Pressable>
            <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 17, fontWeight: '700' }}>{initial ? 'Vokabel bearbeiten' : 'Neue Vokabel'}</Text>
            <Pressable onPress={() => ok && onSave(d, false)} disabled={!ok} accessibilityRole="button" hitSlop={10}>
              <Text style={{ color: ok ? t.primary : t.muted, fontSize: 16, fontWeight: '700' }}>Sichern</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
            {field('Wort (Fremdsprache)', 'name', 'z. B. the house', 'Wort in der Fremdsprache')}
            {field('Übersetzung', 'translation', 'z. B. das Haus – mehrere mit Komma', 'Übersetzung')}
            {field('Sprache', 'language', 'z. B. Englisch', 'Sprache')}
            {field('Thema (optional)', 'category', 'z. B. Wohnen', 'Thema')}
            {!initial ? (
              <Pressable onPress={() => ok && onSave(d, true)} disabled={!ok} accessibilityRole="button"
                style={{ minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: ok ? t.primary : t.border }}>
                <Text style={{ color: ok ? t.primary : t.muted, fontWeight: '700', fontSize: 16 }}>Sichern und nächste</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const STAGE_LABEL = ['neu', 'Stufe 1', 'Stufe 2', 'Stufe 3', 'Stufe 4', 'Stufe 5', 'Stufe 6', 'gemeistert'];

export function WordsScreen() {
  const t = useTheme();
  const today = useToday();
  const { items, add, update, remove, setAll } = useCollection('vocabulary');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const lastLang = String(items[0]?.language ?? 'Englisch');
  const list = useMemo(() => {
    const n = normalize(q);
    const f = n ? items.filter((i) => normalize(`${i.name ?? ''} ${i.translation ?? ''} ${i.category ?? ''} ${i.language ?? ''}`).includes(n)) : items;
    return [...f].sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'de'));
  }, [items, q]);

  const save = (d: Draft, again: boolean) => {
    const clean = { name: d.name.trim(), translation: d.translation.trim(), language: d.language.trim(), category: d.category.trim() };
    if (editing) { update(editing.id, clean as any); setEditing(undefined); return; }
    const dup = items.find((i) => normalize(String(i.name ?? '')) === normalize(clean.name) && normalize(String(i.language ?? '')) === normalize(clean.language));
    const doAdd = () => { add({ ...clean, stage: 0, due: dayKeyOf(today), reviews: 0, lapses: 0 }); if (!again) setEditing(undefined); else setEditing(null); };
    if (dup) Alert.alert('Schon vorhanden', `„${clean.name}“ gibt es bereits. Trotzdem hinzufügen?`, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Hinzufügen', onPress: doAdd }]);
    else doAdd();
  };
  const loadStarter = () => {
    const now = Date.now();
    const have = new Set(items.map((i) => normalize(String(i.name ?? ''))));
    const fresh = STARTER_EN.filter(([w]) => !have.has(normalize(w))).map(([w, tr], i) => ({
      id: `${now.toString(36)}s${i}`, createdAt: now, updatedAt: now, name: w, translation: tr, language: 'Englisch', category: 'Grundwortschatz', stage: 0, due: dayKeyOf(today), reviews: 0, lapses: 0,
    }));
    setAll((prev) => [...fresh, ...prev]);
  };
  const ask = (it: Item) => Alert.alert(String(it.name), String(it.translation ?? ''), [
    { text: 'Bearbeiten', onPress: () => setEditing(it) },
    { text: 'Lernstand zurücksetzen', onPress: () => update(it.id, { stage: 0, due: dayKeyOf(today) } as any) },
    { text: 'Löschen', style: 'destructive', onPress: () => remove(it.id) },
    { text: 'Abbrechen', style: 'cancel' },
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <TextInput value={q} onChangeText={setQ} placeholder="Suchen" placeholderTextColor={t.muted} accessibilityLabel="Vokabeln durchsuchen" clearButtonMode="while-editing"
          style={{ borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, fontSize: 17, color: t.text, backgroundColor: t.card, minHeight: 48 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        {items.length === 0 ? (
          <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 18, marginTop: 8, borderWidth: 1, borderColor: t.border }}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>Startpaket Englisch</Text>
            <Text style={{ color: t.muted, marginTop: 6, lineHeight: 21 }}>20 Wörter Grundwortschatz zum Ausprobieren. Du kannst sie jederzeit ändern oder löschen.</Text>
            <Pressable onPress={loadStarter} accessibilityRole="button" style={{ marginTop: 14, minHeight: 50, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>20 Wörter laden</Text>
            </Pressable>
          </View>
        ) : null}
        {items.length > 0 && list.length === 0 ? <Text style={{ color: t.muted, textAlign: 'center', marginTop: 24 }}>Nichts gefunden für „{q}“.</Text> : null}
        {list.map((it) => {
          const st = stageOf(it);
          const due = dueOf(it, today);
          const dueTxt = due <= dayKeyOf(today) ? 'heute dran' : `ab ${due.slice(8, 10)}.${due.slice(5, 7)}.`;
          return (
            <Pressable key={it.id} onPress={() => ask(it)} accessibilityRole="button" accessibilityHint="Bearbeiten, zurücksetzen oder löschen"
              style={({ pressed }) => ({ backgroundColor: t.card, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '700' }}>{String(it.name ?? '')}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>{STAGE_LABEL[st]}{st === 0 && Number(it.reviews) ? ' (wiederholen)' : ''}</Text>
              </View>
              <Text style={{ color: t.text, marginTop: 2, fontSize: 16 }}>{String(it.translation ?? '')}</Text>
              <Text style={{ color: t.muted, marginTop: 4, fontSize: 13 }}>{[it.language, it.category].filter(Boolean).map(String).join(' · ')}{it.language || it.category ? ' · ' : ''}{dueTxt}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable onPress={() => setEditing(null)} accessibilityRole="button" accessibilityLabel="Neue Vokabel"
        style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: 24, height: 58, paddingHorizontal: 22, borderRadius: 29, backgroundColor: t.primary, flexDirection: 'row', alignItems: 'center',
          elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: t.onPrimary, fontSize: 24, fontWeight: '700', marginRight: 6 }}>＋</Text>
        <Text style={{ color: t.onPrimary, fontSize: 17, fontWeight: '700' }}>Neu</Text>
      </Pressable>
      <WordEditor visible={editing !== undefined} initial={editing ?? null} lastLang={lastLang} onSave={save} onClose={() => setEditing(undefined)} />
    </View>
  );
}
