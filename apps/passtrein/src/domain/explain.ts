// Menschenlesbare Ergebnis-Texte aus einem FitResult. Rein, testbar, zweisprachig.
import { Axis, AxisResult, FitResult } from './fit';
import { formatLength, Lang, Unit } from './units';
import { t } from '../i18n';

export interface Headline {
  title: string; // z. B. "4 cm zu tief" oder "Passt laut Maßen"
  verdictLabel: string; // Kurzlabel des Urteils
  sub: string | null;
}

export function axisLabel(axis: Axis, lang: Lang): string {
  return t(lang).axisName[axis];
}

export function headline(r: FitResult, unit: Unit, lang: Lang): Headline {
  const L = t(lang);
  const f = (mm: number) => formatLength(mm, unit, lang);
  const verdictLabel = { fits: L.v_fits, no_margin: L.v_no_margin, too_big: L.v_too_big, incomplete: L.v_incomplete }[r.verdict];
  const missingNames = r.missingAxes.map((a) => axisLabel(a, lang)).join(', ');
  if (r.verdict === 'too_big') {
    const parts = r.axes
      .filter((a) => a.status === 'over')
      .sort((a, b) => (a.diff as number) - (b.diff as number))
      .map((a) => {
        const x = f(-(a.diff as number));
        return a.axis === 'width' ? L.overWidth(x) : a.axis === 'height' ? L.overHeight(x) : L.overDepth(x);
      });
    return { title: parts.join(', '), verdictLabel, sub: r.missingAxes.length ? L.sub_missing_also(missingNames) : null };
  }
  if (r.verdict === 'incomplete') return { title: verdictLabel, verdictLabel, sub: L.sub_missing(missingNames) };
  if (r.verdict === 'no_margin') {
    const exact = r.axes.filter((a) => a.status === 'exact').map((a) => axisLabel(a.axis, lang)).join(', ');
    return { title: verdictLabel, verdictLabel, sub: L.sub_exact(exact) };
  }
  const m = r.minMargin as number;
  const tight = r.axes.some((a) => a.tight);
  return { title: verdictLabel, verdictLabel, sub: tight ? L.sub_tight(f(m)) : L.sub_fits(f(m)) };
}

/** Rechenweg einer Achse, z. B. "61 cm Waschmaschine + 3 cm Abstand = 64 cm benötigt. Verfügbar: 60 cm." */
export function axisExplanation(a: AxisResult, itemName: string, unit: Unit, lang: Lang): { calc: string; outcome: string } {
  const L = t(lang);
  const f = (mm: number) => formatLength(mm, unit, lang);
  const name = itemName.trim() || L.itemFallback;
  if (a.status === 'unknown') {
    const outcome = a.available == null && a.item == null ? L.ax_unknown_both : a.available == null ? L.ax_unknown_space : L.ax_unknown_item;
    return { calc: '', outcome };
  }
  const first = a.extra > 0 ? L.ax_need(f(a.item as number), name, f(a.extra), f(a.required as number)) : L.ax_item(f(a.item as number), name);
  const calc = `${first} ${L.ax_avail(f(a.available as number))}`;
  const outcome = a.status === 'over' ? L.ax_missing(f(-(a.diff as number))) : a.status === 'exact' ? L.ax_exact : L.ax_left(f(a.diff as number));
  return { calc, outcome };
}
