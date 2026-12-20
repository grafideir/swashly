// Uygulamanın eski adından (GrafideirFontLibrary) kalan veri klasörünün yeni klasöre taşınması.
const fs = require('fs');
const path = require('path');

const VERSION = require('../package.json').version;
const library = name => JSON.stringify({
  providers: { google: false },
  settings: { autoActivate: false, lastVersion: VERSION },
  collections: [{ id: 'c1', name, fonts: [] }]
});
const legacyDir = ctx => path.join(ctx.dir, 'appdata', 'GrafideirFontLibrary');
const steps = [{
  js: async (v, h) => {
    const ok = await h.booted();
    const s = (await window.api.init()).state;
    return { ok, names: s.collections.map(c => c.name) };
  }
}];

module.exports = [
  {
    name: 'eski veri klasörü yeni ada taşınır',
    noLibrary: true,
    prepare(ctx) {
      const old = legacyDir(ctx);
      fs.mkdirSync(path.join(old, 'google'), { recursive: true });
      fs.writeFileSync(path.join(old, 'library.json'), library('Eski koleksiyon'));
      fs.writeFileSync(path.join(old, 'google', 'iz.txt'), 'önbellek');
      ctx.config = { legacyUserData: old };
    },
    steps,
    check(r, t, ctx) {
      const a = t.step(r, 0, 'taşıma');
      t.ok(a.ok, 'uygulama açıldı');
      t.ok((a.names || []).includes('Eski koleksiyon'), 'eski kitaplıktaki koleksiyon yeni klasörde görünüyor');
      t.ok(fs.existsSync(path.join(ctx.userData, 'google', 'iz.txt')), 'alt klasörler de taşındı');
      t.ok(!fs.existsSync(legacyDir(ctx)), 'eski klasör yeni ada taşındı (kopya bırakılmadı)');
    }
  },
  {
    name: 'yeni klasörde veri varsa eski klasöre dokunulmaz',
    prepare(ctx) {
      const old = legacyDir(ctx);
      fs.mkdirSync(old, { recursive: true });
      fs.writeFileSync(path.join(old, 'library.json'), library('Eski koleksiyon'));
      fs.mkdirSync(ctx.userData, { recursive: true });
      fs.writeFileSync(path.join(ctx.userData, 'library.json'), library('Yeni koleksiyon'));
      ctx.config = { legacyUserData: old };
    },
    steps,
    check(r, t, ctx) {
      const a = t.step(r, 0, 'taşımama');
      t.ok(a.ok, 'uygulama açıldı');
      t.ok((a.names || []).includes('Yeni koleksiyon'), 'yeni kitaplık kullanılıyor');
      t.ok(!(a.names || []).includes('Eski koleksiyon'), 'eski kitaplık yenisinin üzerine yazılmadı');
      t.ok(fs.existsSync(path.join(legacyDir(ctx), 'library.json')), 'eski klasör silinmedi');
    }
  },
  {
    name: 'kopyalanarak taşındıysa eski klasör sonraki açılışta silinir',
    prepare(ctx) {
      const old = legacyDir(ctx);
      fs.mkdirSync(old, { recursive: true });
      fs.writeFileSync(path.join(old, 'library.json'), library('Eski koleksiyon'));
      fs.mkdirSync(ctx.userData, { recursive: true });
      fs.writeFileSync(path.join(ctx.userData, 'library.json'), library('Eski koleksiyon'));
      fs.writeFileSync(path.join(ctx.userData, 'eski-klasor-silinecek.txt'), old);
      ctx.config = { legacyUserData: old };
    },
    steps,
    check(r, t, ctx) {
      const a = t.step(r, 0, 'temizlik');
      t.ok(a.ok, 'uygulama açıldı');
      t.ok((a.names || []).includes('Eski koleksiyon'), 'kitaplık yerinde');
      t.ok(!fs.existsSync(legacyDir(ctx)), 'eski klasör silindi');
      t.ok(!fs.existsSync(path.join(ctx.userData, 'eski-klasor-silinecek.txt')), 'silme işareti kaldırıldı');
    }
  }
];
