import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTheme } from '../kit';
import type { Item } from '../kit';
import { MOODS, checklist, dayKeyOf, entryDay, entryText, formatDay, moodOf, shiftDay, toggleLine } from './journalLogic';

export interface EntryData { title: string; text: string; date: string; mood: number | null }

/** Full-screen editor. Saves automatically while typing (debounced) and when closed – no "Save" button to forget. */
export function EntryEditor({ entry, onChange, onDelete, onClose }: {
  entry: Item | 'new' | null; onChange: (id: string | null, d: EntryData) => string; onDelete: (id: string) => void; onClose: () => void;
}) {
  const t = useTheme();
  const [d, setD] = useState<EntryData>({ title: '', text: '', date: dayKeyOf(new Date()), mood: null });
  const [preview, setPreview] = useState(false);
  const idRef = useRef<string | null>(null);
  const timer = useRef<any>(null);
  const latest = useRef(d);
  latest.current = d;

  useEffect(() => {
    if (!entry) return;
    if (entry === 'new') { idRef.current = null; setD({ title: '', text: '', date: dayKeyOf(new Date()), mood: null }); setPreview(false); }
    else { idRef.current = entry.id; setD({ title: String(entry.title ?? ''), text: entryText(entry), date: entryDay(entry), mood: moodOf(entry) }); setPreview(checklist(entryText(entry)).length > 0); }
  }, [entry === 'new' ? 'new' : entry?.id]);

  const flush = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const cur = latest.current;
    const empty = !cur.title.trim() && !cur.text.trim();
    if (empty && !idRef.current) return;
    idRef.current = onChange(idRef.current, cur);
  };
  const change = (patch: Partial<EntryData>) => {
    const next = { ...latest.current, ...patch };
    setD(next); latest.current = next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 400);
  };
  const close = () => {
    flush();
    const cur = latest.current;
    if (idRef.current && !cur.title.trim() && !cur.text.trim()) onDelete(idRef.current); // never keep empty entries
    onClose();
  };
  const del = () => Alert.alert('Eintrag löschen?', 'Das lässt sich nicht rückgängig machen.', [
    { text: 'Abbrechen', style: 'cancel' },
    { text: 'Löschen', style: 'destructive', onPress: () => { if (timer.current) clearTimeout(timer.current); if (idRef.current) onDelete(idRef.current); onClose(); } },
  ]);
  const textRef = useRef<TextInput>(null);
  // Appends a task line and puts the cursor right behind it, so the user can type immediately.
  const addTask = () => {
    change({ text: d.text + (d.text && !d.text.endsWith('\n') ? '\n' : '') + '- [ ] ' });
    setTimeout(() => textRef.current?.focus(), 80);
  };
  const today = dayKeyOf(new Date());
  const tasks = checklist(d.text);

  return (
    <Modal visible={!!entry} animationType="slide" onRequestClose={close} presentationStyle="fullScreen">
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.card }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 54 : 16, paddingBottom: 12, borderBottomWidth: 1, borderColor: t.border }}>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Fertig, Eintrag ist gespeichert" hitSlop={10}>
            <Text style={{ color: t.primary, fontSize: 17, fontWeight: '700' }}>Fertig</Text>
          </Pressable>
          <Text style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 13 }}>wird automatisch gespeichert</Text>
          {entry !== 'new' || idRef.current ? (
            <Pressable onPress={del} accessibilityRole="button" accessibilityLabel="Eintrag löschen" hitSlop={10}><Text style={{ color: t.danger, fontSize: 16 }}>Löschen</Text></Pressable>
          ) : <View style={{ width: 56 }} />}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => change({ date: shiftDay(d.date, -1) })} accessibilityRole="button" accessibilityLabel="Einen Tag früher" hitSlop={8}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: 22 }}>‹</Text></Pressable>
            <Text style={{ flex: 1, textAlign: 'center', color: t.text, fontSize: 16, fontWeight: '600' }}>{d.date === today ? 'Heute, ' : ''}{formatDay(d.date)}</Text>
            <Pressable onPress={() => d.date < today && change({ date: shiftDay(d.date, 1) })} disabled={d.date >= today} accessibilityRole="button" accessibilityLabel="Einen Tag später" hitSlop={8}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: d.date >= today ? 0.3 : 1 }}><Text style={{ color: t.primary, fontSize: 22 }}>›</Text></Pressable>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 8, marginBottom: 6 }} accessibilityLabel="Stimmung">
            {MOODS.map((m, i) => (
              <Pressable key={m} onPress={() => change({ mood: d.mood === i ? null : i })} accessibilityRole="radio" accessibilityState={{ selected: d.mood === i }}
                accessibilityLabel={['sehr schlecht', 'schlecht', 'neutral', 'gut', 'sehr gut'][i]}
                style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: d.mood === i ? t.primary + '33' : 'transparent', borderWidth: d.mood === i ? 2 : 0, borderColor: t.primary }}>
                <Text style={{ fontSize: 28, opacity: d.mood === null || d.mood === i ? 1 : 0.45 }}>{m}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={d.title} onChangeText={(v) => change({ title: v })} placeholder="Titel (optional)" placeholderTextColor={t.muted} accessibilityLabel="Titel"
            style={{ fontSize: 22, fontWeight: '700', color: t.text, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.border }} maxLength={100} />
          {preview && tasks.length ? (
            <View style={{ marginTop: 12 }}>
              {d.text.split('\n').map((line, i) => {
                const task = tasks.find((x) => x.index === i);
                if (!task) return line.trim() ? <Text key={i} style={{ color: t.text, fontSize: 17, lineHeight: 25 }}>{line}</Text> : <View key={i} style={{ height: 10 }} />;
                return (
                  <Pressable key={i} onPress={() => change({ text: toggleLine(d.text, i) })} accessibilityRole="checkbox" accessibilityState={{ checked: task.checked }} accessibilityLabel={task.text || 'Aufgabe'}
                    style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: task.checked ? t.primary : t.muted, backgroundColor: task.checked ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                      {task.checked ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}
                    </View>
                    <Text style={{ flex: 1, color: task.checked ? t.muted : t.text, fontSize: 17, textDecorationLine: task.checked ? 'line-through' : 'none' }}>{task.text}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <TextInput ref={textRef} testID="journal-text" value={d.text} onChangeText={(v) => change({ text: v })} placeholder="Was beschäftigt dich heute?" placeholderTextColor={t.muted} multiline
              accessibilityLabel="Text" autoFocus={entry === 'new'} textAlignVertical="top"
              style={{ fontSize: 17, lineHeight: 25, color: t.text, minHeight: 260, marginTop: 10 }} />
          )}
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Pressable onPress={() => { setPreview(false); addTask(); }} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: t.border, justifyContent: 'center', marginRight: 8 }}>
              <Text style={{ color: t.text }}>☐ Aufgabe</Text>
            </Pressable>
            {tasks.length ? (
              <Pressable onPress={() => setPreview(!preview)} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: t.border, justifyContent: 'center' }}>
                <Text style={{ color: t.text }}>{preview ? '✎ Text bearbeiten' : '☑ Abhaken'}</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
