import { S, api } from './state.js';
import { $, $$, esc } from './ui.js';
import { icons } from './icons.js';
import { ensureFace } from './fontload.js';
import { pairCheck } from './pair-check.js';
import { t } from './i18n.js';

const roles = ['head', 'body'];
const labels = { head: t('Başlık'), body: t('Gövde') };
const perPage = 6;
export const missing = pair => roles.filter(role => !S.byId.has(pair.ids[role]));
const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');

// Eski klasör yolunu kartta gösterme. Google kimliği aile ve stil içeriyor.
function lostName(id) {
  return id.slice(2).split(/[\\/]/).pop().replace(/#\d+$/, '').replace(':', ' · ');
}

function matches(pair, terms) {
  if (!terms.length) return true;
  const fields = roles.map(role => {
    const id = pair.ids[role], f = S.byId.get(id);
    return f ? [f.family, f.style, f.ofamily, f.ostyle].join(' ') : lostName(id);
  });
  const key = fold([pair.name, ...fields].join(' '));
  return terms.every(term => key.includes(term));
}

export function galleryDialogs() {
  return `<dialog id="pairGallery" class="modal" aria-labelledby="pairGalleryTitle">
    <header>
      <h2 id="pairGalleryTitle">${icons.viewGrid}${t('Kayıtlı çiftler')}</h2>
      <button id="pairGalleryClose" class="icon-btn" aria-label="${t('Galeriyi kapat')}">${icons.x}</button>
    </header>
    <div class="gallery-tools">
      <label class="gallery-search">${icons.search}
        <input type="search" autocomplete="off" id="pairQuery" maxlength="128"
          placeholder="${t('Çift adı, font veya stil ara')}" aria-label="${t('Çift adı, font veya stil ara')}">
      </label>
      <label class="pair-match"><input type="checkbox" id="pairStars">${t('Yıldızlılar')}</label>
      <label class="pair-match" title="${t('Başlık ve gövdedeki tüm karakterleri destekleyen yerel çiftler')}">
        <input type="checkbox" id="pairFits">${t('Metnime uygun')}
      </label>
      <label class="pair-match"><input type="checkbox" id="pairMissingOnly">${t('Eksik fontu olanlar')}</label>
      <nav>
        <button id="pairPagePrev" class="icon-btn" aria-label="${t('Önceki sayfa')}">${icons.chevron}</button>
        <span id="pairTotal" role="status"></span>
        <button id="pairPageNext" class="icon-btn" aria-label="${t('Sonraki sayfa')}">${icons.chevron}</button>
      </nav>
    </div>
    <div id="pairStarError" role="alert"></div>
    <div id="pairChecking" role="status"></div>
    <div id="pairCards" aria-busy="false"></div>
    <div id="pairEmpty" hidden><span role="status"></span>
      <button class="btn" id="pairClearQuery">${t('Tüm çiftleri göster')}</button>
    </div>
  </dialog>
  <dialog id="pairRepairDialog" class="modal" aria-labelledby="pairRepairTitle" aria-describedby="pairRepairNote">
    <form>
      <h2 id="pairRepairTitle">${t('Eksik fontları değiştir')}</h2>
      <strong id="pairRepairName"></strong>
      <p id="pairRepairNote">${t('Yalnızca eksik stiller değişir. Boyutlar, satır aralığı ve zemin korunur.')}</p>
      <div id="pairRepairFields"></div>
      <div id="pairRepairError" role="alert"></div>
      <div class="foot">
        <button class="btn ghost" id="pairRepairCancel" type="button">${t('Vazgeç')}</button>
        <button class="btn primary" id="pairRepairConfirm" type="submit" disabled>${t('Değiştir')}</button>
      </div>
    </form>
  </dialog>`;
}

// Yalnızca açık sayfadaki yerel örnekleri yükle. Galeride gezinmek
// Google Fonts'a istek göndermesin veya başka fontla örnek göstermesin.
function drawSample(card, pair, role, text) {
  const sample = $(`[data-mini="${role}"]`, card);
  const font = S.byId.get(pair.ids[role]);
  const note = message => { sample.classList.add('mini-note'); sample.textContent = message; };
  if (!font) return note(t('Eksik · {alan}', { alan: labels[role] }));
  if (font.source !== 'local') return note(t('Google Fonts · Karşılaştır ile önizleyin'));
  const snippet = text.slice(0, 240).replace(/\s+/g, ' ').trim();
  ensureFace(font).then(face => {
    if (!sample.isConnected) return;
    if (face.status !== 'ready') return note(t('Önizleme yüklenemedi.'));
    sample.style.fontFamily = face.alias;
    sample.textContent = snippet || 'Aa';
  });
}

function showStar(button, pair) {
  const label = pair.starred ? t('Yıldızı kaldır') : t('Yıldız ekle');
  button.setAttribute('aria-label', label + ' · ' + pair.name);
  button.setAttribute('aria-pressed', !!pair.starred);
  button.title = label;
  button.innerHTML = pair.starred ? icons.starFill : icons.star;
}

function cardFor(pair, text, action, check) {
  const card = document.createElement('article');
  const lost = missing(pair);
  const button = (key, icon, label) =>
    `<button class="btn" data-action="${key}" aria-label="${esc(label + ' · ' + pair.name)}">${icon}${label}</button>`;
  const actions = lost.length ? button('repair', icons.reset, t('Eksik fontları değiştir')) :
    button('compare', icons.compare, t('Karşılaştır')) + button('apply', icons.check, t('Uygula'));
  card.innerHTML = `<div class="pair-mini${pair.dark ? ' dark' : ''}">
      <strong title="${esc(pair.name)}">${esc(pair.name)}</strong>
      <button class="icon-btn" data-action="star"></button>
      <div dir="auto" data-mini="head"></div>
      <div dir="auto" data-mini="body"></div>
    </div>
    <div class="mini-fonts"></div>
    <footer>${actions}</footer>`;
  showStar($('[data-action=star]', card), pair);
  for (const role of roles) {
    const font = S.byId.get(pair.ids[role]);
    const line = document.createElement('div');
    const title = font ? font.family + ' ' + font.style : lostName(pair.ids[role]);
    line.innerHTML = `<span>${labels[role]}</span><span title="${esc(title)}">${esc(title)}</span>
      <small data-mini-check="${role}" role="img" hidden></small><span>${pair.size[role]} px</span>`;
    check.badge($('small', line), pair, role, labels[role]);
    if (!font) line.className = 'mini-missing';
    $('.mini-fonts', card).append(line);
    drawSample(card, pair, role, text[role]);
  }
  for (const btn of $$('button', card)) btn.onclick = () => action(pair, btn);
  return card;
}

function mountRepair(done) {
  const dialog = $('#pairRepairDialog'), fields = $('#pairRepairFields');
  const confirm = $('#pairRepairConfirm'), cancel = $('#pairRepairCancel'), error = $('#pairRepairError');
  const stale = t('Kitaplık değişti. Pencereyi kapatıp yeniden deneyin.');
  dialog.onkeydown = e => e.stopPropagation();
  dialog.oncancel = e => { if (cancel.disabled) e.preventDefault(); };
  cancel.onclick = () => dialog.close();

  return pair => {
    const lost = missing(pair);
    if (!lost.length) return;
    $('#pairRepairName').textContent = pair.name;
    error.textContent = '';
    confirm.disabled = true;
    fields.replaceChildren();
    const choices = {};
    const validate = () => {
      confirm.disabled = lost.some(role => !choices[role].value);
      error.textContent = '';
    };
    for (const role of lost) {
      const group = document.createElement('div');
      group.className = 'repair-row';
      group.innerHTML = `<label for="repair-${role}">${labels[role]} · ${esc(lostName(pair.ids[role]))}</label>
        <select id="repair-${role}" data-repair-family="${role}"><option value="">${t('Aile seçin')}</option></select>
        <select data-repair-style="${role}" aria-label="${labels[role]} · ${t('Stil')}" disabled></select>`;
      const family = $('[data-repair-family]', group);
      const style = choices[role] = $('[data-repair-style]', group);
      // Aynı sıradaki aileler ve kaynak adları, seçili bir yedek olmadan.
      family.append(...Array.from($('#pair-head').options, option => option.cloneNode(true)));
      family.value = '';
      family.onchange = () => {
        const fam = S.famByKey.get(family.value);
        style.replaceChildren(...(fam?.styles || []).map(f => new Option(f.style, f.id)));
        style.disabled = !fam;
        if (fam) style.value = fam.rep.id;
        validate();
      };
      style.onchange = validate;
      fields.append(group);
    }
    $('form', dialog).onsubmit = async e => {
      e.preventDefault();
      if (confirm.disabled) return;
      const ids = Object.fromEntries(lost.map(role => [role, choices[role].value]));
      if (missing(pair).length !== lost.length || lost.some(r => S.byId.has(pair.ids[r]) || !S.byId.has(ids[r]))) {
        error.textContent = stale;
        return;
      }
      confirm.disabled = cancel.disabled = true;
      for (const sel of $$('select', fields)) sel.disabled = true;
      const result = await api.pairings('repair', { previous: pair.name, ids }).catch(() => ({ error: 'write' }));
      if (!dialog.isConnected || !dialog.open) return;
      confirm.disabled = cancel.disabled = false;
      for (const sel of $$('select', fields)) sel.disabled = false;
      if (result.error) {
        error.textContent = result.error === 'write' ? t('Değişiklik kaydedilemedi. Yeniden deneyin.') : stale;
        return;
      }
      dialog.close();
      done(result);
    };
    dialog.showModal();
    $('select', fields).focus();
  };
}

export function mountGallery({ items, current, selected, choose, repaired, starChanged }) {
  const gallery = $('#pairGallery'), query = $('#pairQuery'), only = $('#pairMissingOnly');
  const cards = $('#pairCards'), prev = $('#pairPagePrev'), next = $('#pairPageNext');
  const stars = $('#pairStars'), fits = $('#pairFits'), error = $('#pairStarError');
  const total = $('#pairTotal'), empty = $('#pairEmpty'), progress = $('#pairChecking');
  const saving = new Set();
  let start = 0, revision = 0, check, found = [];

  function clear() {
    revision++;
    check = null;
    found = [];
    cards.replaceChildren();
    progress.textContent = error.textContent = '';
    cards.setAttribute('aria-busy', 'false');
  }
  function close() {
    clear();
    gallery.close();
  }
  const repair = mountRepair(result => { close(); repaired(result); });
  async function toggleStar(pair, button) {
    if (saving.has(pair)) return;
    error.textContent = '';
    saving.add(pair);
    button.setAttribute('aria-busy', 'true');
    const starred = !pair.starred;
    const result = await api.pairings('star', { previous: pair.name, starred }).catch(() => ({ error: 'write' }));
    saving.delete(pair);
    button.removeAttribute('aria-busy');
    if (!gallery.isConnected || !items().includes(pair)) return;
    if (result.error) {
      if (gallery.open) error.textContent = t('Değişiklik kaydedilemedi. Yeniden deneyin.');
      return;
    }
    pair.starred = starred;
    starChanged(pair);
    if (!gallery.open) return;
    if (stars.checked || !button.isConnected) {
      const slot = [...$$('[data-action=star]', cards)].indexOf(button);
      const focused = document.activeElement === button;
      await draw();
      if (focused && gallery.open && document.activeElement === document.body) {
        const buttons = $$('[data-action=star]', cards);
        (buttons[Math.min(slot, buttons.length - 1)] || stars).focus();
      }
    } else showStar(button, pair);
  }
  function action(pair, button) {
    const key = button.dataset.action;
    if (key === 'star') return toggleStar(pair, button);
    if (key === 'repair') return repair(pair);
    if (missing(pair).length) return draw();
    close();
    choose(pair, key === 'compare');
  }

  function page(offset, message) {
    const active = selected();
    start = Math.max(0, Math.min(offset, Math.floor((found.length - 1) / perPage) * perPage));
    const visible = found.slice(start, start + perPage);
    const end = start + visible.length;
    cards.replaceChildren(...visible.map(p => {
      const card = cardFor(p, current().text, action, check);
      if (p === active) card.setAttribute('aria-current', 'true');
      return card;
    }));
    cards.scrollTop = 0;
    total.textContent = found.length ? `${start + 1}–${end} / ${found.length}` : '0';
    empty.hidden = !!found.length;
    $('span', empty).textContent = message || t('Eşleşen çift bulunamadı.');
    const focused = document.activeElement;
    prev.disabled = !start;
    next.disabled = end >= found.length;
    if (focused === next && next.disabled) (prev.disabled ? query : prev).focus();
    if (focused === prev && prev.disabled) (next.disabled ? query : next).focus();
  }
  async function draw(offset = start) {
    const id = ++revision;
    const live = () => id === revision && gallery.open && gallery.isConnected;
    const terms = fold(query.value).split(/\s+/).filter(Boolean);
    const candidates = items().filter(p => (!stars.checked || p.starred) &&
      (!only.checked || missing(p).length) && matches(p, terms));
    progress.textContent = '';
    cards.setAttribute('aria-busy', 'false');
    if (!fits.checked || !candidates.length || check.problem) {
      found = fits.checked ? [] : candidates;
      const noStars = stars.checked && !items().some(pair => pair.starred);
      page(offset, noStars ? t('Henüz yıldızlı çift yok. Bir kartın sağ üstündeki yıldıza tıklayın.') : fits.checked && check.problem);
      return;
    }
    cards.replaceChildren();
    cards.setAttribute('aria-busy', 'true');
    empty.hidden = prev.disabled = next.disabled = true;
    total.textContent = '';
    const accepted = [];
    for (const [i, pair] of candidates.entries()) {
      if (i % 10 === 0) progress.textContent = t('Denetleniyor… {n} / {total}', { n: i, total: candidates.length });
      const ok = await check.fits(pair, live);
      if (!live()) return;
      if (ok) accepted.push(pair);
    }
    progress.textContent = '';
    found = accepted;
    page(offset, t('Metninizi destekleyen yerel bir çift bulunamadı.'));
    cards.setAttribute('aria-busy', 'false');
  }
  function reset() {
    query.value = '';
    only.checked = stars.checked = fits.checked = false;
    error.textContent = '';
    draw(Math.floor(items().indexOf(selected()) / perPage) * perPage);
    query.focus();
    $('[aria-current=true]', cards)?.scrollIntoView({ block: 'nearest' });
  }
  gallery.onkeydown = e => {
    e.stopPropagation();
    if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); query.focus(); query.select(); }
  };
  gallery.oncancel = clear;
  gallery.onclose = () => { if (!gallery.open) clear(); };
  $('#pairGalleryClose').onclick = close;
  $('#pairClearQuery').onclick = reset;
  $('#pairBrowse').onclick = () => {
    check = pairCheck(current().text, S.byId);
    gallery.showModal();
    reset();
  };
  $('#pairRepair').onclick = () => repair(selected());
  query.oninput = stars.onchange = () => draw(0);
  only.onchange = () => { if (only.checked) fits.checked = false; draw(0); };
  fits.onchange = () => { if (fits.checked) only.checked = false; draw(0); };
  prev.onclick = () => page(start - perPage);
  next.onclick = () => page(start + perPage);
  return { refresh() {
    if (!gallery.open) return;
    check = pairCheck(current().text, S.byId);
    draw();
  } };
}
