// Ayrı profildeki çiftler. Metni, yıldızları ve dosya eksiklerini birbirinden ayır.
const fs = require('fs');
const path = require('path');
const file = ctx => path.join(ctx.userData, 'pairings.json');
const read = ctx => JSON.parse(fs.readFileSync(file(ctx), 'utf8'));

function prepare(ctx, en = false) {
  const root = path.join(ctx.dir, 'Örnek');
  fs.mkdirSync(root);
  for (const name of ['arial', 'georgia', 'verdana']) {
    const filename = name + '.ttf';
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', filename), path.join(root, filename));
  }
  ctx.writeLibrary({ folders: [{ id: 'a', path: root }], settings: { lang: en ? 'en' : 'tr' } });
  const id = f => 'l:' + path.join(root, f + '.ttf') + '#0';
  const pair = (name, h, b) => ({ name, ids: { head: id(h), body: id(b) }, size: { head: 46, body: 18 }, leading: 1.6, dark: false });
  const items = [
    pair('Başlık eksiği', 'georgia', 'arial'),
    pair('Gövde eksiği', 'arial', 'georgia'),
    { ...pair('İzmir', 'arial', 'arial'), starred: true },
    { ...pair('Kaybolan', 'yok', 'arial'), starred: true },
    pair('Uzak', 'arial', 'arial'),
    ...Array.from({ length: 195 }, (_, i) => pair('Afiş ' + (i + 1), 'arial', 'arial'))
  ];
  items[4].ids.head = 'g:Deneme:regular';
  fs.writeFileSync(file(ctx), JSON.stringify(items));
  return { first: items[0], second: items[1], en };
}

async function gallery({en}, h) {
  await h.booted();
  const { S } = await import('./state.js');
  const pages = await import('./pages.js');
  const $ = s => document.querySelector(s);
  pages.openPair();
  await h.until(() => !$('#pairSave').disabled, 2000);
  S.byId.set('g:Deneme:regular', { source: 'google', id: 'g:Deneme:regular', family: 'Deneme', style: 'Regular' });
  const put = (s, text) => {
    const el = $(s);
    if (el.isContentEditable) el.textContent = text;
    else el.value = text;
    el.dispatchEvent(new Event('input'));
  };
  put('[data-pair-text=head]', 'Başlık '.repeat(45) + '→');
  put('[data-pair-text=body]', 'Özel gövde →');
  $('#pairBrowse').click();
  const toggle = $('#pairFits'), stars = $('#pairStars'), box = $('#pairCards');
  if (!toggle || !stars) throw Error('Çift filtreleri yok');
  const ready = () => box.getAttribute('aria-busy') === 'false';
  const names = () => [...box.querySelectorAll('strong')].map(el => el.textContent);
  const type = text => put('#pairQuery', text);
  const first = s => box.children[0].querySelector(s);
  const second = s => box.children[1].querySelector(s);
  const missing = await h.until(() => first('[data-mini-check=head]')?.innerText.includes('→') &&
    second('[data-mini-check=body]')?.innerText.includes('→'), 3000);
  const states = first('[data-mini-check=body]')?.dataset.status === 'ok' &&
    second('[data-mini-check=head]')?.dataset.status === 'ok' && first('[data-mini-check=head]')?.title.includes('U+2192');
  const label = toggle.labels[0].textContent.trim();
  const starLabel = stars.labels[0].textContent.trim();
  toggle.click();
  const matches = await h.until(() => ready() && names()[0] === 'İzmir' && $('#pairTotal').innerText.includes('/ 196'), 3000);
  $('#pairPageNext').click();
  const next = await h.until(() => ready() && names()[0] === 'Afiş 6', 1000);
  stars.click();
  const both = await h.until(() => ready() && names().join() === 'İzmir', 1000);
  $('#pairMissingOnly').click();
  const lost = !toggle.checked && stars.checked && names().join() === 'Kaybolan';
  toggle.click();
  type('yok'); type('izmir'); type('başlık'); type('izmir');
  const latest = await h.until(() => ready() && names().join() === 'İzmir' && !$('#pairMissingOnly').checked, 2000);
  type('Afiş');
  await h.until(() => ready() && !$('#pairEmpty').hidden, 1000);
  $('#pairClearQuery').click();
  const reset = !toggle.checked && !stars.checked && !$('#pairQuery').value && names().length === 6;
  const remote = (await import('./fontload.js')).faceState(S.byId.get('g:Deneme:regular'));
  return { missing, states, label, starLabel, matches, next, both, lost, latest, reset, remote, active: S.activeSet.size };
}

module.exports = [
  ...[false, true].map(en => ({
    name: 'çift süzme: başlık, gövde, gerçek harfler, yıldızlılar ve arama ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { return prepare(ctx, en); },
    steps: [{ js: gallery }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'kartlar');
      t.equal(a.label, en ? 'Supports my text' : 'Metnime uygun', 'uyum dili');
      t.equal(a.starLabel, en ? 'Starred' : 'Yıldızlılar', 'yıldız dili');
      for (const k of ['missing','states','matches','next','both','lost','latest','reset']) t.ok(a[k], k);
      t.ok(a.remote === 'idle' && a.active === 0, 'indirme veya etkinleştirme yok');
      t.ok(!fs.readFileSync(file(ctx), 'utf8').includes('Özel gövde') && read(ctx).length === 200, 'örnek yazılmaz');
    }
  })),
  {
    name: 'çift süzme: yıldıza ekle ve çıkar, sayfa, odak, kayıt ve canlı karşılaştırma',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js'), $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      $('#pairCompare').click();
      $('#pairBrowse').click();
      const stars = $('#pairStars');
      if (!stars) throw Error('Yıldız düğmesi yok');
      const star = () => $('#pairCards [data-action=star]');
      $('#pairPageNext').click();
      const name = $('#pairCards strong').textContent;
      star().focus(); star().click();
      const added = await h.until(() => star()?.getAttribute('aria-pressed') === 'true' &&
        document.activeElement === star() && $('#pairTotal').innerText.startsWith('7'), 2000);
      stars.click();
      const filtered = $('#pairTotal').innerText.includes('/ 3') && $('#pairCards').innerText.includes(name);
      // Yeniden çizilen kartın düğmesine klavyeyle gelmiş gibi odaklan.
      star().focus(); star().click();
      const removed = await h.until(() => $('#pairTotal').innerText.includes('/ 2') && document.activeElement === star(), 2000);
      $('#pairGalleryClose').click();
      const list = $('#pairSaved');
      return { added, filtered, removed, name, option: [...list.options].find(o => o.value === name)?.text.includes('★'),
        kept: list.value === 'Başlık eksiği' && !$('#pairReferencePaper').hidden };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'yıldız');
      for (const k of ['added','filtered','removed','kept','option']) t.ok(a[k], k);
      const items = read(ctx);
      t.ok(items[6].starred === true && items[6].name === a.name && !('starred' in items[2]) && items[3].starred, 'sıra ve disk');
    }
  },
  {
    name: 'çift süzme: yıldız alanını doğrula, adı ve eksik stili değişince koru',
    prepare(ctx) {
      const vars = prepare(ctx);
      const items = read(ctx);
      items[1].starred = 'false';
      fs.writeFileSync(file(ctx), JSON.stringify(items));
      return vars;
    },
    steps: [{ js: async ({ first, second }, h) => {
      await h.booted();
      const api = window.api.pairings;
      const initial = (await api()).items;
      const bad = await Promise.all([null, 'true', 1, {}, []].map(starred => api('star', { previous: first.name, starred })));
      const valid = await api('star', { previous: first.name, starred: true, text: 'Mahrem', ids: {}, leading: 2 });
      await api('rename', { previous: first.name, name: 'Yeni' });
      await api('repair', { previous: 'Kaybolan', ids: { head: second.ids.head } });
      const stale = await api('star', { previous: first.name, starred: false });
      return { valid: !!valid.items?.[0].starred, rejects: !!stale.error && bad.every(a => !!a.error),
        initial: !!initial[2]?.starred && !('starred' in initial[1]) };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'kayıt');
      t.ok(a.valid && a.rejects && a.initial, 'yalnızca geçerli işaret');
      const items = read(ctx);
      t.equal(JSON.stringify(items[0]), JSON.stringify({ ...ctx.vars.first, name: 'Yeni', starred: true }), 'tasarım aynı');
      t.ok(items[3].starred && items[3].ids.head === ctx.vars.second.ids.head, 'onarımda yıldız kalır');
    }
  },
  {
    name: 'çift süzme: yıldız yazılamazsa görünüm ve disk korunur',
    prepare(ctx) { const v = prepare(ctx); fs.mkdirSync(file(ctx) + '.tmp'); return v; },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js'), $ = s => document.querySelector(s);
      pages.openPair(); await h.until(() => !$('#pairSave').disabled, 2000);
      $('#pairBrowse').click();
      const star = $('#pairCards [data-action=star]');
      if (!star) throw Error('Yıldız düğmesi yok');
      star.click();
      const error = await h.until(() => $('#pairStarError').innerText.includes('kaydedilemedi'), 2000);
      return error && star.getAttribute('aria-pressed') === 'false' && !star.disabled && !(await window.api.pairings()).items[0].starred;
    } }],
    check(r, t, ctx) {
      t.ok(t.step(r, 0, 'yazma hatası'), 'tekrar denenebilir');
      t.ok(!read(ctx)[0].starred, 'disk değişmedi');
    }
  },
  {
    name: 'çift süzme: boş metin, 512 sınırı ve taramada eski sonucun iptali',
    prepare,
    steps: [{ js: async ({first}, h) => {
      await h.booted();
      const pages = await import('./pages.js'), {S,replaceFonts} = await import('./state.js'), $ = s => document.querySelector(s);
      pages.openPair(); await h.until(() => !$('#pairSave').disabled, 2000);
      const type = (role, value) => {
        const el = $('[data-pair-text=' + role + ']');
        el.textContent = value; el.dispatchEvent(new Event('input'));
      };
      const open = () => { $('#pairBrowse').click(); $('#pairFits').click(); };
      type('head',' '); type('body','');
      open();
      const empty = !$('#pairCards article') && $('#pairEmpty').innerText.includes('metin');
      $('#pairGalleryClose').click();
      type('body',Array.from({length:513},(_,i)=>String.fromCodePoint(i+0x4e00)).join(''));
      open();
      const limit = !$('#pairCards article') && $('#pairEmpty').innerText.includes('512');
      $('#pairGalleryClose').click();
      type('body','→');
      open();
      const single = await h.until(() => $('#pairCards strong')?.innerText === first.name, 2000);
      const fonts = S.fonts;
      replaceFonts(fonts.filter(f => f.id !== first.ids.body));
      pages.onLibraryChange();
      const cleared = await h.until(() => !$('#pairEmpty').hidden && !$('#pairCards article'), 2000);
      replaceFonts(fonts);
      pages.onLibraryChange();
      $('#pairGalleryClose').click();
      await h.sleep(150);
      return {empty,limit,single,cleared,closed:!$('#pairGallery').open && !$('#pairCards article')};
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'içerik');
      for (const k of ['empty','limit','single','cleared','closed']) t.ok(a[k], k);
    }
  },
  {
    name: 'çift süzme: son yıldızı kaldırınca yol göster ve klavye odağını koru',
    prepare(ctx) {
      prepare(ctx);
      fs.writeFileSync(file(ctx), JSON.stringify([read(ctx)[2]]));
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js'), $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      $('#pairBrowse').click();
      const stars = $('#pairStars');
      stars.click();
      const star = $('#pairCards [data-action=star]');
      star.focus(); star.click();
      await h.until(() => !$('#pairEmpty').hidden, 2000);
      const hint = $('#pairEmpty').innerText.includes('yıldız');
      const focused = document.activeElement === stars;
      $('#pairClearQuery').click();
      return { hint, focused, reset: !stars.checked && $('#pairCards strong').textContent === 'İzmir' };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'boş liste');
      t.ok(a.hint, 'ilk yıldızı ekleme yolu açık');
      t.ok(a.focused && a.reset && !read(ctx)[0].starred, 'klavye odağı, kayıt ve geri dönüş');
    }
  },
  {
    name: 'çift süzme: her stil ve alanı bir kez oku, geç ve başarısız yanıtı kabul etme',
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { pairCheck } = await import('./pair-check.js');
      const fonts = new Map(['a','b','c','d','e'].map(id => [id,{id,source:'local'}]));
      const calls = [];
      let current = true;
      const filter = pairCheck({head:'A',body:'B'}, fonts, async (id, cps) => {
        calls.push(id + cps.join());
        if (id === 'c') return null;
        if (id === 'd') throw Error('taşındı');
        if (id === 'e') current = false;
        return id === 'b' ? cps : [];
      });
      const pair = head => ({ids:{head,body:'a'}});
      const items = ['a','a','b','c','d','e','a'].map(pair);
      const accepted = [];
      for (const p of items) {
        if (await filter.fits(p, () => current)) accepted.push(p);
        if (!current) break;
      }
      return {count:accepted.length, calls};
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'geç yanıt');
      t.equal(a.count, 2, 'yalnızca doğrulananlar');
      t.equal(a.calls?.join(), 'a65,a66,b65,c65,d65,e65', 'aynı alan tekrar okunmadı, eksik başlıktan sonra gövde atlandı');
    }
  }
];
