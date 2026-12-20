// Arayüz kodundaki t('...') çağrılarının anahtarlarını bulur. Hem testte (her anahtarın
// İngilizcesi var mı) hem de sözlüğü güncellerken kullanılır:  node test/i18n-keys.js
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'renderer');

// t('…') ve t("…") — yalnızca düz dizge anahtarlar (şablon dizgesi kullanılmaz).
function keysInSource(src) {
  const out = [];
  const re = /\bt\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  let m;
  while ((m = re.exec(src))) out.push(m[2].replace(/\\(['"\\])/g, '$1'));
  return out;
}

// Dolaylı anahtarlar: tablolarda tutulup çizerken t() ile çevrilen metinler.
function indirectKeys() {
  const pages = fs.readFileSync(path.join(DIR, 'pages.js'), 'utf8');
  const keys = [];
  const block = (start, end) => { const a = pages.indexOf(start); const b = pages.indexOf(end, a); return a >= 0 && b > a ? pages.slice(a, b) : ''; };
  // BLOCKS ve hızlı aramalar: dizinin ilk öğesi; THEMES: ikinci öğesi (görünen ad)
  for (const src of [block('const BLOCKS = [', '];'), block('const quick = [', '];')]) {
    for (const m of src.matchAll(/\[\s*'([^']+)'\s*,/g)) keys.push(m[1]);
  }
  for (const m of block('const THEMES = [', '];').matchAll(/\[\s*'\w+'\s*,\s*'([^']+)'/g)) keys.push(m[1]);
  for (const m of block('const AXIS_NAMES = {', '};').matchAll(/:\s*'([^']+)'/g)) keys.push(m[1]);
  // OpenType özellik adları ve grup adları (renderer/opentype.js)
  const ot = fs.readFileSync(path.join(DIR, 'opentype.js'), 'utf8');
  const otBlock = (start, end) => { const i = ot.indexOf(start); const j = ot.indexOf(end, i); return i >= 0 && j > i ? ot.slice(i, j) : ''; };
  for (const m of otBlock('export const OT_NAMES = {', '};').matchAll(/:\s*'([^']+)'/g)) keys.push(m[1]);
  for (const m of otBlock('export const OT_GROUPS = [', '];').matchAll(/^\s*\[\s*'\w+'\s*,\s*'([^']+)'\s*,\s*\[/gm)) keys.push(m[1]);
  // Bilgi sekmesindeki satır başlıkları: add('…') ve add2('…')
  for (const m of pages.matchAll(/\badd2?\(\s*'([A-ZÇĞİÖŞÜ][^']*)'/g)) keys.push(m[1]);
  // Yardım: kısayol adları ve ipuçları
  const help = block('export function showHelp()', 'openModal(');
  for (const m of help.matchAll(/\[\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/g)) keys.push(m[1], m[2]);
  for (const m of block('const tips = [', '];').matchAll(/'([^']+)'/g)) keys.push(m[1]);
  return keys.filter(k => /[a-zçğıöşüİ]/i.test(k) && !SHORTCUT.test(k));
}

// Klavye kısayolu adları (Ctrl+F, Esc): çevrilmez.
const SHORTCUT = /^(?:(?:Ctrl|Shift|Alt)\+\S+|Esc)$/;

// index.html'deki sabit metinler ve title/placeholder öznitelikleri
function htmlKeys() {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<head>[\s\S]*?<\/head>/g, '');
  const keys = [];
  for (const m of html.matchAll(/>([^<>]+)</g)) { const k = m[1].trim(); if (k) keys.push(k); }
  for (const m of html.matchAll(/\b(?:title|placeholder)="([^"]+)"/g)) keys.push(m[1]);
  return keys.filter(k => /[a-zçğıöşüİ]/i.test(k) && k !== 'Swashly' && !/^\d+px$/.test(k));
}

function allKeys() {
  const set = new Set();
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js') && f !== 'lang-en.js')) {
    for (const k of keysInSource(fs.readFileSync(path.join(DIR, f), 'utf8'))) set.add(k);
  }
  for (const k of indirectKeys()) set.add(k);
  for (const k of htmlKeys()) set.add(k);
  return [...set];
}

module.exports = { allKeys, keysInSource };

if (require.main === module) {
  const keys = allKeys();
  const src = fs.readFileSync(path.join(DIR, 'lang-en.js'), 'utf8');
  const missing = keys.filter(k => !src.includes(JSON.stringify(k)) && !src.includes(`'${k.replace(/'/g, "\\'")}'`));
  console.log(missing.length ? missing.map(k => JSON.stringify(k)).join('\n') : 'hepsi var');
}
