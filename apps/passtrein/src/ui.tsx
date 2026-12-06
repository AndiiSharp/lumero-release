import React, { forwardRef, useEffect, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  TextInputProps, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from './appstate';
import { FitResult, Dims } from './domain/fit';
import { axisExplanation, headline } from './domain/explain';
import { formatLength, ParseError, ParseResult } from './domain/units';
import { photoExists, photoUri } from './store';

export function Screen(props: {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  testID?: string;
}) {
  const { th, L, toast } = useApp();
  const ins = useSafeAreaInsets();
  const body = (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      testID={props.testID}
    >
      {props.children}
    </ScrollView>
  );
  return (
    <View style={{ flex: 1, backgroundColor: th.bg, paddingTop: ins.top }}>
      <View style={[st.header, { borderBottomColor: th.border }]}>
        {props.onBack ? (
          <Pressable onPress={props.onBack} accessibilityRole="button" accessibilityLabel={L.back} hitSlop={12} style={st.backBtn}>
            <Text style={{ color: th.primary, fontSize: 28, lineHeight: 30 }}>‹</Text>
          </Pressable>
        ) : null}
        <Text style={[st.headerTitle, { color: th.text }]} numberOfLines={1} accessibilityRole="header">
          {props.title}
        </Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>{props.right}</View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {body}
        {props.footer ? (
          <View style={[st.footer, { backgroundColor: th.surface, borderTopColor: th.border, paddingBottom: 10 + ins.bottom }]}>{props.footer}</View>
        ) : (
          <View style={{ height: ins.bottom }} />
        )}
      </KeyboardAvoidingView>
      {toast ? (
        <View pointerEvents="none" style={[st.toast, { bottom: 90 + ins.bottom, backgroundColor: th.text }]} accessibilityLiveRegion="polite">
          <Text style={{ color: th.bg, fontWeight: '600' }}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function Btn(props: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
  testID?: string;
  small?: boolean;
}) {
  const { th } = useApp();
  const kind = props.kind ?? 'primary';
  const bg = kind === 'primary' ? th.primary : kind === 'danger' ? th.surface : kind === 'ghost' ? 'transparent' : th.surface2;
  const fg = kind === 'primary' ? th.onPrimary : kind === 'danger' ? th.danger : th.primary;
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled || props.busy}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !!(props.disabled || props.busy), busy: !!props.busy }}
      testID={props.testID}
      style={({ pressed }) => [
        st.btn,
        props.small && { minHeight: 40, paddingHorizontal: 12 },
        { backgroundColor: bg, opacity: props.disabled ? 0.5 : pressed ? 0.8 : 1 },
        kind === 'danger' && { borderWidth: 1, borderColor: th.danger },
        props.style,
      ]}
    >
      {props.busy ? <ActivityIndicator color={fg} /> : <Text style={[st.btnText, { color: fg }]}>{props.label}</Text>}
    </Pressable>
  );
}

export function Card(props: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; label?: string; testID?: string }) {
  const { th } = useApp();
  const s = [st.card, { backgroundColor: th.surface, borderColor: th.border }, props.style];
  if (!props.onPress) return <View style={s}>{props.children}</View>;
  return (
    <Pressable onPress={props.onPress} accessibilityRole="button" accessibilityLabel={props.label} testID={props.testID}
      style={({ pressed }) => [...s, pressed && { opacity: 0.85 }]}>
      {props.children}
    </Pressable>
  );
}

export function Label(props: { children: React.ReactNode; hint?: string }) {
  const { th } = useApp();
  return (
    <Text style={[st.label, { color: th.text }]}>
      {props.children}
      {props.hint ? <Text style={{ color: th.muted, fontWeight: '400' }}>{`  ${props.hint}`}</Text> : null}
    </Text>
  );
}

export const Field = forwardRef<TextInput, TextInputProps & { label: string; hint?: string; error?: string | null }>(
  function Field({ label, hint, error, style, ...rest }, ref) {
    const { th } = useApp();
    return (
      <View style={{ marginBottom: 14 }}>
        <Label hint={hint}>{label}</Label>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={th.muted}
          style={[st.input, { color: th.text, backgroundColor: th.surface, borderColor: error ? th.danger : th.border }, style]}
          {...rest}
        />
        {error ? <Text style={{ color: th.danger, marginTop: 4 }} accessibilityLiveRegion="polite">{error}</Text> : null}
      </View>
    );
  },
);

/** Zahlenfeld mit sichtbarer Einheit. */
export const LengthField = forwardRef<TextInput, {
  label: string; hint?: string; value: string; onChangeText: (s: string) => void; error?: string | null;
  onSubmitEditing?: () => void; returnKeyType?: 'next' | 'done'; testID?: string; compact?: boolean;
}>(function LengthField(p, ref) {
  const { th, unit } = useApp();
  return (
    <View style={{ marginBottom: p.compact ? 8 : 14, flex: p.compact ? 1 : undefined }}>
      <Label hint={p.hint}>{p.label}</Label>
      <View style={[st.input, st.lenWrap, { backgroundColor: th.surface, borderColor: p.error ? th.danger : th.border }]}>
        <TextInput
          ref={ref}
          testID={p.testID}
          value={p.value}
          onChangeText={p.onChangeText}
          keyboardType="decimal-pad"
          inputMode="decimal"
          returnKeyType={p.returnKeyType ?? 'next'}
          blurOnSubmit={p.returnKeyType === 'done'}
          onSubmitEditing={p.onSubmitEditing}
          accessibilityLabel={`${p.label} ${unit}`}
          placeholder="–"
          placeholderTextColor={th.muted}
          style={{ flex: 1, color: th.text, fontSize: 20, paddingVertical: 0, minHeight: 44 }}
          maxLength={9}
        />
        <Text style={{ color: th.muted, fontSize: 17, marginLeft: 6 }} importantForAccessibility="no">{unit}</Text>
      </View>
      {p.error ? <Text style={{ color: th.danger, marginTop: 4 }}>{p.error}</Text> : null}
    </View>
  );
});

export function errText(L: any, r: ParseResult, unit: string): string | null {
  if (r.ok) return null;
  const e = (r as { error: ParseError }).error;
  if (e === 'decimals') return unit === 'mm' ? L.err_decimals_mm : L.err_decimals_cm;
  return L['err_' + e];
}

export function Segmented<V extends string>(p: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; label: string }) {
  const { th } = useApp();
  return (
    <View style={[st.seg, { backgroundColor: th.surface2 }]} accessibilityRole="radiogroup" accessibilityLabel={p.label}>
      {p.options.map((o) => {
        const on = o.value === p.value;
        return (
          <Pressable key={o.value} onPress={() => p.onChange(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={o.label} style={[st.segItem, on && { backgroundColor: th.surface }]}>
            <Text style={{ color: on ? th.text : th.muted, fontWeight: on ? '700' : '500' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle(p: { value: boolean; onChange: (v: boolean) => void; label: string; hint?: string; testID?: string }) {
  const { th } = useApp();
  return (
    <Pressable onPress={() => p.onChange(!p.value)} accessibilityRole="switch" accessibilityState={{ checked: p.value }}
      accessibilityLabel={p.label} testID={p.testID} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 }}>
      <View style={[st.check, { borderColor: p.value ? th.primary : th.border, backgroundColor: p.value ? th.primary : 'transparent' }]}>
        {p.value ? <Text style={{ color: th.onPrimary, fontWeight: '900' }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: th.text, fontSize: 16 }}>{p.label}</Text>
        {p.hint ? <Text style={{ color: th.muted, marginTop: 2 }}>{p.hint}</Text> : null}
      </View>
    </Pressable>
  );
}

export function VerdictBadge({ result, compact }: { result: FitResult; compact?: boolean }) {
  const { th, unit, lang } = useApp();
  const v = th.verdict[result.verdict];
  const h = headline(result, unit, lang);
  return (
    <View style={[st.badge, { backgroundColor: v.bg }]} accessible accessibilityLabel={`${h.verdictLabel}. ${h.title === h.verdictLabel ? '' : h.title + '. '}${h.sub ?? ''}`}>
      <Text style={[st.badgeIcon, { color: v.fg, borderColor: v.fg }]}>{v.icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: v.fg, fontWeight: '800', fontSize: compact ? 16 : 22 }}>{h.title}</Text>
        {h.title !== h.verdictLabel ? <Text style={{ color: v.fg, fontWeight: '600' }}>{h.verdictLabel}</Text> : null}
        {h.sub && !compact ? <Text style={{ color: v.fg, marginTop: 2 }}>{h.sub}</Text> : null}
        {h.sub && compact ? <Text style={{ color: v.fg }} numberOfLines={2}>{h.sub}</Text> : null}
      </View>
    </View>
  );
}

export function AxisRows({ result, itemName }: { result: FitResult; itemName: string }) {
  const { th, unit, lang, L } = useApp();
  return (
    <View style={{ marginTop: 10 }}>
      {result.axes.map((a) => {
        const ex = axisExplanation(a, itemName, unit, lang);
        const color = a.status === 'over' ? th.verdict.too_big.fg : a.status === 'exact' ? th.verdict.no_margin.fg : a.status === 'unknown' ? th.verdict.incomplete.fg : th.verdict.fits.fg;
        const icon = a.status === 'over' ? '✕' : a.status === 'exact' ? '=' : a.status === 'unknown' ? '?' : '✓';
        return (
          <View key={a.axis} style={[st.axisRow, { borderTopColor: th.border }]} accessible accessibilityLabel={`${L.axisName[a.axis]}: ${ex.outcome}. ${ex.calc}`}>
            <Text style={{ color, fontWeight: '900', width: 22, fontSize: 16 }}>{icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: th.text, fontWeight: '700' }}>
                {L.axisName[a.axis]}: <Text style={{ color }}>{ex.outcome}</Text>
              </Text>
              {ex.calc ? <Text style={{ color: th.muted, marginTop: 2 }}>{ex.calc}</Text> : null}
            </View>
          </View>
        );
      })}
      <Text style={{ color: th.muted, fontSize: 12, marginTop: 10 }}>{L.disclaimer}</Text>
    </View>
  );
}

/** Maßskizze: Vorderansicht (B×H) und Draufsicht (B×T). Platz als Umriss, Möbel gefüllt, Überstand in Warnfarbe. */
export function Sketch({ space, item, result, size = 130 }: { space: Dims; item?: Dims | null; result?: FitResult | null; size?: number }) {
  const { th, unit, lang, L } = useApp();
  const f = (v: number | null) => (v == null ? L.unknown : formatLength(v, unit, lang));
  const views: { key: string; a: 'width'; b: 'height' | 'depth'; title: string }[] = [
    { key: 'front', a: 'width', b: 'height', title: lang === 'de' ? 'Vorderansicht' : 'Front' },
    { key: 'top', a: 'width', b: 'depth', title: lang === 'de' ? 'Draufsicht' : 'Top' },
  ];
  const req = (ax: 'width' | 'height' | 'depth') => (result ? result.axes.find((x) => x.axis === ax)?.required ?? null : item?.[ax] ?? null);
  return (
    <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center', marginVertical: 8 }}
      accessible accessibilityLabel={L.sketchLabel(f(space.width), f(space.height), f(space.depth))}>
      {views.map((v) => {
        const sw = space[v.a] ?? 0, sh = space[v.b] ?? 0;
        const iw = req(v.a) ?? 0, ih = req(v.b) ?? 0;
        const maxW = Math.max(sw, iw, 1), maxH = Math.max(sh, ih, 1);
        const scale = Math.min((size - 10) / maxW, (size - 10) / maxH);
        const over = (iw > sw && sw > 0) || (ih > sh && sh > 0);
        return (
          <View key={v.key} style={{ alignItems: 'center' }}>
            <Text style={{ color: th.muted, fontSize: 12, marginBottom: 4 }}>{v.title}</Text>
            <View style={{ width: size, height: size, justifyContent: 'flex-end', alignItems: 'flex-start' }}>
              {sw > 0 && sh > 0 ? (
                <View style={{ position: 'absolute', left: 0, bottom: 0, width: sw * scale, height: sh * scale, borderWidth: 2, borderColor: th.line, borderStyle: 'dashed' }} />
              ) : (
                <Text style={{ color: th.muted, position: 'absolute', top: size / 2 - 10, width: size, textAlign: 'center' }}>{L.unknown}</Text>
              )}
              {item && iw > 0 && ih > 0 ? (
                <View style={{ position: 'absolute', left: 0, bottom: 0, width: iw * scale, height: ih * scale, backgroundColor: over ? th.verdict.too_big.bg : th.verdict.fits.bg, borderWidth: 1.5, borderColor: over ? th.verdict.too_big.fg : th.primary, opacity: 0.9 }} />
              ) : null}
            </View>
            <Text style={{ color: th.line, fontSize: 12, marginTop: 4, fontWeight: '700' }}>
              ↔ {f(space[v.a])}  ↕ {f(space[v.b])}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function Photo({ name, height = 180 }: { name: string | null; height?: number }) {
  const { th, L } = useApp();
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    photoExists(name).then((e) => alive && setOk(e));
    return () => { alive = false; };
  }, [name]);
  if (!name) return null;
  if (ok === false)
    return (
      <View style={[st.photoMissing, { borderColor: th.border, height: 60 }]}>
        <Text style={{ color: th.muted }}>{L.photoMissing}</Text>
      </View>
    );
  if (ok === null) return <View style={{ height }} />;
  return (
    <Image source={{ uri: photoUri(name) as string }} onError={() => setOk(false)} accessibilityIgnoresInvertColors
      accessible accessibilityLabel={L.photo} style={{ width: '100%', height, borderRadius: 12, backgroundColor: th.surface2 }} resizeMode="cover" />
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  const { th } = useApp();
  return <Text style={{ color: th.muted, fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 18, marginBottom: 8 }} accessibilityRole="header">{children}</Text>;
}

export function DimLine({ space }: { space: Dims }) {
  const { th, unit, lang, L } = useApp();
  const f = (v: number | null) => (v == null ? L.unknown : formatLength(v, unit, lang).replace(` ${unit}`, ''));
  return (
    <Text style={{ color: th.line, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
      {`${f(space.width)} × ${f(space.height)} × ${f(space.depth)} ${unit}`}
    </Text>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth },
  backBtn: { width: 40, height: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '800' },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  btn: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnText: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 12 },
  label: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  input: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 12, minHeight: 50, fontSize: 17 },
  lenWrap: { flexDirection: 'row', alignItems: 'center' },
  seg: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 8 },
  check: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 12 },
  badgeIcon: { fontSize: 20, fontWeight: '900', width: 34, height: 34, borderRadius: 17, borderWidth: 2, textAlign: 'center', lineHeight: 30 },
  axisRow: { flexDirection: 'row', paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  toast: { position: 'absolute', alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  photoMissing: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
