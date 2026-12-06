// Maßkarte als HTML (wird per expo-print zu PDF). Rein und testbar; Fotos kommen als Base64 herein.
import { checkFit, compareResults } from './fit';
import { axisExplanation, headline } from './explain';
import { Candidate, Space } from './model';
import { formatLength, formatPrice, Lang, Unit } from './units';
import { t } from '../i18n';

export interface CardOptions {
  photos: boolean;
  candidates: boolean;
  notes: boolean;
  prices: boolean;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

export function cardContents(space: Space, cands: Candidate[], o: CardOptions, lang: Lang): string[] {
  const L = t(lang);
  const items = [`${L.name}, ${L.width}, ${L.height}, ${L.depth}`];
  if (o.notes && space.note) items.push(L.note);
  if (o.photos && (space.photo || (o.candidates && cands.some((c) => c.photo)))) items.push(L.photo);
  if (o.candidates && cands.length) items.push(`${L.candidatesCount(cands.length)} + ${L.liveResult}`);
  if (o.candidates && o.prices && cands.some((c) => c.priceCents != null || c.link)) items.push(`${L.price}, ${L.link}`);
  return items;
}

export function buildCardHtml(
  space: Space, cands: Candidate[], o: CardOptions, unit: Unit, lang: Lang, photos: Record<string, string | null>,
): string {
  const L = t(lang);
  const f = (v: number | null) => (v == null ? '—' : esc(formatLength(v, unit, lang)));
  const img = (name: string | null) => (o.photos && name && photos[name] ? `<img src="data:image/jpeg;base64,${photos[name]}" />` : '');
  const color = { fits: '#11603A', no_margin: '#7A4A00', too_big: '#A52A1E', incomplete: '#3E4756' } as const;
  const icon = { fits: '✓', no_margin: '=', too_big: '✕', incomplete: '?' } as const;
  const rows = o.candidates ? compareResults(cands.map((c) => ({ key: c, result: checkFit(space, c, c.clearance, c.rotated) }))) : [];
  const candHtml = rows.map(({ key: c, result: r }) => {
    const h = headline(r, unit, lang);
    const axes = r.axes.map((a) => {
      const ex = axisExplanation(a, c.name, unit, lang);
      return `<tr><td><b>${esc(L.axisName[a.axis])}</b></td><td>${esc(ex.outcome)}</td><td class="m">${esc(ex.calc)}</td></tr>`;
    }).join('');
    return `<div class="cand">
      <h3>${esc(c.name)}</h3>
      <div class="v" style="color:${color[r.verdict]};border-color:${color[r.verdict]}">${icon[r.verdict]} ${esc(h.title)}${h.title !== h.verdictLabel ? ` · ${esc(h.verdictLabel)}` : ''}${h.sub ? `<br/><small>${esc(h.sub)}</small>` : ''}</div>
      <p class="dims">${f(c.width)} × ${f(c.height)} × ${f(c.depth)}${c.rotated ? ` · ↻ ${esc(L.rotatedNote(f(c.depth), f(c.width)))}` : ''}</p>
      <table>${axes}</table>
      ${o.prices && c.priceCents != null ? `<p>${esc(L.price)}: ${esc(formatPrice(c.priceCents, lang))}</p>` : ''}
      ${o.prices && c.link ? `<p class="m">${esc(L.link)}: ${esc(c.link)}</p>` : ''}
      ${o.notes && c.note ? `<p>${esc(c.note)}</p>` : ''}
      ${img(c.photo)}
    </div>`;
  }).join('');
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"/><style>
    body{font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;color:#1B1F1E;margin:28px;}
    h1{font-size:26px;margin:0 0 4px} h3{margin:0 0 6px;font-size:18px}
    .dims{color:#B86E00;font-weight:700;font-size:18px;margin:4px 0 10px}
    .big{font-size:22px} .cand{border:1px solid #CFC9BF;border-radius:12px;padding:14px;margin:14px 0;page-break-inside:avoid}
    .v{border:2px solid;border-radius:10px;padding:8px 10px;font-weight:700;margin-bottom:8px}
    table{border-collapse:collapse;width:100%} td{border-top:1px solid #E5E0D8;padding:5px 6px;vertical-align:top;font-size:13px}
    .m{color:#5B615F} img{max-width:100%;max-height:320px;border-radius:10px;margin-top:8px}
    footer{color:#5B615F;font-size:11px;margin-top:24px}
  </style></head><body>
    <h1>${esc(space.name)}</h1>
    <p class="dims big">${esc(L.width)} ${f(space.width)} · ${esc(L.height)} ${f(space.height)} · ${esc(L.depth)} ${f(space.depth)}</p>
    ${o.notes && space.note ? `<p>${esc(space.note)}</p>` : ''}
    ${img(space.photo)}
    ${candHtml}
    <footer>${esc(L.disclaimer)}<br/>${esc(L.shareFooter)}</footer>
  </body></html>`;
}
