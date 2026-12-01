import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useTheme } from '../kit';
import { Board } from './Board';
import { digitCounts, type Difficulty } from './sudokuLogic';
import { useSudokuGame } from './useSudokuGame';

const LEVELS: Difficulty[] = ['Leicht', 'Mittel', 'Schwer'];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function SudokuScreen() {
  const t = useTheme();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const g = useSudokuGame(focused);
  const [sel, setSel] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [busy, setBusy] = useState<Difficulty | null>(null);
  const game = g.game;

  useEffect(() => setSel(null), [game?.id]);

  const start = (d: Difficulty) => {
    const go = () => {
      setBusy(d);
      // Let the "creating" state render before the (short) synchronous generator runs.
      setTimeout(() => { g.newGame(d); setBusy(null); setNoteMode(false); }, 30);
    };
    if (game && !game.solved && game.values.some((v, i) => v !== game.puzzle[i])) {
      Alert.alert('Neues Rätsel?', 'Dein aktuelles Rätsel geht dabei verloren.', [
        { text: 'Weiterspielen', style: 'cancel' },
        { text: 'Neues Rätsel', onPress: go },
      ]);
    } else go();
  };

  if (!g.ready) return <View style={{ flex: 1, backgroundColor: t.bg }} />;

  if (!game || busy) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 48 }}>
        <Text style={{ color: t.text, fontSize: 28, fontWeight: '800' }}>Sudoku</Text>
        <Text style={{ color: t.muted, fontSize: 16, marginTop: 6, marginBottom: 24 }}>Jedes Rätsel hat genau eine Lösung. Wähle, wie knifflig es sein soll.</Text>
        {g.broken ? <Text style={{ color: t.danger, marginBottom: 16 }}>Der letzte Spielstand war beschädigt und wurde nicht geladen.</Text> : null}
        {LEVELS.map((d) => (
          <Pressable key={d} onPress={() => start(d)} disabled={!!busy} accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 64, borderRadius: 16, padding: 16, marginBottom: 12, backgroundColor: pressed ? t.border : t.card, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center' })}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{d}</Text>
              <Text style={{ color: t.muted }}>{g.stats.solved[d]} gelöst{g.stats.best[d] !== null ? ` · Bestzeit ${clock(g.stats.best[d] as number)}` : ''}</Text>
            </View>
            {busy === d ? <ActivityIndicator color={t.primary} /> : <Text style={{ color: t.primary, fontSize: 22 }}>›</Text>}
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  const counts = digitCounts(game.values);
  const size = Math.min(width - 16, 520);
  const canEdit = sel !== null && game.puzzle[sel] === 0 && !game.solved;
  const press = (d: number) => { if (canEdit) g.place(sel as number, d, noteMode); };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ paddingVertical: 12, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 10 }}>
        <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{game.difficulty}</Text>
        <Text accessibilityLabel={`Zeit ${clock(game.elapsed)}`} style={{ color: t.muted, fontSize: 16, fontVariant: ['tabular-nums'] }}>⏱ {clock(game.elapsed)}</Text>
        <Pressable onPress={() => start(game.difficulty)} accessibilityRole="button" hitSlop={10}>
          <Text style={{ color: t.primary, fontWeight: '700' }}>Neu</Text>
        </Pressable>
      </View>
      <Board size={size} puzzle={game.puzzle} values={game.values} notes={game.notes} selected={sel} conflicts={g.conflicts} onPress={setSel} />
      {game.solved ? (
        <View style={{ margin: 16, padding: 20, borderRadius: 16, backgroundColor: t.primary }}>
          <Text style={{ color: t.onPrimary, fontSize: 24, fontWeight: '800' }}>Gelöst! 🎉</Text>
          <Text style={{ color: t.onPrimary, marginTop: 6, fontSize: 16 }}>
            {game.difficulty} in {clock(game.elapsed)}{game.hints ? ` · ${game.hints} Hinweis${game.hints > 1 ? 'e' : ''}` : ' · ohne Hinweise'}
            {g.stats.best[game.difficulty] === game.elapsed ? ' · neue Bestzeit' : ''}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            {LEVELS.map((d) => (
              <Pressable key={d} onPress={() => start(d)} accessibilityRole="button"
                style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: t.onPrimary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: t.primary, fontWeight: '700' }}>{d}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 14, paddingHorizontal: 8 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
              const done = counts[d] >= 9;
              return (
                <Pressable key={d} onPress={() => press(d)} disabled={!canEdit} accessibilityRole="button"
                  accessibilityLabel={`${noteMode ? 'Notiz' : 'Zahl'} ${d}${done ? ', alle neun gesetzt' : ''}`}
                  style={({ pressed }) => ({ flex: 1, maxWidth: 56, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.primary : t.card, borderWidth: 1, borderColor: noteMode ? t.primary : t.border, opacity: !canEdit ? 0.45 : done ? 0.35 : 1 })}>
                  <Text style={{ color: t.text, fontSize: noteMode ? 18 : 24, fontWeight: '700' }}>{d}</Text>
                  <Text style={{ color: t.muted, fontSize: 10 }}>{9 - counts[d] > 0 ? 9 - counts[d] : '✓'}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12, paddingHorizontal: 12 }}>
            <Tool label="↶ Zurück" onPress={g.undo} disabled={game.history.length === 0} />
            <Tool label="⌫ Löschen" onPress={() => sel !== null && g.erase(sel)} disabled={!canEdit} />
            <Tool label={noteMode ? '✎ Notizen an' : '✎ Notizen'} onPress={() => setNoteMode(!noteMode)} active={noteMode} />
            <Tool label="💡 Hinweis" onPress={() => { const i = g.hint(sel); if (i !== null) setSel(i); }} />
          </View>
          <Text style={{ color: t.muted, textAlign: 'center', marginTop: 14, paddingHorizontal: 24 }}>
            {sel === null ? 'Tippe auf ein Feld und dann auf eine Zahl.' : !canEdit ? 'Vorgegebene Zahlen bleiben fest.' : g.conflicts.size ? 'Rot: Diese Zahl kommt in Zeile, Spalte oder Block doppelt vor.' : noteMode ? 'Notizmodus: Zahlen werden klein vorgemerkt.' : ' '}
          </Text>
        </>
      )}
    </ScrollView>
  );
}

function Tool({ label, onPress, disabled, active }: { label: string; onPress: () => void; disabled?: boolean; active?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled, selected: !!active }}
      style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: active ? t.primary : pressed ? t.border : t.card, borderWidth: 1, borderColor: active ? t.primary : t.border, opacity: disabled ? 0.4 : 1 })}>
      <Text style={{ color: active ? t.onPrimary : t.text, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
