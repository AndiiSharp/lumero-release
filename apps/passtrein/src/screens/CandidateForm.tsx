import React, { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useApp } from '../appstate';
import { Candidate, emptyCandidate, isValidLink, upsertCandidate } from '../domain/model';
import { checkFit } from '../domain/fit';
import { parseLength, parsePrice, toInput, formatLength } from '../domain/units';
import { AxisRows, Btn, Card, DimLine, errText, Field, LengthField, Screen, SectionTitle, Toggle, VerdictBadge } from '../ui';
import { convertInputs, PhotoPicker, UnitSwitch, useDraft, useLeaveGuard } from '../forms';
import { deletePhotos } from '../store';

export default function CandidateForm({ spaceId, id }: { spaceId: string; id?: string }) {
  const { data, L, th, unit, lang, commit, back, replace, showToast } = useApp();
  const space = data.spaces.find((s) => s.id === spaceId);
  const existing = id ? data.candidates.find((c) => c.id === id) : undefined;
  const ti = (v: number | null | undefined) => toInput(v, unit, lang);
  const init = () => ({
    name: existing?.name ?? '',
    w: ti(existing?.width), h: ti(existing?.height), d: ti(existing?.depth),
    cl: ti(existing?.clearance.left), cr: ti(existing?.clearance.right), ct: ti(existing?.clearance.top),
    cb: ti(existing?.clearance.back), cf: ti(existing?.clearance.front),
    rotated: existing?.rotated ?? false,
    price: existing?.priceCents != null ? (existing.priceCents / 100).toFixed(2).replace('.', lang === 'de' ? ',' : '.') : '',
    link: existing?.link ?? '', note: existing?.note ?? '', photo: existing?.photo ?? (null as string | null),
    showClear: !!existing && [existing.clearance.left, existing.clearance.right, existing.clearance.top, existing.clearance.back, existing.clearance.front].some((v) => v),
    showExtra: !!existing && (existing.priceCents != null || !!existing.link || !!existing.note || !!existing.photo),
  });
  const [f, setF, clearDraft] = useDraft(`cand:${spaceId}:${id ?? 'new'}`, init);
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

  if (!space) return <Screen title="" onBack={back}><Text style={{ color: th.muted }}>{L.deleted}</Text></Screen>;

  const p = (s: string) => parseLength(s, unit);
  const pc = (s: string) => parseLength(s, unit, { allowZero: true });
  const P = { w: p(f.w), h: p(f.h), d: p(f.d), cl: pc(f.cl), cr: pc(f.cr), ct: pc(f.ct), cb: pc(f.cb), cf: pc(f.cf) };
  const mm = (r: ReturnType<typeof p>) => (r.ok ? r.mm : null);
  const price = parsePrice(f.price);
  const linkOk = isValidLink(f.link);
  const dims = { width: mm(P.w), height: mm(P.h), depth: mm(P.d) };
  const clearance = { left: mm(P.cl), right: mm(P.cr), top: mm(P.ct), back: mm(P.cb), front: mm(P.cf) };
  const result = checkFit(space, dims, clearance, f.rotated);
  const anyInput = dims.width != null || dims.height != null || dims.depth != null;
  const e = (r: ReturnType<typeof p>) => errText(L, r, unit);

  const save = async () => {
    setTried(true);
    const allOk = Object.values(P).every((r) => r.ok) && price.ok && linkOk && f.name.trim();
    if (!allOk) { setSaveErr(L.fixErrors); return; }
    setBusy(true);
    setSaveErr(null);
    const now = Date.now();
    const base = existing ?? emptyCandidate(spaceId, now);
    const c: Candidate = {
      ...base, name: f.name.trim(), ...dims, clearance, rotated: f.rotated,
      priceCents: price.ok ? price.cents : null, link: f.link.trim(), note: f.note, photo: f.photo, updatedAt: now,
    };
    const oldPhoto = existing?.photo && existing.photo !== f.photo ? existing.photo : null;
    try {
      await commit((d) => ({ data: upsertCandidate(d, c), orphanPhotos: oldPhoto ? [oldPhoto] : [] }));
      clearDraft();
      allowLeave();
      showToast(L.saved);
      if (existing) back(); else replace({ name: 'cand', id: c.id });
    } catch {
      setSaveErr(L.saveError);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (v: any) => setF((x) => ({ ...x, [k]: v }));

  return (
    <Screen title={existing ? L.candEdit : L.candNew} onBack={back} testID="cand-form"
      footer={<>
        {saveErr ? <Text style={{ color: th.danger, marginBottom: 8 }} accessibilityLiveRegion="assertive">{saveErr}</Text> : null}
        <Btn label={L.save} onPress={save} busy={busy} testID="save-cand" />
      </>}>
      <Card style={{ paddingVertical: 10 }}>
        <Text style={{ color: th.muted }}>{space.name}</Text>
        <DimLine space={space} />
      </Card>
      <Field label={L.name} value={f.name} onChangeText={set('name')} placeholder={L.candNamePh} maxLength={200}
        error={tried && !f.name.trim() ? L.err_name : null} testID="cand-name" />
      <UnitSwitch onChange={(from, to) => setF((x) => ({ ...x, ...convertInputs({ w: x.w, h: x.h, d: x.d, cl: x.cl, cr: x.cr, ct: x.ct, cb: x.cb, cf: x.cf }, from, to, lang) }))} />
      <LengthField label={L.width} value={f.w} onChangeText={set('w')} error={e(P.w)} onSubmitEditing={() => rH.current?.focus()} testID="cand-w" />
      <LengthField ref={rH} label={L.height} value={f.h} onChangeText={set('h')} error={e(P.h)} onSubmitEditing={() => rD.current?.focus()} testID="cand-h" />
      <LengthField ref={rD} label={L.depth} value={f.d} onChangeText={set('d')} error={e(P.d)} returnKeyType="done" testID="cand-d" />

      <Toggle value={f.showClear} onChange={set('showClear')} label={L.clearance} hint={L.clearanceHint} testID="toggle-clearance" />
      {f.showClear ? (
        <View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <LengthField compact label={L.cl_left} value={f.cl} onChangeText={set('cl')} error={e(P.cl)} testID="cl-left" />
            <LengthField compact label={L.cl_right} value={f.cr} onChangeText={set('cr')} error={e(P.cr)} testID="cl-right" />
            <LengthField compact label={L.cl_top} value={f.ct} onChangeText={set('ct')} error={e(P.ct)} testID="cl-top" />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <LengthField compact label={L.cl_back} value={f.cb} onChangeText={set('cb')} error={e(P.cb)} testID="cl-back" />
            <LengthField compact label={L.cl_front} value={f.cf} onChangeText={set('cf')} error={e(P.cf)} testID="cl-front" />
            <View style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
      <Toggle value={f.rotated} onChange={set('rotated')} label={L.rotate} testID="toggle-rotate"
        hint={dims.width != null || dims.depth != null
          ? `${L.rotateHint} ${f.rotated ? L.rotatedNote(dims.depth != null ? formatLength(dims.depth, unit, lang) : L.unknown, dims.width != null ? formatLength(dims.width, unit, lang) : L.unknown) : ''}`
          : L.rotateHint} />

      {anyInput ? (
        <View testID="live-result">
          <SectionTitle>{L.liveResult}</SectionTitle>
          <Card>
            <VerdictBadge result={result} />
            <AxisRows result={result} itemName={f.name} />
          </Card>
        </View>
      ) : null}

      <Toggle value={f.showExtra} onChange={set('showExtra')} label={L.extras} testID="toggle-extra" />
      {f.showExtra ? (
        <View>
          <Field label={L.price} value={f.price} onChangeText={set('price')} placeholder={L.pricePh} keyboardType="decimal-pad"
            error={price.ok ? null : L.err_price} />
          <Field label={L.link} hint={L.linkHint} value={f.link} onChangeText={set('link')} placeholder={L.linkPh}
            autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={2000} error={linkOk ? null : L.linkInvalid} />
          <Field label={L.note} value={f.note} onChangeText={set('note')} multiline maxLength={5000}
            style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} />
          <PhotoPicker value={f.photo} onChange={(n) => setF((x) => {
            if (x.photo && x.photo !== existing?.photo && x.photo !== n) deletePhotos([x.photo]);
            return { ...x, photo: n };
          })} />
        </View>
      ) : null}
    </Screen>
  );
}
