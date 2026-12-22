// Diskten, senkron klasöründen veya arayüzden gelen verileri doğrular ve temizler.
// Amaç: bozuk ya da kötü niyetli bir değer uygulamayı açılamaz hale getirmesin.
const path = require('path');

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// C0/C1 denetim karakterleri ve yön değiştirme (bidi) karakterleri: ad sahteciliğine izin vermesin.
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

function cleanStr(v, max = 200) {
  if (typeof v !== 'string') return '';
  return v.replace(UNSAFE_CHARS, '').trim().slice(0, max);
}

function strArray(v, max = 100000, itemMax = 4096) {
  if (!Array.isArray(v)) return [];
  const out = [];
  const seen = new Set();
  for (const x of v) {
    if (typeof x !== 'string' || !x || x.length > itemMax || seen.has(x)) continue;
    seen.add(x);
    out.push(x);
    if (out.length >= max) break;
  }
  return out;
}

function newId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function folders(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  const seen = new Set();
  for (const f of v) {
    if (!isObj(f) || typeof f.path !== 'string' || !path.isAbsolute(f.path)) continue;
    const p = path.resolve(f.path);
    if (seen.has(p.toLowerCase())) continue;
    seen.add(p.toLowerCase());
    const item = { id: typeof f.id === 'string' && f.id ? f.id.slice(0, 64) : newId('f'), path: p };
    if (f.autoActivate === true) item.autoActivate = true; // yalnızca bu bilgisayarın ayarı, senkronlanmaz
    out.push(item);
  }
  return out;
}

function recent(v) {
  if (!Array.isArray(v)) return [];
  return v.filter(r => isObj(r) && typeof r.id === 'string' && Number.isFinite(r.t))
    .map(r => ({ id: r.id, t: r.t })).slice(0, 100);
}

const isRef = v => typeof v === 'string' && !!v && v.length <= 64 && !FORBIDDEN_KEYS.has(v);

// Koleksiyonlar. 1.5.0 ekleri (eski sürümler okumaz): üst koleksiyon, kalıcı kimlik, taşınma
// zamanı, eski düz yollar ve diskte kısa ad (`short`). Ağacın tutarlılığı src/organize.js'te.
function collections(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  const ids = new Set();
  for (const c of v) {
    if (!isObj(c)) continue;
    const name = cleanStr(c.name, 120);
    if (!name) continue;
    let id = typeof c.id === 'string' && c.id ? c.id.slice(0, 64) : newId('c');
    if (ids.has(id)) id = newId('c');
    ids.add(id);
    const item = {
      id,
      name,
      fonts: strArray(c.fonts),
      parent: isRef(c.parent) ? c.parent : null,
      uid: isRef(c.uid) ? c.uid : null,
      moved: Number.isFinite(c.moved) && c.moved > 0 ? Math.floor(Math.min(c.moved, Date.now() + 86400000)) : 0,
      aka: strArray(c.aka, 8, 500).map(x => cleanStr(x, 120)).filter(Boolean)
    };
    if (typeof c.short === 'string') item.short = cleanStr(c.short, 120);
    out.push(item);
    if (out.length >= 1000) break;
  }
  return out;
}

// Senkron dosyasındaki koleksiyonlar: { name: düz yol, fonts: taşınabilir anahtarlar }. 1.5.0'ın
// yazdığı girdilerde ayrıca { id: kalıcı kimlik, short: kısa ad, parent: üstün kimliği, moved }.
// Kısa adı ya da kimliği geçersiz girdi eski biçimli sayılır: yalnızca fontları birleştirilir.
// Dosya başına en fazla 1000 girdi.
function syncCollections(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const c of v) {
    if (!isObj(c)) continue;
    const name = cleanStr(c.name, 120);
    if (!name) continue;
    const e = { name, fonts: strArray(c.fonts) };
    const short = typeof c.short === 'string' ? cleanStr(c.short, 120) : '';
    if (short && isRef(c.id)) {
      e.uid = c.id;
      e.short = short;
      e.parent = isRef(c.parent) ? c.parent : null;
      e.moved = Number.isFinite(c.moved) && c.moved > 0 ? Math.floor(Math.min(c.moved, Date.now() + 86400000)) : 0;
    }
    out.push(e);
    if (out.length >= 1000) break;
  }
  return out;
}

// Aile adı düzeltmeleri (1.5.0): { [taşınabilir anahtar]: { f?: aile, s?: stil, t: zaman } }.
// Ne aile ne stil kalan kayıt "özgün ada döndür" işaretidir ({ t }); senkronda zamanı yeni olan
// kazandığı için geri alma başka bilgisayardan geri gelmez. En fazla 20.000 kayıt.
const MAX_FIXES = 20000;
function fixEntry(e) {
  if (!isObj(e) || !Number.isFinite(e.t) || e.t <= 0) return null;
  const out = {};
  const f = cleanStr(e.f, 120), s = cleanStr(e.s, 120);
  if (f) out.f = f;
  if (s) out.s = s;
  out.t = Math.floor(Math.min(e.t, Date.now() + 86400000));
  return out;
}
function fixes(v) {
  const out = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const [k, e] of Object.entries(v)) {
    if (FORBIDDEN_KEYS.has(k) || !k || k.length > 1024) continue;
    const x = fixEntry(e);
    if (!x) continue;
    out[k] = x;
    if (++n >= MAX_FIXES) break;
  }
  return out;
}

function tags(v) {
  const out = {};
  if (!isObj(v)) return out;
  for (const [k, list] of Object.entries(v)) {
    if (FORBIDDEN_KEYS.has(k) || typeof k !== 'string' || k.length > 4096) continue;
    const t = strArray(list, 50, 60).map(x => cleanStr(x, 60)).filter(Boolean);
    if (t.length) out[k] = t;
  }
  return out;
}

// Kenar çubuğunda açık ağaç düğümleri ({ anahtar: true }); yalnızca bu bilgisayarda tutulur.
function openMap(v) {
  const out = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const [k, b] of Object.entries(v)) {
    if (b !== true || FORBIDDEN_KEYS.has(k) || !k || k.length > 1024) continue;
    out[k] = true;
    if (++n >= 5000) break;
  }
  return out;
}

const COLOR = /^#[0-9a-f]{3,8}$/i;
function settings(v, defaults) {
  const s = isObj(v) ? v : {};
  const d = defaults;
  const pick = (k, ok) => (ok(s[k]) ? s[k] : d[k]);
  const isBool = x => typeof x === 'boolean';
  const oneOf = list => x => list.includes(x);
  const closed = {};
  if (isObj(s.sectionsClosed)) for (const [k, b] of Object.entries(s.sectionsClosed)) if (!FORBIDDEN_KEYS.has(k) && isBool(b)) closed[k.slice(0, 40)] = b;
  return {
    theme: pick('theme', oneOf(['system', 'dark', 'light', 'midnight', 'nord', 'rose', 'forest', 'paper'])),
    effects: pick('effects', oneOf(['plain', 'studio', 'vivid'])),
    previewText: typeof s.previewText === 'string' ? s.previewText.slice(0, 2000) : d.previewText,
    size: Number.isFinite(s.size) ? Math.min(200, Math.max(8, Math.round(s.size))) : d.size,
    view: pick('view', oneOf(['list', 'grid'])),
    align: pick('align', oneOf(['left', 'center', 'right'])),
    invert: pick('invert', isBool),
    color: s.color === '' || COLOR.test(s.color || '') ? s.color : d.color,
    bg: s.bg === '' || COLOR.test(s.bg || '') ? s.bg : d.bg,
    sort: pick('sort', oneOf(['az', 'za', 'popular', 'newest', 'styles', 'recent'])),
    sidebar: pick('sidebar', isBool),
    syncFolder: typeof s.syncFolder === 'string' && (!s.syncFolder || path.isAbsolute(s.syncFolder)) ? s.syncFolder : d.syncFolder,
    watchFolder: typeof s.watchFolder === 'string' && (!s.watchFolder || path.isAbsolute(s.watchFolder)) ? s.watchFolder : d.watchFolder,
    autoActivate: pick('autoActivate', isBool),
    checkUpdates: pick('checkUpdates', isBool),
    lastVersion: typeof s.lastVersion === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(s.lastVersion) ? s.lastVersion : d.lastVersion,
    sectionsClosed: closed,
    lang: pick('lang', oneOf(['auto', 'tr', 'en'])),
    tray: pick('tray', isBool),
    trayHintShown: pick('trayHintShown', isBool),
    lineHeight: Number.isFinite(s.lineHeight) ? Math.round(Math.min(2, Math.max(0.8, s.lineHeight)) * 100) / 100 : d.lineHeight,
    deactivateOnQuit: pick('deactivateOnQuit', isBool),
    open: openMap(isObj(s.open) ? s.open : d.open)
  };
}

// library.json'un tamamını doğrular; bilinmeyen anahtarlar atılır.
function libraryState(raw, defaults) {
  const r = isObj(raw) ? raw : {};
  return {
    folders: folders(r.folders),
    active: strArray(r.active),
    favorites: strArray(r.favorites),
    recent: recent(r.recent),
    collections: collections(r.collections),
    tags: tags(r.tags),
    fixes: fixes(r.fixes),
    providers: { google: isObj(r.providers) && typeof r.providers.google === 'boolean' ? r.providers.google : defaults.providers.google },
    settings: settings(r.settings, defaults.settings)
  };
}

module.exports = { cleanStr, strArray, collections, syncCollections, fixes, MAX_FIXES, tags, settings, libraryState, isObj, newId, FORBIDDEN_KEYS };
