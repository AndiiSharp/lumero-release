import React, { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useApp } from '../appstate';
import { newId, upsertSpace, Space } from '../domain/model';
import { parseLength, toInput } from '../domain/units';
import { Btn, errText, Field, LengthField, Screen, Sketch } from '../ui';
import { convertInputs, PhotoPicker, UnitSwitch, useDraft, useLeaveGuard } from '../forms';
import { deletePhotos } from '../store';

const TEMPLATES = ['tpl_washer', 'tpl_niche', 'tpl_wall', 'tpl_sofa', 'tpl_fridge', 'tpl_bedroom'] as const;

export default function SpaceForm({ id }: { id?: string }) {
  const { data, L, th, unit, lang, commit, back, replace, showToast } = useApp();
  const existing = id ? data.spaces.find((s) => s.id === id) : undefined;
  const init = () => ({
    name: existing?.name ?? '',
    w: toInput(existing?.width, unit, lang),
    h: toInput(existing?.height, unit, lang),
    d: toInput(existing?.depth, unit, lang),
    note: existing?.note ?? '',
    photo: existing?.photo ?? null as string | null,
  });
  const key = `space:${id ?? 'new'}`;
  const [f, setF, clearDraft] = useDraft(key, init);
  const [initial] = useState(() => JSON.stringify(init()));
  const dirty = JSON.stringify(f) !== initial;
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const allowLeave = useLeaveGuard(dirty, () => {
    clearDraft();
    if (f.photo && f.photo !== existing?.photo) deletePhotos([f.photo]);
  });
  const rH = useRef<TextInput>(null), rD = useRef<TextInput>(null);

  const pw = parseLength(f.w, unit), ph = parseLength(f.h, unit), pd = parseLength(f.d, unit);
  const nameErr = tried && !f.name.trim() ? L.err_name : null;
  const dims = { width: pw.ok ? pw.mm : null, height: ph.ok ? ph.mm : null, depth: pd.ok ? pd.mm : null };

  const save = async () => {
    setTried(true);
    if (!f.name.trim() || !pw.ok || !ph.ok || !pd.ok) { setSaveErr(L.fixErrors); return; }
    setBusy(true);
    setSaveErr(null);
    const now = Date.now();
    const s: Space = {
      id: existing?.id ?? newId(now), name: f.name.trim(), ...dims, note: f.note, photo: f.photo,
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    };
    const oldPhoto = existing?.photo && existing.photo !== f.photo ? existing.photo : null;
    try {
      await commit((d) => {
        const nd = upsertSpace(d, s);
        return { data: nd, orphanPhotos: oldPhoto ? [oldPhoto] : [] };
      });
      clearDraft();
      allowLeave();
      showToast(L.saved);
      if (existing) back(); else replace({ name: 'space', id: s.id });
    } catch {
      setSaveErr(L.saveError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={existing ? L.spaceEdit : L.spaceNew} onBack={back} testID="space-form"
      footer={<>
        {saveErr ? <Text style={{ color: th.danger, marginBottom: 8 }} accessibilityLiveRegion="assertive">{saveErr}</Text> : null}
        <Btn label={L.save} onPress={save} busy={busy} testID="save-space" />
      </>}>
      {!existing ? (
        <View style={{ marginBottom: 14 }}>
          <Text style={{ color: th.text, fontWeight: '700', fontSize: 15, marginBottom: 6 }}>{L.templates}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TEMPLATES.map((k) => (
              <Pressable key={k} onPress={() => setF((x) => ({ ...x, name: (L as any)[k] }))} accessibilityRole="button"
                style={{ paddingHorizontal: 12, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: th.border, backgroundColor: f.name === (L as any)[k] ? th.surface2 : th.surface }}>
                <Text style={{ color: th.text }}>{(L as any)[k]}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ color: th.muted, marginTop: 6, fontSize: 13 }}>{L.templateHint}</Text>
        </View>
      ) : null}
      <Field label={L.name} value={f.name} onChangeText={(v) => setF((x) => ({ ...x, name: v }))} placeholder={L.spaceNamePh}
        error={nameErr} maxLength={200} testID="space-name" returnKeyType="next" />
      <UnitSwitch onChange={(from, to) => setF((x) => ({ ...x, ...convertInputs({ w: x.w, h: x.h, d: x.d }, from, to, lang) }))} />
      <LengthField label={L.width} hint={L.widthHint} value={f.w} onChangeText={(v) => setF((x) => ({ ...x, w: v }))}
        error={errText(L, pw, unit)} onSubmitEditing={() => rH.current?.focus()} testID="space-w" />
      <LengthField ref={rH} label={L.height} hint={L.heightHint} value={f.h} onChangeText={(v) => setF((x) => ({ ...x, h: v }))}
        error={errText(L, ph, unit)} onSubmitEditing={() => rD.current?.focus()} testID="space-h" />
      <LengthField ref={rD} label={L.depth} hint={L.depthHint} value={f.d} onChangeText={(v) => setF((x) => ({ ...x, d: v }))}
        error={errText(L, pd, unit)} returnKeyType="done" testID="space-d" />
      <Text style={{ color: th.muted, marginBottom: 8 }}>{L.measureTip}</Text>
      <Sketch space={dims} size={120} />
      <Field label={L.note} value={f.note} onChangeText={(v) => setF((x) => ({ ...x, note: v }))} placeholder={L.notePh}
        multiline maxLength={5000} style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} />
      <PhotoPicker value={f.photo} onChange={(n) => setF((x) => {
        if (x.photo && x.photo !== existing?.photo && x.photo !== n) deletePhotos([x.photo]);
        return { ...x, photo: n };
      })} />
    </Screen>
  );
}
