import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useStored, useTheme } from '../kit';
import { SYMBOLS, findPair, isFree, isValidStones, newStones, remaining, remove, reshuffle, type Stones } from './stonesLogic';

interface StonesStats { played: number; won: number; bestSeconds: number | null }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function StonesScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [stored, setStored, ready] = useStored<Stones | null>('lumero:stones:game', null);
  const [stats, setStats, statsReady] = useStored<StonesStats>('lumero:stones:stats', { played: 0, won: 0, bestSeconds: null });
  const g = isValidStones(stored) ? stored : null;
  const [sel, setSel] = useState<number | null>(null);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [history, setHistory] = useState<Stones[]>([]);
  const [msg, setMsg] = useState('');
  const latest = useRef(g); latest.current = g;
  const counted = useRef(false);
  const [focused, setFocused] = useState(true);
  const [active, setActive] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => { const s = AppState.addEventListener('change', (st) => setActive(st === 'active')); return () => s.remove(); }, []);
  // only deal once the saved game has been loaded – otherwise a running game would be overwritten on every start
  useEffect(() => { if (ready && statsReady && !g) { setStored(newStones(Date.now() % 2147483647)); setStats((s) => ({ ...s, played: s.played + 1 })); } }, [ready, statsReady, !!g]);
  const running = !!g && focused && active && !g.won && g.moves > 0;
  useEffect(() => { if (!running) return; const id = setInterval(() => { const x = latest.current; if (x) setStored({ ...x, seconds: x.seconds + 1 }); }, 1000); return () => clearInterval(id); }, [running]);
  useEffect(() => {
    if (g?.won && !counted.current) { counted.current = true; setStats((s) => ({ ...s, won: s.won + 1, bestSeconds: s.bestSeconds === null ? g.seconds : Math.min(s.bestSeconds, g.seconds) })); }
    if (g && !g.won) counted.current = false;
  }, [g?.won]);
  const stuck = useMemo(() => (g && !g.won ? findPair(g.tiles) === null : false), [g]);

  if (!g) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  const cols = 6;
  const tw = Math.floor((Math.min(width, 520) - 40) / cols);
  const th = Math.round(tw * 1.22);
  const lift = Math.max(3, Math.round(tw * 0.08));
  const order = [...g.tiles].filter((x) => !x.gone).sort((a, b) => a.z - b.z || a.r - b.r || a.c - b.c);

  const tap = (id: number) => {
    setHint(null);
    const tile = g.tiles[id];
    if (!isFree(g.tiles, tile)) { setMsg('Dieser Stein ist blockiert – frei sind Steine ohne Stein darauf und mit freier linker oder rechter Seite.'); return; }
    if (sel === null || sel === id) { setSel(sel === id ? null : id); setMsg(''); return; }
    const n = remove(g, sel, id);
    if (!n) { setSel(id); setMsg('Die beiden passen nicht zusammen.'); return; }
    setHistory((h) => [...h.slice(-60), g]); setStored(n); setSel(null); setMsg('');
  };
  const undo = () => { const p = history[history.length - 1]; if (!p) return; setHistory((h) => h.slice(0, -1)); setStored({ ...p, seconds: g.seconds }); setSel(null); };
  const doHint = () => { const p = findPair(g.tiles); setHint(p); setStored({ ...g, hints: g.hints + 1 }); setMsg(p ? '' : 'Kein freies Paar mehr – mische die übrigen Steine neu.'); };
  const doShuffle = () => { setHistory((h) => [...h.slice(-60), g]); setStored(reshuffle(g, Date.now() % 2147483647)); setSel(null); setHint(null); setMsg('Neu gemischt.'); };
  const restart = () => {
    const go = () => { setHistory([]); setSel(null); setHint(null); setMsg(''); setStored(newStones(Date.now() % 2147483647)); setStats((s) => ({ ...s, played: s.played + 1 })); };
    if (g.won || g.moves === 0) go(); else Alert.alert('Neues Spiel?', 'Das laufende Spiel geht verloren.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Neu', style: 'destructive', onPress: go }]);
  };
  const btn = (label: string, onPress: () => void, a11y: string, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y}
      style={{ flex: 1, minHeight: 46, marginHorizontal: 4, borderRadius: 12, borderWidth: 1.5, borderColor: t.primary, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <Text style={{ color: t.primary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, alignItems: 'center', paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', marginBottom: 14 }}>
        <Text style={{ flex: 1, color: t.text, fontWeight: '700', fontSize: 16 }} accessibilityLabel={`${remaining(g)} Steine übrig`}>{remaining(g)} Steine übrig</Text>
        <Text style={{ color: t.muted, fontVariant: ['tabular-nums'] }}>⏱ {clock(g.seconds)}</Text>
      </View>
      <View style={{ width: cols * tw + lift * 3, height: 6 * th + lift * 3 }}>
        {order.map((x) => {
          const free = isFree(g.tiles, x);
          const isSel = sel === x.id;
          const isHint = !!hint && (hint[0] === x.id || hint[1] === x.id);
          return (
            <Pressable key={x.id} onPress={() => tap(x.id)} accessibilityRole="button"
              accessibilityLabel={`Stein ${SYMBOLS[x.sym]}, Ebene ${x.z + 1}${free ? ', frei' : ', blockiert'}${isSel ? ', ausgewählt' : ''}`}
              style={{ position: 'absolute', left: x.c * tw + lift * (3 - x.z) - lift, top: x.r * th + lift * (3 - x.z) - lift, width: tw - 2, height: th - 2,
                borderRadius: 8, backgroundColor: isSel ? t.primary : isHint ? '#FDE68A' : '#FFFDF7',
                borderWidth: 1.5, borderColor: isSel ? t.primary : '#C9B99A', alignItems: 'center', justifyContent: 'center',
                shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 2, shadowOffset: { width: lift / 2, height: lift / 2 }, elevation: 2 + x.z * 2,
                opacity: free || isSel ? 1 : 0.72 }}>
              <Text style={{ fontSize: tw * 0.5 }}>{SYMBOLS[x.sym]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: t.muted, textAlign: 'center', marginTop: 12, minHeight: 40 }} accessibilityLiveRegion="polite">
        {g.won ? '' : msg || (stuck ? 'Kein freies Paar mehr – tippe auf „Mischen“.' : 'Tippe zwei gleiche freie Steine an.')}
      </Text>
      {g.won ? (
        <View style={{ alignSelf: 'stretch', backgroundColor: t.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: t.border, alignItems: 'center' }}>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>Alle Steine abgeräumt 🎉</Text>
          <Text style={{ color: t.muted, marginTop: 6 }}>{clock(g.seconds)} · {g.moves} Paare{g.shuffles ? ` · ${g.shuffles}× gemischt` : ''}</Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', marginTop: 12 }}>
        {btn('↶ Zurück', undo, 'Rückgängig', history.length === 0 || g.won)}
        {btn('💡 Tipp', doHint, 'Tipp anzeigen', g.won)}
        {btn('🔀 Mischen', doShuffle, 'Übrige Steine neu mischen', g.won)}
        {btn('Neu', restart, 'Neues Spiel')}
      </View>
      <Text style={{ color: t.muted, marginTop: 14, fontSize: 13 }}>Gespielt {stats.played} · Gewonnen {stats.won}{stats.bestSeconds != null ? ` · Bestzeit ${clock(stats.bestSeconds)}` : ''}</Text>
    </ScrollView>
  );
}
