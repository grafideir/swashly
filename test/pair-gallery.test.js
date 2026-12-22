// Kayıtlı çift galerisini geçici bir kitaplıkta, Windows'a font eklemeden dene.
const fs = require('fs');
const path = require('path');

const file = ctx => path.join(ctx.userData, 'pairings.json');
const read = ctx => JSON.parse(fs.readFileSync(file(ctx), 'utf8'));
function prepare(ctx, en = false) {
  const root = path.join(ctx.dir, 'Örnek');
  fs.mkdirSync(root);
  for (const font of ['arial', 'arialbd', 'georgia', 'times', 'verdana']) {
    const name = font + '.ttf';
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', name), path.join(root, name));
  }
  ctx.writeLibrary({ folders: [{ id: 'a', path: root }], settings: { lang: en ? 'en' : 'tr' } });
  const id = f => 'l:' + path.join(root, f + '.ttf') + '#0';
  const pair = { name: 'İzmir <b> & Işık', ids: { head: id('arialbd'), body: id('georgia') },
    size: { head: 44, body: 19 }, leading: 1.8, dark: true };
  const missing = { ...pair, name: 'Yaz', ids: { head: id('eski'), body: id('georgia') } };
  const both = { ...pair, name: 'Kapak', ids: { head: id('eski'), body: 'g:Kaybolan:regular' } };
  fs.writeFileSync(file(ctx), JSON.stringify([pair, missing, both, ...Array.from({ length: 197 }, (_, i) => ({
    ...pair, name: 'Dergi ' + (i + 1), ids: { head: id('times'), body: id('verdana') }, dark: false
  }))]));
  return { pair, missing, both, alt: id('verdana') };
}

module.exports = [
  ...[false, true].map(en => ({
    name: 'çift galerisi: 200 kayıtta arama, sayfalama, önizleme ve karşılaştırma ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { return prepare(ctx, en); },
    steps: [{ js: async ({ pair }, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const { S } = await import('./state.js');
      const $ = s => document.querySelector(s);
      const cards = () => [...document.querySelectorAll('#pairCards article')];
      const query = value => {
        $('#pairQuery').value = value;
        $('#pairQuery').dispatchEvent(new Event('input'));
      };
      pages.openPair([S.famByKey.get('local|Verdana')]);
      await h.until(() => !$('#pairSave').disabled, 2000);
      if (!$('#pairBrowse')) throw Error('Galeri düğmesi yok');
      const title = $('[data-pair-text=head]');
      title.textContent = 'Gizli <img> İstanbul';
      title.dispatchEvent(new Event('input'));
      $('#pairBrowse').click();
      const gallery = $('#pairGallery');
      const opened = gallery.open && document.activeElement === $('#pairQuery') && cards().length === 6 &&
        $('#pairTotal').innerText.includes('200') && $('#pairPagePrev').disabled;
      const label = $('#pairBrowse').textContent.trim();
      const position = () => $('#pairQuery').getBoundingClientRect().top;
      const top = position();
      $('#pairPageNext').click();
      const moved = cards().length === 6 && cards()[0]?.innerText.includes('Dergi 4');
      $('#pairPagePrev').click();
      query('dergi 197');
      const last = cards().length === 1 && cards()[0].innerText.includes('Dergi 197') && $('#pairPageNext').disabled;
      query('xy123');
      const stable = Math.abs(position() - top) < 1;
      const empty = !cards().length && $('#pairEmpty').innerText.length > 0 && !$('#pairEmpty').hidden;
      query('GEORGIA arial');
      const byFonts = cards().length === 1 && cards()[0].innerText.includes(pair.name);
      query('izmir ISIK');
      gallery.style.width = '540px';
      const preview = await h.until(() => cards().length === 1 && $('[data-mini=head]').style.fontFamily &&
        $('[data-mini=body]').style.fontFamily && $('[data-mini=head]').textContent === title.textContent, 2000);
      const safe = !$('#pairCards b, #pairCards img') && !gallery.innerText.includes('Örnek\\') &&
        gallery.scrollWidth <= gallery.clientWidth;
      $('#pairCards [data-action=compare]').click();
      const compared = !gallery.open && !$('#pairReferencePaper').hidden && $('#pair-head').value === 'local|Verdana' &&
        $('[data-reference-text=head]').textContent === title.textContent;
      $('#pairBrowse').click();
      query('dergi 197');
      $('#pairGalleryClose').click();
      const unchanged = $('#pairSaved').value === pair.name && !$('#pairReferencePaper').hidden;
      $('#pairBrowse').click();
      query('dergi 197');
      $('#pairCards [data-action=apply]').click();
      const applied = $('#pairSaved').value === 'Dergi 197' && $('#pair-head').value === 'local|Times New Roman' &&
        $('#pairReferencePaper').hidden && $('[data-pair-size=head]').value === '44';
      $('#pairUndo').click();
      $('#pairBrowse').click();
      const resumed = $('#pairCards [aria-current=true]')?.innerText.includes('Dergi 197') && $('#pairPageNext').disabled;
      $('#pairGalleryClose').click();
      return { label, opened, moved, last, empty, byFonts, preview, safe, compared, unchanged, applied, stable, resumed,
        undo: $('#pair-head').value === 'local|Verdana' && title.textContent === 'Gizli <img> İstanbul', active: S.activeSet.size };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'galeri');
      t.equal(a.label, en ? 'Gallery' : 'Galeri', 'dil');
      t.ok(a.opened && a.moved && a.last && a.empty, 'altışarlı sayfa, son kayıt ve boş arama');
      t.ok(a.stable && a.resumed, 'arama kutusu sabit kalır ve galeri seçili çiftin sayfasında açılır');
      t.ok(a.byFonts && a.preview && a.safe, 'Türkçe ve aile adıyla arama, dar görünüm ve güvenli örnek');
      t.ok(a.compared && a.unchanged && a.applied && a.undo, 'karşılaştırma, vazgeçme, uygulama ve geri alma');
      t.equal(a.active, 0, 'etkinleştirme yok');
      t.ok(!JSON.stringify(read(ctx)).includes('Gizli') && read(ctx).length === 200, 'kayıtlar değişmedi');
    }
  })),
  {
    name: 'çift galerisi: eksikleri süz, vazgeç, tek stili veya iki stili birlikte değiştir',
    prepare,
    steps: [{ js: async ({ pair, missing, both, alt }, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      if (!$('#pairBrowse')) throw Error('Galeri düğmesi yok');
      const initial = $('#pair-head').value;
      $('#pairBrowse').click();
      $('#pairMissingOnly').click();
      const filtered = document.querySelectorAll('#pairCards article').length === 2 &&
        !$('#pairCards [data-action=apply]') && $('#pairCards').innerText.includes('eski.ttf') &&
        !$('#pairCards').innerText.includes('Örnek\\');
      $('#pairCards [data-action=repair]').click();
      const disabled = $('#pairRepairConfirm').disabled && !$('[data-repair-family=body]');
      const choose = (role, family) => {
        const sel = $('[data-repair-family=' + role + ']');
        sel.value = 'local|' + family;
        sel.dispatchEvent(new Event('change'));
      };
      choose('head', 'Verdana');
      $('#pairRepairCancel').click();
      const cancelled = $('#pairGallery').open && (await window.api.pairings()).items[1].ids.head === missing.ids.head;
      $('#pairCards [data-action=repair]').click();
      choose('head', 'Verdana');
      $('#pairRepairConfirm').click();
      const repaired = await h.until(() => !$('#pairGallery').open && $('#pairSaved').value === missing.name &&
        !$('#pairApply').disabled && $('#pair-head').value === initial, 2000);
      $('#pairSaved').value = both.name;
      $('#pairSaved').dispatchEvent(new Event('change'));
      $('#pairRepair').click();
      choose('head', 'Arial');
      $('[data-repair-style=head]').value = pair.ids.head;
      $('[data-repair-style=head]').dispatchEvent(new Event('change'));
      const partial = $('#pairRepairConfirm').disabled;
      choose('body', 'Verdana');
      $('#pairRepairConfirm').click();
      const ready = await h.until(() => !$('#pairRepairDialog').open && !$('#pairApply').disabled, 2000);
      $('#pairApply').click();
      return { filtered, disabled, cancelled, repaired, partial, ready, applied: $('[data-pair-style=head]').value === pair.ids.head &&
        $('[data-pair-style=body]').value === alt && $('#pairLeading').value === '1.8' && $('#pairPaper').classList.contains('dark') };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'eksik stiller');
      const { pair, missing, both, alt } = ctx.vars;
      t.ok(a.filtered && a.disabled && a.cancelled, 'yalnız eksikler, onay öncesi değişiklik yok');
      t.ok(a.repaired && a.partial && a.ready && a.applied, 'iki alan seçilmeden kayıt yok, yeni çift uygulanabilir');
      t.equal(JSON.stringify(read(ctx).slice(0, 3)), JSON.stringify([pair, { ...missing, ids: { ...missing.ids, head: alt } },
        { ...both, ids: { head: pair.ids.head, body: alt } }]), 'ad, sıra, geçerli stiller ve tasarım korunur');
    }
  },
  {
    name: 'çift galerisi: yalnız kayıp stiller gerçek fontlarla değişebilir',
    prepare,
    steps: [{ js: async ({ pair, missing, both, alt }, h) => {
      await h.booted();
      const fix = (p, ids) => window.api.pairings('repair', { previous: p.name, ids, size: {}, text: 'Gizli' });
      const bad = [await fix(pair, { head: alt }), await fix(missing, { head: alt, body: alt }),
        await fix(missing, { head: 'l:bilinmeyen' }), await fix(both, { head: alt }), await fix(both, null)];
      const good = await fix(missing, { head: alt });
      const stale = await fix(missing, { head: pair.ids.head });
      return { rejected: bad.every(x => x.error) && !!stale.error, saved: good.items?.length === 200 && good.name === missing.name };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'ana süreç');
      t.ok(a.rejected && a.saved, 'yarım, geçersiz ve eski istekler reddedilir');
      const { missing, alt } = ctx.vars;
      t.equal(JSON.stringify(read(ctx)[1]), JSON.stringify({ ...missing, ids: { ...missing.ids, head: alt } }), 'yalnız eksik alan değişir');
    }
  },
  {
    name: 'çift galerisi: yazma başarısızsa önceki kayıt ve değişim seçenekleri korunur',
    prepare(ctx) {
      const vars = prepare(ctx);
      fs.mkdirSync(file(ctx) + '.tmp');
      return vars;
    },
    steps: [{ js: async ({ missing, alt }, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      $('#pairBrowse').click();
      $('#pairCards [data-action=repair]').click();
      const sel = $('[data-repair-family=head]');
      sel.value = 'local|Verdana';
      sel.dispatchEvent(new Event('change'));
      $('#pairRepairConfirm').click();
      const failed = await h.until(() => $('#pairRepairError').innerText.includes('kaydedilemedi'), 2000);
      const kept = (await window.api.pairings()).items[1].ids.head === missing.ids.head;
      return { failed, kept, retry: !sel.disabled && $('[data-repair-style=head]').value === alt && !$('#pairRepairConfirm').disabled };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'yazma sorunu');
      t.ok(a.failed && a.kept && a.retry, 'önceki kayıt geri geldi, tekrar denenebilir');
      t.equal(JSON.stringify(read(ctx)[1]), JSON.stringify(ctx.vars.missing), 'diskteki çift değişmedi');
    }
  },
  {
    name: 'çift galerisi: küçük pencerede son kartın düğmeleri görünür, uzaktaki font yüklenmez',
    prepare(ctx) {
      const { pair } = prepare(ctx, true);
      const items = read(ctx);
      items[0] = { ...pair, name: 'W'.repeat(64), ids: { head: 'g:Test:regular', body: pair.ids.body } };
      fs.writeFileSync(file(ctx), JSON.stringify(items));
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const { S } = await import('./state.js');
      const { faceState } = await import('./fontload.js');
      const $ = s => document.querySelector(s);
      const remote = { source: 'google', id: 'g:Test:regular', family: 'Test', style: 'Regular', weight: 400 };
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      // Sahte yüz yalnızca galeriye görünsün. Ana font listesinin arka
      // planda kendi önizlemelerini yüklemesi bu denemeye karışmasın.
      S.byId.set(remote.id, remote);
      $('#pairBrowse').click();
      const gallery = $('#pairGallery'), cards = $('#pairCards');
      gallery.style.cssText = 'width:540px;max-height:450px';
      const bottom = $('#pairCards article:last-child [data-action=apply]');
      cards.scrollTop = cards.scrollHeight;
      const visible = bottom.getBoundingClientRect().bottom <= cards.getBoundingClientRect().bottom &&
        bottom.getBoundingClientRect().top >= cards.getBoundingClientRect().top;
      const fitted = [...cards.children].every(c => c.scrollHeight <= c.clientHeight && c.scrollWidth <= c.clientWidth);
      const state = faceState(remote), label = $('[data-mini=head]').innerText;
      $('#pairMissingOnly').click();
      $('#pairCards [data-action=repair]').click();
      const localized = $('#pairRepairTitle').innerText.includes('Replace missing fonts');
      return { visible, fitted, state, label, localized };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'küçük pencere');
      t.ok(a.visible && a.fitted, 'kartlar kesilmeden kaydırılabilir');
      t.equal(a.state, 'idle', 'uzak font yüklenmedi');
      t.ok(a.label?.includes('Google Fonts') && a.localized, 'uzak font ve değişim uyarısı İngilizce');
    }
  },
  {
    name: 'çift galerisi: açık pencerede kitaplık değişirse geçersiz seçim kaydedilmez',
    prepare,
    steps: [{ js: async ({ alt, missing }, h) => {
      await h.booted();
      const pages = await import('./pages.js');
      const { S, replaceFonts } = await import('./state.js');
      const $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      if (!$('#pairBrowse')) throw Error('Galeri düğmesi yok');
      $('#pairBrowse').click();
      $('#pairCards [data-action=repair]').click();
      const sel = $('[data-repair-family=head]');
      sel.value = 'local|Verdana';
      sel.dispatchEvent(new Event('change'));
      replaceFonts(S.fonts.filter(f => f.id !== alt));
      pages.onLibraryChange();
      $('#pairRepairConfirm').click();
      const warning = await h.until(() => $('#pairRepairDialog').open && $('#pairRepairError').innerText.length, 1500);
      const unchanged = (await window.api.pairings()).items[1].ids.head === missing.ids.head;
      replaceFonts([]);
      pages.onLibraryChange();
      return { warning, unchanged, closed: !document.querySelector('dialog[open]') && $('#pairPage').hidden };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'canlı tarama');
      t.ok(a.warning && a.unchanged && a.closed, 'geçersiz seçim engellenir, boş kitaplıkta pencereler kapanır');
    }
  }
];
