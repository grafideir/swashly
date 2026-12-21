// Yoğun kullanım testleri (npm run test:stress). Yavaştır: Windows her font ekleme/kaldırma
// işlemini sırayla yapar (~0,5 sn/font), büyük belge testi geçici klasöre ~300 MB yazar.
const fs = require('fs');
const path = require('path');
const { uniqueFonts, bigDocument } = require('./fixtures');

const BULK = +(process.env.GFL_STRESS_FONTS || 120);

// Büyük kitaplık: 10 × 10 × 10 = 1000 yaprak klasör (toplam 1110 klasör), her birinde 10 dosya.
// Dosyalar gerçek font değildir; tarama önbelleği önceden yazıldığı için hiçbiri ayrıştırılmaz.
function bigLibrary(root, cachePath) {
  const cache = {};
  let n = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) for (let k = 0; k < 10; k++) {
    const dir = path.join(root, 'Grup ' + i, 'Alt ' + j, 'Klasör ' + k);
    fs.mkdirSync(dir, { recursive: true });
    for (let x = 0; x < 10; x++) {
      const file = path.join(dir, `f${x}.ttf`);
      fs.writeFileSync(file, 'x');
      const st = fs.statSync(file);
      const fam = 'Big' + String(n++).padStart(5, '0');
      cache[file] = { m: st.mtimeMs, s: st.size, faces: [{ id: 'l:' + file + '#0', source: 'local', path: file, index: 0, family: fam, style: 'Regular', fullName: fam + ' Regular', psName: fam + '-Regular', weight: 400, italic: false, format: 'TTF', collection: false, variable: false, axes: [], monospace: false, category: '', designer: '', glyphs: 0 }] };
    }
  }
  fs.writeFileSync(cachePath, JSON.stringify(cache));
  return n;
}

module.exports = [
  {
    name: 'yoğun: 10.000 font / 1.000 alt klasör kenar çubuğu',
    group: 'stress',
    timeout: 300,
    prepare(ctx) {
      const root = path.resolve(ctx.dir, 'big');
      fs.mkdirSync(ctx.userData, { recursive: true });
      const n = bigLibrary(root, path.join(ctx.userData, 'scan-cache.json'));
      ctx.writeLibrary({ folders: [{ id: 'f1', path: root }] });
      return { n };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const st = await import('./state.js');
          const app = await import('./app.js');
          await h.until(() => st.S.fonts.length === v.n, 60000);
          const time = fn => { const t = performance.now(); fn(); return performance.now() - t; };
          const avg = (fn, k = 5) => { let s = 0; for (let i = 0; i < k; i++) s += time(fn); return s / k; };
          const closed = avg(() => app.renderSidebar());
          // Ağacın tamamını aç.
          const open = {};
          const walk = (node, fid) => { open['f:' + fid + '|' + node.key] = true; for (const c of node.children.values()) walk(c, fid); };
          for (const [fid, node] of st.folderTree()) walk(node, fid);
          st.S.st.settings.open = open;
          const opened = avg(() => app.renderSidebar());
          const items = document.querySelectorAll('#foldersNav .side-item').length;
          // Bir yaprak klasörü seçip etkinlik değişince kenar çubuğunu yeniden çizme.
          const leaf = [...document.querySelectorAll('#foldersNav .side-item')].pop();
          leaf.click();
          const leafRows = st.visibleFamilies().length;
          const toggled = avg(() => st.emit('active'));
          // Arama kutusuna yazma: her tuşta olay işleme süresi ve listenin yeniden kurulması.
          const search = document.getElementById('search');
          const tick = h.ticker();
          let maxKey = 0;
          const t0 = performance.now();
          for (const q of ['b', 'bi', 'big', 'big0', 'big00', 'big001', 'big0012', 'big00', 'big', '']) {
            const t = performance.now();
            search.value = q;
            search.dispatchEvent(new Event('input'));
            maxKey = Math.max(maxKey, performance.now() - t);
            await h.sleep(120);
          }
          const sec = (performance.now() - t0) / 1000;
          const ticks = tick.stop();
          const layout = avg(() => app.layoutList(true), 3);
          return { fonts: st.S.fonts.length, closed, opened, items, leafRows, toggled, maxKey, ticks, sec, layout };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'büyük kitaplık');
      t.equal(a.fonts, 10000, '10.000 font yüklendi');
      t.equal(a.items, 1111, 'tüm ağaç açıkken 1 kök + 1110 alt klasör');
      t.equal(a.leafRows, 10, 'yaprak klasör 10 fontu süzüyor');
      t.ok(a.closed < 60, `kapalı ağaç çizimi ${(a.closed || 0).toFixed(1)} ms`);
      t.ok(a.opened < 300, `açık ağaç (1111 öğe) çizimi ${(a.opened || 0).toFixed(1)} ms`);
      t.ok(a.toggled < 400, `etkinlik değişince yeniden çizim ${(a.toggled || 0).toFixed(1)} ms`);
      t.ok(a.maxKey < 50, `arama kutusunda tuş başına en fazla ${(a.maxKey || 0).toFixed(1)} ms`);
      t.ok(a.layout < 300, `aramalı liste kurulumu ${(a.layout || 0).toFixed(1)} ms`);
      t.ok(a.ticks >= a.sec * 10 * 0.5, `yazarken arayüz donmadı (${a.ticks} zamanlayıcı / ${(a.sec || 0).toFixed(1)} sn)`);
    }
  },
  {
    // 200 dal × 5 düzey = 1.000 koleksiyon, her birinde 50 font kaydı; ağacın tamamı açık.
    name: 'yoğun: 1.000 koleksiyonluk ağaç',
    group: 'stress',
    timeout: 120,
    prepare(ctx) {
      const org = require('../src/organize');
      const cols = [];
      for (let b = 0; b < 200; b++) for (let d = 0; d < 5; d++) {
        cols.push({ id: `k${b}_${d}`, name: `Dal ${b} / ${d}`, fonts: Array.from({ length: 50 }, (_, i) => `l:C:\\yok\\${b}_${d}_${i}.ttf#0`), parent: d ? `k${b}_${d - 1}` : null });
      }
      const mem = { collections: org.fromUi([], cols) };
      ctx.writeLibrary({ collections: org.toDisk(mem).collections, settings: { open: Object.fromEntries(cols.map(c => ['c:' + c.id, true])) } });
      fs.writeFileSync(path.join(ctx.userData, 'library-extra.json'), JSON.stringify(org.sideOf(mem)));
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const st = await import('./state.js');
          const app = await import('./app.js');
          const time = fn => { const t = performance.now(); fn(); return performance.now() - t; };
          const avg = (fn, k = 5) => { let s = 0; for (let i = 0; i < k; i++) s += time(fn); return s / k; };
          const render = avg(() => app.renderSidebar());
          const items = document.querySelectorAll('#collectionsNav .side-item').length;
          const deep = [...document.querySelectorAll('#collectionsNav .side-item')].pop();
          const menu = avg(() => deep.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 60, clientY: 200 })));
          const targets = document.querySelectorAll('#menu .mi').length;
          const check = avg(() => st.canMoveCollection('k0_0', 'k1_0'), 20);
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          return { n: st.S.st.collections.length, render, items, menu, targets, check };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'koleksiyon ağacı');
      t.equal(a.n, 1000, '1.000 koleksiyon yüklendi');
      t.equal(a.items, 1000, 'açık ağaçta 1.000 öğe');
      t.ok(a.render < 300, `kenar çubuğu çizimi ${(a.render || 0).toFixed(1)} ms`);
      t.ok(a.menu < 300, `en derin koleksiyonun menüsü ${(a.menu || 0).toFixed(1)} ms`);
      t.ok(a.targets > 0, 'menü açıldı');
      t.ok(a.check < 20, `sürüklerken taşıma denetimi ${(a.check || 0).toFixed(2)} ms`);
    }
  },
  {
    name: `yoğun: ${BULK} fontu toplu etkinleştirme`,
    group: 'stress',
    timeout: 60 + BULK * 3,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'bulk');
      uniqueFonts(dir, BULK, 'Gb');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
      return {};
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const ids = h.local(await window.api.init()).map(f => f.id);
          const tick = h.ticker();
          const t = performance.now();
          // Uzun işlem sürerken arayüz komutları da yanıt vermeli.
          const probe = (async () => { await h.sleep(1500); const t1 = performance.now(); await window.api.details(ids[ids.length - 1]); return performance.now() - t1; })();
          const on = await window.api.activate(ids, true);
          const sec = (performance.now() - t) / 1000;
          const ticks = tick.stop();
          const off = await window.api.activate(ids, false);
          return { ids: ids.length, active: on.active.length, errors: on.errors.length, sec, ticks, probeMs: await probe, after: off.active.length };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'toplu etkinleştirme');
      t.equal(a.ids, BULK, 'tüm fontlar tarandı');
      t.equal(a.active, BULK, 'tüm fontlar etkinleştirildi');
      t.equal(a.errors, 0, 'etkinleştirmede hata yok');
      t.ok(a.ticks >= a.sec * 10 * 0.5, `arayüz donmadı (${a.ticks} zamanlayıcı / ${(a.sec || 0).toFixed(1)} sn)`);
      t.ok(a.probeMs < 3000, `etkinleştirme sürerken ayrıntılar ${Math.round(a.probeMs)} ms'de açıldı`);
      t.equal(a.after, 0, 'tümü devre dışı bırakıldı');
    }
  },
  {
    name: 'yoğun: eşzamanlı istekler',
    group: 'stress',
    timeout: 180,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'conc');
      uniqueFonts(dir, 40, 'Gk');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
      return {};
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const ids = h.local(await window.api.init()).map(f => f.id);
          // Aynı anda 40 ayrı istek: biri diğerinin sonucunu ezmemeli.
          await Promise.all(ids.map(id => window.api.activate([id], true)));
          const mid = (await window.api.init()).state.active.length;
          // Açma ve kapama iç içe: son istek kazanmalı.
          await Promise.all(ids.flatMap(id => [window.api.activate([id], true), window.api.activate([id], false)]));
          const end = (await window.api.init()).state.active.length;
          return { ids: ids.length, mid, end };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'eşzamanlı');
      t.equal(a.mid, a.ids, `eşzamanlı 40 isteğin hepsi kaydedildi (${a.mid}/${a.ids})`);
      t.equal(a.end, 0, 'iç içe açma/kapama sonunda hepsi kapalı');
    }
  },
  {
    name: 'yoğun: 300 MB belgeyle otomatik etkinleştirme',
    group: 'stress',
    timeout: 240,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      const [font] = uniqueFonts(dir, 1, 'Gd');
      const doc = path.join(ctx.dir, 'huge.svg');
      bigDocument(doc, 300, font.family);
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
      return { doc };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const tick = h.ticker();
          const t = performance.now();
          const r = await window.api.autoPaths([v.doc]);
          const sec = (performance.now() - t) / 1000;
          const ticks = tick.stop();
          const off = await window.api.activate(r.ids, false);
          return { found: r.ids.length, sec, ticks, after: off.active.length };
        }
      },
      { js: async () => ({ alive: !!(await window.api.init()) }) }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'büyük belge');
      t.equal(a.found, 1, 'belgenin sonundaki font bulundu ve etkinleştirildi');
      t.ok(a.sec < 90, `tarama ${(a.sec || 0).toFixed(1)} sn sürdü`);
      t.ok(a.ticks >= a.sec * 10 * 0.5, 'tarama sırasında arayüz donmadı');
      t.ok(t.step(r, 1, 'sonrası').alive, 'uygulama çökmedi (bellek taşması yok)');
    }
  },
  {
    name: 'yoğun: arayüz (arama, kaydırıcı, kaydırma, glif araması)',
    group: 'stress',
    timeout: 180,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'ui');
      uniqueFonts(dir, 200, 'Gu');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
      return {};
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const search = document.getElementById('search');
          let t = performance.now();
          for (const q of ['g', 'gu', 'gu0', 'gu01', 'x', '', 'gu1', 'gu2', 'zz', '']) { search.value = q; search.dispatchEvent(new Event('input')); await h.sleep(30); }
          const searchMs = performance.now() - t;
          const slider = document.getElementById('sizeSlider');
          t = performance.now();
          for (let i = 0; i < 300; i++) { slider.value = 8 + (i % 190); slider.dispatchEvent(new Event('input')); if (i % 20 === 0) await h.sleep(0); }
          await h.sleep(100);
          const sliderMs = performance.now() - t;
          const list = document.querySelector('.list, #list, .scroller') || document.scrollingElement;
          t = performance.now();
          for (let i = 0; i < 60; i++) { list.scrollTop += 400; await new Promise(r => requestAnimationFrame(r)); }
          const scrollMs = performance.now() - t;
          t = performance.now();
          const glyphs = await window.api.glyphSearch([0x011f]); // ğ
          const glyphMs = performance.now() - t;
          return { searchMs, sliderMs, scrollMs, glyphMs, glyphs: glyphs.length, rows: document.querySelectorAll('.row,.card').length, heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0 };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'arayüz');
      t.ok(a.searchMs < 5000, `10 arama ${Math.round(a.searchMs)} ms`);
      t.ok(a.sliderMs < 5000, `300 kaydırıcı olayı ${Math.round(a.sliderMs)} ms`);
      t.ok(a.scrollMs < 10000, `60 kare kaydırma ${Math.round(a.scrollMs)} ms`);
      t.ok(a.glyphMs < 15000, `200 fontta glif araması ${Math.round(a.glyphMs)} ms`);
      t.equal(a.glyphs, 200, '"ğ" içeren 200 font bulundu');
      t.ok(a.rows < 200, `liste sanal: DOM'da yalnızca ${a.rows} satır`);
      t.ok(a.heapMB < 300, `bellek ${a.heapMB.toFixed(0)} MB`);
    }
  }
];
