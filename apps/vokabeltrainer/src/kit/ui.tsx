import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from './theme';

// Forgiving props: the kit also accepts props models commonly guess (title, subtitle, ...).
type Loose = { [extra: string]: any };

export function Screen({ children, scroll = true, style, title }: { children?: React.ReactNode; scroll?: boolean; style?: any; title?: string } & Loose) {
  const t = useTheme();
  const base = [{ flex: 1, backgroundColor: t.bg }, style];
  const head = title ? <Title>{title}</Title> : null;
  if (!scroll) return <View style={[base, { padding: t.space(2) }]}>{head}{children}</View>;
  return (
    <ScrollView style={base} contentContainerStyle={{ padding: t.space(2), paddingBottom: t.space(12) }} keyboardShouldPersistTaps="handled">
      {head}
      {children}
    </ScrollView>
  );
}

export function Title({ children, style }: { children?: React.ReactNode; style?: any } & Loose) {
  const t = useTheme();
  return <Text style={[{ color: t.text, fontSize: t.font.title, fontWeight: '700', marginBottom: t.space(1) }, style]}>{children}</Text>;
}

export function Label({ children, muted, style }: { children?: React.ReactNode; muted?: boolean; style?: any } & Loose) {
  const t = useTheme();
  return <Text style={[{ color: muted ? t.muted : t.text, fontSize: muted ? t.font.small : t.font.body }, style]}>{children}</Text>;
}

export function Card({ children, style, onPress, title, subtitle }: { children?: React.ReactNode; style?: any; onPress?: () => void; title?: string; subtitle?: string } & Loose) {
  const t = useTheme();
  const s = [{ backgroundColor: t.card, borderRadius: t.radius, padding: t.space(2), marginBottom: t.space(1.5), borderWidth: StyleSheet.hairlineWidth, borderColor: t.border }, style];
  const inner = (
    <>
      {title ? <Text style={{ color: t.text, fontSize: t.font.body, fontWeight: '700', marginBottom: 4 }}>{title}</Text> : null}
      {subtitle ? <Text style={{ color: t.muted, fontSize: t.font.small, marginBottom: 6 }}>{subtitle}</Text> : null}
      {children}
    </>
  );
  if (!onPress) return <View style={s}>{inner}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.7 }]}>
      {inner}
    </Pressable>
  );
}

export function Row({ children, style }: { children?: React.ReactNode; style?: any } & Loose) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

/** kind: 'primary' | 'secondary' | 'danger' | 'ghost' (other values fall back sensibly). */
export function Button({ title, onPress, kind = 'primary', variant, disabled, style, children }: { title?: string; onPress?: () => void; kind?: string; variant?: string; disabled?: boolean; style?: any; children?: React.ReactNode } & Loose) {
  const t = useTheme();
  const k = variant ?? kind;
  const bg = k === 'danger' ? t.danger : k === 'secondary' || k === 'outline' ? t.card : k === 'ghost' || k === 'text' || k === 'tertiary' ? 'transparent' : t.primary;
  const fg = bg === t.primary || bg === t.danger ? t.onPrimary : t.primary;
  const label = title ?? (typeof children === 'string' ? children : '');
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        { backgroundColor: bg, paddingVertical: 12, paddingHorizontal: 16, borderRadius: t.radius, alignItems: 'center', borderWidth: k === 'secondary' || k === 'outline' ? 1 : 0, borderColor: t.border, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {label ? <Text style={{ color: fg, fontWeight: '600', fontSize: t.font.body }}>{label}</Text> : children}
    </Pressable>
  );
}

export function TextField({ label, rows, ...props }: TextInputProps & { label?: string; rows?: number } & Loose) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: t.space(2) }}>
      {label ? <Text style={{ color: t.muted, fontSize: t.font.small, marginBottom: 4 }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={t.muted}
        {...props}
        style={[
          { backgroundColor: t.card, color: t.text, borderColor: t.border, borderWidth: 1, borderRadius: t.radius, padding: 12, fontSize: t.font.body, minHeight: props.multiline ? 120 : undefined, textAlignVertical: props.multiline ? 'top' : 'center' },
          props.style,
        ]}
      />
    </View>
  );
}

export function Toggle({ label, value, onChange, onValueChange }: { label?: string; value?: boolean; onChange?: (v: boolean) => void; onValueChange?: (v: boolean) => void } & Loose) {
  const t = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: t.space(2) }}>
      <Label>{label}</Label>
      <Switch value={!!value} onValueChange={onChange ?? onValueChange} trackColor={{ true: t.primary, false: t.border }} />
    </Row>
  );
}

export function Chip({ label, active, selected, onPress, color }: { label?: string; active?: boolean; selected?: boolean; onPress?: () => void; color?: string } & Loose) {
  const t = useTheme();
  const c = color ?? t.primary;
  active = active ?? selected;
  return (
    <Pressable onPress={onPress} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: active ? c : t.border, backgroundColor: active ? c : 'transparent', marginRight: 6, marginBottom: 6 }}>
      <Text style={{ color: active ? t.onPrimary : t.text, fontSize: t.font.small }}>{label}</Text>
    </Pressable>
  );
}

/** options: strings or {label, value}. */
export function Segmented({ options, value, onChange }: { options: Array<string | { label: string; value: string }>; value?: string; onChange?: (v: string) => void } & Loose) {
  return (
    <Row style={{ flexWrap: 'wrap', gap: 0, marginBottom: 8 }}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return <Chip key={v} label={l} active={v === value} onPress={() => onChange?.(v)} />;
      })}
    </Row>
  );
}

export function EmptyState({ icon = '📭', text, title, description, message }: { icon?: string; text?: string; title?: string; description?: string; message?: string } & Loose) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: t.space(6) }}>
      <Text style={{ fontSize: 48 }}>{icon}</Text>
      {title ? <Text style={{ color: t.text, fontWeight: '700', marginTop: t.space(1) }}>{title}</Text> : null}
      <Text style={{ color: t.muted, marginTop: t.space(1), textAlign: 'center' }}>{text ?? description ?? message ?? ''}</Text>
    </View>
  );
}

export function FAB({ onPress, icon = '+' }: { onPress: () => void; icon?: string } & Loose) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: 24, width: 58, height: 58, borderRadius: 29, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', elevation: 4, opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ color: t.onPrimary, fontSize: 28, lineHeight: 30 }}>{icon}</Text>
    </Pressable>
  );
}

export function Stat({ label, value }: { label: string; value: string | number } & Loose) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', padding: t.space(1) }}>
      <Text style={{ color: t.primary, fontSize: t.font.title, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: t.muted, fontSize: t.font.small }}>{label}</Text>
    </View>
  );
}
