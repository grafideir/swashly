// Çökme testleri: bozuk, yanlış biçimli ya da erişilemeyen veri dosyalarıyla açılış.
// Her durumda uygulama açılmalı ve font etkinleştirme çalışmaya devam etmeli.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');

const CASES = {
  'bozuk JSON': (lib, ctx, good) => fs.writeFileSync(lib, '{"folders": [ {"id": "f1", "pa'),
  'yanlış türler': lib => fs.writeFileSync(lib, JSON.stringify({ folders: [{ path: 123 }, null, 'x'], active: null, favorites: 'abc', recent: 'x', collections: { a: 1 }, tags: [1, 2], providers: null, settings: 'bad' })),
  'yanlış öğeler': (lib, ctx, good) => fs.writeFileSync(lib, JSON.stringify({ ...good, collections: [null, { name: 5 }, { id: 'c2', name: 'tamam', fonts: 'x' }], recent: [null, 5, { id: 3 }], tags: { k: 'metin', j: null } })),
  'bozuk Google kataloğu': (lib, ctx, good) => {
    fs.writeFileSync(lib, JSON.stringify({ ...good, providers: { google: true } }));
    fs.writeFileSync(path.join(ctx.userData, 'google-meta.json'), '{"familyMetadataList": [ {"family": "Ab');
  },
  'yanlış biçimli Google kataloğu': (lib, ctx, good) => {
    fs.writeFileSync(lib, JSON.stringify({ ...good, providers: { google: true } }));
    fs.writeFileSync(path.join(ctx.userData, 'google-meta.json'), JSON.stringify({ familyMetadataList: [{ family: 'X' }, null, { family: 5, fonts: 'a' }] }));
  },
  'bozuk tarama önbelleği': (lib, ctx, good) => {
    fs.writeFileSync(lib, JSON.stringify(good));
    fs.writeFileSync(path.join(ctx.userData, 'scan-cache.json'), JSON.stringify({ [good.folders[0].path + '\\Gc001.ttf']: { m: 1, s: 1, faces: 'x' }, x: null }));
  },
  'eksik klasör': (lib, ctx, good) => fs.writeFileSync(lib, JSON.stringify({ ...good, folders: [...good.folders, { id: 'f9', path: 'Z:\\yok\\klasor' }], active: ['l:Z:\\yok\\klasor\\a.ttf#0'] })),
  'salt okunur ayar dosyası': (lib, ctx, good) => { fs.writeFileSync(lib, JSON.stringify(good)); fs.chmodSync(lib, 0o444); }
};

module.exports = Object.entries(CASES).map(([name, corrupt]) => ({
  name: 'çökme: ' + name,
  timeout: 90,
  prepare(ctx) {
    const dir = path.join(ctx.dir, 'fonts');
    uniqueFonts(dir, 2, 'Gc');
    // Ayar dosyası tümüyle geçersizse kitaplık sıfırlanır (beklenen davranış); test klasörü yeniden ekler.
    const resets = name === 'bozuk JSON' || name === 'yanlış türler';
    fs.mkdirSync(ctx.userData, { recursive: true });
    const good = {
      folders: [{ id: 'f1', path: dir }], active: [], favorites: [], recent: [],
      collections: [{ id: 'c1', name: 'Önemli koleksiyon', fonts: [] }], tags: {}, providers: { google: false }, settings: {}
    };
    corrupt(path.join(ctx.userData, 'library.json'), ctx, good);
    return { dir, resets };
  },
  steps: [
    {
      js: async (v, h) => {
        const ok = await h.booted();
        let s = await window.api.init();
        const before = h.local(s).length;
        if (!before) s = await window.api.addFolder([v.dir]);
        const ids = h.local(s).map(f => f.id);
        const on = ids.length ? await window.api.activate([ids[0]], true) : { active: [] };
        const off = ids.length ? await window.api.activate([ids[0]], false) : { active: [] };
        await window.api.set('favorites', ids.slice(0, 1));
        return {
          ok, before, local: ids.length,
          on: on.active.includes(ids[0]), off: off.active.includes(ids[0]),
          cols: s.state.collections.map(c => typeof c.name),
          loading: document.getElementById('loading').innerText.slice(0, 200)
        };
      }
    }
  ],
  check(r, t, ctx) {
    const a = t.step(r, 0, 'açılış');
    t.ok(a.ok, 'uygulama açıldı: ' + (a.loading || ''));
    t.equal(a.before, ctx.vars.resets ? 0 : 2, ctx.vars.resets ? 'geçersiz kitaplık sıfırlandı' : 'yerel fontlar tarandı');
    t.equal(a.local, 2, 'klasör eklenebiliyor ve fontlar okunuyor');
    t.ok(a.on && a.off === false, 'etkinleştirme çalışıyor');
    t.ok((a.cols || []).every(x => x === 'string'), 'koleksiyon adları metin');
    const files = fs.readdirSync(ctx.userData);
    if (name === 'bozuk JSON') t.ok(files.some(f => f.startsWith('library.json.corrupt-')), 'bozuk ayar dosyası silinmedi, yedeklendi');
    if (name === 'salt okunur ayar dosyası') t.ok(files.includes('error.log'), 'kaydetme hatası error.log dosyasına yazıldı');
  }
}));
