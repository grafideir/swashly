import { icons, hydrateIcons, setIcon } from './icons.js';
import { $, $$, esc, toast, progress, openMenu, menuAt, closeMenu, openPopover, closePopover, prompt, confirmDialog, debounce, closeModal } from './ui.js';
import { S, api, loadSnapshot, replaceFonts, setFolderAuto, onChange, emit, setActive, toggleStyles, stateOf, toggleFavorite, newCollection, addToCollection,
  removeFromCollection, renameCollection, deleteCollection, tagsOf, allTags, renameTag, visibleFamilies, countFor, saveSettings,
  defaultSuper, superActive, save, syncSets, folderTree, treeNode, isOpenKey, setOpenKey,
  MAX_DEPTH, collectionTree, collectionChoices, collectionUnions, colDepth, moveTargets, moveCollection, canMoveCollection, inSubcollections,
  canFixFamily, revertFixes } from './state.js';
import { openFamilyFix } from './familyfix.js';
import { requestFace, setWanted, onFaceState } from './fontload.js';
import * as pages from './pages.js';
import { emptyLimits, hasLimits, measureFields, updateLimits } from './discovery.js';
import { initUpdates } from './update.js';
import { t, translateDom, LOCALE } from './i18n.js';
import { applyTheme, watchSystemTheme } from './theme.js';
import { initMotion, applyEffects, pulseActivation, updateDot, popFavorite } from './motion.js';

const DEFAULT_TEXT = 'The quick brown fox jumps over the lazy dog.';
const PRESETS = [
  DEFAULT_TEXT,
  'Pijamalı hasta yağız şoföre çabucak güvendi.',
  'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ',
  'abcçdefgğhıijklmnoöprsştuüvyz',
  '0123456789 ₺$€£ %&@#?!',
  'Sphinx of black quartz, judge my vow.',
  'Hamburgefonstiv'
];

hydrateIcons();
translateDom();
initMotion();

// ---------- Başlatma ----------
api.on('progress', p => progress(p));
api.on('maximized', m => setIcon($('[data-win="max"]'), m ? 'winRestore' : 'winMax'));
// Açılışta arka planda yeniden yüklenen aktif fontlar; arayüz hazır değilse açılışta uygulanır.
let earlySync = null;
function applyActiveSync(r) { S.st.active = r.active; S.st.recent = r.recent; syncSets(); emit('active'); }
api.on('active-sync', r => { if (S.st) applyActiveSync(r); else earlySync = r; });
api.on('notice', msg => toast(msg, 6000));
api.on('auto-activated', r => {
  S.st.active = r.active; S.st.recent = r.recent; syncSets(); emit('active');
  toast(t('{file}: {n} font otomatik etkinleştirildi', { file: r.file, n: r.ids.length }));
  pages.logAuto(r.file, r.ids);
});
// Kitaplık klasöründe font eklendi/silindi (canlı izleme): seçim ve kaydırma korunur.
// Arayüz hazır değilse (açılışta otomatik klasör) açılışta uygulanır.
let earlyLibrary = null;
api.on('library-changed', r => { if (S.st) applyLibraryChange(r); else earlyLibrary = r; });
function applyLibraryChange(r) {
  S.st.active = r.active;
  S.st.recent = r.recent;
  replaceFonts(r.fonts);
  fillMetrics();
  for (const k of [...S.selection]) if (!S.famByKey.has(k)) S.selection.delete(k);
  dropStaleView();
  const top = list.scrollTop;
  renderSidebar();
  layoutList(true);
  list.scrollTop = top;
  pages.onLibraryChange();
  if (r.quiet) return;
  const parts = [];
  const auto = r.autoActivated || 0;
  if (r.activated) parts.push(t('{n} font yeniden etkinleştirildi', { n: r.activated }));
  if (auto) parts.push(t('{n} yeni font etkinleştirildi', { n: auto }));
  if (r.added > auto) parts.push(t('{n} yeni font', { n: r.added - auto }));
  if (r.removed) parts.push(t('{n} font kaldırıldı', { n: r.removed }));
  if (parts.length) toast(r.name + ': ' + parts.join(', '), 5000);
}

// Yalnızca ölçüsüz bir eski önbellek varsa tamamla. Arada kitaplık
// değişmişse önceki yanıtı yeni satırların üzerine yazma.
async function fillMetrics() {
  const fonts = S.fonts;
  S.measuring = fonts.some(f => f.source === 'local' && !f.metrics);
  if (!S.measuring) return;
  try {
    const rows = await api.fillMetrics();
    if (fonts !== S.fonts) return;
    const updates = new Map(rows);
    for (const f of fonts) if (updates.has(f.id)) f.metrics = updates.get(f.id);
  } catch { /* kitaplık ölçüsüz de kullanılabilir */ }
  finally {
    if (fonts === S.fonts) {
      S.measuring = false;
      if (S.superOn) layoutList(true);
      pages.onMetrics();
    }
  }
}

async function boot() {
  const snap = await api.init();
  loadSnapshot(snap);
  if (earlySync) { applyActiveSync(earlySync); earlySync = null; }
  if (earlyLibrary) { applyLibraryChange(earlyLibrary); earlyLibrary = null; }
  applySettings();
  watchSystemTheme(() => S.st.settings.theme);
  renderSidebar();
  layoutList(true);
  $('#loading').hidden = true;
  if (!S.measuring) fillMetrics();
  initUpdates();
  if (snap.notice) toast(snap.notice, 8000);
  else if (!snap.fonts.length) toast(t('Klasör ekleyerek veya Google sağlayıcısını açarak başlayın'));
}

// Seçili klasör ya da alt klasör artık yoksa (font kalmadı, klasör kaldırıldı) "Tüm fontlar"a dönülür.
function dropStaleView() {
  if (S.view.type === 'folder' && !treeNode(S.view)) S.view = { type: 'all' };
}

function reload(snap) {
  if (!snap) return;
  loadSnapshot(snap);
  fillMetrics();
  S.selection.clear();
  dropStaleView();
  renderSidebar();
  layoutList(true);
  pages.refresh();
}
pages.init({ reload, refreshAll: () => { renderSidebar(); layoutList(true); }, refreshList: () => layoutList(true), openDetail: key => pages.openDetail(key), showFontsPage });

onChange(what => {
  renderSidebar();
  if (what === 'active') refreshDots(); else layoutList(true);
  pages.onStateChange(what);
});

// ---------- Ayarlar ----------
function applySettings() {
  const st = S.st.settings;
  document.body.className = document.body.className.replace(/\balign-\S+/g, '').trim();
  document.body.classList.add('align-' + (st.align || 'left'));
  applyTheme(st.theme);
  applyEffects(st.effects);
  document.body.classList.toggle('no-sidebar', st.sidebar === false);
  document.body.style.setProperty('--lh', String(st.lineHeight || 1.25));
  $('#sizeSlider').value = st.size;
  $('#sizeLabel').textContent = st.size + 'px';
  updateSliderFill();
  $('#previewText').value = st.previewText || '';
  setIcon($('#viewBtn'), st.view === 'grid' ? 'viewGrid' : 'viewList');
  setIcon($('#alignBtn'), { left: 'alignLeft', center: 'alignCenter', right: 'alignRight' }[st.align || 'left']);
  $('#invertBtn').classList.toggle('on', !!st.invert);
  $('#list').classList.toggle('inverted', !!st.invert);
  const list = $('#list');
  list.style.setProperty('--pcolor', st.color || '');
  list.style.background = st.bg || '';
  if (st.invert) list.style.background = '';
}

function updateSliderFill() {
  const sl = $('#sizeSlider');
  sl.style.setProperty('--p', ((sl.value - sl.min) / (sl.max - sl.min) * 100) + '%');
}

export function previewLang(t) { return /[çğışöüÇĞİŞÖÜ]/.test(t) ? 'tr' : 'en'; }

export function previewText() {
  return S.st.settings.previewText || DEFAULT_TEXT;
}

// ---------- Kenar çubuğu ----------
// Ağaç öğeleri (klasörler, koleksiyonlar): tw = 'open' | 'closed' | 'none' (açma oku), depth = girinti.
// Görünür girinti en fazla 4 basamak: çok derin yollar kenar çubuğunu taşırmaz.
const TIP_DOT = esc(t('Tümünü etkinleştir / devre dışı bırak'));
const TIP_AUTO = esc(t('Yeni fontlar otomatik etkinleşir'));
function sideItem({ view, name, count, dot, title, icon, auto, tw, twKey, depth, attrs }) {
  const active = sameView(view, S.view) ? ' active' : '';
  const ico = icon ? `<span class="si-ico">${icons[icon]}</span>` : '';
  const dotHtml = dot === undefined ? '' : `<span class="dot ${dot}" data-dot title="${TIP_DOT}"></span>`;
  const autoHtml = auto ? `<span class="auto-mark" title="${TIP_AUTO}">${icons.target}</span>` : '';
  const twHtml = tw === undefined ? '' : tw === 'none' ? '<span class="tw"></span>' : `<span class="tw ${tw}" data-tw="${esc(twKey)}">${icons.chevDown}</span>`;
  const ind = depth ? ` style="--ind:${Math.min(depth, 4)}"` : '';
  return `<div class="side-item${active}" data-view='${esc(JSON.stringify(view))}' title="${esc(title || '')}"${ind}${attrs || ''}>${twHtml}${ico}<span class="name">${esc(name)}</span>${autoHtml}<span class="count">${count}</span>${dotHtml}</div>`;
}

function sameView(a, b) {
  return a.type === b.type && (a.id || a.tag || '') === (b.id || b.tag || '') && (a.sub || '') === (b.sub || '');
}

const byName = (a, b) => a.name.localeCompare(b.name, LOCALE, { numeric: true, sensitivity: 'base' });

// Klasörler: kök klasörler kayıt sırasıyla, alt klasörler ada göre; yalnızca açık düğümlerin altı çizilir.
function folderItems() {
  const roots = folderTree();
  const out = [];
  const walk = (node, folder, depth) => {
    for (const ch of [...node.children.values()].sort(byName)) {
      const key = 'f:' + folder.id + '|' + ch.key;
      const open = ch.children.size > 0 && isOpenKey(key);
      out.push(sideItem({ view: { type: 'folder', id: folder.id, sub: ch.key }, name: ch.name, count: ch.ids.length, dot: stateOf(ch.ids), title: ch.path, icon: 'folder', depth, tw: ch.children.size ? (open ? 'open' : 'closed') : 'none', twKey: key }));
      if (open) walk(ch, folder, depth + 1);
    }
  };
  for (const f of S.st.folders) {
    const node = roots.get(f.id);
    const key = 'f:' + f.id + '|';
    const open = node.children.size > 0 && isOpenKey(key);
    out.push(sideItem({ view: { type: 'folder', id: f.id }, name: node.name, count: node.ids.length, dot: stateOf(node.ids), title: f.path, icon: 'folder', auto: f.autoActivate === true, tw: node.children.size ? (open ? 'open' : 'closed') : 'none', twKey: key }));
    if (open) walk(node, f, 1);
  }
  return out.join('');
}

// Koleksiyonlar: ağaç sırasıyla; sayı ve anahtar alt koleksiyonlardaki fontları da kapsar.
function collectionItems() {
  const unions = collectionUnions();
  const out = [];
  const hidden = new Set(); // kapalı bir üstün altında kalanlar
  for (const x of collectionTree()) {
    const c = x.c;
    if (x.parent && (hidden.has(x.parent) || !isOpenKey('c:' + x.parent))) { hidden.add(c.id); continue; }
    const key = 'c:' + c.id;
    const ids = [...unions.get(c.id)].filter(id => S.byId.has(id));
    out.push(sideItem({ view: { type: 'collection', id: c.id }, name: c.name, count: ids.length, dot: stateOf(ids), icon: 'collection', title: x.depth > 1 ? x.path : '',
      depth: x.depth - 1, tw: x.hasKids ? (isOpenKey(key) ? 'open' : 'closed') : 'none', twKey: key, attrs: ' draggable="true"' }));
  }
  return out.join('');
}

export function renderSidebar() {
  const closed = S.st.settings.sectionsClosed || {};
  $$('.side-section').forEach(sec => sec.classList.toggle('closed', !!closed[sec.dataset.section]));
  const lib = [
    { view: { type: 'all' }, name: t('Tüm fontlar'), count: countFor({ type: 'all' }), icon: 'library' },
    { view: { type: 'recent' }, name: t('Son kullanılanlar'), count: countFor({ type: 'recent' }), icon: 'clock' },
    { view: { type: 'favorites' }, name: t('Favoriler'), count: countFor({ type: 'favorites' }), icon: 'star' },
    { view: { type: 'active' }, name: t('Etkin'), count: countFor({ type: 'active' }), icon: 'power' },
    { view: { type: 'inactive' }, name: t('Etkin değil'), count: countFor({ type: 'inactive' }), icon: 'circle' }
  ];
  if (S.glyphResult) lib.push({ view: { type: 'glyph' }, name: t('Glif “{c}” içerenler', { c: S.glyphResult.char }), count: countFor({ type: 'glyph' }), icon: 'glyph' });
  $('#libraryNav').innerHTML = lib.map(sideItem).join('');

  $('#collectionsNav').innerHTML = collectionItems();

  const gCount = S.fonts.filter(f => f.source === 'google').length;
  const gOn = S.st.providers.google !== false;
  $('#providersNav').innerHTML = sideItem({ view: { type: 'provider', id: 'google' }, name: 'Google Fonts', count: gOn ? gCount : t('kapalı'), dot: gOn ? 'on' : '', icon: 'globe', title: t('Google Fonts — anahtarla açıp kapatın') });

  $('#foldersNav').innerHTML = S.st.folders.length ? folderItems() : `<div class="side-empty">${esc(t('Henüz klasör yok'))}</div>`;

  const tags = allTags();
  $('#tagsNav').innerHTML = tags.length ? tags.map(([tag, n]) => sideItem({ view: { type: 'tag', tag }, name: tag, count: n, icon: 'hash' })).join('') : `<div class="side-empty">${esc(t('Etiket yok'))}</div>`;
}

$('#sidebar').addEventListener('click', e => {
  const h = e.target.closest('.side-section h3');
  if (h) {
    const sec = h.parentElement.dataset.section;
    const closed = S.st.settings.sectionsClosed || (S.st.settings.sectionsClosed = {});
    closed[sec] = !closed[sec];
    saveSettings();
    renderSidebar();
    return;
  }
  const tw = e.target.closest('[data-tw]');
  if (tw) { setOpenKey(tw.dataset.tw, !isOpenKey(tw.dataset.tw)); renderSidebar(); return; }
  const item = e.target.closest('.side-item');
  if (!item) return;
  const view = JSON.parse(item.dataset.view);
  if (e.target.closest('[data-dot]')) { dotClick(view); return; }
  setView(view);
});

function viewStyles(view) {
  const saved = S.view;
  S.view = view;
  const ids = [];
  const fams = visibleFamiliesFor(view);
  S.view = saved;
  for (const x of fams) for (const s of x.styles) ids.push(s.id);
  return ids;
}
function visibleFamiliesFor(view) {
  const q = S.query, so = S.superOn;
  S.query = ''; S.superOn = false;
  const saved = S.view; S.view = view;
  const r = visibleFamilies();
  S.view = saved; S.query = q; S.superOn = so;
  return r;
}

async function dotClick(view) {
  if (view.type === 'provider') {
    const on = S.st.providers.google === false;
    $('#loading').hidden = false;
    reload(await api.toggleProvider('google', on));
    $('#loading').hidden = true;
    return;
  }
  if (view.type === 'favorites' || view.type === 'inactive' || view.type === 'active') {
    const ids = viewStyles(view);
    if (view.type === 'active') return confirmDialog(t('Tümünü devre dışı bırak'), t('{n} aktif font devre dışı bırakılsın mı?', { n: ids.length }), t('Devre dışı bırak')).then(ok => ok && setActive(ids, false));
    if (view.type === 'inactive') return;
    return setActive(ids, !ids.every(id => S.activeSet.has(id)));
  }
  const ids = viewStyles(view);
  if (!ids.length) return;
  if (ids.length > 300 && !ids.every(id => S.activeSet.has(id))) {
    if (!await confirmDialog(t('Çok sayıda font'), t('{n} font etkinleştirilecek. Devam edilsin mi?', { n: ids.length }), t('Etkinleştir'))) return;
  }
  setActive(ids, !ids.every(id => S.activeSet.has(id)));
}

function setView(view) {
  S.view = view;
  S.selection.clear();
  showFontsPage();
  renderSidebar();
  layoutList(true);
  $('#list').scrollTop = 0;
}

$('#sidebar').addEventListener('dblclick', e => {
  const item = e.target.closest('.side-item');
  if (!item || e.target.closest('[data-tw], [data-dot]')) return;
  const view = JSON.parse(item.dataset.view);
  if (view.type === 'collection') startRename(item, view.id);
});

function startRename(item, cid) {
  const c = S.st.collections.find(x => x.id === cid);
  const nameEl = $('.name', item);
  const input = document.createElement('input');
  input.className = 'rename';
  input.value = c.name;
  item.draggable = false; // ad yazılırken fareyle metin seçilebilsin
  nameEl.replaceWith(input);
  input.focus(); input.select();
  const done = ok => { if (ok && input.value.trim()) renameCollection(cid, input.value.trim()); else renderSidebar(); };
  input.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); };
  input.onblur = () => done(true);
}

$('#sidebar').addEventListener('contextmenu', e => {
  const item = e.target.closest('.side-item');
  if (!item) return;
  e.preventDefault();
  const view = JSON.parse(item.dataset.view);
  const ids = () => viewStyles(view);
  const famsOf = () => visibleFamiliesFor(view);
  const common = [
    { label: t('Tümünü etkinleştir'), icon: 'check', action: () => setActive(ids(), true) },
    { label: t('Tümünü devre dışı bırak'), icon: 'x', action: () => setActive(ids(), false) }
  ];
  let items = [];
  if (view.type === 'collection') {
    const c = S.st.collections.find(x => x.id === view.id);
    if (!c) return;
    const full = colDepth(c.id) >= MAX_DEPTH;
    const kids = S.st.collections.filter(x => x.parent === c.id).length;
    const targets = moveTargets(c.id);
    const top = canMoveCollection(c.id, null);
    items = [...common, { sep: true },
      { label: t('Yeniden adlandır'), action: () => startRename(item, view.id) },
      { label: t('Alt koleksiyon ekle…'), icon: 'plusCircle', disabled: full, title: full ? t('En fazla 5 düzey') : '', action: async () => { const n = await prompt(t('Alt koleksiyon adı')); if (n) newCollection(n, [], c.id); } },
      top || targets.length ? { label: t('Taşı'), submenu: [
        top ? { label: t('Üst düzey'), action: () => moveCollection(c.id, null) } : null,
        top && targets.length ? { sep: true } : null,
        ...targets.map(x => ({ label: x.label, icon: 'collection', action: () => moveCollection(c.id, x.id) }))] } : null,
      { label: t('Font dosyalarını dışa aktar…'), icon: 'download', action: () => api.exportFonts(ids(), c.name).then(r => r && toast(t('{n} dosya dışa aktarıldı', { n: r.count }))) },
      { label: t('CSS olarak dışa aktar…'), icon: 'code', action: () => pages.exportCss(famsOf(), c.name) },
      { label: t('Yazdır / PDF'), icon: 'print', action: () => pages.printSpecimen(famsOf(), c.name) },
      { label: t('Karşılaştır'), icon: 'compare', action: () => pages.openCompare(famsOf()) },
      { sep: true },
      { label: t('Koleksiyonu sil'), action: async () => {
        const text = kids ? t('“{name}” silinsin mi? Alt koleksiyonları ({n}) bir üst düzeye taşınır. Fontlar silinmez.', { name: c.name, n: kids }) : t('“{name}” silinsin mi? Fontlar silinmez.', { name: c.name });
        if (await confirmDialog(t('Koleksiyonu sil'), text, t('Sil'))) deleteCollection(c.id);
      } }];
  } else if (view.type === 'folder' && view.sub) {
    // Alt klasör: kitaplıktan kaldırma ve otomatik etkinleştirme yalnızca kök klasörde.
    const node = treeNode(view);
    if (!node) return;
    items = [...common, { sep: true },
      { label: t('Klasörü Gezgin’de aç'), icon: 'folder', action: () => api.openPath(node.path) },
      { label: t('Font dosyalarını dışa aktar…'), icon: 'download', action: () => api.exportFonts(ids(), node.name).then(r => r && toast(t('{n} dosya dışa aktarıldı', { n: r.count }))) }];
  } else if (view.type === 'folder') {
    const folder = S.st.folders.find(f => f.id === view.id);
    items = [...common, { sep: true },
      { label: t('Yeniden tara'), icon: 'sync', action: async () => reload(await api.rescan()) },
      { label: t('Klasörü Gezgin’de aç'), icon: 'folder', action: () => api.openPath ? api.openPath(folder.path) : api.showInFolder(S.fonts.find(f => f.folderId === folder.id)?.id) },
      { label: t('Font dosyalarını dışa aktar…'), icon: 'download', action: () => api.exportFonts(ids(), folder.path.split(/[\\/]/).pop()) },
      { sep: true },
      { label: t('Yeni fontları otomatik etkinleştir'), checked: folder.autoActivate === true, disabled: !!folder.autoBlocked, title: folder.autoBlocked ? t('Senkron klasöründe kullanılamaz') : t('Bu klasöre sonradan gelen fontlar kendiliğinden etkinleşir'), action: async () => { if (await setFolderAuto(folder.id, folder.autoActivate !== true)) toast(t('Senkron klasöründe kullanılamaz')); } },
      { sep: true },
      { label: t('Klasörü kitaplıktan kaldır'), action: async () => { if (await confirmDialog(t('Klasörü kaldır'), t('Klasör kitaplıktan kaldırılsın mı? Dosyalar diskte kalır.'), t('Kaldır'))) reload(await api.removeFolder(folder.id)); } }];
  } else if (view.type === 'tag') {
    items = [...common, { sep: true },
      { label: t('Etiketi yeniden adlandır'), action: async () => { const n = await prompt(t('Etiketi yeniden adlandır'), view.tag); if (n) renameTag(view.tag, n); } },
      { label: t('Etiketi sil'), action: () => renameTag(view.tag, '') }];
  } else if (view.type === 'provider') {
    items = [{ label: S.st.providers.google === false ? t('Google’ı aç') : t('Google’ı kapat'), action: () => dotClick(view) },
      { label: t('Kataloğu yenile'), icon: 'sync', action: async () => { $('#loading').hidden = false; reload(await api.refreshProvider()); $('#loading').hidden = true; } }];
  } else if (view.type === 'favorites') {
    items = common;
  } else items = common;
  openMenu(items, e.clientX, e.clientY);
});

// Koleksiyon oluşturma
$('#newCollection').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.value.trim()) {
    const ids = [...S.selection].flatMap(k => S.famByKey.get(k)?.styles.map(s => s.id) || []);
    const c = newCollection(e.target.value.trim(), ids);
    e.target.value = '';
    e.target.blur();
    toast(ids.length ? t('“{name}” oluşturuldu ({n} font)', { name: c.name, n: ids.length }) : t('“{name}” oluşturuldu', { name: c.name }));
  }
  if (e.key === 'Escape') { e.target.value = ''; e.target.blur(); }
});

// Sürükle-bırak: koleksiyonu başka bir koleksiyonun altına ya da "Koleksiyonlar" başlığına (üst düzey).
// Sürüklenen koleksiyon değişkende tutulur: gerçek sürüklemede veri yalnızca bırakınca okunabilir.
const COL_TYPE = 'text/x-swashly-collection';
let dragCol = null;
const clearDrop = () => $$('.drop').forEach(x => x.classList.remove('drop'));
function colDropTarget(e) {
  const head = e.target.closest?.('[data-section="collections"] > h3');
  if (head) return { el: head, parent: null };
  const item = e.target.closest?.('#collectionsNav .side-item');
  return item ? { el: item, parent: JSON.parse(item.dataset.view).id } : null;
}
const draggingCol = e => dragCol && e.dataTransfer && e.dataTransfer.types.includes(COL_TYPE);
$('#collectionsNav').addEventListener('dragstart', e => {
  const item = e.target.closest?.('.side-item');
  if (!item) return;
  dragCol = JSON.parse(item.dataset.view).id;
  e.dataTransfer.setData(COL_TYPE, dragCol);
  e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragend', () => { dragCol = null; clearDrop(); });
$('#sidebar').addEventListener('dragover', e => {
  if (draggingCol(e)) {
    const to = colDropTarget(e);
    clearDrop();
    if (to && canMoveCollection(dragCol, to.parent)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; to.el.classList.add('drop'); }
    else e.dataTransfer.dropEffect = 'none';
    return;
  }
  const item = e.target.closest('.side-item');
  if (!item || !e.dataTransfer.types.includes('text/x-swashly-fonts')) return;
  const view = JSON.parse(item.dataset.view);
  if (view.type !== 'collection' && view.type !== 'favorites' && view.type !== 'tag') return;
  e.preventDefault();
  $$('.side-item.drop').forEach(x => x.classList.remove('drop'));
  item.classList.add('drop');
});
$('#sidebar').addEventListener('dragleave', e => { e.target.closest?.('.side-item, .side-section > h3')?.classList.remove('drop'); });
$('#sidebar').addEventListener('drop', e => {
  if (draggingCol(e)) {
    e.preventDefault();
    e.stopPropagation();
    const to = colDropTarget(e), id = dragCol;
    dragCol = null;
    clearDrop();
    if (to) moveCollection(id, to.parent);
    return;
  }
  const item = e.target.closest('.side-item');
  $$('.side-item.drop').forEach(x => x.classList.remove('drop'));
  if (!item) return;
  const data = e.dataTransfer.getData('text/x-swashly-fonts');
  if (!data) return;
  e.preventDefault();
  e.stopPropagation();
  const keys = JSON.parse(data);
  const view = JSON.parse(item.dataset.view);
  const ids = keys.flatMap(k => S.famByKey.get(k)?.styles.map(s => s.id) || []);
  if (view.type === 'collection') addToCollection(view.id, ids);
  else if (view.type === 'favorites') { const fav = new Set(S.st.favorites); ids.forEach(i => fav.add(i)); S.st.favorites = [...fav]; syncSets(); save('favorites'); emit('data'); }
  else if (view.type === 'tag') { for (const k of keys) { const t = tagsOf(k); if (!t.includes(view.tag)) S.st.tags[k] = [...t, view.tag]; } save('tags'); emit('data'); }
});

$('#addFolderBtn').onclick = async () => reload(await api.addFolder());

// ---------- Araç çubuğu ----------
$('#viewBtn').onclick = () => { const st = S.st.settings; st.view = st.view === 'grid' ? 'list' : 'grid'; saveSettings(); applySettings(); layoutList(true); };
$('#invertBtn').onclick = () => { S.st.settings.invert = !S.st.settings.invert; saveSettings(); applySettings(); };
$('#alignBtn').onclick = () => { const st = S.st.settings; st.align = { left: 'center', center: 'right', right: 'left' }[st.align || 'left']; saveSettings(); applySettings(); };
// Kaydırıcı çok hızlı oynatıldığında listeyi her olayda değil, karede bir kez yeniden çiz.
let sizeFrame = 0;
$('#sizeSlider').addEventListener('input', e => {
  S.st.settings.size = +e.target.value;
  $('#sizeLabel').textContent = e.target.value + 'px';
  updateSliderFill();
  saveSettings();
  if (sizeFrame) return;
  sizeFrame = requestAnimationFrame(() => { sizeFrame = 0; layoutList(true); pages.onPreviewChange(); });
});
$('#resetBtn').onclick = () => {
  Object.assign(S.st.settings, { size: 42, previewText: DEFAULT_TEXT, align: 'left', invert: false, color: '', bg: '', lineHeight: 1.25 });
  saveSettings(); applySettings(); layoutList(true); pages.onPreviewChange();
};
$('#previewText').addEventListener('input', debounce(e => {
  S.st.settings.previewText = e.target.value;
  saveSettings();
  layoutList(true);
  pages.onPreviewChange();
}, 120));
$('#presetBtn').onclick = e => {
  const r = e.currentTarget.getBoundingClientRect();
  openMenu(PRESETS.map(t => ({ label: t.length > 48 ? t.slice(0, 46) + '…' : t, checked: t === previewText(), action: () => {
    S.st.settings.previewText = t; $('#previewText').value = t; saveSettings(); layoutList(true); pages.onPreviewChange();
  } })), r.right - 320, r.bottom + 6);
};

// Satır aralığı: arayüz dilinin ondalık ayırıcısıyla, iki basamak (1,25 / 1.25).
const fmtLh = v => Number(v).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const COLORS = ['', '#ffffff', '#dcdcdc', '#9a9a9a', '#111111', '#ff5c5c', '#ffb340', '#ffe14d', '#3fd06b', '#4cc4ff', '#5b8cff', '#b06bff', '#ff6bd5'];
const BGS = ['', '#000000', '#161616', '#2a2a2a', '#ffffff', '#f6f1e6', '#1c2541', '#2d1b33', '#12291b'];
$('#colorBtn').onclick = e => {
  const st = S.st.settings;
  const sw = (list, cur, attr) => list.map(c => `<button data-${attr}="${c}" class="${c === (cur || '') ? 'on' : ''}" title="${c || esc(t('Varsayılan'))}" style="background:${c || 'linear-gradient(135deg,var(--bg) 45%,#e44 50%,var(--bg) 55%)'}"></button>`).join('');
  openPopover(e.currentTarget, `
    <h4>${t('Metin rengi')}</h4><div class="swatches">${sw(COLORS, st.color, 'c')}</div>
    <div class="row2">${t('Özel:')} <input type="color" id="pcCustom" value="${st.color || '#dcdcdc'}"></div>
    <h4>${t('Arka plan')}</h4><div class="swatches">${sw(BGS, st.bg, 'b')}</div>
    <div class="row2">${t('Özel:')} <input type="color" id="pbCustom" value="${st.bg || '#161616'}"></div>
    <h4>${t('Satır aralığı')}</h4><div class="row2"><input type="range" id="plh" min="0.8" max="2" step="0.05" value="${st.lineHeight || 1.25}"><span id="plhVal">${fmtLh(st.lineHeight || 1.25)}</span></div>`, pop => {
    const apply = () => { saveSettings(); applySettings(); layoutList(true); pages.onPreviewChange(); };
    pop.onclick = ev => {
      const c = ev.target.closest('[data-c]'), b = ev.target.closest('[data-b]');
      if (c) { st.color = c.dataset.c; apply(); $$('[data-c]', pop).forEach(x => x.classList.toggle('on', x === c)); }
      if (b) { st.bg = b.dataset.b; st.invert = false; apply(); $$('[data-b]', pop).forEach(x => x.classList.toggle('on', x === b)); }
    };
    $('#pcCustom', pop).oninput = ev => { st.color = ev.target.value; apply(); };
    $('#pbCustom', pop).oninput = ev => { st.bg = ev.target.value; st.invert = false; apply(); };
    $('#plh', pop).oninput = ev => { st.lineHeight = +ev.target.value; $('#plhVal', pop).textContent = fmtLh(st.lineHeight); apply(); };
  });
};

// ---------- Başlık çubuğu ----------
$$('[data-win]').forEach(b => b.onclick = () => api.win(b.dataset.win));
$('#railToggle').onclick = () => { S.st.settings.sidebar = S.st.settings.sidebar === false; saveSettings(); applySettings(); layoutList(true); };
$$('.rail-btn[data-page]').forEach(b => b.onclick = () => {
  const p = b.dataset.page;
  if (p === 'fonts') showFontsPage(); else pages.showPage(p);
  $$('.rail-btn[data-page]').forEach(x => x.classList.toggle('active', x === b));
});
function showFontsPage() {
  pages.hideAll();
  $$('.rail-btn[data-page]').forEach(x => x.classList.toggle('active', x.dataset.page === 'fonts'));
}

$('#appMenuBtn').onclick = e => menuAt(e.currentTarget, [
  { label: t('Font klasörü ekle…'), icon: 'folderPlus', key: 'Ctrl+O', action: async () => reload(await api.addFolder()) },
  { label: t('Font eşleştir'), icon: 'type', action: () => pages.openPair() },
  { label: t('Klasörleri yeniden tara'), icon: 'sync', action: async () => reload(await api.rescan()) },
  { label: t('Belgedeki fontları etkinleştir…'), icon: 'target', action: () => pages.autoFromFile() },
  { sep: true },
  { label: t('Tüm aktif fontları devre dışı bırak'), icon: 'x', action: () => dotClick({ type: 'active' }) },
  { label: t('Yeni koleksiyon…'), icon: 'collection', action: async () => { const n = await prompt(t('Yeni koleksiyon adı')); if (n) newCollection(n); } },
  { sep: true },
  { label: t('Ayarlar'), icon: 'dots', key: 'Ctrl+,', action: () => { pages.showPage('settings'); markRail('settings'); } },
  { label: t('Kısayollar'), icon: 'help', action: () => pages.showHelp() },
  { label: t('Geliştirici araçları'), icon: 'code', key: 'Ctrl+Shift+I', action: () => api.win('devtools') }
]);
function markRail(p) { $$('.rail-btn[data-page]').forEach(x => x.classList.toggle('active', x.dataset.page === p)); }
$('#helpBtn').onclick = () => pages.showHelp();

$('#sortBtn').onclick = e => {
  const st = S.st.settings;
  const opt = (v, l) => ({ label: l, checked: st.sort === v, action: () => { st.sort = v; saveSettings(); layoutList(true); } });
  menuAt(e.currentTarget, [{ header: t('Sıralama') }, opt('az', t('Ada göre (A→Z)')), opt('za', t('Ada göre (Z→A)')), opt('popular', t('Popülerlik (Google)')), opt('newest', t('En yeni eklenen')), opt('styles', t('Stil sayısı')), opt('recent', t('Son kullanılan'))]);
};

const onSearch = debounce(() => { layoutList(true); $('#list').scrollTop = 0; }, 90);
$('#search').addEventListener('input', e => {
  S.query = e.target.value;
  $('#searchClear').hidden = !S.query;
  showFontsPage();
  onSearch();
});
$('#searchClear').onclick = () => { $('#search').value = ''; S.query = ''; $('#searchClear').hidden = true; layoutList(true); };

// ---------- SuperSearch ----------
const CATS = ['Sans Serif', 'Serif', 'Display', 'Handwriting', 'Monospace'];
const CAT_TR = { 'Sans Serif': 'Sans Serif', Serif: 'Serif', Display: t('Dekoratif'), Handwriting: t('El yazısı'), Monospace: t('Eşaralıklı') };
const SUBSETS = ['latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'arabic', 'hebrew', 'vietnamese', 'devanagari', 'thai', 'japanese', 'korean', 'chinese-simplified'];
$('#superBtn').onclick = () => {
  showFontsPage();
  S.superOn = !S.superOn;
  $('#superBtn').classList.toggle('on', S.superOn);
  renderSuper();
  layoutList(true);
};
function renderSuper() {
  const p = $('#superPanel');
  p.hidden = !S.superOn;
  if (!S.superOn) return;
  const sf = S.sf;
  p.innerHTML = `
    <div class="sp-field"><label>${t('Kategori')}</label><div class="chips">${CATS.map(c => `<button class="chip ${sf.cats.has(c) ? 'on' : ''}" data-cat="${c}">${CAT_TR[c]}</button>`).join('')}</div></div>
    <div class="sp-field"><label>${t('Kalınlık (Google)')}</label><div class="range-pair"><span>${sf.thick[0]}</span><input type="range" min="1" max="10" value="${sf.thick[0]}" data-r="thick0"><input type="range" min="1" max="10" value="${sf.thick[1]}" data-r="thick1"><span>${sf.thick[1]}</span></div></div>
    <div class="sp-field"><label>${t('Genişlik (Google)')}</label><div class="range-pair"><span>${sf.width[0]}</span><input type="range" min="1" max="10" value="${sf.width[0]}" data-r="width0"><input type="range" min="1" max="10" value="${sf.width[1]}" data-r="width1"><span>${sf.width[1]}</span></div></div>
    <div class="sp-field"><label>${t('Özellikler')}</label>
      <label class="check"><input type="checkbox" data-k="variable" ${sf.variable ? 'checked' : ''}>${t('Değişken fontlar')}</label>
      <label class="check"><input type="checkbox" data-k="italic" ${sf.italic ? 'checked' : ''}>${t('İtalik stili olanlar')}</label>
      <label class="check"><input type="checkbox" data-k="mono" ${sf.mono ? 'checked' : ''}>${t('Eşaralıklı')}</label></div>
    <div class="sp-field"><label>${t('Kaynak')}</label><select data-s="source"><option value="all">${t('Tümü')}</option><option value="google" ${sf.source === 'google' ? 'selected' : ''}>Google</option><option value="local" ${sf.source === 'local' ? 'selected' : ''}>${t('Yerel klasörler')}</option></select>
      <label style="margin-top:10px">${t('Alfabe / dil desteği')}</label><select data-s="subset"><option value="">${t('Hepsi')}</option>${SUBSETS.map(s => `<option ${sf.subset === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    <div class="sp-field"><label>${t('En az stil sayısı')}</label><input type="number" min="1" max="30" value="${sf.minStyles}" data-s="minStyles">
      <label style="margin-top:10px">${t('Tasarımcı')}</label><input type="text" value="${esc(sf.designer)}" data-s="designer" placeholder="${esc(t('ör. Christian Robertson'))}"></div>
    <div class="measure-box"><strong>${t('Yerel font ölçüleri')} <span id="measureStatus"></span></strong>
      <div class="measure-grid">${measureFields(sf.measures)}</div></div>
    <div class="sp-actions"><button class="btn ghost" id="spReset">${t('Filtreleri sıfırla')}</button><span style="color:var(--muted);font-size:12px" id="spCount"></span></div>`;
  updateSuperCount();
}
function updateSuperCount() {
  const c = $('#spCount');
  if (c) c.textContent = superActive() ? t('{n} aile eşleşti', { n: lastFams.length }) : '';
  const status = $('#measureStatus');
  if (status) status.textContent = S.measuring ? t('Ölçüm sürüyor, sonuçlar henüz eksik olabilir.') : '';
}
$('#superPanel').addEventListener('click', e => {
  const c = e.target.closest('[data-cat]');
  if (c) { const s = S.sf.cats; s.has(c.dataset.cat) ? s.delete(c.dataset.cat) : s.add(c.dataset.cat); c.classList.toggle('on'); layoutList(true); updateSuperCount(); }
  if (e.target.id === 'spReset') { S.sf = defaultSuper(); renderSuper(); layoutList(true); }
});
$('#superPanel').addEventListener('input', e => {
  const t = e.target, sf = S.sf;
  // Google'ın 1–10 puanları yerel ölçülerle birlikte uygulanamaz.
  if (t.dataset.measure) {
    updateLimits(t, sf.measures);
    if (hasLimits(sf.measures) && sf.source === 'google') sf.source = $('#superPanel [data-s="source"]').value = 'all';
  }
  if ((t.dataset.measure && hasLimits(sf.measures)) || (t.dataset.s === 'source' && t.value === 'local')) {
    sf.thick = [1, 10]; sf.width = [1, 10];
    for (const el of $$('#superPanel [data-r]')) {
      const i = +el.dataset.r.slice(-1);
      el.value = i ? 10 : 1;
      el.parentElement.querySelectorAll('span')[i].textContent = el.value;
    }
  }
  if (t.dataset.r || (t.dataset.s === 'source' && t.value === 'google')) {
    sf.measures = emptyLimits();
    for (const el of $$('#superPanel [data-measure]')) el.value = '';
  }
  if (t.dataset.r) {
    if (sf.source === 'local') sf.source = $('#superPanel [data-s="source"]').value = 'all';
    const [k, i] = [t.dataset.r.slice(0, -1), +t.dataset.r.slice(-1)];
    sf[k][i] = +t.value;
    if (sf[k][0] > sf[k][1]) { if (i === 0) sf[k][1] = sf[k][0]; else sf[k][0] = sf[k][1]; }
    const spans = t.parentElement.querySelectorAll('span');
    t.parentElement.querySelectorAll('input')[1 - i].value = sf[k][1 - i];
    spans[0].textContent = sf[k][0]; spans[1].textContent = sf[k][1];
  }
  if (t.dataset.k) sf[t.dataset.k] = t.checked;
  if (t.dataset.s) sf[t.dataset.s] = t.dataset.s === 'minStyles' ? Math.max(1, +t.value || 1) : t.value;
  layoutList(true);
  updateSuperCount();
});

// ---------- Sanal liste ----------
const list = $('#list');
const spacer = $('#listSpacer');
let lastFams = [];
let geo = { rowH: 100, cols: 1, cardW: 0, cardH: 0, gap: 14, pad: 20 };
const rendered = new Map();   // key -> element
let renderVersion = 0;

export function layoutList(rebuild) {
  if (!S.st) return;
  lastFams = visibleFamilies();
  if (S.superOn) updateSuperCount();
  const st = S.st.settings;
  const size = st.size;
  const lh = st.lineHeight || 1.25;
  const width = list.clientWidth;
  if (st.view === 'grid') {
    const target = Math.max(230, Math.min(620, size * 6.2));
    const inner = width - geo.pad * 2;
    const cols = Math.max(1, Math.floor((inner + geo.gap) / (target + geo.gap)));
    const cardW = (inner - (cols - 1) * geo.gap) / cols;
    const lines = Math.max(1, Math.min(4, Math.round(140 / (size * lh)) + 1));
    const cardH = Math.round(68 + lines * size * lh);
    geo = { ...geo, cols, cardW, cardH, rowH: cardH + geo.gap, lines };
  } else {
    geo = { ...geo, cols: 1, rowH: Math.round(size * (lh + 0.05) + 44) };
  }
  const rows = Math.ceil(lastFams.length / geo.cols);
  spacer.style.height = (rows * geo.rowH + 10) + 'px';
  if (rebuild) { renderVersion++; }
  renderList();
  renderBulk();
  renderViewTitle();
  const empty = $('#listEmpty');
  empty.hidden = lastFams.length > 0;
  if (!lastFams.length) {
    empty.innerHTML = emptyMessage();
    const b = $('button', empty);
    if (b) b.onclick = async () => reload(await api.addFolder());
  }
}

function emptyMessage() {
  if (S.query || superActive()) return t('Eşleşen font bulunamadı.');
  switch (S.view.type) {
    case 'favorites': return t('Henüz favori yok.') + '<br>' + t('Bir fontun üzerindeki ☆ simgesine tıklayın.');
    case 'active': return t('Aktif font yok.') + '<br>' + t('Bir fontun sağındaki anahtara tıklayarak etkinleştirin.');
    case 'recent': return t('Son kullanılan font yok.');
    case 'collection': return t('Bu koleksiyon boş.') + '<br>' + t('Fontları buraya sürükleyin veya sağ tıklayıp “Koleksiyona ekle”yi seçin.');
    case 'folder': return t('Bu klasörde font bulunamadı.');
    default: return S.fonts.length ? t('Gösterilecek font yok.') : t('Kitaplığınız boş.') + `<br><button>${t('Font klasörü ekle')}</button>`;
  }
}

function renderViewTitle() {
  const el = $('#viewTitle');
  if (S.view.type === 'glyph' && S.glyphResult) {
    el.hidden = false;
    el.innerHTML = `<b>${esc(t('“{c}” glifini içeren fontlar', { c: S.glyphResult.char }))}</b><span>${t('{n} aile', { n: lastFams.length })}</span><button id="clearGlyph">${t('Temizle')}</button>`;
    $('#clearGlyph').onclick = () => { S.glyphResult = null; setView({ type: 'all' }); };
  } else el.hidden = true;
}

function renderList() {
  const top = list.scrollTop;
  const h = list.clientHeight;
  const firstRow = Math.max(0, Math.floor(top / geo.rowH) - 2);
  const lastRow = Math.ceil((top + h) / geo.rowH) + 2;
  const start = firstRow * geo.cols;
  const end = Math.min(lastFams.length, (lastRow + 1) * geo.cols);
  const need = new Set();
  const wantedIds = [];
  const text = previewText();
  const st = S.st.settings;
  for (let i = start; i < end; i++) {
    const item = lastFams[i];
    const key = item.fam.key;
    need.add(key);
    let el = rendered.get(key);
    if (!el || el._v !== renderVersion) {
      const nel = buildItem(item, text, st);
      if (el) el.replaceWith(nel); else spacer.appendChild(nel);
      el = nel;
      el._v = renderVersion;
      rendered.set(key, el);
    }
    el._item = item;
    const row = Math.floor(i / geo.cols), col = i % geo.cols;
    if (st.view === 'grid') {
      el.style.top = (row * geo.rowH + 4) + 'px';
      el.style.left = (geo.pad + col * (geo.cardW + geo.gap)) + 'px';
    } else el.style.top = (row * geo.rowH) + 'px';
    wantedIds.push(item.fam.rep.id);
  }
  for (const [k, el] of rendered) if (!need.has(k)) { el.remove(); rendered.delete(k); }
  setWanted(wantedIds);
  // Önceden kuyruktan düşen (görünmez olan) yüzleri yeniden iste.
  for (let i = start; i < end; i++) requestFace(lastFams[i].fam.rep);
}

// Satırlardaki düğme ipuçları: her satırda yeniden çevrilmesin.
const TT = { fav: esc(t('Favori')), collect: esc(t('Koleksiyona ekle')), open: esc(t('Ayrıntılar ve glifler')), more: esc(t('Diğer')), toggle: esc(t('Etkinleştir / devre dışı bırak')) };

function buildItem(item, text, st) {
  const { fam, styles } = item;
  const grid = st.view === 'grid';
  const el = document.createElement('div');
  el.className = (grid ? 'card' : 'row') + (S.selection.has(fam.key) ? ' selected' : '');
  el.dataset.key = fam.key;
  el.draggable = true;
  if (grid) { el.style.width = geo.cardW + 'px'; el.style.height = geo.cardH + 'px'; }
  else el.style.height = geo.rowH + 'px';
  const face = requestFace(fam.rep);
  const ids = styles.map(s => s.id);
  const dot = stateOf(ids);
  const fav = ids.every(id => S.favSet.has(id));
  const tags = tagsOf(fam.key);
  const color = st.invert ? '' : (st.color ? `color:${st.color};` : '');
  const clamp = grid ? `-webkit-line-clamp:${geo.lines};` : '';
  const pending = face.status === 'ready' ? '' : face.status === 'failed' ? ' failed' : ' pending';
  const src = fam.source === 'google' ? 'Google' : t('Yerel');
  el.innerHTML = `<div class="row-main"><div class="meta"><span class="fam" data-act="open">${esc(fam.family)}</span><span class="badge">${esc(fam.format)}</span><span class="cnt">${t('{n} stil', { n: styles.length })}</span><span class="src">${src}</span>${fav ? `<span class="star">${icons.starFill}</span>` : ''}${tags.slice(0, 3).map(tag => `<span class="tagchip">#${esc(tag)}</span>`).join('')}</div>
    <div class="preview${pending}" lang="${previewLang(text)}" data-alias="${face.alias}" style="font-family:'${face.alias}',sans-serif;font-size:${st.size}px;${color}${clamp}">${esc(text)}</div></div>
    <div class="row-side"><span class="acts">
    <button data-act="fav" title="${TT.fav}">${icons[fav ? 'starFill' : 'star']}</button>
    <button data-act="collect" title="${TT.collect}">${icons.collection}</button>
    <button data-act="open" title="${TT.open}">${icons.info}</button>
    <button data-act="more" title="${TT.more}">${icons.more}</button></span>
    <span class="dot ${dot}" data-act="toggle" title="${TT.toggle}"></span></div>`;
  return el;
}

onFaceState((alias, status) => {
  $$(`.preview[data-alias="${alias}"]`).forEach(el => { el.classList.remove('pending'); if (status === 'failed') el.classList.add('failed'); });
});

function refreshDots() {
  const newlyOn = [];
  for (const el of rendered.values()) {
    const item = el._item;
    if (!item) continue;
    const d = $('.dot', el);
    updateDot(d, stateOf(item.styles.map(s => s.id)), newlyOn);
  }
  // Toplu etkinleştirmede görsel yığılma olmasın: en fazla 6 görünür satırda ışık dalgası.
  if (newlyOn.length && newlyOn.length <= 6) newlyOn.forEach(pulseActivation);
}

let raf = 0;
list.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; renderList(); }); });
new ResizeObserver(debounce(() => layoutList(true), 60)).observe(list);

function itemFromEvent(e) {
  const el = e.target.closest('.row, .card');
  return el ? { el, key: el.dataset.key, item: el._item } : null;
}

function targetFamilies(key) {
  const keys = S.selection.has(key) && S.selection.size > 1 ? [...S.selection] : [key];
  return keys.map(k => lastFams.find(x => x.fam.key === k) || { fam: S.famByKey.get(k), styles: S.famByKey.get(k)?.styles || [] }).filter(x => x.fam);
}

list.addEventListener('click', e => {
  const hit = itemFromEvent(e);
  if (!hit) return;
  const act = e.target.closest('[data-act]')?.dataset.act;
  const { key, item } = hit;
  if (act === 'toggle') { toggleStyles(item.styles); return; }
  if (act === 'fav') {
    toggleFavorite(item.styles);
    popFavorite(rendered.get(key)?.querySelector('[data-act="fav"]'));
    return;
  }
  if (act === 'collect') { collectMenu(targetFamilies(key), e.clientX, e.clientY); return; }
  if (act === 'more') { itemMenu(key, e.clientX, e.clientY); return; }
  if (e.ctrlKey || e.metaKey) { S.selection.has(key) ? S.selection.delete(key) : S.selection.add(key); S.lastClicked = key; updateSelection(); return; }
  if (e.shiftKey && S.lastClicked) {
    const a = lastFams.findIndex(x => x.fam.key === S.lastClicked), b = lastFams.findIndex(x => x.fam.key === key);
    if (a >= 0 && b >= 0) { for (let i = Math.min(a, b); i <= Math.max(a, b); i++) S.selection.add(lastFams[i].fam.key); updateSelection(); return; }
  }
  if (S.selection.size) { S.selection.clear(); updateSelection(); }
  S.lastClicked = key;
  pages.openDetail(key, item.styles);
});

list.addEventListener('contextmenu', e => {
  const hit = itemFromEvent(e);
  if (!hit) return;
  e.preventDefault();
  itemMenu(hit.key, e.clientX, e.clientY);
});

list.addEventListener('dragstart', e => {
  const hit = itemFromEvent(e);
  if (!hit) return;
  const keys = S.selection.has(hit.key) ? [...S.selection] : [hit.key];
  e.dataTransfer.setData('text/x-swashly-fonts', JSON.stringify(keys));
  e.dataTransfer.effectAllowed = 'copy';
});

function updateSelection() {
  for (const el of rendered.values()) el.classList.toggle('selected', S.selection.has(el.dataset.key));
  renderBulk();
}

// Üst koleksiyon görünümünde alt koleksiyonların fontları da görünür: çıkarınca onlardan da çıkar, önce sorulur.
async function removeFromView(cid, ids) {
  const c = S.st.collections.find(x => x.id === cid);
  if (!c) return;
  if (inSubcollections(cid, ids) && !await confirmDialog(t('Koleksiyondan çıkar'), t('Seçilen fontlar “{name}” koleksiyonundan ve alt koleksiyonlarından çıkarılsın mı? Fontlar silinmez.', { name: c.name }), t('Çıkar'))) return;
  removeFromCollection(cid, ids, true);
}

function collectMenu(fams, x, y) {
  const ids = fams.flatMap(f => f.styles.map(s => s.id));
  const inView = S.view.type === 'collection' ? S.view.id : null;
  openMenu([
    { header: t('Koleksiyona ekle') },
    ...collectionChoices().map(c => ({ label: c.label, icon: 'collection', action: () => addToCollection(c.id, ids) })),
    { sep: true },
    { label: t('Yeni koleksiyon…'), icon: 'plusCircle', action: async () => { const n = await prompt(t('Yeni koleksiyon adı')); if (n) { newCollection(n, ids); toast(t('“{name}” oluşturuldu', { name: n })); } } },
    inView ? { label: t('Bu koleksiyondan çıkar'), icon: 'x', action: () => removeFromView(inView, ids) } : null
  ], x, y);
}

export function itemMenu(key, x, y) {
  const fams = targetFamilies(key);
  const styles = fams.flatMap(f => f.styles);
  const ids = styles.map(s => s.id);
  const many = fams.length > 1;
  const allOn = ids.every(id => S.activeSet.has(id));
  const fav = ids.every(id => S.favSet.has(id));
  const fam = fams[0].fam;
  const inCollection = S.view.type === 'collection' ? S.view.id : null;
  openMenu([
    many ? { header: t('{n} aile seçili', { n: fams.length }) } : null,
    { label: allOn ? t('Devre dışı bırak') : t('Etkinleştir'), icon: allOn ? 'x' : 'check', action: () => setActive(ids, !allOn) },
    { label: fav ? t('Favorilerden çıkar') : t('Favorilere ekle'), icon: fav ? 'starFill' : 'star', action: () => toggleFavorite(styles) },
    { label: t('Koleksiyona ekle'), icon: 'collection', submenu: [
      ...collectionChoices().map(c => ({ label: c.label, action: () => addToCollection(c.id, ids) })),
      ...(S.st.collections.length ? [{ sep: true }] : []),
      { label: t('Yeni koleksiyon…'), action: async () => { const n = await prompt(t('Yeni koleksiyon adı')); if (n) newCollection(n, ids); } }
    ] },
    inCollection ? { label: t('Koleksiyondan çıkar'), icon: 'x', action: () => removeFromView(inCollection, ids) } : null,
    { label: t('Etiket ekle…'), icon: 'tag', action: async () => {
      const v = await prompt(t('Etiket(ler) — virgülle ayırın'));
      if (v) { for (const f of fams) { S.st.tags[f.fam.key] = [...new Set([...tagsOf(f.fam.key), ...v.split(',').map(x => x.trim()).filter(Boolean)])]; } save('tags'); emit('data'); }
    } },
    // Ad yalnızca Swashly'de düzeltilir; font dosyasına dokunulmaz.
    !many && canFixFamily(fam) ? { label: t('Aile adını düzelt…'), action: () => openFamilyFix({ fam, done: pages.onFixed }) } : null,
    fams.some(x => x.fam.fixed) ? { label: t('Özgün ada döndür'), action: () => pages.onFixed(revertFixes(fams.flatMap(x => x.fam.styles))) } : null,
    { sep: true },
    !many ? { label: t('Ayrıntılar ve glifler'), icon: 'info', action: () => pages.openDetail(key, fams[0].styles) } : null,
    fams.length <= 2 ? { label: t('Font eşleştir'), icon: 'type', action: () => pages.openPair(fams) } : null,
    !many && fam.source === 'local' ? { label: t('Benzer fontlar'), icon: 'sparkle', action: () => pages.openPair(fams, true) } : null,
    many ? { label: t('Karşılaştır'), icon: 'compare', action: () => pages.openCompare(fams) } : null,
    { label: t('CSS’i kopyala'), icon: 'code', action: () => pages.copyCss(fams) },
    { label: t('Dosyaları dışa aktar…'), icon: 'download', action: () => api.exportFonts(ids, many ? 'Swashly' : fam.family).then(r => r && toast(t('{n} dosya dışa aktarıldı', { n: r.count }))) },
    { label: t('Yazdır / PDF'), icon: 'print', action: () => pages.printSpecimen(fams, many ? t('Seçim') : fam.family) },
    !many ? { label: fam.source === 'google' ? t('Google Fonts’ta aç / dosyayı göster') : t('Dosyayı Gezgin’de göster'), icon: 'folder', action: () => api.showInFolder(fams[0].styles[0].id) } : null
  ], x, y);
}

function renderBulk() {
  const bar = $('#bulkBar');
  const n = S.selection.size;
  bar.hidden = n === 0;
  if (!n) return;
  bar.innerHTML = `<b>${t('{n} aile seçildi', { n })}</b>
    <button class="btn" data-b="on">${icons.check}${t('Etkinleştir')}</button>
    <button class="btn" data-b="off">${icons.x}${t('Devre dışı')}</button>
    <button class="btn" data-b="fav">${icons.star}${t('Favori')}</button>
    <button class="btn" data-b="col">${icons.collection}${t('Koleksiyona ekle')}</button>
    ${n <= 2 ? `<button class="btn" data-b="pair">${icons.type}${t('Font eşleştir')}</button>` : ''}
    ${n > 1 ? `<button class="btn" data-b="cmp" title="${esc(t('Seçili aileleri aynı metinle yan yana gösterir'))}">${icons.compare}${t('Karşılaştır')}</button>` : ''}
    <button class="btn" data-b="more">${icons.more}</button>
    <button class="btn ghost" data-b="clear">${t('Seçimi temizle')}</button>`;
}
$('#bulkBar').addEventListener('click', e => {
  const b = e.target.closest('[data-b]')?.dataset.b;
  if (!b) return;
  const fams = [...S.selection].map(k => lastFams.find(x => x.fam.key === k) || { fam: S.famByKey.get(k), styles: S.famByKey.get(k).styles });
  const styles = fams.flatMap(f => f.styles);
  const ids = styles.map(s => s.id);
  if (b === 'on') setActive(ids, true);
  if (b === 'off') setActive(ids, false);
  if (b === 'fav') toggleFavorite(styles);
  if (b === 'col') collectMenu(fams, e.clientX, e.clientY);
  if (b === 'pair') pages.openPair(fams);
  if (b === 'cmp') pages.openCompare(fams);
  if (b === 'more') itemMenu([...S.selection][0], e.clientX, e.clientY);
  if (b === 'clear') { S.selection.clear(); updateSelection(); }
});

// ---------- Klavye ----------
document.addEventListener('keydown', e => {
  const inInput = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key === 'Escape') {
    closeMenu(); closePopover(); closeModal();
    if (pages.isOpen()) { showFontsPage(); return; }
    if (S.selection.size) { S.selection.clear(); updateSelection(); }
    return;
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#search').focus(); $('#search').select(); }
  if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); api.addFolder().then(reload); }
  if (e.ctrlKey && e.key === ',') { e.preventDefault(); pages.showPage('settings'); markRail('settings'); }
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'i') api.win('devtools');
  if (e.ctrlKey && e.key.toLowerCase() === 'g') { e.preventDefault(); const st = S.st.settings; st.view = st.view === 'grid' ? 'list' : 'grid'; saveSettings(); applySettings(); layoutList(true); }
  if (e.ctrlKey && e.key.toLowerCase() === 't') { e.preventDefault(); $('#previewText').focus(); $('#previewText').select(); }
  if (e.ctrlKey && e.key.toLowerCase() === 'b') { e.preventDefault(); $('#railToggle').click(); }
  if (inInput || document.activeElement?.isContentEditable) return;
  if (e.ctrlKey && e.key.toLowerCase() === 'a' && !pages.isOpen()) { e.preventDefault(); lastFams.forEach(x => S.selection.add(x.fam.key)); updateSelection(); }
  if ((e.key === '+' || e.key === '=') && !e.ctrlKey) { bumpSize(4); }
  if (e.key === '-' && !e.ctrlKey) { bumpSize(-4); }
});
function bumpSize(d) {
  const sl = $('#sizeSlider');
  sl.value = Math.max(8, Math.min(200, +sl.value + d));
  sl.dispatchEvent(new Event('input'));
}

// ---------- Dosya bırakma ----------
let dragDepth = 0;
window.addEventListener('dragenter', e => { if (e.dataTransfer.types.includes('Files')) { dragDepth++; $('#dropHint').hidden = false; } });
window.addEventListener('dragleave', e => { if (e.dataTransfer.types.includes('Files') && --dragDepth <= 0) { dragDepth = 0; $('#dropHint').hidden = true; } });
// Pencereye bırakılan hiçbir şey (bağlantı, metin, dosya) sayfayı başka yere götürmesin.
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', async e => {
  e.preventDefault();
  if (!e.dataTransfer.files.length) return;
  dragDepth = 0;
  $('#dropHint').hidden = true;
  const paths = [...e.dataTransfer.files].map(f => api.pathForFile ? api.pathForFile(f) : f.path).filter(Boolean);
  if (!paths.length) return;
  if (pages.current() === 'auto') { pages.autoFromPaths(paths); return; }
  reload(await api.addFolder(paths));
  toast(t('Kitaplığa eklendi'));
});

boot().catch(err => {
  console.error(err);
  $('#loading').innerHTML = `<div style="max-width:520px;text-align:center">${t('Yükleme hatası:')}<br><code>${esc(err.message)}</code></div>`;
});
