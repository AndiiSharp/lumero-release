import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useStored, useTheme } from '../kit';
import { RANKS, SUITS, autoStep, bestTarget, canAutoComplete, deal, drawCards, findHint, isRed, isValidKlondike, move, picked, speak, type Card, type Hint, type Klondike, type Src } from './klondike';

export interface PatienceStats { played: number; won: number; bestSeconds: number | null; bestMoves: number | null }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function CardView({ c, w, h, dim, mark }: { c: Card; w: number; h: number; dim?: boolean; mark?: boolean }) {
  const t = useTheme();
  if (!c.up) return <View style={{ width: w, height: h, borderRadius: 6, backgroundColor: t.primary, borderWidth: mark ? 3 : 1.5, borderColor: mark ? '#F2B544' : '#ffffff55' }} />;
  const color = isRed(c) ? '#C62828' : '#1B1B1F';
  return (
    <View style={{ width: w, height: h, borderRadius: 6, backgroundColor: dim ? '#E8EEF6' : '#FFFFFF', borderWidth: mark ? 3 : 1, borderColor: mark ? '#F2B544' : '#C9CED6', padding: mark ? 0 : 2 }}>
      <Text style={{ color, fontWeight: '800', fontSize: Math.max(11, w * 0.3), lineHeight: Math.max(13, w * 0.34) }} numberOfLines={1}>{RANKS[c.r]}{SUITS[c.s]}</Text>
      <Text style={{ color, fontSize: w * 0.5, textAlign: 'center', marginTop: h * 0.1 }}>{SUITS[c.s]}</Text>
    </View>
  );
}

export function PatienceScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [stored, setStored, ready] = useStored<Klondike | null>('lumero:patience:game', null);
  const [stats, setStats, statsReady] = useStored<PatienceStats>('lumero:patience:stats', { played: 0, won: 0, bestSeconds: null, bestMoves: null });
  const [drawPref, setDrawPref] = useStored<1 | 3>('lumero:patience:draw', 1);
  const [history, setHistory] = useState<Klondike[]>([]);
  const [msg, setMsg] = useState('');
  const g = isValidKlondike(stored) ? stored : null;
  const latest = useRef(g); latest.current = g;
  const counted = useRef(false);
  const [focused, setFocused] = useState(true);
  const [active, setActive] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => { const s = AppState.addEventListener('change', (st) => setActive(st === 'active')); return () => s.remove(); }, []);
  // only deal once the saved game has been loaded – otherwise a running game would be overwritten on every start
  useEffect(() => { if (ready && statsReady && !g) { setStored(deal(Date.now() % 2147483647, drawPref)); setStats((s) => ({ ...s, played: s.played + 1 })); } }, [ready, statsReady, !!g]);
  const running = !!g && focused && active && !g.won && g.moves > 0;
  // Funktionales Update liest den aktuellen Stand aus dem Speicher: der Sekundentakt überschreibt keinen gerade gemachten Zug mehr.
  useEffect(() => { if (!running) return; const id = setInterval(() => { setStored((x) => { if (!isValidKlondike(x) || x.won) return x; const n = { ...x, seconds: x.seconds + 1 }; latest.current = n; return n; }); }, 1000); return () => clearInterval(id); }, [running]);
  const [hint, setHint] = useState<Hint>(null);
  const finishing = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopFinish = () => { if (finishing.current) clearTimeout(finishing.current); finishing.current = null; };
  useEffect(() => stopFinish, []);
  useEffect(() => { if (!focused || !active) stopFinish(); }, [focused, active]);
  useEffect(() => {
    if (g?.won && !counted.current) {
      counted.current = true;
      setStats((s) => ({ ...s, won: s.won + 1, bestSeconds: s.bestSeconds === null ? g.seconds : Math.min(s.bestSeconds, g.seconds), bestMoves: s.bestMoves === null ? g.moves : Math.min(s.bestMoves, g.moves) }));
    }
    if (g && !g.won) counted.current = false;
  }, [g?.won]);

  if (!g) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  const gap = 4;
  const cw = Math.floor((Math.min(width, 560) - 16 - gap * 6) / 7);
  const ch = Math.round(cw * 1.38);
  // Immer vom zuletzt gesetzten Stand ausgehen: schnelle Doppeltipps vor dem Neuzeichnen verlieren keinen Zug.
  const cur = () => latest.current ?? g;
  const commit = (base: Klondike, n: Klondike | null, fail = 'Für diese Karte gibt es gerade keinen Zug.') => {
    if (!n) { setMsg(fail); return; }
    setHistory((h) => [...h.slice(-60), base]);
    latest.current = n;
    setStored(n);
    setHint(null);
    setMsg('');
  };
  const tapSrc = (src: Src) => { if (finishing.current) return; const b = cur(); const d = bestTarget(b, src); commit(b, d ? move(b, src, d) : null); };
  const tapStock = () => { if (finishing.current) return; const b = cur(); commit(b, drawCards(b), ''); };
  const undo = () => {
    stopFinish();
    const prev = history[history.length - 1]; if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    const n = { ...prev, seconds: cur().seconds }; latest.current = n; setStored(n); setHint(null); setMsg('');
  };
  const newGame = () => {
    const go = () => { stopFinish(); setHistory([]); const n = deal(Date.now() % 2147483647, drawPref); latest.current = n; setStored(n); setStats((s) => ({ ...s, played: s.played + 1 })); setHint(null); setMsg(''); };
    if (g.won || g.moves === 0) go();
    else Alert.alert('Neues Spiel?', 'Das laufende Spiel zählt als nicht gewonnen.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Neu geben', style: 'destructive', onPress: go }]);
  };
  const finish = () => {
    if (finishing.current) return; // doppeltes Tippen startet keine zweite Kette
    const start = cur();
    setHistory((h) => [...h.slice(-60), start]);
    setHint(null);
    const step = () => {
      const nx = autoStep(cur());
      if (!nx) { finishing.current = null; return; }
      latest.current = nx; setStored(nx);
      finishing.current = nx.won ? null : setTimeout(step, 70);
    };
    finishing.current = setTimeout(step, 0);
  };
  const showHint = () => {
    const b = cur();
    const h = findHint(b);
    setHint(h);
    if (!h) { setMsg('Keine Züge mehr möglich. Tippe auf „Neu“ für ein neues Spiel.'); return; }
    if (h.kind === 'draw') { setMsg(b.stock.length ? 'Tipp: Karte vom Stapel ziehen.' : 'Tipp: Ablage auf den Stapel zurücklegen.'); return; }
    const c = picked(b, h.src)[0];
    const to = h.dst.kind === 'found' ? 'auf den Ablagestapel' : b.tab[h.dst.i].length ? `auf Spalte ${h.dst.i + 1}` : `in die leere Spalte ${h.dst.i + 1}`;
    setMsg(`Tipp: ${speak(c)} ${to} legen.`);
  };
  const isHintSrc = (src: Src) => !!hint && hint.kind === 'move' && hint.src.kind === src.kind && (src.kind !== 'tab' || (hint.src.kind === 'tab' && hint.src.i === src.i && src.at >= hint.src.at));
  const isHintDstTab = (i: number) => !!hint && hint.kind === 'move' && hint.dst.kind === 'tab' && hint.dst.i === i;
  const isHintDstFound = (i: number) => !!hint && hint.kind === 'move' && hint.dst.kind === 'found' && hint.dst.i === i;
  const slot = (child: React.ReactNode, onPress?: () => void, a11y?: string) => (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={{ width: cw, height: ch, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>{child}</Pressable>
  );
  const btn = (label: string, onPress: () => void, disabled = false, a11y?: string) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? label}
      style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1.5, borderColor: t.primary, justifyContent: 'center', opacity: disabled ? 0.35 : 1, marginLeft: 6 }}>
      <Text style={{ color: t.primary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  const wasteShow = g.waste.slice(-Math.min(g.draw, 3));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 8, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ flex: 1, color: t.muted, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${g.moves} Züge, Zeit ${clock(g.seconds)}`}>Züge {g.moves} · ⏱ {clock(g.seconds)}</Text>
        {btn('Tipp', showHint, g.won, 'Tipp anzeigen')}
        {btn('↶', undo, history.length === 0, 'Rückgängig')}
        {btn('Neu', newGame, false, 'Neues Spiel')}
      </View>

      <View style={{ flexDirection: 'row', gap }}>
        <Pressable onPress={tapStock} accessibilityRole="button" accessibilityLabel={g.stock.length ? `Stapel, ${g.stock.length} Karten, ziehen` : g.waste.length ? 'Stapel leer, Ablage zurücklegen' : 'Stapel leer'}
          style={hint?.kind === 'draw' ? { borderRadius: 8, borderWidth: 3, borderColor: '#F2B544', margin: -3 } : undefined}>
          {g.stock.length ? <CardView c={g.stock[g.stock.length - 1]} w={cw} h={ch} /> : slot(<Text style={{ color: t.muted, fontSize: 20 }}>↻</Text>)}
        </Pressable>
        <View style={{ width: cw * 2 + gap, height: ch, flexDirection: 'row' }}>
          {wasteShow.map((c, i) => {
            const isTop = i === wasteShow.length - 1;
            return (
              <Pressable key={`${c.s}-${c.r}`} disabled={!isTop} onPress={() => tapSrc({ kind: 'waste' })} accessibilityRole="button" accessibilityLabel={isTop ? `Ablage: ${speak(c)}` : undefined}
                style={{ position: 'absolute', left: i * cw * 0.42 }}>
                <CardView c={c} w={cw} h={ch} dim={!isTop} mark={isTop && isHintSrc({ kind: 'waste' })} />
              </Pressable>
            );
          })}
        </View>
        {g.found.map((f, i) => (
          <View key={i}>
            {f.length ? (
              <Pressable onPress={() => tapSrc({ kind: 'found', i })} accessibilityRole="button" accessibilityLabel={`Ablagestapel ${SUITS[i]}: ${speak(f[f.length - 1])}`}>
                <CardView c={f[f.length - 1]} w={cw} h={ch} mark={isHintDstFound(i)} />
              </Pressable>
            ) : slot(<Text style={{ color: isHintDstFound(i) ? '#F2B544' : t.border, fontSize: cw * 0.45 }}>{SUITS[i]}</Text>, undefined, `Ablagestapel ${i + 1}, leer`)}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap, marginTop: 12 }}>
        {g.tab.map((pile, i) => {
          let y = 0;
          const pos = pile.map((c) => { const p = y; y += c.up ? ch * 0.3 : ch * 0.14; return p; });
          return (
            <View key={i} style={{ width: cw, minHeight: ch, height: (pos[pos.length - 1] ?? 0) + ch }}>
              {pile.length === 0 ? slot(isHintDstTab(i) ? <Text style={{ color: '#F2B544', fontSize: cw * 0.4, fontWeight: '800' }}>K</Text> : null, undefined, `Spalte ${i + 1}, leer`) : null}
              {pile.map((c, at) => (
                <Pressable key={`${c.s}-${c.r}`} disabled={!c.up} onPress={() => tapSrc({ kind: 'tab', i, at })}
                  accessibilityRole="button" accessibilityLabel={c.up ? `Spalte ${i + 1}: ${speak(c)}` : undefined} accessibilityElementsHidden={!c.up}
                  style={{ position: 'absolute', top: pos[at] }}>
                  <CardView c={c} w={cw} h={ch} mark={c.up && (isHintSrc({ kind: 'tab', i, at }) || (isHintDstTab(i) && at === pile.length - 1))} />
                </Pressable>
              ))}
            </View>
          );
        })}
      </View>

      <Text style={{ color: t.muted, textAlign: 'center', marginTop: 12, minHeight: 20 }} accessibilityLiveRegion="polite">{msg || 'Karte antippen: Sie springt an die beste passende Stelle.'}</Text>
      {canAutoComplete(g) ? (
        <Pressable onPress={finish} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: 10, minHeight: 50, paddingHorizontal: 24, borderRadius: 14, backgroundColor: t.primary, justifyContent: 'center' }}>
          <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>Automatisch beenden</Text>
        </Pressable>
      ) : null}
      {g.won ? (
        <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 18, marginTop: 14, borderWidth: 1, borderColor: t.border, alignItems: 'center' }}>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>Gewonnen 🎉</Text>
          <Text style={{ color: t.muted, marginTop: 6 }}>{g.moves} Züge · {clock(g.seconds)}</Text>
          <Pressable onPress={newGame} accessibilityRole="button" style={{ marginTop: 12, minHeight: 50, paddingHorizontal: 24, borderRadius: 14, backgroundColor: t.primary, justifyContent: 'center' }}>
            <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>Neues Spiel</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 20 }}>
        <Text style={{ color: t.muted, marginRight: 4 }}>Ab dem nächsten Spiel ziehen:</Text>
        {[1, 3].map((n) => (
          <Pressable key={n} onPress={() => setDrawPref(n as 1 | 3)} accessibilityRole="radio" accessibilityState={{ selected: drawPref === n }} accessibilityLabel={`${n} ${n === 1 ? 'Karte' : 'Karten'} ziehen`}
            style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, marginLeft: 6, justifyContent: 'center', backgroundColor: drawPref === n ? t.primary : t.card, borderWidth: 1, borderColor: drawPref === n ? t.primary : t.border }}>
            <Text style={{ color: drawPref === n ? t.onPrimary : t.text, fontWeight: '600' }}>{n === 1 ? '1 Karte' : '3 Karten'}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: t.muted, textAlign: 'center', marginTop: 10, fontSize: 13 }}>Gespielt {stats.played} · Gewonnen {stats.won}{stats.bestSeconds != null ? ` · Bestzeit ${clock(stats.bestSeconds)}` : ''}</Text>
    </ScrollView>
  );
}
