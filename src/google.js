// Google Fonts sağlayıcısı: katalog + TTF indirme (anahtarsız).
const fs = require('fs');
const path = require('path');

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
    let raw = null;
    try {
      const st = fs.statSync(this.metaFile);
      if (!force && Date.now() - st.mtimeMs < 7 * 864e5) raw = fs.readFileSync(this.metaFile, 'utf8');
    } catch { /* yok */ }
    if (!raw) {
      try {
        const r = await fetch('https://fonts.google.com/metadata/fonts');
        if (!r.ok) throw new Error('HTTP ' + r.status);
        raw = (await r.text()).replace(/^\)\]\}'\s*/, '');
        JSON.parse(raw);
        fs.mkdirSync(this.dir, { recursive: true });
        fs.writeFileSync(this.metaFile, raw);
      } catch (e) {
        // Çevrimdışı: eski kopyayı kullan.
        try { raw = fs.readFileSync(this.metaFile, 'utf8'); } catch { return []; }
      }
    }
    const list = JSON.parse(raw).familyMetadataList || [];
    this.families = new Map(list.map(f => [f.family, f]));
    const fonts = [];
    for (const f of list) {
      const keys = Object.keys(f.fonts).sort((a, b) => {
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
          variable: (f.axes || []).length > 0,
          axes: (f.axes || []).map(a => a.tag),
          monospace: f.category === 'Monospace',
          category: f.category,
          designer: (f.designers || []).join(', '),
          popularity: f.popularity,
          dateAdded: f.dateAdded,
          subsets: f.subsets,
          thickness: m.thickness, slant: m.slant, width: m.width
        });
      }
    }
    return fonts;
  }

  fileFor(family, variant) {
    const safe = family.replace(/[^\w\- ]+/g, '_');
    return path.join(this.cacheDir, safe, safe.replace(/ /g, '') + '-' + variant + '.ttf');
  }

  isDownloaded(family, variant) {
    return fs.existsSync(this.fileFor(family, variant));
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
        const r = await fetch(u, { headers: { 'User-Agent': 'Wget/1.21' } });
        if (!r.ok) continue;
        const css = await r.text();
        const m = css.match(/url\((https:[^)]+\.ttf)\)/);
        if (m) { ttf = m[1]; break; }
      } catch { /* sonraki */ }
    }
    if (!ttf) throw new Error(family + ' indirilemedi');
    const r = await fetch(ttf);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    return file;
  }
}

module.exports = { Google };
