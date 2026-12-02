import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useStored, useTheme } from '../kit';
import { N, canPlace, isValidGame, newGame, pieceSize, play, type Game, type Piece } from './blockLogic';

const PALETTE_LIGHT = ['#E2E8F0', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'];
const PALETTE_DARK = ['#2A2F3A', '#F87171', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA', '#F472B6'];

interface Stats { best: number; games: number }

function MiniPiece({ p, cell, color }: { p: Piece; cell: number; color: string }) {
  const { rows, cols } = pieceSize(p);
  const set = new Set(p.cells.map(([r, c]) => r * 10 + c));
  return (
    <View>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {Array.from({ length: cols }, (_, c) => (
            <View key={c} style={{ width: cell, height: cell, margin: 1, borderRadius: 3, backgroundColor: set.has(r * 10 + c) ? color : 'transparent' }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export function BlocksScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const pal = t.dark ? PALETTE_DARK : PALETTE_LIGHT;
  const [stored, setStored, ready] = useStored<Game | null>('lumero:blocks:game', null);
  const [stats, setStats] = useStored<Stats>('lumero:blocks:stats', { best: 0, games: 0 });
  const fallback = useMemo(() => newGame(Date.now() % 2147483647), []); // hooks must not be conditional
  const game: Game = isValidGame(stored) ? stored : fallback;
  const [sel, setSel] = useState<number | null>(null);
  const [flash, setFlash] = useState<Set<number>>(new Set());
  const [msg, setMsg] = useState('');
  const pulse = useRef(new Animated.Value(1)).current;
  const counted = useRef(false);

  useEffect(() => { if (ready && !isValidGame(stored)) setStored(game); }, [ready]);
  useEffect(() => { if (sel !== null && !game.tray[sel]) setSel(null); }, [game.tray, sel]);
  useEffect(() => {
    if (game.over && !counted.current) {
      counted.current = true;
      setStats((s) => ({ best: Math.max(s.best, game.score), games: s.games + 1 }));
    }
    if (!game.over) counted.current = false;
  }, [game.over]);

  const boardSize = Math.min(width - 32, 440);
  const cell = boardSize / N;
  const best = Math.max(stats.best, game.score);

  const tryPlace = (r: number, c: number) => {
    if (sel === null) { setMsg('Wähle zuerst unten ein Teil aus.'); return; }
    const p = game.tray[sel];
    if (!p) return;
    // the tapped cell may be any cell of the piece: try every anchor that covers it, top-left first
    const anchors: [number, number][] = [[r, c], ...p.cells.map(([dr, dc]) => [r - dr, c - dc] as [number, number])];
    const a = anchors.find(([ar, ac]) => canPlace(game.board, p, ar, ac));
    if (!a) { setMsg('Passt hier nicht.'); return; }
    const res = play(game, sel, a[0], a[1]);
    if (!res) return;
    setStored(res.game);
    setSel(null);
    setMsg(res.result.cleared ? (res.result.cleared > 1 ? `${res.result.cleared} Reihen! +${res.result.gained}` : `Reihe frei! +${res.result.gained}`) : '');
    if (res.result.clearedCells.length) {
      setFlash(new Set(res.result.clearedCells));
      pulse.setValue(0.3);
      Animated.timing(pulse, { toValue: 1, duration: 350, useNativeDriver: true }).start(() => setFlash(new Set()));
    }
  };
  const restart = () => {
    const go = () => { setStored(newGame(Date.now() % 2147483647)); setSel(null); setMsg(''); };
    if (game.over || game.score === 0) go();
    else Alert.alert('Neues Spiel?', 'Das laufende Spiel geht verloren.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Neu starten', style: 'destructive', onPress: go }]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, alignItems: 'center', paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', alignItems: 'center', marginBottom: 12 }}>
        <View style={{ flex: 1 }} accessible accessibilityLabel={`Punkte ${game.score}, Rekord ${best}`}>
          <Text style={{ color: t.muted, fontSize: 13 }}>Punkte</Text>
          <Text style={{ color: t.text, fontSize: 30, fontWeight: '800' }}>{game.score}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', marginRight: 14 }}>
          <Text style={{ color: t.muted, fontSize: 13 }}>Rekord</Text>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{best}</Text>
        </View>
        <Pressable onPress={restart} accessibilityRole="button" accessibilityLabel="Neues Spiel" hitSlop={8}
          style={{ paddingHorizontal: 14, minHeight: 44, borderRadius: 22, borderWidth: 1.5, borderColor: t.primary, justifyContent: 'center' }}>
          <Text style={{ color: t.primary, fontWeight: '700' }}>Neu</Text>
        </Pressable>
      </View>

      <View style={{ width: boardSize, height: boardSize, backgroundColor: t.card, borderRadius: 12, padding: 2, borderWidth: 1, borderColor: t.border }}>
        {Array.from({ length: N }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row', flex: 1 }}>
            {Array.from({ length: N }, (_, c) => {
              const i = r * N + c;
              const v = game.board[i];
              const f = flash.has(i);
              return (
                <Pressable key={c} onPress={() => tryPlace(r, c)} accessibilityRole="button"
                  accessibilityLabel={`Zeile ${r + 1}, Spalte ${c + 1}: ${v ? 'belegt' : 'frei'}`}
                  style={{ flex: 1, padding: 1.5 }}>
                  <Animated.View style={{ flex: 1, borderRadius: 5, backgroundColor: f ? t.primary : pal[v], opacity: f ? pulse : 1 }} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={{ color: t.muted, minHeight: 24, marginTop: 10, fontSize: 15, fontWeight: '600' }} accessibilityLiveRegion="polite">
        {game.over ? '' : msg || (sel === null ? 'Teil antippen, dann ein Feld auf dem Brett.' : 'Jetzt auf das Brett tippen.')}
      </Text>

      {game.over ? (
        <View style={{ alignSelf: 'stretch', backgroundColor: t.card, borderRadius: 16, padding: 18, marginTop: 6, borderWidth: 1, borderColor: t.border, alignItems: 'center' }}>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>Kein Teil passt mehr</Text>
          <Text style={{ color: t.muted, marginTop: 6, fontSize: 16 }}>{game.score >= stats.best && game.score > 0 ? `Neuer Rekord: ${game.score} Punkte 🎉` : `${game.score} Punkte · Rekord ${best}`}</Text>
          <Pressable onPress={restart} accessibilityRole="button" style={{ marginTop: 14, minHeight: 52, paddingHorizontal: 28, borderRadius: 14, backgroundColor: t.primary, justifyContent: 'center' }}>
            <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 17 }}>Nochmal spielen</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-around', marginTop: 6 }}>
          {game.tray.map((p, i) => (
            <Pressable key={i} disabled={!p} onPress={() => { setSel(sel === i ? null : i); setMsg(''); }} accessibilityRole="button"
              accessibilityState={{ selected: sel === i, disabled: !p }} accessibilityLabel={p ? `Teil ${i + 1} aus ${p.cells.length} Feldern` : `Teil ${i + 1} gesetzt`}
              style={{ width: (boardSize - 24) / 3, height: (boardSize - 24) / 3, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
                backgroundColor: sel === i ? t.primary + '22' : t.card, borderWidth: 2, borderColor: sel === i ? t.primary : t.border }}>
              {p ? <MiniPiece p={p} cell={Math.min(18, ((boardSize - 24) / 3 - 20) / 5)} color={pal[p.color]} /> : null}
            </Pressable>
          ))}
        </View>
      )}
      <Text style={{ color: t.muted, marginTop: 18, fontSize: 13, textAlign: 'center' }}>Volle Reihen und Spalten verschwinden. Das Spiel endet, wenn keines der drei Teile mehr passt. {stats.games ? `Gespielt: ${stats.games}` : ''}</Text>
    </ScrollView>
  );
}
