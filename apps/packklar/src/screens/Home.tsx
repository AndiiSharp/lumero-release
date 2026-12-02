import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../appstate';
import { Pkg, sections } from '../model';
import { space, useTheme } from '../theme';
import { Badge, Button, Card, H, Notice, P, styles } from '../ui';
import { fmtDate } from '../format';

function PkgRow({ p, onPress }: { p: Pkg; onPress: () => void }) {
  const t = useTheme();
  const done = p.items.filter((i) => i.packed).length;
  const status = p.status === 'packed' ? 'Gepackt' : p.status === 'packing' ? 'Wird gepackt' : 'Offen';
  const extra = p.status === 'packed' ? (p.receipt ? 'Beleg abgelegt' : 'noch kein Beleg') : `${done} von ${p.items.length} abgehakt`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.title}. ${status}. ${extra}`}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, borderRadius: 14, padding: space.m, marginBottom: space.s, opacity: pressed ? 0.8 : 1, minHeight: 64 })}
    >
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }} numberOfLines={2}>{p.title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s, marginTop: 6 }}>
        <Badge kind={p.status} label={status} />
        <Text style={{ color: t.muted, fontSize: 14 }}>{extra}{p.ref ? ` · ${p.ref}` : ''}</Text>
      </View>
    </Pressable>
  );
}

export default function Home() {
  const t = useTheme();
  const { state, go } = useApp();
  const { active, open, packed } = sections(state);
  const empty = !state.packages.length;
  return (
    <ScrollView style={styles(t).screen} contentContainerStyle={styles(t).content} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, marginBottom: space.l }} accessible accessibilityRole="header" accessibilityLabel="Lumvero Packklar">
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.onAccent, fontWeight: '900', fontSize: 18 }}>✓</Text>
        </View>
        <Text style={{ color: t.muted, fontSize: 16, fontWeight: '600' }}>Lumvero</Text>
        <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>Packklar</Text>
      </View>

      <Button testID="new-package" label="Paket anlegen" onPress={() => go({ name: 'new' })} />
      <View style={{ height: space.l }} />

      {active ? (
        <>
          <H level={3}>Wird gerade gepackt</H>
          <Card accent>
            <PkgRow p={active} onPress={() => go({ name: 'pkg', id: active.id })} />
            <Button kind="secondary" label="Weiterpacken" onPress={() => go({ name: 'pkg', id: active.id })} />
          </Card>
        </>
      ) : null}

      {open.length ? (
        <>
          <H level={3}>Offen ({open.length})</H>
          {open.map((p) => <PkgRow key={p.id} p={p} onPress={() => go({ name: 'pkg', id: p.id })} />)}
        </>
      ) : null}

      {packed.length ? (
        <>
          <View style={{ height: space.m }} />
          <H level={3}>Gepackt ({packed.length})</H>
          <P muted style={{ marginBottom: space.s, fontSize: 14 }}>Gepackt heißt: von dir fertig gepackt. Nicht: versendet oder zugestellt.</P>
          {packed.map((p) => <PkgRow key={p.id} p={p} onPress={() => go({ name: 'pkg', id: p.id })} />)}
        </>
      ) : null}

      {empty ? (
        <Card>
          <H level={3}>Noch keine Pakete</H>
          <P muted>Leg ein Paket an und trag ein, was hineingehört. Beim Packen hakst du jeden Artikel ab und gleichst das Etikett selbst ab.</P>
        </Card>
      ) : null}

      <View style={{ height: space.xl }} />
      <Button kind="quiet" label="Beispiele ansehen" hint="Zeigt erfundene Beispielpakete, getrennt von deinen Paketen" onPress={() => go({ name: 'examples' })} />
      <View style={{ height: space.s }} />
      <Button kind="quiet" label="Hinweise zu deinen Daten" onPress={() => go({ name: 'info' })} />
      {state.packages.length ? <Text style={{ color: t.muted, fontSize: 13, marginTop: space.l, textAlign: 'center' }}>Zuletzt geändert: {fmtDate(Math.max(...state.packages.map((p) => p.updatedAt)))}</Text> : null}
    </ScrollView>
  );
}

export { Notice };
