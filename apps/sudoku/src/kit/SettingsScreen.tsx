import React, { useState } from 'react';
import { Alert, Share, Text } from 'react-native';
import { useConfig } from './context';
import { allKeys, clearAll, loadJSON, saveJSON, useSetting } from './storage';
import { Button, Card, Label, Screen, Segmented, TextField, Title } from './ui';
import { useTheme } from './theme';

/** Built-in settings: theme, JSON backup export/import, reset. */
export function SettingsScreen() {
  const t = useTheme();
  const cfg = useConfig();
  const [mode, setMode] = useSetting<'System' | 'Hell' | 'Dunkel'>('themeMode', 'System');
  const [importText, setImportText] = useState('');

  const exportAll = async () => {
    const keys = await allKeys();
    const data: Record<string, unknown> = {};
    for (const k of keys) data[k] = await loadJSON(k, null);
    await Share.share({ message: JSON.stringify({ app: cfg.name, exportedAt: new Date().toISOString(), data }) });
  };

  // Lumero: validate the whole backup before anything is written; existing data stays untouched on error.
  const importAll = () => {
    let data: Record<string, unknown>;
    let from = '';
    try {
      const parsed = JSON.parse(importText);
      data = (parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed) as Record<string, unknown>;
      from = typeof parsed?.app === 'string' ? parsed.app : '';
      const keys = Object.keys(data ?? {});
      if (!data || Array.isArray(data) || keys.length === 0 || !keys.every((k) => /^(col|setting|seeded|lumero):/.test(k))) throw new Error('shape');
    } catch {
      Alert.alert('Import', 'Das ist keine gültige Sicherung dieser App. Deine Daten wurden nicht verändert.');
      return;
    }
    const apply = () => {
      Object.entries(data).forEach(([k, v]) => saveJSON(k, v));
      setImportText('');
      Alert.alert('Import', `${Object.keys(data).length} Bereiche wiederhergestellt.`);
    };
    Alert.alert('Sicherung einspielen?', `${from ? `Aus „${from}“. ` : ''}Vorhandene Daten in diesen Bereichen werden ersetzt.`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Einspielen', onPress: apply },
    ]);
  };

  const reset = () =>
    Alert.alert('Alles löschen?', 'Alle Daten dieser App werden entfernt.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: () => clearAll() },
    ]);

  return (
    <Screen>
      <Title>Darstellung</Title>
      <Card>
        <Segmented options={['System', 'Hell', 'Dunkel']} value={mode} onChange={(v) => setMode(v as typeof mode)} />
      </Card>
      <Title>Datensicherung</Title>
      <Card>
        <Label muted>Alle Daten bleiben offline auf diesem Gerät. Hier kannst du sie als Text sichern und wiederherstellen.</Label>
        <Button title="Sicherung teilen" onPress={exportAll} style={{ marginTop: 12 }} />
        <TextField label="Sicherung einfügen" value={importText} onChangeText={setImportText} multiline style={{ marginTop: 12 }} />
        <Button title="Wiederherstellen" kind="secondary" onPress={importAll} disabled={!importText.trim()} />
      </Card>
      <Button title="Alle Daten löschen" kind="danger" onPress={reset} />
      <Text style={{ color: t.muted, textAlign: 'center', marginTop: 24 }}>{cfg.name} · offline · ohne Werbung</Text>
    </Screen>
  );
}
