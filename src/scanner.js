// Yerel klasörleri tarar ve font meta verisini fontkit ile okur.
const fs = require('fs');
const path = require('path');
const fontkit = require('fontkit');
const { measure, VERSION } = require('./metrics');
const { cleanStr } = require('./sanitize');

// Bundan büyük dosyalar font olarak okunmaz (ör. yanlış uzantılı disk görüntüleri).
const MAX_FONT_FILE = 256 * 1024 * 1024;

const EXT = new Set(['.ttf', '.otf', '.ttc', '.otc']);

function categoryFromPanose(p) {
  if (!p || !p.length) return '';
  if (p[0] === 3) return 'Handwriting';
  if (p[0] === 4) return 'Display';
  if (p[0] === 5) return 'Symbols';
  if (p[0] === 2) {
    if (p[3] === 9) return 'Monospace';
    if (p[1] >= 11 && p[1] <= 13) return 'Sans Serif';
    if (p[1] >= 2 && p[1] <= 10) return 'Serif';
  }
  return '';
}

function safeName(f, key, max = 200) {
  try { return cleanStr(f.getName(key) || '', max); } catch { return ''; }
}

function describeFace(f, file, index, folderId) {
  const os2 = f['OS/2'] || {};
  const prop = k => { try { return cleanStr(f[k] || ''); } catch { return ''; } };
  const family = safeName(f, 'preferredFamily') || prop('familyName') || cleanStr(path.basename(file, path.extname(file))) || '?';
  const style = safeName(f, 'preferredSubfamily') || prop('subfamilyName') || 'Regular';
  let axes = [];
  try { axes = Object.keys(f.variationAxes || {}); } catch { /* */ }
  const ext = path.extname(file).toLowerCase();
  const isCff = !!(f.directory && f.directory.tables && (f.directory.tables['CFF '] || f.directory.tables.CFF2));
  const monospace = !!(f.post && f.post.isFixedPitch);
  return {
    id: 'l:' + file + '#' + index,
    source: 'local',
    folderId,
    path: file,
    index,
    family,
    style,
    fullName: prop('fullName') || family + ' ' + style,
    psName: prop('postscriptName').slice(0, 64),
    weight: os2.usWeightClass || 400,
    italic: /italic|oblique/i.test(style) || (f.italicAngle || 0) !== 0,
    format: ext === '.otf' || ext === '.otc' || isCff ? 'OTF' : 'TTF',
    collection: ext === '.ttc' || ext === '.otc',
    variable: axes.length > 0,
    axes,
    monospace,
    category: monospace ? 'Monospace' : categoryFromPanose(os2.panose),
    designer: safeName(f, 'designer'),
    metrics: measure(f),
    glyphs: f.numGlyphs || 0
  };
}

function openChecked(file) {
  const st = fs.statSync(file);
  if (st.size > MAX_FONT_FILE) throw new Error('dosya çok büyük');
  return fontkit.openSync(file);
}

function parseFile(file, folderId) {
  const f = openChecked(file);
  if (f.fonts) return f.fonts.map((face, i) => describeFace(face, file, i, folderId));
  return [describeFace(f, file, 0, folderId)];
}

async function walk(dir, out) {
  let entries;
  try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (EXT.has(path.extname(e.name).toLowerCase())) out.push(p);
  }
}

// cache: { [path]: { m, s, faces } }
async function scanFolder(folder, cache, onProgress, seen) {
  const files = [];
  await walk(folder.path, files);
  if (seen) files.forEach(x => seen.add(x));
  const fonts = [];
  let i = 0;
  for (const file of files) {
    i++;
    try {
      const st = await fs.promises.stat(file);
      const c = cache[file];
      let faces;
      if (c && c.m === st.mtimeMs && c.s === st.size && Array.isArray(c.faces)) {
        faces = c.faces.map((x, index) => ({
          ...x, path: file, index, folderId: folder.id,
          metrics: c.metricVersion === VERSION && x.index === index ? x.metrics : undefined
        }));
      } else {
        faces = parseFile(file, folder.id);
        cache[file] = { m: st.mtimeMs, s: st.size, faces, metricVersion: VERSION };
      }
      fonts.push(...faces);
    } catch (e) { /* bozuk dosya: atla */ }
    if (i % 25 === 0) {
      onProgress && onProgress(i, files.length);
      await new Promise(r => setImmediate(r));
    }
  }
  onProgress && onProgress(files.length, files.length);
  return fonts;
}

// İlk taramada ölçüler yüzle birlikte çıkarılır. Eski önbelleğin eksiklerini
// liste göründükten sonra küçük dilimlerde tamamla. Dosya başına tek okuma.
async function fillMetrics(fonts, cache) {
  const pending = new Map();
  for (const f of fonts) {
    if (f.metrics) continue;
    if (!pending.has(f.path)) pending.set(f.path, []);
    pending.get(f.path).push(f);
  }
  const updates = [];
  let next = Date.now() + 8;
  for (const [file, rows] of pending) {
    if (Date.now() >= next) {
      await new Promise(r => setImmediate(r));
      next = Date.now() + 8;
    }
    const entry = cache[file];
    if (!entry) continue;
    try {
      const st = await fs.promises.stat(file);
      if (entry !== cache[file] || entry.m !== st.mtimeMs || entry.s !== st.size) continue;
      const font = openChecked(file);
      const faces = font.fonts || [font];
      if (faces.length !== entry.faces.length) continue;
      const values = faces.map(measure);
      entry.faces.forEach((f, i) => { f.metrics = values[i]; });
      entry.metricVersion = VERSION;
      for (const f of rows) {
        f.metrics = values[f.index];
        updates.push([f.id, f.metrics]);
      }
    } catch { /* okunamayan eski kayıt listede kalır */ }
  }
  return updates;
}

function openFace(file, index) {
  const f = openChecked(file);
  return f.fonts ? f.fonts[index || 0] : f;
}

function details(file, index) {
  const f = openFace(file, index);
  const names = {};
  for (const k of ['copyright', 'fontFamily', 'fontSubfamily', 'fullName', 'version', 'postscriptName',
    'trademark', 'manufacturer', 'designer', 'description', 'vendorURL', 'designerURL', 'license', 'licenseURL',
    'preferredFamily', 'preferredSubfamily', 'sampleText']) {
    const v = safeName(f, k, 4000);
    if (v) names[k] = v;
  }
  let axes = {};
  try { axes = f.variationAxes || {}; } catch { /* */ }
  let features = [];
  try { features = f.availableFeatures || []; } catch { /* */ }
  const os2 = f['OS/2'] || {};
  // fontkit fsType'ı bayrak nesnesi olarak döndürür (sayı değil).
  const ft = os2.fsType || {};
  const flag = (name, bit) => typeof ft === 'number' ? !!(ft & bit) : !!ft[name];
  let embedding = 'Kurulabilir (sınırsız)';
  if (flag('noEmbedding', 0x0002)) embedding = 'Kısıtlı lisans (gömülemez)';
  else if (flag('viewOnly', 0x0004)) embedding = 'Önizleme ve yazdırma';
  else if (flag('editable', 0x0008)) embedding = 'Düzenlenebilir gömme';
  const extra = [];
  if (flag('noSubsetting', 0x0100)) extra.push('alt kümeleme yok');
  if (flag('bitmapOnly', 0x0200)) extra.push('yalnızca bitmap');
  if (extra.length) embedding += ' · ' + extra.join(', ');
  return {
    names,
    numGlyphs: f.numGlyphs,
    unitsPerEm: f.unitsPerEm,
    weight: os2.usWeightClass,
    axes,
    features,
    embedding,
    characterSet: f.characterSet || []
  };
}

function hasChars(file, index, cps) {
  try {
    const f = openFace(file, index);
    return cps.every(cp => f.hasGlyphForCodePoint(cp));
  } catch { return false; }
}

// Karakter haritasının tamamını açmadan yalnızca örnekteki işaretleri sorgula.
// Okuma hatası, eksiksiz bir stille (boş dizi) karıştırılmamalı.
function missingChars(file, index, cps) {
  try {
    const f = openFace(file, index);
    return cps.filter(cp => !f.hasGlyphForCodePoint(cp));
  } catch { return null; }
}

module.exports = { fillMetrics, scanFolder, details, hasChars, missingChars, parseFile };
