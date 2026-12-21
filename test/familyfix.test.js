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
  }
];
