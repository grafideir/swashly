import { api } from './state.js';
import { $ } from './ui.js';
import { t } from './i18n.js';
import { icons } from './icons.js';
import { names, palette } from './pair-layout.js';
import { paintImage } from './pair-art.js';

const PAGE = 6;

export function layoutDialogs() {
  return `<dialog id="layoutGallery" class="modal" aria-labelledby="layoutTitle" aria-describedby="layoutHint">
    <header>
      <h2 id="layoutTitle">${t('Düzenlerim')}</h2>
      <button id="layoutClose" class="icon-btn" aria-label="${t('Kapat')}">${icons.x}</button>
    </header>
    <p id="layoutHint">${t('Bir düzeni uygulamak için önizlemesine tıklayın. Metniniz ve fontlarınız korunur.')}</p>
    <div id="layoutCards"></div>
    <div class="layout-page">
      <span id="layoutTotal" role="status"></span>
      <button id="layoutPrev" class="icon-btn" aria-label="${t('Önceki sayfa')}">${icons.back}</button>
      <button id="layoutNext" class="icon-btn" aria-label="${t('Sonraki sayfa')}">${icons.back}</button>
    </div>
  </dialog>
  <dialog id="layoutEdit" class="modal" aria-labelledby="layoutEditTitle" aria-describedby="layoutNote">
    <form>
      <h2 id="layoutEditTitle"></h2>
      <input id="layoutName" type="text" maxlength="64" autocomplete="off" aria-label="${t('Düzen adı')}" placeholder="${t('Düzen adı')}">
      <p id="layoutNote"></p>
      <div id="layoutError" role="alert"></div>
      <div class="foot">
        <button type="button" id="layoutCancel" class="btn ghost">${t('Vazgeç')}</button>
        <button type="submit" id="layoutConfirm" class="btn primary"></button>
      </div>
    </form>
  </dialog>`;
}

const titles = {
  save: t('Düzeni kaydet'), rename: t('Yeniden adlandır'),
  update: t('Bu görünümle güncelle'), delete: t('Düzeni sil')
};
const errors = {
  invalid: t('1 ile 64 karakter arasında bir düzen adı girin.'),
  duplicate: t('Bu ad kullanılıyor. Başka bir ad seçin.'),
  limit: t('En fazla 24 düzen saklayabilirsiniz. Yeni bir düzen için önce birini silin.'),
  stale: t('Kayıt değişti. Pencereyi kapatıp düzeni yeniden seçin.'),
  write: t('Değişiklik kaydedilemedi. Tekrar deneyin.')
};

export function mountLayouts({ current, apply, design }) {
  const save = $('#layoutSave'), browse = $('#layoutBrowse'), count = $('#layoutCount');
  const gallery = $('#layoutGallery'), cards = $('#layoutCards'), total = $('#layoutTotal');
  const prev = $('#layoutPrev'), next = $('#layoutNext'), message = $('#layoutMessage');
  const dialog = $('#layoutEdit'), input = $('#layoutName'), error = $('#layoutError');
  const confirm = $('#layoutConfirm'), cancel = $('#layoutCancel');
  let items = [], page = 0, loaded = false, locked = true, valid = false;
  let action, previous, writing = false;

  function notice(text) {
    message.title = message.textContent = text;
    message.hidden = !text;
  }
  function controls(disabled, ready) {
    locked = disabled;
    valid = ready;
    save.disabled = !loaded || locked || !valid;
    browse.disabled = !loaded || locked || !items.length;
    count.textContent = items.length || '';
  }
  async function load() {
    try {
      const result = await api.imageLayouts();
      if (!save.isConnected) return;
      items = result.items;
      loaded = true;
      controls(locked, valid);
    } catch { notice(t('Düzenler okunamadı.')); }
  }

  function edit(op, item) {
    confirm.disabled = false;
    action = op;
    previous = item;
    const naming = op === 'save' || op === 'rename';
    $('#layoutEditTitle').textContent = titles[op];
    input.hidden = !naming;
    input.value = op === 'rename' ? item.name : '';
    error.textContent = '';
    let note;
    if (op === 'delete') note = t('“{name}” silinsin mi? Kaydettiğiniz görseller korunur.', item);
    else if (op === 'update') note = t('“{name}” düzeninin ayarları açık görselin ayarlarıyla değiştirilsin mi?', item);
    else note = t('Ölçü, renk, hizalama, saydamlık ve font bilgisi seçimi bu bilgisayarda saklanır. Metin ve fontlar kayda girmez.');
    $('#layoutNote').textContent = note;
    confirm.textContent = naming ? t('Kaydet') : op === 'delete' ? t('Sil') : t('Güncelle');
    dialog.showModal();
    if (naming) { input.focus(); input.select(); }
    else cancel.focus();
  }

  function card(item) {
    const root = document.createElement('article');
    root.className = 'layout-card';
    root.innerHTML = `<button data-layout-use>
        <span class="layout-sample"><canvas aria-hidden="true"></canvas></span>
        <strong></strong><small></small>
      </button>
      <div class="layout-tools">
        <button class="btn ghost" data-layout-update>${icons.sync}${t('Güncelle')}</button>
        <button class="icon-btn" data-layout-rename>${icons.pencil}</button>
        <button class="icon-btn" data-layout-delete>${icons.trash}</button>
      </div>`;
    const use = $('[data-layout-use]', root), sample = $('.layout-sample', root);
    const canvas = $('canvas', root), style = palette(item.ink, item.paper);
    const label = names[item.format] + (item.transparent ? ' · ' + t('Saydam zemin') : '');
    $('strong', root).textContent = item.name;
    $('small', root).textContent = label;
    use.title = item.name + ' · ' + t('Uygula');
    use.setAttribute('aria-label', use.title + ' · ' + label);
    try {
      if (!design()) throw new Error();
      paintImage(canvas, [design()], item.showInfo && !item.transparent, item.transparent, { ...item, ...style }, true);
      canvas.classList.toggle('transparent', item.transparent);
      canvas.classList.toggle('light-ink', style.lightInk);
    } catch (e) {
      sample.textContent = e instanceof RangeError ? t('Metin bu ölçüye sığmadı.') : t('Önizleme yok');
      use.disabled = true;
    }
    use.onclick = () => {
      gallery.close();
      apply(item);
    };
    for (const op of ['update', 'rename', 'delete']) {
      const btn = $('[data-layout-' + op + ']', root);
      btn.title = titles[op];
      btn.setAttribute('aria-label', titles[op] + ' · ' + item.name);
      btn.disabled = op === 'update' && !valid;
      btn.onclick = () => edit(op, item);
    }
    return root;
  }

  function showPage(index) {
    page = Math.max(0, Math.min(index, Math.ceil(items.length / PAGE) - 1));
    const start = page * PAGE, rows = items.slice(start, start + PAGE);
    cards.replaceChildren(...rows.map(card));
    cards.scrollTop = 0;
    total.textContent = (start + 1) + '–' + (start + rows.length) + ' / ' + items.length;
    prev.disabled = !page;
    next.disabled = start + rows.length >= items.length;
  }

  $('form', dialog).onsubmit = async e => {
    e.preventDefault();
    if (writing) return;
    const data = action === 'save' || action === 'update' ? current() : {};
    if (!data) return;
    error.textContent = '';
    writing = confirm.disabled = cancel.disabled = input.disabled = true;
    let result;
    try {
      result = await api.imageLayouts(action, { ...data, name: input.value, previous });
    } catch { result = { error: 'write' }; }
    writing = confirm.disabled = cancel.disabled = input.disabled = false;
    if (!dialog.isConnected) return;
    if (result.error) {
      error.textContent = errors[result.error] || errors.write;
      if (result.error === 'stale') {
        await load();
        if (items.length) showPage(page);
        else gallery.close();
        confirm.disabled = true;
      }
      if (!input.hidden) { input.focus(); input.select(); }
      else cancel.focus();
      return;
    }
    items = result.items;
    controls(locked, valid);
    dialog.close();
    if (action === 'save') notice(t('Düzen kaydedildi.'));
    else if (!items.length) {
      gallery.close();
      notice(t('Düzen silindi.'));
      save.focus();
    } else {
      showPage(page);
      const message = { rename: t('Ad değiştirildi.'), update: t('Düzen güncellendi.'), delete: t('Düzen silindi.') };
      total.textContent += '   ·   ' + message[action];
      $('#layoutClose').focus({ preventScroll: true });
    }
  };
  save.onclick = () => edit('save');
  browse.onclick = () => { notice(''); showPage(0); gallery.showModal(); };
  prev.onclick = () => showPage(page - 1);
  next.onclick = () => showPage(page + 1);
  $('#layoutClose').onclick = () => gallery.close();
  gallery.onclose = () => { if (!gallery.open) cards.replaceChildren(); };
  cancel.onclick = () => dialog.close();
  dialog.oncancel = e => { if (writing) e.preventDefault(); };
  dialog.onkeydown = gallery.onkeydown = e => e.stopPropagation();
  load();
  return { controls, notice };
}
