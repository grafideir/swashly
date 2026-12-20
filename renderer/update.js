// Güncelleme bildirimi: sağ altta küçük bir kart. Kurulu sürümde indir → yeniden başlat
// ve kur; taşınabilir sürümde yalnızca indirme sayfasını açar. Otomatik denetimdeki
// hatalar sessizdir (çevrimdışı olmak hata sayılmaz); yalnızca elle denetimde gösterilir.
import { $, esc, toast } from './ui.js';
import { S, api } from './state.js';
import { t } from './i18n.js';

let dismissed = null; // "Sonra" denen sürüm: bu oturumda tekrar gösterilmez

export function initUpdates() {
  api.on('update-status', s => {
    S.update = { ...S.update, ...s };
    if (s.manual && s.state === 'none') toast(t('Swashly güncel'));
    if (s.manual && s.state === 'error') {
      const why = /sha512|checksum/i.test(s.message || '') ? t('indirilen dosya doğrulanamadı, kurulmadı') : (s.message || t('bilinmeyen hata'));
      toast(s.during === 'download' ? t('Güncelleme indirilemedi: {why}', { why }) : t('Güncelleme denetlenemedi: {why}', { why }), 8000);
    }
    render();
    const line = $('#sUpdState');
    if (line) line.textContent = updateStatusText();
  });
  render();
}

function render() {
  const el = $('#updateCard');
  const u = S.update || {};
  const show = ['available', 'downloading', 'downloaded'].includes(u.state) && u.version !== dismissed;
  el.hidden = !show;
  document.body.classList.toggle('has-update-card', show); // sayfanın altı kartın arkasında kalmasın
  if (!show) { el.innerHTML = ''; return; }
  const v = esc(u.version || '');
  if (u.state === 'available') {
    el.innerHTML = u.portable
      ? `<b>${t('Yeni sürüm: {v}', { v })}</b><span>${t('Taşınabilir sürüm kendini güncelleyemez. Yeni exe’yi indirme sayfasından alabilirsiniz.')}</span>
         <div class="uc-actions"><button class="btn ghost" data-u="later">${t('Sonra')}</button><button class="btn primary" data-u="page">${t('İndirme sayfası')}</button></div>`
      : `<b>${t('Yeni sürüm: {v}', { v })}</b><span>${t('İndirilip doğrulandıktan sonra tek tıkla kurulur. Ayarlarınız ve kitaplığınız korunur.')}</span>
         <div class="uc-actions"><button class="btn ghost" data-u="page">${t('Neler yeni?')}</button><button class="btn ghost" data-u="later">${t('Sonra')}</button><button class="btn primary" data-u="download">${t('İndir')}</button></div>`;
  } else if (u.state === 'downloading') {
    const p = Math.max(0, Math.min(100, Number(u.percent) || 0));
    el.innerHTML = `<b>${t('Güncelleme indiriliyor… %{p}', { p })}</b><div class="progress-bar"><i style="width:${p}%"></i></div>`;
  } else {
    el.innerHTML = `<b>${t('Güncelleme hazır: {v}', { v })}</b><span>${t('Uygulama yeniden başlatılıp güncellenecek. Şimdi yapmazsanız uygulamadan çıktığınızda kurulur.')}</span>
      <div class="uc-actions"><button class="btn ghost" data-u="later">${t('Sonra')}</button><button class="btn primary" data-u="install">${t('Yeniden başlat ve kur')}</button></div>`;
  }
  el.onclick = async e => {
    const a = e.target.closest('[data-u]')?.dataset.u;
    if (a === 'later') { dismissed = u.version; render(); }
    if (a === 'page') api.openReleases();
    if (a === 'download') api.updateDownload();
    if (a === 'install') api.updateInstall();
  };
}

// Ayarlar sayfasındaki durum satırı
export function updateStatusText() {
  const u = S.update || {};
  if (u.store) return t('Güncellemeleri Microsoft Store yapar');
  if (!u.supported) return t('Geliştirme modunda güncelleme denetlenmez');
  switch (u.state) {
    case 'checking': return t('Denetleniyor…');
    case 'none': return t('Güncel');
    case 'available': return t('Yeni sürüm var: {v}', { v: u.version });
    case 'downloading': return t('İndiriliyor… %{p}', { p: Number(u.percent) || 0 });
    case 'downloaded': return t('Kurulmaya hazır: {v}', { v: u.version });
    case 'error': return t('Son denetim başarısız oldu');
    default: return u.portable ? t('Taşınabilir sürüm: yeni sürüm olunca haber verilir') : t('Henüz denetlenmedi');
  }
}
