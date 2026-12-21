// 1.5.0 aile adını düzeltme: kayıt, eski sürümlerle uyum, senkron ve arayüz.
// Düzeltmeler yalnızca Swashly'de görünür; font dosyalarına dokunulmaz.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');

const legacy = require('./legacy/sanitize-1.4.0');
const LEGACY_DEFAULTS = {
  providers: { google: true },
  settings: { theme: 'system', previewText: '', size: 42, view: 'list', align: 'left', invert: false, color: '', bg: '', sort: 'az', sidebar: true, syncFolder: '', watchFolder: '', autoActivate: true, checkUpdates: true, lastVersion: '', sectionsClosed: {}, lang: 'auto', tray: true, trayHintShown: false, lineHeight: 1.25, deactivateOnQuit: false }
};
const oldVersionRoundtrip = raw => JSON.parse(JSON.stringify(legacy.libraryState(JSON.parse(JSON.stringify(raw)), LEGACY_DEFAULTS)));
const readLib = ctx => JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8'));
const readExtra = ctx => { try { return JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library-extra.json'), 'utf8')); } catch { return null; } };

// Sayfa içi yardımcılar: açılışı bekleme, liste satırları, menüler ve iletişim kutusundaki ad.
const PAGE = `const until = async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, 100)); } return false; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await until(() => document.getElementById('loading').hidden, 90000);
  const st = await import('./state.js');
  const rows = () => [...document.querySelectorAll('#list .row .fam')].map(e => e.textContent).sort();
  const menu = () => [...document.querySelectorAll('#menu .mi')].map(b => b.textContent.trim().replace(/›$/, ''));
  const mi = text => [...document.querySelectorAll('#menu .mi')].find(b => b.textContent.trim().replace(/›$/, '') === text);
  const rowMenu = name => [...document.querySelectorAll('#list .row')].find(r => r.querySelector('.fam').textContent === name).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 400, clientY: 200 }));
  const setName = v => { const el = document.getElementById('ffName'); el.value = v; el.dispatchEvent(new Event('input')); };`;

module.exports = [
  {
    // Saf işlevler Node'da denetlenir; uygulama yalnızca açılıp kapanır.
    name: 'aile adı verisi: temizleme, birleştirme ve eski sürüm',
    timeout: 60,
    steps: [],
    check(r, t) {
      const san = require('../src/sanitize');
      const org = require('../src/organize');
      const now = Date.now();

      // 1) Temizleme: yanlış türler, denetim ve yön karakterleri, uzunluk, zaman, tehlikeli anahtarlar.
      t.equal(JSON.stringify(san.fixes('abc')), '{}', 'nesne olmayan değer boş');
      t.equal(JSON.stringify(san.fixes([1, 2])), '{}', 'dizi boş');
      const raw = JSON.parse(JSON.stringify({
        'p:A': { f: 'Yeni\u202E Aile\u0007', s: 'Light Italic', t: 5 },
        'p:B': { f: 'x'.repeat(300), t: 6 },
        'p:C': { f: 'Zamansız' },
        'p:D': { f: 'Metin zaman', t: '7' },
        'p:E': { f: 'Gelecek', t: 1e15 },
        'p:F': { f: '', s: 5, t: 8 },
        'p:G': 'nesne değil',
        PROTO: { f: 'Kirletme', t: 9 },
        constructor: { f: 'Kurucu', t: 9 },
        ['p:' + 'k'.repeat(2000)]: { f: 'Uzun anahtar', t: 9 }
      }).replace('"PROTO"', '"__proto__"'));
      const fx = san.fixes(raw);
      t.equal(fx['p:A'] && fx['p:A'].f, 'Yeni Aile', 'denetim ve yön karakterleri atıldı');
      t.equal(fx['p:A'] && fx['p:A'].s, 'Light Italic', 'stil adı korundu');
      t.equal(fx['p:B'] && fx['p:B'].f.length, 120, 'ad 120 karakterde kesildi');
      t.ok(!fx['p:C'] && !fx['p:D'], 'zamanı olmayan ya da sayı olmayan kayıt atıldı');
      t.ok(fx['p:E'] && fx['p:E'].t <= now + 86400000 + 60000, 'uzak gelecekteki zaman sınırlandı');
      t.equal(JSON.stringify(fx['p:F']), '{"t":8}', 'adı ve stili geçersiz kayıt "özgün ada döndür" işareti oldu');
      t.ok(!fx['p:G'], 'nesne olmayan kayıt atıldı');
      t.ok(!Object.keys(fx).some(k => k === '__proto__' || k === 'constructor' || k.length > 1024), 'tehlikeli ve çok uzun anahtarlar atıldı');
      t.ok(({}).f === undefined, 'prototip kirletilmedi');
      const many = {};
      for (let i = 0; i < 25000; i++) many['p:' + i] = { f: 'A' + i, t: 1 };
      t.equal(Object.keys(san.fixes(many)).length, 20000, 'en fazla 20.000 düzeltme');

      // 2) Birleştirme: zamanı yeni olan kazanır; silme işareti de bir kayıttır.
      const local = { a: { f: 'X', t: 5 }, b: { f: 'Y', t: 9 }, d: { t: 4 } };
      const m = org.mergeFixes(local, { a: { f: 'Z', t: 7 }, b: { t: 3 }, c: { t: 4 }, d: { f: 'Geri', t: 2 } });
      t.equal(JSON.stringify(m.fixes.a), '{"f":"Z","t":7}', 'yeni tarihli düzeltme kazandı');
      t.equal(JSON.stringify(m.fixes.b), '{"f":"Y","t":9}', 'eski tarihli "özgün ada döndür" yeni düzeltmeyi silmedi');
      t.equal(JSON.stringify(m.fixes.c), '{"t":4}', 'başka bilgisayardaki "özgün ada döndür" işareti alındı');
      t.equal(JSON.stringify(m.fixes.d), '{"t":4}', 'eski tarihli düzeltme yerel "özgün ada döndür"ü geri getirmedi');
      t.ok(m.changed, 'değişiklik bildirildi');
      t.equal(JSON.stringify(local.a), '{"f":"X","t":5}', 'yerel nesne yerinde değiştirilmedi');
      t.ok(!org.mergeFixes(m.fixes, m.fixes).changed, 'aynı veriyi yeniden almak değişiklik saymaz');
      const tieA = org.mergeFixes({ k: { f: 'Bir', t: 5 } }, { k: { f: 'İki', t: 5 } }).fixes.k.f;
      const tieB = org.mergeFixes({ k: { f: 'İki', t: 5 } }, { k: { f: 'Bir', t: 5 } }).fixes.k.f;
      t.equal(tieA, tieB, 'aynı zamanlı iki düzeltmede iki bilgisayar aynı sonuca varır');
      const full = {};
      for (let i = 0; i < 19999; i++) full['p:' + i] = { t: 1 };
      t.equal(Object.keys(org.mergeFixes(full, { x1: { t: 2 }, x2: { t: 2 }, x3: { t: 2 } }).fixes).length, 20000, 'birleşince de en fazla 20.000');

      // 3) Eski sürüm library.json'u açıp kaydetse de düzeltmeler yan dosyadan geri gelir.
      const D = { providers: { google: true }, settings: LEGACY_DEFAULTS.settings };
      const fixes = { 'p:Ara-Light': { f: 'Ara', s: 'Light', t: 50 }, 'p:Eski': { t: 60 } };
      const mem = { collections: [], fixes };
      const disk = JSON.parse(JSON.stringify(org.toDisk(mem)));
      const side = JSON.parse(JSON.stringify(org.sideOf(mem)));
      t.equal(JSON.stringify(disk.fixes), JSON.stringify(fixes), 'library.json\'da düzeltmeler var');
      t.equal(JSON.stringify(side.fixes), JSON.stringify(fixes), 'yan dosyada düzeltmeler var');
      const load = (rawLib, sideRaw) => org.load(san.libraryState(rawLib, D), rawLib, org.parseSide(sideRaw));
      t.equal(JSON.stringify(load(disk, side).fixes), JSON.stringify(fixes), '1.5.0 kendi dosyasını okuyor');
      const old = oldVersionRoundtrip(disk);
      t.ok(!('fixes' in old), 'eski sürüm düzeltmeleri sildi (beklenen)');
      t.equal(JSON.stringify(load(old, side).fixes), JSON.stringify(fixes), 'eski sürüm kaydettikten sonra düzeltmeler yan dosyadan geri geldi');
      t.equal(JSON.stringify(load({ ...disk, fixes: {} }, side).fixes), '{}', 'library.json\'da düzeltme alanı varsa (boş da olsa) o geçerli');
      t.equal(JSON.stringify(load(old, null).fixes), '{}', 'yan dosya yoksa düzeltme yok, açılış bozulmaz');
      t.equal(JSON.stringify(load(old, { version: 1, collections: {}, fixes: 'bozuk' }).fixes), '{}', 'bozuk yan dosya yok sayıldı');
    }
  },
  {
    name: 'aile adı verisi: kayıt, eski sürüm ve senkron',
    timeout: 90,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      const files = uniqueFonts(dir, 3, 'Vf');
      const key = i => 'p:' + files[i].psName;
      const sync = path.join(ctx.dir, 'sync');
      fs.mkdirSync(sync, { recursive: true });
      // Öbür bilgisayar: Vf002 yeniden adlandırılmış, Vf003 özgün adına döndürülmüş (daha yeni tarihli).
      fs.writeFileSync(path.join(sync, 'swashly-sync.json'), JSON.stringify({ version: 1, updated: 1, collections: [], favorites: [], tags: {},
        fixes: { [key(1)]: { f: 'Yeni Aile', t: 5000 }, [key(2)]: { t: 9000 }, bad: 'x' } }));
      // Bu bilgisayarda kitaplığı en son eski sürüm kaydetmiş: düzeltmeler yalnızca yan dosyada.
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], settings: { syncFolder: sync } });
      fs.writeFileSync(path.join(ctx.userData, 'library-extra.json'), JSON.stringify({ version: 1, collections: {},
        fixes: { [key(0)]: { f: 'Kurtarılan', t: 100 }, [key(2)]: { f: 'Silinecek', t: 8000 } } }));
      return { sync, keys: files.map((f, i) => key(i)) };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const first = (await window.api.init()).state.fixes;
          const next = { ...first, [v.keys[0]]: { f: 'Kurtarılan 2', s: 'Bold', t: Date.now() }, zarar: { f: { x: 1 }, t: 'y' } };
          await window.api.set('fixes', next);
          const r = await window.api.syncNow();
          const second = (await window.api.init()).state.fixes;
          return { first, second, error: r && r.error || null };
        }
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'düzeltmeler');
      const k = ctx.vars.keys;
      const first = o.first || {}, second = o.second || {};
      t.equal(first[k[0]] && first[k[0]].f, 'Kurtarılan', 'eski sürümün sildiği düzeltme yan dosyadan geri geldi');
      t.equal(first[k[1]] && first[k[1]].f, 'Yeni Aile', 'öbür bilgisayarın düzeltmesi senkronla geldi');
      t.equal(JSON.stringify(first[k[2]]), '{"t":9000}', 'öbür bilgisayardaki daha yeni "özgün ada döndür" uygulandı');
      t.ok(!('bad' in first), 'bozuk senkron kaydı atıldı');
      t.equal(o.error, null, 'Şimdi eşitle hatasız');
      t.ok(second[k[0]] && second[k[0]].f === 'Kurtarılan 2' && second[k[0]].s === 'Bold', 'arayüzden gelen düzeltme kaydedildi');
      t.ok(!('zarar' in second), 'arayüzden gelen bozuk kayıt atıldı');
      const lib = readLib(ctx);
      t.ok(lib.fixes && lib.fixes[k[0]] && lib.fixes[k[0]].f === 'Kurtarılan 2', 'library.json\'a yazıldı');
      const extra = readExtra(ctx);
      t.ok(extra && extra.fixes && extra.fixes[k[0]] && extra.fixes[k[0]].f === 'Kurtarılan 2', 'yan dosyaya yazıldı');
      const sync = JSON.parse(fs.readFileSync(path.join(ctx.vars.sync, 'swashly-sync.json'), 'utf8'));
      t.ok(sync.fixes && sync.fixes[k[0]] && sync.fixes[k[0]].f === 'Kurtarılan 2' && JSON.stringify(sync.fixes[k[2]]) === '{"t":9000}', 'senkron dosyasına düzeltmeler ve "özgün ada döndür" işaretleri yazıldı');
      t.equal(JSON.stringify(oldVersionRoundtrip(lib).folders.map(f => f.path)), JSON.stringify(lib.folders.map(f => f.path)), 'eski sürüm yeni library.json\'u sorunsuz açıyor');
    }
  },
  {
    name: 'aile adı: yeniden adlandırma, arama, bilgi, CSS, etiketler ve özgün ada dönüş',
    timeout: 120,
    prepare(ctx) {
      const crypto = require('crypto');
      const dir = path.join(ctx.dir, 'fonts');
      const files = uniqueFonts(dir, 2, 'Vg');
      const ids = files.map(f => 'l:' + f.file + '#0');
      const hash = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
      fs.writeFileSync(path.join(ctx.dir, 'eski.css'), ".logo { font-family: 'Vg001'; }");
      fs.writeFileSync(path.join(ctx.dir, 'yeni.css'), ".logo { font-family: 'Kurumsal Sans'; }");
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], tags: { 'local|Vg001': ['imza'] }, favorites: [ids[0]], collections: [{ id: 'c1', name: 'K', fonts: [ids[0]] }] });
      return { ids, file: files[0].file, sum: hash(files[0].file), mtime: fs.statSync(files[0].file).mtimeMs, docOld: path.join(ctx.dir, 'eski.css'), docNew: path.join(ctx.dir, 'yeni.css') };
    },
    steps: [
      { js: async v => { window.__v = v; return true; } },
      {
        js: `(async () => {
          ${PAGE}
          const v = window.__v;
          const out = {};
          rowMenu('Vg001');
          await sleep(100);
          out.menu = menu();
          mi('Aile adını düzelt…').click();
          await until(() => document.getElementById('ffName'), 5000);
          out.start = document.getElementById('ffName').value;
          out.options = [...document.querySelectorAll('#ffList option')].map(o => o.value);
          out.lead = document.querySelector('#modal .lead') ? document.querySelector('#modal .lead').textContent : '';
          setName('Kurumsal Sans');
          out.joinHidden = document.getElementById('ffJoin').hidden;
          document.getElementById('ffOk').click();
          await until(() => rows().includes('Kurumsal Sans'), 5000);
          out.rows = rows();
          out.tagsNew = st.tagsOf('local|Kurumsal Sans');
          out.tagsOld = st.S.st.tags['local|Vg001'] || null;
          out.fav = st.S.st.favorites.includes(v.ids[0]);
          out.col = st.S.st.collections[0].fonts.includes(v.ids[0]);
          out.colCount = +[...document.querySelectorAll('#collectionsNav .side-item')][0].querySelector('.count').textContent;
          const search = async q => { const el = document.getElementById('search'); el.value = q; el.dispatchEvent(new Event('input')); await sleep(250); return rows(); };
          out.byOld = await search('vg001');
          out.byNew = await search('kurumsal');
          await search('');
          // Belgeden otomatik etkinleştirme özgün adı kullanır.
          const a = await window.api.autoPaths([v.docOld]);
          const b = await window.api.autoPaths([v.docNew]);
          out.autoOld = a.ids;
          out.autoNew = b.ids;
          if (a.ids.length) await window.api.activate(a.ids, false);
          // Ayrıntı: Bilgi ve CSS sekmeleri özgün adı gösterir.
          [...document.querySelectorAll('#list .row')].find(r => r.querySelector('.fam').textContent === 'Kurumsal Sans').querySelector('.fam').click();
          await until(() => document.querySelector('#dHead h1'), 5000);
          out.head = document.querySelector('#dHead h1').textContent;
          [...document.querySelectorAll('.tab')].find(b => b.dataset.tab === 'info').click();
          await until(() => document.querySelector('#dBody .info-grid'), 5000);
          out.info = document.querySelector('#dBody .info-grid').textContent;
          [...document.querySelectorAll('.tab')].find(b => b.dataset.tab === 'css').click();
          await sleep(100);
          out.css = [...document.querySelectorAll('#dBody pre.code')].map(p => p.textContent).join('\\n');
          document.getElementById('dBack').click();
          await sleep(200);
          // Özgün ada döndür: etiketler geri taşınır.
          rowMenu('Kurumsal Sans');
          await sleep(100);
          out.menu2 = menu();
          mi('Özgün ada döndür').click();
          await until(() => rows().includes('Vg001'), 5000);
          out.rows2 = rows();
          out.tagsBack = st.tagsOf('local|Vg001');
          out.tagsGone = st.S.st.tags['local|Kurumsal Sans'] || null;
          return out;
        })()`
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const crypto = require('crypto');
      const o = t.step(r, 1, 'arayüz');
      const v = ctx.vars;
      t.ok((o.menu || []).includes('Aile adını düzelt…'), 'yerel ailenin menüsünde "Aile adını düzelt…" var');
      t.ok(!(o.menu || []).includes('Özgün ada döndür'), 'düzeltilmemiş ailede "Özgün ada döndür" yok');
      t.equal(o.start, 'Vg001', 'kutuda şimdiki ad');
      t.ok((o.options || []).includes('Vg002') && !(o.options || []).includes('Vg001'), 'öneriler mevcut aile adları');
      t.ok(/yalnızca Swashly’de görünür/.test(o.lead || ''), 'iletişim kutusu adın yalnızca Swashly\'de değiştiğini söylüyor');
      t.ok(o.joinHidden, 'yeni ad bir aileyle eşleşmiyor: stil satırları yok');
      t.equal(JSON.stringify(o.rows), '["Kurumsal Sans","Vg002"]', 'aile yeni adıyla listede');
      t.equal(JSON.stringify(o.tagsNew), '["imza"]', 'etiket yeni aileye taşındı');
      t.equal(o.tagsOld, null, 'eski ad altındaki etiket kaydı kalktı');
      t.ok(o.fav && o.col && o.colCount === 1, 'favori ve koleksiyon etkilenmedi');
      t.equal(JSON.stringify(o.byOld), '["Kurumsal Sans"]', 'arama özgün adla da buluyor');
      t.equal(JSON.stringify(o.byNew), '["Kurumsal Sans"]', 'arama yeni adla buluyor');
      t.equal(JSON.stringify(o.autoOld), JSON.stringify([v.ids[0]]), 'belgede özgün ad geçince font otomatik etkinleşti');
      t.equal(JSON.stringify(o.autoNew), '[]', 'yalnızca Swashly\'deki ad belgeden etkinleştirmez (beklenen)');
      t.equal(o.head, 'Kurumsal Sans', 'ayrıntı sayfasında yeni ad');
      t.ok(/Özgün aile adı\s*Vg001/.test(o.info || ''), 'Bilgi sekmesi özgün adı gösteriyor (' + (o.info || '').slice(0, 120) + ')');
      t.ok(/font-family: 'Vg001'/.test(o.css || '') && !/Kurumsal Sans/.test(o.css || ''), 'CSS özgün adı kullanıyor');
      t.ok((o.menu2 || []).includes('Özgün ada döndür'), 'düzeltilmiş ailede "Özgün ada döndür" var');
      t.equal(JSON.stringify(o.rows2), '["Vg001","Vg002"]', 'özgün ad geri geldi');
      t.equal(JSON.stringify(o.tagsBack), '["imza"]', 'etiket özgün aileye geri taşındı');
      t.equal(o.tagsGone, null, 'düzeltilmiş adın etiket kaydı silindi');
      const lib = readLib(ctx);
      t.equal(JSON.stringify(Object.keys(lib.fixes[ 'p:Vg001MT'] || {})), '["t"]', 'kayıtta "özgün ada döndür" işareti');
      t.equal(crypto.createHash('sha1').update(fs.readFileSync(v.file)).digest('hex'), v.sum, 'font dosyasının içeriği değişmedi');
      t.equal(fs.statSync(v.file).mtimeMs, v.mtime, 'font dosyasının tarihi değişmedi');
    }
  },
  {
    name: 'aile adı: aileye katılma, stil önerisi, stil taşıma ve stil adı',
    timeout: 120,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 3, 'Vh');
      // Vh001 ve Vh002 başka bir bilgisayarda düzeltilmiş: "Ara Light / Italic" ve "Ara".
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], tags: { 'local|Ara Light': ['x'], 'local|Ara': ['y'] },
        fixes: { 'p:Vh001MT': { f: 'Ara Light', s: 'Italic', t: 1 }, 'p:Vh002MT': { f: 'Ara', t: 1 } } });
    },
    steps: [
      {
        js: `(async () => {
          ${PAGE}
          const out = {};
          const ff = await import('./familyfix.js');
          out.suggest = [
            ff.suggestStyle('Roboto Light', 'Italic', 'Roboto'),
            ff.suggestStyle('Roboto Light', 'Regular', 'Roboto'),
            ff.suggestStyle('Roboto Condensed Light', 'Regular', 'Roboto'),
            ff.suggestStyle('Roboto Regular', 'Regular', 'Roboto'),
            ff.suggestStyle('Arial', 'Bold', 'Roboto'),
            ff.suggestStyle('Roboto', 'Bold', 'Roboto')
          ];
          out.google = st.canFixFamily({ source: 'google' });
          out.start = rows();
          // Ara Light, "ara" yazılınca Ara ailesine katılır; stil adı önerilir.
          rowMenu('Ara Light');
          await sleep(100);
          mi('Aile adını düzelt…').click();
          await until(() => document.getElementById('ffName'), 5000);
          setName('ara');
          out.joinShown = !document.getElementById('ffJoin').hidden;
          out.joinText = document.getElementById('ffJoin').textContent;
          out.proposed = [...document.querySelectorAll('#ffJoin input')].map(i => i.value);
          document.getElementById('ffOk').click();
          await until(() => !rows().includes('Ara Light'), 5000);
          out.rows = rows();
          out.styles = st.S.famByKey.get('local|Ara').styles.map(s => s.style).sort();
          out.tags = [...st.tagsOf('local|Ara')].sort();
          out.oldTags = st.S.st.tags['local|Ara Light'] || null;
          // Vh003'ün tek stili "Başka aileye taşı…" ile Ara'ya, adı "Black" olarak.
          [...document.querySelectorAll('#list .row')].find(r => r.querySelector('.fam').textContent === 'Vh003').querySelector('.fam').click();
          await until(() => document.querySelector('#dBody .style-row'), 5000);
          const styleMenu = name => { const row = [...document.querySelectorAll('#dBody .style-row')].find(r => r.querySelector('.meta span:nth-child(2)').textContent === name); row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 200 })); };
          styleMenu('Regular');
          await sleep(100);
          out.styleMenu = menu();
          mi('Başka aileye taşı…').click();
          await until(() => document.getElementById('ffName'), 5000);
          setName('Ara');
          const input = document.querySelector('#ffJoin input');
          out.moveProposed = input ? input.value : null;
          if (input) input.value = 'Black';
          document.getElementById('ffOk').click();
          await until(() => !rows().includes('Vh003'), 5000);
          await sleep(200);
          out.head = document.querySelector('#dHead h1') ? document.querySelector('#dHead h1').textContent : null;
          out.detailStyles = [...document.querySelectorAll('#dBody .style-row .meta span:nth-child(2)')].map(e => e.textContent).sort();
          // Stil adını düzelt.
          styleMenu('Black');
          await sleep(100);
          mi('Stil adını düzelt…').click();
          await until(() => document.getElementById('pmInput'), 5000);
          document.getElementById('pmInput').value = 'Heavy';
          document.getElementById('pmOk').click();
          await sleep(300);
          out.renamed = [...document.querySelectorAll('#dBody .style-row .meta span:nth-child(2)')].map(e => e.textContent).sort();
          // Tek stil özgün adına döner: kendi ailesine geri gider, Ara açık kalır.
          styleMenu('Heavy');
          await sleep(100);
          mi('Özgün ada döndür').click();
          await until(() => rows().includes('Vh003'), 5000);
          await sleep(200);
          out.after = rows();
          out.head2 = document.querySelector('#dHead h1') ? document.querySelector('#dHead h1').textContent : null;
          out.fixes = st.S.st.fixes;
          return out;
        })()`
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'arayüz');
      t.equal(JSON.stringify(o.suggest), '["Light Italic","Light","Condensed Light","Regular","Bold","Bold"]', 'stil önerisi (' + JSON.stringify(o.suggest) + ')');
      t.equal(o.google, false, 'Google ailelerinde ad düzeltilmez');
      t.equal(JSON.stringify(o.start), '["Ara","Ara Light","Vh003"]', 'başka bilgisayardan gelen düzeltmeler açılışta uygulandı');
      t.ok(o.joinShown && /“Ara”/.test(o.joinText || ''), 'mevcut aileyle eşleşince katılma bildiriliyor (büyük/küçük harf fark etmez)');
      t.equal(JSON.stringify(o.proposed), '["Light Italic"]', 'katılırken stil adı önerildi');
      t.equal(JSON.stringify(o.rows), '["Ara","Vh003"]', 'Ara Light, Ara\'ya katıldı');
      t.equal(JSON.stringify(o.styles), '["Light Italic","Regular"]', 'Ara\'nın stilleri');
      t.equal(JSON.stringify(o.tags), '["x","y"]', 'iki ailenin etiketleri birleşti');
      t.equal(o.oldTags, null, 'katılan ailenin etiket kaydı kalktı');
      t.ok((o.styleMenu || []).includes('Başka aileye taşı…') && (o.styleMenu || []).includes('Stil adını düzelt…'), 'stil menüsünde taşıma ve stil adı');
      t.equal(o.moveProposed, 'Regular', 'ilgisiz aileden gelen stilin adı korunarak önerildi');
      t.equal(o.head, 'Ara', 'ailesi boşalınca ayrıntı sayfası hedef aileye geçti');
      t.equal(JSON.stringify(o.detailStyles), '["Black","Light Italic","Regular"]', 'taşınan stil yeni adıyla Ara\'da');
      t.equal(JSON.stringify(o.renamed), '["Heavy","Light Italic","Regular"]', 'stil adı düzeltildi');
      t.equal(JSON.stringify(o.after), '["Ara","Vh003"]', 'özgün ada dönen stil kendi ailesine döndü');
      t.equal(o.head2, 'Ara', 'ayrıntı sayfası Ara\'da kaldı');
      const fx = o.fixes || {};
      t.ok(fx['p:Vh001MT'] && fx['p:Vh001MT'].f === 'Ara' && fx['p:Vh001MT'].s === 'Light Italic', 'katılan stilin düzeltmesi kayıtlı');
      t.equal(JSON.stringify(Object.keys(fx['p:Vh003MT'] || {})), '["t"]', 'özgün ada dönüş işareti kayıtlı');
      const lib = readLib(ctx);
      t.ok(lib.fixes['p:Vh001MT'] && lib.fixes['p:Vh001MT'].f === 'Ara', 'library.json\'a yazıldı');
    }
  }
];
