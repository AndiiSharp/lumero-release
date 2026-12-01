import React, { useEffect, useRef, useState } from 'react';
import { Clipboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Card, useCollection, useStored, useTheme } from '../kit';
import { UnitPicker } from './UnitPicker';
import { CATEGORIES, convert, errText, findCategory, findUnit, formatNumber, parseNumber } from './units';

export interface ConvState { cat: string; from: string; to: string; input: string }
export const START: ConvState = { cat: 'length', from: 'm', to: 'ft', input: '1' };
const DEFAULT_PAIR: Record<string, [string, string]> = {
  length: ['m', 'ft'], mass: ['kg', 'lb'], temperature: ['c', 'f'], volume: ['l', 'gal'], area: ['m2', 'ft2'],
  speed: ['kmh', 'mph'], time: ['h', 'min'], data: ['GB', 'GiB'], pressure: ['bar', 'psi'], energy: ['kcal', 'kj'],
  power: ['kw', 'ps'], fuel: ['l100', 'mpg'],
};

/** Main tab: category → value → units → result, with swap, copy and "Merken". */
export function ConverterScreen() {
  const t = useTheme();
  const [s, setS] = useStored<ConvState>('lumero:converter', START);
  const { add } = useCollection('conversions');
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [toast, setToast] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const cat = findCategory(s.cat);
  const from = findUnit(cat, s.from);
  const to = findUnit(cat, s.to);
  const value = parseNumber(s.input);
  const res = s.input.trim() === '' ? null : convert(value, from, to);
  const one = convert(1, from, to);
  const shown = res?.ok ? formatNumber(res.value) : '–';

  const flash = (msg: string) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 1600);
  };
  const pickCat = (id: string) => {
    const [a, b] = DEFAULT_PAIR[id] ?? [findCategory(id).units[0].id, findCategory(id).units[1].id];
    setS({ ...s, cat: id, from: a, to: b });
  };
  const swap = () => setS({ ...s, from: s.to, to: s.from, input: res?.ok ? formatNumber(res.value, false) : s.input });
  const copy = () => {
    if (!res?.ok) return;
    Clipboard.setString(formatNumber(res.value, false));
    flash('Ergebnis kopiert');
  };
  const lastSaved = useRef('');
  const save = () => {
    if (!res?.ok) return;
    // A double tap (or tapping again without changes) must not create duplicate entries.
    const key = `${cat.id}|${from.id}|${to.id}|${value}`;
    if (lastSaved.current === key) return flash('Ist schon gemerkt');
    lastSaved.current = key;
    add({ name: `${formatNumber(value)} ${from.short} → ${to.short}`, category: cat.label, catId: cat.id, fromId: from.id, toId: to.id, fromUnit: from.label, toUnit: to.label, value });
    flash('Gemerkt – zu finden unter „Gemerkt“');
  };

  const unitBtn = (which: 'from' | 'to', label: string) => (
    <Pressable
      onPress={() => setPicker(which)}
      accessibilityRole="button"
      accessibilityLabel={`${which === 'from' ? 'Ausgangseinheit' : 'Zieleinheit'}: ${label}. Ändern`}
      style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: pressed ? t.border : t.bg, flexDirection: 'row', alignItems: 'center' })}
    >
      <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>{label}</Text>
      <Text style={{ color: t.muted, fontSize: 14 }}>ändern ▾</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 12, gap: 8 }}>
        {CATEGORIES.map((c) => {
          const on = c.id === cat.id;
          return (
            <Pressable key={c.id} onPress={() => pickCat(c.id)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? t.primary : t.card, borderWidth: 1, borderColor: on ? t.primary : t.border }}>
              <Text style={{ color: on ? t.onPrimary : t.text, fontWeight: on ? '700' : '500' }}>{c.icon} {c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ color: t.muted, fontSize: 13, marginBottom: 6 }}>Wert</Text>
          <TextInput
            value={s.input}
            onChangeText={(v) => setS({ ...s, input: v })}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Wert zum Umrechnen"
            placeholder="z. B. 12,5"
            placeholderTextColor={t.muted}
            selectTextOnFocus
            style={{ fontSize: 32, fontWeight: '700', color: t.text, paddingVertical: 6, borderBottomWidth: 2, borderColor: t.primary, marginBottom: 12, fontVariant: ['tabular-nums'] }}
          />
          {unitBtn('from', from.label)}
          <Pressable onPress={swap} accessibilityRole="button" accessibilityLabel="Einheiten tauschen" hitSlop={8}
            style={({ pressed }) => ({ alignSelf: 'center', marginVertical: 10, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.primary : t.card, borderWidth: 1, borderColor: t.primary })}>
            <Text style={{ fontSize: 22, color: t.primary }}>⇅</Text>
          </Pressable>
          {unitBtn('to', to.label)}
        </Card>
        <Card style={{ borderColor: t.primary, borderWidth: 1.5 }}>
          <Text style={{ color: t.muted, fontSize: 13 }}>Ergebnis</Text>
          <Text selectable accessibilityLiveRegion="polite" style={{ color: res && !res.ok ? t.danger : t.text, fontSize: res && !res.ok ? 16 : 34, fontWeight: '800', marginVertical: 6, fontVariant: ['tabular-nums'] }}>
            {res === null ? 'Gib oben einen Wert ein.' : res.ok ? `${shown} ${to.short}` : errText(res)}
          </Text>
          {one.ok && from.factor !== undefined ? (
            <Text style={{ color: t.muted, fontSize: 13 }}>1 {from.short} = {formatNumber(one.value)} {to.short}</Text>
          ) : (
            <Text style={{ color: t.muted, fontSize: 13 }}>{cat.id === 'temperature' ? 'Temperatur: Umrechnung mit Nullpunkt-Verschiebung' : cat.id === 'fuel' ? 'Verbrauch und Reichweite verhalten sich umgekehrt' : ''}</Text>
          )}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <ActionBtn label="Kopieren" onPress={copy} disabled={!res?.ok} primary />
            <ActionBtn label="Merken" onPress={save} disabled={!res?.ok} />
          </View>
        </Card>
        <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>Rechnet offline. Währungen sind bewusst nicht enthalten, weil sich Kurse täglich ändern.</Text>
      </ScrollView>
      {toast ? (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: 24, alignSelf: 'center', backgroundColor: t.text, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 }}>
          <Text style={{ color: t.bg, fontWeight: '600' }}>{toast}</Text>
        </View>
      ) : null}
      <UnitPicker visible={picker !== null} cat={cat} title={picker === 'from' ? 'Umrechnen von' : 'Umrechnen in'} selected={picker === 'from' ? from.id : to.id}
        onClose={() => setPicker(null)} onPick={(x) => { setS(picker === 'from' ? { ...s, from: x.id } : { ...s, to: x.id }); setPicker(null); }} />
    </View>
  );
}

function ActionBtn({ label, onPress, disabled, primary }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? t.primary : t.card, borderWidth: primary ? 0 : 1, borderColor: t.primary, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 })}>
      <Text style={{ color: primary ? t.onPrimary : t.primary, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}
