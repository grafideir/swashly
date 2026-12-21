// 1.5.0 düzen özellikleri: klasör ağacı, alt koleksiyonlar ve eski sürümlerle uyum.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');

const readLib = ctx => JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8'));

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
  }
];
