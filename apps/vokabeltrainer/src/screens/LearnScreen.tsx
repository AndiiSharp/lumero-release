import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCollection, useStored, useTheme } from '../kit';
import type { Item } from '../kit';
import { buildQueue, checkAnswer, dayKeyOf, grade, type Check, type Grade } from './vocabLogic';

type Mode = 'karte' | 'tippen';
type Dir = 'vor' | 'zurueck';
interface Prefs { mode: Mode; dir: Dir; lang: string }
export interface DayLog { [day: string]: number }

export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  const refresh = useCallback(() => setToday((p) => (dayKeyOf(p) === dayKeyOf(new Date()) ? p : new Date())), []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useEffect(() => { const s = AppState.addEventListener('change', (st) => st === 'active' && refresh()); return () => s.remove(); }, [refresh]);
  return today;
}

export function LearnScreen() {
  const t = useTheme();
  const nav = useNavigation<any>();
  const today = useToday();
  const { items, update } = useCollection('vocabulary');
  const [prefs, setPrefs] = useStored<Prefs>('lumero:vocab:prefs', { mode: 'karte', dir: 'vor', lang: '' });
  const [log, setLog] = useStored<DayLog>('lumero:vocab:log', {});
  const [session, setSession] = useState<string[] | null>(null); // ids for this round
  const [pos, setPos] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState('');
  const [check, setCheck] = useState<Check | null>(null);
  const [roundStats, setRoundStats] = useState({ right: 0, wrong: 0 });
  const inputRef = useRef<TextInput>(null);

  const langs = useMemo(() => [...new Set(items.map((i) => String(i.language ?? '').trim()).filter(Boolean))].sort(), [items]);
  const filter = (c: Item) => !prefs.lang || String(c.language ?? '').trim() === prefs.lang;
  const due = buildQueue(items, today, 999, filter);
  const card = session ? items.find((i) => i.id === session[pos]) : undefined;

  const start = () => {
    setSession(buildQueue(items, today, 30, filter).map((c) => c.id));
    setPos(0); setRevealed(false); setTyped(''); setCheck(null); setRoundStats({ right: 0, wrong: 0 });
  };
  const answer = (g: Grade) => {
    if (!card || !session) return;
    update(card.id, grade(card, g, today) as any);
    const k = dayKeyOf(today);
    setLog({ ...log, [k]: (log[k] ?? 0) + 1 });
    setRoundStats((s) => (g === 'again' ? { ...s, wrong: s.wrong + 1 } : { ...s, right: s.right + 1 }));
    // forgotten cards come back at the end of this round (once)
    const nextSession = g === 'again' && session.filter((x) => x === card.id).length < 2 ? [...session, card.id] : session;
    setSession(nextSession);
    setPos(pos + 1); setRevealed(false); setTyped(''); setCheck(null);
  };
  const submitTyped = () => {
    if (!card) return;
    const target = String(prefs.dir === 'vor' ? card.translation : card.name);
    setCheck(checkAnswer(typed, target));
    setRevealed(true);
  };
  useEffect(() => { if (session && prefs.mode === 'tippen' && !revealed) setTimeout(() => inputRef.current?.focus(), 150); }, [pos, session, prefs.mode, revealed]);

  const chip = (label: string, on: boolean, onPress: () => void, a11y?: string) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={a11y ?? label}
      style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, marginRight: 8, marginBottom: 8, backgroundColor: on ? t.primary : t.card, borderWidth: 1, borderColor: on ? t.primary : t.border }}>
      <Text style={{ color: on ? t.onPrimary : t.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  const big = (label: string, onPress: () => void, color: string, filled = true, a11y?: string) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label}
      style={({ pressed }) => ({ flex: 1, minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4,
        backgroundColor: filled ? color : 'transparent', borderWidth: 2, borderColor: color, opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ color: filled ? '#fff' : color, fontSize: 17, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );

  // ---------- start screen ----------
  if (!session || !card) {
    const finished = session && session.length > 0;
    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {finished ? (
          <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: t.border }}>
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>Runde geschafft 🎉</Text>
            <Text style={{ color: t.muted, marginTop: 6, fontSize: 16 }}>{roundStats.right} gewusst · {roundStats.wrong} nochmal geübt</Text>
          </View>
        ) : null}
        <Text style={{ color: t.text, fontSize: 26, fontWeight: '800' }} accessibilityRole="header">
          {items.length === 0 ? 'Noch keine Vokabeln' : due.length === 0 ? 'Für heute alles gelernt' : `${due.length} ${due.length === 1 ? 'Vokabel ist' : 'Vokabeln sind'} heute dran`}
        </Text>
        <Text style={{ color: t.muted, fontSize: 16, marginTop: 6, lineHeight: 22 }}>
          {items.length === 0 ? 'Lege unter „Vokabeln“ eigene Wörter an oder lade dort das Startpaket Englisch.'
            : due.length === 0 ? 'Gewusste Wörter kommen nach 1, 3, 7, 14 … Tagen wieder. Schau morgen wieder vorbei.'
            : 'Gewusste Wörter kommen in wachsenden Abständen wieder, vergessene noch in dieser Runde.'}
        </Text>

        {items.length > 0 ? (
          <>
            <Text style={{ color: t.muted, marginTop: 22, marginBottom: 8 }}>Abfragen als</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {chip('Karteikarte', prefs.mode === 'karte', () => setPrefs({ ...prefs, mode: 'karte' }))}
              {chip('Eintippen', prefs.mode === 'tippen', () => setPrefs({ ...prefs, mode: 'tippen' }))}
            </View>
            <Text style={{ color: t.muted, marginTop: 10, marginBottom: 8 }}>Richtung</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {chip('Wort → Übersetzung', prefs.dir === 'vor', () => setPrefs({ ...prefs, dir: 'vor' }))}
              {chip('Übersetzung → Wort', prefs.dir === 'zurueck', () => setPrefs({ ...prefs, dir: 'zurueck' }))}
            </View>
            {langs.length > 1 ? (
              <>
                <Text style={{ color: t.muted, marginTop: 10, marginBottom: 8 }}>Sprache</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {chip('Alle', !prefs.lang, () => setPrefs({ ...prefs, lang: '' }))}
                  {langs.map((l) => chip(l, prefs.lang === l, () => setPrefs({ ...prefs, lang: l })))}
                </View>
              </>
            ) : null}
          </>
        ) : null}

        <View style={{ flexDirection: 'row', marginTop: 24, marginHorizontal: -4 }}>
          {items.length === 0
            ? big('Vokabeln anlegen', () => nav.navigate('words'), t.primary)
            : due.length > 0 ? big(`Lernen starten (${Math.min(due.length, 30)})`, start, t.primary) : big('Zu den Vokabeln', () => nav.navigate('words'), t.primary, false)}
        </View>
      </ScrollView>
    );
  }

  // ---------- card ----------
  const front = String(prefs.dir === 'vor' ? card.name : card.translation);
  const back = String(prefs.dir === 'vor' ? card.translation : card.name);
  const total = session.length;
  const okColor = '#2E7D32';
  const badColor = '#C62828';
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: 16, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={() => setSession(null)} accessibilityRole="button" hitSlop={10}><Text style={{ color: t.primary, fontSize: 16 }}>Beenden</Text></Pressable>
          <Text style={{ flex: 1, textAlign: 'right', color: t.muted }} accessibilityLabel={`Karte ${pos + 1} von ${total}`}>{pos + 1} / {total}</Text>
        </View>
        <View style={{ height: 6, backgroundColor: t.border, borderRadius: 3, marginTop: 8 }}>
          <View style={{ width: `${(pos / total) * 100}%`, height: 6, backgroundColor: t.primary, borderRadius: 3 }} />
        </View>

        <View style={{ backgroundColor: t.card, borderRadius: 20, padding: 24, marginTop: 20, minHeight: 220, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: t.border }}>
          {card.language ? <Text style={{ color: t.muted, marginBottom: 8 }}>{prefs.dir === 'vor' ? String(card.language) : 'Deutsch'}</Text> : null}
          <Text style={{ color: t.text, fontSize: 30, fontWeight: '800', textAlign: 'center' }} accessibilityRole="header">{front}</Text>
          {revealed ? (
            <>
              <View style={{ height: 1, alignSelf: 'stretch', backgroundColor: t.border, marginVertical: 18 }} />
              <Text style={{ color: t.primary, fontSize: 26, fontWeight: '700', textAlign: 'center' }}>{back}</Text>
            </>
          ) : null}
        </View>

        {prefs.mode === 'tippen' && !revealed ? (
          <View style={{ marginTop: 18 }}>
            <TextInput ref={inputRef} value={typed} onChangeText={setTyped} onSubmitEditing={submitTyped} placeholder="Deine Antwort" placeholderTextColor={t.muted}
              autoCapitalize="none" autoCorrect={false} returnKeyType="done" accessibilityLabel="Deine Antwort"
              style={{ borderWidth: 1.5, borderColor: t.border, borderRadius: 12, padding: 14, fontSize: 20, color: t.text, backgroundColor: t.card, minHeight: 56 }} />
            <View style={{ flexDirection: 'row', marginTop: 12, marginHorizontal: -4 }}>
              {big('Weiß ich nicht', () => { setCheck({ result: 'wrong', expected: back }); setRevealed(true); }, t.muted, false)}
              {big('Prüfen', submitTyped, t.primary)}
            </View>
          </View>
        ) : null}

        {check ? (
          <Text style={{ textAlign: 'center', marginTop: 16, fontSize: 18, fontWeight: '700', color: check.result === 'wrong' ? badColor : okColor }} accessibilityLiveRegion="polite">
            {check.result === 'correct' ? 'Richtig!' : check.result === 'typo' ? 'Fast – ein Tippfehler. Zählt als gewusst.' : `Leider nicht. Richtig: ${check.expected}`}
          </Text>
        ) : null}

        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', marginTop: 20, marginHorizontal: -4 }}>
          {!revealed && prefs.mode === 'karte' ? big('Aufdecken', () => setRevealed(true), t.primary) : null}
          {revealed && check ? big('Weiter', () => answer(check.result === 'wrong' ? 'again' : 'good'), t.primary) : null}
          {revealed && !check ? (
            <>
              {big('Nochmal', () => answer('again'), badColor, true, 'Nicht gewusst, nochmal')}
              {big('Gewusst', () => answer('good'), okColor)}
              {big('Leicht', () => answer('easy'), okColor, false, 'Leicht gewusst')}
            </>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
