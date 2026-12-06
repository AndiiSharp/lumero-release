// Maßprüfung: reine Funktionen, keine UI, keine Plattform-APIs. Alle Werte in ganzen mm.

export type Axis = 'width' | 'height' | 'depth';
export const AXES: Axis[] = ['width', 'height', 'depth'];

export interface Dims {
  width: number | null;
  height: number | null;
  depth: number | null;
}

/** Abstandswünsche des Nutzers (z. B. Herstellerangabe). Leer = 0. Keine erfundenen Standardwerte. */
export interface Clearance {
  left: number | null;
  right: number | null;
  top: number | null;
  back: number | null;
  front: number | null;
}

export const NO_CLEARANCE: Clearance = { left: null, right: null, top: null, back: null, front: null };

export type AxisStatus = 'fits' | 'exact' | 'over' | 'unknown';
export type Verdict = 'fits' | 'no_margin' | 'too_big' | 'incomplete';

/** Ab dieser Restluft (inklusive) gilt eine passende Achse als "knapp" – nur Hinweis, kein eigenes Urteil. */
export const TIGHT_MM = 10;

export interface AxisResult {
  axis: Axis;
  available: number | null;
  item: number | null; // Möbelmaß nach evtl. bewusster Drehung
  extra: number; // Summe der Abstände auf dieser Achse
  extraParts: { kind: keyof Clearance; mm: number }[];
  required: number | null; // item + extra
  diff: number | null; // available - required (>0 Luft, <0 fehlt)
  status: AxisStatus;
  tight: boolean;
}

export interface FitResult {
  verdict: Verdict;
  axes: AxisResult[];
  missingAxes: Axis[];
  overAxes: Axis[];
  /** größte fehlende Strecke (positiv) über alle zu großen Achsen */
  worstMissing: number | null;
  /** kleinste Restluft über alle passenden Achsen */
  minMargin: number | null;
  rotated: boolean;
}

const AXIS_CLEARANCE: Record<Axis, (keyof Clearance)[]> = {
  width: ['left', 'right'],
  height: ['top'],
  depth: ['back', 'front'],
};

/** Bewusstes Drehen um 90° (Draufsicht): Breite und Tiefe des Möbels werden getauscht. Nie automatisch. */
export function orientedItem(item: Dims, rotated: boolean): Dims {
  return rotated ? { width: item.depth, height: item.height, depth: item.width } : { ...item };
}

export function checkFit(space: Dims, item: Dims, clearance: Clearance = NO_CLEARANCE, rotated = false): FitResult {
  const it = orientedItem(item, rotated);
  const axes: AxisResult[] = AXES.map((axis) => {
    const parts = AXIS_CLEARANCE[axis]
      .map((kind) => ({ kind, mm: clearance?.[kind] ?? 0 }))
      .filter((p) => p.mm > 0);
    const extra = parts.reduce((s, p) => s + p.mm, 0);
    const available = space[axis];
    const itemMm = it[axis];
    const required = itemMm == null ? null : itemMm + extra;
    let diff: number | null = null;
    let status: AxisStatus = 'unknown';
    if (available != null && required != null) {
      diff = available - required;
      status = diff > 0 ? 'fits' : diff === 0 ? 'exact' : 'over';
    }
    return {
      axis,
      available,
      item: itemMm,
      extra,
      extraParts: parts,
      required,
      diff,
      status,
      tight: status === 'fits' && diff !== null && diff <= TIGHT_MM,
    };
  });
  const missingAxes = axes.filter((a) => a.status === 'unknown').map((a) => a.axis);
  const overAxes = axes.filter((a) => a.status === 'over').map((a) => a.axis);
  let verdict: Verdict;
  // Eine bekannte zu große Achse gewinnt auch bei unvollständigen Angaben.
  if (overAxes.length > 0) verdict = 'too_big';
  else if (missingAxes.length > 0) verdict = 'incomplete';
  else if (axes.some((a) => a.status === 'exact')) verdict = 'no_margin';
  else verdict = 'fits';
  const overs = axes.filter((a) => a.status === 'over').map((a) => -(a.diff as number));
  const margins = axes.filter((a) => a.status === 'fits' || a.status === 'exact').map((a) => a.diff as number);
  return {
    verdict,
    axes,
    missingAxes,
    overAxes,
    worstMissing: overs.length ? Math.max(...overs) : null,
    minMargin: margins.length ? Math.min(...margins) : null,
    rotated,
  };
}

const VERDICT_RANK: Record<Verdict, number> = { fits: 0, no_margin: 1, incomplete: 2, too_big: 3 };

/** Vergleichsreihenfolge: passt (mehr Luft zuerst) → kein Spielraum → Angaben fehlen → zu groß (wenig fehlend zuerst).
 *  Preis entscheidet nie über die Reihenfolge. Stabil bei Gleichstand (Eingabereihenfolge). */
export function compareResults<T>(rows: { key: T; result: FitResult }[]): { key: T; result: FitResult }[] {
  return rows
    .map((r, i) => ({ ...r, i }))
    .sort((a, b) => {
      const ra = VERDICT_RANK[a.result.verdict];
      const rb = VERDICT_RANK[b.result.verdict];
      if (ra !== rb) return ra - rb;
      if (a.result.verdict === 'fits') {
        const d = (b.result.minMargin ?? 0) - (a.result.minMargin ?? 0);
        if (d !== 0) return d;
      }
      if (a.result.verdict === 'too_big') {
        const d = (a.result.worstMissing ?? 0) - (b.result.worstMissing ?? 0);
        if (d !== 0) return d;
      }
      return a.i - b.i;
    })
    .map(({ key, result }) => ({ key, result }));
}
