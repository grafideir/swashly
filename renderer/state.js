// Paylaşılan durum ve veri işlemleri.
import { debounce, toast } from './ui.js';
import { t, LANG } from './i18n.js';
import { emptyLimits, hasLimits, matches } from './discovery.js';

export const api = window.api;

export const S = {
  fonts: [],
  byId: new Map(),
  families: [],
  famByKey: new Map(),
  st: null,               // kalıcı durum (main ile aynı şekil)
  activeSet: new Set(),
  favSet: new Set(),
  recentSet: new Set(),
  downloaded: new Set(),
  activationAvailable: true,
  view: { type: 'all' },
  glyphResult: null,      // {char, ids:Set}
  query: '',
  measuring: false,
  superOn: false,
  sf: defaultSuper(),
  selection: new Set(),   // aile anahtarları
  lastClicked: null,
  page: 'fonts',
  listeners: new Set()
};

export function defaultSuper() {
  return { measures: emptyLimits(), cats: new Set(), thick: [1, 10], width: [1, 10], minStyles: 1, variable: false, italic: false, mono: false, source: 'all', subset: '', designer: '' };
}

export const famKey = f => f.source + '|' + f.family;

export function onChange(fn) { S.listeners.add(fn); }

// Klasörün "yeni fontları otomatik etkinleştir" ayarı. Başarısızsa hata kodunu döndürür.
export async function setFolderAuto(id, on) {
  const r = await api.setFolderAuto(id, on);
  if (!r || r.error) return (r && r.error) || 'invalid';
  S.st.folders = r.folders;
  emit('data');
  return null;
}
export function emit(what) { for (const fn of S.listeners) fn(what); }

export function loadSnapshot(snap) {
  S.st = snap.state;
  S.activationAvailable = snap.activationAvailable;
  if (snap.version) S.version = snap.version;
  if (snap.update) S.update = snap.update;
  if (snap.downloaded) S.downloaded = new Set(snap.downloaded);
  replaceFonts(snap.fonts);
}

// Font listesini ve aileleri yeniden kurar; ayarlara (S.st) dokunmaz.
export function replaceFonts(fonts) {
  S.fonts = fonts;
  S.byId = new Map(S.fonts.map(f => [f.id, f]));
  const roots = new Map((S.st?.folders || []).map(f => [f.id, f.path]));
  const map = new Map();
  for (const f of S.fonts) {
    if (f.source === 'local') {
      if (f.relParts === undefined) setRel(f, roots.get(f.folderId));
      applyFix(f);
    }
    const k = famKey(f);
    let fam = map.get(k);
    if (!fam) {
      fam = { key: k, family: f.family, source: f.source, styles: [], category: f.category || '', designer: f.designer || '', popularity: f.popularity, dateAdded: f.dateAdded, subsets: f.subsets || [], variable: false, mono: false, formats: new Set(), fixed: false, onames: new Set() };
      map.set(k, fam);
    }
    fam.styles.push(f);
    if (f.fixed) fam.fixed = true;
    if (f.ofamily && f.ofamily !== f.family) fam.onames.add(f.ofamily);
    fam.formats.add(f.format);
    if (f.variable) fam.variable = true;
    if (f.monospace) fam.mono = true;
    if (!fam.category && f.category) fam.category = f.category;
    if (!fam.designer && f.designer) fam.designer = f.designer;
  }
  for (const fam of map.values()) {
    fam.styles.sort((a, b) => (a.weight - b.weight) || (a.italic - b.italic) || a.style.localeCompare(b.style));
    fam.rep = fam.styles.find(s => !s.italic && (s.weight === 400 || /^(regular|normal|book|roman)$/i.test(s.style))) || fam.styles.find(s => !s.italic) || fam.styles[0];
    fam.format = [...fam.formats].join('/');
    fam.lower = fam.family.toLowerCase();
    fam.olower = [...fam.onames].join('\n').toLowerCase(); // arama özgün adları da bulur
    fam.hasItalic = fam.styles.some(s => s.italic);
  }
  S.famByKey = map;
  S.families = [...map.values()];
  syncSets();
}

export function syncSets() {
  S.activeSet = new Set(S.st.active);
  S.favSet = new Set(S.st.favorites);
  S.recentSet = new Set(S.st.recent.map(r => r.id));
}

// ---------- Aile adı düzeltmeleri ----------
// Yalnızca Swashly'de görünür: yerel yüzün özgün adları ofamily / ostyle'da kalır, görünen
// family / style düzeltmeden gelir. Font dosyasına, ana süreçteki dizine (belgeden otomatik
// etkinleştirme) ve CSS'e özgün adlar gider. Düzeltme fontun taşınabilir anahtarına bağlıdır.
export const fixKey = f => (f.psName || f.fullName) ? 'p:' + (f.psName || f.fullName) : null;
export const origFamily = f => f.ofamily || f.family;
export const origStyle = f => f.ostyle || f.style;
export const canFixFamily = fam => !!fam && fam.source === 'local';
// Ana süreçteki temizlikle aynı: denetim ve yön karakterleri atılır, en fazla 120 karakter.
export const cleanName = v => String(v || '').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 120);

function applyFix(f) {
  if (f.ofamily === undefined) { f.ofamily = f.family; f.ostyle = f.style; }
  const k = fixKey(f);
  const x = k && S.st && S.st.fixes ? S.st.fixes[k] : null;
  f.family = (x && x.f) || f.ofamily;
  f.style = (x && x.s) || f.ostyle;
  f.fixed = f.family !== f.ofamily || f.style !== f.ostyle;
}

// Yerel aile adlarının yazılışı (büyük/küçük harf fark etmez): "ara" yazılınca "Ara"ya katılır.
export function localFamilyNamed(name) {
  const low = name.toLowerCase();
  for (const fam of S.families) if (fam.source === 'local' && fam.lower === low) return fam;
  return null;
}

// changes: [{ font, family, style }] — istenen görünen adlar. Özgün adla aynıysa düzeltme kalkar
// ("özgün ada döndür" işareti yazılır: senkronda eski düzeltme geri gelmesin).
function writeFixes(changes) {
  const now = Date.now();
  const fixes = { ...(S.st.fixes || {}) };
  for (const { font, family, style } of changes) {
    const k = fixKey(font);
    if (!k || font.source !== 'local') continue;
    const e = {};
    if (family && family !== font.ofamily) e.f = family;
    if (style && style !== font.ostyle) e.s = style;
    e.t = now;
    fixes[k] = e;
  }
  S.st.fixes = fixes;
}

function moveTags(from, to) {
  if (from === to || !S.st.tags[from]) return;
  S.st.tags[to] = [...new Set([...(S.st.tags[to] || []), ...S.st.tags[from]])];
  delete S.st.tags[from];
}

function afterFixes(tagsChanged) {
  replaceFonts(S.fonts);
  for (const k of [...S.selection]) if (!S.famByKey.has(k)) S.selection.delete(k);
  save('fixes');
  if (tagsChanged) save('tags');
  emit('data');
}

// Bir ailenin bütün stillerini yeni aile adına taşır (yeniden adlandırma ya da katılma).
// styleNames: { stil kimliği: yeni stil adı } (katılırken önerilen/düzeltilen adlar). Etiketler
// yeni aileye taşınır, katılmada birleşir. Yeni ailenin anahtarını döndürür.
export function fixFamily(fam, family, styleNames = {}) {
  family = cleanName(family);
  if (!canFixFamily(fam) || !family) return null;
  const target = localFamilyNamed(family);
  if (target && target !== fam) family = target.family;
  const to = 'local|' + family;
  writeFixes(fam.styles.map(s => ({ font: s, family, style: cleanName(styleNames[s.id]) || s.style })));
  const had = !!S.st.tags[fam.key];
  moveTags(fam.key, to);
  afterFixes(had);
  return to;
}

// Tek stil başka aileye (ya da yeni bir aileye). Aile kısmen taşındığı için etiketlere dokunulmaz;
// ailenin son stiliyse aile tümüyle taşınmış sayılır ve etiketler de gider.
export function moveStyle(font, family, style) {
  family = cleanName(family);
  const fam = S.famByKey.get(famKey(font));
  if (!fam || !canFixFamily(fam) || !family) return null;
  if (fam.styles.length === 1) return fixFamily(fam, family, { [font.id]: style });
  const target = localFamilyNamed(family);
  if (target) family = target.family;
  writeFixes([{ font, family, style: cleanName(style) || font.style }]);
  afterFixes(false);
  return 'local|' + family;
}

export function renameStyle(font, style) {
  style = cleanName(style);
  if (!style || font.source !== 'local') return null;
  writeFixes([{ font, family: font.family, style }]);
  afterFixes(false);
  return famKey(font);
}

// Özgün ada döndür: yeniden ortaya çıkan aileler düzeltilmiş ailenin etiketlerini alır (zaten var
// olan aileninkine dokunulmaz); düzeltilmiş aile artık yoksa onun etiket kaydı silinir.
export function revertFixes(fonts) {
  fonts = fonts.filter(f => f.source === 'local' && f.fixed);
  if (!fonts.length) return null;
  const fromKeys = new Set(fonts.map(famKey));
  const back = new Set(fonts.map(f => 'local|' + f.ofamily).filter(k => !S.famByKey.has(k)));
  writeFixes(fonts.map(f => ({ font: f, family: f.ofamily, style: f.ostyle })));
  let tagsChanged = false;
  for (const from of fromKeys) {
    const tags = S.st.tags[from];
    if (!tags) continue;
    for (const to of back) if (to !== from) { S.st.tags[to] = [...new Set([...(S.st.tags[to] || []), ...tags])]; tagsChanged = true; }
  }
  replaceFonts(S.fonts);
  for (const from of fromKeys) if (S.st.tags[from] && !S.famByKey.has(from)) { delete S.st.tags[from]; tagsChanged = true; }
  afterFixes(tagsChanged);
  return 'local|' + fonts[0].ofamily;
}

// ---------- Klasör ağacı ----------
// Ağaç bilinen font yollarından kurulur; diske bakılmaz. Her yerel fontun kök klasöre göre
// klasör parçaları (relParts) ve süzme için küçük harfli göreli yolu (rel) tutulur.
function setRel(f, root) {
  f.relParts = [];
  f.rel = '';
  if (!root || typeof f.path !== 'string' || f.path.slice(0, root.length).toLowerCase() !== root.toLowerCase()) return;
  const parts = f.path.slice(root.length).split(/[\\/]+/).filter(Boolean);
  parts.pop(); // dosya adı
  f.relParts = parts;
  f.rel = parts.join('\\').toLowerCase();
}

let treeCache = null;
// { klasör kimliği: düğüm }; düğüm: { key, name, path, children: Map, ids: [alt ağaçtaki font kimlikleri] }
export function folderTree() {
  if (treeCache && treeCache.fonts === S.fonts && treeCache.folders === S.st.folders) return treeCache.roots;
  const roots = new Map();
  for (const fo of S.st.folders) roots.set(fo.id, { key: '', name: fo.path.split(/[\\/]/).filter(Boolean).pop() || fo.path, path: fo.path, children: new Map(), ids: [] });
  for (const f of S.fonts) {
    const root = f.source === 'local' && roots.get(f.folderId);
    if (!root) continue;
    root.ids.push(f.id);
    let node = root;
    for (const part of f.relParts || []) {
      const low = part.toLowerCase();
      let ch = node.children.get(low);
      if (!ch) {
        ch = { key: node.key ? node.key + '\\' + low : low, name: part, path: node.path.replace(/[\\/]+$/, '') + '\\' + part, children: new Map(), ids: [] };
        node.children.set(low, ch);
      }
      ch.ids.push(f.id);
      node = ch;
    }
  }
  treeCache = { fonts: S.fonts, folders: S.st.folders, roots };
  return roots;
}

// Klasör görünümünün düğümü; klasör ya da alt klasör artık yoksa null.
export function treeNode(view) {
  let node = folderTree().get(view.id);
  if (!node || !view.sub) return node || null;
  for (const part of view.sub.split('\\')) { node = node.children.get(part); if (!node) return null; }
  return node;
}

// Kenar çubuğu ağaçlarının açık/kapalı durumu (yalnızca bu bilgisayar).
export function isOpenKey(key) { return !!(S.st.settings.open && S.st.settings.open[key]); }
export function setOpenKey(key, on) {
  const open = S.st.settings.open || (S.st.settings.open = {});
  if (on) open[key] = true; else delete open[key];
  saveSettings();
}

// ---------- Kalıcılık ----------
const saveSettingsLater = debounce(() => api.set('settings', S.st.settings), 300);
export function saveSettings() { saveSettingsLater(); }
const syncLater = debounce(() => { if (S.st.settings.syncFolder) api.syncExport(); }, 1500);
export function save(key) {
  api.set(key, S.st[key]);
  if (['collections', 'favorites', 'tags', 'fixes'].includes(key)) syncLater();
}

// ---------- Aktivasyon ----------
const pending = new Map(); // id -> açılıyor mu (true) / kapanıyor mu (false)
export async function setActive(ids, on) {
  ids = ids.filter(id => on ? !S.activeSet.has(id) : S.activeSet.has(id));
  if (!ids.length) return;
  if (!S.activationAvailable) { toast(t('Font aktivasyonu bu sistemde kullanılamıyor')); return; }
  // İyimser güncelleme. İstekler ana süreçte sırayla işlenir; sonuç geldiğinde
  // hâlâ sırada bekleyen diğer isteklerin iyimser durumu korunur.
  for (const id of ids) { on ? S.activeSet.add(id) : S.activeSet.delete(id); pending.set(id, on); }
  emit('active');
  let r;
  try { r = await api.activate(ids, on); }
  catch (e) { r = { active: S.st.active, recent: S.st.recent, errors: [e.message] }; }
  finally { for (const id of ids) if (pending.get(id) === on) pending.delete(id); }
  S.st.active = r.active;
  S.st.recent = r.recent;
  for (const id of ids) { const f = S.byId.get(id); if (f && f.source === 'google' && on && r.active.includes(id)) S.downloaded.add(id); }
  syncSets();
  for (const [id, v] of pending) v ? S.activeSet.add(id) : S.activeSet.delete(id);
  emit('active');
  if (r.errors && r.errors.length) toast(t('Bazı fontlar etkinleştirilemedi: {list}', { list: r.errors.slice(0, 2).join(', ') }));
}

export function toggleStyles(styles) {
  const ids = styles.map(s => s.id);
  const allOn = ids.every(id => S.activeSet.has(id));
  return setActive(ids, !allOn);
}

export function stateOf(ids) {
  if (!ids.length) return '';
  let n = 0;
  for (const id of ids) if (S.activeSet.has(id)) n++;
  return n === 0 ? '' : n === ids.length ? 'on' : 'partial';
}

// ---------- Favoriler ----------
export function toggleFavorite(styles) {
  const ids = styles.map(s => s.id);
  const all = ids.every(id => S.favSet.has(id));
  const set = new Set(S.st.favorites);
  for (const id of ids) all ? set.delete(id) : set.add(id);
  S.st.favorites = [...set];
  syncSets();
  save('favorites');
  emit('data');
  return !all;
}

// ---------- Koleksiyonlar ----------
// Koleksiyonlar iç içe olabilir: parent üst koleksiyonun kimliği (üst düzeyde null), en fazla 5 düzey.
// Üst koleksiyon, alt koleksiyonlarındaki fontları da gösterir ve sayar. Sıra kayıt sırasıdır.
export const COL_SEP = ' › ';
export const MAX_DEPTH = 5;

// { byId, kids: Map(üst kimliği | null → [koleksiyon]) }. Bozuk bağlantı (olmayan üst, döngü) üst düzey sayılır.
function colIndex() {
  const list = S.st.collections;
  const byId = new Map(list.map(c => [c.id, c]));
  const parentOf = c => c.parent && c.parent !== c.id && byId.has(c.parent) ? c.parent : null;
  const kids = new Map([[null, []]]);
  for (const c of list) {
    const p = parentOf(c);
    if (!kids.has(p)) kids.set(p, []);
    kids.get(p).push(c);
  }
  // Üst düzeyden ulaşılamayanlar (döngü) üst düzeyde gösterilir; hiçbiri kaybolmaz.
  const seen = new Set();
  const walk = p => { for (const c of kids.get(p) || []) if (!seen.has(c.id)) { seen.add(c.id); walk(c.id); } };
  walk(null);
  for (const c of list) if (!seen.has(c.id)) { kids.get(null).push(c); seen.add(c.id); walk(c.id); }
  return { byId, kids };
}

// Ağaç sırasıyla bütün koleksiyonlar: [{ c, parent (gösterilen üst), depth (1 = üst düzey), path, hasKids }]
export function collectionTree(idx = colIndex()) {
  const out = [];
  const seen = new Set();
  const walk = (p, depth, pre) => {
    for (const c of idx.kids.get(p) || []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const path = pre ? pre + COL_SEP + c.name : c.name;
      out.push({ c, parent: p, depth, path, hasKids: (idx.kids.get(c.id) || []).length > 0 });
      walk(c.id, depth + 1, path);
    }
  };
  walk(null, 1, '');
  return out;
}

// Koleksiyon ve bütün alt koleksiyonlarının kimlikleri.
export function subtreeIds(id, idx = colIndex()) {
  const out = [id];
  const seen = new Set(out);
  for (let i = 0; i < out.length; i++) for (const c of idx.kids.get(out[i]) || []) if (!seen.has(c.id)) { seen.add(c.id); out.push(c.id); }
  return out;
}

const depthIn = tree => new Map(tree.map(x => [x.c.id, x.depth]));
export function colDepth(id) { return depthIn(collectionTree()).get(id) || 1; }
export function colPath(id) { const x = collectionTree().find(x => x.c.id === id); return x ? x.path : ''; }

// Koleksiyona ekleme menüleri: ağaç sırasıyla, alt koleksiyonlar yoluyla ("Müşteri A › Logo").
export function collectionChoices() {
  return collectionTree().map(x => ({ id: x.c.id, label: x.path }));
}

// Koleksiyon ile alt koleksiyonlarındaki fontlar (yinelenmeden).
export function collectionFontIds(id, idx = colIndex()) {
  const set = new Set();
  for (const cid of subtreeIds(id, idx)) for (const f of idx.byId.get(cid)?.fonts || []) set.add(f);
  return set;
}

// Her koleksiyon için alt ağacındaki fontlar: kenar çubuğu sayıları tek geçişte hesaplanır.
// Gösterilen ağaçtaki üst zinciri izlenir (döngüsüz, en fazla 5 adım).
export function collectionUnions(idx = colIndex()) {
  const tree = collectionTree(idx);
  const up = new Map(tree.map(x => [x.c.id, x.parent]));
  const sets = new Map(tree.map(x => [x.c.id, new Set()]));
  for (const x of tree) {
    for (let id = x.c.id, guard = 0; id && guard <= MAX_DEPTH; id = up.get(id), guard++) {
      const set = sets.get(id);
      for (const f of x.c.fonts) set.add(f);
    }
  }
  return sets;
}

// Taşıma kuralları: hedef kendisi ya da alt koleksiyonu değil, şimdiki üstü değil, taşınınca hiçbir dal
// 5 düzeyi aşmıyor. Ağaç bir kez kurulur; menü 1.000 koleksiyonda da hızlı açılır.
function moveRules(id, idx) {
  const tree = collectionTree(idx);
  const me = tree.find(x => x.c.id === id);
  if (!me) return null;
  const depth = depthIn(tree);
  const sub = subtreeIds(id, idx);
  const height = Math.max(...sub.map(x => (depth.get(x) || me.depth) - me.depth + 1));
  const sset = new Set(sub);
  const ok = parent => parent === null ? me.parent !== null
    : depth.has(parent) && parent !== me.parent && !sset.has(parent) && depth.get(parent) + height <= MAX_DEPTH;
  return { tree, ok };
}
export function canMoveCollection(id, parent) {
  const r = moveRules(id, colIndex());
  return !!r && r.ok(parent);
}
// Taşıma hedefleri (menü için): ağaç sırasıyla yol etiketleri.
export function moveTargets(id) {
  const r = moveRules(id, colIndex());
  return r ? r.tree.filter(x => r.ok(x.c.id)).map(x => ({ id: x.c.id, label: x.path })) : [];
}

// Hedefin ve üstlerinin ağacı açılır: taşınan ya da eklenen koleksiyon görünür kalır.
function revealCollection(id) {
  const idx = colIndex();
  let p = idx.byId.get(id), guard = 0;
  while (p && guard++ <= MAX_DEPTH + 1) {
    if (!isOpenKey('c:' + p.id)) setOpenKey('c:' + p.id, true);
    p = p.parent && p.parent !== p.id ? idx.byId.get(p.parent) : null;
  }
}

export function moveCollection(id, parent) {
  if (!canMoveCollection(id, parent)) return false;
  S.st.collections.find(c => c.id === id).parent = parent;
  if (parent) revealCollection(parent);
  save('collections');
  emit('data');
  return true;
}

export function newCollection(name, ids = [], parent = null) {
  if (parent && (!S.st.collections.some(c => c.id === parent) || colDepth(parent) >= MAX_DEPTH)) parent = null;
  const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, fonts: [...new Set(ids)], parent };
  S.st.collections.push(c);
  if (parent) revealCollection(parent);
  save('collections');
  emit('data');
  return c;
}
export function addToCollection(cid, ids) {
  const c = S.st.collections.find(x => x.id === cid);
  if (!c) return;
  const set = new Set(c.fonts);
  const before = set.size;
  ids.forEach(id => set.add(id));
  c.fonts = [...set];
  save('collections');
  emit('data');
  toast(t('{n} font “{name}” koleksiyonuna eklendi', { n: set.size - before, name: c.name }));
}
// deep: alt koleksiyonlardan da çıkarır (üst görünümde görünen her font gerçekten çıksın diye).
export function removeFromCollection(cid, ids, deep = false) {
  const idx = colIndex();
  if (!idx.byId.has(cid)) return;
  const rm = new Set(ids);
  for (const id of deep ? subtreeIds(cid, idx) : [cid]) {
    const c = idx.byId.get(id);
    c.fonts = c.fonts.filter(f => !rm.has(f));
  }
  save('collections');
  emit('data');
}
// Alt koleksiyonlardan birinde bu fontlardan biri var mı (çıkarmadan önce sormak için).
export function inSubcollections(cid, ids) {
  const idx = colIndex();
  const set = new Set(ids);
  return subtreeIds(cid, idx).slice(1).some(id => idx.byId.get(id).fonts.some(f => set.has(f)));
}
export function renameCollection(cid, name) {
  const c = S.st.collections.find(x => x.id === cid);
  if (c && name) { c.name = name; save('collections'); emit('data'); }
}
// Alt koleksiyonlar silinmez, bir üst düzeye çıkar (silinenin üstüne ya da üst düzeye).
export function deleteCollection(cid) {
  const gone = S.st.collections.find(x => x.id === cid);
  if (!gone) return;
  const up = gone.parent && gone.parent !== cid && S.st.collections.some(x => x.id === gone.parent) ? gone.parent : null;
  for (const c of S.st.collections) if (c.parent === cid) c.parent = up;
  S.st.collections = S.st.collections.filter(x => x.id !== cid);
  if (isOpenKey('c:' + cid)) setOpenKey('c:' + cid, false);
  if (S.view.type === 'collection' && S.view.id === cid) S.view = { type: 'all' };
  save('collections');
  emit('data');
}

// ---------- Etiketler ----------
export function tagsOf(key) { return S.st.tags[key] || []; }
export function setTags(key, tags) {
  const clean = [...new Set(tags.map(t => t.trim()).filter(Boolean))];
  if (clean.length) S.st.tags[key] = clean; else delete S.st.tags[key];
  save('tags');
  emit('data');
}
export function allTags() {
  const m = new Map();
  for (const [k, list] of Object.entries(S.st.tags)) {
    if (!S.famByKey.has(k)) continue;
    for (const t of list) m.set(t, (m.get(t) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], LANG));
}
export function renameTag(oldName, newName) {
  for (const k of Object.keys(S.st.tags)) {
    S.st.tags[k] = [...new Set(S.st.tags[k].map(t => t === oldName ? newName : t).filter(Boolean))];
    if (!S.st.tags[k].length) delete S.st.tags[k];
  }
  if (S.view.type === 'tag' && S.view.tag === oldName) S.view = newName ? { type: 'tag', tag: newName } : { type: 'all' };
  save('tags');
  emit('data');
}

// ---------- Görünüm filtreleme ----------
export function stylePredicate(view) {
  switch (view.type) {
    case 'recent': return f => S.recentSet.has(f.id);
    case 'favorites': return f => S.favSet.has(f.id);
    case 'active': return f => S.activeSet.has(f.id);
    case 'inactive': return f => !S.activeSet.has(f.id);
    case 'collection': {
      const set = S.st.collections.some(x => x.id === view.id) ? collectionFontIds(view.id) : new Set();
      return f => set.has(f.id);
    }
    case 'provider': return f => f.source === view.id;
    case 'folder': {
      if (!view.sub) return f => f.folderId === view.id;
      const sub = view.sub, pre = sub + '\\';
      return f => f.folderId === view.id && (f.rel === sub || (f.rel !== undefined && f.rel.startsWith(pre)));
    }
    case 'glyph': return f => S.glyphResult && S.glyphResult.ids.has(f.id);
    default: return null;
  }
}

function superMatch(fam) {
  const sf = S.sf;
  if (sf.cats.size && !sf.cats.has(fam.category)) return false;
  if (sf.source !== 'all' && fam.source !== sf.source) return false;
  if (sf.variable && !fam.variable) return false;
  if (sf.italic && !fam.hasItalic) return false;
  if (sf.mono && !fam.mono) return false;
  if (fam.styles.length < sf.minStyles) return false;
  if (sf.subset && !fam.subsets.includes(sf.subset)) return false;
  if (sf.designer && !fam.designer.toLowerCase().includes(sf.designer.toLowerCase())) return false;
  const r = fam.rep;
  if (!matches(r, sf.measures)) return false;
  if ((sf.thick[0] > 1 || sf.thick[1] < 10) && !(r.thickness >= sf.thick[0] && r.thickness <= sf.thick[1])) return false;
  if ((sf.width[0] > 1 || sf.width[1] < 10) && !(r.width >= sf.width[0] && r.width <= sf.width[1])) return false;
  return true;
}

export function superActive() {
  const sf = S.sf, d = defaultSuper();
  return S.superOn && (hasLimits(sf.measures) || sf.cats.size || sf.source !== 'all' || sf.variable || sf.italic || sf.mono || sf.minStyles > 1 || sf.subset || sf.designer ||
    sf.thick[0] !== d.thick[0] || sf.thick[1] !== d.thick[1] || sf.width[0] !== d.width[0] || sf.width[1] !== d.width[1]);
}

// Görünür aile listesi: [{fam, styles}] (styles: görünüme uyan stiller)
export function visibleFamilies() {
  const pred = stylePredicate(S.view);
  const q = S.query.trim().toLowerCase();
  const tagView = S.view.type === 'tag' ? S.view.tag : null;
  const useSuper = superActive();
  const out = [];
  for (const fam of S.families) {
    if (tagView && !tagsOf(fam.key).includes(tagView)) continue;
    if (q) {
      const tags = tagsOf(fam.key);
      if (!(fam.lower.includes(q) || fam.olower.includes(q) || fam.designer.toLowerCase().includes(q) || fam.category.toLowerCase().includes(q) || tags.some(t => t.toLowerCase().includes(q)))) continue;
    }
    if (useSuper && !superMatch(fam)) continue;
    const styles = pred ? fam.styles.filter(pred) : fam.styles;
    if (!styles.length) continue;
    out.push({ fam, styles });
  }
  const sort = S.st.settings.sort;
  const cmpName = (a, b) => a.fam.family.localeCompare(b.fam.family, 'en', { sensitivity: 'base' });
  if (sort === 'za') out.sort((a, b) => cmpName(b, a));
  else if (sort === 'popular') out.sort((a, b) => (a.fam.popularity ?? 1e9) - (b.fam.popularity ?? 1e9) || cmpName(a, b));
  else if (sort === 'newest') out.sort((a, b) => (b.fam.dateAdded || '').localeCompare(a.fam.dateAdded || '') || cmpName(a, b));
  else if (sort === 'styles') out.sort((a, b) => b.fam.styles.length - a.fam.styles.length || cmpName(a, b));
  else if (sort === 'recent' ) {
    const t = new Map(S.st.recent.map(r => [r.id, r.t]));
    const ft = x => Math.max(0, ...x.styles.map(s => t.get(s.id) || 0));
    out.sort((a, b) => ft(b) - ft(a) || cmpName(a, b));
  } else out.sort(cmpName);
  if (S.view.type === 'recent' && sort === 'az') {
    const t = new Map(S.st.recent.map(r => [r.id, r.t]));
    const ft = x => Math.max(0, ...x.styles.map(s => t.get(s.id) || 0));
    out.sort((a, b) => ft(b) - ft(a));
  }
  return out;
}

export function countFor(view) {
  const pred = stylePredicate(view);
  if (!pred) return S.fonts.length;
  let n = 0;
  for (const f of S.fonts) if (pred(f)) n++;
  return n;
}
