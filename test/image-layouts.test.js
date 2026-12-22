const fs = require('fs');
const { prepare, start, outputFile, clean, formatStart } = require('./pair-image-helpers');

const file = ctx => outputFile(ctx, 'image-layouts.json');
const saved = ctx => JSON.parse(fs.readFileSync(file(ctx), 'utf8'));
const sample = {
  name: 'İlk afiş', format: 'post', align: 'right', paper: '#123456', ink: '#fcebda',
  transparent: false, showInfo: false
};
function seed(ctx, items = [sample], lang = 'tr') {
  const vars = prepare(ctx, lang);
  fs.writeFileSync(file(ctx), JSON.stringify(items));
  return vars;
}
const open = { js: async (_, h) => {
  const { $, ready } = window.pic;
  $('#pairImage').click();
  if (!$('#layoutSave')) throw Error('Düzenleri kaydetme düğmesi yok');
  if (!await ready() || !await h.until(() => !$('#layoutSave').disabled, 2000)) throw Error('Ayarlar hazır değil');
  window.pic.confirm = async name => {
    if (name !== undefined) $('#layoutName').value = name;
    $('#layoutConfirm').click();
    if (!await h.until(() => !$('#layoutEdit').open || $('#layoutError').textContent, 2000, 25)) throw Error('Yanıt yok');
    return $('#layoutError').textContent;
  };
  return $('#layoutSave').textContent.trim();
} };
const begin = [start, formatStart, open];
module.exports = [
  {
    name: 'kayıtlı düzen: yüklendiği anda doğru ad, değişiklikten sonra etiketi kaldır',
    prepare(ctx) { return seed(ctx, [{ ...sample, name: 'B'.repeat(64) }]); },
    steps: [...begin, { js: async () => {
      const { $, ready } = window.pic;
      $('#layoutBrowse').click();
      $('[data-layout-use]').click(); await ready();
      const note = $('#layoutMessage');
      const named = !note.hidden && note.textContent.includes('B'.repeat(64));
      const fits = $('#pairImageDialog').scrollWidth <= $('#pairImageDialog').clientWidth + 1;
      $('[data-image-theme=night]').click(); await ready();
      return named && fits && note.hidden;
    } }],
    check(r, t) { t.equal(t.step(r, 3, 'uygulanan ad'), true, 'uzun ad taşmaz ve yanlış etiket kalmaz'); }
  },
  ...['tr', 'en'].map(lang => ({
    name: 'kayıtlı düzen: görsel almadan ad ver, başka metne uygula ve geri al ' + lang,
    prepare(ctx) { return prepare(ctx, lang); },
    steps: [...begin, { js: async (_, h) => {
      const { $, select, color, input, confirm, ready, canvas, pixel } = window.pic;
      await select('post');
      color('#pairImagePaperHex', '123456');
      color('#pairImageInkHex', 'fcebda');
      $('[data-image-align=right]').click();
      $('#pairImageInfo').click();
      await ready();
      const before = canvas.toDataURL();
      $('#layoutSave').click();
      const empty = await confirm('   ');
      const err = await confirm('  İlk afiş  ');
      const noLast = $('#pairImageReuse').hidden;
      $('#pairImageClose').click(); await h.sleep(40);
      input('head', 'Yeni yazı');
      $('#pairImage').click(); await ready();
      await h.until(() => !$('#layoutBrowse').disabled, 2000);
      const initial = canvas.toDataURL();
      $('#layoutBrowse').click();
      const tile = $('[data-layout-use] canvas');
      const miniature = tile.width <= 512 && tile.height / tile.width === 1.25 &&
        tile.getContext('2d').getImageData(1, 1, 1, 1).data[0] === 18;
      $('[data-layout-use]').click(); await ready();
      const applied = canvas.height === 1350 && canvas.width === 1080 && pixel(0, 0) === '18,52,86,255' &&
        $('#pairImageInk').value === '#fcebda' && !$('#pairImageInfo').checked &&
        $('[data-image-align=right]').getAttribute('aria-pressed') === 'true' && canvas.toDataURL() !== before;
      $('#layoutUndo').click(); await ready();
      return { empty, err, miniature, applied, noLast, undone: canvas.toDataURL() === initial && $('#layoutUndo').hidden };
    } }],
    check(r, t, ctx) {
      t.equal(t.step(r, 2, 'dil'), lang === 'tr' ? 'Düzeni kaydet' : 'Save layout', 'düğme');
      const a = t.step(r, 3, 'düzen aktarımı');
      t.ok(a.empty && !a.err && a.noLast, 'adsız kayıt engellenir, son dışa aktarma değişmez');
      t.ok(a.miniature && a.applied && a.undone, 'önizleme, yeni metin, geri alma');
      t.equal(JSON.stringify(saved(ctx)), JSON.stringify([sample]), 'yalnız izin verilen alanlar');
      t.ok(!fs.existsSync(outputFile(ctx)) && !fs.existsSync(outputFile(ctx, 'pair-clipboard.png')), 'çıktı yok');
      clean(t, ctx);
    }
  })),
  {
    name: 'kayıtlı düzen: saydamlık, font bilgisi ve yan yana sınırı',
    prepare(ctx) { return seed(ctx, [{ ...sample, showInfo: true, transparent: true }]); },
    steps: [start, { js: async () => {
      const { $, ready, pixel } = window.pic;
      $('#pairCompare').click(); $('#pairImage').click(); await ready();
      const locked = !$('#layoutSave').getClientRects().length && $('#layoutBrowse').disabled;
      $('#pairImageBoth').click(); await ready();
      $('#layoutBrowse').click(); $('[data-layout-use]').click(); await ready();
      const clear = pixel(0, 0) === '0,0,0,0' && $('#pairImageClear').checked && !$('#pairImageInfo').checked;
      $('#pairImageClear').click(); await ready();
      return locked && clear && $('#pairImageInfo').checked && pixel(0, 0) === '18,52,86,255';
    } }],
    check(r, t, ctx) {
      t.equal(t.step(r, 1, 'saydamlık'), true, 'yalnız tekli görselde kullanılır, alttaki seçenekler korunur');
      clean(t, ctx);
    }
  },
  {
    name: 'kayıtlı düzen: aynı adı engelle, yenilemeden önce onay al ve yeniden adlandır',
    prepare(ctx) { return seed(ctx); },
    steps: [...begin, { js: async () => {
      const { $, confirm, select, canvas } = window.pic;
      $('#layoutSave').click();
      const duplicate = await confirm('İLK AFİŞ');
      $('#layoutCancel').click();
      await select('story');
      const before = canvas.toDataURL();
      $('#layoutBrowse').click();
      $('[data-layout-update]').click();
      const asks = $('#layoutEdit').open && $('#layoutNote').innerText.includes('İlk afiş');
      $('#layoutCancel').click();
      const intact = (await window.api.imageLayouts()).items[0].format === 'post';
      $('[data-layout-update]').click(); await confirm();
      $('[data-layout-rename]').click(); await confirm('Yeni <b>ad</b>');
      const plain = !$('[data-layout-use] b') && $('[data-layout-use]').textContent.includes('Yeni <b>ad</b>');
      return { duplicate, asks, intact, plain, stable: before === canvas.toDataURL() };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 3, 'güncelle');
      t.ok(a.duplicate && a.asks && a.intact && a.plain && a.stable, 'çakışma, onay, iptal, düz yazı');
      const list = saved(ctx);
      t.ok(list.length === 1 && list[0].name === 'Yeni <b>ad</b>' && list[0].format === 'story', 'aynı kaydı değiştir');
      clean(t, ctx);
    }
  },
  {
    name: 'kayıtlı düzen: altılı sayfalar, dar pencere, silmeden vazgeç ve yalnızca seçileni sil',
    prepare(ctx) { return seed(ctx, Array.from({ length: 7 }, (_, i) => ({ ...sample, name: 'Düzen ' + i }))); },
    steps: [...begin, { js: async () => {
      const { $, confirm } = window.pic;
      $('#layoutBrowse').click();
      const modal = $('#layoutGallery');
      modal.style.width = '440px';
      const fits = modal.scrollWidth <= modal.clientWidth + 1 && modal.querySelectorAll('canvas').length === 6;
      $('#layoutNext').click();
      const last = modal.querySelectorAll('canvas').length === 1 && modal.innerText.includes('Düzen 6');
      $('[data-layout-delete]').click();
      $('#layoutCancel').click();
      const intact = (await window.api.imageLayouts()).items.length === 7 && modal.open;
      $('[data-layout-delete]').click(); await confirm();
      return fits && last && intact && $('#layoutPrev').disabled && modal.querySelectorAll('canvas').length === 6;
    } }],
    check(r, t, ctx) {
      t.equal(t.step(r, 3, 'sayfalar'), true, 'son kart silinince önceki sayfaya dön');
      t.equal(saved(ctx).map(x => x.name).join(), Array.from({ length: 6 }, (_, i) => 'Düzen ' + i).join(), 'diğerleri korunur');
      clean(t, ctx);
    }
  },
  {
    name: 'kayıtlı düzen: hatalı renk ve sığmayan metin, geçerli düzenle toparlanma',
    prepare(ctx) { return seed(ctx, [{ ...sample, format: 'wide' }, { ...sample, name: 'Uzun', format: 'auto' }]); },
    steps: [start, formatStart, { js: async (_, h) => {
      const { $, input, color, ready, canvas } = window.pic;
      input('head', 'A\n'.repeat(18));
      $('#pairImage').click(); await ready();
      color('#pairImageInkHex', '#13');
      const invalid = $('#layoutSave').disabled && $('#pairImageSave').disabled;
      $('#layoutBrowse').click();
      const blocked = $('[data-layout-use]').disabled && !!$('#layoutGallery').innerText.includes('sığmadı');
      const buttons = document.querySelectorAll('[data-layout-use]');
      buttons[1].click();
      return invalid && blocked && await ready() && canvas.width === 1440 && !$('#layoutSave').disabled;
    } }],
    check(r, t) { t.equal(t.step(r, 2, 'sığdırma'), true, 'geçersiz ayarı kaydetme, geçerli olana dön'); }
  },
  {
    name: 'kayıtlı düzen: disk verisini doğrula, yazıyı, fontu ve tanımsız alanları dışarıda bırak',
    prepare(ctx) {
      return { ...seed(ctx, [null, {}, { ...sample, name: 'bozuk', ink: '#123' },
        { ...sample, text: 'Gizli', ids: 'dosya', accent: 'hatali' }, { ...sample, name: 'İLK AFİŞ' }]), sample };
    },
    steps: [{ js: async ({ sample }) => {
      const api = window.api.imageLayouts;
      const before = await api();
      const extra = await api('save', { ...sample, name: 'Yeni', text: 'Gizli', ids: ['özel'], dark: true, alias: 'Arial' });
      return [before.items, extra.items.length];
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'veri');
      t.equal(JSON.stringify(a[0]), JSON.stringify([sample]), 'bozuk ve yinelenen kayıt ayıklanır');
      t.equal(a[1], 2, 'ekleme');
      t.equal(JSON.stringify(saved(ctx)), JSON.stringify([{ ...sample, name: 'Yeni' }, sample]), 'izinli alanlar');
    }
  },
  {
    name: 'kayıtlı düzen: geçersiz seçim, uzun ad, değişmiş kayıt ve bilinmeyen işlem',
    prepare(ctx) { return { ...seed(ctx), sample }; },
    steps: [{ js: async ({ sample }) => {
      const api = window.api.imageLayouts, errors = [];
      for (const bad of [{ format: '__proto__' }, { align: 'ortala' }, { paper: 'red' }, { ink: '#123456ff' },
        { transparent: 1 }, { showInfo: null }, { name: '   ' }, { name: 'a'.repeat(65) }]) {
        errors.push((await api('save', { ...sample, name: 'Yeni', ...bad })).error);
      }
      errors.push((await api('test', { previous: sample })).error);
      const old = { ...sample, paper: '#abcdef' };
      for (const op of ['delete', 'rename', 'update']) {
        errors.push((await api(op, { ...sample, name: 'Yeni', previous: old })).error);
      }
      return errors;
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'geçersiz istekler');
      t.equal(a.join(), [...Array(9).fill('invalid'), ...Array(3).fill('stale')].join(), 'reddedilmeli');
      t.equal(JSON.stringify(saved(ctx)), JSON.stringify([sample]), 'kayıt değişmedi');
    }
  },
  {
    name: 'kayıtlı düzen: 24 kayıt sınırında yeniden adlandırma ve güncelleme',
    prepare(ctx) { return { ...seed(ctx, Array.from({ length: 24 }, (_, i) => ({ ...sample, name: 'Ad ' + i }))), sample }; },
    steps: [{ js: async ({ sample }) => {
      const api = window.api.imageLayouts;
      const err = (await api('save', sample)).error;
      const previous = (await api()).items[0];
      const renamed = await api('rename', { previous, name: 'Başlık' });
      const updated = await api('update', { previous: renamed.items[0], ...sample, ink: '#001122' });
      return [err, updated.items.length, updated.items[0].name, updated.items[0].ink];
    } }],
    check(r, t) { t.equal(t.step(r, 0, 'sınır').join(), 'limit,24,Başlık,#001122', 'güncelleme isim değiştirmez'); }
  },
  {
    name: 'kayıtlı düzen: yazma hatasında kayıt varmış gibi gösterme',
    prepare(ctx) {
      const vars = seed(ctx);
      fs.mkdirSync(file(ctx) + '.tmp');
      return { ...vars, sample };
    },
    steps: [{ js: async ({ sample }) => {
      const result = await window.api.imageLayouts('save', { ...sample, name: 'Yeni' });
      return [result.error, (await window.api.imageLayouts()).items.length];
    } }],
    check(r, t, ctx) {
      t.equal(t.step(r, 0, 'yazma hatası').join(), 'write,1', 'bellek korunur');
      t.equal(JSON.stringify(saved(ctx)), JSON.stringify([sample]), 'disk korunur');
    }
  }
];
