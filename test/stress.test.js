// Yoğun kullanım testleri (npm run test:stress). Yavaştır: Windows her font ekleme/kaldırma
// işlemini sırayla yapar (~0,5 sn/font), büyük belge testi geçici klasöre ~300 MB yazar.
const path = require('path');
const { uniqueFonts, bigDocument } = require('./fixtures');

const BULK = +(process.env.GFL_STRESS_FONTS || 120);

module.exports = [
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
