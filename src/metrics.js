// Yüz başına göreli ölçüler. Ölçülemeyen değerleri 0 ile karıştırma.
const VERSION = 1;

// H'nin iki dik gövdesi ve yatay çizgisi. Karmaşık çizimlerde tahminde bulunma.
function contrast(glyph) {
  const commands = glyph.path.commands;
  if (commands.length > 256) return null;
  const b = glyph.bbox;
  if (!b.width || !b.height) return null;
  const segments = [];
  let last, start;
  for (const { command, args } of commands) {
    if (command === 'moveTo') { last = start = args; continue; }
    if (!last) return null;
    if (command === 'closePath') { segments.push([last, start]); last = start; continue; }
    if (![2, 4, 6].includes(args.length)) return null;
    // Bézier eğrisini en çok 8 doğru parçasına böl.
    const points = [last];
    for (let j = 0; j < args.length; j += 2) points.push(args.slice(j, j + 2));
    const steps = points.length === 2 ? 1 : 8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, q = points.slice();
      for (let k = q.length - 1; k > 0; k--) {
        for (let j = 0; j < k; j++) q[j] = [0, 1].map(axis => q[j][axis] * (1 - t) + q[j + 1][axis] * t);
      }
      segments.push([last, q[0]]);
      last = q[0];
    }
  }
  function widths(axis, level, expected) {
    const cuts = [];
    for (const [a, z] of segments) {
      if ((a[axis] > level) === (z[axis] > level)) continue;
      const t = (level - a[axis]) / (z[axis] - a[axis]);
      cuts.push(a[1 - axis] + t * (z[1 - axis] - a[1 - axis]));
    }
    if (cuts.length !== expected * 2) return [];
    cuts.sort((a, b) => a - b);
    return Array.from({ length: expected }, (_, i) => cuts[2 * i + 1] - cuts[2 * i]);
  }
  const stems = [.26, .74].flatMap(f => widths(1, b.minY + f * b.height, 2));
  const bar = widths(0, b.minX + .5 * b.width, 1);
  if (stems.length !== 4 || !bar.length || Math.min(...stems, bar[0]) <= 0) return null;
  const vertical = stems.reduce((a, v) => a + v) / 4;
  const ratio = Math.max(vertical, bar[0]) / Math.min(vertical, bar[0]);
  return Number.isFinite(ratio) && ratio <= 12 ? Math.round(ratio * 100) / 100 : null;
}

function measure(face) {
  const out = { x: null, w: null, c: null };
  let em;
  try { em = face.unitsPerEm; } catch { return out; }
  if (!Number.isFinite(em) || em <= 0) return out;
  const glyph = cp => face.hasGlyphForCodePoint(cp) ? face.glyphForCodePoint(cp) : null;
  const pct = v => Number.isFinite(v) && v > 0 && v <= em * 3 ? Math.round(v * 1000 / em) / 10 : null;
  try { out.x = pct(face.xHeight); } catch { /* çizimden dene */ }
  try {
    const x = glyph(120);
    out.x = x ? out.x || pct(x.bbox.maxY) : null;
  } catch { out.x = null; }
  try {
    const widths = Array.from({ length: 26 }, (_, i) => glyph(97 + i)?.advanceWidth);
    if (widths.every(n => Number.isFinite(n) && n > 0)) out.w = pct(widths.reduce((a, n) => a + n) / 26);
  } catch { /* eksik alfabe */ }
  try {
    const h = glyph(72);
    if (h) out.c = contrast(h);
  } catch { /* okunamayan çizim */ }
  return out;
}

module.exports = { measure, VERSION };
