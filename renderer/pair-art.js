// Aynı tuval hem önizleme hem çıktı. Pencere genişliği ve Windows ölçeği sonucu etkilemez.
import { t, LOCALE } from './i18n.js';

const WIDTH = 720, PAD = 48, INNER = WIDTH - 2 * PAD, MAX_HEIGHT = 2700;
const graphemes = new Intl.Segmenter(LOCALE, { granularity: 'grapheme' });

// Satır sonlarını koru. Tek kelime sütundan genişse birleşik işareti veya
// emojiyi ortasından ayırmadan sığan en uzun parçaya böl.
function* lines(ctx, text) {
  const fits = s => {
    const m = ctx.measureText(s);
    return Math.max(m.width, m.actualBoundingBoxRight) + Math.max(0, m.actualBoundingBoxLeft) <= INNER;
  };
  for (const paragraph of text.replace(/\r\n?/g, '\n').replaceAll('\t', '    ').split('\n')) {
    let row = '';
    for (const token of paragraph.match(/\S+|[^\S\n]+/gu) || []) {
      if (fits(row + token)) { row += token; continue; }
      if (row.trim()) yield row.trimEnd();
      row = '';
      if (!token.trim()) continue;
      if (fits(token)) { row = token; continue; }
      for (const { segment } of graphemes.segment(token)) {
        if (!fits(row + segment)) {
          if (!row || !fits(segment)) throw new RangeError();
          yield row;
          row = '';
        }
        row += segment;
      }
    }
    yield row.trimEnd();
  }
}

function column(ctx, design, align, scale, limit) {
  const rows = [];
  let bottom = PAD;
  for (const part of design.parts) {
    const { text, size, leading } = part;
    const font = (size * scale) + 'px ' + part.alias;
    ctx.font = font;
    const baseline = ctx.measureText('Hğ');
    const top = bottom + (rows.length ? 24 * scale : 0);
    let y = top + baseline.fontBoundingBoxAscent;
    let first = true;
    for (const line of lines(ctx, text)) {
      const m = ctx.measureText(line);
      if (first) y = Math.max(y, top + m.actualBoundingBoxAscent);
      first = false;
      const left = Math.max(0, m.actualBoundingBoxLeft);
      const space = Math.max(0, INNER - left - Math.max(m.width, m.actualBoundingBoxRight));
      const offset = align === 'center' ? space / 2 : align === 'right' ? space : 0;
      rows.push({ font, line, x: PAD + left + offset, y });
      bottom = Math.max(bottom, y + Math.max(baseline.fontBoundingBoxDescent, m.actualBoundingBoxDescent));
      if (bottom > limit) return null;
      y += size * scale * leading;
    }
  }
  return { ...design, rows, bottom };
}

function details(ctx, column, y, ink, accent) {
  ctx.fillStyle = ink;
  ctx.globalAlpha = .22;
  ctx.fillRect(PAD, y, INNER, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.fillRect(PAD, y, 40, 2);
  const span = (INNER + 20) / column.parts.length;
  column.parts.forEach(({ role, family, size, style }, i) => {
    const x = PAD + i * span;
    const label = role === 'head' ? t('Başlık') : t('Gövde');
    ctx.fillStyle = accent;
    ctx.font = '600 12px "Segoe UI"';
    ctx.letterSpacing = '1.4px';
    ctx.fillText(label.toLocaleUpperCase(LOCALE) + '   /   ' + size + ' px', x, y + 31);
    ctx.fillStyle = ink;
    ctx.font = '500 17px "Segoe UI"';
    ctx.letterSpacing = '0px';
    let name = family + ' ' + style;
    if (ctx.measureText(name).width > span - 20) {
      let short = '';
      for (const { segment } of graphemes.segment(name)) {
        if (ctx.measureText(short + segment + '…').width > span - 20) break;
        short += segment;
      }
      name = short + '…';
    }
    ctx.fillText(name, x, y + 59);
  });
}

// Ölçü ne olursa olsun aynı 720 birimlik sütunda satırları yeniden kur.
// Genişliğe göre ölçeklemek yazı oranlarını ve kenar boşluklarını korur.
export const frames = { square: [1080, 1080], post: [1080, 1350], story: [1080, 1920], wide: [1920, 1080] };
export const light = { paper: '#f6f1e8', ink: '#202629', accent: '#a43e1d' };
export const dark = { paper: '#17191d', ink: '#f5f1e9', accent: '#ff926f' };

export function paintImage(canvas, designs, info, transparent, options, thumbnail = false) {
  const ctx = canvas.getContext('2d');
  const frame = frames[options?.format];
  const ratio = frame ? frame[0] / WIDTH : 2;
  const fixedHeight = frame && frame[1] / ratio;
  const footer = PAD + (info ? 92 : 0);
  const limit = (fixedHeight || MAX_HEIGHT) - footer;
  let percent = 100, columns;
  for (;;) {
    columns = designs.map(d => column(ctx, d, options?.align, percent / 100, limit));
    if (columns.every(Boolean)) break;
    if (!frame || percent <= 60) throw new RangeError();
    percent -= 5;
  }
  const height = fixedHeight || Math.ceil(Math.max(...columns.map(c => c.bottom)) + footer);
  // Küçük kartlarda aynı satırlar ve ölçülerle daha az piksel çiz.
  const zoom = thumbnail ? .6 : ratio;
  canvas.width = Math.round(zoom * WIDTH * columns.length);
  canvas.height = Math.round(zoom * height);
  ctx.scale(zoom, zoom);
  for (const [i, col] of columns.entries()) {
    ctx.save();
    ctx.translate(i * WIDTH, 0);
    const { paper, ink, accent } = options || (col.dark ? dark : light);
    if (!transparent) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, WIDTH, height);
    }
    const shift = frame ? (limit - col.bottom) / 2 : 0;
    ctx.fillStyle = ink;
    for (const row of col.rows) {
      ctx.font = row.font;
      ctx.fillText(row.line, row.x, row.y + shift);
    }
    if (info) details(ctx, col, height - PAD - 59, ink, accent);
    if (i && columns[0].dark === col.dark) {
      ctx.globalAlpha = .2;
      ctx.fillStyle = ink;
      ctx.fillRect(0, 0, 1, height);
    }
    ctx.restore();
  }
  return percent;
}
