// Paylaşılan durum ve veri işlemleri.
import { debounce, toast } from './ui.js';
import { t, LANG } from './i18n.js';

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
  superOn: false,
  sf: defaultSuper(),
  selection: new Set(),   // aile anahtarları
  lastClicked: null,
  page: 'fonts',
  listeners: new Set()
};

export function defaultSuper() {
  return { cats: new Set(), thick: [1, 10], width: [1, 10], minStyles: 1, variable: false, italic: false, mono: false, source: 'all', subset: '', designer: '' };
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
    if (f.source === 'local' && f.relParts === undefined) setRel(f, roots.get(f.folderId));
    const k = famKey(f);
    let fam = map.get(k);
    if (!fam) {
      fam = { key: k, family: f.family, source: f.source, styles: [], category: f.category || '', designer: f.designer || '', popularity: f.popularity, dateAdded: f.dateAdded, subsets: f.subsets || [], variable: false, mono: false, formats: new Set() };
      map.set(k, fam);
    }
    fam.styles.push(f);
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
  if (['collections', 'favorites', 'tags'].includes(key)) syncLater();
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
export function newCollection(name, ids = []) {
  const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, fonts: [...new Set(ids)] };
  S.st.collections.push(c);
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
export function removeFromCollection(cid, ids) {
  const c = S.st.collections.find(x => x.id === cid);
  if (!c) return;
  const rm = new Set(ids);
  c.fonts = c.fonts.filter(id => !rm.has(id));
  save('collections');
  emit('data');
}
export function renameCollection(cid, name) {
  const c = S.st.collections.find(x => x.id === cid);
  if (c && name) { c.name = name; save('collections'); emit('data'); }
}
export function deleteCollection(cid) {
  S.st.collections = S.st.collections.filter(x => x.id !== cid);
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
      const c = S.st.collections.find(x => x.id === view.id);
      const set = new Set(c ? c.fonts : []);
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
  if ((sf.thick[0] > 1 || sf.thick[1] < 10) && !(r.thickness >= sf.thick[0] && r.thickness <= sf.thick[1])) return false;
  if ((sf.width[0] > 1 || sf.width[1] < 10) && !(r.width >= sf.width[0] && r.width <= sf.width[1])) return false;
  return true;
}

export function superActive() {
  const sf = S.sf, d = defaultSuper();
  return S.superOn && (sf.cats.size || sf.source !== 'all' || sf.variable || sf.italic || sf.mono || sf.minStyles > 1 || sf.subset || sf.designer ||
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
      if (!(fam.lower.includes(q) || fam.designer.toLowerCase().includes(q) || fam.category.toLowerCase().includes(q) || tags.some(t => t.toLowerCase().includes(q)))) continue;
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
