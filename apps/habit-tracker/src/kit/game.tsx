import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useStored } from './storage';
import { useTheme } from './theme';
import { formatDuration } from './utils';
import { Row, Stat } from './ui';

/** Square board grid. renderCell returns the cell content; onCellPress gets (row, col). */
export function Grid({
  rows,
  cols,
  renderCell,
  onCellPress,
  cellColor,
  maxWidth = 480,
  gap = 2,
}: {
  rows: number;
  cols: number;
  renderCell: (r: number, c: number) => React.ReactNode;
  onCellPress?: (r: number, c: number) => void;
  cellColor?: (r: number, c: number) => string | undefined;
  maxWidth?: number;
  gap?: number;
}) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.floor((Math.min(width - 32, maxWidth) - gap * (cols - 1)) / cols);
  return (
    <View style={{ alignSelf: 'center', gap }}>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {Array.from({ length: cols }, (_, c) => (
            <Pressable
              key={c}
              onPress={onCellPress ? () => onCellPress(r, c) : undefined}
              style={{ width: size, height: size, backgroundColor: cellColor?.(r, c) ?? t.card, borderRadius: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}
            >
              {renderCell(r, c)}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

export function CellText({ children, color, size = 18, bold }: { children: React.ReactNode; color?: string; size?: number; bold?: boolean }) {
  const t = useTheme();
  return <Text style={{ color: color ?? t.text, fontSize: size, fontWeight: bold ? '700' : '400' }}>{children}</Text>;
}

/** Seconds since start; pause with running=false; reset by changing resetKey. */
export function useTimer(running: boolean, resetKey: unknown = 0): number {
  const [sec, setSec] = useState(0);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => setSec(0), [resetKey]);
  useEffect(() => {
    if (!running) return;
    ref.current = setInterval(() => setSec((s) => s + 1), 1000);
    return () => {
      if (ref.current) clearInterval(ref.current);
    };
  }, [running]);
  return sec;
}

export interface GameStats {
  played: number;
  won: number;
  best: number | null; // best score or best time
}

/** Persistent per-game statistics. lowerIsBetter for times/moves. */
export function useGameStats(gameKey: string, lowerIsBetter = true) {
  const [stats, setStats] = useStored<GameStats>('stats:' + gameKey, { played: 0, won: 0, best: null });
  const record = (won: boolean, score?: number) =>
    setStats((s) => {
      let best = s.best;
      if (won && score != null) best = best == null ? score : lowerIsBetter ? Math.min(best, score) : Math.max(best, score);
      return { played: s.played + 1, won: s.won + (won ? 1 : 0), best };
    });
  return { stats, record };
}

export function StatsBar({ stats, timeBased = true, extra }: { stats: GameStats; timeBased?: boolean; extra?: { label: string; value: string | number } }) {
  return (
    <Row style={{ marginBottom: 12 }}>
      <Stat label="Gespielt" value={stats.played} />
      <Stat label="Gewonnen" value={stats.won} />
      <Stat label="Bestwert" value={stats.best == null ? '–' : timeBased ? formatDuration(stats.best) : stats.best} />
      {extra ? <Stat label={extra.label} value={extra.value} /> : null}
    </Row>
  );
}
