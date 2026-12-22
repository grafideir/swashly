// Örnek metin oturumda kalır. Kayıtlı çiftlere ve font isteklerine eklenmez.
import { S, famKey } from './state.js';
import { $, $$, esc, debounce } from './ui.js';
import { sampleChars, checkCoverage, textMatches, showSupported } from './coverage.js';
import { t, LOCALE } from './i18n.js';
import { ensureFace } from './fontload.js';
import { icons } from './icons.js';
import { savedControls, referencePaper, mountPairs } from './pair-saved.js';
import { imageDialog, mountImage } from './pair-image.js';
import { emptyLimits, hasLimits, measureFields, metricText, similar, updateLimits } from './discovery.js';

const roles = ['head', 'body'];
const labels = { head: t('Başlık'), body: t('Gövde') };
const samples = {
  head: t('Şehrin ilk ışıkları'),
  body: t('Gün doğarken iskeleye ilk vapur yanaştı. Çay bardaklarının şıngırtısı martı seslerine karıştı. İstanbul henüz uyanıyordu.')
};
const order = new Intl.Collator(LOCALE, { numeric: true });
let session, saved;

function initial(head, body) {
  return {
    ids: { head: head.rep.id, body: body.rep.id },
    size: { head: 56, body: 20 }, text: { ...samples },
    leading: 1.55, target: 'head', dark: false, limits: emptyLimits(),
    match: false, past: [], future: [], start: 0
  };
}

const face = role => S.byId.get(session.ids[role]);
const family = role => S.famByKey.get(famKey(face(role)));
const control = (name, role) => $(`[data-pair-${name}="${role}"]`);

function roleControls(role) {
  const label = labels[role];
  return `<div class="pair-field">
    <div class="pair-label">
      <label for="pair-${role}">${label}</label>
      <small id="pair-status-${role}" data-pair-coverage="${role}" role="status"></small>
    </div>
    <select id="pair-${role}" data-pair-family="${role}" aria-describedby="pair-status-${role}" aria-label="${esc(label + ' · ' + t('Aile'))}"></select>
    <select data-pair-style="${role}" aria-label="${esc(label + ' · ' + t('Stil'))}"></select>
    <label class="pair-px"><input type="number" min="8" max="200" step="1" data-pair-size="${role}"
      aria-label="${esc(label + ' · ' + t('Boyut'))}"><span>px</span></label>
    <small hidden data-pair-error="${role}">${t('Önizleme yüklenemedi. Yedek font gösteriliyor.')}</small>
  </div>`;
}

function markup() {
  return `<div class="page-head">
    <button class="icon-btn" id="pairBack" title="${esc(t('Geri (Esc)'))}">${icons.back}</button>
    <h1>${t('Font eşleştirme')}</h1><span class="grow"></span>
    <div class="seg pair-history">
      <button class="icon-btn" id="pairUndo" disabled title="${t('Font seçimini geri al')}" aria-label="${t('Font seçimini geri al')}">${icons.undo}</button>
      <button class="icon-btn" id="pairRedo" disabled title="${t('Font seçimini yinele')}" aria-label="${t('Font seçimini yinele')}">${icons.redo}</button>
    </div>
    <button class="btn" id="pairTheme">${icons.contrast}${t('Zemini değiştir')}</button>
    <button class="btn ghost" id="pairReset">${icons.reset}${t('Sıfırla')}</button>
  </div>
  <div class="page-body"><div class="pair-wrap">
    ${savedControls()}
    <div class="pair-controls">
      ${roleControls('head')}
      <button class="btn" id="pairSwap" title="${esc(t('Yer değiştir'))}" aria-label="${esc(t('Yer değiştir'))}">${icons.swap}</button>
      ${roleControls('body')}
    </div>
    <div class="pair-tools"><span>${t('Yazmak için örnek metne tıklayın.')}</span>
      <label for="pairLeading">${t('Satır aralığı')}</label>
      <input type="range" id="pairLeading" min=".8" max="2.5" step=".05">
      <output for="pairLeading" id="pairLine"></output>
      <button class="btn" id="pairImage" aria-haspopup="dialog">${icons.download}${t('Görsel al')}</button>
    </div>
    ${imageDialog()}
    <div id="pairSpread">
    <article class="pair-paper" id="pairPaper">
      <div class="pair-kicker"><span>${t('Kent defteri')}</span><span>${t('Geçerli seçim')}</span><i></i> 01</div>
      <div data-pair-text="head" aria-describedby="pair-status-head" contenteditable="plaintext-only" role="textbox" aria-label="${t('Başlık metni')}" spellcheck="false"></div>
      <div data-pair-text="body" aria-describedby="pair-status-body" contenteditable="plaintext-only" role="textbox" aria-multiline="true" aria-label="${t('Gövde metni')}" spellcheck="false"></div>
      <div class="pair-caption"></div>
    </article>
    ${referencePaper()}
    </div>
    <div class="pair-similar">
      <h2>${icons.sparkle}${t('Benzer fontlar')}</h2>
      <select id="pairTarget" aria-label="${esc(t('Benzerini bul'))}">
        <option value="head">${t('Başlık için')}</option><option value="body">${t('Gövde için')}</option>
      </select>
      <label class="pair-match" title="${t('Metindeki tüm karakterleri içeren önerileri göster')}">
        <input type="checkbox" id="pairMatch" aria-controls="pairResults">${t('Metnime uygun')}
      </label>
      <button class="btn ghost" id="pairClear" hidden>${t('Filtreleri sıfırla')}</button>
      <button class="btn" id="pairFilters" aria-controls="pairLimits" aria-expanded="false">${t('Filtreler')}${icons.caretDown}</button>
    </div>
    <div class="measure-grid" id="pairLimits" hidden>${measureFields(session.limits)}</div>
    <div class="pair-reference">
      <div id="pairReference"></div>
      <span id="pairScan" role="status"></span>
      <div id="pairPager" hidden>
        <button class="icon-btn" id="pairPrev" aria-label="${t('Önceki öneriler')}" title="${t('Önceki öneriler')}">${icons.chevron}</button>
        <span id="pairCount" role="status"></span>
        <button class="icon-btn" id="pairNext" aria-label="${t('Sonraki öneriler')}" title="${t('Sonraki öneriler')}">${icons.chevron}</button>
      </div>
    </div>
    <div id="pairResults"></div>
  </div></div>`;
}

function applySize(role) {
  const el = control('text', role);
  el.style.fontSize = session.size[role] + 'px';
  if (role === 'body') {
    el.style.lineHeight = session.leading;
    const range = $('#pairLeading');
    range.style.setProperty('--p', ((session.leading - range.min) / (range.max - range.min) * 100) + '%');
    $('#pairLine').textContent = session.leading.toLocaleString(LOCALE);
  }
}

// Metin düzenlenirken sıralamayı ve kartları yeniden kurma. Sadece ekranda
// görünen üç stil ve seçili yüz normal görünümde denetlenir.
function updateSamples(cps = sampleChars(session.text[session.target])) {
  const text = session.text[session.target];
  const snippet = [...text.slice(0, 200)].slice(0, 90).join('').replace(/\s+/g, ' ').trim();
  for (const button of $$('#pairResults [data-suggest]')) {
    const fam = S.famByKey.get(button.dataset.suggest);
    if (!fam) continue;
    $('.pair-sample', button).textContent = snippet;
    const support = $('.pair-support', button);
    if (session.match) showSupported(support);
    else checkCoverage(support, fam.rep, cps);
  }
}

function preview(role) {
  const el = control('text', role);
  const chosen = face(role);
  const error = control('error', role);
  const support = control('coverage', role);
  support.hidden = false;
  checkCoverage(support, chosen, sampleChars(session.text[role]));
  error.hidden = true;
  el.style.fontFamily = '';
  ensureFace(chosen).then(font => {
    if (!el.isConnected || face(role) !== chosen) return;
    error.hidden = font.status === 'ready';
    support.hidden = !error.hidden;
    if (error.hidden) el.style.fontFamily = font.alias;
  });
}

function updateRole(role) {
  const fam = family(role);
  control('family', role).value = fam.key;
  const style = control('style', role);
  style.replaceChildren(...fam.styles.map(f => new Option(f.style, f.id)));
  style.value = session.ids[role];
  preview(role);
}

// Sıradan seçimlerde yalnız fontlar ve öneri sırası geri alınır.
// Bir çift uygulanırken değişen görünüm de aynı adımda saklanır.
function historyButtons() {
  const undo = $('#pairUndo'), redo = $('#pairRedo');
  const focused = document.activeElement;
  undo.disabled = !session.past.length;
  redo.disabled = !session.future.length;
  if (focused === undo && undo.disabled && !redo.disabled) redo.focus({ preventScroll: true });
  if (focused === redo && redo.disabled && !undo.disabled) undo.focus({ preventScroll: true });
}

function selection(withDesign) {
  const { ids, start, size, leading, dark } = session;
  return { ids: { ...ids }, start, design: withDesign ? { size: { ...size }, leading, dark } : null };
}

function setFonts(ids, start = 0, design) {
  const changed = roles.filter(role => session.ids[role] !== ids[role]);
  session.ids = { ...ids };
  if (design) {
    session.size = { ...design.size };
    session.dark = design.dark;
    session.leading = design.leading;
    applyDesign();
  }
  changed.forEach(updateRole);
  saved.updateCaption();
  historyButtons();
  if (changed.length) suggestions(start);
}

function choose(ids, design) {
  const layoutChanged = design && (session.dark !== design.dark || session.leading !== design.leading ||
    roles.some(r => session.size[r] !== design.size[r]));
  if (!layoutChanged && roles.every(role => session.ids[role] === ids[role])) return;
  session.past.push(selection(layoutChanged));
  if (session.past.length > 20) session.past.shift();
  session.future.length = 0;
  setFonts(ids, 0, design);
}

function restore(from, to) {
  if (!from.length) return;
  const { ids, start, design } = from.pop();
  to.push(selection(!!design));
  setFonts(ids, start, design);
}

function pruneHistory() {
  // Kaldırılan fontlara veya aynı seçime geri dönme.
  for (const stack of [session.past, session.future]) {
    let newer = session.ids;
    for (let i = stack.length - 1; i >= 0; i--) {
      const { ids } = stack[i];
      if (roles.some(r => !S.byId.has(ids[r])) || (!stack[i].design && roles.every(r => ids[r] === newer[r]))) stack.splice(i, 1);
      else newer = ids;
    }
  }
  historyButtons();
}

// Her değişiklik önceki okumayı geçersiz kılar. Bir seferde yalnızca
// bir dosya istenir. Sayfa kapatılırsa sıradaki fonta geçilmez.
let searchId = 0;

// Öneri hedefi, metin filtresi veya kitaplık değişmişse eski sayfa
// numaraları yeni listeye ait değildir. Font seçimleri yine de geçerli.
function forgetPages() {
  session.start = 0;
  for (const item of [...session.past, ...session.future]) item.start = 0;
}

function suggestions(restoreStart) {
  if (restoreStart === undefined) forgetPages();
  session.start = 0;
  const id = ++searchId;
  const source = face(session.target);
  const box = $('#pairResults'), status = $('#pairScan'), pager = $('#pairPager');
  const local = source.source === 'local';
  $('#pairReference').textContent = local ? source.family + '   ·   ' + metricText(source) : source.family;
  $('#pairMatch').checked = session.match;
  $('#pairMatch').disabled = !local;
  $('#pairClear').hidden = !hasLimits(session.limits) && !session.match;
  box.replaceChildren();
  status.textContent = '';
  pager.hidden = true;
  const prev = $('#pairPrev'), next = $('#pairNext');
  prev.onclick = next.onclick = null;
  box.setAttribute('aria-live', 'polite');
  box.setAttribute('aria-busy', 'false');
  if (!local) {
    box.textContent = t('Benzerlik için kitaplığınızdan yerel bir font seçin.');
    return;
  }
  if (S.measuring) {
    box.textContent = t('Ölçüm sürüyor, sonuçlar henüz eksik olabilir.');
    return;
  }
  const cps = sampleChars(session.text[session.target]);
  if (session.match && !cps?.length) {
    box.textContent = cps ? t('Denetlemek için bir metin yazın.') : t('512 farklı karaktere kadar denetlenebilir.');
    return;
  }
  const candidates = similar(source, S.families, session.limits);
  if (!candidates.length) {
    box.textContent = hasLimits(session.limits) ? t('Uyan font yok. Filtreleri sıfırlayın.') :
      t('En az iki ortak ölçüsü olan başka bir yerel aile bulunamadı.');
    return;
  }
  box.removeAttribute('aria-live');
  const filter = session.match ? textMatches(candidates, cps) : null;
  const picks = filter ? filter.matches : candidates;
  const current = () => id === searchId && box.isConnected && !$('#pairPage').hidden;
  let start = 0, busy = false;

  function drawCards() {
    for (const fam of picks.slice(start + box.childElementCount, start + 3)) addSuggestion(box, fam);
    updateSamples(filter ? cps : undefined);
  }

  async function draw(offset) {
    if (busy || !current()) return;
    start = session.start = offset;
    box.replaceChildren();
    if (filter) {
      busy = true;
      box.setAttribute('aria-busy', 'true');
      let lastUpdate = 0;
      const progress = () => {
        if (box.childElementCount < Math.min(3, picks.length - start)) drawCards();
        const now = performance.now();
        if (now - lastUpdate >= 250) {
          lastUpdate = now;
          status.textContent = t('Denetleniyor… {n} / {total}', { n: filter.checked, total: candidates.length });
        }
      };
      progress();
      await filter.fill(start + 4, current, progress);
      if (!current()) return;
      busy = false;
      if (start && start >= picks.length) {
        start = session.start = 0;
        drawCards();
      }
      const notes = [];
      if (filter.unread) notes.push(t('Okunamayan font sayısı · {n}', { n: filter.unread }));
      if (filter.checked === candidates.length && picks.length <= 3 && picks.length) {
        notes.unshift(t('{n} uygun font', { n: picks.length }));
      }
      status.textContent = notes.join('  ·  ');
      if (!picks.length) {
        box.setAttribute('aria-live', 'polite');
        box.textContent = filter.unread === candidates.length ? t('Karakterler denetlenemedi.') :
          t('Öneriler arasında metnin tamamını destekleyen font bulunamadı.');
      }
      box.setAttribute('aria-busy', 'false');
    } else {
      drawCards();
    }
    const end = Math.min(start + 3, picks.length);
    const more = filter && filter.checked < candidates.length;
    $('#pairCount').textContent = (start + 1) + '–' + end + (more ? '' : ' / ' + picks.length);
    pager.hidden = picks.length <= 3;
    const focused = document.activeElement;
    prev.disabled = start === 0;
    next.disabled = end === picks.length;
    if (focused === prev && prev.disabled) next.focus({ preventScroll: true });
    if (focused === next && next.disabled) prev.focus({ preventScroll: true });
  }
  prev.onclick = () => draw(start - 3);
  next.onclick = () => draw(start + 3);
  draw(restoreStart && restoreStart < candidates.length ? restoreStart : 0);
}

function addSuggestion(box, fam) {
  const button = document.createElement('button');
  button.dataset.suggest = fam.key;
  button.innerHTML = '<strong></strong><span class="pair-sample" dir="auto"></span>' +
    '<small class="pair-support"></small><small class="pair-metric"></small>';
  $('strong', button).textContent = fam.family;
  $('.pair-metric', button).textContent = metricText(fam.rep);
  button.title = t('{alan} için {aile} kullan', { alan: labels[session.target], aile: fam.family });
  button.onclick = () => {
    const role = session.target;
    choose({ ...session.ids, [role]: fam.rep.id });
    control('family', role).focus({ preventScroll: true });
  };
  box.append(button);
  ensureFace(fam.rep).then(font => {
    if (!button.isConnected) return;
    const sample = $('.pair-sample', button);
    if (font.status === 'ready') sample.style.fontFamily = font.alias;
    else {
      sample.hidden = true;
      $('.pair-support', button).hidden = true;
      $('.pair-metric', button).textContent = t('Önizleme yüklenemedi.');
    }
  });
}

function fillChoices() {
  pruneHistory();
  const sorted = [...S.families].sort((a, b) => order.compare(a.family, b.family));
  const options = sorted.map(f => `<option value="${esc(f.key)}">${esc(f.family)}${f.source === 'google' ? ' · Google' : ''}</option>`).join('');
  for (const role of roles) {
    control('family', role).innerHTML = options;
    updateRole(role);
  }
  saved.refresh();
  suggestions();
}

function applyDesign() {
  for (const role of roles) {
    control('size', role).value = session.size[role];
    applySize(role);
  }
  $('#pairPaper').classList.toggle('dark', session.dark);
  $('#pairTheme').setAttribute('aria-pressed', session.dark);
  $('#pairLeading').value = session.leading;
}

function applySession() {
  for (const role of roles) control('text', role).textContent = session.text[role];
  $('#pairTarget').value = session.target;
  applyDesign();
  fillChoices();
}

// Yalnız seçimler ve öneriler yenilenir. Yazı alanları ve imleç yerinde kalır.
export function refreshPair(back) {
  if (!S.families.length) {
    for (const dialog of $$('#pairPage dialog[open]').reverse()) dialog.close();
    back();
    return;
  }
  for (const role of roles) {
    if (!face(role)) session.ids[role] = S.families[0].rep.id;
  }
  fillChoices();
}

export function renderPair(selected, focusSimilar, back) {
  const head = selected[0] || S.families.find(f => f.source === 'local') || S.families[0];
  const body = selected[1] || S.families.find(f => f.source === 'local' && f !== head) || head;
  if (!session) session = initial(head, body);
  for (const [i, role] of roles.entries()) {
    const pick = selected[i];
    if (pick || !face(role)) session.ids[role] = (pick || (i ? body : head)).rep.id;
  }
  if (selected.length) {
    session.target = 'head';
    session.past.length = session.future.length = 0;
  }
  if (focusSimilar) {
    session.limits = emptyLimits();
    session.match = false;
  }
  const defaults = { ...session.ids };
  const page = $('#pairPage');
  page.innerHTML = markup();
  saved = mountPairs(() => session, pair => choose(pair.ids, pair));
  mountImage(() => session, saved.reference);
  $('#pairBack').onclick = back;
  $('#pairTheme').onclick = e => {
    session.dark = $('#pairPaper').classList.toggle('dark');
    e.currentTarget.setAttribute('aria-pressed', session.dark);
  };
  $('#pairUndo').onclick = () => restore(session.past, session.future);
  $('#pairRedo').onclick = () => restore(session.future, session.past);
  $('#pairSwap').onclick = () => choose({ head: session.ids.body, body: session.ids.head });
  $('#pairReset').onclick = () => {
    saved.closeComparison();
    const fallback = S.families[0];
    session = initial(fallback, fallback);
    for (const role of roles) if (S.byId.has(defaults[role])) session.ids[role] = defaults[role];
    panel.innerHTML = measureFields(session.limits);
    toggleFilters(false);
    applySession();
  };
  for (const role of roles) {
    control('family', role).onchange = e => {
      choose({ ...session.ids, [role]: S.famByKey.get(e.target.value).rep.id });
    };
    control('style', role).onchange = e => {
      choose({ ...session.ids, [role]: e.target.value });
    };
    const size = control('size', role);
    size.oninput = () => {
      if (size.value && size.validity.valid) {
        session.size[role] = size.valueAsNumber;
        applySize(role);
        saved.updateCaption();
      }
    };
    size.onchange = () => { size.value = session.size[role]; };
    const text = control('text', role);
    const update = debounce(pending => {
      if (!text.isConnected || page.hidden || !face(role)) return;
      const cps = sampleChars(session.text[role]);
      checkCoverage(control('coverage', role), face(role), cps);
      if (session.target !== role) return;
      if (!session.match) updateSamples(cps);
      else if (pending === searchId) suggestions();
    }, 180);
    text.oninput = () => {
      session.text[role] = text.textContent;
      saved.updateText(role);
      if (session.match && session.target === role) {
        // Eski metnin kartları bekleme sırasında seçilemesin.
        searchId++;
        forgetPages();
        $('#pairResults').replaceChildren();
        $('#pairResults').setAttribute('aria-busy', 'true');
        $('#pairPager').hidden = true;
        $('#pairScan').textContent = '';
      }
      update(searchId);
    };
  }
  $('#pairLeading').oninput = e => { session.leading = e.target.valueAsNumber; applySize('body'); };
  $('#pairTarget').onchange = e => { session.target = e.target.value; suggestions(); };
  $('#pairMatch').onchange = e => { session.match = e.target.checked; suggestions(); };
  const panel = $('#pairLimits');
  const toggleFilters = show => {
    panel.hidden = !show;
    $('#pairFilters').setAttribute('aria-expanded', show);
  };
  toggleFilters(hasLimits(session.limits));
  $('#pairFilters').onclick = () => toggleFilters(panel.hidden);
  panel.oninput = e => { updateLimits(e.target, session.limits); suggestions(); };
  $('#pairClear').onclick = () => {
    session.match = false;
    session.limits = emptyLimits();
    $('#pairMatch').focus({ preventScroll: true });
    panel.innerHTML = measureFields(session.limits);
    suggestions();
  };
  applySession();
  if (focusSimilar) {
    $('#pairTarget').focus();
    $('.pair-similar').scrollIntoView({ block: 'start' });
  } else $('#pairBack').focus({ preventScroll: true });
}

export function refreshSuggestions() { suggestions(); }
