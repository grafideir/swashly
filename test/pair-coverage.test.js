// Eşleştirme sırasında yedek fontla görünen karakterleri seçili stilin kendi haritasıyla denetle.
const fs = require('fs');
const path = require('path');

function prepare(ctx, en = false) {
  const dir = path.join(ctx.dir, 'yerel');
  fs.mkdirSync(dir);
  for (const name of ['arial', 'arialbd', 'georgia', 'times', 'consola', 'verdana', 'tahoma']) {
    const file = name + '.ttf';
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', file), path.join(dir, file));
  }
  ctx.writeLibrary({ folders: [{ id: 'a', path: dir }], settings: { lang: en ? 'en' : 'tr' } });
  return { en };
}

module.exports = [
  {
    name: 'metin denetimi: gerçek yüz, geçersiz istek ve eksik dosya',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, api } = await import('./state.js');
      const id = S.famByKey.get('local|Arial').rep.id;
      const read = api.missingChars;
      const found = await read(id, [0x130, 0x11f, 0x20ba, 0x1f6f8, 0x6f22]);
      const invalid = await Promise.all([null, 'abc', [1.5], [-1], [0x110000], [0xd800],
        Array(513).fill(65)].map(numbers => read(id, numbers)));
      return { found, invalid, unknown: await read('bilinmeyen', [65]), path: await read(S.byId.get(id).path, [65]) };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'karakterler');
      t.equal(a.found?.join(), '128760,28450', 'yalnızca eksik olanlar');
      t.ok(a.invalid?.every(v => v === null), 'geçersiz istek reddedildi');
      t.ok(a.unknown === null && a.path === null, 'yalnızca dizindeki stil kodu');
      const scanner = require('../src/scanner');
      t.equal(scanner.missingChars(path.join(ctx.dir, 'olmayan.ttf'), 0, [65]), null, 'okunamayan dosya bilinmiyor');
    }
  },
  {
    name: 'metin denetimi: birleşik harf, görünmez işaret, sınır ve geç yanıt',
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { sampleChars, checkCoverage } = await import('./coverage.js');
      const cps = sampleChars('I\u0307ğğ s\u0327 \n\t\u200d\u200f\ufe0f🛸🛸');
      const long = sampleChars(Array.from({ length: 513 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join(''));
      const el = document.createElement('small');
      document.body.append(el);
      let finish, reads = 0;
      const read = () => { reads++; return new Promise(resolve => { finish = resolve; }); };
      const old = checkCoverage(el, { source: 'local', id: 'first' }, [65], read);
      await checkCoverage(el, { source: 'local', id: 'next' }, [66], async () => []);
      finish([65]); await old;
      const stable = el.dataset.coverage === 'ok';
      await checkCoverage(el, { source: 'google', id: 'online' }, [67], read);
      const online = el.dataset.coverage;
      await checkCoverage(el, { source: 'local', id: 'fail' }, [67], async () => { throw Error('okunamadı'); });
      return { cps, long, stable, online, reads, failed: el.dataset.coverage };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'işaret');
      t.equal(a.cps?.join(), '304,287,351,128760', 'Unicode, sıralama ve tekrar');
      t.equal(a.long, null, 'kısmi sonuç tam destek sayılmaz');
      t.ok(a.stable, 'önceki isteğin sonucu yeni stili ezmedi');
      t.ok(a.reads === 1 && a.online === 'remote', 'Google için sorgu yok');
      t.equal(a.failed, 'unknown', 'okuma hatası tam destek sayılmaz');
    }
  },
  {
    name: 'metin denetimi: klavyeyle son sayfa, uzun metin ve yeniden tarama',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, replaceFonts } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair([S.famByKey.get('local|Georgia')]);
      const input = $('[data-pair-text=head]');
      const status = $('[data-pair-coverage=head]');
      const enter = str => { input.textContent = str; input.dispatchEvent(new Event('input', { bubbles: true })); };
      $('#pairNext').focus(); $('#pairNext').click();
      const last = $('#pairNext').disabled && $('#pairCount').textContent === '4–5 / 5';
      const keyboard = document.activeElement === $('#pairPrev');
      const lastPage = $('#pairCount').textContent;
      enter('A'.repeat(500) + '🛸');
      const whole = await h.until(() => status.textContent.includes('🛸') &&
        document.querySelectorAll('[data-suggest] [data-coverage=missing]').length === 2, 3000);
      const kept = $('#pairCount').textContent === lastPage;
      $('#pairPrev').focus(); $('#pairPrev').click();
      const first = $('#pairPrev').disabled && document.activeElement === $('#pairNext');
      enter(Array.from({ length: 513 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join(''));
      const limit = await h.until(() => status.dataset.coverage === 'limit' &&
        document.querySelectorAll('[data-suggest] [data-coverage=limit]').length === 3, 3000);
      replaceFonts(S.fonts.filter(f => ['Arial', 'Georgia'].includes(f.family)));
      pages.onLibraryChange();
      const fewer = $('#pairPager').hidden && document.querySelectorAll('[data-suggest]').length === 1;
      return { last, keyboard, whole, kept, first, limit, fewer };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'sayfa');
      for (const k of ['last', 'keyboard', 'whole', 'kept', 'first', 'limit', 'fewer']) t.ok(a[k], k);
    }
  },
  ...[false, true].map(en => ({
    name: 'metin denetimi: iki metin ve öneriler ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { return prepare(ctx, en); },
    steps: [{ js: async ({ en }, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      const all = s => [...document.querySelectorAll(s)];
      pages.openPair(['Georgia', 'Arial'].map(n => S.famByKey.get('local|' + n)));
      const page = $('#pairPage');
      page.style.width = '565px';
      const head = $('[data-pair-coverage=head]'), body = $('[data-pair-coverage=body]');
      if (!head || !body) throw Error('Başlık veya gövde denetimi yok');
      const input = (role, value) => {
        const e = $('[data-pair-text=' + role + ']');
        e.textContent = value; e.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const target = role => { $('#pairTarget').value = role; $('#pairTarget').dispatchEvent(new Event('change')); };
      const chosen = $('[data-pair-text=head]');
      chosen.focus();
      input('head', 'I\u0307ki kıyı →→ <b>🛸</b>');
      input('body', 'GizliDenemeĞüşİ · 12 ₺');
      await h.until(() => head.dataset.coverage === 'missing' && body.dataset.coverage === 'ok' &&
        all('[data-suggest] [data-coverage=missing]').length === 3, 3000);
      const initial = { head: head.textContent, body: body.textContent, focus: document.activeElement === chosen,
        sample: $('[data-suggest] .pair-sample')?.textContent, safe: !$('#pairResults b'),
        allMissing: all('[data-suggest] [data-coverage=missing]').length };
      const first = $('[data-suggest]').dataset.suggest;
      $('#pairNext').click();
      const next = $('[data-suggest]').dataset.suggest;
      $('#pairPrev').click();
      const back = $('[data-suggest]').dataset.suggest;
      target('body');
      const fits = await h.until(() => all('[data-suggest] [data-coverage=ok]').length === 3 &&
        $('[data-suggest] .pair-sample').textContent.includes('GizliDeneme'), 3000);
      input('head', 'İki kıyı →');
      $('#pairSwap').click();
      const swapped = await h.until(() => head.dataset.coverage === 'ok' && body.dataset.coverage === 'ok', 3000);
      input('body', '🛸');
      const separate = await h.until(() => head.dataset.coverage === 'ok' && body.dataset.coverage === 'missing', 3000);
      input('body', '  \n');
      const empty = await h.until(() => !body.textContent && !$('[data-suggest] .pair-sample')?.textContent, 3000);
      $('#pairReset').click();
      const reset = await h.until(() => head.dataset.coverage === 'ok' && body.dataset.coverage === 'ok', 3000);
      const narrow = $('.pair-wrap').scrollWidth <= $('.pair-wrap').clientWidth + 1;
      return { initial, paged: first !== next && first === back, fits, swapped, separate, empty, reset, narrow, active: S.activeSet.size };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'önizleme');
      const b = a.initial || {};
      t.ok(b.head?.includes(en ? 'Missing' : 'Eksik') && b.head.includes('🛸') && b.head.split('→').length === 2, 'eksikler birer kez');
      t.ok(b.body?.includes(en ? 'All characters' : 'Tüm karakterler'), 'gövde eksiksiz');
      t.ok(b.focus && b.safe && b.sample?.includes('<b>🛸</b>'), 'imleç korundu, kullanıcı girdisi düz metin');
      t.equal(b.allMissing, 3, 'üç öneri de başlıkla denetlendi');
      for (const k of ['paged', 'fits', 'swapped', 'separate', 'empty', 'reset', 'narrow']) t.ok(a[k], k);
      t.equal(a.active, 0, 'Windows etkinleştirmesi yok');
      for (const name of ['library.json', 'scan-cache.json']) {
        const file = path.join(ctx.userData, name);
        t.ok(!fs.existsSync(file) || !fs.readFileSync(file, 'utf8').includes('GizliDeneme'), name + ' metni içermiyor');
      }
    }
  }))
];
