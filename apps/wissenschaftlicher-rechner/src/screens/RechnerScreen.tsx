import React, { useMemo, useState } from 'react';
import { Clipboard, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useCollection, useStored, useTheme } from '../kit';
import { CalcError, evaluate, formatResult, type Angle } from './calcEngine';

interface State { expr: string; ans: number; angle: Angle; shown: string | null }
const START: State = { expr: '', ans: 0, angle: 'DEG', shown: null };

// key label, inserted text, accessibility label
type Key = [string, string, string];
const FN_ROWS: Key[][] = [
  [['sin', 'sin(', 'Sinus'], ['cos', 'cos(', 'Kosinus'], ['tan', 'tan(', 'Tangens'], ['ln', 'ln(', 'natürlicher Logarithmus'], ['log', 'log(', 'Zehnerlogarithmus']],
  [['√', '√(', 'Wurzel'], ['x²', '²', 'Quadrat'], ['xʸ', '^', 'hoch'], ['(', '(', 'Klammer auf'], [')', ')', 'Klammer zu']],
];
const NUM_ROWS: Key[][] = [
  [['7', '7', '7'], ['8', '8', '8'], ['9', '9', '9'], ['÷', '÷', 'geteilt durch'], ['⌫', 'DEL', 'Löschen']],
  [['4', '4', '4'], ['5', '5', '5'], ['6', '6', '6'], ['×', '×', 'mal'], ['AC', 'AC', 'Alles löschen']],
  [['1', '1', '1'], ['2', '2', '2'], ['3', '3', '3'], ['−', '-', 'minus'], ['π', 'π', 'Pi']],
  [['0', '0', '0'], [',', ',', 'Komma'], ['%', '%', 'Prozent'], ['+', '+', 'plus'], ['=', '=', 'ist gleich']],
];

export function RechnerScreen() {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const [st, setSt] = useStored<State>('lumero:rechner:state', START);
  const { add } = useCollection('history');
  const [err, setErr] = useState('');
  const preview = useMemo(() => {
    if (!st.expr) return '';
    try { return formatResult(evaluate(st.expr, st.angle, st.ans)); } catch { return ''; }
  }, [st.expr, st.angle, st.ans]);

  const press = (ins: string) => {
    setErr('');
    if (ins === 'AC') { setSt({ ...st, expr: '', shown: null }); return; }
    if (ins === 'DEL') {
      const m = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|ln\(|log\(|√\(|Ans)$/.exec(st.expr);
      setSt({ ...st, expr: m ? st.expr.slice(0, -m[0].length) : st.expr.slice(0, -1), shown: null });
      return;
    }
    if (ins === '=') {
      if (!st.expr) return;
      try {
        const v = evaluate(st.expr, st.angle, st.ans);
        add({ name: st.expr, expression: st.expr, result: formatResult(v), value: v, angle: st.angle });
        setSt({ ...st, ans: v, shown: formatResult(v), expr: '' });
      } catch (e) { setErr(e instanceof CalcError ? e.message : 'Fehler'); }
      return;
    }
    // after a result, an operator continues with Ans, a digit starts fresh
    const continues = st.shown !== null && /^[+\-×÷^²%!]/.test(ins);
    const base = st.shown !== null ? (continues ? 'Ans' : '') : st.expr;
    setSt({ ...st, expr: base + ins, shown: null });
  };

  const keyH = Math.max(46, Math.min(66, (height - 330) / 7));
  const key = ([label, ins, a11y]: Key, kind: 'fn' | 'num' | 'op' | 'eq') => (
    <Pressable key={label} onPress={() => press(ins)} onLongPress={ins === 'DEL' ? () => press('AC') : undefined} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ flex: 1, height: keyH, margin: 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
        backgroundColor: kind === 'eq' ? t.primary : kind === 'op' ? t.primary + '22' : kind === 'fn' ? t.card : t.card,
        borderWidth: kind === 'num' ? 0 : 1, borderColor: t.border, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: kind === 'eq' ? t.onPrimary : kind === 'op' ? t.primary : t.text, fontSize: kind === 'fn' ? 17 : 24, fontWeight: kind === 'num' ? '500' : '700' }}>{label}</Text>
    </Pressable>
  );
  const kindOf = (l: string) => (l === '=' ? 'eq' : /^[\d,]$/.test(l) ? 'num' : 'op');
  const display = st.shown ?? (st.expr || '0');

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 10 }}>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: 8, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Pressable onPress={() => setSt({ ...st, angle: st.angle === 'DEG' ? 'RAD' : 'DEG' })} accessibilityRole="button" accessibilityLabel={`Winkelmaß ${st.angle === 'DEG' ? 'Grad' : 'Bogenmaß'}, umschalten`}
            style={{ paddingHorizontal: 12, minHeight: 36, borderRadius: 18, borderWidth: 1.5, borderColor: t.primary, justifyContent: 'center' }}>
            <Text style={{ color: t.primary, fontWeight: '700' }}>{st.angle === 'DEG' ? 'DEG' : 'RAD'}</Text>
          </Pressable>
          <Pressable onPress={() => press('Ans')} accessibilityRole="button" accessibilityLabel="Letztes Ergebnis einfügen"
            style={{ marginLeft: 8, paddingHorizontal: 12, minHeight: 36, borderRadius: 18, borderWidth: 1, borderColor: t.border, justifyContent: 'center' }}>
            <Text style={{ color: t.text, fontWeight: '600' }}>Ans</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          {st.shown ? (
            <Pressable onPress={() => Clipboard.setString(st.shown!)} accessibilityRole="button" accessibilityLabel="Ergebnis kopieren" hitSlop={8}>
              <Text style={{ color: t.primary, fontWeight: '600' }}>Kopieren</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={{ color: t.text, fontSize: st.shown ? 44 : 34, fontWeight: st.shown ? '800' : '500', textAlign: 'right' }} numberOfLines={2} adjustsFontSizeToFit
          accessibilityLiveRegion="polite" accessibilityLabel={st.shown ? `Ergebnis ${st.shown}` : `Eingabe ${display}`}>{display.replace(/\./g, ',').replace(/\*/g, '×')}</Text>
        <Text style={{ color: err ? t.danger : t.muted, fontSize: 20, textAlign: 'right', minHeight: 28 }}>{err || (preview && !st.shown ? `= ${preview}` : '')}</Text>
      </View>
      {FN_ROWS.map((row, i) => <View key={`f${i}`} style={{ flexDirection: 'row' }}>{row.map((k) => key(k, 'fn'))}</View>)}
      {NUM_ROWS.map((row, i) => <View key={`n${i}`} style={{ flexDirection: 'row' }}>{row.map((k) => key(k, kindOf(k[0]) as any))}</View>)}
    </View>
  );
}
