import React from 'react';
import { Text } from 'react-native';
import Constants from 'expo-constants';
import { useApp } from '../appstate';
import { Card, Screen, SectionTitle, Segmented } from '../ui';

export default function Settings() {
  const { data, L, th, back, commit } = useApp();
  const st = data.settings;
  const save = (patch: Partial<typeof st>) => commit((d) => ({ ...d, settings: { ...d.settings, ...patch } })).catch(() => {});
  return (
    <Screen title={L.settings} onBack={back} testID="settings">
      <SectionTitle>{L.unit}</SectionTitle>
      <Segmented label={L.unit} value={st.unit} options={[{ value: 'cm', label: 'cm' }, { value: 'mm', label: 'mm' }]} onChange={(unit) => save({ unit })} />
      <SectionTitle>{L.language}</SectionTitle>
      <Segmented label={L.language} value={st.lang}
        options={[{ value: 'system', label: L.langSystem }, { value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }]}
        onChange={(lang) => save({ lang })} />
      <SectionTitle>{L.about}</SectionTitle>
      <Card>
        <Text style={{ color: th.text, lineHeight: 22 }}>{L.aboutBody}</Text>
        <Text style={{ color: th.text, marginTop: 10 }}>{L.freeNote}</Text>
        <Text style={{ color: th.muted, marginTop: 10 }}>{L.version} {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </Card>
      <Text style={{ color: th.muted }}>{L.disclaimer}</Text>
    </Screen>
  );
}
