import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../kit';

/** 9x9 board: thick 3x3 box lines, peer + same-digit highlighting, notes, rule conflicts in red. */
export function Board({ size, puzzle, values, notes, selected, conflicts, onPress }: {
  size: number; puzzle: number[]; values: number[]; notes: number[]; selected: number | null;
  conflicts: Set<number>; onPress: (i: number) => void;
}) {
  const t = useTheme();
  const cell = Math.floor((size - 8) / 9);
  const selVal = selected !== null ? values[selected] : 0;
  const sr = selected !== null ? Math.floor(selected / 9) : -1;
  const sc = selected !== null ? selected % 9 : -1;
  const sb = selected !== null ? Math.floor(sr / 3) * 3 + Math.floor(sc / 3) : -1;
  const peerBg = t.dark ? '#1F2A44' : '#E6E8FA';
  const sameBg = t.dark ? '#33407A' : '#C9CDF7';

  const renderCell = (i: number) => {
    const r = Math.floor(i / 9), c = i % 9, b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
    const v = values[i];
    const given = puzzle[i] !== 0;
    const isSel = i === selected;
    const bad = conflicts.has(i);
    let bg = t.card;
    if (selected !== null && (r === sr || c === sc || b === sb)) bg = peerBg;
    if (selVal && v === selVal) bg = sameBg;
    if (isSel) bg = t.primary;
    // Own entries: accent colour; in dark mode a light tint, because indigo on near-black is too weak (C18).
    const userFg = t.dark ? '#A5B4FC' : t.primary;
    const fg = isSel ? t.onPrimary : bad ? (t.dark ? '#FF8A80' : t.danger) : given ? t.text : userFg;
    const label = `Zeile ${r + 1}, Spalte ${c + 1}: ${v ? v + (given ? ', vorgegeben' : '') : 'leer'}${bad ? ', Konflikt' : ''}`;
    return (
      <Pressable
        key={i}
        onPress={() => onPress(i)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: isSel }}
        style={{
          width: cell, height: cell, alignItems: 'center', justifyContent: 'center', backgroundColor: bg,
          borderRightWidth: c % 3 === 2 ? 0 : 0.5, borderBottomWidth: r % 3 === 2 ? 0 : 0.5, borderColor: t.border,
        }}
      >
        {v ? (
          <Text style={{ color: fg, fontSize: cell * 0.56, fontWeight: given ? '700' : '500', textDecorationLine: bad && !isSel ? 'underline' : 'none' }}>{v}</Text>
        ) : notes[i] ? (
          <View style={{ width: cell - 4, height: cell - 4, flexDirection: 'row', flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <Text key={d} style={{ width: (cell - 4) / 3, height: (cell - 4) / 3, textAlign: 'center', fontSize: cell * 0.22, lineHeight: (cell - 4) / 3, color: isSel ? t.onPrimary : t.muted }}>
                {notes[i] & (1 << (d - 1)) ? d : ''}
              </Text>
            ))}
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={{ alignSelf: 'center', borderWidth: 2, borderColor: t.text, borderRadius: 6, overflow: 'hidden', backgroundColor: t.text }}>
      {[0, 1, 2].map((br) => (
        <View key={br} style={{ flexDirection: 'row', marginTop: br ? 2 : 0 }}>
          {[0, 1, 2].map((bc) => (
            <View key={bc} style={{ marginLeft: bc ? 2 : 0, backgroundColor: t.border }}>
              {[0, 1, 2].map((r) => (
                <View key={r} style={{ flexDirection: 'row' }}>
                  {[0, 1, 2].map((c) => renderCell((br * 3 + r) * 9 + bc * 3 + c))}
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
