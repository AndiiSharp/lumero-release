import React, { useLayoutEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useConfig } from './context';
import { useCollection } from './storage';
import type { EntityDef, Item } from './types';
import { Button, Card, Chip, EmptyState, FAB, Row, Screen, TextField } from './ui';
import { FieldInput, FieldValue, formatValue, validate } from './fields';
import { useTheme } from './theme';
import { formatDate } from './utils';

function sortItems(items: Item[], sortBy = '-updatedAt'): Item[] {
  const desc = sortBy.startsWith('-');
  const key = desc ? sortBy.slice(1) : sortBy;
  return [...items].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    const r = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''), 'de');
    return desc ? -r : r;
  });
}

function useEntity(key?: string): EntityDef {
  const cfg = useConfig();
  const e = cfg.entities.find((x) => x.key === key) ?? cfg.entities[0];
  return e;
}

/** List with search, select-field filter chips and add button. */
export function EntityListScreen({ entityKey }: { entityKey: string }) {
  const t = useTheme();
  const nav = useNavigation<any>();
  const entity = useEntity(entityKey);
  const { items, update } = useCollection(entity.key);
  const [query, setQuery] = useState('');
  const filterField = entity.fields.find((f) => f.type === 'select');
  const [filter, setFilter] = useState<string | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items;
    if (q) list = list.filter((it) => entity.fields.some((f) => formatValue(f, it[f.key]).toLowerCase().includes(q)));
    if (filter && filterField) list = list.filter((it) => it[filterField.key] === filter);
    return sortItems(list, entity.sortBy);
  }, [items, query, filter, entity, filterField]);

  const Extra = entity.ListRowExtra;
  const listFields = entity.fields.filter((f) => f.showInList);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={shown}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{ padding: t.space(2), paddingBottom: 100 }}
        ListHeaderComponent={
          <View>
            <TextField placeholder="Suchen…" value={query} onChangeText={setQuery} />
            {filterField ? (
              <Row style={{ flexWrap: 'wrap', gap: 0, marginTop: -8, marginBottom: 8 }}>
                <Chip label="Alle" active={!filter} onPress={() => setFilter(null)} />
                {(filterField.options ?? []).map((o) => (
                  <Chip key={o} label={o} active={filter === o} onPress={() => setFilter(o)} />
                ))}
              </Row>
            ) : null}
          </View>
        }
        ListEmptyComponent={<EmptyState text={`Noch keine ${entity.title}. Tippe auf +, um anzufangen.`} />}
        renderItem={({ item }) => (
          <Card onPress={() => nav.navigate('Detail', { entityKey: entity.key, id: item.id })}>
            <Row>
              {item.color ? <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: item.color }} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: t.font.body, fontWeight: '600' }} numberOfLines={1}>
                  {String(item[entity.titleField] ?? '(ohne Titel)')}
                </Text>
                {entity.subtitleField ? (
                  <Text style={{ color: t.muted, fontSize: t.font.small }} numberOfLines={2}>
                    {String(item[entity.subtitleField] ?? '')}
                  </Text>
                ) : null}
                <Row style={{ flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                  {listFields.map((f) => (item[f.key] != null && item[f.key] !== '' ? <Text key={f.key} style={{ color: t.muted, fontSize: 12 }}>{f.label}: {formatValue(f, item[f.key])}</Text> : null))}
                </Row>
              </View>
              {Extra ? <Extra item={item} update={(p) => update(item.id, p)} /> : null}
            </Row>
          </Card>
        )}
      />
      <FAB onPress={() => nav.navigate('Form', { entityKey: entity.key })} />
    </View>
  );
}

export function EntityFormScreen() {
  const nav = useNavigation<any>();
  const { entityKey, id } = (useRoute().params ?? {}) as { entityKey?: string; id?: string };
  const entity = useEntity(entityKey);
  const col = useCollection(entity.key);
  const existing = col.get(id);
  const [data, setData] = useState<Record<string, any>>(() => {
    if (existing) return { ...existing };
    const d: Record<string, any> = {};
    entity.fields.forEach((f) => f.defaultValue !== undefined && (d[f.key] = f.defaultValue));
    return d;
  });

  useLayoutEffect(() => nav.setOptions({ title: existing ? `${entity.singular} bearbeiten` : `Neue(r) ${entity.singular}` }), [nav, existing, entity]);

  const save = () => {
    const err = validate(entity.fields, data);
    if (err) return Alert.alert('Bitte prüfen', err);
    if (existing) col.update(existing.id, data);
    else col.add(data);
    nav.goBack();
  };

  return (
    <Screen>
      {entity.fields.map((f) => (
        <FieldInput key={f.key} field={f} value={data[f.key]} onChange={(v) => setData((p) => ({ ...p, [f.key]: v }))} />
      ))}
      <Button title="Speichern" onPress={save} />
    </Screen>
  );
}

export function EntityDetailScreen() {
  const t = useTheme();
  const nav = useNavigation<any>();
  const { entityKey, id } = (useRoute().params ?? {}) as { entityKey?: string; id?: string };
  const entity = useEntity(entityKey);
  const col = useCollection(entity.key);
  const item = col.get(id);

  useLayoutEffect(() => nav.setOptions({ title: item ? String(item[entity.titleField] ?? entity.singular) : entity.singular }), [nav, item, entity]);

  if (!item) return <EmptyState text="Eintrag nicht gefunden." />;
  const Extra = entity.DetailExtra;
  const del = () =>
    Alert.alert('Löschen?', 'Das kann nicht rückgängig gemacht werden.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: () => (col.remove(item.id), nav.goBack()) },
    ]);

  return (
    <Screen>
      {Extra ? <Extra item={item} update={(p) => col.update(item.id, p)} /> : null}
      <Card>
        {entity.fields.map((f) => (
          <View key={f.key} style={{ marginBottom: 12 }}>
            <Text style={{ color: t.muted, fontSize: t.font.small }}>{f.label}</Text>
            <FieldValue field={f} value={item[f.key]} />
          </View>
        ))}
        <Text style={{ color: t.muted, fontSize: 12 }}>Erstellt {formatDate(item.createdAt)} · geändert {formatDate(item.updatedAt)}</Text>
      </Card>
      <Row>
        <Button title="Bearbeiten" onPress={() => nav.navigate('Form', { entityKey: entity.key, id: item.id })} style={{ flex: 1 }} />
        <Button title="Löschen" kind="danger" onPress={del} style={{ flex: 1 }} />
      </Row>
    </Screen>
  );
}
