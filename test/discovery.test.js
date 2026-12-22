// 1.6.0 • Yerel ölçüler, benzer aileler ve iki fontlu metin denemesi.
const fs = require('fs');
const path = require('path');
const scanner = require('../src/scanner');

const system = name => path.join(process.env.WINDIR, 'Fonts', name);
function prepare(ctx, en = false) {
  const folder = { id: 'local', path: path.join(ctx.dir, 'fonts') };
  fs.mkdirSync(folder.path);
  for (const f of ['arial.ttf', 'arialbd.ttf', 'times.ttf', 'georgia.ttf', 'consola.ttf']) {
    fs.copyFileSync(system(f), path.join(folder.path, f));
  }
  ctx.writeLibrary({ folders: [folder], settings: { lang: en ? 'en' : 'tr' } });
  return { folder };
}

module.exports = [
  {
    name: 'keşif: ölçü birimleri, eksik harf ve çok yüzlü dosya',
    steps: [],
    check(r, t) {
      const { measure } = require('../src/metrics');
      const fake = em => ({
        unitsPerEm: em, xHeight: 0,
        hasGlyphForCodePoint: n => n !== 72,
        glyphForCodePoint: () => ({ advanceWidth: em * .4, bbox: { maxY: em * .45 } })
      });
      for (const em of [1000, 2048]) {
        const m = measure(fake(em));
        t.equal(m.x, 45, 'x çizimi'); t.equal(m.w, 40, 'genişlik'); t.equal(m.c, null, 'H yok');
      }
      t.equal(measure(fake(0)).w, null, 'geçersiz birim');
      const f = fake(1000);
      f.hasGlyphForCodePoint = n => n !== 97;
      t.equal(measure(f).w, null, 'eksik alfabe');
      const a = scanner.parseFile(system('arial.ttf'), 'x')[0].metrics;
      t.ok(a.x > 45 && a.x < 60 && a.w > 40 && a.w < 55 && a.c >= 1, 'gerçek ölçüler');
      if (fs.existsSync(system('cambria.ttc'))) {
        const faces = scanner.parseFile(system('cambria.ttc'), 'x');
        t.ok(faces.length > 1 && faces.every((v, i) => v.index === i && v.metrics?.x > 0), 'her yüz ayrı');
      }
    }
  },
  {
    name: 'keşif: eski tarama korunur ve ölçüler arka planda tamamlanır',
    async prepare(ctx) {
      const { folder } = prepare(ctx);
      const cache = {};
      await scanner.scanFolder(folder, cache);
      for (const entry of Object.values(cache)) {
        delete entry.metricVersion;
        for (const f of entry.faces) { delete f.metrics; f.designer = 'Eski kayıt'; }
      }
      fs.writeFileSync(path.join(ctx.userData, 'scan-cache.json'), JSON.stringify(cache));
      return { folder };
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      await h.until(() => S.fonts.every(f => f.metrics), 3500);
      return { names: S.fonts.map(f => f.designer), measured: S.fonts.filter(f => f.metrics?.x > 0).length };
    } }, { wait: 200 }],
    async check(r, t, ctx) {
      const a = t.step(r, 0, 'ölçü');
      t.equal(a.measured, 5, 'arka planda ölçüldü');
      t.ok(a.names?.every(n => n === 'Eski kayıt'), 'eski kayıt korundu');
      const cache = JSON.parse(fs.readFileSync(path.join(ctx.userData, 'scan-cache.json')));
      const files = Object.keys(cache);
      t.ok(files.every(k => cache[k].metricVersion && cache[k].faces[0].metrics?.w > 0), 'önbelleğe yazıldı');
      const folder = ctx.vars.folder;
      cache[files[0]].metricVersion = -1;
      cache[files[1]].s++;
      cache[files[2]].m++;
      const rows = await scanner.scanFolder(folder, cache);
      t.equal(rows.find(f => f.path === files[0]).metrics, undefined, 'eski ölçüm sürümü atıldı');
      t.equal(rows.filter(f => f.designer !== 'Eski kayıt').length, 2, 'boyut ya da tarih değişince yeniden okundu');
    }
  },
  {
    name: 'keşif: yerel süzgeçler, arama, etiket ve koleksiyon',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, visibleFamilies, newCollection } = await import('./state.js');
      const $ = s => document.querySelector(s);
      $('#superBtn').click();
      const set = (k, v) => {
        const el = $('#superPanel [data-measure="' + k + '"]');
        el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const names = () => visibleFamilies().map(x => x.fam.family).join(',');
      const a = S.famByKey.get('local|Arial');
      const before = names();
      set('x0', a.rep.metrics.x); set('x1', a.rep.metrics.x);
      const exact = names();
      S.query = 'arial';
      S.view = { type: 'folder', id: 'local' };
      const folder = names();
      S.query = ''; S.st.tags[a.key] = ['Afiş']; S.view = { type: 'tag', tag: 'Afiş' };
      const tag = names();
      newCollection('Logo', [a.rep.id]); S.view = { type: 'collection', id: S.st.collections[0].id };
      const collection = names();
      S.view = { type: 'all' };
      a.rep.metrics.x = null;
      const unknown = names();
      $('#spReset').click();
      const reset = names();
      set('c0', 1.6); set('w1', 52);
      const serif = names();
      return { before, exact, folder, tag, collection, unknown, reset, serif };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'süzgeç');
      for (const k of ['exact', 'folder', 'tag', 'collection']) t.equal(a[k], 'Arial', k);
      t.equal(a.unknown, '', 'eksik ölçü sıfır sayılmaz');
      t.equal(a.reset, a.before, 'sıfırlayınca hepsi döner');
      t.equal(a.serif, 'Georgia,Times New Roman', 'birlikte daraltma');
    }
  },
  {
    name: 'keşif: benzerlerde eksik ölçü, kopya, eşit puan ve düzeltilmiş aile',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, fixFamily } = await import('./state.js');
      const { similar } = await import('./discovery.js');
      const src = S.famByKey.get('local|Arial');
      const make = (family, psName, metrics) => ({ family, key: 'local|' + family, source: 'local', rep: { ...src.rep, id: family, psName, metrics } });
      const m = src.rep.metrics;
      const candidates = [src, make('Aynı', src.rep.psName, m), make('Eksik', 'Z', { x: 45 }),
        make('Beta', 'B', m), make('Alfa', 'A', m), make('İki', 'I', { x: m.x, c: m.c })];
      const rank = () => similar(src.rep, candidates).map(x => x.family).join(',');
      const first = rank(); candidates.reverse();
      const reverse = rank();
      fixFamily(S.famByKey.get('local|Georgia'), 'Yeni ad');
      const live = similar(src.rep, S.families).map(x => x.family);
      return { first, reverse, live };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'sıra');
      t.equal(a.first, 'Alfa,Beta,İki', 'kaynak ve kopyaları dışarıda');
      t.equal(a.reverse, a.first, 'sıralama kararlı');
      t.ok(a.live?.includes('Yeni ad') && !a.live.includes('Georgia'), 'düzeltilen aile');
    }
  },
  {
    name: 'keşif: başlık ve gövde, öneri, stil, metin ve geri dönüş',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, replaceFonts } = await import('./state.js');
      const $ = s => document.querySelector(s);
      const click = key => $('.row[data-key="local|' + key + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
      const set = (s, value, event = 'change') => {
        $(s).value = value; $(s).dispatchEvent(new Event(event, { bubbles: true }));
      };
      const head = '[data-pair-family="head"]', body = '[data-pair-family="body"]';
      click('Arial'); click('Georgia'); $('[data-b="pair"]').click();
      const start = [$(head).value, $(body).value];
      const style = $('[data-pair-style="head"]');
      set('[data-pair-style="head"]', style.options[1].value);
      const chosen = style.value;
      const text = $('[data-pair-text="head"]');
      text.textContent = '<Şehir> + Işık'; text.dispatchEvent(new Event('input', { bubbles: true }));
      set('[data-pair-size="head"]', 66, 'input'); set('#pairLeading', 1.8, 'input');
      $('#pairTheme').click();
      const dark = $('#pairPaper').classList.contains('dark');
      $('#pairSwap').click();
      const swapped = [$(head).value, $(body).value, $('[data-pair-style="body"]').value === chosen];
      $('#pairSwap').click();
      set('#pairTarget', 'body');
      const pick = $('[data-suggest]').dataset.suggest;
      $('[data-suggest]').click();
      const changed = $(body).value === pick && $(head).value === start[0] && $('[data-pair-style="head"]').value === chosen;
      const intact = $('[data-pair-text="head"]').textContent === '<Şehir> + Işık' && $('[data-pair-text="head"]').style.fontSize === '66px' &&
        $('[data-pair-text="body"]').style.lineHeight === '1.8';
      set(head, 'local|Consolas'); set(head, 'local|Georgia');
      const { ensureFace } = await import('./fontload.js');
      const loaded = await ensureFace(S.famByKey.get('local|Georgia').rep);
      await h.sleep(100);
      const stable = loaded.status === 'ready' && $('[data-pair-text="head"]').style.fontFamily.includes(loaded.alias);
      $('#pairReset').click();
      const reset = $(head).value === start[0] && $(body).value === start[1] && !$('#pairPaper').classList.contains('dark') &&
        !$('[data-pair-text="head"]').textContent.includes('Şehir>');
      const pages = await import('./pages.js');
      replaceFonts(S.fonts.filter(f => f.family !== 'Arial')); pages.onLibraryChange();
      const stale = !!$('#pairPage option[value="local|Arial"]') || !!$('[data-suggest="local|Arial"]');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return { start, swapped, dark, changed, intact, stable, reset, stale, closed: !pages.isOpen(), active: S.activeSet.size };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'eşleştirme');
      t.equal(a.start?.join(), 'local|Arial,local|Georgia', 'seçim sırası');
      t.equal(a.swapped?.join(), 'local|Georgia,local|Arial,true', 'stillerle yer değiştir');
      for (const k of ['dark', 'changed', 'intact', 'stable', 'reset', 'closed']) t.ok(a[k], k);
      t.equal(a.stale, false, 'silinen aile çıkartıldı');
      t.equal(a.active, 0, 'etkinleştirme yok');
    }
  },
  ...[false, true].map(en => ({
    name: 'keşif: tek aile menüsü ve dar görünüm ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { prepare(ctx, en); return { en }; },
    steps: [{ js: async ({ en }, h) => {
      await h.booted();
      const $ = s => document.querySelector(s);
      const open = label => {
        $('.row[data-key="local|Georgia"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 100 }));
        [...document.querySelectorAll('#menu .mi')].find(x => x.textContent.trim() === label).click();
      };
      open(en ? 'Pair fonts' : 'Font eşleştir');
      const single = $('[data-pair-family="head"]').value;
      $('#pairBack').click();
      open(en ? 'Similar fonts' : 'Benzer fontlar');
      const page = $('#pairPage');
      page.style.width = '565px';
      const filter = $('#pairPage [data-measure="x0"]');
      filter.value = '100'; filter.dispatchEvent(new Event('input', { bubbles: true }));
      const empty = !$('[data-suggest]');
      $('#pairClear').click();
      return { single, empty, suggestions: document.querySelectorAll('[data-suggest]').length,
        title: $('#pairPage h1').textContent, fits: [...page.querySelectorAll('.page-body,.page-head')].every(e => e.scrollWidth <= e.clientWidth + 1) };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'menü');
      t.equal(a.single, 'local|Georgia', 'tek seçim');
      t.equal(a.title, en ? 'Font pairing' : 'Font eşleştirme', 'dil');
      t.ok(a.empty && a.suggestions === 3, 'öneri süzgecini temizle');
      t.ok(a.fits, 'dar alanda taşma yok');
    }
  })),
  {
    name: 'keşif: kaynak değişimi ve oturum boyunca düzeni koruma',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, visibleFamilies } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = s => document.querySelector(s);
      const input = (s, value) => {
        $(s).value = value;
        $(s).dispatchEvent(new Event('input', { bubbles: true }));
      };
      $('#superBtn').click();
      input('[data-r=width0]', 7);
      input('[data-s=source]', 'local');
      const local = visibleFamilies().length;
      input('#superPanel [data-measure=x0]', 47);
      input('[data-s=source]', 'google');
      const cleared = !$('#superPanel [data-measure=x0]').value;
      $('#superBtn').click();
      pages.openPair([S.famByKey.get('local|Georgia')]);
      const tr = $('#pairReference').textContent.includes('%48,');
      const body = $('[data-pair-text=body]');
      body.textContent = 'İkinci satır\nÇığ + üzümler';
      body.dispatchEvent(new Event('input', { bubbles: true }));
      $('#pairBack').click();
      pages.openPair();
      const kept = $('[data-pair-text=body]').textContent === body.textContent;
      $('#pairFilters').click();
      input('#pairLimits [data-measure=w0]', 40);
      $('#pairReset').click();
      return { local, cleared, tr, kept, closed: $('#pairLimits').hidden && $('#pairFilters').getAttribute('aria-expanded') === 'false' };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'kaynak');
      t.equal(a.local, 4, 'Google puanı yerel kaynağı gizlemedi');
      t.ok(a.cleared, 'Google seçimi yerel süzgeci kaldırdı');
      t.ok(a.tr, 'Türkçe yüzde işareti sayıdan önce');
      t.ok(a.kept, 'metin oturumda kaldı');
      t.ok(a.closed, 'sıfırlama ilk düzeni getirdi');
    }
  },
  {
    name: 'keşif: eşitleme alt klasöründeki font ölçülür ve pasif kalır',
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'Klasör'), syncFolder = path.join(dir, 'Ortak');
      const { uniqueFonts } = require('./fixtures');
      uniqueFonts(dir, 1, 'Zm');
      uniqueFonts(syncFolder, 1, 'Zp');
      ctx.writeLibrary({ folders: [{ id: 'measures', path: dir, autoActivate: true }], settings: { syncFolder } });
      fs.writeFileSync(path.join(ctx.userData, 'auto-known.json'), JSON.stringify({ measures: [] }));
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      await h.until(() => S.st.active.some(id => id.includes('Zm001')), 9000);
      await h.sleep(400);
      return { measured: S.fonts.filter(f => f.metrics?.w > 0).length,
        shared: S.st.active.some(id => id.includes('Zp001')), normal: S.st.active.some(id => id.includes('Zm001')) };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'alt klasör');
      t.equal(a.measured, 2, 'iki dosyanın da ölçüsü var');
      t.ok(a.normal, 'sıradan klasörün ayarı çalıştı');
      t.equal(a.shared, false, 'ortak klasör pasif kaldı');
    }
  },
  {
    name: 'yoğun: keşif 10.000 ailede ölçüyle arama ve sıralama',
    group: 'stress',
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, replaceFonts, visibleFamilies } = await import('./state.js');
      const { similar } = await import('./discovery.js');
      const fonts = Array.from({ length: 10000 }, (_, i) => ({
        id: 'f' + i, source: 'local', family: 'Aile ' + i, psName: 'p' + i, style: 'Regular', weight: 400,
        path: 'C:\\Test\\' + i + '.ttf', metrics: { x: 40 + i % 20, w: 49, c: 1.2 }
      }));
      replaceFonts(fonts);
      S.superOn = true; S.sf.measures.x = [45, 50]; S.query = 'aile';
      const start = performance.now(), matches = visibleFamilies().length, elapsed = performance.now() - start;
      const then = performance.now(), count = similar(fonts[0], S.families).length;
      return { matches, elapsed, count, rank: performance.now() - then };
    } }],
    check(r, t) {
      const a = t.step(r, 0, '10.000 aile');
      t.equal(a.matches, 3000, 'iki sınır dahil'); t.equal(a.count, 9999, 'kaynak hariç');
      t.ok(a.elapsed < 800 && a.rank < 800, 'arama ve sıralama süreleri');
    }
  }
];
