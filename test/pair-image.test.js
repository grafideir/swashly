const fs = require('fs');
const { prepare, start, outputFile, clean, formatStart } = require('./pair-image-helpers');

const formats = [
  ['square', 1080, 1080, 'Kare', 'Square'],
  ['post', 1080, 1350, 'Dikey', 'Portrait'],
  ['story', 1080, 1920, 'Hikâye', 'Story'],
  ['wide', 1920, 1080, 'Yatay', 'Landscape']
];

const layoutTests = [
  ...['save', 'copy'].map(action => ({
    name: 'görsel düzeni: son görünümü yeni metne uygula ve sayfa kapanınca unut ' + action,
    prepare(ctx) { return { ...prepare(ctx), action }; },
    steps: [start, formatStart, { js: async ({ action }, h) => {
      const { $, S, input, ready, select, color, canvas, pixel } = window.pic;
      const open = async () => { $('#pairImage').click(); await ready(); };
      const close = async () => { $('#pairImageClose').click(); await h.sleep(30); };
      await open();
      const last = $('#pairImageReuse');
      if (!last) throw Error('Son düzeni kullan düğmesi yok');
      const initial = last.hidden;
      await select('square');
      $('[data-image-align=center]').click();
      color('#pairImagePaperHex', '001122');
      color('#pairImageInkHex', 'fedcba');
      $('#pairImageInfo').click();
      if (action === 'copy') $('#pairImageClear').click();
      await ready();
      const before = canvas.toDataURL();
      if (action === 'save') {
        $('#pairImageSave').click(); await h.until(() => !$('#pairImageDialog').open, 4000);
      } else {
        $('#pairImageCopy').click(); await h.until(() => !$('#pairImageCopy').disabled, 4000);
        await close();
      }
      input('head', 'Yeni satır');
      await open();
      const optional = !last.hidden && canvas.width === 1440;
      last.click(); await ready();
      const restored = canvas.width === 1080 && canvas.height === 1080 && !$('#pairImageInfo').checked &&
        $('#pairImageInk').value === '#fedcba' && $('#pairImagePaper').value === '#001122' &&
        $('[data-image-align=center]').getAttribute('aria-pressed') === 'true' &&
        pixel(0, 0) === (action === 'save' ? '0,17,34,255' : '0,0,0,0');
      const fresh = canvas.toDataURL() !== before;
      await close();
      const pages = await import('./pages.js');
      pages.openPair(['Georgia', 'Arial'].map(n => S.famByKey.get('local|' + n)));
      await open();
      return { initial, optional, restored, fresh, cleared: $('#pairImageReuse').hidden };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 2, 'önceki görünüm');
      t.ok(a.initial && a.optional && a.cleared, 'yalnızca aynı ekranda, kullanıcının seçimiyle');
      t.ok(a.restored && a.fresh, 'önceki ölçü, renkler, zemin ve hizalamayla yeni metin');
      clean(t, ctx);
    }
  })),
  ...formats.map(([format, width, height, tr, en], index) => ({
    name: 'görsel düzeni: ' + tr + ' önizleme, PNG ve pano',
    prepare(ctx) {
      const lang = index % 2 ? 'en' : 'tr';
      return { ...prepare(ctx, lang), format, label: lang === 'tr' ? tr : en };
    },
    steps: [start, formatStart, { js: async ({ format, label }, h) => {
      const { $, canvas, select, ready } = window.pic;
      $('#pairImage').click(); await ready();
      await select(format);
      const dialog = $('#pairImageDialog'), preview = $('#pairImagePreview');
      const match = $('#pairImageFormat').selectedOptions[0].text.includes(label);
      const fits = () => canvas.clientHeight > 0 && canvas.clientWidth <= preview.clientWidth + 1 &&
        canvas.clientHeight <= preview.clientHeight + 1 && dialog.scrollWidth <= dialog.clientWidth + 1;
      const normal = fits();
      dialog.style.width = '466px';
      await h.sleep(80);
      const narrow = fits();
      $('#pairImageZoom').click();
      const exact = canvas.clientWidth === canvas.width && canvas.clientHeight === canvas.height;
      $('#pairImageZoom').click();
      $('#pairImageCopy').click();
      const locked = $('#pairImageFormat').disabled && $('#pairImageInk').disabled;
      await h.until(() => !$('#pairImageCopy').disabled, 4000, 25);
      const size = $('#pairImageSize').innerText;
      $('#pairImageSave').click();
      const saved = await h.until(() => !dialog.open, 4000, 25);
      return { match, size, saved, locked, normal, narrow, exact };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 2, 'ölçü seç');
      t.ok(a.match && a.locked && a.saved, 'etiket, işlem kilidi ve kayıt');
      t.ok(a.normal && a.narrow && a.exact, 'tam görünüm, dar pencere ve gerçek boyut');
      t.equal(a.size, width + ' × ' + height + ' px', 'bilgi satırı');
      const buf = fs.readFileSync(outputFile(ctx));
      t.equal(buf.readUInt32BE(16), width, 'dosyanın genişliği');
      t.equal(buf.readUInt32BE(20), height, 'dosyanın yüksekliği');
      t.ok(buf.equals(fs.readFileSync(outputFile(ctx, 'pair-clipboard.png'))), 'kopyalanan PNG aynı');
      clean(t, ctx);
    }
  })),
  {
    name: 'görsel düzeni: üç hizalama ve saydam hikâyede yazının konumu',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, formatStart, { js: async () => {
      const { $, input, select, canvas, ready, color, pixel } = window.pic;
      input('head', 'İzmir'); input('body', '');
      $('#pairImage').click(); await ready();
      await select('story');
      $('#pairImageClear').click(); await ready();
      color('#pairImageInk', '#b32746'); await ready();
      const bounds = [];
      for (const align of ['left', 'center', 'right']) {
        $('[data-image-align=' + align + ']').click(); await ready();
        const w = canvas.width, h = canvas.height;
        const p = canvas.getContext('2d').getImageData(0, 0, w, h).data;
        let x0 = w, x1 = 0, y0 = h, y1 = 0, solid;
        for (let i = 3; i < p.length; i += 4) if (p[i]) {
          const x = (i >> 2) % w, y = Math.floor((i >> 2) / w);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x);
          y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          if (p[i] === 255) solid = i;
        }
        bounds.push([x0, x1, (y0 + y1) / 2, p[solid - 3], p[solid - 2], p[solid - 1]]);
      }
      return { bounds, alpha: pixel(0, 0), disabled: $('#pairImagePaper').disabled && $('#pairImageInfo').disabled };
    } }],
    check(r, t) {
      const { bounds, alpha, disabled } = t.step(r, 2, 'hizalama');
      const [left, center, right] = bounds;
      t.ok(left[0] > 65 && left[0] < 95 && Math.abs((center[0] + center[1]) / 2 - 540) < 8 && right[1] > 990 && right[1] < 1015, 'sol, orta, sağ kenar boşluğu');
      t.ok(bounds.every(b => Math.abs(b[2] - 960) < 30 && b.slice(3).join() === '179,39,70'), 'ortalanmış renkli metin');
      t.ok(disabled && alpha === '0,0,0,0', 'yalnız yazı');
    }
  },
  {
    name: 'görsel düzeni: renk seçimi, geçersiz kod, kontrast uyarısı ve yeniden açma',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, formatStart, { js: async (_, h) => {
      const { $, ready, color, pixel, select } = window.pic;
      $('#pairImage').click(); await ready(); await select('square');
      $('[data-image-theme="ocean"]').click(); await ready();
      const theme = pixel(0, 0);
      color('#pairImagePaperHex', '#FFF');
      const blocked = $('#pairImageSave').disabled && $('#pairImageCopy').disabled;
      color('#pairImagePaperHex', 'f0eeee'); await ready();
      color('#pairImageInkHex', '#FFeeee'); await ready();
      const low = $('#pairImageStatus').textContent.includes('Kontrast') && pixel(0, 0) === '240,238,238,255';
      color('#pairImageInk', '#212121'); await ready();
      const fixed = !$('#pairImageStatus').textContent && $('#pairImageInkHex').value.toLowerCase() === '#212121';
      $('#pairImageClose').click(); await h.sleep(30);
      $('#pairImage').click(); await ready();
      return { theme, blocked, low, fixed, reset: $('#pairImageFormat').value === 'auto' && pixel(0, 0) === '246,241,232,255' };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 2, 'renk seçimi');
      t.equal(a.theme, '20,56,83,255', 'hazır palet');
      t.ok(a.blocked && a.low && a.fixed && a.reset, 'hatalı renk, kontrast ve ilk değerlere dönüş');
      clean(t, ctx);
    }
  },
  {
    name: 'görsel düzeni: yan yana ölçüsü ve iki tasarımın renkleri korunur',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, formatStart, { js: async () => {
      const { $, select, ready, pixel, canvas } = window.pic;
      $('#pairCompare').click(); $('#pairImage').click(); await ready();
      $('#pairImageBoth').click(); await ready();
      await select('post'); $('[data-image-theme="ocean"]').click(); await ready();
      const single = canvas.toDataURL();
      $('#pairImageBoth').click(); await ready();
      const pair = canvas.width === 2880 && pixel(0, 0) === '246,241,232,255' &&
        pixel(2879, 0) === '23,25,29,255' && !$('#pairImageFormat').getClientRects().length;
      $('#pairImageBoth').click(); await ready();
      return [pair, canvas.width === 1080 && canvas.height === 1350 && canvas.toDataURL() === single];
    } }],
    check(r, t) { t.ok(t.step(r, 2, 'tekli ve ikili').every(Boolean), 'iki görünüm birbirini bozmamalı'); }
  },
  {
    name: 'görsel düzeni: uzun metni orantılı sığdırma, taşma ve otomatik boya dönüş',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, formatStart, { js: async (_, h) => {
      const { $, select, ready, input, canvas } = window.pic;
      input('head', 'İlk'); input('body', Array(9).fill('Örnek satır').join('\n'));
      $('#pairImage').click(); await ready();
      const original = canvas.toDataURL();
      await select('wide');
      const fit = $('#pairImageStatus').textContent.includes('%') && canvas.height === 1080;
      await select('auto');
      const restore = original === canvas.toDataURL();
      $('#pairImageClose').click();
      input('body', Array(45).fill('Uzun metin').join('\n'));
      $('#pairImage').click(); await ready();
      const format = $('#pairImageFormat');
      format.value = 'wide'; format.dispatchEvent(new Event('change'));
      const warn = await h.until(() => $('#pairImageStatus').textContent.includes('sığmadı'), 2000);
      const blocked = $('#pairImageSave').disabled && $('#pairImageCopy').disabled && canvas.hidden;
      await select('auto');
      return { fit, restore, warn, blocked, again: canvas.height > 1080 };
    } }],
    check(r, t) {
      const a = t.step(r, 2, 'sığdırma');
      t.ok(a.fit && a.restore, 'ölçek örneğe yansıtılır, asıl metin korunur');
      t.ok(a.warn && a.blocked && a.again, 'kırpma yok ve otomatik boyda yeniden denenebilir');
    }
  },
  {
    name: 'görsel düzeni: yalnızca tanımlanmış sabit ölçüler kabul edilir',
    prepare(ctx) { return prepare(ctx); },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const c = document.createElement('canvas'), out = [];
      for (const [w, h] of [[1080, 1920], [1080, 1921], [1080, 541], [1920, 1081], [1921, 1080]]) {
        c.width = w; c.height = h;
        const bytes = new Uint8Array(await (await new Promise(done => c.toBlob(done))).arrayBuffer());
        out.push(await window.api.exportPairImage('copy', bytes));
      }
      return out;
    } }],
    check(r, t) {
      t.equal(t.step(r, 0, 'boyut denetimi').join(), 'copied,invalid,invalid,invalid,invalid', 'sabit en ve boy eşleşmeli');
    }
  }
];

module.exports = [
  ...layoutTests,
  ...['tr', 'en'].map(lang => ({
    name: 'çift görseli: kaydedilebilir yan yana PNG, iki zemin, dar pencere ' + lang,
    prepare(ctx) { return prepare(ctx, lang); },
    steps: [start, { js: async (_, h) => {
      const { $, S, ready, canvas, pixel } = window.pic;
      $('#pairCompare').click();
      $('#pairImage').click();
      if (!await ready()) throw Error($('#pairImageStatus').textContent);
      const box = $('#pairImageDialog');
      box.style.width = '466px';
      const layout = [canvas.width, canvas.height, pixel(0, 0), pixel(2879, 0), $('#pairImageBoth').checked,
        $('#pairImageClear').disabled, box.scrollWidth <= box.clientWidth + 1];
      const label = $('#pairImageSave').textContent.trim();
      const before = canvas.height;
      $('#pairImageInfo').click();
      await ready();
      const compact = canvas.height < before;
      $('#pairImageBoth').click();
      await ready();
      const one = canvas.width === 1440 && !$('#pairImageClear').disabled;
      $('#pairImageBoth').click();
      await ready();
      const height = canvas.height;
      $('#pairImageSave').click();
      const saved = await h.until(() => !box.open, 4000);
      return { layout, label, compact, one, height, saved, active: S.activeSet.size,
        intact: !$('#pairReferencePaper').hidden && $('[data-pair-text=head]').textContent.includes('<b>') };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 1, 'yan yana kaydet');
      t.equal(t.step(r, 0, 'görseli aç'), lang === 'tr' ? 'Görsel al' : 'Export image', 'aç düğmesinin dili');
      t.equal(a.label, lang === 'tr' ? 'PNG kaydet' : 'Save PNG', 'kaydet düğmesinin dili');
      t.equal(a.layout?.[0], 2880, 'iki eşit sütun');
      t.equal(a.layout?.[2], '246,241,232,255', 'açık');
      t.equal(a.layout?.[3], '23,25,29,255', 'koyu');
      t.ok(a.layout?.slice(4).every(Boolean), 'iki tasarım, saydamlık kilitli, taşma yok');
      t.ok(a.compact && a.one && a.saved && a.intact && !a.active, 'bilgiyi gizle, tek tasarıma dön, etkinleştirmeden kaydet');
      clean(t, ctx);
      const bytes = fs.readFileSync(outputFile(ctx));
      t.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a', 'PNG');
      t.equal(bytes.readUInt32BE(16), 2880, 'piksel genişliği');
      t.equal(bytes.readUInt32BE(20), a.height, 'önizleme ile aynı boyut');
      t.ok(bytes.length > 5000 && !bytes.includes('Gizli bir başlık') && !bytes.includes('Özel kayıt') && !bytes.includes(ctx.dir), 'çizim var, metin ve dosya yolu eklenmedi');
    }
  })),
  {
    name: 'çift görseli: saydam başlık, pano ve dosya aynı, önceki seçim korunur',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, { js: async (_, h) => {
      const { $, input, ready, canvas, pixel } = window.pic;
      input('body', '');
      $('#pairImage').click();
      await ready();
      const single = !$('#pairImageBoth').getClientRects().length && canvas.width === 1440;
      $('#pairImageClear').click();
      await ready();
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      const alpha = pixel(0, 0).endsWith(',0') && pixels.some((v, i) => i % 4 === 3 && v === 255);
      const clean = $('#pairImageInfo').disabled && !$('#pairImageInfo').checked;
      $('#pairImageCopy').click();
      const copied = await h.until(() => !$('#pairImageCopy').disabled && $('#pairImageStatus').innerText.includes('kopyalandı'), 3500);
      $('#pairImageSave').click();
      const saved = await h.until(() => !$('#pairImageDialog').open, 3500);
      $('#pairImage').click(); await ready();
      const reset = $('#pairImageInfo').checked && !$('#pairImageClear').checked;
      $('#pairImageClose').click();
      return { single, alpha, clean, copied, saved, reset };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 1, 'saydam çıktı');
      t.ok(a.single && a.alpha && a.clean, 'yalnızca yazı görünür');
      t.ok(a.copied && a.saved && a.reset, 'kopyala ve kaydet, seçenekler sıfırlanır');
      clean(t, ctx);
      t.ok(fs.readFileSync(outputFile(ctx)).equals(fs.readFileSync(outputFile(ctx, 'pair-clipboard.png'))), 'pano öğesi ve çıktı aynı');
    }
  },
  {
    name: 'çift görseli: boş veya çok uzun yazı kırpılmaz, yeniden deneme ve eksik işaret uyarısı',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, { js: async () => {
      const { $, input, ready, canvas } = window.pic;
      const failed = async (text, message) => {
        input('head', text); input('body', '');
        $('#pairImage').click();
        await new Promise(r => setTimeout(r, 180));
        const ok = $('#pairImageSave').disabled && $('#pairImageCopy').disabled && canvas.hidden &&
          $('#pairImageStatus').textContent.includes(message);
        $('#pairImageClose').click();
        return ok;
      };
      const blank = await failed(' \n  ', 'metin');
      const tooTall = await failed('A\n'.repeat(180), 'kısaltın');
      const tooLong = await failed('a'.repeat(15000), 'kısaltın');
      input('head', 'Örnek \u{10ffff}'); $('#pairImage').click(); await ready();
      const warn = $('#pairImageStatus').innerText.includes('Eksik');
      $('#pairImageClose').click();
      return { blank, tooTall, tooLong, warn };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 1, 'sınırlar');
      t.ok(a.blank && a.tooTall && a.tooLong, 'boş veya taşan metne izin yok');
      t.ok(a.warn, 'eksik karakter belirtilir');
      t.ok(!fs.existsSync(outputFile(ctx)), 'otomatik kayıt yok');
    }
  },
  {
    name: 'çift görseli: gerçek boyutta incele, satırları ve kaydırmayı koru',
    prepare(ctx) { return prepare(ctx); },
    steps: [start, { js: async () => {
      const { $, canvas, input, ready } = window.pic;
      input('head', 'İzmir');
      input('body', 'Kıyı');
      $('#pairImage').click();
      await ready();
      const base = canvas.height;
      $('#pairImageClose').click();
      input('body', 'Kıyı\n\nKıyı');
      $('#pairImage').click();
      await ready();
      const gap = canvas.height - base;
      const zoom = $('#pairImageZoom'), area = $('#pairImagePreview');
      if (!zoom) throw Error('Yakınlaştırma yok');
      const before = canvas.toDataURL();
      zoom.click();
      const actual = zoom.getAttribute('aria-pressed') === 'true' && canvas.clientWidth === canvas.width && area.scrollWidth > area.clientWidth;
      area.scrollLeft = 260;
      const scrolled = area.scrollLeft > 0;
      zoom.click();
      const fits = canvas.clientWidth <= area.clientWidth && area.scrollLeft === 0 && canvas.toDataURL() === before;
      zoom.click();
      $('#pairImageClose').click();
      input('body', 'Çığ'.repeat(65));
      $('#pairImage').click();
      await ready();
      const wrapped = canvas.height > base && zoom.getAttribute('aria-pressed') === 'false' && canvas.clientWidth < canvas.width;
      $('#pairImageClose').click();
      return { actual, scrolled, fits, wrapped, gap };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 1, 'yakınlaştır');
      t.ok(a.actual && a.scrolled && a.fits, 'çıktı pikselleri sabit, görünüm kaydırılabilir');
      t.ok(a.wrapped && Math.abs(a.gap - 124) <= 2, 'uzun kelime bölünür, boş satır ve satır aralığı korunur');
      t.ok(!fs.existsSync(outputFile(ctx)), 'inceleme dosya yazmaz');
    }
  },
  ...['cancel', 'error'].map(mode => ({
    name: 'çift görseli: ' + (mode === 'cancel' ? 'kaydetmekten vazgeçme' : 'dosya yazılamayınca yeniden deneme'),
    prepare(ctx) { return prepare(ctx, 'tr', mode); },
    steps: [start, { js: async (_, h) => {
      const { $, ready, canvas } = window.pic;
      $('#pairImage').click(); await ready();
      const h1 = canvas.height;
      $('#pairImageSave').click();
      const busy = $('#pairImageSave').disabled && $('#pairImageCopy').disabled;
      await h.until(() => !$('#pairImageSave').disabled, 3000);
      const retry = $('#pairImageDialog').open && !$('#pairImageCopy').disabled && canvas.height === h1;
      const msg = $('#pairImageStatus').textContent;
      $('#pairImageClose').click();
      return { busy, retry, msg };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 1, 'yeniden dene');
      t.ok(a.busy && a.retry && !fs.existsSync(outputFile(ctx)), 'çift tıklama önlenir, önizleme kalır');
      t.equal(a.msg?.includes('kaydedilemedi'), mode === 'error', 'yalnızca hata olduğunda uyar');
      clean(t, ctx);
    }
  })),
  {
    name: 'çift görseli: geçersiz PNG, büyük boyut ve bilinmeyen işlem reddedilir',
    prepare(ctx) { return prepare(ctx); },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const c = document.createElement('canvas');
      c.width = 1440; c.height = 510;
      const bytes = new Uint8Array(await (await new Promise(done => c.toBlob(done))).arrayBuffer());
      const results = [];
      for (const [mode, v] of [['bad', bytes], ['save', 'metin'], ['copy', bytes.slice(0, 30)], ['save', new Uint8Array(128)]]) {
        results.push(await window.api.exportPairImage(mode, v));
      }
      new DataView(bytes.buffer).setUint32(20, 100000);
      results.push(await window.api.exportPairImage('save', bytes));
      return results;
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'geçersiz istek');
      t.ok(a.length === 5 && a.every(v => v === 'invalid'), 'tümü reddedilmeli');
      t.ok(!fs.existsSync(outputFile(ctx)) && !fs.existsSync(outputFile(ctx, 'pair-clipboard.png')), 'çıktı yok');
    }
  }
];
