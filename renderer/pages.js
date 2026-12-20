// Detay, glif, otomatik aktivasyon ve ayarlar sayfaları; CSS, yazdırma.
import { icons, hydrateIcons } from './icons.js';
import { $, $$, esc, toast, openMenu, menuAt, openModal, closeModal, prompt, copyText, confirmDialog } from './ui.js';
import { S, api, setActive, toggleStyles, stateOf, toggleFavorite, newCollection, addToCollection, tagsOf, setTags, saveSettings, emit, syncSets } from './state.js';
import { ensureFace, requestFace } from './fontload.js';
import { updateStatusText } from './update.js';

let ctx = null;
let currentPage = null;
let detail = null;   // { key, tab, styleId, glyph: {...} }
const autoLog = [];

const PAGES = { detail: '#detailPage', glyphs: '#glyphsPage', auto: '#autoPage', settings: '#settingsPage' };

export function init(c) { ctx = c; }
export function isOpen() { return !!currentPage; }
export function current() { return currentPage; }

export function hideAll() {
  for (const sel of Object.values(PAGES)) $(sel).hidden = true;
  currentPage = null;
  detail = null;
}

export function showPage(p) {
  hideAll();
  currentPage = p;
  $(PAGES[p]).hidden = false;
  if (p === 'glyphs') renderGlyphSearch();
  if (p === 'auto') renderAuto();
  if (p === 'settings') renderSettings();
}

export function refresh() {
  if (currentPage === 'settings') renderSettings();
  if (currentPage === 'detail' && detail) {
    if (S.famByKey.has(detail.key)) renderDetail(); else ctx.showFontsPage();
  }
}

export function onStateChange(what) {
  if (currentPage === 'detail' && detail) {
    if (what === 'active') updateDetailDots(); else renderDetailHead();
  }
  if (currentPage === 'settings' && what === 'data') renderSettings();
}

export function onPreviewChange() {
  if (currentPage === 'detail' && detail && detail.tab === 'styles') renderDetailBody();
}

const text = () => S.st.settings.previewText || 'The quick brown fox jumps over the lazy dog.';

// =====================================================================
// Detay sayfası
// =====================================================================
export function openDetail(key, styles) {
  const fam = S.famByKey.get(key);
  if (!fam) return;
  hideAll();
  currentPage = 'detail';
  detail = { key, tab: 'styles', subset: styles && styles.length < fam.styles.length ? styles.map(s => s.id) : null, styleId: fam.rep.id, glyph: { block: '', q: '', limit: 600, sel: null } };
  $('#detailPage').hidden = false;
  renderDetail();
}

function famOf() { return S.famByKey.get(detail.key); }

function renderDetail() {
  const page = $('#detailPage');
  page.innerHTML = `<div class="page-head" id="dHead"></div>
    <div class="tabs">${[['styles', 'Stiller'], ['glyphs', 'Glifler'], ['info', 'Bilgi ve lisans'], ['css', 'CSS']].map(([k, l]) =>
      `<button class="tab ${detail.tab === k ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
    <div class="page-body" id="dBody"></div>`;
  $$('.tab', page).forEach(t => t.onclick = () => { detail.tab = t.dataset.tab; $$('.tab', page).forEach(x => x.classList.toggle('active', x === t)); renderDetailBody(); });
  renderDetailHead();
  renderDetailBody();
}

function renderDetailHead() {
  const fam = famOf();
  if (!fam) return;
  const ids = fam.styles.map(s => s.id);
  const st = stateOf(ids);
  const fav = ids.every(id => S.favSet.has(id));
  const face = requestFace(fam.rep, true);
  ensureFace(fam.rep);
  const src = fam.source === 'google' ? 'Google Fonts' : 'Yerel';
  $('#dHead').innerHTML = `<button class="icon-btn" id="dBack" title="Geri (Esc)">${icons.back}</button>
    <h1 style="font-family:'${face.alias}',sans-serif">${esc(fam.family)}</h1>
    <span class="sub">${src} · ${esc(fam.format)} · ${fam.styles.length} stil${fam.category ? ' · ' + esc(fam.category) : ''}${fam.variable ? ' · Değişken' : ''}</span>
    <span class="grow"></span>
    <button class="btn ${st === 'on' ? '' : 'primary'}" id="dToggle">${st === 'on' ? icons.x + 'Tümünü devre dışı bırak' : icons.check + 'Tümünü etkinleştir'}</button>
    <button class="icon-btn" id="dFav" title="Favori">${icons[fav ? 'starFill' : 'star']}</button>
    <button class="icon-btn" id="dCol" title="Koleksiyona ekle">${icons.collection}</button>
    <button class="icon-btn" id="dMore" title="Diğer">${icons.more}</button>`;
  $('#dBack').onclick = () => ctx.showFontsPage();
  $('#dToggle').onclick = () => toggleStyles(fam.styles);
  $('#dFav').onclick = () => toggleFavorite(fam.styles);
  $('#dCol').onclick = e => menuAt(e.currentTarget, [{ header: 'Koleksiyona ekle' },
    ...S.st.collections.map(c => ({ label: c.name, action: () => addToCollection(c.id, ids) })),
    { sep: true }, { label: 'Yeni koleksiyon…', action: async () => { const n = await prompt('Yeni koleksiyon adı'); if (n) newCollection(n, ids); } }]);
  $('#dMore').onclick = e => menuAt(e.currentTarget, [
    { label: 'Dosyaları dışa aktar…', icon: 'download', action: () => api.exportFonts(ids, fam.family).then(r => r && toast(`${r.count} dosya dışa aktarıldı`)) },
    { label: 'Yazdır / PDF', icon: 'print', action: () => printSpecimen([{ fam, styles: fam.styles }], fam.family) },
    { label: fam.source === 'google' ? 'Google Fonts’ta aç / dosyayı göster' : 'Dosyayı Gezgin’de göster', icon: 'folder', action: () => api.showInFolder(fam.rep.id) },
    fam.source === 'google' ? { label: 'Google Fonts sayfası', icon: 'info', action: () => api.openUrl('https://fonts.google.com/specimen/' + fam.family.replace(/ /g, '+')) } : null
  ]);
}

function updateDetailDots() {
  renderDetailHead();
  $$('#dBody .style-row').forEach(r => { const d = $('.dot', r); if (d) d.className = 'dot ' + (S.activeSet.has(r.dataset.id) ? 'on' : ''); });
}

function renderDetailBody() {
  const body = $('#dBody');
  if (!body) return;
  body.classList.toggle('noselect', detail.tab === 'glyphs');
  if (detail.tab === 'styles') return renderStyles(body);
  if (detail.tab === 'glyphs') return renderGlyphs(body);
  if (detail.tab === 'info') return renderInfo(body);
  if (detail.tab === 'css') return renderCssTab(body);
}

function renderStyles(body) {
  const fam = famOf();
  const st = S.st.settings;
  const color = st.color ? `color:${st.color};` : '';
  body.innerHTML = fam.styles.map(s => {
    const face = requestFace(s, true);
    return `<div class="style-row" data-id="${esc(s.id)}"><div class="meta"><span class="dot ${S.activeSet.has(s.id) ? 'on' : ''}" data-act="toggle"></span><span>${esc(s.style)}</span><span class="fmt">${s.weight}${s.italic ? ' · italik' : ''}</span>${S.favSet.has(s.id) ? '<span class="star">★</span>' : ''}</div>
      <div class="preview ${face.status === 'ready' ? '' : 'pending'}" lang="${/[çğışöüÇĞİŞÖÜ]/.test(text()) ? 'tr' : 'en'}" data-alias="${face.alias}" style="font-family:'${face.alias}',sans-serif;font-size:${st.size}px;${color}white-space:normal">${esc(text())}</div></div>`;
  }).join('');
  for (const s of fam.styles) ensureFace(s);
  body.onclick = e => {
    const row = e.target.closest('.style-row');
    if (row && e.target.closest('[data-act="toggle"]')) toggleStyles([S.byId.get(row.dataset.id)]);
  };
  body.oncontextmenu = e => {
    const row = e.target.closest('.style-row');
    if (!row) return;
    e.preventDefault();
    const f = S.byId.get(row.dataset.id);
    openMenu([
      { label: S.activeSet.has(f.id) ? 'Devre dışı bırak' : 'Etkinleştir', action: () => toggleStyles([f]) },
      { label: S.favSet.has(f.id) ? 'Favorilerden çıkar' : 'Favorilere ekle', action: () => toggleFavorite([f]) },
      { label: 'Koleksiyona ekle', submenu: S.st.collections.map(c => ({ label: c.name, action: () => addToCollection(c.id, [f.id]) })).concat([{ label: 'Yeni koleksiyon…', action: async () => { const n = await prompt('Yeni koleksiyon adı'); if (n) newCollection(n, [f.id]); } }]) },
      { label: 'Glifleri göster', action: () => { detail.styleId = f.id; detail.tab = 'glyphs'; renderDetail(); } },
      { label: 'Dosyayı göster', action: () => api.showInFolder(f.id) }
    ], e.clientX, e.clientY);
  };
}

// ---------- Glifler ----------
const BLOCKS = [
  ['Temel Latin', 0x20, 0x7f], ['Latin-1 Ek', 0x80, 0xff], ['Latin Genişletilmiş-A', 0x100, 0x17f], ['Latin Genişletilmiş-B', 0x180, 0x24f],
  ['IPA', 0x250, 0x2af], ['Aralık değiştiriciler', 0x2b0, 0x2ff], ['Birleşik işaretler', 0x300, 0x36f], ['Yunanca', 0x370, 0x3ff], ['Kiril', 0x400, 0x52f],
  ['Ermenice', 0x530, 0x58f], ['İbranice', 0x590, 0x5ff], ['Arapça', 0x600, 0x6ff], ['Devanagari', 0x900, 0x97f], ['Tay', 0xe00, 0xe7f],
  ['Gürcüce', 0x10a0, 0x10ff], ['Latin Genişletilmiş Ek', 0x1e00, 0x1eff], ['Yunanca Genişletilmiş', 0x1f00, 0x1fff], ['Genel noktalama', 0x2000, 0x206f],
  ['Üst ve alt simgeler', 0x2070, 0x209f], ['Para birimleri', 0x20a0, 0x20cf], ['Harf benzeri', 0x2100, 0x214f], ['Sayı biçimleri', 0x2150, 0x218f],
  ['Oklar', 0x2190, 0x21ff], ['Matematik işleçleri', 0x2200, 0x22ff], ['Teknik', 0x2300, 0x23ff], ['Kutu çizimi', 0x2500, 0x257f], ['Blok öğeler', 0x2580, 0x259f],
  ['Geometrik şekiller', 0x25a0, 0x25ff], ['Çeşitli semboller', 0x2600, 0x26ff], ['Dingbat', 0x2700, 0x27bf], ['CJK noktalama', 0x3000, 0x303f],
  ['Hiragana/Katakana', 0x3040, 0x30ff], ['CJK ideogramlar', 0x4e00, 0x9fff], ['Hangul', 0xac00, 0xd7af], ['Özel kullanım alanı', 0xe000, 0xf8ff],
  ['Alfabetik sunum', 0xfb00, 0xfb4f], ['Arapça sunum', 0xfb50, 0xfeff], ['Tam genişlik', 0xff00, 0xffef], ['Emoji ve semboller', 0x1f000, 0x1faff]
];
const TR_CHARS = 'çğıİöşüÇĞÖŞÜ';
const glyphFaceCache = new Map();

async function loadDetails(styleId) {
  if (detail.cache && detail.cache.id === styleId) return detail.cache;
  const d = await api.details(styleId);
  if (!d) throw new Error('Font okunamadı');
  let alias = glyphFaceCache.get(d.file);
  if (alias === undefined) {
    // Chromium, standart dışı ya da bozuk fontları güvenlik denetiminde (OTS) reddeder.
    // Bu durumda bilgi ve lisans yine gösterilir, yalnızca glif önizlemesi yapılamaz.
    const name = 'gx' + glyphFaceCache.size;
    try {
      const ff = new FontFace(name, `url("${d.url}")`);
      document.fonts.add(ff);
      await ff.load();
      alias = name;
    } catch { alias = null; }
    glyphFaceCache.set(d.file, alias);
  }
  d.alias = alias;
  d.id = styleId;
  d.cps = [...new Set(d.characterSet)].filter(cp => cp >= 0x20 && cp !== 0x7f && !(cp >= 0x80 && cp < 0xa0)).sort((a, b) => a - b);
  detail.cache = d;
  if (detail.cache.id === styleId) S.downloaded.add(styleId);
  return d;
}

const hex = cp => cp.toString(16).toUpperCase().padStart(4, '0');

function parseGlyphQuery(q) {
  q = q.trim();
  if (!q) return null;
  const m = q.match(/^(?:u\+|0x|\\u)([0-9a-f]{2,6})$/i);
  if (m) return new Set([parseInt(m[1], 16)]);
  const chars = [...q.replace(/\s+/g, '')].map(c => c.codePointAt(0));
  if (/^[0-9a-f]{4,6}$/i.test(q)) chars.push(parseInt(q, 16));
  return new Set(chars);
}

async function renderGlyphs(body) {
  const fam = famOf();
  body.innerHTML = `<div class="glyph-tools">
      <select id="gStyle">${fam.styles.map(s => `<option value="${esc(s.id)}" ${s.id === detail.styleId ? 'selected' : ''}>${esc(s.style)}</option>`).join('')}</select>
      <input id="gSearch" placeholder="Glif ara: karakter, U+00E7 …" value="${esc(detail.glyph.q)}" spellcheck="false">
      <select id="gBlock"><option value="">Tüm bloklar</option></select>
      <span id="gCount" style="color:var(--muted);font-size:12px"></span></div>
    <div class="glyph-layout"><div style="flex:1"><div class="glyph-grid" id="gGrid"><div style="padding:30px;color:var(--muted);background:var(--bg)">Glifler yükleniyor…</div></div><div id="gMore"></div></div><div class="glyph-inspect" id="gInspect"></div></div>`;
  $('#gStyle').onchange = e => { detail.styleId = e.target.value; detail.glyph.sel = null; renderGlyphs(body); };
  let d;
  try { d = await loadDetails(detail.styleId); } catch (e) { $('#gGrid').innerHTML = `<div class="glyph-msg">Glifler okunamadı: ${esc(e.message)}</div>`; return; }
  if (!body.isConnected || detail.tab !== 'glyphs') return;
  if (!d.alias) { $('#gGrid').innerHTML = `<div class="glyph-msg">Bu font önizlenemiyor: dosya tarayıcının font denetiminden geçemedi (bozuk ya da standart dışı olabilir). Bilgi ve lisans sekmesi yine de kullanılabilir.</div>`; return; }
  const blockSel = $('#gBlock');
  const counts = BLOCKS.map(([n, a, b]) => [n, d.cps.filter(cp => cp >= a && cp <= b).length]).filter(x => x[1]);
  blockSel.innerHTML = `<option value="">Tüm bloklar (${d.cps.length})</option>` + counts.map(([n, c]) => `<option value="${esc(n)}" ${detail.glyph.block === n ? 'selected' : ''}>${esc(n)} (${c})</option>`).join('');
  const draw = () => {
    let cps = d.cps;
    const blk = BLOCKS.find(b => b[0] === detail.glyph.block);
    if (blk) cps = cps.filter(cp => cp >= blk[1] && cp <= blk[2]);
    const q = parseGlyphQuery(detail.glyph.q);
    if (q) cps = cps.filter(cp => q.has(cp));
    const shown = cps.slice(0, detail.glyph.limit);
    $('#gCount').textContent = `${cps.length} glif · toplam ${d.numGlyphs} glif (çizim)`;
    $('#gGrid').innerHTML = shown.map(cp => `<div class="glyph-cell ${detail.glyph.sel === cp ? 'sel' : ''}" data-cp="${cp}"><span class="g" style="font-family:'${d.alias}'">${esc(String.fromCodePoint(cp))}</span><span class="c">${hex(cp)}</span></div>`).join('') ||
      `<div style="padding:30px;color:var(--muted);background:var(--bg)">${q ? 'Bu fontta bu glif yok.' : 'Glif yok.'}</div>`;
    $('#gMore').innerHTML = cps.length > shown.length ? `<button class="btn more-glyphs" id="gMoreBtn">${cps.length - shown.length} glif daha göster</button>` : '';
    if ($('#gMoreBtn')) $('#gMoreBtn').onclick = () => { detail.glyph.limit += 1200; draw(); };
    inspect(detail.glyph.sel ?? shown.find(cp => cp > 0x20) ?? shown[0]);
  };
  const inspect = cp => {
    const box = $('#gInspect');
    if (cp == null) { box.innerHTML = ''; return; }
    const ch = String.fromCodePoint(cp);
    box.innerHTML = `<div class="big" style="font-family:'${d.alias}'">${esc(ch)}</div>
      <dl><dt>Unicode</dt><dd>U+${hex(cp)}</dd><dt>Ondalık</dt><dd>${cp}</dd><dt>HTML</dt><dd>&amp;#x${hex(cp)};</dd><dt>CSS</dt><dd>\\${hex(cp)}</dd><dt>JS</dt><dd>${cp > 0xffff ? `\\u{${hex(cp)}}` : `\\u${hex(cp)}`}</dd></dl>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap"><button class="btn" data-copy="${esc(ch)}">${icons.copy}Karakter</button><button class="btn" data-copy="&#x${hex(cp)};">HTML</button><button class="btn" data-copy="\\${hex(cp)}">CSS</button></div>
      <button class="btn ghost" style="margin-top:10px" id="gFind">Bu glifi içeren fontları bul</button>`;
    $$('[data-copy]', box).forEach(b => b.onclick = () => copyText(b.dataset.copy));
    $('#gFind').onclick = () => glyphSearch(ch);
  };
  $('#gGrid').onclick = e => {
    const c = e.target.closest('.glyph-cell');
    if (!c) return;
    detail.glyph.sel = +c.dataset.cp;
    $$('.glyph-cell.sel').forEach(x => x.classList.remove('sel'));
    c.classList.add('sel');
    inspect(detail.glyph.sel);
  };
  $('#gGrid').ondblclick = e => { const c = e.target.closest('.glyph-cell'); if (c) copyText(String.fromCodePoint(+c.dataset.cp), 'Karakter kopyalandı'); };
  $('#gSearch').oninput = e => { detail.glyph.q = e.target.value; detail.glyph.sel = null; draw(); };
  blockSel.onchange = e => { detail.glyph.block = e.target.value; detail.glyph.sel = null; draw(); };
  draw();
}

// ---------- Bilgi ----------
async function renderInfo(body) {
  const fam = famOf();
  const tags = tagsOf(fam.key);
  const rows = [];
  const add = (k, v) => { if (v !== undefined && v !== null && v !== '') rows.push(`<dt>${esc(k)}</dt><dd>${v}</dd>`); };
  add('Aile', esc(fam.family));
  add('Kaynak', fam.source === 'google' ? 'Google Fonts' : 'Yerel klasör');
  add('Kategori', esc(fam.category));
  add('Tasarımcı', esc(fam.designer));
  add('Stiller', fam.styles.map(s => esc(s.style)).join(', '));
  if (fam.source === 'google') {
    add('Eklenme tarihi', esc(fam.dateAdded));
    add('Popülerlik sırası', fam.popularity ? '#' + fam.popularity : '');
    add('Alfabeler', esc((fam.subsets || []).filter(s => s !== 'menu').join(', ')));
    add('Değişken eksenler', esc(fam.rep.axes?.join(', ')));
  }
  body.innerHTML = `<h2 class="sec">Etiketler</h2><div class="tag-editor" id="tagEd"></div>
    <h2 class="sec">Genel</h2><dl class="info-grid">${rows.join('')}</dl>
    <h2 class="sec">Font dosyası ve lisans</h2><div id="infoFile"><span style="color:var(--muted)">Okunuyor…</span></div>`;
  renderTagEditor($('#tagEd'), fam.key, tags);
  let d;
  try { d = await loadDetails(detail.styleId || fam.rep.id); } catch (e) { $('#infoFile').textContent = 'Dosya okunamadı: ' + e.message; return; }
  if (!body.isConnected || detail.tab !== 'info') return;
  const n = d.names;
  const r2 = [];
  const add2 = (k, v) => { if (v) r2.push(`<dt>${esc(k)}</dt><dd>${v}</dd>`); };
  const link = u => u ? `<a data-url="${esc(/^https?:/.test(u) ? u : 'https://' + u)}">${esc(u)}</a>` : '';
  const cpSet = new Set(d.cps);
  const trOk = [...TR_CHARS].every(c => cpSet.has(c.codePointAt(0)));
  add2('Lisans', esc(n.license || (fam.source === 'google' ? 'SIL Open Font License / Apache (Google Fonts)' : '')));
  add2('Lisans adresi', link(n.licenseURL));
  add2('Gömme izni (fsType)', esc(d.embedding));
  add2('Telif', esc(n.copyright));
  add2('Ticari marka', esc(n.trademark));
  add2('Üretici', esc(n.manufacturer));
  add2('Tasarımcı', esc(n.designer));
  add2('Tasarımcı adresi', link(n.designerURL));
  add2('Üretici adresi', link(n.vendorURL));
  add2('Sürüm', esc(n.version));
  add2('PostScript adı', esc(n.postscriptName));
  add2('Tam ad', esc(n.fullName));
  add2('Açıklama', esc(n.description));
  add2('Glif sayısı', String(d.numGlyphs));
  add2('Karakter sayısı', String(d.cps.length));
  add2('Türkçe desteği', trOk ? '✓ Tam (ç ğ ı İ ö ş ü)' : '✗ Eksik: ' + esc([...TR_CHARS].filter(c => !cpSet.has(c.codePointAt(0))).join(' ')));
  add2('Birim/em', String(d.unitsPerEm));
  add2('Değişken eksenler', Object.entries(d.axes || {}).map(([k, a]) => `${esc(k)} (${esc(a.name)}: ${a.min}–${a.max}, varsayılan ${a.default})`).join('<br>'));
  add2('Dosya', esc(d.file));
  $('#infoFile').innerHTML = `<dl class="info-grid">${r2.join('')}</dl>` +
    (d.features?.length ? `<h2 class="sec">OpenType özellikleri</h2><div class="features">${d.features.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : '');
  $$('[data-url]', body).forEach(a => a.onclick = () => api.openUrl(a.dataset.url));
}

function renderTagEditor(el, key, tags) {
  el.innerHTML = tags.map(t => `<span class="t">${esc(t)}<button data-rm="${esc(t)}">${icons.x}</button></span>`).join('') +
    `<input placeholder="+ etiket ekle" id="tagInput" list="tagList"><datalist id="tagList">${Object.values(S.st.tags).flat().filter((v, i, a) => a.indexOf(v) === i).map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
  el.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { setTags(key, tags.filter(t => t !== b.dataset.rm)); renderTagEditor(el, key, tagsOf(key)); } };
  const input = $('#tagInput', el);
  input.onkeydown = e => {
    if (e.key === 'Enter' && input.value.trim()) {
      setTags(key, [...tags, ...input.value.split(',')]);
      renderTagEditor(el, key, tagsOf(key));
      $('#tagInput', el).focus();
    }
  };
}

// ---------- CSS ----------
function googleCssUrl(fam, styles) {
  const tuples = [...new Set(styles.map(s => `${s.italic ? 1 : 0},${s.weight}`))].sort((a, b) => {
    const [ia, wa] = a.split(',').map(Number), [ib, wb] = b.split(',').map(Number);
    return ia - ib || wa - wb;
  });
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam.family).replace(/%20/g, '+')}:ital,wght@${tuples.join(';')}&display=swap`;
}

function fallbackFor(cat) {
  return { Serif: 'serif', Monospace: 'monospace', Handwriting: 'cursive', Display: 'sans-serif' }[cat] || 'sans-serif';
}

// CSS dizgesi içinde güvenli: tırnak, ters bölü ve satır sonları kaçışlanır.
const cssStr = v => "'" + String(v).replace(/[\\'"]/g, m => '\\' + m).replace(/[\n\r\f]/g, ' ') + "'";
const cssUrl = v => encodeURI(v).replace(/[()'"]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export function cssFor(fams) {
  const google = fams.filter(x => x.fam.source === 'google');
  const local = fams.filter(x => x.fam.source !== 'google');
  let link = '', imp = '', faces = '', usage = '';
  if (google.length) {
    const families = google.map(x => googleCssUrl(x.fam, x.styles).split('?family=')[1].replace('&display=swap', ''));
    const url = 'https://fonts.googleapis.com/css2?' + families.map(f => 'family=' + f).join('&') + '&display=swap';
    link = `<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="${url}" rel="stylesheet">`;
    imp = `@import url('${url}');`;
  }
  for (const x of local) {
    for (const s of x.styles) {
      const url = cssUrl('file:///' + s.path.replace(/\\/g, '/'));
      faces += `@font-face {\n  font-family: ${cssStr(x.fam.family)};\n  src: local(${cssStr(s.fullName)}), url('${url}') format('${s.format === 'OTF' ? 'opentype' : 'truetype'}');\n  font-weight: ${s.weight};\n  font-style: ${s.italic ? 'italic' : 'normal'};\n  font-display: swap;\n}\n`;
    }
  }
  for (const x of fams) usage += `.${x.fam.family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'font'} {\n  font-family: ${cssStr(x.fam.family)}, ${fallbackFor(x.fam.category)};\n}\n`;
  return { link, imp, faces, usage, all: [imp, faces, usage].filter(Boolean).join('\n\n') };
}

function renderCssTab(body) {
  const fam = famOf();
  const c = cssFor([{ fam, styles: fam.styles }]);
  const block = (title, code, id) => code ? `<h2 class="sec">${title}</h2><pre class="code">${esc(code)}</pre><div class="code-actions"><button class="btn" data-copyid="${id}">${icons.copy}Kopyala</button></div>` : '';
  const codes = { link: c.link, imp: c.imp, faces: c.faces, usage: c.usage };
  body.innerHTML = block('HTML &lt;link&gt;', c.link, 'link') + block('CSS @import', c.imp, 'imp') + block('@font-face', c.faces, 'faces') + block('Kullanım', c.usage, 'usage') +
    `<button class="btn primary" id="cssSave">${icons.download}.css olarak kaydet</button>`;
  $$('[data-copyid]', body).forEach(b => b.onclick = () => copyText(codes[b.dataset.copyid]));
  $('#cssSave').onclick = () => api.exportCss(c.all, fam.family.replace(/\s+/g, '-').toLowerCase()).then(p => p && toast('Kaydedildi: ' + p));
}

export function copyCss(fams) { copyText(cssFor(fams).all, 'CSS panoya kopyalandı'); }
export function exportCss(fams, name) {
  if (!fams.length) return toast('Dışa aktarılacak font yok');
  api.exportCss(cssFor(fams).all, (name || 'fonts').replace(/\s+/g, '-').toLowerCase()).then(p => p && toast('Kaydedildi: ' + p));
}

// ---------- Yazdırma ----------
export async function printSpecimen(fams, title) {
  if (!fams.length) return toast('Yazdırılacak font yok');
  const list = fams.slice(0, 400);
  toast('Önizleme hazırlanıyor…', 8000);
  const faces = await Promise.all(list.map(x => ensureFace(x.fam.rep)));
  await document.fonts.ready;
  const t = text();
  $('#print').innerHTML = `<h1>${esc(title)}</h1><div class="pmeta">${list.length} font ailesi · ${new Date().toLocaleDateString('tr-TR')} · GrafideirFontLibrary</div>` +
    list.map((x, i) => `<div class="spec"><div class="n">${esc(x.fam.family)} — ${x.styles.length} stil${x.fam.category ? ' · ' + esc(x.fam.category) : ''}</div>
      <div class="l1" style="font-family:'${faces[i].alias}'">${esc(t)}</div>
      <div class="l2" style="font-family:'${faces[i].alias}'">ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ abcçdefgğhıijklmnoöprsştuüvyz 0123456789 !?&amp;@</div></div>`).join('');
  setTimeout(() => window.print(), 150);
}

// =====================================================================
// Glif arama sayfası
// =====================================================================
const SUBSET_RANGES = [['cyrillic', 0x400, 0x4ff], ['cyrillic-ext', 0x500, 0x52f], ['greek', 0x370, 0x3ff], ['greek-ext', 0x1f00, 0x1fff], ['arabic', 0x600, 0x6ff],
  ['hebrew', 0x590, 0x5ff], ['vietnamese', 0x1ea0, 0x1ef9], ['latin-ext', 0x100, 0x24f], ['latin', 0x20, 0xff], ['devanagari', 0x900, 0x97f], ['thai', 0xe00, 0xe7f], ['korean', 0xac00, 0xd7af], ['japanese', 0x3040, 0x30ff]];

export async function glyphSearch(chars) {
  const cps = [...new Set([...chars].map(c => c.codePointAt(0)))].filter(cp => cp > 0x20);
  if (!cps.length) return;
  const local = S.fonts.filter(f => f.source === 'local' || S.downloaded.has(f.id)).map(f => f.id);
  const found = new Set(await api.glyphSearch(cps, local));
  // İndirilmemiş Google fontları için alfabe desteğine göre yaklaşık eşleşme
  const needed = cps.map(cp => SUBSET_RANGES.find(([, a, b]) => cp >= a && cp <= b)?.[0]);
  if (needed.every(Boolean)) {
    for (const f of S.fonts) {
      if (f.source !== 'google' || S.downloaded.has(f.id)) continue;
      if (needed.every(sub => sub === 'latin' || (f.subsets || []).includes(sub))) found.add(f.id);
    }
  }
  S.glyphResult = { char: chars, ids: found };
  ctx.showFontsPage();
  S.view = { type: 'glyph' };
  S.query = '';
  $('#search').value = '';
  $('#searchClear').hidden = true;
  ctx.refreshAll();
  toast(`${found.size} font stili bulundu`);
}

function renderGlyphSearch() {
  const page = $('#glyphsPage');
  page.innerHTML = `<div class="page-head"><h1>Glif arama</h1></div>
    <div class="page-body"><p class="lead">Bir veya daha fazla karakter yazın; kitaplığınızda bu karakterlerin hepsini içeren fontlar listelenir. Yerel fontlar ve indirilmiş Google fontları dosyadan tam olarak taranır; indirilmemiş Google fontları alfabe desteğine göre eşleştirilir.</p>
    <div class="glyph-tools"><input id="gsInput" placeholder="ör. ğ ş İ ₺ → ∞" style="min-width:320px;font-size:16px;height:38px" spellcheck="false"><button class="btn primary" id="gsGo">${icons.search}Ara</button></div>
    <h2 class="sec">Hızlı aramalar</h2>
    <div class="chips" id="gsQuick">${[['Türkçe karakterler', 'çğıİöşüÇĞÖŞÜ'], ['Türk lirası ₺', '₺'], ['Euro €', '€'], ['Kiril', 'Жя'], ['Yunanca', 'Ωλ'], ['Oklar', '→←'], ['Kesirler', '½¼'], ['Tipografik tırnak', '“”‘’'], ['Matematik', '∑∞≠']].map(([l, c]) => `<button class="chip" data-c="${esc(c)}">${esc(l)}</button>`).join('')}</div></div>`;
  const go = () => { const v = $('#gsInput').value.replace(/\s+/g, ''); if (v) glyphSearch(v); };
  $('#gsGo').onclick = go;
  $('#gsInput').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#gsQuick').onclick = e => { const c = e.target.closest('[data-c]'); if (c) glyphSearch(c.dataset.c); };
  setTimeout(() => $('#gsInput')?.focus(), 30);
}

// =====================================================================
// Otomatik aktivasyon
// =====================================================================
export function logAuto(file, ids) {
  autoLog.unshift({ t: new Date(), file, ids });
  if (currentPage === 'auto') renderAuto();
}

export async function autoFromFile() {
  const r = await api.autoFile();
  if (!r) return;
  applyAutoResult('Seçilen belge', r);
}
export async function autoFromPaths(paths) {
  const r = await api.autoPaths(paths);
  applyAutoResult(paths.map(p => p.split(/[\\/]/).pop()).join(', '), r);
}
function applyAutoResult(name, r) {
  S.st.active = r.active; S.st.recent = r.recent; syncSets(); emit('active');
  logAuto(name, r.ids);
  toast(r.ids.length ? `${r.ids.length} font etkinleştirildi` : 'Belgede kitaplıkta olup pasif durumda olan font bulunamadı');
}

function renderAuto() {
  const st = S.st.settings;
  const page = $('#autoPage');
  page.innerHTML = `<div class="page-head"><h1>Otomatik aktivasyon</h1></div>
    <div class="page-body"><p class="lead">Bir tasarım belgesindeki (PSD, AI, PDF, EPS, SVG, IDML, HTML, CSS, Sketch…) font adlarını bulur ve kitaplığınızdaki eşleşen fontları otomatik olarak etkinleştirir. İzleme klasörü seçerseniz, o klasöre kaydedilen veya açılan belgeler arka planda işlenir.</p>
    <div class="auto-drop"><b>Belgeyi buraya bırakın</b>veya <button class="btn primary" id="autoPick" style="margin-left:6px">${icons.target}Belge seç…</button></div>
    <div class="field"><div class="lbl"><b>İzleme klasörü</b><span>Bu klasördeki belgeler değiştikçe fontları etkinleştirir</span></div>
      <div class="ctl">${st.watchFolder ? `<span class="path" title="${esc(st.watchFolder)}">${esc(st.watchFolder)}</span><button class="btn ghost" id="watchClear">Kaldır</button>` : ''}<button class="btn" id="watchPick">${icons.folder}${st.watchFolder ? 'Değiştir' : 'Klasör seç'}</button></div></div>
    <h2 class="sec">Geçmiş</h2>
    <div class="log">${autoLog.length ? autoLog.map(l => `<div><time>${l.t.toLocaleTimeString('tr-TR')}</time>${esc(l.file)} — ${l.ids.length ? l.ids.length + ' font: ' + esc(l.ids.slice(0, 8).map(id => S.byId.get(id)?.fullName || id).join(', ')) + (l.ids.length > 8 ? '…' : '') : 'yeni font yok'}</div>`).join('') : '<div style="color:var(--muted)">Henüz bir işlem yok.</div>'}</div></div>`;
  $('#autoPick').onclick = autoFromFile;
  $('#watchPick').onclick = async () => { const p = await api.pickFolder('İzleme klasörünü seç'); if (p) { st.watchFolder = p; await api.set('settings', st); renderAuto(); toast('Klasör izleniyor'); } };
  if ($('#watchClear')) $('#watchClear').onclick = async () => { st.watchFolder = ''; await api.set('settings', st); renderAuto(); };
}

// =====================================================================
// Ayarlar
// =====================================================================
const THEMES = [['dark', 'Grafit', ['#0c0d10', '#14161a', '#ff6b3d']], ['light', 'Açık', ['#eef0f3', '#ffffff', '#e5532a']], ['midnight', 'Gece mavisi', ['#0b0f1a', '#111727', '#5b8cff']],
  ['nord', 'Nord', ['#262b35', '#2e3440', '#88c0d0']], ['rose', 'Gül', ['#1b1316', '#221a1d', '#ec6f91']], ['forest', 'Orman', ['#101612', '#151d18', '#7ccf8a']], ['paper', 'Kâğıt', ['#e9e3d6', '#f6f1e6', '#c0602f']]];

function renderSettings() {
  const st = S.st.settings;
  const page = $('#settingsPage');
  page.innerHTML = `<div class="page-head"><h1>Ayarlar</h1></div><div class="page-body"><div class="settings">
    <h2 class="sec">Görünüm</h2>
    <div class="field"><div class="lbl"><b>Renk teması</b><span>Uygulamanın tamamı için</span></div><div class="ctl themes">${THEMES.map(([k, l, c]) =>
      `<button class="theme-swatch ${st.theme === k ? 'on' : ''}" data-theme="${k}"><div class="sw">${c.map(x => `<i style="background:${x}"></i>`).join('')}</div><span>${l}</span></button>`).join('')}</div></div>
    <h2 class="sec">Kitaplık</h2>
    <div class="field"><div class="lbl"><b>Font klasörleri</b><span>${S.st.folders.length} klasör · ${S.fonts.filter(f => f.source === 'local').length} yerel font</span></div>
      <div class="ctl" style="flex-direction:column;align-items:stretch">${S.st.folders.map(f => `<div style="display:flex;gap:6px;align-items:center"><span class="path" style="flex:1" title="${esc(f.path)}">${esc(f.path)}</span><button class="btn ghost" data-rmfolder="${f.id}">Kaldır</button></div>`).join('')}
      <div style="display:flex;gap:8px"><button class="btn" id="sAddFolder">${icons.folderPlus}Klasör ekle</button><button class="btn ghost" id="sRescan">${icons.sync}Yeniden tara</button></div></div></div>
    <div class="field"><div class="lbl"><b>Google Fonts</b><span>${S.fonts.filter(f => f.source === 'google').length} stil · Etkinleştirilen fontlar indirilip önbelleğe alınır</span></div>
      <div class="ctl"><label class="check"><input type="checkbox" id="sGoogle" ${S.st.providers.google !== false ? 'checked' : ''}>Sağlayıcı açık</label><button class="btn ghost" id="sGRefresh">${icons.sync}Kataloğu yenile</button></div></div>
    <h2 class="sec">Koleksiyon senkronizasyonu</h2>
    <div class="field"><div class="lbl"><b>Senkronizasyon klasörü</b><span>OneDrive, Google Drive veya Dropbox içinde bir klasör seçin. Koleksiyonlar, favoriler, etiketler ve koleksiyonlardaki yerel font dosyaları bu klasör aracılığıyla bilgisayarlarınız arasında eşitlenir.</span></div>
      <div class="ctl">${st.syncFolder ? `<span class="path" title="${esc(st.syncFolder)}">${esc(st.syncFolder)}</span><button class="btn" id="sSyncNow">${icons.sync}Şimdi eşitle</button><button class="btn ghost" id="sSyncClear">Kapat</button>` : `<button class="btn" id="sSyncPick">${icons.folder}Klasör seç</button>`}</div></div>
    <h2 class="sec">Otomatik aktivasyon</h2>
    <div class="field"><div class="lbl"><b>İzleme klasörü</b><span>Belgelerdeki fontları otomatik etkinleştirir</span></div>
      <div class="ctl">${st.watchFolder ? `<span class="path">${esc(st.watchFolder)}</span>` : '<span style="color:var(--muted)">Kapalı</span>'}<button class="btn ghost" id="sAuto">Ayarla</button></div></div>
    <h2 class="sec">Güncellemeler</h2>
    <div class="field"><div class="lbl"><b>Yeni sürümleri denetle</b><span>Açılışta ve açık kaldıkça 6 saatte bir GitHub'daki yayımlanmış sürümlere bakar. Hiçbir şey sormadan indirmez veya kurmaz.</span></div>
      <div class="ctl"><label class="check"><input type="checkbox" id="sUpdAuto" ${st.checkUpdates !== false ? 'checked' : ''} ${S.update && S.update.store ? 'disabled' : ''}>Otomatik denetle</label><span id="sUpdState" style="color:var(--muted);font-size:12.5px">${esc(updateStatusText())}</span><button class="btn ghost" id="sUpdNow" ${S.update && S.update.supported ? '' : 'disabled'}>${icons.sync}Şimdi denetle</button></div></div>
    <h2 class="sec">Hakkında</h2>
    <div class="field"><div class="lbl"><b>GrafideirFontLibrary ${esc(S.version || '')}</b><span>Açık kaynaklı font yöneticisi · MIT lisansı</span></div><div class="ctl" style="color:var(--muted);font-size:12.5px">Aktivasyon: ${S.activationAvailable ? 'Windows GDI (kurulumsuz, oturum boyunca)' : 'kullanılamıyor'} · ${S.families.length} aile / ${S.fonts.length} stil</div></div>
  </div></div>`;
  page.onclick = async e => {
    const th = e.target.closest('[data-theme]');
    if (th) { st.theme = th.dataset.theme; saveSettings(); document.body.className = document.body.className.replace(/\btheme-\S+/g, '').trim() + ' theme-' + st.theme; renderSettings(); return; }
    const rm = e.target.closest('[data-rmfolder]');
    if (rm) { if (await confirmDialog('Klasörü kaldır', 'Klasör kitaplıktan kaldırılsın mı? Dosyalar diskte kalır.', 'Kaldır')) ctx.reload(await api.removeFolder(rm.dataset.rmfolder)); return; }
    const id = e.target.closest('button')?.id;
    if (id === 'sAddFolder') ctx.reload(await api.addFolder());
    if (id === 'sRescan') ctx.reload(await api.rescan());
    if (id === 'sGRefresh') { $('#loading').hidden = false; ctx.reload(await api.refreshProvider()); $('#loading').hidden = true; toast('Google kataloğu güncellendi'); }
    if (id === 'sSyncPick') { const p = await api.pickFolder('Senkronizasyon klasörünü seç'); if (p) { st.syncFolder = p; await api.set('settings', st); const r = await api.syncNow(); if (r && !r.error) ctx.reload(r); toast('Senkronizasyon açıldı'); renderSettings(); } }
    if (id === 'sSyncNow') { const r = await api.syncNow(); if (r && r.error) toast('Hata: ' + r.error); else { ctx.reload(r); toast('Eşitlendi'); } }
    if (id === 'sSyncClear') { st.syncFolder = ''; await api.set('settings', st); renderSettings(); }
    if (id === 'sUpdNow') api.updateCheck();
    if (id === 'sAuto') { showPage('auto'); $$('.rail-btn[data-page]').forEach(x => x.classList.toggle('active', x.dataset.page === 'auto')); }
  };
  $('#sUpdAuto').onchange = async e => { st.checkUpdates = e.target.checked; await api.set('settings', st); };
  $('#sGoogle').onchange = async e => { $('#loading').hidden = false; ctx.reload(await api.toggleProvider('google', e.target.checked)); $('#loading').hidden = true; };
}

// =====================================================================
// Yardım
// =====================================================================
export function showHelp() {
  const k = [['Ara', 'Ctrl+F'], ['Önizleme metnini düzenle', 'Ctrl+T'], ['Liste / ızgara', 'Ctrl+G'], ['Kenar çubuğu', 'Ctrl+B'], ['Klasör ekle', 'Ctrl+O'], ['Ayarlar', 'Ctrl+,'],
    ['Tümünü seç', 'Ctrl+A'], ['Çoklu seçim', 'Ctrl+tık / Shift+tık'], ['Boyutu büyüt / küçült', '+ / −'], ['Kapat / geri', 'Esc']];
  openModal(`<h2>Kısayollar ve ipuçları</h2><table>${k.map(([a, b]) => `<tr><td>${a}</td><td>${b.split(' / ').map(x => `<kbd>${esc(x)}</kbd>`).join(' / ')}</td></tr>`).join('')}</table>
    <p class="lead" style="margin-top:16px">• Fontun sağındaki anahtar: etkinleştir / devre dışı bırak (kurulum yapmadan).<br>• Fontları sürükleyip kenar çubuğundaki koleksiyonlara, favorilere veya etiketlere bırakabilirsiniz.<br>• Koleksiyon adına çift tıklayarak yeniden adlandırın; sağ tık ile dışa aktarma, CSS ve yazdırma seçenekleri.<br>• Klasörleri veya font dosyalarını pencereye sürükleyerek kitaplığa ekleyin.</p>
    <div class="foot"><button class="btn primary" id="helpOk">Tamam</button></div>`, m => { $('#helpOk', m).onclick = closeModal; });
}
