import { S, api } from './state.js';
import { $, $$, esc } from './ui.js';
import { icons } from './icons.js';
import { t, LOCALE } from './i18n.js';

export function backupDialog() {
  return `<dialog id="pairBackupDialog" class="modal" aria-labelledby="pairBackupTitle" aria-describedby="pairBackupNote">
    <header>
      <h2 id="pairBackupTitle">${icons.layers}${t('Çift yedekleri')}</h2>
      <button class="icon-btn" id="pairBackupClose" aria-label="${t('Yedekleri kapat')}">${icons.x}</button>
    </header>
    <p id="pairBackupNote">${t('Yedekler bu bilgisayarda kalır. Tasarımlar ve yıldızlar saklanır. Yazdığınız metin ve font dosyaları yedeğe girmez.')}</p>
    <div class="backup-tools">
      <select id="pairBackupList" aria-label="${t('Yedek seçin')}" disabled></select>
      <button class="icon-btn" id="pairBackupDelete" title="${t('Yedeği sil')}" aria-label="${t('Yedeği sil')}" disabled>${icons.trash}</button>
      <button class="btn" id="pairBackupCreate" disabled>${icons.plusCircle}${t('Yedek oluştur')}</button>
    </div>
    <div id="pairBackupMessage" role="status"></div>
    <div id="pairBackupError" role="alert"></div>
    <div id="pairBackupReview" hidden>
      <div class="backup-summary">
        <label><input type="checkbox" id="pairBackupAll">${t('Tümünü seç')}</label>
        <span id="pairBackupSummary" role="status"></span>
      </div>
      <div id="pairBackupRows"></div>
      <div class="foot">
        <span id="pairBackupSelection" role="status"></span>
        <button class="btn primary" id="pairBackupRestore" disabled>${icons.undo}${t('Seçilenleri geri getir')}</button>
      </div>
    </div>
    <div id="pairBackupQuestion" hidden>
      <p id="pairBackupWarning"></p>
      <div class="foot">
        <button class="btn" id="pairBackupCancel">${t('Vazgeç')}</button>
        <button class="btn danger" id="pairBackupConfirm" aria-describedby="pairBackupWarning">${t('Yedeği sil')}</button>
      </div>
    </div>
  </dialog>`;
}

function rowLabel(row) {
  const action = {
    add: t('Çifti ekle'), same: t('Zaten kayıtlı'),
    copy: t('Kopya · {ad}', { ad: row.target }), star: t('Yıldızı geri getir')
  };
  const detail = ['head', 'body'].map(role => {
    const font = S.byId.get(row.ids[role]);
    return (font ? font.family + ' ' + font.style : t('Eksik font')) + ' · ' + row.size[role] + ' px';
  }).join('  /  ');
  const label = document.createElement('label');
  label.dataset.kind = row.kind;
  const name = row.kind === 'star' ? row.target : row.name;
  label.innerHTML = `<input type="checkbox" ${row.kind === 'same' ? 'disabled' : ''}>
    <span><strong>${row.starred ? icons.starFill : ''}${esc(name)}</strong><small>${esc(detail)}</small></span>
    <span class="backup-action">${esc(action[row.kind])}</span>`;
  $('input', label).value = row.name;
  return label;
}

export function mountBackups(restored) {
  const dialog = $('#pairBackupDialog'), button = $('#pairBackups');
  const list = $('#pairBackupList'), create = $('#pairBackupCreate'), remove = $('#pairBackupDelete');
  const all = $('#pairBackupAll'), rows = $('#pairBackupRows'), restore = $('#pairBackupRestore');
  const message = $('#pairBackupMessage'), error = $('#pairBackupError'), close = $('#pairBackupClose');
  const review = $('#pairBackupReview'), question = $('#pairBackupQuestion');
  const cancel = $('#pairBackupCancel'), confirm = $('#pairBackupConfirm');
  const date = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'medium' });
  let view, busy = false;
  const available = () => $$('input:not(:disabled)', rows);
  const checked = () => $$('input:checked', rows);

  function update() {
    const choices = available().length;
    const selected = checked();
    const added = selected.filter(el => el.parentElement.dataset.kind !== 'star').length;
    const over = added > view.free;
    all.disabled = !choices;
    all.checked = !!choices && selected.length === choices;
    all.indeterminate = !!selected.length && !all.checked;
    restore.disabled = !selected.length || over || busy;
    $('#pairBackupSelection').textContent = over ? t('Boş yer · {n}. Daha az çift seçin.', { n: view.free }) :
      !choices ? t('Tüm çiftler zaten kayıtlı.') : t('{n} seçili · Mevcut tasarımlar korunur.', { n: selected.length });
  }

  function controls() {
    list.disabled = remove.disabled = !view?.id || busy || !question.hidden;
    create.disabled = !view?.count || busy || !question.hidden || view.backups.length >= view.max;
    close.disabled = confirm.disabled = cancel.disabled = busy;
    review.inert = busy;
    review.hidden = !view?.id || !question.hidden;
    if (view) update();
  }

  function render(action) {
    const { backups, id, count, max } = view;
    list.replaceChildren(...backups.map(b => new Option(
      date.format(b.id) + '  ·  ' + t('{n} çift', { n: b.count }) + '  ·  ★ ' + b.stars, b.id)));
    if (!id) list.add(new Option(t('Henüz yedek yok'), ''));
    else list.value = String(id);
    list.title = list.selectedOptions[0].text;
    const notes = [];
    if (action === 'backup') notes.push(t('Yedek oluşturuldu.'));
    if (action === 'deleteBackup') notes.push(t('Yedek silindi.'));
    if (!count) notes.push(t('Yeni bir yedek oluşturmak için önce bir çift kaydedin.'));
    else if (backups.length >= max) notes.push(t('Beş yedeğiniz var. Yeni yedek için önce birini silin.'));
    else if (!id) notes.push(t('Eski bir sürümde düzenleme yapmadan önce yedek oluşturun.'));
    message.textContent = notes.join(' ');
    const changes = view.rows.filter(row => row.kind !== 'same');
    $('#pairBackupSummary').textContent = t('{n} değişiklik · {used}/{max} yedek', { n: changes.length, used: backups.length, max });
    // Önce geri getirilebilenleri göster. Tasarım başlıkları yalnızca düz metin.
    rows.replaceChildren(...[...changes, ...view.rows.filter(row => row.kind === 'same')].map(rowLabel));
    rows.scrollTop = 0;
    question.hidden = true;
  }

  async function request(action, data) {
    if (busy) return;
    busy = true;
    error.textContent = '';
    controls();
    const result = await api.pairings(action, data).catch(() => ({ error: 'write' }));
    busy = false;
    if (!dialog.isConnected || !dialog.open) return;
    if (result.error) {
      if (view?.id) list.value = String(view.id);
      message.textContent = '';
      error.textContent = result.error === 'limit' ? t('En fazla 200 çift kaydedebilirsiniz.') :
        result.error === 'write' ? t('Değişiklik kaydedilemedi. Yeniden deneyin.') :
        t('Kayıtlar değişti. Yedekleri kapatıp yeniden açın.');
    } else if (action === 'restore') {
      dialog.close();
      restored(result, data.names.length);
      return;
    } else {
      view = result;
      render(action);
    }
    controls();
    if (!result.error && (action !== 'backups' || data?.id)) (list.disabled ? create : list).focus();
  }

  button.onclick = () => {
    view = null;
    message.textContent = '';
    list.replaceChildren();
    question.hidden = review.hidden = true;
    dialog.showModal();
    request('backups');
  };
  dialog.onkeydown = e => e.stopPropagation();
  dialog.oncancel = e => {
    if (busy || !question.hidden) e.preventDefault();
    if (!busy && !question.hidden) cancel.click();
  };
  close.onclick = () => dialog.close();
  list.onchange = () => request('backups', { id: Number(list.value) });
  create.onclick = () => request('backup');
  rows.onchange = update;
  all.onchange = () => {
    for (const el of available()) el.checked = all.checked;
    update();
  };
  restore.onclick = () => request('restore', {
    id: view.id, revision: view.revision, names: checked().map(el => el.value)
  });
  remove.onclick = () => {
    error.textContent = message.textContent = '';
    $('#pairBackupWarning').textContent = t('{tarih} tarihli yedek silinsin mi? Kayıtlı çiftleriniz korunur. Bu işlem geri alınamaz.', { tarih: date.format(view.id) });
    question.hidden = false;
    controls();
    cancel.focus();
  };
  cancel.onclick = () => {
    error.textContent = '';
    question.hidden = true;
    controls();
    remove.focus();
  };
  confirm.onclick = () => request('deleteBackup', { id: view.id });
}
