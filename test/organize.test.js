// 1.5.0 düzen özellikleri: klasör ağacı, alt koleksiyonlar ve eski sürümlerle uyum.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');

const readLib = ctx => JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8'));
const readExtra = ctx => { try { return JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library-extra.json'), 'utf8')); } catch { return null; } };
const legacy = require('./legacy/sanitize-1.4.0');
// 1.4.0'ın varsayılanları: eski sürüm library.json'u bunlarla okuyup aynen kaydeder.
const LEGACY_DEFAULTS = {
  providers: { google: true },
  settings: { theme: 'system', previewText: '', size: 42, view: 'list', align: 'left', invert: false, color: '', bg: '', sort: 'az', sidebar: true, syncFolder: '', watchFolder: '', autoActivate: true, checkUpdates: true, lastVersion: '', sectionsClosed: {}, lang: 'auto', tray: true, trayHintShown: false, lineHeight: 1.25, deactivateOnQuit: false }
};
// Eski sürüm açıp kapatınca: okur, bilmediği alanları atar, yazar.
const oldVersionRoundtrip = raw => JSON.parse(JSON.stringify(legacy.libraryState(JSON.parse(JSON.stringify(raw)), LEGACY_DEFAULTS)));
const fontId = file => 'l:' + file + '#0';
const tree = cols => cols.map(c => `${c.id}:${c.name}<${c.parent || '-'}`).join(' | ');

// Sayfa içi yardımcılar: kenar çubuğu öğelerini adlarıyla bulmak.
const SIDE = `{
  items: sel => [...document.querySelectorAll(sel + ' .side-item')],
  names: sel => [...document.querySelectorAll(sel + ' .side-item .name')].map(e => e.textContent),
  item: (sel, name) => [...document.querySelectorAll(sel + ' .side-item')].find(e => e.querySelector('.name').textContent === name),
  count: (sel, name) => { const e = [...document.querySelectorAll(sel + ' .side-item')].find(e => e.querySelector('.name').textContent === name); return e ? +e.querySelector('.count').textContent : -1; },
  menu: () => [...document.querySelectorAll('#menu .mi')].map(b => b.textContent.trim()),
  ctx: el => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 60, clientY: 200 }))
}`;

module.exports = [
  {
    name: 'klasör ağacı: alt klasörler, sayılar, süzme ve menü',
    timeout: 90,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), b = path.join(ctx.dir, 'B');
      uniqueFonts(a, 1, 'Ta');
      uniqueFonts(path.join(a, 'Sub1'), 1, 'Tb');
      uniqueFonts(path.join(a, 'Sub1', 'Deep'), 1, 'Tc');
      uniqueFonts(path.join(a, 'Sub2'), 1, 'Td');
      fs.mkdirSync(path.join(a, 'Bos'));
      fs.writeFileSync(path.join(a, 'Bos', 'not.txt'), 'font değil');
      uniqueFonts(b, 1, 'Te');
      ctx.writeLibrary({ folders: [{ id: 'fa', path: a }, { id: 'fb', path: b }] });
      return { a, sub1: path.join(a, 'Sub1'), file: path.join(a, 'Sub1', 'Tb001.ttf'), outside: ctx.dir, up: path.join(a, '..') };
    },
    steps: [
      {
        js: `(async () => {
          const h = { sleep: ms => new Promise(r => setTimeout(r, ms)), until: async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, 100)); } return false; } };
          await h.until(() => document.getElementById('loading').hidden, 90000);
          const s = ${SIDE};
          const st = await import('./state.js');
          const out = {};
          out.start = s.names('#foldersNav');
          out.arrowA = !!s.item('#foldersNav', 'A').querySelector('[data-tw]');
          out.arrowB = !!s.item('#foldersNav', 'B').querySelector('[data-tw]');
          out.countA = s.count('#foldersNav', 'A');
          s.item('#foldersNav', 'A').querySelector('[data-tw]').click();
          out.opened = s.names('#foldersNav');
          out.viewAfterArrow = st.S.view.type;
          out.countSub1 = s.count('#foldersNav', 'Sub1');
          out.countSub2 = s.count('#foldersNav', 'Sub2');
          out.title = s.item('#foldersNav', 'Sub1').title;
          s.item('#foldersNav', 'Sub1').click();
          await h.sleep(200);
          out.view = st.S.view;
          out.rows = [...document.querySelectorAll('#list .row .fam')].map(e => e.textContent).sort();
          out.active = s.item('#foldersNav', 'Sub1').classList.contains('active');
          s.item('#foldersNav', 'Sub1').querySelector('[data-tw]').click();
          out.deep = s.names('#foldersNav');
          out.countDeep = s.count('#foldersNav', 'Deep');
          s.ctx(s.item('#foldersNav', 'Sub1'));
          await h.sleep(100);
          out.menu = s.menu();
          const open = [...document.querySelectorAll('#menu .mi')].find(b => b.textContent.includes('Gezgin'));
          if (open) open.click();
          s.item('#foldersNav', 'Sub1').querySelector('[data-dot]').click();
          out.on = !!await h.until(() => st.S.st.active.length === 2, 10000);
          out.onIds = st.S.st.active.map(id => id.split('\\\\').pop()).sort();
          return out;
        })()`
      },
      {
        js: async v => {
          // Yalnızca kayıtlı bir kök klasörün içindeki klasörler açılır: dosya, dış klasör ve ".." reddedilir.
          await window.api.openPath(v.file);
          await window.api.openPath(v.outside);
          await window.api.openPath(v.up);
          return true;
        }
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'ağaç');
      t.equal(JSON.stringify(o.start), '["A","B"]', 'başta yalnızca kök klasörler (ağaç kapalı)');
      t.ok(o.arrowA, 'alt klasörü olan kökte açma oku var');
      t.ok(!o.arrowB, 'alt klasörü olmayan kökte ok yok');
      t.equal(o.countA, 4, 'kök klasör sayısı alt klasörleri de sayıyor');
      t.equal(JSON.stringify(o.opened), '["A","Sub1","Sub2","B"]', 'ok açılınca fontlu alt klasörler girintili görünüyor, boş klasör yok');
      t.equal(o.viewAfterArrow, 'all', 'oka tıklamak görünümü değiştirmedi');
      t.equal(o.countSub1, 2, 'Sub1 sayısı altındakilerle 2');
      t.equal(o.countSub2, 1, 'Sub2 sayısı 1');
      t.equal(o.title, ctx.vars.sub1, 'ipucunda tam yol');
      t.equal(o.view && o.view.sub, 'sub1', 'alt klasör görünümü seçildi');
      t.equal(JSON.stringify(o.rows), '["Tb001","Tc001"]', 'alt klasöre tıklayınca o klasördeki ve altındaki fontlar');
      t.ok(o.active, 'alt klasör seçili görünüyor');
      t.equal(JSON.stringify(o.deep), '["A","Sub1","Deep","Sub2","B"]', 'iç içe alt klasör açıldı');
      t.equal(o.countDeep, 1, 'Deep sayısı 1');
      const menu = (o.menu || []).join(' | ');
      t.ok(/Klasörü Gezgin’de aç/.test(menu) && /Font dosyalarını dışa aktar/.test(menu) && /Tümünü etkinleştir/.test(menu), 'alt klasör menüsü (' + menu + ')');
      t.ok(!/kitaplıktan kaldır/.test(menu) && !/otomatik/.test(menu), 'kaldırma ve otomatik etkinleştirme yalnızca kökte');
      t.ok(o.on, 'alt klasörün anahtarı iki fontu etkinleştirdi');
      t.equal(JSON.stringify(o.onIds), '["Tb001.ttf#0","Tc001.ttf#0"]', 'yalnızca Sub1 ve altındaki fontlar etkinleşti');
      const opened = ctx.log.filter(l => l.includes('[test] open-path'));
      t.equal(opened.length, 1, 'Gezgin yalnızca bir kez açıldı (' + opened.join(' | ') + ')');
      t.ok(opened[0] && opened[0].endsWith(ctx.vars.sub1), 'alt klasör Gezgin\'de açıldı');
      const open = readLib(ctx).settings.open || {};
      t.ok(open['f:fa|'] === true && open['f:fa|sub1'] === true, 'açık klasörler kaydedildi (' + Object.keys(open).join(', ') + ')');
    }
  },
  {
    name: 'klasör ağacı: canlı izleme ağaca ekler ve düşürür',
    timeout: 90,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), x = path.join(ctx.dir, 'x');
      uniqueFonts(a, 1, 'Tf');
      uniqueFonts(path.join(a, 'Sub2'), 1, 'Tg');
      uniqueFonts(path.join(x, 'Yeni'), 1, 'Th');
      ctx.writeLibrary({ folders: [{ id: 'fa', path: a }], settings: { open: { 'f:fa|': true } } });
      return { a, from: path.join(x, 'Yeni'), to: path.join(a, 'Yeni'), sub2: path.join(a, 'Sub2') };
    },
    steps: [
      {
        js: `(async () => {
          const until = async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, 100)); } return false; };
          await until(() => document.getElementById('loading').hidden, 90000);
          const s = ${SIDE};
          const names = s.names('#foldersNav');
          s.item('#foldersNav', 'Sub2').click();
          const st = await import('./state.js');
          return { names, view: st.S.view.sub };
        })()`
      },
      {
        fs: v => [{ op: 'rename', from: v.from, to: v.to }, { op: 'remove', from: v.sub2 }],
        js: `(async () => {
          const until = async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, 100)); } return false; };
          const s = ${SIDE};
          const st = await import('./state.js');
          const ok = await until(() => { const n = s.names('#foldersNav'); return n.includes('Yeni') && !n.includes('Sub2'); }, 15000);
          return { ok: !!ok, names: s.names('#foldersNav'), view: st.S.view.type, allActive: document.querySelector('#libraryNav .side-item.active .name').textContent };
        })()`
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'başlangıç');
      t.equal(JSON.stringify(a.names), '["A","Sub2"]', 'kaydedilmiş açık durum açılışta uygulandı');
      t.equal(a.view, 'sub2', 'Sub2 seçildi');
      const b = t.step(r, 1, 'değişiklik');
      t.ok(b.ok, 'taşınan klasör ağaçta göründü, fontu silinen klasör düştü (' + (b.names || []).join(', ') + ')');
      t.equal(b.view, 'all', 'seçili klasör kalmayınca görünüm Tüm fontlar\'a döndü');
      t.equal(b.allActive, 'Tüm fontlar', 'Tüm fontlar seçili görünüyor');
    }
  },
  {
    // Saf işlevler Node'da denetlenir; uygulama yalnızca açılıp kapanır.
    name: 'alt koleksiyon verisi: ağaç onarımı, disk biçimi ve eski sürüm gidiş dönüşü',
    timeout: 60,
    steps: [],
    check(r, t) {
      const org = require('../src/organize');
      const san = require('../src/sanitize');
      const D = { providers: { google: true }, settings: LEGACY_DEFAULTS.settings };
      const by = (list, id) => list.find(c => c.id === id) || {};

      // 1) Ağaç onarımı: kendine bağlantı, olmayan üst, döngü, 5'ten derin zincir.
      const L = [
        { id: 'self', name: 'Kendi', fonts: [], parent: 'self' },
        { id: 'orphan', name: 'Öksüz', fonts: [], parent: 'yok' },
        { id: 'a', name: 'A', fonts: [], parent: 'b' }, { id: 'b', name: 'B', fonts: [], parent: 'a' },
        ...[1, 2, 3, 4, 5, 6, 7].map(i => ({ id: 'd' + i, name: 'D' + i, fonts: ['f' + i], parent: i > 1 ? 'd' + (i - 1) : null }))
      ];
      org.fixTree(L);
      t.equal(by(L, 'self').parent, null, 'kendine bağlı koleksiyon üst düzeye alındı');
      t.equal(by(L, 'orphan').parent, null, 'üstü olmayan koleksiyon üst düzeye alındı');
      t.ok((by(L, 'a').parent === null) !== (by(L, 'b').parent === null), 'döngü tek bir koleksiyon üste alınarak kırıldı');
      t.equal(by(L, 'd5').parent, 'd4', '5. düzey korunur');
      t.equal(by(L, 'd6').parent, null, '6. düzey üst düzeye alındı');
      t.equal(by(L, 'd7').parent, 'd6', 'altındaki koleksiyon onunla birlikte taşındı');
      t.equal(L.length, 11, 'hiçbir koleksiyon silinmedi');
      const big = [];
      for (let i = 0; i < 1000; i++) big.push({ id: 'z' + i, name: 'Z' + i, fonts: [], parent: 'z' + ((i + 1) % 1000) });
      let ms = Date.now();
      org.fixTree(big);
      ms = Date.now() - ms;
      const depthOk = big.every(c => { let d = 1, p = c.parent; while (p && d < 10) { d++; p = big.find(x => x.id === p).parent; } return d <= 5; });
      t.ok(depthOk && ms < 200, `1000'lik döngü ${ms} ms'de onarıldı, derinlik en fazla 5`);

      // 2) 1.5.0 durumu → disk → eski sürüm → 1.5.0.
      const mem = { collections: org.fromUi([], [
        { id: 'c1', name: 'Müşteri A', fonts: ['x1'], parent: null },
        { id: 'c2', name: 'Logo', fonts: ['x2'], parent: 'c1' },
        { id: 'c3', name: 'İkon', fonts: ['x3'], parent: 'c2' },
        { id: 'c4', name: 'Müşteri B', fonts: [], parent: null },
        { id: 'c5', name: 'Logo', fonts: ['x4'], parent: 'c4' }
      ]), favorites: ['x1'], tags: { 'local|X': ['etiket'] } };
      const disk = JSON.parse(JSON.stringify(org.toDisk(mem)));
      const side = JSON.parse(JSON.stringify(org.sideOf(mem)));
      t.equal(disk.collections.map(c => c.name).join(' / '), 'Müşteri A / Müşteri A › Logo / Müşteri A › Logo › İkon / Müşteri B / Müşteri B › Logo', 'diskte alt koleksiyonlar düz yol adıyla');
      t.ok(mem.collections.every(c => typeof c.uid === 'string' && c.uid.length > 4), 'her koleksiyonun kalıcı kimliği var');
      t.ok(new Set(mem.collections.map(c => c.uid)).size === 5, 'kimlikler benzersiz');
      const load = (raw, sideRaw) => org.load(san.libraryState(raw, D), raw, org.parseSide(sideRaw)).collections;
      const same = load(disk, side);
      t.equal(tree(same), tree(mem.collections), '1.5.0 kendi dosyasını aynen okuyor (' + tree(same) + ')');
      const old = oldVersionRoundtrip(disk);
      t.equal(old.collections.map(c => c.name).join(' / '), disk.collections.map(c => c.name).join(' / '), 'eski sürüm düz adları değiştirmeden okuyor');
      t.ok(old.collections.every(c => !('parent' in c) && !('short' in c)), 'eski sürüm ek alanları sildi (beklenen)');
      t.equal(JSON.stringify(old.collections.map(c => c.fonts)), JSON.stringify(mem.collections.map(c => c.fonts)), 'eski sürümde fontlar tam');
      const back = load(old, side);
      t.equal(tree(back), tree(mem.collections), 'eski sürüm kaydettikten sonra ağaç yan dosyadan geri geldi (' + tree(back) + ')');
      t.equal(back.map(c => c.uid).join(), mem.collections.map(c => c.uid).join(), 'kimlikler korundu');
      t.equal(load(old, null).every(c => !c.parent), true, 'yan dosya yoksa hepsi üst düzeyde, hiçbiri silinmez');

      // 3) Eski sürümde yapılan değişiklikler: üst silindi, ad değişti, yeni koleksiyon, yeni font.
      const mod = JSON.parse(JSON.stringify(old));
      mod.collections = mod.collections.filter(c => c.id !== 'c1');
      by(mod.collections, 'c5').name = 'Müşteri B › Logolar';
      by(mod.collections, 'c3').fonts.push('x9');
      mod.collections.push({ id: 'c9', name: 'Eski sürümde yeni', fonts: ['x5'] });
      const m = load(mod, side);
      t.equal(by(m, 'c2').parent, null, 'üstü eski sürümde silinen Logo bir üst düzeye çıktı');
      t.equal(by(m, 'c2').name, 'Logo', 'kısa adı korundu');
      t.equal(by(m, 'c3').parent, 'c2', 'İkon, Logo\'nun altında kaldı');
      t.ok(by(m, 'c3').fonts.includes('x9'), 'eski sürümde eklenen font korundu');
      t.equal(by(m, 'c5').name, 'Logolar', 'eski sürümdeki yeniden adlandırma kısa ada çevrildi');
      t.equal(by(m, 'c5').parent, 'c4', 'yeniden adlandırılan koleksiyon yerinde kaldı');
      t.ok((by(m, 'c5').aka || []).includes('Müşteri B › Logo'), 'eski yol hatırlandı');
      t.ok(by(m, 'c9').parent === null && typeof by(m, 'c9').uid === 'string', 'eski sürümde eklenen koleksiyon üst düzeyde, kimliği var');
      t.equal(m.length, 5, 'hiçbir koleksiyon kaybolmadı');

      // 4) Saf 1.4.0 kitaplığı: kimlik yoldan türetilir (iki bilgisayarda aynı).
      const pure = { collections: [{ id: 'k1', name: 'Müşteri A', fonts: [] }, { id: 'k2', name: 'Müşteri B', fonts: [] }] };
      const p1 = load(pure, null), p2 = load({ collections: [{ id: 'zz', name: 'Müşteri A', fonts: [] }] }, null);
      t.equal(p1[0].uid, p2[0].uid, 'aynı adlı eski koleksiyon iki bilgisayarda aynı kimliği aldı');
      t.ok(p1[0].uid !== p1[1].uid, 'farklı adlar farklı kimlik');

      // 5) Uzun yollar: düz ad 120 karakterde kesilir ve eski sürümde değişmez.
      const long = org.fromUi([], [0, 1, 2, 3, 4].map(i => ({ id: 'l' + i, name: String(i).repeat(100), fonts: [], parent: i ? 'l' + (i - 1) : null })));
      const ld = org.toDisk({ collections: long }).collections;
      t.ok(ld.every(c => c.name.length <= 120), 'düz ad en fazla 120 karakter');
      t.ok(ld.every(c => legacy.cleanStr(c.name, 120) === c.name), 'eski sürüm düz adı değiştirmiyor');
      t.equal(tree(load(oldVersionRoundtrip(org.toDisk({ collections: long })), org.sideOf({ collections: long }))), tree(long), 'uzun adlı ağaç da geri geldi');
    }
  },
  {
    name: 'alt koleksiyon verisi: 1.4.0 kitaplığı yükseltilir, hiçbir şey kaybolmaz',
    timeout: 60,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      const files = uniqueFonts(dir, 3, 'Ua').map(f => f.file);
      const ids = files.map(fontId);
      const lib = {
        folders: [{ id: 'f1', path: dir }],
        collections: [{ id: 'c1', name: 'Müşteri A', fonts: [ids[0], ids[1]] }, { id: 'c2', name: 'Afiş', fonts: [ids[2]] }, { id: 'c3', name: 'Müşteri A › Logo', fonts: [ids[0]] }],
        favorites: [ids[1]], tags: { 'local|Ua001': ['imza'] },
        settings: { lastVersion: '1.4.0' }
      };
      ctx.writeLibrary(lib);
      return { lib };
    },
    steps: [
      { js: async (v, h) => { await h.booted(); const s = (await window.api.init()).state; await window.api.set('favorites', s.favorites); return s; } },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const s = t.step(r, 0, 'açılış');
      const lib = ctx.vars.lib;
      const cols = s.collections || [];
      t.equal(cols.map(c => c.name).join(' / '), 'Müşteri A / Afiş / Müşteri A › Logo', 'koleksiyon adları aynı, düz adlı koleksiyon olduğu gibi kaldı');
      t.ok(cols.every(c => !c.parent), 'hepsi üst düzeyde');
      t.equal(JSON.stringify(cols.map(c => c.fonts)), JSON.stringify(lib.collections.map(c => c.fonts)), 'koleksiyonlardaki fontlar aynı');
      t.equal(JSON.stringify(s.favorites), JSON.stringify(lib.favorites), 'favoriler aynı');
      t.equal(JSON.stringify(s.tags), JSON.stringify(lib.tags), 'etiketler aynı');
      t.ok(cols.every(c => typeof c.uid === 'string'), 'her koleksiyon kalıcı kimlik aldı');
      const disk = readLib(ctx);
      t.ok(disk.collections.every(c => typeof c.short === 'string' && typeof c.uid === 'string'), 'library.json 1.5.0 biçiminde yazıldı');
      const extra = readExtra(ctx);
      t.ok(extra && extra.collections && ['c1', 'c2', 'c3'].every(id => extra.collections[id]), 'yan dosya (library-extra.json) yazıldı');
      const old = oldVersionRoundtrip(disk);
      t.equal(JSON.stringify(old.collections.map(c => [c.id, c.name, c.fonts])), JSON.stringify(lib.collections.map(c => [c.id, c.name, c.fonts])), 'eski sürüm yeni dosyayı açınca her şeyi aynen görüyor');
      t.equal(JSON.stringify(old.favorites), JSON.stringify(lib.favorites), 'eski sürümde favoriler aynı');
      t.equal(JSON.stringify(old.tags), JSON.stringify(lib.tags), 'eski sürümde etiketler aynı');
    }
  },
  {
    name: 'alt koleksiyon verisi: eski sürümle kaydedilmiş kitaplıktan düzen geri gelir',
    timeout: 60,
    prepare(ctx) {
      const org = require('../src/organize');
      const dir = path.join(ctx.dir, 'fonts');
      const ids = uniqueFonts(dir, 4, 'Ub').map(f => fontId(f.file));
      const mem = { collections: org.fromUi([], [
        { id: 'c1', name: 'Müşteri A', fonts: [ids[0]], parent: null },
        { id: 'c2', name: 'Logo', fonts: [ids[1]], parent: 'c1' },
        { id: 'c3', name: 'İkon', fonts: [ids[2]], parent: 'c2' },
        { id: 'c4', name: 'Müşteri B', fonts: [], parent: null },
        { id: 'c5', name: 'Logo', fonts: [ids[3]], parent: 'c4' }
      ]) };
      const uids = Object.fromEntries(mem.collections.map(c => [c.id, c.uid]));
      const disk = { ...org.toDisk(mem), folders: [{ id: 'f1', path: dir }], providers: { google: false }, favorites: [ids[0]], tags: { 'local|Ub001': ['a'] }, settings: { autoActivate: false, theme: 'dark', lastVersion: '1.4.0' } };
      fs.mkdirSync(ctx.userData, { recursive: true });
      fs.writeFileSync(path.join(ctx.userData, 'library-extra.json'), JSON.stringify(org.sideOf(mem)));
      // Taşınabilir 1.4.0 açılıp kapatıldı; o arada üst silindi, ad değişti, koleksiyon ve font eklendi.
      const old = oldVersionRoundtrip(disk);
      old.collections = old.collections.filter(c => c.id !== 'c1');
      old.collections.find(c => c.id === 'c5').name = 'Müşteri B › Logolar';
      old.collections.find(c => c.id === 'c3').fonts.push(ids[3]);
      old.collections.push({ id: 'c9', name: 'Eski sürümde yeni', fonts: [ids[0]] });
      fs.writeFileSync(path.join(ctx.userData, 'library.json'), JSON.stringify(old));
      return { uids, ids };
    },
    steps: [
      { js: async (v, h) => { await h.booted(); const s = (await window.api.init()).state; await window.api.set('favorites', s.favorites); return s; } },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const s = t.step(r, 0, 'açılış');
      const cols = s.collections || [];
      const by = id => cols.find(c => c.id === id) || {};
      t.equal(tree(cols), 'c2:Logo<- | c3:İkon<c2 | c4:Müşteri B<- | c5:Logolar<c4 | c9:Eski sürümde yeni<-', 'ağaç geri geldi, silinen üstün altı bir üst düzeye çıktı (' + tree(cols) + ')');
      t.ok(['c2', 'c3', 'c4', 'c5'].every(id => by(id).uid === ctx.vars.uids[id]), 'kalıcı kimlikler korundu');
      t.ok(by('c3').fonts.length === 2, 'eski sürümde eklenen font duruyor');
      t.equal(JSON.stringify(s.favorites), JSON.stringify([ctx.vars.ids[0]]), 'favoriler duruyor');
      t.equal(JSON.stringify(s.tags), '{"local|Ub001":["a"]}', 'etiketler duruyor');
      const disk = readLib(ctx);
      t.equal(disk.collections.find(c => c.id === 'c3').name, 'Logo › İkon', 'yeniden kaydedince düz yol güncellendi');
      t.equal(disk.collections.find(c => c.id === 'c3').parent, 'c2', 'diskte üst bağlantı yeniden yazıldı');
      const extra = readExtra(ctx);
      t.ok(extra && !extra.collections.c1 && extra.collections.c5.short === 'Logolar', 'yan dosya güncellendi');
    }
  },
  {
    name: 'alt koleksiyon verisi: arayüzden gelen bozuk ağaç onarılır',
    timeout: 60,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const chain = [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ id: 'k' + i, name: 'K' + i, fonts: [], parent: i > 1 ? 'k' + (i - 1) : null }));
          await window.api.set('collections', [
            { id: 'a', name: 'A', fonts: [], parent: 'b' }, { id: 'b', name: 'B', fonts: [], parent: 'a' },
            { id: 's', name: 'S', fonts: [], parent: 's' }, { id: 'p', name: 'P', fonts: [], parent: '__proto__' },
            { id: 'u', name: 'U', fonts: [], uid: 'sahte', moved: 1e15, aka: ['x'] },
            { id: 'n', name: 'N', fonts: [], parent: 5 },
            ...chain
          ]);
          const first = (await window.api.init()).state.collections;
          const k3 = first.find(c => c.id === 'k3');
          await window.api.set('collections', first.map(c => c.id === 'k3' ? { ...c, parent: null } : c));
          const second = (await window.api.init()).state.collections;
          return { first, second, k3 };
        }
      }
    ],
    check(r, t) {
      const o = t.step(r, 0, 'arayüz');
      const first = o.first || [], second = o.second || [];
      const by = (l, id) => l.find(c => c.id === id) || {};
      const depth = (l, id) => { let d = 1, p = by(l, id).parent; const seen = new Set(); while (p && !seen.has(p) && d < 20) { seen.add(p); d++; p = by(l, p).parent; } return d; };
      t.equal(first.length, 14, 'hiçbir koleksiyon silinmedi');
      t.ok(first.every(c => depth(first, c.id) <= 5), 'derinlik en fazla 5');
      t.ok(by(first, 'a').parent === null || by(first, 'b').parent === null, 'döngü kırıldı');
      t.equal(by(first, 's').parent, null, 'kendine bağlantı kırıldı');
      t.equal(by(first, 'p').parent, null, '__proto__ üstü reddedildi');
      t.equal(by(first, 'n').parent, null, 'metin olmayan üst reddedildi');
      t.ok(by(first, 'u').uid && by(first, 'u').uid !== 'sahte', 'arayüzün verdiği kimlik yok sayıldı');
      t.equal(by(first, 'u').moved, 0, 'arayüzün verdiği zaman yok sayıldı');
      t.equal(JSON.stringify(by(first, 'u').aka || []), '[]', 'arayüzün verdiği eski yollar yok sayıldı');
      t.ok(by(first, 'k2').moved > 0, 'üstü olan yeni koleksiyonun taşınma zamanı var');
      t.equal(by(second, 'k3').parent, null, 'K3 üst düzeye taşındı');
      t.ok(by(second, 'k3').moved >= by(first, 'k3').moved, 'taşınma zamanı güncellendi');
      t.ok((by(second, 'k3').aka || []).includes('K1 › K2 › K3'), 'eski yolu hatırlandı (' + JSON.stringify(by(second, 'k3').aka) + ')');
      t.ok((by(second, 'k4').aka || []).includes('K1 › K2 › K3 › K4'), 'altındaki koleksiyonun eski yolu da hatırlandı');
      t.equal(by(second, 'k4').uid, by(first, 'k4').uid, 'kimlik değişmedi');
    }
  }
];
