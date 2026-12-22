// Geçici profillerde elle alınan yedekleri ve seçerek kurtarmayı dene.
const fs = require('fs');
const path = require('path');
const live = ctx => path.join(ctx.userData, 'pairings.json');
const archive = ctx => path.join(ctx.userData, 'pairings-backups.json');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data));

function prepare(ctx, en = false) {
  const dir = path.join(ctx.dir, 'Kaynak');
  fs.mkdirSync(dir);
  const id = file => 'l:' + path.join(dir, file + '.ttf') + '#0';
  for (const file of ['arial', 'georgia', 'verdana']) {
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', file + '.ttf'), path.join(dir, file + '.ttf'));
  }
  ctx.writeLibrary({ folders: [{ id: 'a', path: dir }], settings: { lang: en ? 'en' : 'tr' } });
  const pair = { name: 'İskele', ids: { head: id('georgia'), body: id('arial') },
    size: { head: 47, body: 19 }, leading: 1.65, dark: true, starred: true };
  write(live(ctx), [pair, { ...pair, name: 'Deniz <b>', ids: { ...pair.ids, head: id('eksik') } },
    { ...pair, name: 'Dergi', starred: false }]);
  return { pair, en };
}

module.exports = [
  ...[false, true].map(en => ({
    name: 'çift yedeği: oluştur, seçim ve yıldız önizlemesi, iptal, geri al ' + (en ? 'EN' : 'TR'),
    prepare(ctx) { return prepare(ctx, en); },
    steps: [{ js: async ({ en }, h) => {
      await h.booted();
      const pages = await import('./pages.js'), $ = s => document.querySelector(s);
      pages.openPair();
      await h.until(() => !$('#pairSave').disabled, 2000);
      if (!$('#pairBackups')) throw Error('Yedekler düğmesi eksik');
      const head = $('[data-pair-text=head]');
      head.textContent = 'Özel başlık'; head.dispatchEvent(new Event('input'));
      const first = $('#pair-head').value;
      const open = async () => {
        $('#pairBackups').click();
        await h.until(() => $('#pairBackupDialog').open && !$('#pairBackupCreate').disabled, 6000);
      };
      await open();
      const lang = $('#pairBackupCreate').innerText === (en ? 'Create backup' : 'Yedek oluştur');
      $('#pairBackupCreate').click();
      const created = await h.until(() => $('#pairBackupList').options.length === 1 && $('#pairBackupList').value, 6000);
      const same = $('#pairBackupRestore').disabled && !$('#pairBackupRows input:enabled');
      $('#pairBackupClose').click();
      await window.api.pairings('star', { previous: 'İskele', starred: false });
      await window.api.pairings('delete', { previous: 'Deniz <b>' });
      await open();
      const rows = $('#pairBackupRows');
      const plain = rows.innerText.includes('Deniz <b>') && !rows.querySelector('b') && !rows.innerText.includes('Kaynak');
      const options = [...rows.querySelectorAll('input:enabled')];
      const labels = rows.innerText.includes(en ? 'Restore star' : 'Yıldızı geri getir') &&
        rows.innerText.includes(en ? 'Missing font' : 'Eksik font');
      $('#pairBackupAll').click();
      const all = options.length === 2 && options.every(el => el.checked) && !$('#pairBackupRestore').disabled;
      $('#pairBackupClose').click();
      const cancelled = (await window.api.pairings()).items.every(p => !p.starred);
      await open();
      const reset = $('#pairBackupRestore').disabled;
      $('#pairBackupRows input:enabled').click();
      const partial = $('#pairBackupAll').indeterminate;
      $('#pairBackupRestore').click();
      const done = await h.until(() => !$('#pairBackupDialog').open && $('#pairSaved').options.length === 2, 6000);
      return { lang, created, same, plain, labels, all, cancelled, reset, partial, done,
        mark: $('#pairSaved').options[0].text.startsWith('★'), intact: head.textContent === 'Özel başlık' && first === $('#pair-head').value };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'seçerek geri alma');
      for (const k of ['lang','created','same','plain','labels','all','cancelled','reset','partial','done','mark','intact']) t.ok(a[k], k);
      const items = read(live(ctx));
      t.ok(items[0].starred && items.length === 2, 'yalnızca seçili yıldız');
      t.ok(fs.existsSync(archive(ctx)) && !fs.readFileSync(archive(ctx), 'utf8').includes('Özel başlık'), 'metin saklanmadı');
    }
  })),
  {
    name: 'çift yedeği: ad çakışmasında kopya, ad sınırı, tekrar ve eksik dosya',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      const long = 'Ç'.repeat(59) + '🌞' + 'abc';
      write(live(ctx), [...read(live(ctx)), { ...pair, name: 'İskele (2)' }, { ...pair, name: long }]);
      return { pair, long };
    },
    steps: [{ js: async ({ pair, long }, h) => {
      await h.booted();
      const api = window.api.pairings, backup = await api('backup', { text: 'Mahrem' });
      if (!backup.id) throw Error('Yedek alınamadı');
      for (const name of [pair.name, long, 'Deniz <b>']) await api('delete', { previous: name });
      for (const name of ['iskele', long]) await api('save', { ...pair, name, dark: false });
      const view = await api('backups', { id: backup.id });
      const names = [pair.name, long, 'Deniz <b>'];
      const result = await api('restore', { id: backup.id, revision: view.revision, names });
      const again = await api('backups', { id: backup.id });
      return { preview: view.rows[0].target, count: result.items?.length,
        stable: again.rows.every(row => row.kind === 'same'), active: (await import('./state.js')).S.activeSet.size };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'çakışma');
      t.equal(a.preview, 'İskele (3)', 'ayrılmış adlar atlandı');
      t.ok(a.stable && a.active === 0 && a.count === 7, 'yinelenmedi, etkinleşmedi');
      const items = read(live(ctx));
      t.ok(items.some(p => p.name === 'iskele' && !p.dark) && items.some(p => p.name === 'İskele (3)' && p.dark && p.starred), 'iki tasarım da korundu');
      t.ok(items.some(p => p.name.startsWith('Ç') && p.name.endsWith(' (2)') && p.name.length <= 64 && p.name.isWellFormed()), 'uzun ad bölünmedi');
      t.ok(items.some(p => p.name === 'Deniz <b>' && p.ids.head.endsWith('eksik.ttf#0')), 'eksik font sonradan düzeltilebilir');
    }
  },
  {
    name: 'çift yedeği: beş ayrı kopya, sınırda koruma, yalnız seçilmiş yedeği kaldırma',
    prepare,
    steps: [{ js: async (_, h) => {
      await h.booted();
      const api = window.api.pairings;
      const ids = [];
      let previous = 'Dergi';
      for (let i = 1; i <= 5; i++) {
        const result = await api('backup', { items: [], text: 'Mahrem' });
        if (!result.id) throw Error('Yedek kimliği yok');
        ids.push(result.id);
        await api('rename', { previous, name: 'D' + i });
        previous = 'D' + i;
      }
      const sixth = await api('backup');
      const pages = await import('./pages.js'), $ = s => document.querySelector(s);
      pages.openPair(); await h.until(() => !$('#pairSave').disabled, 2000);
      $('#pairBackups').click(); await h.until(() => $('#pairBackupList').options.length === 5, 2000);
      const list = $('#pairBackupList');
      list.focus(); list.value = String(ids[1]); list.dispatchEvent(new Event('change'));
      const chosen = await h.until(() => $('#pairBackupRows').innerText.includes('D1'), 2000);
      const focused = document.activeElement === list;
      $('#pairBackupDelete').click(); $('#pairBackupCancel').click();
      const kept = (await api('backups')).backups.length === 5;
      $('#pairBackupDelete').click(); $('#pairBackupConfirm').click();
      const done = await h.until(() => list.options.length === 4 && !$('#pairBackupCreate').disabled, 2000);
      const view = await api('backups');
      return { limit: sixth.error === 'backupLimit', chosen, focused, kept, done,
        order: view.backups.map(b => b.id).join() === ids.filter((_,i) => i !== 1).reverse().join() };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'yönetim');
      for (const k of ['limit','chosen','focused','kept','done','order']) t.ok(a[k], k);
      t.equal(read(live(ctx))[2].name, 'D5', 'asıl kayıt değişmedi');
      t.ok(fs.existsSync(archive(ctx)) && !fs.readFileSync(archive(ctx), 'utf8').includes('Mahrem'), 'dışarıdan satır alınmadı');
    }
  },
  {
    name: 'çift yedeği: son çift silinince boş listeden geri dönüş',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      write(live(ctx), [pair]);
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const pages = await import('./pages.js'), $ = s => document.querySelector(s);
      await window.api.pairings('backup');
      await window.api.pairings('delete', { previous: 'İskele' });
      pages.openPair(); await h.until(() => !$('#pairSave').disabled, 2000);
      if (!$('#pairBackups')?.offsetWidth) throw Error('Boş listede yedekler görünmüyor');
      $('#pairBackups').click();
      await h.until(() => $('#pairBackupRows input:enabled'), 2000);
      const disabled = $('#pairBackupCreate').disabled;
      $('#pairBackupAll').click(); $('#pairBackupRestore').click();
      return disabled && await h.until(() => $('#pairSaved').value === 'İskele' && !$('#pairSaved').disabled, 2000);
    } }],
    check(r, t, ctx) {
      t.ok(t.step(r, 0, 'boş liste') === true && read(live(ctx))[0]?.starred, 'ölçüler ve yıldız geri geldi');
    }
  },
  {
    name: 'çift yedeği: eski önizleme, sahte seçimler ve 200 sınırı yarım kayıt bırakmaz',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      write(live(ctx), Array.from({ length: 200 }, (_, i) => ({ ...pair, name: 'A' + i })));
      return { pair };
    },
    steps: [{ js: async ({pair}, h) => {
      await h.booted();
      const api = window.api.pairings, { id } = await api('backup');
      if (!id) throw Error('Yedek bulunamadı');
      await api('star', { previous: 'A0', starred: false });
      await api('delete', { previous: 'A1' });
      const first = await api('backups', { id });
      await api('save', { ...pair, name: 'Yeni' });
      const { revision } = await api('backups', { id });
      const restore = (names, rev = revision) => api('restore', { id, revision: rev, names });
      const stale = await restore(['A0'], first.revision);
      const bad = await Promise.all([[], null, ['A0', 'A0'], ['A0', 'B'], ['A2'], [{}]].map(names => restore(names)));
      const tooMany = await restore(['A0','A1']);
      const intact = !(await api()).items[0].starred && !(await api()).items.find(p => p.name === 'A0').starred;
      const onlyStar = await restore(['A0']);
      return { stale: !!stale.error, bad: bad.every(r => !!r.error), full: tooMany.error === 'limit',
        intact, star: !!onlyStar.items?.find(p => p.name === 'A0').starred };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'sınır');
      for (const k of ['stale','bad','full','intact','star']) t.ok(a[k], k);
      t.equal(read(live(ctx)).length, 200, '200 kayıt korundu');
    }
  },
  {
    name: 'çift yedeği: aradaki numara boşalınca var olan kopyayı ikinci kez ekleme',
    prepare(ctx) {
      const { pair } = prepare(ctx);
      write(archive(ctx), [{ id: 1700000000000, items: [pair] }]);
      write(live(ctx), [{ ...pair, dark: false }, { ...pair, name: 'İskele (2)', leading: 1 }, { ...pair, name: 'İskele (3)' }]);
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const api = window.api.pairings;
      await api('delete', { previous: 'İskele (2)' });
      const same = (await api('backups')).rows[0];
      await api('star', { previous: 'İskele (3)', starred: false });
      const { id, rows, revision } = await api('backups');
      const result = await api('restore', { id, names: ['İskele'], revision });
      return { same: same.kind, kind: rows[0].kind, count: result.items?.length };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'numara');
      t.ok(a.same === 'same' && a.kind === 'star' && a.count === 2, 'var olan numaralı kopya tanındı');
      t.ok(read(live(ctx))[1].starred, 'yalnızca yıldızı eklendi');
    }
  },
  ...[true, false].map(blockBackup => ({
    name: 'çift yedeği: yazma engelinde önceki durumu koru ' + (blockBackup ? 'yedek' : 'asıl'),
    prepare(ctx) {
      const { pair } = prepare(ctx);
      if (!blockBackup) {
        write(live(ctx), []);
        write(archive(ctx), [{ id: 1700000000000, items: [pair] }]);
      }
      fs.mkdirSync((blockBackup ? archive(ctx) : live(ctx)) + '.tmp');
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const api = window.api.pairings;
      const view = await api('backups');
      if (!view.backups) throw Error('Yedek listesi yok');
      const result = view.id ? await api('restore', { id: view.id, names: ['İskele'], revision: view.revision }) : await api('backup');
      return { error: result.error, count: (await api()).items.length, backups: (await api('backups')).backups.length };
    } }],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'yazma');
      t.equal(a.error, 'write', 'hata görünür');
      t.ok(a.count === (blockBackup ? 3 : 0) && a.backups === (blockBackup ? 0 : 1), 'bellek geri alındı');
      t.ok(read(live(ctx)).length === a.count && fs.existsSync(archive(ctx)) === !blockBackup, 'disk korundu');
    }
  }))
];
