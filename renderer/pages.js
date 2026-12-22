// Detay, karşılaştırma, glif, otomatik aktivasyon ve ayarlar sayfaları; CSS, yazdırma.
import { icons, hydrateIcons } from './icons.js';
import { $, $$, esc, toast, openMenu, menuAt, openModal, closeModal, prompt, copyText, confirmDialog } from './ui.js';
import { S, api, setActive, toggleStyles, stateOf, toggleFavorite, newCollection, addToCollection, collectionChoices, tagsOf, setTags, saveSettings, emit, syncSets, setFolderAuto,
  canFixFamily, origFamily, origStyle, renameStyle, revertFixes } from './state.js';
import { openFamilyFix } from './familyfix.js';
import { ensureFace, requestFace } from './fontload.js';
import { updateStatusText } from './update.js';
import { t, LOCALE } from './i18n.js';
import { applyTheme } from './theme.js';
import { applyEffects, pulseActivation, updateDot, popFavorite } from './motion.js';
import { renderPair, refreshPair, refreshSuggestions } from './pairing.js';
import { OT_GROUPS, OT_DEFAULT_ON, visibleFeatures, featureName, featureGroup, featureSample, featureSettingsCss, featureState } from './opentype.js';

let ctx = null;
let currentPage = null;
let detail = null;   // { key, tab, styleId, glyph: {...}, axes: {...}, ot: {...} }
let cmp = null;      // { keys, mode, styles: {key: styleId}, text, size }
const autoLog = [];

const PAGES = { pair: '#pairPage', detail: '#detailPage', compare: '#comparePage', glyphs: '#glyphsPage', auto: '#autoPage', settings: '#settingsPage' };

export function init(c) { ctx = c; }
export function isOpen() { return !!currentPage; }
export function current() { return currentPage; }

export function hideAll() {
  for (const sel of Object.values(PAGES)) $(sel).hidden = true;
  currentPage = null;
  detail = null;
  cmp = null;
}

export function showPage(p) {
  hideAll();
  currentPage = p;
  $(PAGES[p]).hidden = false;
  if (p === 'glyphs') renderGlyphSearch();
  if (p === 'auto') renderAuto();
  if (p === 'settings') renderSettings();
}

export function openPair(fams = [], focusSimilar = false) {
  if (!S.families.length) { toast(t('Klasör ekleyerek veya Google sağlayıcısını açarak başlayın')); return; }
  showPage('pair');
  renderPair(fams.map(x => x.fam || x), focusSimilar, ctx.showFontsPage);
}

export function onMetrics() {
  if (currentPage === 'pair') refreshSuggestions();
}

export function refresh() {
  if (currentPage === 'pair') refreshPair(ctx.showFontsPage);
  if (currentPage === 'settings') renderSettings();
  if (currentPage === 'detail' && detail) {
    if (S.famByKey.has(detail.key)) renderDetail(); else ctx.showFontsPage();
  }
  if (currentPage === 'compare' && cmp) {
    cmp.keys = cmp.keys.filter(k => S.famByKey.has(k));
    if (cmp.keys.length) renderCompare(); else ctx.showFontsPage();
  }
}

// Ailenin stil kümesi: canlı izlemede ayrıntı sayfasının yeniden çizilmesi gerekiyor mu?
const famSig = fam => fam.styles.map(s => s.id).join('|');

// Kitaplık klasörü değişti (canlı izleme). Açık sayfa yalnızca gerekiyorsa yeniden çizilir:
// Şelale metin kutusu gibi alanlardaki imleç boşuna kaybolmasın.
export function onLibraryChange() {
  if (currentPage === 'pair') refreshPair(ctx.showFontsPage);
  if (currentPage === 'detail' && detail) {
    const fam = S.famByKey.get(detail.key);
    if (!fam) { ctx.showFontsPage(); return; }
    const sig = famSig(fam);
    if (sig !== detail.sig) { detail.sig = sig; renderDetail(); }
  }
  if (currentPage === 'compare' && cmp) {
    const keys = cmp.keys.filter(k => S.famByKey.has(k));
    if (keys.length !== cmp.keys.length) {
      cmp.keys = keys;
      if (keys.length) renderCompare(); else ctx.showFontsPage();
    }
  }
  if (currentPage === 'settings') renderSettings();
}

export function onStateChange(what) {
  if (currentPage === 'detail' && detail) {
    if (what === 'active') updateDetailDots(); else renderDetailHead();
  }
  if (currentPage === 'compare' && cmp && what === 'active') updateCompareDots();
  if (currentPage === 'settings' && what === 'data') renderSettings();
}

// Aile adı düzeltmesinden sonra: ayrıntı sayfasındaki aile artık yoksa (adı değişti, başka aileye
// katıldı) yeni ailesine geçilir; karşılaştırmadan kalkan aileler çıkarılır.
export function onFixed(key) {
  if (currentPage === 'pair') refreshPair(ctx.showFontsPage);
  if (currentPage === 'detail' && detail) {
    const fam = S.famByKey.get(detail.key);
    if (fam) { detail.sig = famSig(fam); renderDetail(); }
    else if (key && S.famByKey.has(key)) openDetail(key);
    else ctx.showFontsPage();
  }
  if (currentPage === 'compare' && cmp) {
    cmp.keys = cmp.keys.filter(k => S.famByKey.has(k));
    if (cmp.keys.length) renderCompare(); else ctx.showFontsPage();
  }
}

export function onPreviewChange() {
  if (currentPage !== 'detail' || !detail) return;
  // Şelale yeniden çizilmez: metin kutusundaki imleç kaybolmasın, yalnızca satırlar güncellenir.
  if (detail.tab === 'waterfall') updateWaterfallLines();
  else if (['styles', 'axes', 'opentype'].includes(detail.tab)) renderDetailBody();
}

const text = () => S.st.settings.previewText || 'The quick brown fox jumps over the lazy dog.';
const previewLang = s => (/[çğışöüÇĞİŞÖÜ]/.test(s) ? 'tr' : 'en');

// =====================================================================
// Detay sayfası
// =====================================================================
export function openDetail(key, styles) {
  const fam = S.famByKey.get(key);
  if (!fam) return;
  hideAll();
  currentPage = 'detail';
  detail = { key, tab: 'styles', subset: styles && styles.length < fam.styles.length ? styles.map(s => s.id) : null, styleId: fam.rep.id, glyph: { block: '', q: '', limit: 600, sel: null }, axes: null, ot: null, sig: famSig(fam) };
  $('#detailPage').hidden = false;
  renderDetail();
}

function famOf() { return S.famByKey.get(detail.key); }

// Eksen ayarı yalnızca yerel değişken fontlarda: Google'dan indirilen dosyalar sabit stillerdir.
const hasAxesTab = fam => fam.variable && fam.source !== 'google';

function renderDetail() {
  const page = $('#detailPage');
  const fam = famOf();
  const tabs = [['styles', t('Stiller')], ['waterfall', t('Şelale')], ...(hasAxesTab(fam) ? [['axes', t('Eksenler')]] : []), ['opentype', 'OpenType'], ['glyphs', t('Glifler')], ['info', t('Bilgi ve lisans')], ['css', 'CSS']];
  page.innerHTML = `<div class="page-head" id="dHead"></div>
    <div class="tabs">${tabs.map(([k, l]) =>
      `<button class="tab ${detail.tab === k ? 'active' : ''}" data-tab="${k}">${esc(l)}</button>`).join('')}</div>
    <div class="page-body" id="dBody"></div>`;
  $$('.tab', page).forEach(b => b.onclick = () => { if (!detail) return; detail.tab = b.dataset.tab; $$('.tab', page).forEach(x => x.classList.toggle('active', x === b)); renderDetailBody(); });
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
  const src = fam.source === 'google' ? 'Google Fonts' : t('Yerel');
  $('#dHead').innerHTML = `<button class="icon-btn" id="dBack" title="${esc(t('Geri (Esc)'))}">${icons.back}</button>
    <h1 style="font-family:'${face.alias}',sans-serif">${esc(fam.family)}</h1>
    <span class="sub">${src} · ${esc(fam.format)} · ${t('{n} stil', { n: fam.styles.length })}${fam.category ? ' · ' + esc(fam.category) : ''}${fam.variable ? ' · ' + t('Değişken') : ''}</span>
    <span class="grow"></span>
    <button class="btn ${st === 'on' ? '' : 'primary'}" id="dToggle">${st === 'on' ? icons.x + t('Tümünü devre dışı bırak') : icons.check + t('Tümünü etkinleştir')}</button>
    <button class="icon-btn" id="dFav" title="${esc(t('Favori'))}">${icons[fav ? 'starFill' : 'star']}</button>
    <button class="icon-btn" id="dCol" title="${esc(t('Koleksiyona ekle'))}">${icons.collection}</button>
    <button class="icon-btn" id="dMore" title="${esc(t('Diğer'))}">${icons.more}</button>`;
  $('#dBack').onclick = () => ctx.showFontsPage();
  $('#dToggle').onclick = () => toggleStyles(fam.styles);
  $('#dFav').onclick = () => { toggleFavorite(fam.styles); popFavorite($('#dFav')); };
  $('#dCol').onclick = e => menuAt(e.currentTarget, [{ header: t('Koleksiyona ekle') },
    ...collectionChoices().map(c => ({ label: c.label, action: () => addToCollection(c.id, ids) })),
    { sep: true }, { label: t('Yeni koleksiyon…'), action: async () => { const n = await prompt(t('Yeni koleksiyon adı')); if (n) newCollection(n, ids); } }]);
  $('#dMore').onclick = e => menuAt(e.currentTarget, [
    { label: t('Font eşleştir'), icon: 'type', action: () => openPair([fam]) },
    fam.source === 'local' ? { label: t('Benzer fontlar'), icon: 'sparkle', action: () => openPair([fam], true) } : null,
    { label: t('Dosyaları dışa aktar…'), icon: 'download', action: () => api.exportFonts(ids, fam.family).then(r => r && toast(t('{n} dosya dışa aktarıldı', { n: r.count }))) },
    { label: t('Yazdır / PDF'), icon: 'print', action: () => printSpecimen([{ fam, styles: fam.styles }], fam.family) },
    { label: fam.source === 'google' ? t('Google Fonts’ta aç / dosyayı göster') : t('Dosyayı Gezgin’de göster'), icon: 'folder', action: () => api.showInFolder(fam.rep.id) },
    canFixFamily(fam) ? { sep: true } : null,
    canFixFamily(fam) ? { label: t('Aile adını düzelt…'), action: () => openFamilyFix({ fam, done: onFixed }) } : null,
    fam.fixed ? { label: t('Özgün ada döndür'), action: () => onFixed(revertFixes(fam.styles)) } : null,
    fam.source === 'google' ? { label: t('Google Fonts sayfası'), icon: 'info', action: () => api.openUrl('https://fonts.google.com/specimen/' + fam.family.replace(/ /g, '+')) } : null
  ]);
}

function updateDetailDots() {
  renderDetailHead();
  const newlyOn = [];
  $$('#dBody .style-row').forEach(r => {
    const d = $('.dot', r);
    if (!d) return;
    updateDot(d, S.activeSet.has(r.dataset.id) ? 'on' : '', newlyOn);
  });
  if (newlyOn.length && newlyOn.length <= 6) newlyOn.forEach(pulseActivation);
}

function renderDetailBody() {
  const body = $('#dBody');
  if (!body) return;
  body.classList.toggle('noselect', detail.tab === 'glyphs');
  if (detail.tab === 'styles') return renderStyles(body);
  if (detail.tab === 'axes') return renderAxes(body);
  if (detail.tab === 'opentype') return renderOpenType(body);
  if (detail.tab === 'waterfall') return renderWaterfall(body);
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
    return `<div class="style-row" data-id="${esc(s.id)}"><div class="meta"><span class="dot ${S.activeSet.has(s.id) ? 'on' : ''}" data-act="toggle"></span><span>${esc(s.style)}</span><span class="fmt">${s.weight}${s.italic ? ' · ' + t('italik') : ''}</span>${S.favSet.has(s.id) ? '<span class="star">★</span>' : ''}</div>
      <div class="preview ${face.status === 'ready' ? '' : 'pending'}" lang="${previewLang(text())}" data-alias="${face.alias}" style="font-family:'${face.alias}',sans-serif;font-size:${st.size}px;${color}white-space:normal">${esc(text())}</div></div>`;
  }).join('');
  for (const s of fam.styles) ensureFace(s);
  body.onclick = e => {
    const row = e.target.closest('.style-row');
    if (row && e.target.closest('[data-act="toggle"]')) toggleStyles([S.byId.get(row.dataset.id)]);
  };
  // Çift tıklama o stili Şelale'de açar.
  body.ondblclick = e => {
    const row = e.target.closest('.style-row');
    if (!row || !detail || e.target.closest('[data-act]')) return;
    getSelection().empty();
    detail.styleId = row.dataset.id;
    detail.tab = 'waterfall';
    renderDetail();
  };
  body.oncontextmenu = e => {
    const row = e.target.closest('.style-row');
    if (!row) return;
    e.preventDefault();
    const f = S.byId.get(row.dataset.id);
    openMenu([
      { label: S.activeSet.has(f.id) ? t('Devre dışı bırak') : t('Etkinleştir'), action: () => toggleStyles([f]) },
      { label: S.favSet.has(f.id) ? t('Favorilerden çıkar') : t('Favorilere ekle'), action: () => toggleFavorite([f]) },
      { label: t('Koleksiyona ekle'), submenu: collectionChoices().map(c => ({ label: c.label, action: () => addToCollection(c.id, [f.id]) })).concat([{ label: t('Yeni koleksiyon…'), action: async () => { const n = await prompt(t('Yeni koleksiyon adı')); if (n) newCollection(n, [f.id]); } }]) },
      { label: t('Glifleri göster'), action: () => { if (!detail) return; detail.styleId = f.id; detail.tab = 'glyphs'; renderDetail(); } },
      { label: t('Dosyayı göster'), action: () => api.showInFolder(f.id) },
      ...(canFixFamily(fam) ? [{ sep: true },
        { label: t('Başka aileye taşı…'), action: () => openFamilyFix({ fam, font: f, done: onFixed }) },
        { label: t('Stil adını düzelt…'), action: async () => { const n = await prompt(t('Stil adı'), f.style); if (n) onFixed(renameStyle(f, n)); } },
        f.fixed ? { label: t('Özgün ada döndür'), action: () => onFixed(revertFixes([f])) } : null] : [])
    ], e.clientX, e.clientY);
  };
}

// ---------- Değişken eksenler ----------
// Kaydırıcılar fontun kendi eksen aralıklarını kullanır; önizleme font-variation-settings ile
// anında değişir. Değerler CSS olarak kopyalanabilir.
const AXIS_NAMES = { wght: 'Kalınlık', wdth: 'Genişlik', slnt: 'Eğim', ital: 'İtalik', opsz: 'Optik boyut', GRAD: 'Derece' };
const fmtNum = n => String(Math.round(n * 100) / 100);
const variationCss = values => Object.entries(values).map(([tag, v]) => `'${tag}' ${fmtNum(v)}`).join(', ');

async function renderAxes(body) {
  const fam = famOf();
  const variable = fam.styles.filter(s => s.variable);
  if (!variable.some(s => s.id === detail.styleId)) detail.styleId = (variable[0] || fam.rep).id;
  body.innerHTML = `<div class="glyph-tools">${variable.length > 1 ? `<select id="axStyle">${variable.map(s => `<option value="${esc(s.id)}" ${s.id === detail.styleId ? 'selected' : ''}>${esc(s.style)}</option>`).join('')}</select>` : ''}
    <span style="color:var(--muted);font-size:12px">${esc(t('Kaydırıcıları oynatın; önizleme anında değişir.'))}</span></div>
    <div id="axBody"><div style="color:var(--muted)">${esc(t('Okunuyor…'))}</div></div>`;
  if ($('#axStyle')) $('#axStyle').onchange = e => { if (!detail) return; detail.styleId = e.target.value; detail.axes = null; renderAxes(body); };
  let d;
  try { d = await loadDetails(detail.styleId); } catch (e) { $('#axBody').textContent = t('Dosya okunamadı: {msg}', { msg: e.message }); return; }
  if (!body.isConnected || detail.tab !== 'axes') return;
  const axes = Object.entries(d.axes || {}).filter(([, a]) => a && Number.isFinite(a.min) && Number.isFinite(a.max) && a.max > a.min);
  if (!axes.length) { $('#axBody').innerHTML = `<div class="glyph-msg">${esc(t('Bu dosyada ayarlanabilir eksen bulunamadı.'))}</div>`; return; }
  if (!d.alias) { $('#axBody').innerHTML = `<div class="glyph-msg">${esc(t('Bu font önizlenemiyor: dosya tarayıcının font denetiminden geçemedi.'))}</div>`; return; }
  if (!detail.axes || detail.axes.id !== d.id) detail.axes = { id: d.id, values: Object.fromEntries(axes.map(([tag, a]) => [tag, a.default])) };
  const values = detail.axes.values;
  const st = S.st.settings;
  const color = st.color ? `color:${st.color};` : '';
  $('#axBody').innerHTML = `<div class="axes">${axes.map(([tag, a]) => {
    const step = a.max - a.min > 20 ? 1 : 0.1;
    const name = AXIS_NAMES[tag] ? t(AXIS_NAMES[tag]) : (a.name || tag);
    return `<label class="axis"><span class="an">${esc(name)} <code>${esc(tag)}</code></span>
      <input type="range" data-axis="${esc(tag)}" min="${a.min}" max="${a.max}" step="${step}" value="${values[tag]}">
      <span class="av" data-av="${esc(tag)}">${fmtNum(values[tag])}</span></label>`;
  }).join('')}</div>
    <div class="code-actions" style="margin:4px 0 18px"><button class="btn ghost" id="axReset">${icons.reset}${t('Varsayılana dön')}</button><button class="btn" id="axCopy">${icons.copy}${t('CSS’i kopyala')}</button></div>
    <div class="preview axis-preview" lang="${previewLang(text())}" id="axPreview" style="font-family:'${d.alias}',sans-serif;font-size:${Math.max(st.size, 48)}px;${color}">${esc(text())}</div>
    <div class="preview axis-preview small" id="axPreview2" style="font-family:'${d.alias}',sans-serif;font-size:20px;${color}">ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ abcçdefgğhıijklmnoöprsştuüvyz 0123456789</div>`;
  const apply = () => {
    const css = variationCss(values);
    $('#axPreview').style.fontVariationSettings = css;
    $('#axPreview2').style.fontVariationSettings = css;
    $('#axPreview').style.fontFeatureSettings = $('#axPreview2').style.fontFeatureSettings = appliedSettings(d.id).features;
    for (const [tag] of axes) { const el = $(`[data-av="${tag}"]`); if (el) el.textContent = fmtNum(values[tag]); }
  };
  $('#axBody').oninput = e => {
    const tag = e.target.dataset.axis;
    if (!tag) return;
    values[tag] = +e.target.value;
    apply();
  };
  $('#axReset').onclick = () => { if (!detail) return; detail.axes = null; renderAxes(body); };
  $('#axCopy').onclick = () => copyText(`font-family: '${origFamily(S.byId.get(d.id) || fam.rep).replace(/'/g, "\\'")}';\nfont-variation-settings: ${variationCss(values)};`, t('CSS panoya kopyalandı'));
  apply();
}

// Sekmelerde aynı stil için yapılan OpenType ve eksen seçimleri (Şelale ve önizlemeler kullanır).
function appliedSettings(styleId) {
  return {
    features: detail && detail.ot && detail.ot.id === styleId ? featureSettingsCss(detail.ot.on) : 'normal',
    variations: detail && detail.axes && detail.axes.id === styleId ? variationCss(detail.axes.values) : ''
  };
}

// ---------- OpenType özellikleri ----------
// Fontun açılıp kapatılabilen özellikleri örnekli kartlar olarak; seçim önizlemeye anında uygulanır.
async function renderOpenType(body) {
  const fam = famOf();
  if (!fam.styles.some(s => s.id === detail.styleId)) detail.styleId = fam.rep.id;
  body.innerHTML = `<div class="glyph-tools">${fam.styles.length > 1 ? `<select id="otStyle">${fam.styles.map(s => `<option value="${esc(s.id)}" ${s.id === detail.styleId ? 'selected' : ''}>${esc(s.style)}</option>`).join('')}</select>` : ''}
    <span style="color:var(--muted);font-size:12px">${esc(t('Bir özelliğe tıklayınca önizlemede açılır ya da kapanır.'))}</span></div>
    <div id="otBody"><div style="color:var(--muted)">${esc(t('Okunuyor…'))}</div></div>`;
  if ($('#otStyle')) $('#otStyle').onchange = e => { if (!detail) return; detail.styleId = e.target.value; renderOpenType(body); };
  let d;
  try { d = await loadDetails(detail.styleId); } catch (e) { if ($('#otBody')) $('#otBody').textContent = t('Dosya okunamadı: {msg}', { msg: e.message }); return; }
  if (!body.isConnected || !detail || detail.tab !== 'opentype') return;
  const tags = visibleFeatures(d.features);
  if (!d.alias) { $('#otBody').innerHTML = `<div class="glyph-msg">${esc(t('Bu font önizlenemiyor: dosya tarayıcının font denetiminden geçemedi.'))}</div>`; return; }
  if (!tags.length) { $('#otBody').innerHTML = `<div class="glyph-msg">${esc(t('Bu fontta açılıp kapatılabilen OpenType özelliği yok.'))}</div>`; return; }
  if (!detail.ot || detail.ot.id !== d.id) detail.ot = { id: d.id, on: {} };
  const on = detail.ot.on;
  const st = S.st.settings;
  const color = st.color ? `color:${st.color};` : '';
  const family = `font-family:'${d.alias}',sans-serif;`;
  const card = tag => `<button class="ot-card" data-tag="${tag}" aria-pressed="false"><span class="ot-name">${esc(featureName(tag))}</span><code>${tag}</code><span class="dot"></span>
      <span class="ot-demo" style="${family}"><span class="ot-sample off" data-v="0">${esc(featureSample(tag))}</span><span class="ar">→</span><span class="ot-sample" data-v="1">${esc(featureSample(tag))}</span></span></button>`;
  const groups = OT_GROUPS.map(([id, name]) => [name, tags.filter(tag => featureGroup(tag) === id)]).filter(([, list]) => list.length);
  $('#otBody').innerHTML = `<div class="code-actions" style="margin:0 0 14px"><button class="btn ghost" id="otReset">${icons.reset}${t('Varsayılana dön')}</button><button class="btn" id="otCopy">${icons.copy}${t('CSS’i kopyala')}</button></div>
    <div class="preview axis-preview ot-preview" lang="${previewLang(text())}" id="otPreview" style="${family}font-size:${Math.max(st.size, 48)}px;${color}">${esc(text())}</div>
    <div class="preview axis-preview small ot-preview" id="otAlpha" style="${family}font-size:20px;${color}">ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ abcçdefgğhıijklmnoöprsştuüvyz 0123456789 1/2 3/4</div>
    ${groups.map(([name, list]) => `<h2 class="sec">${esc(t(name))}</h2><div class="ot-cards">${list.map(card).join('')}</div>`).join('')}`;
  for (const el of $$('#otBody .ot-sample')) el.style.fontFeatureSettings = `"${el.closest('.ot-card').dataset.tag}" ${el.dataset.v}`;
  const apply = () => {
    const css = featureSettingsCss(on);
    const vars = appliedSettings(d.id).variations;
    for (const el of [$('#otPreview'), $('#otAlpha')]) { el.style.fontFeatureSettings = css; el.style.fontVariationSettings = vars || 'normal'; }
    for (const c of $$('#otBody .ot-card')) {
      const isOn = featureState(on, c.dataset.tag) === 1;
      c.classList.toggle('on', isOn);
      c.setAttribute('aria-pressed', String(isOn));
      $('.dot', c).classList.toggle('on', isOn);
    }
  };
  $('#otBody').onclick = e => {
    const c = e.target.closest('.ot-card');
    if (!c) return;
    const tag = c.dataset.tag;
    const next = 1 - featureState(on, tag);
    if (next === (OT_DEFAULT_ON.has(tag) ? 1 : 0)) delete on[tag]; else on[tag] = next;
    apply();
    if (next === 1) pulseActivation($('.dot', c));
  };
  $('#otReset').onclick = () => { if (!detail) return; detail.ot = null; renderOpenType(body); };
  $('#otCopy').onclick = () => {
    const vars = appliedSettings(d.id).variations;
    copyText(`font-family: '${origFamily(S.byId.get(d.id) || fam.rep).replace(/'/g, "\\'")}';\nfont-feature-settings: ${featureSettingsCss(on)};${vars ? `\nfont-variation-settings: ${vars};` : ''}`, t('CSS panoya kopyalandı'));
  };
  apply();
}

// ---------- Şelale ----------
// Aynı metin sabit bir dizi boyutta alt alta; renk, satır aralığı, OpenType ve eksen ayarları uygulanır.
const WATERFALL = [120, 96, 72, 60, 48, 36, 30, 24, 20, 16, 14, 12, 10];

async function renderWaterfall(body) {
  const fam = famOf();
  if (!fam.styles.some(s => s.id === detail.styleId)) detail.styleId = fam.rep.id;
  body.innerHTML = `<div class="glyph-tools wf-tools">${fam.styles.length > 1 ? `<select id="wfStyle">${fam.styles.map(s => `<option value="${esc(s.id)}" ${s.id === detail.styleId ? 'selected' : ''}>${esc(s.style)}</option>`).join('')}</select>` : ''}
    <input id="wfText" class="wf-text" type="text" spellcheck="false" value="${esc(text())}" placeholder="${esc(t('Önizleme metni'))}"></div>
    <div id="wfBody"><div style="color:var(--muted)">${esc(t('Okunuyor…'))}</div></div>`;
  if ($('#wfStyle')) $('#wfStyle').onchange = e => { if (!detail) return; detail.styleId = e.target.value; renderWaterfall(body); };
  $('#wfText').oninput = e => {
    S.st.settings.previewText = e.target.value;
    $('#previewText').value = e.target.value;
    saveSettings();
    updateWaterfallLines();
    ctx.refreshList();
  };
  let d;
  try { d = await loadDetails(detail.styleId); } catch (e) { if ($('#wfBody')) $('#wfBody').textContent = t('Dosya okunamadı: {msg}', { msg: e.message }); return; }
  if (!body.isConnected || !detail || detail.tab !== 'waterfall') return;
  if (!d.alias) { $('#wfBody').innerHTML = `<div class="glyph-msg">${esc(t('Bu font önizlenemiyor: dosya tarayıcının font denetiminden geçemedi.'))}</div>`; return; }
  $('#wfBody').innerHTML = WATERFALL.map(px => `<div class="wf-row"><span class="wf-size">${px} px</span><div class="wf-line" style="font-family:'${d.alias}',sans-serif;font-size:${px}px"></div></div>`).join('');
  $('#wfBody').dataset.id = d.id;
  updateWaterfallLines();
}

function updateWaterfallLines() {
  const wrap = $('#wfBody');
  if (!wrap || !wrap.dataset.id) return;
  const st = S.st.settings;
  const { features, variations } = appliedSettings(wrap.dataset.id);
  wrap.style.background = st.bg && !st.invert ? st.bg : '';
  for (const el of $$('.wf-line', wrap)) {
    el.textContent = text();
    el.lang = previewLang(text());
    el.style.color = st.color || '';
    el.style.fontFeatureSettings = features;
    el.style.fontVariationSettings = variations || 'normal';
  }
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
  if (!d) throw new Error(t('Font okunamadı'));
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
  if (!detail) return d; // sayfa bu arada kapandı
  detail.cache = d;
  S.downloaded.add(styleId);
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
      <input id="gSearch" placeholder="${esc(t('Glif ara: karakter, U+00E7 …'))}" value="${esc(detail.glyph.q)}" spellcheck="false">
      <select id="gBlock"><option value="">${esc(t('Tüm bloklar'))}</option></select>
      <span id="gCount" style="color:var(--muted);font-size:12px"></span></div>
    <div class="glyph-layout"><div style="flex:1"><div class="glyph-grid" id="gGrid"><div style="padding:30px;color:var(--muted);background:var(--bg)">${esc(t('Glifler yükleniyor…'))}</div></div><div id="gMore"></div></div><div class="glyph-inspect" id="gInspect"></div></div>`;
  $('#gStyle').onchange = e => { if (!detail) return; detail.styleId = e.target.value; detail.glyph.sel = null; renderGlyphs(body); };
  let d;
  try { d = await loadDetails(detail.styleId); } catch (e) { $('#gGrid').innerHTML = `<div class="glyph-msg">${esc(t('Glifler okunamadı: {msg}', { msg: e.message }))}</div>`; return; }
  if (!body.isConnected || detail.tab !== 'glyphs') return;
  if (!d.alias) { $('#gGrid').innerHTML = `<div class="glyph-msg">${esc(t('Bu font önizlenemiyor: dosya tarayıcının font denetiminden geçemedi (bozuk ya da standart dışı olabilir). Bilgi ve lisans sekmesi yine de kullanılabilir.'))}</div>`; return; }
  const blockSel = $('#gBlock');
  const counts = BLOCKS.map(([n, a, b]) => [n, d.cps.filter(cp => cp >= a && cp <= b).length]).filter(x => x[1]);
  blockSel.innerHTML = `<option value="">${esc(t('Tüm bloklar ({n})', { n: d.cps.length }))}</option>` + counts.map(([n, c]) => `<option value="${esc(n)}" ${detail.glyph.block === n ? 'selected' : ''}>${esc(t(n))} (${c})</option>`).join('');
  const draw = () => {
    let cps = d.cps;
    const blk = BLOCKS.find(b => b[0] === detail.glyph.block);
    if (blk) cps = cps.filter(cp => cp >= blk[1] && cp <= blk[2]);
    const q = parseGlyphQuery(detail.glyph.q);
    if (q) cps = cps.filter(cp => q.has(cp));
    const shown = cps.slice(0, detail.glyph.limit);
    $('#gCount').textContent = t('{n} glif · toplam {total} glif (çizim)', { n: cps.length, total: d.numGlyphs });
    $('#gGrid').innerHTML = shown.map(cp => `<div class="glyph-cell ${detail.glyph.sel === cp ? 'sel' : ''}" data-cp="${cp}"><span class="g" style="font-family:'${d.alias}'">${esc(String.fromCodePoint(cp))}</span><span class="c">${hex(cp)}</span></div>`).join('') ||
      `<div style="padding:30px;color:var(--muted);background:var(--bg)">${esc(q ? t('Bu fontta bu glif yok.') : t('Glif yok.'))}</div>`;
    $('#gMore').innerHTML = cps.length > shown.length ? `<button class="btn more-glyphs" id="gMoreBtn">${esc(t('{n} glif daha göster', { n: cps.length - shown.length }))}</button>` : '';
    if ($('#gMoreBtn')) $('#gMoreBtn').onclick = () => { detail.glyph.limit += 1200; draw(); };
    inspect(detail.glyph.sel ?? shown.find(cp => cp > 0x20) ?? shown[0]);
  };
  const inspect = cp => {
    const box = $('#gInspect');
    if (cp == null) { box.innerHTML = ''; return; }
    const ch = String.fromCodePoint(cp);
    box.innerHTML = `<div class="big" style="font-family:'${d.alias}'">${esc(ch)}</div>
      <dl><dt>Unicode</dt><dd>U+${hex(cp)}</dd><dt>${t('Ondalık')}</dt><dd>${cp}</dd><dt>HTML</dt><dd>&amp;#x${hex(cp)};</dd><dt>CSS</dt><dd>\\${hex(cp)}</dd><dt>JS</dt><dd>${cp > 0xffff ? `\\u{${hex(cp)}}` : `\\u${hex(cp)}`}</dd></dl>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap"><button class="btn" data-copy="${esc(ch)}">${icons.copy}${t('Karakter')}</button><button class="btn" data-copy="&#x${hex(cp)};">HTML</button><button class="btn" data-copy="\\${hex(cp)}">CSS</button></div>
      <button class="btn ghost" style="margin-top:10px" id="gFind">${t('Bu glifi içeren fontları bul')}</button>`;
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
  $('#gGrid').ondblclick = e => { const c = e.target.closest('.glyph-cell'); if (c) copyText(String.fromCodePoint(+c.dataset.cp), t('Karakter kopyalandı')); };
  $('#gSearch').oninput = e => { detail.glyph.q = e.target.value; detail.glyph.sel = null; draw(); };
  blockSel.onchange = e => { detail.glyph.block = e.target.value; detail.glyph.sel = null; draw(); };
  draw();
}

// ---------- Bilgi ----------
async function renderInfo(body) {
  const fam = famOf();
  const tags = tagsOf(fam.key);
  const rows = [];
  const add = (k, v) => { if (v !== undefined && v !== null && v !== '') rows.push(`<dt>${esc(t(k))}</dt><dd>${v}</dd>`); };
  add('Aile', esc(fam.family));
  // Düzeltilmiş adlar yalnızca Swashly'de: diğer programların gördüğü özgün adlar da gösterilir.
  if (fam.fixed) add('Özgün aile adı', esc([...new Set(fam.styles.map(origFamily))].join(', ')));
  add('Kaynak', fam.source === 'google' ? 'Google Fonts' : esc(t('Yerel klasör')));
  add('Kategori', esc(fam.category));
  add('Tasarımcı', esc(fam.designer));
  add('Stiller', fam.styles.map(s => esc(s.style)).join(', '));
  if (fam.styles.some(s => origStyle(s) !== s.style)) add('Özgün stil adları', fam.styles.map(s => esc(origStyle(s))).join(', '));
  if (fam.source === 'google') {
    add('Eklenme tarihi', esc(fam.dateAdded));
    add('Popülerlik sırası', fam.popularity ? '#' + fam.popularity : '');
    add('Alfabeler', esc((fam.subsets || []).filter(s => s !== 'menu').join(', ')));
    add('Değişken eksenler', esc(fam.rep.axes?.join(', ')));
  }
  body.innerHTML = `<h2 class="sec">${t('Etiketler')}</h2><div class="tag-editor" id="tagEd"></div>
    <h2 class="sec">${t('Genel')}</h2><dl class="info-grid">${rows.join('')}</dl>
    <h2 class="sec">${t('Font dosyası ve lisans')}</h2><div id="infoFile"><span style="color:var(--muted)">${esc(t('Okunuyor…'))}</span></div>`;
  renderTagEditor($('#tagEd'), fam.key, tags);
  let d;
  try { d = await loadDetails(detail.styleId || fam.rep.id); } catch (e) { $('#infoFile').textContent = t('Dosya okunamadı: {msg}', { msg: e.message }); return; }
  if (!body.isConnected || detail.tab !== 'info') return;
  const n = d.names;
  const r2 = [];
  const add2 = (k, v) => { if (v) r2.push(`<dt>${esc(t(k))}</dt><dd>${v}</dd>`); };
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
  add2('Türkçe desteği', trOk ? esc(t('✓ Tam (ç ğ ı İ ö ş ü)')) : esc(t('✗ Eksik: {list}', { list: [...TR_CHARS].filter(c => !cpSet.has(c.codePointAt(0))).join(' ') })));
  add2('Birim/em', String(d.unitsPerEm));
  add2('Değişken eksenler', Object.entries(d.axes || {}).map(([k, a]) => esc(t('{tag} ({name}: {min}–{max}, varsayılan {def})', { tag: k, name: a.name, min: a.min, max: a.max, def: a.default }))).join('<br>'));
  add2('Dosya', esc(d.file));
  $('#infoFile').innerHTML = `<dl class="info-grid">${r2.join('')}</dl>` +
    (d.features?.length ? `<h2 class="sec">${t('OpenType özellikleri')}</h2><div class="features">${d.features.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : '');
  $$('[data-url]', body).forEach(a => a.onclick = () => api.openUrl(a.dataset.url));
}

function renderTagEditor(el, key, tags) {
  el.innerHTML = tags.map(tag => `<span class="t">${esc(tag)}<button data-rm="${esc(tag)}">${icons.x}</button></span>`).join('') +
    `<input placeholder="${esc(t('+ etiket ekle'))}" id="tagInput" list="tagList"><datalist id="tagList">${Object.values(S.st.tags).flat().filter((v, i, a) => a.indexOf(v) === i).map(tag => `<option value="${esc(tag)}">`).join('')}</datalist>`;
  el.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { setTags(key, tags.filter(x => x !== b.dataset.rm)); renderTagEditor(el, key, tagsOf(key)); } };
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
      faces += `@font-face {\n  font-family: ${cssStr(origFamily(s))};\n  src: local(${cssStr(s.fullName)}), url('${url}') format('${s.format === 'OTF' ? 'opentype' : 'truetype'}');\n  font-weight: ${s.weight};\n  font-style: ${s.italic ? 'italic' : 'normal'};\n  font-display: swap;\n}\n`;
    }
  }
  // Yerel fontlarda özgün aile adı (Windows ve diğer programlar fontu o adla tanır); düzeltilmiş
  // bir aile birden çok özgün aileden oluşuyorsa her biri için ayrı kural.
  for (const x of fams) {
    const list = x.fam.source === 'google' ? [x.fam.family] : [...new Set(x.styles.map(origFamily))];
    for (const name of list) usage += `.${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'font'} {\n  font-family: ${cssStr(name)}, ${fallbackFor(x.fam.category)};\n}\n`;
  }
  return { link, imp, faces, usage, all: [imp, faces, usage].filter(Boolean).join('\n\n') };
}

function renderCssTab(body) {
  const fam = famOf();
  const c = cssFor([{ fam, styles: fam.styles }]);
  const block = (title, code, id) => code ? `<h2 class="sec">${title}</h2><pre class="code">${esc(code)}</pre><div class="code-actions"><button class="btn" data-copyid="${id}">${icons.copy}${t('Kopyala')}</button></div>` : '';
  const codes = { link: c.link, imp: c.imp, faces: c.faces, usage: c.usage };
  body.innerHTML = block('HTML &lt;link&gt;', c.link, 'link') + block('CSS @import', c.imp, 'imp') + block('@font-face', c.faces, 'faces') + block(t('Kullanım'), c.usage, 'usage') +
    `<button class="btn primary" id="cssSave">${icons.download}${t('.css olarak kaydet')}</button>`;
  $$('[data-copyid]', body).forEach(b => b.onclick = () => copyText(codes[b.dataset.copyid]));
  $('#cssSave').onclick = () => api.exportCss(c.all, origFamily(fam.rep).replace(/\s+/g, '-').toLowerCase()).then(p => p && toast(t('Kaydedildi: {path}', { path: p })));
}

export function copyCss(fams) { copyText(cssFor(fams).all, t('CSS panoya kopyalandı')); }
export function exportCss(fams, name) {
  if (!fams.length) return toast(t('Dışa aktarılacak font yok'));
  api.exportCss(cssFor(fams).all, (name || 'fonts').replace(/\s+/g, '-').toLowerCase()).then(p => p && toast(t('Kaydedildi: {path}', { path: p })));
}

// ---------- Yazdırma ----------
export async function printSpecimen(fams, title) {
  if (!fams.length) return toast(t('Yazdırılacak font yok'));
  const list = fams.slice(0, 400);
  toast(t('Önizleme hazırlanıyor…'), 8000);
  const faces = await Promise.all(list.map(x => ensureFace(x.fam.rep)));
  await document.fonts.ready;
  const tx = text();
  $('#print').innerHTML = `<h1>${esc(title)}</h1><div class="pmeta">${esc(t('{n} font ailesi', { n: list.length }))} · ${new Date().toLocaleDateString(LOCALE)} · Swashly</div>` +
    list.map((x, i) => `<div class="spec"><div class="n">${esc(x.fam.family)} — ${esc(t('{n} stil', { n: x.styles.length }))}${x.fam.category ? ' · ' + esc(x.fam.category) : ''}</div>
      <div class="l1" style="font-family:'${faces[i].alias}'">${esc(tx)}</div>
      <div class="l2" style="font-family:'${faces[i].alias}'">ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ abcçdefgğhıijklmnoöprsştuüvyz 0123456789 !?&amp;@</div></div>`).join('');
  setTimeout(() => window.print(), 150);
}

// =====================================================================
// Karşılaştırma
// =====================================================================
// Seçilen aileler aynı metin ve boyutla alt alta ya da üst üste gösterilir. Her satırda stil
// seçilebilir. Üst üste görünümde her font ayrı renkte, yarı saydam çizilir.
const CMP_MAX = 8;
const CMP_COLORS = ['#ff6b3d', '#4cc4ff', '#3fd06b', '#ffb340', '#b06bff', '#ff6bd5', '#ffe14d', '#9aa4b2'];

export function openCompare(fams) {
  const keys = [...new Set(fams.map(x => (x.fam || x).key))].filter(k => S.famByKey.has(k));
  if (keys.length < 2) { toast(t('Karşılaştırmak için en az iki aile seçin')); return; }
  if (keys.length > CMP_MAX) toast(t('İlk {n} aile karşılaştırılıyor', { n: CMP_MAX }));
  hideAll();
  currentPage = 'compare';
  const st = S.st.settings;
  cmp = { keys: keys.slice(0, CMP_MAX), mode: 'rows', styles: {}, text: text(), size: Math.max(st.size, 36) };
  for (const k of cmp.keys) cmp.styles[k] = S.famByKey.get(k).rep.id;
  $('#comparePage').hidden = false;
  renderCompare();
}

function cmpStyle(k) {
  const fam = S.famByKey.get(k);
  return fam.styles.find(s => s.id === cmp.styles[k]) || fam.rep;
}

function renderCompare() {
  const page = $('#comparePage');
  page.innerHTML = `<div class="page-head"><button class="icon-btn" id="cBack" title="${esc(t('Geri (Esc)'))}">${icons.back}</button>
      <h1>${t('Karşılaştır')}</h1><span class="sub">${esc(t('{n} aile', { n: cmp.keys.length }))}</span><span class="grow"></span>
      <div class="seg cmp-mode"><button class="icon-btn ${cmp.mode === 'rows' ? 'on' : ''}" data-mode="rows" title="${esc(t('Alt alta'))}">${icons.rows}</button><button class="icon-btn ${cmp.mode === 'overlay' ? 'on' : ''}" data-mode="overlay" title="${esc(t('Üst üste'))}">${icons.layers}</button></div></div>
    <div class="toolbar cmp-tools"><div class="ptext"><span class="ptext-ico">${icons.type}</span><input id="cText" spellcheck="false" value="${esc(cmp.text)}" placeholder="${esc(t('Önizleme metni yazın'))}"></div>
      <div class="sizebox"><input type="range" id="cSize" min="12" max="240" value="${cmp.size}"><span class="size-label" id="cSizeLabel">${cmp.size}px</span></div></div>
    <div class="page-body" id="cBody"></div>`;
  $('#cBack').onclick = () => ctx.showFontsPage();
  $$('[data-mode]', page).forEach(b => b.onclick = () => { cmp.mode = b.dataset.mode; renderCompare(); });
  $('#cText').oninput = e => { cmp.text = e.target.value; $$('#cBody [data-cmp-text]').forEach(el => { el.textContent = cmp.text || ' '; el.lang = previewLang(cmp.text); }); };
  const sl = $('#cSize');
  const fill = () => sl.style.setProperty('--p', ((sl.value - sl.min) / (sl.max - sl.min) * 100) + '%');
  fill();
  sl.oninput = () => { cmp.size = +sl.value; $('#cSizeLabel').textContent = cmp.size + 'px'; fill(); $$('#cBody [data-cmp-text]').forEach(el => { el.style.fontSize = cmp.size + 'px'; }); };
  renderCompareBody();
}

function renderCompareBody() {
  const body = $('#cBody');
  const st = S.st.settings;
  const tx = esc(cmp.text || ' ');
  const lang = previewLang(cmp.text);
  const items = cmp.keys.map((k, i) => {
    const fam = S.famByKey.get(k);
    const s = cmpStyle(k);
    const face = requestFace(s, true);
    ensureFace(s);
    return { k, i, fam, s, face, color: CMP_COLORS[i % CMP_COLORS.length] };
  });
  const styleSelect = x => x.fam.styles.length > 1
    ? `<select data-style="${esc(x.k)}">${x.fam.styles.map(s => `<option value="${esc(s.id)}" ${s.id === x.s.id ? 'selected' : ''}>${esc(s.style)}</option>`).join('')}</select>`
    : `<span class="fmt">${esc(x.s.style)}</span>`;
  const remove = x => cmp.keys.length > 2 ? `<button class="icon-btn" data-rm="${esc(x.k)}" title="${esc(t('Karşılaştırmadan çıkar'))}">${icons.x}</button>` : '';
  const pending = x => (x.face.status === 'ready' ? '' : ' pending');
  if (cmp.mode === 'overlay') {
    body.innerHTML = `<div class="cmp-legend">${items.map(x => `<div class="cmp-key" data-key="${esc(x.k)}"><i style="background:${x.color}"></i><b>${esc(x.fam.family)}</b>${styleSelect(x)}${remove(x)}</div>`).join('')}</div>
      <div class="cmp-stage">${items.map(x => `<div class="preview cmp-layer${pending(x)}" data-cmp-text lang="${lang}" data-alias="${x.face.alias}" style="font-family:'${x.face.alias}',sans-serif;font-size:${cmp.size}px;color:${x.color}">${tx}</div>`).join('')}</div>`;
  } else {
    const color = st.color ? `color:${st.color};` : '';
    body.innerHTML = items.map(x => `<div class="style-row cmp-row" data-key="${esc(x.k)}"><div class="meta"><span class="dot ${stateOf(x.fam.styles.map(s => s.id))}" data-act="toggle" title="${esc(t('Etkinleştir / devre dışı bırak'))}"></span><b class="fam" data-act="open">${esc(x.fam.family)}</b>${styleSelect(x)}<span class="grow"></span>${remove(x)}</div>
      <div class="preview${pending(x)}" data-cmp-text lang="${lang}" data-alias="${x.face.alias}" style="font-family:'${x.face.alias}',sans-serif;font-size:${cmp.size}px;${color}white-space:normal">${tx}</div></div>`).join('');
  }
  body.onchange = e => {
    const k = e.target.dataset.style;
    if (!k) return;
    cmp.styles[k] = e.target.value;
    renderCompareBody();
  };
  body.onclick = e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { cmp.keys = cmp.keys.filter(k => k !== rm.dataset.rm); renderCompare(); return; }
    const row = e.target.closest('[data-key]');
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!row || !act) return;
    const fam = S.famByKey.get(row.dataset.key);
    if (act === 'toggle') toggleStyles(fam.styles);
    if (act === 'open') openDetail(fam.key);
  };
}

function updateCompareDots() {
  const newlyOn = [];
  $$('#cBody .cmp-row').forEach(r => {
    const fam = S.famByKey.get(r.dataset.key);
    const d = $('.dot', r);
    if (!fam || !d) return;
    updateDot(d, stateOf(fam.styles.map(s => s.id)), newlyOn);
  });
  if (newlyOn.length && newlyOn.length <= 6) newlyOn.forEach(pulseActivation);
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
  toast(t('{n} font stili bulundu', { n: found.size }));
}

function renderGlyphSearch() {
  const page = $('#glyphsPage');
  const quick = [['Türkçe karakterler', 'çğıİöşüÇĞÖŞÜ'], ['Türk lirası ₺', '₺'], ['Euro €', '€'], ['Kiril', 'Жя'], ['Yunanca', 'Ωλ'], ['Oklar', '→←'], ['Kesirler', '½¼'], ['Tipografik tırnak', '“”‘’'], ['Matematik', '∑∞≠']];
  page.innerHTML = `<div class="page-head"><h1>${t('Glif arama')}</h1></div>
    <div class="page-body"><p class="lead">${t('Bir veya daha fazla karakter yazın; kitaplığınızda bu karakterlerin hepsini içeren fontlar listelenir. Yerel fontlar ve indirilmiş Google fontları dosyadan tam olarak taranır; indirilmemiş Google fontları alfabe desteğine göre eşleştirilir.')}</p>
    <div class="glyph-tools"><input id="gsInput" placeholder="${esc(t('ör. ğ ş İ ₺ → ∞'))}" style="min-width:320px;font-size:16px;height:38px" spellcheck="false"><button class="btn primary" id="gsGo">${icons.search}${t('Ara')}</button></div>
    <h2 class="sec">${t('Hızlı aramalar')}</h2>
    <div class="chips" id="gsQuick">${quick.map(([l, c]) => `<button class="chip" data-c="${esc(c)}">${esc(t(l))}</button>`).join('')}</div></div>`;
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
  applyAutoResult(t('Seçilen belge'), r);
}
export async function autoFromPaths(paths) {
  const r = await api.autoPaths(paths);
  applyAutoResult(paths.map(p => p.split(/[\\/]/).pop()).join(', '), r);
}
function applyAutoResult(name, r) {
  S.st.active = r.active; S.st.recent = r.recent; syncSets(); emit('active');
  logAuto(name, r.ids);
  toast(r.ids.length ? t('{n} font etkinleştirildi', { n: r.ids.length }) : t('Belgede kitaplıkta olup pasif durumda olan font bulunamadı'));
}

function renderAuto() {
  const st = S.st.settings;
  const page = $('#autoPage');
  const logLine = l => l.ids.length
    ? t('{n} font: {list}', { n: l.ids.length, list: l.ids.slice(0, 8).map(id => S.byId.get(id)?.fullName || id).join(', ') + (l.ids.length > 8 ? '…' : '') })
    : t('yeni font yok');
  page.innerHTML = `<div class="page-head"><h1>${t('Otomatik aktivasyon')}</h1></div>
    <div class="page-body"><p class="lead">${t('Bir tasarım belgesindeki (PSD, AI, PDF, EPS, SVG, IDML, HTML, CSS, Sketch…) font adlarını bulur ve kitaplığınızdaki eşleşen fontları otomatik olarak etkinleştirir. İzleme klasörü seçerseniz, o klasöre kaydedilen veya açılan belgeler arka planda işlenir.')}</p>
    <div class="auto-drop"><b>${t('Belgeyi buraya bırakın')}</b>${t('veya')} <button class="btn primary" id="autoPick" style="margin-left:6px">${icons.target}${t('Belge seç…')}</button></div>
    <div class="field"><div class="lbl"><b>${t('İzleme klasörü')}</b><span>${t('Bu klasördeki belgeler değiştikçe fontları etkinleştirir')}</span></div>
      <div class="ctl">${st.watchFolder ? `<span class="path" title="${esc(st.watchFolder)}">${esc(st.watchFolder)}</span><button class="btn ghost" id="watchClear">${t('Kaldır')}</button>` : ''}<button class="btn" id="watchPick">${icons.folder}${st.watchFolder ? t('Değiştir') : t('Klasör seç')}</button></div></div>
    <h2 class="sec">${t('Geçmiş')}</h2>
    <div class="log">${autoLog.length ? autoLog.map(l => `<div><time>${l.t.toLocaleTimeString(LOCALE)}</time>${esc(l.file)} — ${esc(logLine(l))}</div>`).join('') : `<div style="color:var(--muted)">${t('Henüz bir işlem yok.')}</div>`}</div></div>`;
  $('#autoPick').onclick = autoFromFile;
  $('#watchPick').onclick = async () => { const p = await api.pickFolder(t('İzleme klasörünü seç')); if (p) { st.watchFolder = p; await api.set('settings', st); renderAuto(); toast(t('Klasör izleniyor')); } };
  if ($('#watchClear')) $('#watchClear').onclick = async () => { st.watchFolder = ''; await api.set('settings', st); renderAuto(); };
}

// =====================================================================
// Ayarlar
// =====================================================================
// Sistem: Windows'un açık/koyu moduna uyar; diğerleri minyatür İsviçre Seramik pencere önizlemesi.
const THEMES = [
  ['system', 'Sistem', ['#111216', '#15161a', '#f7f4ed', '#ece7dc']],
  ['dark', 'Grafit', ['#111216', '#15161a', '#ff6b3d', '#f4f1ea']],
  ['light', 'Açık', ['#f2eee5', '#f7f4ed', '#eb5224', '#141519']],
  ['midnight', 'Gece mavisi', ['#0f1523', '#111727', '#5b8cff', '#e4e9f7']],
  ['nord', 'Nord', ['#2b303b', '#2e3440', '#88c0d0', '#eceff4']],
  ['rose', 'Gül', ['#1f171a', '#221a1d', '#ec6f91', '#f5e6ea']],
  ['forest', 'Orman', ['#131a16', '#151d18', '#7ccf8a', '#e3efe6']],
  ['paper', 'Kâğıt', ['#f1ebdd', '#f7f2e6', '#c85224', '#231f1a']]
];

function themeCardHtml(k, l, c, on) {
  const preview = k === 'system'
    ? `<div class="sw split">${c.map(x => `<i style="background:${x}"></i>`).join('')}</div>`
    : `<div class="sw"><div class="sw-side" style="background:${c[0]}"><b style="background:${c[3]}"></b><b style="background:${c[3]};width:68%"></b></div><div class="sw-main" style="background:${c[1]}"><div class="sw-line" style="background:${c[3]}"></div><div class="sw-pill" style="background:${c[2]}"></div></div></div>`;
  return `<button class="theme-swatch ${on ? 'on' : ''}" data-theme="${k}">${preview}<span>${esc(t(l))}</span></button>`;
}

function showInterfaceFonts() {
  const fonts = [
    ['ui', 'Instrument Sans', t('Menüler ve düğmeler')],
    ['editorial', 'Newsreader', t('Sayfa başlıkları')],
    ['mono', 'JetBrains Mono', t('Ölçüler ve kısayollar')]
  ];
  openModal(`<h2 id="typeHeading">${t('Arayüz yazı tipleri')}</h2>
    ${fonts.map(([style, family, role]) => `<div class="type-row"><span class="type-sample" style="font-family:var(--font-${style})">${family}</span><span>${role}</span></div>`).join('')}
    <details class="type-license"><summary>${t('Lisans')} · SIL Open Font License 1.1</summary><pre id="fontLicense" lang="en">${t('Okunuyor…')}</pre></details>
    <div class="foot"><button class="btn primary" id="fontOK">${t('Tamam')}</button></div>`, m => {
    const pane = $('#fontLicense', m);
    const ok = $('#fontOK', m);
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-labelledby', 'typeHeading');
    ok.onclick = () => { closeModal(); $('#sFonts')?.focus(); };
    ok.focus();
    fetch('fonts/LICENSES.txt').then(r => {
      if (!r.ok) throw new Error(r.statusText);
      return r.text();
    }).then(text => { pane.textContent = text; })
      .catch(() => { pane.textContent = t('Lisans metni okunamadı.'); });
  });
}

function renderSettings() {
  const st = S.st.settings;
  const page = $('#settingsPage');
  const effects = [
    ['plain', icons.dimLight, t('Sade'), t('Sabit görünüm, ışık efektleri kapalı')],
    ['studio', icons.softLight, t('Stüdyo'), t('Yumuşak ışık ve akıcı geçişler')],
    ['vivid', icons.brightLight, t('Canlı'), t('Daha parlak ışık ve belirgin geçişler')]
  ];
  const effectNote = () => effects.find(([key]) => key === st.effects)?.[3] || '';
  const langOpt = (v, l) => `<option value="${v}" ${(st.lang || 'auto') === v ? 'selected' : ''}>${l}</option>`;
  page.innerHTML = `<div class="page-head"><h1>${t('Ayarlar')}</h1></div><div class="page-body"><div class="settings">
    <h2 class="sec">${t('Görünüm')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>${t('Renk teması')}</b><span>${t('Uygulamanın tamamı için')}</span></div><div class="ctl themes">${THEMES.map(([k, l, c]) => themeCardHtml(k, l, c, st.theme === k)).join('')}</div></div>
      <div class="field effect-field">
        <div class="lbl"><b id="effectLabel">${t('Işık ve hareket')}</b>
          <span id="effectNote" aria-live="polite"><span class="effect-detail">${effectNote()}</span><span class="effect-system">${t('Windows ayarı nedeniyle hareketler kapalı.')}</span></span>
        </div>
        <div id="sEffects" role="radiogroup" aria-labelledby="effectLabel" aria-describedby="effectNote">
          ${effects.map(([key, icon, name, note]) => `<label title="${esc(note)}"><input type="radio" name="effects" value="${key}" ${key === st.effects ? 'checked' : ''}><span>${icon}${name}</span></label>`).join('')}
        </div>
      </div>
      <div class="field"><div class="lbl"><b>${t('Dil · Language')}</b><span>${t('Değiştirince arayüz yeniden yüklenir')}</span></div>
        <div class="ctl"><select id="sLang" style="max-width:260px">${langOpt('auto', esc(t('Otomatik (Windows dili)')))}${langOpt('tr', 'Türkçe')}${langOpt('en', 'English')}</select></div></div>
    </div>
    <h2 class="sec">${t('Kitaplık')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>${t('Font klasörleri')}</b><span>${esc(t('{folders} klasör · {fonts} yerel font', { folders: S.st.folders.length, fonts: S.fonts.filter(f => f.source === 'local').length }))}</span></div>
        <div class="ctl" style="flex-direction:column;align-items:stretch">${S.st.folders.map(f => `<div class="folder-row"><span class="path" title="${esc(f.path)}">${esc(f.path)}</span><label class="check" title="${esc(f.autoBlocked ? t('Senkron klasöründe kullanılamaz') : t('Bu klasöre sonradan gelen fontlar kendiliğinden etkinleşir'))}"><input type="checkbox" data-autofolder="${f.id}" ${f.autoActivate === true ? 'checked' : ''} ${f.autoBlocked ? 'disabled' : ''}>${t('Yeni fontları otomatik etkinleştir')}</label><button class="btn ghost" data-rmfolder="${f.id}">${t('Kaldır')}</button></div>`).join('')}
        <div style="display:flex;gap:8px"><button class="btn" id="sAddFolder">${icons.folderPlus}${t('Klasör ekle')}</button><button class="btn ghost" id="sRescan">${icons.sync}${t('Yeniden tara')}</button></div></div></div>
      <div class="field"><div class="lbl"><b>Google Fonts</b><span>${esc(t('{n} stil · Etkinleştirilen fontlar indirilip önbelleğe alınır', { n: S.fonts.filter(f => f.source === 'google').length }))}</span></div>
        <div class="ctl"><label class="check" style="margin-bottom:0"><input type="checkbox" id="sGoogle" ${S.st.providers.google !== false ? 'checked' : ''}>${t('Sağlayıcı açık')}</label><button class="btn ghost" id="sGRefresh">${icons.sync}${t('Kataloğu yenile')}</button></div></div>
    </div>
    <h2 class="sec">${t('Koleksiyon senkronizasyonu')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>${t('Senkronizasyon klasörü')}</b><span>${t('OneDrive, Google Drive veya Dropbox içinde bir klasör seçin. Koleksiyonlar, favoriler, etiketler ve koleksiyonlardaki yerel font dosyaları bu klasör aracılığıyla bilgisayarlarınız arasında eşitlenir.')}</span></div>
        <div class="ctl">${st.syncFolder ? `<span class="path" title="${esc(st.syncFolder)}">${esc(st.syncFolder)}</span><button class="btn" id="sSyncNow">${icons.sync}${t('Şimdi eşitle')}</button><button class="btn ghost" id="sSyncClear">${t('Kapat')}</button>` : `<button class="btn" id="sSyncPick">${icons.folder}${t('Klasör seç')}</button>`}</div></div>
    </div>
    <h2 class="sec">${t('Otomatik aktivasyon')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>${t('İzleme klasörü')}</b><span>${t('Belgelerdeki fontları otomatik etkinleştirir')}</span></div>
        <div class="ctl">${st.watchFolder ? `<span class="path">${esc(st.watchFolder)}</span>` : `<span style="color:var(--muted)">${t('Kapalı')}</span>`}<button class="btn ghost" id="sAuto">${t('Ayarla')}</button></div></div>
    </div>
    <h2 class="sec">${t('Başlangıç ve tepsi')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>${t('Windows açılınca başlat')}</b><span id="sStartupNote">${t('Oturum açınca Swashly tepside sessizce başlar; etkin fontlar ve izleme klasörü hazır olur.')}</span></div>
        <div class="ctl"><label class="check" style="margin-bottom:0"><input type="checkbox" id="sStartup" data-loading="1" disabled>${t('Açılışta başlat')}</label></div></div>
      <div class="field"><div class="lbl"><b>${t('Kapatınca tepside çalışsın')}</b><span>${t('Pencereyi kapattığınızda Swashly saatin yanındaki simgede çalışmaya devam eder; izleme klasörü işlemeyi sürdürür. Tamamen kapatmak için simgeye sağ tıklayıp Çıkış’ı seçin.')}</span></div>
        <div class="ctl"><label class="check" style="margin-bottom:0"><input type="checkbox" id="sTray" ${st.tray !== false ? 'checked' : ''}>${t('Tepsi açık')}</label></div></div>
      <div class="field"><div class="lbl"><b>${t('Çıkınca fontları kapat')}</b><span>${t('Swashly tamamen kapanınca etkin fontlar Windows’tan kaldırılır ve bir sonraki açılışta yeniden yüklenir. Windows kapanırken ve güncelleme kurulurken yapılmaz.')}</span></div>
        <div class="ctl"><label class="check" style="margin-bottom:0"><input type="checkbox" id="sDeactQuit" ${st.deactivateOnQuit ? 'checked' : ''}>${t('Çıkışta kaldır')}</label></div></div>
    </div>
    <h2 class="sec">${t('Güncellemeler')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>${t('Yeni sürümleri denetle')}</b><span>${t('Açılışta ve açık kaldıkça 6 saatte bir GitHub’daki yayımlanmış sürümlere bakar. Hiçbir şey sormadan indirmez veya kurmaz.')}</span></div>
        <div class="ctl"><label class="check" style="margin-bottom:0"><input type="checkbox" id="sUpdAuto" ${st.checkUpdates !== false ? 'checked' : ''} ${S.update && S.update.store ? 'disabled' : ''}>${t('Otomatik denetle')}</label><span id="sUpdState" style="color:var(--muted);font-size:12.5px">${esc(updateStatusText())}</span><button class="btn ghost" id="sUpdNow" ${S.update && S.update.supported ? '' : 'disabled'}>${icons.sync}${t('Şimdi denetle')}</button></div></div>
    </div>
    <h2 class="sec">${t('Hakkında')}</h2>
    <div class="settings-card">
      <div class="field"><div class="lbl"><b>Swashly ${esc(S.version || '')}</b><span>${t('Açık kaynaklı font yöneticisi · MIT lisansı')}</span></div><div class="ctl" style="color:var(--muted);font-size:12.5px">${esc(t('Aktivasyon: {how}', { how: S.activationAvailable ? t('Windows GDI (kurulumsuz, oturum boyunca)') : t('kullanılamıyor') }))} · ${esc(t('{f} aile / {s} stil', { f: S.families.length, s: S.fonts.length }))}</div></div>
      <div class="field"><div class="lbl"><b>${t('Arayüz yazı tipleri')}</b><span>Instrument Sans · Newsreader · JetBrains Mono</span></div>
        <div class="ctl"><button class="btn" id="sFonts">${t('Örnekler ve lisans')}</button></div></div>
    </div>
  </div></div>`;
  page.onclick = async e => {
    const th = e.target.closest('[data-theme]');
    if (th) { st.theme = th.dataset.theme; saveSettings(); applyTheme(st.theme); renderSettings(); return; }
    const rm = e.target.closest('[data-rmfolder]');
    if (rm) { if (await confirmDialog(t('Klasörü kaldır'), t('Klasör kitaplıktan kaldırılsın mı? Dosyalar diskte kalır.'), t('Kaldır'))) ctx.reload(await api.removeFolder(rm.dataset.rmfolder)); return; }
    const id = e.target.closest('button')?.id;
    if (id === 'sFonts') showInterfaceFonts();
    if (id === 'sAddFolder') ctx.reload(await api.addFolder());
    if (id === 'sRescan') ctx.reload(await api.rescan());
    if (id === 'sGRefresh') { $('#loading').hidden = false; ctx.reload(await api.refreshProvider()); $('#loading').hidden = true; toast(t('Google kataloğu güncellendi')); }
    if (id === 'sSyncPick') { const p = await api.pickFolder(t('Senkronizasyon klasörünü seç')); if (p) { st.syncFolder = p; await api.set('settings', st); const r = await api.syncNow(); if (r && !r.error) ctx.reload(r); toast(t('Senkronizasyon açıldı')); renderSettings(); } }
    if (id === 'sSyncNow') { const r = await api.syncNow(); if (r && r.error) toast(t('Hata: {msg}', { msg: r.error })); else { ctx.reload(r); toast(t('Eşitlendi')); } }
    if (id === 'sSyncClear') { st.syncFolder = ''; await api.set('settings', st); renderSettings(); }
    if (id === 'sUpdNow') api.updateCheck();
    if (id === 'sAuto') { showPage('auto'); $$('.rail-btn[data-page]').forEach(x => x.classList.toggle('active', x.dataset.page === 'auto')); }
  };
  $('#sUpdAuto').onchange = async e => { st.checkUpdates = e.target.checked; await api.set('settings', st); };
  $('#sEffects').onchange = async e => {
    st.effects = e.target.value;
    applyEffects(st.effects);
    $('#effectNote .effect-detail').textContent = effectNote();
    await api.set('settings', st);
  };
  $('#sTray').onchange = async e => { st.tray = e.target.checked; await api.set('settings', st); };
  page.onchange = async e => {
    const box = e.target.closest('[data-autofolder]');
    if (box && await setFolderAuto(box.dataset.autofolder, box.checked)) { toast(t('Senkron klasöründe kullanılamaz')); renderSettings(); }
  };
  $('#sDeactQuit').onchange = async e => { st.deactivateOnQuit = e.target.checked; await api.set('settings', st); };
  // Başlangıç kaydının gerçek durumu Windows'tan okunur (Görev Yöneticisi'nde kapatılmış olabilir).
  api.startupStatus().then(s => {
    const box = $('#sStartup');
    if (!box) return;
    box.checked = s.enabled;
    box.disabled = !s.supported;
    delete box.dataset.loading;
    if (!s.supported) $('#sStartupNote').textContent = t('Microsoft Store sürümünde henüz yok.');
  });
  $('#sStartup').onchange = async e => { const s = await api.setStartup(e.target.checked); e.target.checked = s.enabled; };
  $('#sLang').onchange = async e => {
    st.lang = e.target.value;
    await api.set('settings', st);
    // Ana süreç dili yeniden çözer; sayfa yeni dille baştan çizilir.
    location.reload();
  };
  $('#sGoogle').onchange = async e => { $('#loading').hidden = false; ctx.reload(await api.toggleProvider('google', e.target.checked)); $('#loading').hidden = true; };
}

// =====================================================================
// Yardım
// =====================================================================
export function showHelp() {
  const k = [['Ara', 'Ctrl+F'], ['Önizleme metnini düzenle', 'Ctrl+T'], ['Liste / ızgara', 'Ctrl+G'], ['Kenar çubuğu', 'Ctrl+B'], ['Klasör ekle', 'Ctrl+O'], ['Ayarlar', 'Ctrl+,'],
    ['Tümünü seç', 'Ctrl+A'], ['Çoklu seçim', 'Ctrl+tık / Shift+tık'], ['Boyutu büyüt / küçült', '+ / −'], ['Kapat / geri', 'Esc']];
  const tips = [
    '• Ayarlar › Görünüm › Işık ve hareket bölümünde Sade, Stüdyo veya Canlı seçin. Windows’ta animasyonlar kapalıysa tercihiniz saklanır ve hareketler kapalı kalır.',
    '• Ctrl ile iki aile seçip “Font eşleştir”e tıklayın. Kendi başlığınızı ve gövde metninizi önizlemeye yazın.',
    '• “Çifti kaydet” ile tasarımınıza ad verin. Kayıtlı bir çifti seçip “Karşılaştır” ile aynı yazıyı iki farklı tasarımda görün.',
    '• “Galeri”de çift adı, font veya stil arayın. “Eksik fontu olanlar” ile dosyası taşınmış çiftleri bulup yeni stil seçin.',
    '• Kartın yıldızına tıklayın. “Yıldızlılar” ve “Metnime uygun” birlikte seçilirse yalnızca başlık ve gövde yazınızı destekleyen yıldızlı yerel çiftler görünür.',
    '• “Yedekler” ile çiftlerinizi ve yıldızlarınızı saklayın. Geri getirmek istediklerinizi listeden seçin.',
    '• “Görsel al” ile yazınızı PNG olarak kaydedin veya kopyalayın. Yan yana çıktı için önce “Karşılaştır”ı açın.',
    '• Tek tasarımda kare, dikey gönderi, hikâye veya yatay boyutu seçin. Renkleri ve hizalamayı değiştirmek için “Yan yana” seçimini kaldırın.',
    '• Tek görselde “Düzeni kaydet” ile ayarlarınıza ad verin. “Düzenlerim” bölümünde kendi yazınızla önizleyip uygulayın.',
    '• Aynı eşleştirme ekranında “Son düzeni kullan” ile en son kaydettiğiniz veya kopyaladığınız tek görselin ayarlarını yeni metne uygulayın.',
    '• “Metnime uygun” ile tüm karakterleri içeren önerileri bulun. Üstteki oklarla font seçimlerini geri alın veya yineleyin.',
    '• Öneri kartlarında kendi metninizi okuyun. Turuncu uyarı yerel fontta eksik olan işaretleri gösterir. Oklarla diğer önerilere geçin.',
    '• Yerel bir aileye sağ tıklayıp “Benzer fontlar”ı açın. Filtreler ile harf yüksekliği, genişliği ve çizgi farkını sınırlayın.',
    '• Fontun sağındaki anahtar: etkinleştir / devre dışı bırak (kurulum yapmadan).', '• Fontları sürükleyip kenar çubuğundaki koleksiyonlara, favorilere veya etiketlere bırakabilirsiniz.',
    '• Birden çok aileyi seçip “Karşılaştır” ile aynı metinle yan yana görebilirsiniz.', '• Koleksiyon adına çift tıklayarak yeniden adlandırın; sağ tık ile dışa aktarma, CSS ve yazdırma seçenekleri.',
    '• Klasörleri veya font dosyalarını pencereye sürükleyerek kitaplığa ekleyin.', '• Ayrıntı sayfasında bir stile çift tıklayınca o stilin Şelale görünümü açılır.',
    '• Bir klasöre sağ tıklayıp “Yeni fontları otomatik etkinleştir”i açarsanız o klasöre sonradan gelen fontlar kendiliğinden etkinleşir.',
    '• Klasörün yanındaki oka tıklayınca alt klasörleri açılır; alt klasöre tıklayınca yalnızca oradaki fontlar görünür.',
    '• Bir koleksiyona sağ tıklayıp “Alt koleksiyon ekle…” ile iç içe koleksiyonlar oluşturun; koleksiyonları sürükleyerek de taşıyabilirsiniz.',
    '• Yanlış gruplanan bir aileye sağ tıklayıp “Aile adını düzelt…”i seçin. Düzeltilen ad yalnızca Swashly’de görünür; diğer programlar fontu özgün adıyla görür.'];
  openModal(`<h2>${t('Kısayollar ve ipuçları')}</h2><table>${k.map(([a, b]) => `<tr><td>${esc(t(a))}</td><td>${t(b).split(' / ').map(x => `<kbd>${esc(x)}</kbd>`).join(' / ')}</td></tr>`).join('')}</table>
    <p class="lead" style="margin-top:16px">${tips.map(x => esc(t(x))).join('<br>')}</p>
    <div class="foot"><button class="btn primary" id="helpOk">${t('Tamam')}</button></div>`, m => { $('#helpOk', m).onclick = closeModal; });
}
