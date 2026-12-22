import { S, api } from './state.js';
import { $, debounce, toast } from './ui.js';
import { icons } from './icons.js';
import { ensureFace } from './fontload.js';
import { checkCoverage, sampleChars } from './coverage.js';
import { galleryDialogs, mountGallery, missing } from './pair-gallery.js';
import { backupDialog, mountBackups } from './pair-backups.js';
import { t } from './i18n.js';

const roles = ['head', 'body'];
let lastName = '';
const optionLabel = pair => (pair.starred ? '★ ' : '') + pair.name;

export function savedControls() {
  return `<div class="pair-shelf">
    <label for="pairSaved">${icons.layers}${t('Kayıtlı çiftler')}</label>
    <select id="pairSaved" disabled aria-describedby="pairSavedStatus"></select>
    <div class="pair-actions" hidden>
      <button class="btn" id="pairBrowse" aria-haspopup="dialog">${icons.viewGrid}${t('Galeri')}</button>
      <button class="btn" id="pairRepair" hidden aria-haspopup="dialog">${icons.reset}${t('Eksik fontları değiştir')}</button>
      <button class="btn" id="pairCompare" aria-controls="pairReferencePaper" aria-pressed="false">${icons.compare}${t('Karşılaştır')}</button>
      <button class="btn" id="pairApply">${icons.check}${t('Uygula')}</button>
      <button class="icon-btn" id="pairRename" title="${t('Yeniden adlandır')}" aria-label="${t('Yeniden adlandır')}">${icons.pencil}</button>
      <button class="icon-btn" id="pairDelete" title="${t('Sil')}" aria-label="${t('Sil')}">${icons.trash}</button>
    </div>
    <div class="pair-files">
      <button class="btn" id="pairBackups" aria-haspopup="dialog" disabled>${icons.layers}${t('Yedekler')}</button>
      <button class="btn" id="pairSave" disabled>${icons.plusCircle}${t('Çifti kaydet')}</button>
    </div>
    <small id="pairSavedStatus" role="status"></small>
  </div>
  <dialog id="pairDialog" class="modal" aria-labelledby="pairDialogTitle" aria-describedby="pairDialogNote">
    <form>
      <h2 id="pairDialogTitle"></h2>
      <input id="pairName" type="text" maxlength="64" aria-label="${t('Çift adı')}" autocomplete="off">
      <p id="pairDialogNote"></p>
      <div id="pairDialogError" role="alert"></div>
      <div class="foot">
        <button class="btn ghost" type="button" id="pairCancel">${t('Vazgeç')}</button>
        <button class="btn primary" type="submit" id="pairConfirm"></button>
      </div>
    </form>
  </dialog>
  ${backupDialog()}
  ${galleryDialogs()}`;
}

export function referencePaper() {
  return `<article id="pairReferencePaper" class="pair-paper" hidden>
    <div class="pair-kicker"><span></span><i></i> 02</div>
    <div data-reference-text="head"></div>
    <div data-reference-text="body"></div>
    <div class="pair-caption"></div>
    <div class="pair-warnings" role="status">
      <span>${t('Başlık')} · <small data-reference-status="head"></small></span>
      <span>${t('Gövde')} · <small data-reference-status="body"></small></span>
      <small class="pair-load-error"></small>
    </div>
  </article>`;
}

function describe({ ids, size }) {
  return roles.map(role => {
    const font = S.byId.get(ids[role]);
    return font ? `${font.family} ${font.style} · ${size[role]} px` : '';
  }).join('   /   ');
}

// Her açılışta sayfaya bağlı ayrı bir görünüm. Önceki sayfanın gecikmiş
// okuması yeni seçime veya başka bir fontun önizlemesine yazılamaz.
export function mountPairs(current, apply) {
  const list = $('#pairSaved'), compare = $('#pairCompare'), use = $('#pairApply');
  const paper = $('#pairReferencePaper'), spread = $('#pairSpread');
  const caption = $('#pairPaper .pair-caption'), status = $('#pairSavedStatus');
  const dialog = $('#pairDialog'), input = $('#pairName'), confirm = $('#pairConfirm');
  const cancel = $('#pairCancel'), error = $('#pairDialogError'), save = $('#pairSave');
  const actions = $('.pair-actions');
  const backups = $('#pairBackups');
  let items = [], drawing = 0;
  const selected = () => items.find(p => p.name === list.value);
  const comparing = () => !paper.hidden;
  const gallery = mountGallery({
    items: () => items, current, selected,
    starChanged(pair) {
      const index = items.indexOf(pair);
      if (index !== -1) list.options[index].text = optionLabel(pair);
    },
    choose(pair, compareOnly) {
      list.value = lastName = pair.name;
      refresh(compareOnly);
      if (!compareOnly) apply(pair);
      (compareOnly ? compare : use).focus({ preventScroll: true });
    },
    repaired(result) {
      showComparison(false);
      lastName = result.name;
      populate(result);
      list.focus();
      toast(t('Eksik fontlar değiştirildi.'));
    }
  });

  mountBackups((result, n) => {
    showComparison(false);
    lastName = result.name;
    populate(result);
    list.focus();
    toast(t('{n} değişiklik uygulandı.', { n }));
  });

  function checkText(role) {
    if (!paper.isConnected || !comparing() || $('#pairPage').hidden) return;
    const font = S.byId.get(selected()?.ids[role]);
    if (font) checkCoverage($(`[data-reference-status="${role}"]`, paper), font, sampleChars(current().text[role]));
  }
  const checkLater = { head: debounce(checkText, 180), body: debounce(checkText, 180) };
  function updateText(role, immediate = false) {
    if (!comparing()) return;
    $(`[data-reference-text="${role}"]`, paper).textContent = current().text[role];
    if (immediate) checkText(role);
    else checkLater[role](role);
  }
  function updateCaption() {
    if (comparing()) caption.textContent = describe(current());
  }
  function showComparison(show) {
    const token = ++drawing;
    const pair = selected();
    show = !!(show && pair && !missing(pair).length);
    compare.setAttribute('aria-pressed', show);
    paper.hidden = !show;
    spread.classList.toggle('comparing', show);
    if (!show) return;
    updateCaption();
    $('.pair-kicker span', paper).textContent = pair.name;
    $('.pair-caption', paper).textContent = describe(pair);
    paper.classList.toggle('dark', pair.dark);
    const warning = $('.pair-load-error', paper);
    warning.textContent = '';
    for (const role of roles) {
      const el = $(`[data-reference-text="${role}"]`, paper);
      updateText(role, true);
      el.style.fontSize = pair.size[role] + 'px';
      if (role === 'body') el.style.lineHeight = pair.leading;
      el.style.fontFamily = '';
      ensureFace(S.byId.get(pair.ids[role])).then(face => {
        if (!paper.isConnected || token !== drawing) return;
        if (face.status === 'ready') el.style.fontFamily = face.alias;
        else warning.textContent = t('Önizleme yüklenemedi. Yedek font gösteriliyor.');
      });
    }
  }

  function refresh(show = comparing()) {
    const pair = selected();
    const lost = pair ? missing(pair) : [];
    const labels = lost.map(role => role === 'head' ? t('Başlık') : t('Gövde'));
    compare.disabled = use.disabled = !pair || !!lost.length;
    compare.hidden = use.hidden = !!lost.length;
    $('#pairRepair').hidden = !lost.length;
    list.title = pair && !lost.length ? describe(pair) : '';
    status.textContent = lost.length ? t('Kitaplıkta bulunamadı · {alan}', { alan: labels.join(', ') }) : '';
    showComparison(show);
    gallery.refresh();
  }

  function populate(result) {
    items = result.items;
    list.replaceChildren(...items.map(p => new Option(optionLabel(p), p.name)));
    list.disabled = actions.hidden = items.length === 0;
    if (!items.length) list.add(new Option(t('Henüz kayıt yok'), ''));
    if (items.some(p => p.name === lastName)) list.value = lastName;
    lastName = list.value;
    backups.disabled = save.disabled = false;
    refresh();
  }

  function edit(action) {
    const pair = selected(), deleting = action === 'delete', saving = action === 'save';
    if (!saving && !pair) return;
    // Canlı tarama pencere açıkken fontu kaldırırsa yedek seçimi kaydetme.
    const { ids, size, leading, dark } = current();
    const design = { ids: { ...ids }, size: { ...size }, leading, dark };
    $('#pairDialogTitle').textContent = saving ? t('Çifti kaydet') : deleting ? t('Kayıtlı çifti sil') : t('Yeniden adlandır');
    input.hidden = deleting;
    input.value = saving ? roles.map(r => S.byId.get(current().ids[r]).family).join(' + ').slice(0, 64) : pair.name;
    $('#pairDialogNote').textContent = deleting ? t('“{ad}” silinsin mi? Fontlarınız ve açık önizlemeniz korunur.', { ad: pair.name }) :
      t('Fontlar, boyutlar, satır aralığı ve zemin bu bilgisayarda saklanır. Yazdığınız metin kaydedilmez.');
    error.textContent = '';
    confirm.textContent = deleting ? t('Sil') : t('Kaydet');
    confirm.disabled = cancel.disabled = false;
    input.oninput = () => { confirm.disabled = !input.value.trim(); error.textContent = ''; };
    dialog.showModal();
    if (deleting) cancel.focus();
    else { input.focus(); input.select(); }

    $('form', dialog).onsubmit = async e => {
      e.preventDefault();
      if (confirm.disabled) return;
      confirm.disabled = cancel.disabled = input.readOnly = true;
      const data = saving ? { name: input.value, ...design } : { name: input.value, previous: pair.name };
      const result = saving && missing(design).length ? { error: 'missing' } :
        await api.pairings(action, data).catch(() => ({ error: 'write' }));
      if (!dialog.isConnected) return;
      confirm.disabled = cancel.disabled = input.readOnly = false;
      if (result.error) {
        const messages = {
          invalid: t('1 ile 64 karakter arasında bir ad yazın.'),
          duplicate: t('Bu ad zaten kullanılıyor.'),
          limit: t('En fazla 200 çift kaydedebilirsiniz.'),
          missing: t('Seçtiğiniz font artık kitaplıkta yok.')
        };
        error.textContent = messages[result.error] || t('Değişiklik kaydedilemedi. Yeniden deneyin.');
        if (!deleting) input.focus();
        return;
      }
      dialog.close();
      if (saving || deleting) showComparison(false);
      lastName = result.name || '';
      populate(result);
      if (!items.length) save.focus();
      toast(saving ? t('Çift kaydedildi.') : deleting ? t('Çift silindi.') : t('Çiftin adı değiştirildi.'));
    };
  }

  cancel.onclick = () => dialog.close();
  dialog.onkeydown = e => e.stopPropagation();
  dialog.oncancel = e => { if (cancel.disabled) e.preventDefault(); };
  save.onclick = () => edit('save');
  $('#pairRename').onclick = () => edit('rename');
  $('#pairDelete').onclick = () => edit('delete');
  list.onchange = () => { lastName = list.value; refresh(); };
  compare.onclick = () => showComparison(!comparing());
  use.onclick = () => {
    const pair = selected();
    if (!pair || missing(pair).length) return refresh();
    showComparison(false);
    apply(pair);
  };
  api.pairings().then(result => {
    if (list.isConnected) populate(result);
  }).catch(() => { status.textContent = t('Kayıtlı çiftler okunamadı.'); });
  return { refresh, updateText, updateCaption, closeComparison: () => showComparison(false),
    reference: () => comparing() ? selected() : null };
}
