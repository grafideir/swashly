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

// 1.5.0 biçiminde kitaplık: koleksiyonlar [{ id, name (kısa), fonts, parent }] ile yazılır.
function writeNested(ctx, cols, extra = {}) {
  const org = require('../src/organize');
  const mem = { collections: org.fromUi([], cols) };
  ctx.writeLibrary({ ...extra, collections: org.toDisk(mem).collections });
  fs.writeFileSync(path.join(ctx.userData, 'library-extra.json'), JSON.stringify(org.sideOf(mem)));
  return mem.collections;
}

// Sayfa içi yardımcılar: kenar çubuğu öğelerini adlarıyla bulmak.
const SIDE = `{
  items: sel => [...document.querySelectorAll(sel + ' .side-item')],
  names: sel => [...document.querySelectorAll(sel + ' .side-item .name')].map(e => e.textContent),
  item: (sel, name) => [...document.querySelectorAll(sel + ' .side-item')].find(e => e.querySelector('.name').textContent === name),
  count: (sel, name) => { const e = [...document.querySelectorAll(sel + ' .side-item')].find(e => e.querySelector('.name').textContent === name); return e ? +e.querySelector('.count').textContent : -1; },
  menu: () => [...document.querySelectorAll('#menu .mi')].map(b => b.textContent.trim().replace(/›$/, '')),
  ctx: el => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 60, clientY: 200 }))
}`;

// Sayfa içi: açılışı bekleme, uyku, koşul bekleme ve kenar çubuğu yardımcıları.
const PAGE = `const until = async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, 100)); } return false; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await until(() => document.getElementById('loading').hidden, 90000);
  const s = ${SIDE};
  const st = await import('./state.js');
  const rows = () => [...document.querySelectorAll('#list .row .fam')].map(e => e.textContent).sort();
  const mi = text => [...document.querySelectorAll('#menu .mi')].find(b => b.textContent.trim().replace(/›$/, '') === text);
  const col = name => st.S.st.collections.find(c => c.name === name) || {};
  const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));`;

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
  },
  {
    name: 'alt koleksiyonlar: ekleme, birlikte görünüm ve sayı',
    timeout: 90,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      const ids = uniqueFonts(dir, 3, 'Va').map(f => fontId(f.file));
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], collections: [{ id: 'c1', name: 'Müşteri A', fonts: [ids[0]] }, { id: 'c2', name: 'Müşteri B', fonts: [] }] });
      return { ids };
    },
    steps: [
      { js: async v => { window.__v = v; return true; } },
      {
        js: `(async () => {
          ${PAGE}
          const ids = window.__v.ids;
          const out = {};
          s.ctx(s.item('#collectionsNav', 'Müşteri A'));
          await sleep(100);
          out.menu = s.menu();
          mi('Alt koleksiyon ekle…').click();
          await until(() => document.getElementById('pmInput'), 5000);
          document.getElementById('pmInput').value = 'Logo';
          document.getElementById('pmOk').click();
          await until(() => s.names('#collectionsNav').includes('Logo'), 5000);
          out.names = s.names('#collectionsNav');
          const logo = col('Logo');
          out.logoId = logo.id;
          out.logoParent = logo.parent;
          out.ind = s.item('#collectionsNav', 'Logo').style.getPropertyValue('--ind');
          out.arrow = !!s.item('#collectionsNav', 'Müşteri A').querySelector('[data-tw]');
          st.addToCollection(logo.id, [ids[1], ids[2]]);
          st.addToCollection('c1', [ids[2]]);
          await sleep(100);
          out.countA = s.count('#collectionsNav', 'Müşteri A');
          out.countLogo = s.count('#collectionsNav', 'Logo');
          s.item('#collectionsNav', 'Müşteri A').click();
          await sleep(200);
          out.rowsA = rows();
          s.item('#collectionsNav', 'Logo').click();
          await sleep(200);
          out.rowsLogo = rows();
          document.querySelector('#list .row').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 400, clientY: 200 }));
          await sleep(100);
          mi('Koleksiyona ekle').click();
          await sleep(100);
          out.collect = s.menu();
          esc();
          s.item('#collectionsNav', 'Müşteri A').querySelector('[data-tw]').click();
          out.collapsed = s.names('#collectionsNav');
          out.view = st.S.view.id;
          return out;
        })()`
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 1, 'arayüz');
      const ids = ctx.vars.ids;
      const menu = (o.menu || []).join(' | ');
      t.ok(menu.includes('Alt koleksiyon ekle…') && menu.includes('Taşı'), 'koleksiyon menüsünde alt koleksiyon ekleme ve taşıma var (' + menu + ')');
      t.equal(JSON.stringify(o.names), '["Müşteri A","Logo","Müşteri B"]', 'alt koleksiyon üstünün altında, üst kendiliğinden açıldı');
      t.equal(o.logoParent, 'c1', 'Logo, Müşteri A\'nın altında');
      t.equal(o.ind, '1', 'alt koleksiyon girintili');
      t.ok(o.arrow, 'üst koleksiyonda açma oku var');
      t.equal(o.countA, 3, 'üst koleksiyon sayısı alt koleksiyonlarını da sayıyor, aynı font bir kez');
      t.equal(o.countLogo, 2, 'Logo sayısı 2');
      t.equal(JSON.stringify(o.rowsA), '["Va001","Va002","Va003"]', 'üste tıklayınca alt koleksiyonların fontları da görünüyor');
      t.equal(JSON.stringify(o.rowsLogo), '["Va002","Va003"]', 'alt koleksiyona tıklayınca yalnızca onun fontları');
      const collect = o.collect || [];
      t.ok(collect.includes('Müşteri A › Logo') && collect.includes('Müşteri B'), 'Koleksiyona ekle menüsünde alt koleksiyon yoluyla (' + collect.join(' | ') + ')');
      t.equal(JSON.stringify(o.collapsed), '["Müşteri A","Müşteri B"]', 'ok kapatınca alt koleksiyon gizlendi');
      t.equal(o.view, o.logoId, 'kapatmak görünümü değiştirmedi');
      const disk = readLib(ctx);
      const logo = disk.collections.find(c => c.short === 'Logo') || {};
      t.equal(logo.name, 'Müşteri A › Logo', 'diskte düz yol adı');
      t.equal(logo.parent, 'c1', 'diskte üst bağlantı');
      t.equal(JSON.stringify(logo.fonts), JSON.stringify([ids[1], ids[2]]), 'Logo fontları kaydedildi');
      t.equal(JSON.stringify((disk.collections.find(c => c.id === 'c1') || {}).fonts), JSON.stringify([ids[0], ids[2]]), 'Müşteri A yalnızca kendi fontlarını tutuyor');
      t.ok(!(disk.settings.open || {})['c:c1'], 'kapatılan koleksiyon kapalı kaydedildi');
    }
  },
  {
    name: 'alt koleksiyonlar: üst görünümde çıkarma ve silince bir üst düzey',
    timeout: 90,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      const ids = uniqueFonts(dir, 3, 'Vb').map(f => fontId(f.file));
      writeNested(ctx, [
        { id: 'c1', name: 'Müşteri A', fonts: [ids[0]], parent: null },
        { id: 'c2', name: 'Logo', fonts: [ids[1], ids[2]], parent: 'c1' },
        { id: 'c3', name: 'İkon', fonts: [ids[2]], parent: 'c2' }
      ], { folders: [{ id: 'f1', path: dir }], settings: { open: { 'c:c1': true, 'c:c2': true } } });
      return { ids };
    },
    steps: [
      {
        js: `(async () => {
          ${PAGE}
          const out = {};
          const confirmText = async () => { await until(() => document.getElementById('cfYes'), 5000); const text = document.querySelector('#modal .lead').textContent; document.getElementById('cfYes').click(); await sleep(200); return text; };
          out.start = s.names('#collectionsNav');
          out.inds = s.items('#collectionsNav').map(e => e.style.getPropertyValue('--ind') || '0');
          s.item('#collectionsNav', 'Müşteri A').click();
          await sleep(200);
          out.rows = rows();
          const row = [...document.querySelectorAll('#list .row')].find(r => r.querySelector('.fam').textContent === 'Vb003');
          row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 400, clientY: 200 }));
          await sleep(100);
          mi('Koleksiyondan çıkar').click();
          out.removeText = await confirmText();
          out.after = rows();
          out.logo = col('Logo').fonts.length;
          out.ikon = col('İkon').fonts.length;
          s.ctx(s.item('#collectionsNav', 'Logo'));
          await sleep(100);
          mi('Koleksiyonu sil').click();
          out.delText = await confirmText();
          out.afterDel = s.names('#collectionsNav');
          out.ikonParent = col('İkon').parent;
          out.ikonInd = s.item('#collectionsNav', 'İkon').style.getPropertyValue('--ind');
          s.ctx(s.item('#collectionsNav', 'Müşteri A'));
          await sleep(100);
          mi('Koleksiyonu sil').click();
          await confirmText();
          out.final = s.names('#collectionsNav');
          out.finalParent = col('İkon').parent;
          out.view = st.S.view.type;
          out.fonts = st.S.fonts.length;
          return out;
        })()`
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'arayüz');
      t.equal(JSON.stringify(o.start), '["Müşteri A","Logo","İkon"]', 'kaydedilmiş açık ağaç açılışta görünüyor');
      t.equal(JSON.stringify(o.inds), '["0","1","2"]', 'girintiler düzeye göre');
      t.equal(JSON.stringify(o.rows), '["Vb001","Vb002","Vb003"]', 'üst görünümde tüm alt ağacın fontları');
      t.ok(/alt koleksiyonlarından/.test(o.removeText || ''), 'çıkarmadan önce alt koleksiyonlardan da çıkacağı soruldu (' + o.removeText + ')');
      t.equal(JSON.stringify(o.after), '["Vb001","Vb002"]', 'font üst görünümden çıktı');
      t.equal(o.logo, 1, 'Logo\'dan çıkarıldı');
      t.equal(o.ikon, 0, 'İkon\'dan çıkarıldı');
      t.ok(/Alt koleksiyonları \(1\)/.test(o.delText || ''), 'silme onayı alt koleksiyonları anıyor (' + o.delText + ')');
      t.equal(JSON.stringify(o.afterDel), '["Müşteri A","İkon"]', 'Logo silindi, İkon duruyor');
      t.equal(o.ikonParent, 'c1', 'İkon bir üst düzeye çıktı');
      t.equal(o.ikonInd, '1', 'İkon girintisi bir azaldı');
      t.equal(JSON.stringify(o.final), '["İkon"]', 'Müşteri A silinince İkon üst düzeyde kaldı');
      t.equal(o.finalParent, null, 'İkon üst düzeyde');
      t.equal(o.view, 'all', 'silinen koleksiyonun görünümünden Tüm fontlar\'a dönüldü');
      t.equal(o.fonts, 3, 'hiçbir font silinmedi');
      const disk = readLib(ctx);
      t.equal(JSON.stringify(disk.collections.map(c => [c.id, c.name, c.parent || null, c.fonts.length])), '[["c3","İkon",null,0]]', 'diskte yalnızca İkon kaldı, üst düzeyde');
    }
  },
  {
    name: 'alt koleksiyonlar: menüyle ve sürükleyerek taşıma, derinlik sınırı',
    timeout: 90,
    prepare(ctx) {
      const chain = [1, 2, 3, 4, 5].map(i => ({ id: 'l' + i, name: 'L' + i, fonts: [], parent: i > 1 ? 'l' + (i - 1) : null }));
      writeNested(ctx, [
        { id: 'c1', name: 'Müşteri A', fonts: [], parent: null },
        { id: 'c2', name: 'Müşteri B', fonts: [], parent: null },
        { id: 'c4', name: 'Alt', fonts: [], parent: 'c2' },
        { id: 'c3', name: 'Logo', fonts: [], parent: 'c1' },
        ...chain
      ], { settings: { open: Object.fromEntries(['c1', 'c2', 'l1', 'l2', 'l3', 'l4'].map(id => ['c:' + id, true])) } });
    },
    steps: [
      {
        js: `(async () => {
          ${PAGE}
          const out = {};
          const sub = async (name, label) => { esc(); s.ctx(s.item('#collectionsNav', name)); await sleep(80); const b = mi(label); if (!b) return null; b.click(); await sleep(80); return s.menu(); };
          const fire = (el, type, dt) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
          const drag = async (from, to) => {
            const dt = new DataTransfer();
            const src = s.item('#collectionsNav', from);
            fire(src, 'dragstart', dt);
            fire(to, 'dragenter', dt);
            fire(to, 'dragover', dt);
            const allowed = to.classList.contains('drop');
            fire(to, 'drop', dt);
            fire(src, 'dragend', dt);
            await sleep(150);
            return allowed;
          };
          out.start = s.names('#collectionsNav');
          out.moveLogo = await sub('Logo', 'Taşı');
          out.moveB = await sub('Müşteri B', 'Taşı');
          esc();
          s.ctx(s.item('#collectionsNav', 'L5'));
          await sleep(80);
          out.l5Add = mi('Alt koleksiyon ekle…') ? mi('Alt koleksiyon ekle…').disabled : 'yok';
          esc();
          s.ctx(s.item('#collectionsNav', 'L4'));
          await sleep(80);
          out.l4Add = mi('Alt koleksiyon ekle…') ? mi('Alt koleksiyon ekle…').disabled : 'yok';
          await sub('Logo', 'Taşı');
          mi('L1 › L2').click();
          await sleep(150);
          out.afterMenu = col('Logo').parent;
          out.namesAfterMenu = s.names('#collectionsNav');
          out.d1 = await drag('Logo', s.item('#collectionsNav', 'Müşteri A'));
          out.p1 = col('Logo').parent;
          out.d2 = await drag('Müşteri A', s.item('#collectionsNav', 'Logo'));
          out.p2 = col('Müşteri A').parent;
          out.d3 = await drag('L1', s.item('#collectionsNav', 'Müşteri B'));
          out.p3 = col('L1').parent;
          out.d4 = await drag('Logo', document.querySelector('[data-section="collections"] h3'));
          out.p4 = col('Logo').parent;
          out.headClosed = document.querySelector('[data-section="collections"]').classList.contains('closed');
          out.final = s.names('#collectionsNav');
          out.leftover = document.querySelectorAll('.drop').length;
          return out;
        })()`
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'arayüz');
      t.equal(JSON.stringify(o.start), '["Müşteri A","Logo","Müşteri B","Alt","L1","L2","L3","L4","L5"]', 'başlangıç ağacı');
      t.equal(JSON.stringify(o.moveLogo), '["Üst düzey","Müşteri B","Müşteri B › Alt","L1","L1 › L2","L1 › L2 › L3","L1 › L2 › L3 › L4"]', 'Logo için hedefler: şimdiki üstü ve 5. düzey yok (' + JSON.stringify(o.moveLogo) + ')');
      t.equal(JSON.stringify(o.moveB), '["Müşteri A","Müşteri A › Logo","L1","L1 › L2","L1 › L2 › L3"]', 'Müşteri B için: kendi alt koleksiyonu ve 5 düzeyi aşan hedefler yok (' + JSON.stringify(o.moveB) + ')');
      t.equal(o.l5Add, true, '5. düzeyde alt koleksiyon eklenemiyor');
      t.equal(o.l4Add, false, '4. düzeyde alt koleksiyon eklenebiliyor');
      t.equal(o.afterMenu, 'l2', 'menüyle L1 › L2 altına taşındı');
      t.equal(JSON.stringify(o.namesAfterMenu), '["Müşteri A","Müşteri B","Alt","L1","L2","Logo","L3","L4","L5"]', 'taşınan koleksiyon yeni yerinde görünüyor');
      t.ok(o.d1 === true && o.p1 === 'c1', 'sürükleyerek Müşteri A\'nın altına taşındı');
      t.ok(o.d2 === false && o.p2 === null, 'koleksiyon kendi alt koleksiyonuna bırakılamıyor');
      t.ok(o.d3 === false && o.p3 === null, '5 düzeyi aşacak bırakma reddedildi');
      t.ok(o.d4 === true && o.p4 === null, 'başlığa bırakınca üst düzeye çıktı');
      t.ok(!o.headClosed, 'başlığa bırakmak bölümü kapatmadı');
      t.equal(JSON.stringify(o.final), '["Müşteri A","Müşteri B","Alt","Logo","L1","L2","L3","L4","L5"]', 'son ağaç');
      t.equal(o.leftover, 0, 'bırakma vurgusu kalmadı');
      const logo = readLib(ctx).collections.find(c => c.id === 'c3') || {};
      t.ok(logo.moved > 0 && (logo.parent || null) === null, 'diskte üst düzeyde, taşınma zamanı var');
      const aka = logo.aka || [];
      t.ok(aka.includes('Müşteri A › Logo') && aka.includes('L1 › L2 › Logo'), 'eski yollar hatırlandı (' + JSON.stringify(aka) + ')');
    }
  },
  {
    // Saf işlevler Node'da: iki 1.5.0 bilgisayarı ve bir 1.4.0 bilgisayarı aynı senkron klasöründe.
    name: 'alt koleksiyon senkronu: eşleştirme, taşıma ve eski sürümler',
    timeout: 60,
    steps: [],
    check(r, t) {
      const org = require('../src/organize');
      const san = require('../src/sanitize');
      let n = 0;
      const toKey = id => 'p:' + id.slice(2);
      const toId = k => k.startsWith('p:') ? 'l:' + k.slice(2) : undefined;
      const exp = list => JSON.parse(JSON.stringify({ collections: org.exportEntries(list, toKey) }));
      const imp = (list, file, now = 1000) => org.importCollections(list, san.syncCollections(file.collections), toId, { now, newId: () => 'n' + (++n) });
      const flat = (list, id) => org.flatPaths(list).get(id);
      const paths = list => { const f = org.flatPaths(list); return list.map(c => f.get(c.id) + '=' + [...c.fonts].sort().join('+')).sort().join(' | '); };
      const sig = list => { const f = org.flatPaths(list); return list.map(c => f.get(c.id) + '#' + c.uid).sort().join(' | '); };
      const byId = (list, id) => list.find(c => c.id === id) || {};
      // 1.4.0'ın senkron içe aktarması: ada göre eşleştirir, bilmediği alanları atar.
      const oldImport = (list, file) => {
        const cols = list.map(c => ({ ...c, fonts: [...c.fonts] }));
        for (const c of legacy.collections(file.collections)) {
          let tg = cols.find(x => x.name === c.name);
          if (!tg) { tg = { id: 'o' + (++n), name: c.name, fonts: [] }; cols.push(tg); }
          tg.fonts = [...new Set([...tg.fonts, ...c.fonts.map(toId).filter(Boolean)])];
        }
        return cols;
      };
      const oldExport = list => JSON.parse(JSON.stringify({ collections: list.map(c => ({ name: c.name, fonts: c.fonts.map(toKey) })) }));

      // X (1.5.0): kayıt sırası ağaç sırası değil; dosyaya üst önce yazılmalı.
      const X = org.fromUi([], [
        { id: 'c1', name: 'Müşteri A', fonts: ['l:a1'], parent: null },
        { id: 'c4', name: 'Müşteri B', fonts: [], parent: null },
        { id: 'c5', name: 'Logo', fonts: ['l:b1'], parent: 'c4' },
        { id: 'c2', name: 'Logo', fonts: ['l:a2'], parent: 'c1' },
        { id: 'c3', name: 'İkon', fonts: ['l:a3'], parent: 'c2' }
      ], 100);
      const fx = exp(X);
      t.equal(fx.collections.map(e => e.name).join(' / '), 'Müşteri A / Müşteri A › Logo / Müşteri A › Logo › İkon / Müşteri B / Müşteri B › Logo', 'senkron dosyasında düz yollar, üst önce');
      const e2 = fx.collections[1];
      t.ok(e2.short === 'Logo' && e2.parent === fx.collections[0].id && e2.id === byId(X, 'c2').uid && e2.moved === 100, 'alt koleksiyon girdisinde kısa ad, üstün kimliği, kendi kimliği ve taşınma zamanı');
      t.equal(JSON.stringify(e2.fonts), '["p:a2"]', 'fontlar taşınabilir anahtarla');
      t.equal(JSON.stringify(legacy.collections(fx.collections).map(c => [c.name, c.fonts])), JSON.stringify(fx.collections.map(e => [e.name, e.fonts])), '1.4.0 dosyayı düz adlar ve fontlarla eksiksiz okuyor');

      // Y (boş 1.5.0): ağaç aynen gelir; iki kez almak çoğaltmaz.
      const Y = imp([], fx);
      t.equal(sig(Y), sig(X), 'boş 1.5.0 bilgisayarına ağaç aynı kimliklerle geldi');
      t.equal(paths(Y), paths(X), 'fontlar doğru yerde; aynı adlı iki Logo karışmadı');
      const Y2 = imp(Y, fx);
      t.ok(Y2.length === 5 && paths(Y2) === paths(Y), 'aynı dosyayı yeniden almak hiçbir şeyi değiştirmedi');

      // Z (1.4.0): alt koleksiyonları düz adla görür, birine font ekler, kendi koleksiyonu var.
      const Z = oldImport([{ id: 'z1', name: 'Eski', fonts: ['l:z1'] }], fx);
      t.equal(Z.map(c => c.name).join(' / '), 'Eski / Müşteri A / Müşteri A › Logo / Müşteri A › Logo › İkon / Müşteri B / Müşteri B › Logo', '1.4.0 alt koleksiyonları düz adla gördü');
      Z.find(c => c.name === 'Müşteri A › Logo').fonts.push('l:z2');
      const fz = oldExport(Z);
      const X2 = imp(X, fz);
      t.equal(X2.length, 6, 'eski sürümün dosyası çift oluşturmadı (yalnızca "Eski" eklendi)');
      t.ok(byId(X2, 'c2').fonts.includes('l:z2'), 'eski sürümde eklenen font iç içe Logo\'ya geldi');
      t.equal(sig(X2.filter(c => c.name !== 'Eski')), sig(X), 'ağaç yerinde kaldı');
      const eski = X2.find(c => c.name === 'Eski') || {};
      t.ok(eski.parent === null && eski.uid, 'eski sürümün koleksiyonu üst düzeyde, kimliği var');
      t.equal((imp(Y2, fz).find(c => c.name === 'Eski') || {}).uid, eski.uid, 'eski sürümün koleksiyonu iki bilgisayarda aynı kimliği aldı');

      // Taşıma: son taşıyan kazanır; eski tarihli dosya geri almaz.
      const X3 = org.fromUi(X2, X2.map(c => c.id === 'c3' ? { ...c, parent: 'c4' } : c), 200);
      const Y3 = imp(Y2, exp(X3));
      const ikonY = Y3.find(c => c.uid === byId(X, 'c3').uid) || {};
      t.equal(flat(Y3, ikonY.id), 'Müşteri B › İkon', 'taşıma öbür 1.5.0 bilgisayarına geçti');
      t.ok((ikonY.aka || []).includes('Müşteri A › Logo › İkon'), 'öbür bilgisayar da eski yolu hatırlıyor');
      const X4 = imp(X3, fx);
      t.equal(flat(X4, 'c3'), 'Müşteri B › İkon', 'taşımadan önceki dosya taşımayı geri almadı');
      t.equal(X4.length, X3.length, 'eski dosya kopya oluşturmadı');

      // Eski yolla gelen girdi (taşımayı bilmeyen 1.4.0) taşınmış koleksiyonla eşleşir.
      const X5 = imp(X3, { collections: [{ name: 'Müşteri A › Logo › İkon', fonts: ['p:z3'] }] });
      t.equal(X5.length, X3.length, 'eski yolla gelen girdi kopya oluşturmadı');
      t.ok(byId(X5, 'c3').fonts.includes('l:z3') && flat(X5, 'c3') === 'Müşteri B › İkon', 'eski yoldaki font taşınmış İkon\'a eklendi, İkon yerinde');

      // Kısa adı olmayan (eski biçimli) girdi hiçbir şeyi taşımaz.
      const X6 = imp(X3, { collections: [{ name: 'Müşteri A › Logo', id: byId(X, 'c2').uid, parent: null, moved: 1e12, fonts: [] }] });
      t.equal(flat(X6, 'c2'), 'Müşteri A › Logo', 'eski biçimli girdi Logo\'yu taşımadı');

      // 1.4.0'dan yükseltilmiş bilgisayar: eski sürüm zamanında gelen düz "Müşteri A › Logo" açılır.
      const W = imp(org.tidy([{ id: 'w1', name: 'Müşteri A', fonts: [] }, { id: 'w2', name: 'Müşteri A › Logo', fonts: ['l:w'] }]), fx);
      t.equal(W.length, 5, 'düz kopya açıldı, çift yok (' + W.map(c => c.name).join(', ') + ')');
      t.equal(flat(W, 'w2'), 'Müşteri A › Logo', 'düz kopya Müşteri A\'nın altına alındı');
      t.equal(byId(W, 'w2').name, 'Logo', 'kısa adını aldı');
      t.ok(byId(W, 'w2').fonts.includes('l:w') && byId(W, 'w2').fonts.includes('l:a2'), 'düz kopyanın fontu korundu, yenisi eklendi');

      // Hem iç içe hem düz kopya varsa birleşir.
      const V = imp([...imp([], fx), { id: 'v9', name: 'Müşteri A › Logo', fonts: ['l:v'], parent: null, uid: 'hv', moved: 0, aka: [] }], { collections: [] });
      t.equal(V.length, 5, 'düz kopya iç içe olanla birleşti');
      t.ok(V.some(c => c.name === 'Logo' && c.fonts.includes('l:v') && c.fonts.includes('l:a2')), 'fontları birleşti');

      // Kötü niyetli dosya: döngü, 50 derinlik, 5000 girdi, yanlış türler, uzak gelecek zamanı.
      const evil = [
        { name: 'Döngü A', short: 'Döngü A', id: 'ea', parent: 'eb', moved: 5 }, { name: 'Döngü B', short: 'Döngü B', id: 'eb', parent: 'ea', moved: 5 },
        { name: 'Tür', short: {}, id: '__proto__', parent: 5, moved: 'x', fonts: 'abc' },
        { name: 'Proto', short: 'Proto', id: '__proto__', parent: '__proto__', moved: 1 }
      ];
      for (let i = 0; i < 50; i++) evil.push({ name: 'Derin ' + i, short: 'Derin ' + i, id: 'd' + i, parent: i ? 'd' + (i - 1) : null, moved: 1e15 });
      for (let i = 0; i < 5000; i++) evil.push({ name: 'Çok ' + i, short: 'Çok ' + i, id: 'm' + i, parent: 'm0', moved: 9, fonts: ['p:x'] });
      t.equal(san.syncCollections(evil).length, 1000, 'dosya başına en fazla 1000 girdi');
      const now = Date.now();
      let ms = Date.now();
      const H = imp(X, { collections: evil }, now);
      ms = Date.now() - ms;
      const depth = id => { let d = 1, p = byId(H, id).parent; const seen = new Set(); while (p && !seen.has(p) && d < 60) { seen.add(p); d++; p = byId(H, p).parent; } return d; };
      t.ok(ms < 1000, `kötü niyetli dosya ${ms} ms'de işlendi`);
      t.ok(H.length <= 1000, `toplam en fazla 1000 koleksiyon (${H.length})`);
      t.ok(H.every(c => depth(c.id) <= 5), 'derinlik en fazla 5, döngü yok');
      t.ok(['c1', 'c2', 'c3', 'c4', 'c5'].every(id => byId(H, id).id), 'yerel koleksiyonların hiçbiri kaybolmadı');
      t.ok(H.every(c => c.uid !== '__proto__' && c.moved <= now + 86400000), 'tehlikeli kimlik ve ileri tarih kabul edilmedi');
      t.ok(H.every(c => typeof c.name === 'string' && c.name && Array.isArray(c.fonts)), 'adlar metin, fontlar dizi');
    }
  },
  {
    name: 'alt koleksiyon senkronu: 1.5.0 ve 1.4.0 dosyaları aynı klasörde',
    timeout: 90,
    prepare(ctx) {
      const org = require('../src/organize');
      const dir = path.join(ctx.dir, 'fonts');
      const files = uniqueFonts(dir, 4, 'Vs');
      const key = i => 'p:' + files[i].psName;
      const sync = path.join(ctx.dir, 'sync');
      fs.mkdirSync(sync, { recursive: true });
      // Öbür bilgisayar (1.5.0): Müşteri A › Logo › İkon ve Müşteri B › Logo.
      const other = org.fromUi([], [
        { id: 'o1', name: 'Müşteri A', fonts: [], parent: null },
        { id: 'o2', name: 'Logo', fonts: ['k0'], parent: 'o1' },
        { id: 'o3', name: 'İkon', fonts: ['k1'], parent: 'o2' },
        { id: 'o4', name: 'Müşteri B', fonts: [], parent: null },
        { id: 'o5', name: 'Logo', fonts: ['k2'], parent: 'o4' }
      ]);
      fs.writeFileSync(path.join(sync, 'swashly-sync.json'), JSON.stringify({ version: 1, updated: 1, collections: org.exportEntries(other, id => key(+id.slice(1))), favorites: [], tags: {} }));
      // Eski bilgisayar (1.4.0): alt koleksiyonu düz adla görüyor, ona font eklemiş; kendi koleksiyonu var.
      fs.writeFileSync(path.join(sync, 'grafideir-sync.json'), JSON.stringify({ version: 1, updated: 2, collections: [{ name: 'Müşteri A › Logo', fonts: [key(3)] }, { name: 'Eski', fonts: [key(3)] }], favorites: [], tags: {} }));
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], settings: { syncFolder: sync } });
      return { sync, keys: files.map((f, i) => key(i)), ids: files.map(f => fontId(f.file)), uids: other.map(c => c.uid) };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const s1 = (await window.api.init()).state.collections;
          const r = await window.api.syncNow();
          const s2 = (await window.api.init()).state.collections;
          return { s1, s2, error: r && r.error || null };
        }
      },
      { wait: 500, js: () => true }
    ],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'senkron');
      const v = ctx.vars;
      const pathsOf = cols => { const by = new Map(cols.map(c => [c.id, c])); return cols.map(c => { const n = [c.name]; let p = c.parent; for (let k = 0; p && k < 10; k++) { const pc = by.get(p); if (!pc) break; n.unshift(pc.name); p = pc.parent; } return n.join(' › '); }); };
      const s1 = o.s1 || [], s2 = o.s2 || [];
      const p1 = pathsOf(s1);
      t.equal(JSON.stringify([...p1].sort()), JSON.stringify(['Eski', 'Müşteri A', 'Müşteri A › Logo', 'Müşteri A › Logo › İkon', 'Müşteri B', 'Müşteri B › Logo']), 'ağaç geldi, 1.4.0 dosyası çift oluşturmadı (' + p1.join(', ') + ')');
      const at = (cols, p) => cols[pathsOf(cols).indexOf(p)] || {};
      t.equal(JSON.stringify([...(at(s1, 'Müşteri A › Logo').fonts || [])].sort()), JSON.stringify([v.ids[0], v.ids[3]].sort()), 'Müşteri A › Logo: iki bilgisayarın fontları birleşti');
      t.equal(JSON.stringify(at(s1, 'Müşteri B › Logo').fonts), JSON.stringify([v.ids[2]]), 'Müşteri B › Logo ayrı kaldı');
      t.ok(['Müşteri A', 'Müşteri A › Logo', 'Müşteri A › Logo › İkon', 'Müşteri B', 'Müşteri B › Logo'].every((p, i) => at(s1, p).uid === v.uids[i]), 'kalıcı kimlikler öbür bilgisayarınkiyle aynı');
      t.equal(o.error, null, 'Şimdi eşitle hatasız');
      t.equal(JSON.stringify([...pathsOf(s2)].sort()), JSON.stringify([...p1].sort()), 'yeniden eşitlemek çoğaltmadı');
      const read = n => { try { return JSON.parse(fs.readFileSync(path.join(v.sync, n), 'utf8')); } catch { return null; } };
      const fresh = read('swashly-sync.json'), old = read('grafideir-sync.json');
      const logo = ((fresh && fresh.collections) || []).find(e => e.name === 'Müşteri A › Logo') || {};
      t.ok(logo.short === 'Logo' && logo.id === v.uids[1] && typeof logo.parent === 'string', 'yazılan senkron dosyasında alt koleksiyon bilgisi var');
      const oldView = legacy.collections((old && old.collections) || []);
      t.equal(JSON.stringify(oldView.map(c => c.name).sort()), JSON.stringify([...p1].sort()), '1.4.0 eski adlı dosyada düz yolları görüyor');
      const oldLogo = oldView.find(c => c.name === 'Müşteri A › Logo') || { fonts: [] };
      t.ok(oldLogo.fonts.includes(v.keys[0]) && oldLogo.fonts.includes(v.keys[3]), '1.4.0 için fontlar eksiksiz');
      const disk = oldVersionRoundtrip(readLib(ctx));
      t.equal(JSON.stringify(disk.collections.map(c => c.name).sort()), JSON.stringify([...p1].sort()), 'library.json eski sürümde düz yollarla açılıyor');
    }
  }
];
