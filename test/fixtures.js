// Test verileri: sahte fontlar, kötü niyetli fontlar, büyük belge.
// Hiçbir font dosyası repoda tutulmaz; hepsi test sırasında Windows'un Arial'ından türetilir
// ve geçici klasöre yazılır.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE_FONT = path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', 'arial.ttf');

function base() {
  if (!fs.existsSync(BASE_FONT)) throw new Error('Temel font bulunamadı: ' + BASE_FONT);
  return fs.readFileSync(BASE_FONT);
}

function readDir(buf) {
  const n = buf.readUInt16BE(4);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    tables.push({ tag: buf.toString('latin1', o, o + 4), off: buf.readUInt32BE(o + 8), len: buf.readUInt32BE(o + 12), dirOff: o });
  }
  return tables;
}

function checksum(b) {
  let s = 0;
  const p = Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0;
  return s;
}

// Bir tabloyu dosyanın sonuna yeni içerikle ekler ve dizin kaydını ona yönlendirir.
function replaceTable(buf, tag, data) {
  const out = Buffer.concat([buf, Buffer.alloc((4 - (buf.length % 4)) % 4)]);
  const t = readDir(out).find(x => x.tag === tag);
  if (!t) throw new Error('tablo yok: ' + tag);
  out.writeUInt32BE(checksum(data), t.dirOff + 4);
  out.writeUInt32BE(out.length, t.dirOff + 8);
  out.writeUInt32BE(data.length, t.dirOff + 12);
  return Buffer.concat([out, data]);
}

function nameTable(names) {
  const recs = [];
  const strs = [];
  let off = 0;
  for (const [id, val] of Object.entries(names)) {
    const s = Buffer.from(val, 'utf16le').swap16();
    recs.push({ id: +id, len: s.length, off });
    strs.push(s);
    off += s.length;
  }
  const head = Buffer.alloc(6 + recs.length * 12);
  head.writeUInt16BE(recs.length, 2);
  head.writeUInt16BE(head.length, 4);
  recs.forEach((r, i) => {
    const o = 6 + i * 12;
    head.writeUInt16BE(3, o); head.writeUInt16BE(1, o + 2); head.writeUInt16BE(0x409, o + 4);
    head.writeUInt16BE(r.id, o + 6); head.writeUInt16BE(r.len, o + 8); head.writeUInt16BE(r.off, o + 10);
  });
  return Buffer.concat([head, ...strs]);
}

function withFamily(buf, fam) {
  const ps = fam.replace(/[^A-Za-z0-9-]/g, '').slice(0, 60) || 'X';
  return replaceTable(buf, 'name', nameTable({ 1: fam, 2: 'Regular', 4: fam + ' Regular', 6: ps + '-Regular' }));
}

// Windows'un etkinleştirmeyi kabul ettiği benzersiz aileler: name tablosundaki "Arial"
// dizgileri aynı uzunlukta "Gq###" adlarıyla yerinde değiştirilir (Gq001, Gq002 ...).
function uniqueFonts(dir, count, prefix = 'Gq') {
  fs.mkdirSync(dir, { recursive: true });
  const src = base();
  const t = readDir(src).find(x => x.tag === 'name');
  const needles = [Buffer.from('Arial', 'latin1'), Buffer.from('Arial', 'utf16le').swap16()];
  const files = [];
  for (let i = 1; i <= count; i++) {
    const id = prefix + i.toString(36).padStart(3, '0');
    const b = Buffer.from(src);
    const tbl = b.subarray(t.off, t.off + t.len);
    for (const needle of needles) {
      const rep = needle.length === 5 ? Buffer.from(id, 'latin1') : Buffer.from(id, 'utf16le').swap16();
      let p = 0;
      while ((p = tbl.indexOf(needle, p)) >= 0) { rep.copy(tbl, p); p += rep.length; }
    }
    const file = path.join(dir, id + '.ttf');
    fs.writeFileSync(file, b);
    files.push({ file, family: id, psName: id + 'MT' });
  }
  return files;
}

const XSS_NAME = '<img src=x onerror="document.title=\'PWNED\'">\'"><svg onload=alert(1)>';
const BIDI_NAME = 'Evil\u202Egnp.exe\u0000\u0007Name';

// Kötü niyetli ve bozuk fontlar.
function hostileFonts(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const src = base();
  const w = (name, b) => fs.writeFileSync(path.join(dir, name), b);
  w('xss.ttf', withFamily(src, XSS_NAME));
  w('longname.ttf', withFamily(src, 'L'.repeat(15000)));
  w('bidi.ttf', withFamily(src, BIDI_NAME));
  w('random.ttf', crypto.randomBytes(65536));
  w('empty.ttf', Buffer.alloc(0));
  w('trunc.ttf', src.subarray(0, 500));
  {
    const b = Buffer.from(src);
    for (const t of readDir(b)) b.writeUInt32BE(0x7ffffff0, t.dirOff + 8);
    w('badoffset.ttf', b);
  }
  {
    const b = Buffer.from(src);
    b.writeUInt16BE(65535, 4);
    w('hugetables.ttf', b);
  }
  {
    const b = Buffer.alloc(16);
    b.write('ttcf', 0, 'latin1'); b.writeUInt32BE(0x00010000, 4); b.writeUInt32BE(0x7fffffff, 8);
    w('ttcbomb.ttc', b);
  }
  {
    // cmap: format 12, tek grup U+0000..U+10FFFF -> glif 1
    const sub = Buffer.alloc(28);
    sub.writeUInt16BE(12, 0); sub.writeUInt32BE(28, 4); sub.writeUInt32BE(1, 12);
    sub.writeUInt32BE(0x10ffff, 20); sub.writeUInt32BE(1, 24);
    const head = Buffer.alloc(12);
    head.writeUInt16BE(1, 2); head.writeUInt16BE(3, 4); head.writeUInt16BE(10, 6); head.writeUInt32BE(12, 8);
    w('cmapfull.ttf', replaceTable(withFamily(src, 'GFL Cmap Full'), 'cmap', Buffer.concat([head, sub])));
  }
  {
    const b = withFamily(src, 'GFL Many Glyphs');
    const t = readDir(b).find(x => x.tag === 'maxp');
    b.writeUInt16BE(65535, t.off + 4);
    w('manyglyphs.ttf', b);
  }
  w('notafont.otf', 'MZ this is not a font');
  return { dir, xssName: XSS_NAME, bidiName: BIDI_NAME };
}

// Belirtilen boyutta, sonuna yakın bir yerde font adı geçen büyük bir belge.
function bigDocument(file, sizeMB, text) {
  const fd = fs.openSync(file, 'w');
  try {
    const chunk = Buffer.alloc(1024 * 1024, 'a');
    for (let i = 0; i < sizeMB; i++) fs.writeSync(fd, chunk);
    fs.writeSync(fd, `<text style="font-family:'${text}'">${text}</text>`);
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { BASE_FONT, uniqueFonts, hostileFonts, bigDocument, XSS_NAME, BIDI_NAME };
