// Google Fonts sağlayıcısı: katalog + TTF indirme (anahtarsız).
const fs = require('fs');
const path = require('path');

const TIMEOUT = 20000;
const MAX_FONT = 50 * 1024 * 1024;
const VARIANT = /^(?:[1-9]\d{0,2}|1000)i?$/; // ağırlık 1–1000, i = italik
// TrueType, OpenType/CFF ve koleksiyon imzaları
const isFontData = b => b.length > 12 && ['00010000', '74727565', '4f54544f', '74746366'].includes(b.subarray(0, 4).toString('hex'));

function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

function validCatalog(raw) {
  const list = JSON.parse(raw).familyMetadataList;
  if (!Array.isArray(list)) throw new Error('katalog biçimi tanınmadı');
  const ok = list.filter(f => f && typeof f.family === 'string' && f.family.length < 200 && f.fonts && typeof f.fonts === 'object' && !Array.isArray(f.fonts));
  if (!ok.length) throw new Error('katalog boş');
  return ok;
}

const WEIGHT_NAMES = {
  100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium',
  600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black'
};

function styleName(weight, italic) {
  const w = WEIGHT_NAMES[weight] || String(weight);
  if (italic) return weight === 400 ? 'Italic' : w + ' Italic';
  return w;
}

function parseVariant(key) {
  const italic = key.endsWith('i');
  return { weight: parseInt(key, 10) || 400, italic };
}

class Google {
  constructor(dir) {
    this.dir = dir;
    this.metaFile = path.join(dir, 'google-meta.json');
    this.cacheDir = path.join(dir, 'google');
    this.families = null;
  }

  async loadCatalog(force = false) {
    const readCache = () => { try { return validCatalog(fs.readFileSync(this.metaFile, 'utf8')); } catch { return null; } };
    let list = null;
    try {
      const st = fs.statSync(this.metaFile);
      if (!force && Date.now() - st.mtimeMs < 7 * 864e5) list = readCache();
    } catch { /* yok */ }
    if (!list) {
      try {
        const r = await fetch('https://fonts.google.com/metadata/fonts', { signal: AbortSignal.timeout(TIMEOUT) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const raw = (await r.text()).replace(/^\)\]\}'\s*/, '');
        list = validCatalog(raw);
        writeAtomic(this.metaFile, raw);
      } catch (e) {
        // Çevrimdışı ya da yanıt bozuk: eski kopyayı kullan, o da yoksa boş liste.
        list = readCache() || [];
      }
    }
    this.families = new Map(list.map(f => [f.family, f]));
    const fonts = [];
    for (const f of list) {
      const keys = Object.keys(f.fonts).filter(k => VARIANT.test(k)).sort((a, b) => {
        const va = parseVariant(a), vb = parseVariant(b);
        return va.weight - vb.weight || (va.italic - vb.italic);
      });
      for (const k of keys) {
        const v = parseVariant(k);
        const m = f.fonts[k] || {};
        fonts.push({
          id: 'g:' + f.family + ':' + k,
          source: 'google',
          family: f.family,
          variant: k,
          style: styleName(v.weight, v.italic),
          fullName: f.family + ' ' + styleName(v.weight, v.italic),
          psName: '',
          weight: v.weight,
          italic: v.italic,
          format: 'TTF',
          variable: Array.isArray(f.axes) && f.axes.length > 0,
          axes: Array.isArray(f.axes) ? f.axes.map(a => String(a && a.tag)) : [],
          monospace: f.category === 'Monospace',
          category: f.category,
          designer: Array.isArray(f.designers) ? f.designers.join(', ') : '',
          popularity: f.popularity,
          dateAdded: f.dateAdded,
          subsets: Array.isArray(f.subsets) ? f.subsets : [],
          thickness: m.thickness, slant: m.slant, width: m.width
        });
      }
    }
    return fonts;
  }

  fileFor(family, variant) {
    if (!VARIANT.test(variant)) throw new Error('geçersiz varyant');
    const safe = family.replace(/[^\w\- ]+/g, '_').replace(/^[\s.]+|[\s.]+$/g, '').slice(0, 100) || '_';
    return path.join(this.cacheDir, safe, safe.replace(/ /g, '') + '-' + variant + '.ttf');
  }

  isDownloaded(family, variant) {
    try { return fs.existsSync(this.fileFor(family, variant)); } catch { return false; }
  }

  async download(family, variant) {
    const file = this.fileFor(family, variant);
    if (fs.existsSync(file)) return file;
    const v = parseVariant(variant);
    const fam = encodeURIComponent(family).replace(/%20/g, '+');
    const urls = [
      `https://fonts.googleapis.com/css2?family=${fam}:ital,wght@${v.italic ? 1 : 0},${v.weight}`,
      `https://fonts.googleapis.com/css?family=${fam}:${v.weight}${v.italic ? 'italic' : ''}`
    ];
    let ttf = null;
    for (const u of urls) {
      try {
        // Eski bir kullanıcı ajanı ile Google tam TTF dosyası döndürür.
        const r = await fetch(u, { headers: { 'User-Agent': 'Wget/1.21' }, signal: AbortSignal.timeout(TIMEOUT) });
        if (!r.ok) continue;
        const css = await r.text();
        const m = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+\.ttf)\)/);
        if (m) { ttf = m[1]; break; }
      } catch { /* sonraki */ }
    }
    if (!ttf) throw new Error(family + ' indirilemedi');
    const r = await fetch(ttf, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (+r.headers.get('content-length') > MAX_FONT) throw new Error(family + ': dosya çok büyük');
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_FONT || !isFontData(buf)) throw new Error(family + ': indirilen dosya font değil');
    // Önce geçici dosyaya yaz: yarım kalan indirme bozuk bir önbellek dosyası bırakmasın.
    writeAtomic(file, buf);
    return file;
  }
}

module.exports = { Google };
