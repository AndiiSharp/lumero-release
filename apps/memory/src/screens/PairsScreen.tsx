import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useStored, useTheme } from '../kit';
import { LEVELS, clock, flip, hideMismatch, isValidPairsGame, newPairsGame, pairsFound, totalPairs, updateBest, type Best, type Level, type PairsGame } from './pairsLogic';

export type BestMap = Partial<Record<Level, Best>>;

export function PairsScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [stored, setStored] = useStored<PairsGame | null>('lumero:pairs:game', null);
  const [best, setBest] = useStored<BestMap>('lumero:pairs:best', {});
  const game = isValidPairsGame(stored) ? stored : null;
  const latest = useRef(game);
  latest.current = game;
  const hideTimer = useRef<any>(null);
  const [focused, setFocused] = useState(true);
  const [active, setActive] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => { const s = AppState.addEventListener('change', (st) => setActive(st === 'active')); return () => s.remove(); }, []);

  // timer: only while visible, in foreground, started (first flip) and not won
  const running = !!game && focused && active && !game.won && (game.moves > 0 || game.open.length > 0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => { const g = latest.current; if (g) setStored({ ...g, seconds: g.seconds + 1 }); }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const start = (level: Level) => setStored(newPairsGame(level, Date.now() % 2147483647));
  const tap = (i: number) => {
    if (!game) return;
    if (hideTimer.current) { clearTimeout(hideTimer.current); hideTimer.current = null; }
    const { game: next, mismatch } = flip(game, i);
    if (next === game) return;
    setStored(next);
    if (next.won) setBest((b) => ({ ...b, [next.level]: updateBest(b[next.level], next) }));
    if (mismatch) hideTimer.current = setTimeout(() => { const g = latest.current; if (g) setStored(hideMismatch(g)); hideTimer.current = null; }, 900);
  };
  const quit = () => Alert.alert('Spiel beenden?', 'Der Fortschritt dieses Spiels geht verloren.', [
    { text: 'Weiterspielen', style: 'cancel' }, { text: 'Beenden', style: 'destructive', onPress: () => setStored(null) }]);

  if (!game) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 20 }}>
        <Text style={{ color: t.text, fontSize: 30, fontWeight: '800', marginTop: 8 }} accessibilityRole="header">Paare finden</Text>
        <Text style={{ color: t.muted, fontSize: 16, marginTop: 6, lineHeight: 22 }}>Decke immer zwei Karten auf. Gleiche Bilder bleiben offen. Finde alle Paare mit möglichst wenigen Zügen.</Text>
        {(Object.keys(LEVELS) as Level[]).map((l) => {
          const n = (LEVELS[l].cols * LEVELS[l].rows) / 2;
          const b = best[l];
          return (
            <Pressable key={l} onPress={() => start(l)} accessibilityRole="button" accessibilityLabel={`${l}, ${n} Paare`}
              style={({ pressed }) => ({ backgroundColor: t.card, borderRadius: 16, padding: 18, marginTop: 14, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.75 : 1 })}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{l}</Text>
                <Text style={{ color: t.muted, marginTop: 2 }}>{n} Paare{b?.moves != null ? ` · Bestwert ${b.moves} Züge, ${clock(b.seconds ?? 0)}` : ''}</Text>
              </View>
              <Text style={{ color: t.primary, fontSize: 24 }}>›</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  const { cols } = LEVELS[game.level];
  const gap = 8;
  const size = Math.min(110, (Math.min(width, 520) - 32 - gap * (cols - 1)) / cols);
  const record = best[game.level];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, alignItems: 'center', paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', alignItems: 'center', marginBottom: 14 }}>
        <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '700' }}>{game.level}</Text>
        <Text style={{ color: t.muted, fontSize: 16, marginRight: 16 }} accessibilityLabel={`${game.moves} Züge`}>Züge {game.moves}</Text>
        <Text style={{ color: t.muted, fontSize: 16, marginRight: 16, fontVariant: ['tabular-nums'] }} accessibilityLabel={`Zeit ${clock(game.seconds)}`}>⏱ {clock(game.seconds)}</Text>
        <Pressable onPress={quit} accessibilityRole="button" accessibilityLabel="Spiel beenden" hitSlop={10}><Text style={{ color: t.primary, fontSize: 16, fontWeight: '600' }}>Beenden</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: cols * size + (cols - 1) * gap, gap }}>
        {game.cards.map((c, i) => {
          const up = c.matched || game.open.includes(i);
          return (
            <Pressable key={c.id} onPress={() => tap(i)} disabled={c.matched} accessibilityRole="button"
              accessibilityLabel={`Karte ${i + 1}: ${c.matched ? `${c.sym}, gefunden` : up ? c.sym : 'verdeckt'}`}
              style={{ width: size, height: size * 1.15, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
                backgroundColor: up ? t.card : t.primary, borderWidth: 2, borderColor: c.matched ? t.success : up ? t.primary : t.primary, opacity: c.matched ? 0.55 : 1 }}>
              {up ? <Text style={{ fontSize: size * 0.48 }}>{c.sym}</Text> : <Text style={{ color: t.onPrimary, fontSize: size * 0.3, fontWeight: '800', opacity: 0.6 }}>✦</Text>}
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: t.muted, marginTop: 14 }} accessibilityLiveRegion="polite">{pairsFound(game)} von {totalPairs(game)} Paaren gefunden</Text>
      {game.won ? (
        <View style={{ alignSelf: 'stretch', backgroundColor: t.card, borderRadius: 16, padding: 18, marginTop: 14, borderWidth: 1, borderColor: t.border, alignItems: 'center' }}>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>Alle Paare gefunden 🎉</Text>
          <Text style={{ color: t.muted, marginTop: 6, fontSize: 16 }}>{game.moves} Züge · {clock(game.seconds)}{record && record.moves === game.moves ? ' · Bestwert!' : ''}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Pressable onPress={() => start(game.level)} accessibilityRole="button" style={{ minHeight: 50, paddingHorizontal: 20, borderRadius: 14, backgroundColor: t.primary, justifyContent: 'center' }}>
              <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>Nochmal</Text>
            </Pressable>
            <Pressable onPress={() => setStored(null)} accessibilityRole="button" style={{ minHeight: 50, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1.5, borderColor: t.primary, justifyContent: 'center' }}>
              <Text style={{ color: t.primary, fontWeight: '700', fontSize: 16 }}>Andere Stufe</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}
