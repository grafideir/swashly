// Ayrı deneme profili. Sisteme font kurmadan gerçek arayüzü ve diskteki kaydı dene.
const fs = require('fs');
const path = require('path');

function prepare(ctx, en = false) {
  const root = path.join(ctx.dir, 'Çiftler');
  fs.mkdirSync(root);
  for (const file of ['arial', 'arialbd', 'georgia', 'times', 'verdana']) {
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', file + '.ttf'), path.join(root, file + '.ttf'));
  }
  ctx.writeLibrary({ folders: [{ id: 'a', path: root }], settings: { lang: en ? 'en' : 'tr' } });
  const pair = {
    name: 'İskele', ids: { head: 'l:' + path.join(root, 'arialbd.ttf') + '#0', body: 'l:' + path.join(root, 'georgia.ttf') + '#0' },
    size: { head: 43, body: 18 }, leading: 1.7, dark: true
  };
  return { en, pair };
}
const file = ctx => path.join(ctx.userData, 'pairings.json');
const saved = ctx => JSON.parse(fs.readFileSync(file(ctx), 'utf8'));

module.exports = [
  ...[false, true].map(en => ({
    name: 'kayıtlı çift: stil, ölçüler, karşılaştırma ve geri alma ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { return prepare(ctx, en); },
    steps: [{ js: async ({ pair }, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      const input = (selector, value, event = 'input') => {
        const el = $(selector);
        if (el.isContentEditable) el.textContent = value;
        else el.value = value;
        el.dispatchEvent(new Event(event, { bubbles: true }));
      };
      const sizes = () => ['head', 'body'].map(r => $('[data-pair-size=' + r + ']').value).join();
      pages.openPair(['Arial', 'Georgia'].map(n => S.famByKey.get('local|' + n)));
      if (!$('#pairSave')) throw Error('Kaydet düğmesi yok');
      await h.until(() => !$('#pairSave').disabled, 1500);
      const label = $('#pairSave').textContent.trim();
      input('[data-pair-style=head]', pair.ids.head, 'change');
      input('[data-pair-size=head]', 43);
      input('[data-pair-size=body]', 18);
      input('#pairLeading', 1.7);
      $('#pairTheme').click();
      input('[data-pair-text=head]', 'Mahrem başlık');
      input('[data-pair-text=body]', 'Mahrem gövde');
      $('#pairSave').click();
      const privacy = $('#pairDialog').innerText;
      input('#pairName', '  İskele  ');
      $('#pairConfirm').click();
      if (!await h.until(() => $('#pairSaved').value === 'İskele', 2000)) throw Error('Kayıt tamamlanmadı');
      $('#pairReset').click();
      $('#pairSwap').click();
      const initial = $('#pair-head').value;
      input('[data-pair-text=body]', 'Bugün\nve yarın');
      $('#pairCompare').click();
      const reference = $('#pairReferencePaper');
      input('[data-pair-text=head]', '<img> Deneme & Çığ');
      const title = $('[data-reference-text=head]');
      const body = $('[data-reference-text=body]');
      const compared = await h.until(() => !reference.hidden && title.style.fontFamily && body.style.fontFamily &&
        body.textContent === 'Bugün\nve yarın' && title.textContent === '<img> Deneme & Çığ', 2000);
      const intact = initial === $('#pair-head').value && sizes() === '56,20' && !$('#pairPaper').classList.contains('dark');
      const design = reference.classList.contains('dark') && title.style.fontSize === '43px' && body.style.lineHeight === '1.7' && !title.children.length;
      $('#pairPage').style.width = '565px';
      const wrap = $('.pair-wrap');
      const narrow = wrap.scrollWidth <= wrap.clientWidth && reference.getBoundingClientRect().top >= $('#pairPaper').getBoundingClientRect().bottom;
      $('#pairApply').click();
      const applied = $('[data-pair-style=head]').value === pair.ids.head && $('[data-pair-style=body]').value === pair.ids.body &&
        $('#pairPaper').classList.contains('dark') && sizes() === '43,18' && $('#pairLeading').value === '1.7' && reference.hidden;
      $('#pairUndo').click();
      const undo = initial === $('#pair-head').value && sizes() === '56,20' && !$('#pairPaper').classList.contains('dark');
      $('#pairRedo').click();
      const redo = $('[data-pair-style=head]').value === pair.ids.head && sizes() === '43,18';
      const kept = $('[data-pair-text=head]').textContent === '<img> Deneme & Çığ' && $('[data-pair-text=body]').textContent === 'Bugün\nve yarın';
      return { label, privacy, compared, intact, narrow, design, applied, undo, redo, kept, active: S.activeSet.size };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'çifti karşılaştır');
      t.equal(a.label, en ? 'Save pair' : 'Çifti kaydet', 'dil');
      t.ok(a.privacy?.includes(en ? 'not saved' : 'kaydedilmez'), 'yazının kaydedilmediği açık');
      t.ok(a.compared && a.intact && a.design, 'karşılaştırma aynı metni ikinci tasarımla gösterir, ilkine dokunmaz');
      t.ok(a.narrow, 'dar görünümde taşmadan alt alta');
      t.ok(a.applied && a.kept, 'stil ve ölçüler uygulanır, metin durur');
      t.ok(a.undo && a.redo, 'uygulamayı tek adımda geri al ve yinele');
      t.equal(a.active, 0, 'font etkinleştirilmedi');
      if (!fs.existsSync(file(ctx))) return t.ok(false, 'çift dosyası oluşmalı');
      t.equal(saved(ctx).length, 1, 'bir çift');
      t.ok(!JSON.stringify(saved(ctx)).includes('Mahrem') && !fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8').includes('Mahrem'), 'metin diske yazılmaz');
    }
  })),
  {
    name: 'kayıtlı çift: açılışta eksik stil, geri gelen font ve geçersiz kayıt',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      fs.writeFileSync(file(ctx), JSON.stringify([null, { ...pair, leading: 4 }, pair, { ...pair, name: 'iskele' }, { name: 'Yanlış' }]));
      return { pair };
    },
    steps: [{ js: async ({ pair }, h) => {
      await h.booted();
      const { S, replaceFonts } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair([S.famByKey.get('local|Times New Roman')]);
      if (!$('#pairSaved')) throw Error('Kayıt listesi yok');
      await h.until(() => $('#pairSaved').value === pair.name, 2000);
      const valid = $('#pairSaved').options.length === 1 && !$('#pairApply').disabled;
      $('#pairCompare').click();
      const all = S.fonts;
      replaceFonts(all.filter(f => f.id !== pair.ids.head));
      pages.onLibraryChange();
      const missing = $('#pairApply').disabled && $('#pairCompare').disabled && $('#pairReferencePaper').hidden &&
        $('#pairSavedStatus').innerText.includes('Başlık') && !$('#pairDelete').disabled;
      $('#pairApply').click();
      const intact = $('#pair-head').value === 'local|Times New Roman';
      replaceFonts(all);
      pages.onLibraryChange();
      $('#pairApply').click();
      return { valid, missing, intact, restored: $('[data-pair-style=head]').value === pair.ids.head };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'eksik stil');
      t.ok(a.valid, 'bozuk ve tekrarlanan satır yok');
      t.ok(a.missing && a.intact, 'güncel çiftin üzerine eksik stil uygulanmaz');
      t.ok(a.restored, 'aynı dosya gelince çift yeniden kullanılabilir');
    }
  },
  {
    name: 'kayıtlı çift: yinelenen ad, yeniden adlandırma, silmeden vazgeçme ve silme',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      fs.writeFileSync(file(ctx), JSON.stringify([pair, { ...pair, name: 'Afiş' }]));
      return {};
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair();
      if (!$('#pairSaved')) throw Error('Kayıt listesi yok');
      await h.until(() => $('#pairSaved').options.length === 2, 2000);
      $('#pairSaved').value = 'Afiş';
      $('#pairSaved').dispatchEvent(new Event('change'));
      $('#pairRename').click();
      const submit = name => {
        $('#pairName').value = name;
        $('#pairName').dispatchEvent(new Event('input'));
        $('#pairConfirm').click();
      };
      submit('iskele');
      const duplicate = await h.until(() => $('#pairDialog').open && $('#pairDialogError').innerText.includes('kullanılıyor'), 2000);
      submit('Dergi <b> & "Kapak"');
      const renamed = await h.until(() => $('#pairSaved').value === 'Dergi <b> & "Kapak"', 2000);
      $('#pairDelete').click();
      const plain = !$('#pairDialog b') && $('#pairDialog').innerText.includes('Dergi <b>');
      $('#pairCancel').click();
      const kept = !$('#pairDialog').open && $('#pairSaved').options.length === 2;
      $('#pairDelete').click();
      $('#pairConfirm').click();
      const removed = await h.until(() => $('#pairSaved').options.length === 1 && $('#pairSaved').value === 'İskele', 2000);
      return { duplicate, renamed, kept, plain, removed };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'kayıt yönetimi');
      t.ok(a.duplicate && a.renamed, 'aynı adı reddet, yeni adı kabul et');
      t.ok(a.kept && a.plain && a.removed, 'adı metin olarak göster ve yalnızca onaylanınca sil');
      t.equal(saved(ctx).length, 1, 'diğer çift diskte korundu');
      t.equal(saved(ctx)[0].name, 'İskele', 'doğru kayıt kaldı');
    }
  },
  {
    name: 'kayıtlı çift: yalnızca izinli alanlar, geçerli ölçüler ve gerçek fontlar',
    prepare,
    steps: [{ js: async ({ pair }, h) => {
      await h.booted();
      const save = p => window.api.pairings('save', p);
      const bad = [null, { ...pair, name: '  ' }, { ...pair, name: 'a'.repeat(65) }, { ...pair, size: { head: 201, body: 9 } },
        { ...pair, dark: 8 }, { ...pair, leading: 1.21 }, { ...pair, ids: { ...pair.ids, head: 'l:bilinmeyen#0' } }];
      const rejected = [];
      for (const p of bad) rejected.push(!!(await save(p)).error);
      const ok = await save({ ...pair, ids: { ...pair.ids, text: 'başlık' }, text: 'gövde', match: true });
      return { rejected: rejected.every(Boolean), ok: ok.items?.length === 1 };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'veri doğrulama');
      t.ok(a.rejected && a.ok, 'yalnız geçerli veri');
      if (fs.existsSync(file(ctx))) t.equal(JSON.stringify(saved(ctx)), JSON.stringify([ctx.vars.pair]), 'şema dışı bilgiler diske yazılmadı');
      else t.ok(false, 'dosya kaydedilemedi');
    }
  },
  {
    name: 'kayıtlı çift: karşılaştırmada iki stilin harfleri ayrı denetlenir',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      fs.writeFileSync(file(ctx), JSON.stringify([pair]));
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairCompare').disabled && !$('#pairSaved').disabled, 2000);
      $('#pairCompare').click();
      const head = $('[data-reference-status=head]'), body = $('[data-reference-status=body]');
      if (!head || !body) throw Error('Karşılaştırmada karakter durumu yok');
      const edit = (role, value) => {
        const el = $('[data-pair-text=' + role + ']');
        el.textContent = value;
        el.dispatchEvent(new Event('input'));
      };
      edit('head', 'Yolculuk 🛸');
      const warning = await h.until(() => head.dataset.coverage === 'missing' && head.innerText.includes('🛸') &&
        body.dataset.coverage === 'ok', 2000);
      edit('body', '🛸');
      edit('head', 'İzmir');
      const swapped = await h.until(() => body.dataset.coverage === 'missing' && head.dataset.coverage === 'ok', 2000);
      return { warning, swapped };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'kayıtlı fontlar');
      t.ok(a.warning && a.swapped, 'uyarı doğru alanda gösterildi ve yazı değişince yenilendi');
    }
  },
  {
    name: 'kayıtlı çift: ad yazılırken kaybolan font yerine başkası kaydedilmez',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, replaceFonts } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair(['Georgia', 'Arial'].map(n => S.famByKey.get('local|' + n)));
      await h.until(() => !$('#pairSave').disabled, 2000);
      $('#pairSave').click();
      replaceFonts(S.fonts.filter(f => f.family !== 'Georgia'));
      pages.onLibraryChange();
      $('#pairConfirm').click();
      await h.until(() => !$('#pairDialog').open || $('#pairDialogError').innerText, 2000);
      return { warning: $('#pairDialog').open && $('#pairDialogError').innerText.includes('kitaplıkta yok'),
        n: (await window.api.pairings()).items.length };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'değişen kitaplık');
      t.ok(a.warning && a.n === 0, 'ilk seçim uyarıyla korunur, başka font kaydedilmez');
    }
  },
  {
    name: 'kayıtlı çift: yazma hatasında son kayıt ve önizleme korunur',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      fs.writeFileSync(file(ctx), JSON.stringify([pair]));
      fs.mkdirSync(file(ctx) + '.tmp');
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair();
      if (!$('#pairSaved')) throw Error('Kayıt listesi yok');
      await h.until(() => $('#pairSaved').value === 'İskele', 2000);
      $('#pairDelete').click();
      $('#pairConfirm').click();
      const warning = await h.until(() => $('#pairDialogError').innerText.includes('kaydedilemedi'), 2000);
      return { warning, name: $('#pairSaved').value, disk: (await window.api.pairings()).items[0]?.name };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'yazma hatası');
      t.ok(a.warning && a.name === 'İskele' && a.disk === a.name, 'uyarı gösterildi, bellekteki liste korundu');
      t.equal(saved(ctx)[0].name, 'İskele', 'dosya korundu');
    }
  }
];
