// Kötü niyetli senkron dosyası: senkron klasörü başkalarıyla paylaşılabileceği için
// içeriği güvenilmez veri olarak ele alınmalı.
const fs = require('fs');
const path = require('path');

module.exports = {
  name: 'kötü niyetli senkron dosyası',
  timeout: 90,
  prepare(ctx) {
    const sync = path.join(ctx.dir, 'sync');
    fs.mkdirSync(sync, { recursive: true });
    // "__proto__" anahtarı nesne değişmeziyle yazılamaz (prototipi değiştirir), JSON metnine sonradan konur.
    fs.writeFileSync(path.join(sync, 'grafideir-sync.json'), JSON.stringify({
      version: 1,
      collections: [
        { name: { x: 1 }, fonts: [] },
        { name: '<b>kalın</b><img src=x onerror="document.title=\'PWNED\'">', fonts: 'abc' },
        { name: 'Normal\u202E', fonts: ['g:Abel:400', 5, null] },
        null, 'metin', { fonts: [] }
      ],
      favorites: 'abc',
      tags: { k: 'dizi değil', ok: ['etiket'], PROTO_KEY: { polluted: true }, constructor: ['x'] }
    }).replace('"PROTO_KEY"', '"__proto__"'));
    ctx.writeLibrary({ settings: { syncFolder: sync } });
    return {};
  },
  steps: [
    {
      js: async (v, h) => {
        const ok = await h.booted();
        const s1 = (await window.api.init()).state;
        const r = await window.api.syncNow();
        const s2 = (await window.api.init()).state;
        return {
          ok,
          names: s2.collections.map(c => c.name),
          types: s2.collections.map(c => typeof c.name + '/' + Array.isArray(c.fonts)),
          first: s1.collections.length, again: s2.collections.length,
          tags: Object.keys(s2.tags),
          tagValuesOk: Object.values(s2.tags).every(Array.isArray),
          syncError: r && r.error || null,
          favorites: Array.isArray(s2.favorites),
          polluted: ({}).polluted !== undefined,
          title: document.title,
          injected: document.querySelectorAll('img[src="x"]').length
        };
      }
    }
  ],
  check(r, t) {
    const a = t.step(r, 0, 'senkron');
    t.ok(a.ok, 'uygulama açıldı');
    t.equal(a.syncError, null, 'senkron hata vermeden tamamlandı');
    t.ok(a.types.every(x => x === 'string/true'), 'tüm koleksiyon adları metin, font listeleri dizi');
    t.ok(!a.names.some(n => n.includes('[object')), '"[object Object]" adlı koleksiyon oluşmadı');
    t.ok(!a.names.some(n => /[\u202a-\u202e]/.test(n)), 'yön değiştirme karakterleri temizlendi');
    t.equal(a.again, a.first, 'senkron tekrarlandığında koleksiyonlar çoğalmıyor');
    t.ok(a.tagValuesOk, 'etiket değerleri dizi');
    t.ok(!a.tags.includes('constructor') && !a.tags.includes('__proto__'), 'tehlikeli etiket anahtarları atlandı');
    t.ok(!a.polluted, 'prototip kirletilmedi');
    t.ok(a.favorites, 'favoriler dizi olarak kaldı');
    t.equal(a.injected, 0, 'koleksiyon adından HTML enjekte edilmedi');
    t.equal(a.title, 'GrafideirFontLibrary', 'sayfa başlığı değişmedi');
  }
};
