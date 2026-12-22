import { t, LOCALE } from './i18n.js';
import { esc } from './ui.js';

const measures = [
  { key: 'x', label: t('x yüksekliği'), unit: '%', max: 300, scale: 5 },
  { key: 'w', label: t('Harf genişliği'), unit: '%', max: 300, scale: 5 },
  { key: 'c', label: t('Çizgi farkı'), unit: '×', max: 12, scale: .6 }
];

export const emptyLimits = () => ({ x: [null, null], w: [null, null], c: [null, null] });
export const hasLimits = limits => measures.some(({ key }) => limits[key].some(Number.isFinite));

export function matches(face, limits) {
  for (const { key } of measures) {
    const [lo, hi] = limits[key];
    if (lo == null && hi == null) continue;
    const n = face.metrics?.[key];
    if (!Number.isFinite(n) || (lo != null && n < lo) || (hi != null && n > hi)) return false;
  }
  return true;
}

// Yalnızca ortak ölçüleri karşılaştır. Birimler yüzde puanı, yüzde puanı ve kat.
function distance(a, b) {
  let count = 0, sum = 0;
  for (const { key, scale } of measures) {
    const x = a.metrics?.[key], y = b.metrics?.[key];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    sum += Math.abs(x - y) / scale;
    count++;
  }
  if (count < 2) return Infinity;
  return sum / count + (3 - count) * .2 + (Boolean(a.monospace) === Boolean(b.monospace) ? 0 : 1);
}

const collator = new Intl.Collator(LOCALE, { numeric: true });
const faceKey = face => face.psName || face.fullName || face.id;

export function similar(source, families, limits = emptyLimits()) {
  if (source?.source !== 'local' || !source.metrics) return [];
  const candidates = [];
  for (const fam of families) {
    if (fam.source !== 'local' || fam.family === source.family || !matches(fam.rep, limits)) continue;
    const score = distance(source, fam.rep);
    if (Number.isFinite(score)) candidates.push({ fam, score });
  }
  candidates.sort((a, b) => a.score - b.score || collator.compare(a.fam.family, b.fam.family));
  const seen = new Set([faceKey(source)]);
  const out = [];
  for (const { fam } of candidates) {
    const k = faceKey(fam.rep);
    if (!seen.has(k)) { out.push(fam); seen.add(k); }
  }
  return out;
}

const number = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 });
export function metricText(face) {
  return measures.map(({ key, label, unit }) => {
    const v = face.metrics?.[key];
    if (!Number.isFinite(v)) return label + ' —';
    return label + ' ' + (unit === '%' ? percent.format(v / 100) : number.format(v) + unit);
  }).join('  ·  ');
}

export function measureFields(limits) {
  return measures.map(({ key, label, unit, max }) => {
    const field = (i, hint) => `<input type="number" min="0" max="${max}" step="${key === 'c' ? .01 : .1}"
      data-measure="${key}${i}" value="${limits[key][i] ?? ''}" placeholder="${esc(hint)}"
      aria-label="${esc(label + ' ' + hint + ' ' + unit)}">`;
    return `<div class="measure"><span>${esc(label)} (${unit})</span><div>${field(0, t('En az'))}<span>–</span>${field(1, t('En çok'))}</div></div>`;
  }).join('');
}

export function updateLimits(input, limits) {
  const [key, i] = input.dataset.measure;
  limits[key][i] = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;
}
