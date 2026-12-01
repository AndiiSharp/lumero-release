import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { FieldDef } from './types';
import { Chip, Label, Row, TextField, Toggle } from './ui';
import { PALETTE, useTheme } from './theme';
import { dayKey, formatDate } from './utils';

/** Renders an input for one FieldDef. */
export function FieldInput({ field, value, onChange }: { field: FieldDef; value: any; onChange: (v: any) => void }) {
  const t = useTheme();
  const label = field.label + (field.required ? ' *' : '');
  switch (field.type) {
    case 'multiline':
      return <TextField label={label} value={value ?? ''} onChangeText={onChange} placeholder={field.placeholder} multiline />;
    case 'number':
      return (
        <TextField
          label={label}
          value={value == null ? '' : String(value)}
          onChangeText={(s) => onChange(s === '' ? undefined : Number(s.replace(',', '.')))}
          keyboardType="numeric"
          placeholder={field.placeholder}
        />
      );
    case 'boolean':
      return <Toggle label={field.label} value={!!value} onChange={onChange} />;
    case 'date':
      return (
        <View>
          <TextField label={label + ' (JJJJ-MM-TT)'} value={value ?? ''} onChangeText={onChange} placeholder={dayKey()} />
          <Row style={{ marginTop: -8, marginBottom: 12 }}>
            <Chip label="Heute" onPress={() => onChange(dayKey())} />
          </Row>
        </View>
      );
    case 'select':
      return (
        <View style={{ marginBottom: 12 }}>
          <Label muted>{label}</Label>
          <Row style={{ flexWrap: 'wrap', gap: 0, marginTop: 6 }}>
            {(field.options ?? []).map((o) => (
              <Chip key={o} label={o} active={value === o} onPress={() => onChange(o)} />
            ))}
          </Row>
        </View>
      );
    case 'tags':
      return (
        <TextField
          label={label + ' (mit Komma trennen)'}
          value={Array.isArray(value) ? value.join(', ') : ''}
          onChangeText={(s) => onChange(s.split(',').map((x) => x.trim()).filter(Boolean))}
          placeholder={field.placeholder}
        />
      );
    case 'color':
      return (
        <View style={{ marginBottom: 12 }}>
          <Label muted>{label}</Label>
          <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
            {PALETTE.map((c) => (
              <Pressable key={c} onPress={() => onChange(c)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c, borderWidth: value === c ? 3 : 0, borderColor: t.text }} />
            ))}
          </Row>
        </View>
      );
    default:
      return <TextField label={label} value={value ?? ''} onChangeText={onChange} placeholder={field.placeholder} />;
  }
}

/** Human readable value for lists and detail screens. */
export function formatValue(field: FieldDef, value: any): string {
  if (value == null || value === '') return '–';
  switch (field.type) {
    case 'boolean':
      return value ? 'Ja' : 'Nein';
    case 'date':
      return formatDate(value);
    case 'tags':
      return Array.isArray(value) ? value.join(', ') : String(value);
    default:
      return String(value);
  }
}

export function ColorDot({ color }: { color?: string }) {
  if (!color) return null;
  return <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />;
}

export function FieldValue({ field, value }: { field: FieldDef; value: any }) {
  const t = useTheme();
  if (field.type === 'color') return <ColorDot color={value} />;
  return <Text style={{ color: t.text, fontSize: t.font.body }}>{formatValue(field, value)}</Text>;
}

export function validate(fields: FieldDef[], data: Record<string, unknown>): string | null {
  for (const f of fields) {
    const v = data[f.key];
    if (f.required && (v == null || v === '' || (Array.isArray(v) && !v.length))) return `"${f.label}" fehlt.`;
    if (f.type === 'number' && v != null && Number.isNaN(v as number)) return `"${f.label}" ist keine Zahl.`;
    if (f.type === 'date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return `"${f.label}" bitte als JJJJ-MM-TT.`;
  }
  return null;
}
