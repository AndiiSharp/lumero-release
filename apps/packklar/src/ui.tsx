import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { MIN_TOUCH, radius, space, Theme, useTheme } from './theme';

type BtnKind = 'primary' | 'secondary' | 'quiet' | 'danger';

export function Button({ label, onPress, kind = 'primary', disabled, hint, testID, style }: {
  label: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; hint?: string; testID?: string; style?: ViewStyle;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? (disabled ? t.surface2 : t.accent) : kind === 'secondary' ? t.accentSoft : 'transparent';
  const fg = kind === 'primary' ? (disabled ? t.muted : t.onAccent) : kind === 'danger' ? t.danger : t.accent;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: pressed ? 0.75 : 1, borderColor: kind === 'quiet' || kind === 'danger' ? t.border : bg },
        style,
      ]}
    >
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, accent }: { children: React.ReactNode; style?: ViewStyle; accent?: boolean }) {
  const t = useTheme();
  return <View style={[s.card, { backgroundColor: t.surface, borderColor: accent ? t.accent : t.border, borderWidth: accent ? 2 : 1 }, style]}>{children}</View>;
}

export function H({ children, level = 2 }: { children: React.ReactNode; level?: 1 | 2 | 3 }) {
  const t = useTheme();
  const size = level === 1 ? 26 : level === 2 ? 19 : 16;
  return <Text accessibilityRole="header" style={{ color: t.text, fontSize: size, fontWeight: '700', marginBottom: space.s }}>{children}</Text>;
}

export function P({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: any }) {
  const t = useTheme();
  return <Text style={[{ color: muted ? t.muted : t.text, fontSize: 16, lineHeight: 22 }, style]}>{children}</Text>;
}

/** Status badge: always text + symbol, never colour alone. */
export function Badge({ kind, label }: { kind: 'draft' | 'packing' | 'packed' | 'info' | 'warn'; label: string }) {
  const t = useTheme();
  const map = {
    draft: { bg: t.surface2, fg: t.text, sym: '○' },
    packing: { bg: t.accentSoft, fg: t.accent, sym: '▶' },
    packed: { bg: t.successSoft, fg: t.success, sym: '✓' },
    info: { bg: t.surface2, fg: t.muted, sym: 'ⓘ' },
    warn: { bg: t.warningSoft, fg: t.warning, sym: '!' },
  }[kind];
  return (
    <View style={[s.badge, { backgroundColor: map.bg }]} accessible accessibilityLabel={label}>
      <Text style={{ color: map.fg, fontWeight: '700', fontSize: 14 }}>{map.sym} {label}</Text>
    </View>
  );
}

/** Large checkbox row. The check is only set by an explicit tap. */
export function CheckRow({ label, sub, checked, onToggle, testID, disabled }: {
  label: string; sub?: string; checked: boolean; onToggle: () => void; testID?: string; disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={label}
      accessibilityHint={sub}
      disabled={disabled}
      onPress={onToggle}
      style={({ pressed }) => [s.row, { borderColor: checked ? t.success : t.border, backgroundColor: checked ? t.successSoft : t.surface, opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={[s.box, { borderColor: checked ? t.success : t.muted, backgroundColor: checked ? t.success : 'transparent' }]}>
        {checked ? <Text style={{ color: t.dark ? '#0E1220' : '#FFFFFF', fontWeight: '900', fontSize: 18 }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>{label}</Text>
        <Text style={{ color: checked ? t.success : t.muted, fontSize: 14, marginTop: 2 }}>{checked ? '✓ ' : ''}{sub ?? (checked ? 'eingepackt' : 'noch offen')}</Text>
      </View>
    </Pressable>
  );
}

// Uncontrolled text input: the native field owns the text while typing (a controlled `value` drops or
// reorders characters on iOS when input is fast). External changes of `value` (draft loaded, field cleared)
// are applied by remounting the field with the new initial text, only when they differ from what the
// field itself reported. `defaultValue` must stay constant per mount: RN sends it to the native field as
// `text` on every render, which moves the cursor while typing.
export function SmoothInput(props: TextInputProps) {
  const { value, onChangeText, defaultValue: _ignored, ...rest } = props;
  const [mount, setMount] = React.useState(() => ({ key: 0, initial: value ?? '' }));
  const last = React.useRef(value ?? ''); // what the native field currently shows
  const echoes = React.useRef<string[]>([]); // values the field reported that the parent may still echo back
  React.useEffect(() => {
    const v = value ?? '';
    const i = echoes.current.lastIndexOf(v);
    if (i >= 0) { echoes.current = echoes.current.slice(i + 1); return; } // our own (possibly stale) value: never write it back
    if (v !== last.current) { last.current = v; echoes.current = []; setMount((m) => ({ key: m.key + 1, initial: v })); }
  }, [value]);
  return <TextInput key={mount.key} defaultValue={mount.initial} onChangeText={(x) => {
    last.current = x; echoes.current.push(x); if (echoes.current.length > 200) echoes.current.shift(); onChangeText?.(x);
  }} {...rest} />;
}

export function Field(props: TextInputProps & { label: string; note?: string }) {
  const t = useTheme();
  const { label, note, style, ...rest } = props;
  return (
    <View style={{ marginBottom: space.m }}>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: '600', marginBottom: 4 }}>{label}</Text>
      <SmoothInput
        accessibilityLabel={label}
        placeholderTextColor={t.muted}
        style={[s.input, { color: t.text, borderColor: t.border, backgroundColor: t.surface }, style]}
        {...rest}
      />
      {note ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 4 }}>{note}</Text> : null}
    </View>
  );
}

export function Notice({ kind = 'info', title, children, onClose }: { kind?: 'info' | 'warn' | 'error' | 'ok'; title: string; children?: React.ReactNode; onClose?: () => void }) {
  const t = useTheme();
  const c = kind === 'error' ? { bg: t.warningSoft, fg: t.danger, sym: '⚠' } : kind === 'warn' ? { bg: t.warningSoft, fg: t.warning, sym: '!' } : kind === 'ok' ? { bg: t.successSoft, fg: t.success, sym: '✓' } : { bg: t.surface2, fg: t.text, sym: 'ⓘ' };
  return (
    <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: c.bg, borderColor: c.fg }]}>
      <Text style={{ color: c.fg, fontWeight: '700', fontSize: 15 }}>{c.sym} {title}</Text>
      {children ? <Text style={{ color: t.text, fontSize: 15, marginTop: 4, lineHeight: 21 }}>{children}</Text> : null}
      {onClose ? <Button kind="quiet" label="Verstanden" onPress={onClose} style={{ marginTop: space.s, alignSelf: 'flex-start' }} /> : null}
    </View>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border, marginVertical: space.m }} />;
}

export const styles = (t: Theme) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  content: { padding: space.l, paddingBottom: 48 },
});

const s = StyleSheet.create({
  btn: { minHeight: MIN_TOUCH, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  btnText: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  card: { borderRadius: radius.l, padding: space.l, marginBottom: space.m },
  badge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, borderWidth: 1.5, borderRadius: radius.m, padding: space.m, marginBottom: space.s, gap: space.m },
  box: { width: 30, height: 30, borderRadius: 8, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: MIN_TOUCH, borderWidth: 1.5, borderRadius: radius.s, paddingHorizontal: space.m, fontSize: 17 },
  notice: { borderRadius: radius.m, borderWidth: 1.5, padding: space.m, marginBottom: space.m },
});
