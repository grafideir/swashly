// Metne göre süzme, sırayla okuma ve font seçimini geri alma.
const fs = require('fs');
const path = require('path');

function prepare(ctx, en = false) {
  const root = path.join(ctx.dir, 'Aileler');
  fs.mkdirSync(root);
  for (const name of ['arial', 'arialbd', 'georgia', 'constan', 'pala', 'times', 'segoeui', 'calibri', 'consola', 'verdana']) {
    const file = name + '.ttf';
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', file), path.join(root, file));
  }
  ctx.writeLibrary({ folders: [{ id: 'a', path: root }], settings: { lang: en ? 'en' : 'tr' } });
  return { en };
}

module.exports = [
  {
    name: 'metne uygun: sırayı koru, okunamayanı atla, yeterli sonuçta dur',
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { textMatches } = await import('./coverage.js');
      const items = Array.from({ length: 10000 }, (_, id) => ({ rep: { id: String(id), source: 'local' } }));
      let calls = 0;
      const list = textMatches(items, [304, 8594], async (id, cps) => {
        calls++;
        if (cps.join() !== '304,8594') throw Error('farklı metin');
        if (id === '1') return null;
        if (id === '2') throw Error('taşındı');
        return id === '4' ? [8594] : [];
      });
      await list.fill(4, () => true);
      const page1 = [list.matches.map(x => x.rep.id).join(), list.unread, calls];
      await list.fill(7, () => true);
      await list.fill(4, () => true);
      return { page1, calls, checked: list.checked, count: list.matches.length };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'sıralı okuma');
      t.equal(a.page1?.[0], '0,3,5,6', 'yalnız doğrulanmış aileler, aday sırasıyla');
      t.equal(a.page1?.[1], 2, 'okunamayan sayısı');
      t.equal(a.page1?.[2], 7, 'bir sayfa ve sonraki ilk aday kadar okuma');
      t.ok(a.calls === 10 && a.checked === 10 && a.count === 7, 'ilerle ve geri dön, tekrar okuma');
    }
  },
  {
    name: 'metne uygun: iptal edilen işlemin geç yanıtı yok sayılır',
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { textMatches } = await import('./coverage.js');
      const font = { rep: { id: 'x', source: 'local' } };
      let active = true, finish, calls = 0, updates = 0;
      const list = textMatches([font, font], [321], () => {
        calls++;
        return new Promise(r => { finish = r; });
      });
      const first = list.fill(4, () => active, () => updates++);
      active = false;
      finish([]);
      await first;
      return { calls, updates, matches: list.matches.length };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'bekleyen yanıt');
      t.ok(a.calls === 1 && !a.updates && !a.matches, 'iptal sonrası durdu');
    }
  },
  ...[false, true].map(en => ({
    name: 'metne uygun: gerçek metin, sayfalar, alan ve ölçüler ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { return prepare(ctx, en); },
    steps: [{ js: async ({en}, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      const pages = await import('./pages.js');
      const { similar } = await import('./discovery.js');
      const $ = q => document.querySelector(q);
      const cards = () => [...document.querySelectorAll('#pairResults [data-suggest]')].map(b => b.dataset.suggest);
      const ready = () => $('#pairResults').getAttribute('aria-busy') === 'false';
      const head = S.famByKey.get('local|Georgia');
      pages.openPair([head, S.famByKey.get('local|Arial')]);
      $('#pairPage').style.width = '565px';
      const toggle = $('#pairMatch');
      if (!toggle) throw Error('Metin filtresi yok');
      const label = toggle.labels[0].textContent.trim();
      const input = $('[data-pair-text=head]');
      const type = str => { input.textContent = str; input.dispatchEvent(new Event('input')); };
      const start = !toggle.checked && cards().length === 3;
      const all = similar(head.rep, S.families);
      const expected = all.filter(f => ['Arial','Times New Roman','Segoe UI','Calibri','Consolas'].includes(f.family)).map(f => f.key);
      type('Şehir '.repeat(19) + '→');
      toggle.click();
      await h.until(() => ready() && !$('#pairPager').hidden, 3000);
      const first = cards();
      $('#pairNext').focus(); $('#pairNext').click();
      await h.until(() => ready() && $('#pairNext').disabled, 3000);
      const both = first.concat(cards());
      const final = document.activeElement === $('#pairPrev') && $('#pairCount').textContent === '4–5 / 5';
      $('#pairPrev').click();
      const prev = cards().join() === first.join();
      $('#pairFilters').click();
      const m = $('#pairLimits [data-measure="x0"]');
      m.value = 300; m.dispatchEvent(new Event('input',{bubbles:true}));
      const excluded = !cards().length && !$('#pairClear').hidden;
      m.value = ''; m.dispatchEvent(new Event('input',{bubbles:true}));
      await h.until(() => ready() && cards().length, 3000);
      input.focus();
      type('İstanbul 🛸');
      const none = await h.until(() => ready() && !cards().length && $('#pairResults').innerText.includes(en?'No suggestion':'Öneriler'), 3000);
      const focus = document.activeElement === input;
      $('#pairTarget').value='body'; $('#pairTarget').dispatchEvent(new Event('change'));
      const body = await h.until(() => ready() && cards().length === 3 && $('[data-suggest] .pair-sample').textContent.includes(en?'ferry':'vapur'), 3000);
      const fits = [...document.querySelectorAll('#pairPage .page-head,.pair-wrap')].every(e => e.scrollWidth <= e.clientWidth + 1);
      $('#pairClear').click();
      const cleared = !toggle.checked && $('#pairClear').hidden && cards().length === 3;
      return { label, start, ordered: expected.length === 5 && both.join() === expected.join(), final, prev, excluded, none, focus, body, fits, cleared, active: S.activeSet.size };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'süzme');
      t.equal(a.label, en ? 'Supports my text' : 'Metnime uygun', 'dil');
      for (const k of ['start','ordered','final','prev','excluded','none','focus','body','fits','cleared']) t.ok(a[k], k);
      t.equal(a.active, 0, 'etkinleştirme yapılmadı');
    }
  })),
  {
    name: 'metne uygun: boş metin, sınır, hızlı yazma ve yeniden tarama',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, replaceFonts } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = q => document.querySelector(q);
      pages.openPair([S.famByKey.get('local|Georgia')]);
      const input = $('[data-pair-text=head]'), box = $('#pairResults');
      const type = s => { input.textContent = s; input.dispatchEvent(new Event('input')); };
      const count = () => box.querySelectorAll('[data-suggest]').length;
      type('  \n'); $('#pairMatch').click();
      const empty = !count() && box.innerText.includes('metin');
      type(Array.from({length:513},(_,i)=>String.fromCodePoint(i+0x4e00)).join(''));
      const limit = await h.until(() => !count() && box.innerText.includes('512'), 2500);
      type('🛸'); type('İki şehir →'); type('İki şehir →→');
      const live = await h.until(() => count() === 3 && $('.pair-sample').innerText.includes('→→'), 2500);
      type('🛸');
      const clean = !count() && $('#pairPager').hidden;
      $('#pairMatch').click();
      await h.sleep(280);
      const off = count() === 3 && !$('#pairMatch').checked;
      type('İki şehir →'); $('#pairMatch').click();
      replaceFonts(S.fonts.filter(f => ['Georgia','Times New Roman','Constantia'].includes(f.family)));
      pages.onLibraryChange();
      const fresh = await h.until(() => count() === 1 && $('[data-suggest]').dataset.suggest === 'local|Times New Roman' && $('#pairPager').hidden, 2500);
      $('#pairReset').click();
      return {empty, limit, live, clean, off, fresh, reset: !$('#pairMatch').checked && count() === 2};
    } }],
    check(r,t) {
      const a = t.step(r, 0, 'metin değişikliği');
      for (const k of ['empty','limit','live','clean','off','fresh','reset']) t.ok(a[k], k);
    }
  },
  {
    name: 'metne uygun: geri alınca öneri sayfasını hatırla ve son 20 seçimle sınırla',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = q => document.querySelector(q);
      pages.openPair([S.famByKey.get('local|Georgia')]);
      const loaded = () => $('#pairResults').getAttribute('aria-busy') === 'false' && !!$('[data-suggest]');
      const wait = () => h.until(loaded, 3000, 25);
      const undo = $('#pairUndo'), redo = $('#pairRedo');
      $('#pairMatch').click(); await wait();
      $('#pairNext').click(); await wait();
      const second = $('[data-suggest]').dataset.suggest;
      $('[data-suggest]').click(); await wait();
      undo.focus(); undo.click(); await wait();
      const restored = $('[data-suggest]').dataset.suggest === second && $('#pairCount').textContent.startsWith('4–6');
      const keyboard = document.activeElement === redo;
      redo.click(); await wait();
      $('#pairMatch').click();
      undo.click();
      const fresh = $('#pairCount').textContent.startsWith('1–3');
      $('#pairReset').click();
      for (let i = 0; i < 23; i++) $('#pairSwap').click();
      let steps = 0;
      while (!undo.disabled && steps < 25) { undo.click(); steps++; }
      return { restored, keyboard, fresh, steps };
    } }],
    check(r,t) {
      const a = t.step(r, 0, 'sayfaya dönüş');
      t.ok(a.restored, 'ikinci sayfaya dönüldü');
      t.ok(a.keyboard, 'geçmiş düğmeleri arasında odak korundu');
      t.ok(a.fresh, 'filtre değiştiğinde başa dönüldü');
      t.equal(a.steps, 20, 'geçmiş sınırı');
    }
  },
  {
    name: 'metne uygun: aile, stil, öneri ve yer değiştirmeyi metne dokunmadan geri al',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, replaceFonts } = await import('./state.js');
      const pages = await import('./pages.js');
      const $ = q => document.querySelector(q);
      pages.openPair(['Georgia','Arial'].map(n => S.famByKey.get('local|'+n)));
      const undo = $('#pairUndo'), redo = $('#pairRedo');
      if (!undo || !redo) throw Error('Seçim geçmişi yok');
      const initial = undo.disabled && redo.disabled;
      const ids = () => ['head','body'].map(r => $('[data-pair-style='+r+']').value).join();
      const change = (el,v) => { el.value = v; el.dispatchEvent(new Event('change')); };
      const history = [ids()];
      const style = $('[data-pair-style=body]');
      change(style,style.options[1].value); history.push(ids());
      change($('#pair-head'),'local|Times New Roman'); history.push(ids());
      $('#pairSwap').click(); history.push(ids());
      $('[data-suggest]').click(); history.push(ids());
      const edit = $('[data-pair-text=head]');
      edit.textContent='Bu yazı kalsın'; edit.dispatchEvent(new Event('input'));
      const size = $('[data-pair-size=head]');
      size.value = 61; size.dispatchEvent(new Event('input'));
      $('#pairTheme').click();
      const reverse = history.slice(0,-1).reverse().every(x => { undo.click(); return ids() === x; });
      const forward = undo.disabled && history.slice(1).every(x => { redo.click(); return ids() === x; });
      const kept = redo.disabled && edit.textContent === 'Bu yazı kalsın' && edit.style.fontSize === '61px' && $('#pairPaper').classList.contains('dark');
      undo.click(); change($('#pair-head'),'local|Georgia');
      const branch = redo.disabled && !undo.disabled;
      replaceFonts(S.fonts.filter(x => x.family === 'Georgia' || x.family === 'Arial'));
      pages.onLibraryChange();
      let available = true;
      for (let i=0;i<10&&!undo.disabled;i++) {
        undo.click();
        available &&= ['head','body'].every(r => S.byId.has($('[data-pair-style='+r+']').value));
      }
      $('#pairReset').click();
      return { initial, reverse, forward, kept, branch, available, reset: undo.disabled && redo.disabled };
    } }],
    check(r,t) {
      const a = t.step(r, 0, 'seçim geçmişi');
      for (const k of ['initial','reverse','forward','kept','branch','available','reset']) t.ok(a[k], k);
    }
  }
];
