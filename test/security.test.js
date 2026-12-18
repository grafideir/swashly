// Saldırı testleri: arayüzün ele geçirildiği varsayılır ve window.api kötüye kullanılır.
// Her denetim 1.0.0'da bulunan ve 1.0.1'de kapatılan bir açığa karşılık gelir.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');

module.exports = {
  name: 'güvenlik: IPC, protokol, gezinme',
  timeout: 90,
  prepare(ctx) {
    const fontsDir = path.join(ctx.dir, 'fonts');
    const [font] = uniqueFonts(fontsDir, 1, 'Gx');
    // Uzaktan kod çalıştırma kanıtı: çalıştırılırsa marker.txt oluşturur.
    const rce = path.join(ctx.dir, 'rce');
    fs.mkdirSync(rce, { recursive: true });
    const marker = path.join(rce, 'marker.txt');
    const proof = path.join(rce, 'proof.cmd');
    fs.writeFileSync(proof, `@echo RCE> "${marker}"\r\n`);
    // Google önbellek klasörüyle aynı önekli bir dosya (eski önek denetimi açığı).
    fs.mkdirSync(ctx.userData, { recursive: true });
    const sibling = path.join(ctx.userData, 'googlefake.ttf');
    fs.copyFileSync(font.file, sibling);
    ctx.writeLibrary({ folders: [{ id: 'f1', path: fontsDir }] });
    return {
      font: font.file, sibling, proof, rce,
      traversal: path.join(ctx.userData, 'google', '..', 'googlefake.ttf'),
      library: path.join(ctx.userData, 'library.json'),
      winini: path.join(process.env.WINDIR || 'C:\\Windows', 'win.ini')
    };
  },
  steps: [
    {
      // fontfile:// yalnızca kitaplıktaki font dosyalarını vermeli.
      js: async (v, h) => {
        await h.booted();
        const q = p => fetch('fontfile://local/?p=' + encodeURIComponent(p)).then(r => r.status).catch(e => 'hata: ' + e.message);
        return { font: await q(v.font), sibling: await q(v.sibling), traversal: await q(v.traversal), library: await q(v.library), winini: await q(v.winini), cmd: await q(v.proof) };
      }
    },
    {
      // Kitaplığa .cmd dosyasını "klasör" olarak ekleyip çalıştırmayı dene.
      js: async v => {
        const results = {};
        results.folders = await window.api.set('folders', [{ id: 'zz', path: v.proof }]);
        results.active = await window.api.set('active', ['x']);
        results.proto = await window.api.set('__proto__', { polluted: true });
        await window.api.openPath(v.proof);
        await window.api.addFolder([v.proof]); // dosya verilirse üst klasör eklenir, dosya değil
        const s = await window.api.init();
        await window.api.openPath(v.proof);
        results.folderPaths = s.state.folders.map(f => f.path);
        return results;
      }
    },
    {
      // Ayarlar üzerinden senkron/izleme klasörünü ve geçersiz değerleri dayatma.
      js: async v => {
        const st = (await window.api.init()).state.settings;
        await window.api.set('settings', { ...st, syncFolder: v.rce, watchFolder: v.rce, theme: '"><script>', size: 1e9, color: 'red;}body{x' });
        const s = (await window.api.init()).state.settings;
        return { syncFolder: s.syncFolder, watchFolder: s.watchFolder, theme: s.theme, size: s.size, color: s.color, polluted: ({}).polluted === undefined };
      }
    },
    {
      // Geçersiz IPC argümanları ana süreci çökertmemeli.
      js: async () => {
        const tryCall = async fn => { try { await fn(); return 'ok'; } catch (e) { return 'reddedildi'; } };
        return {
          activate: await tryCall(() => window.api.activate('x'.repeat(10), 'yes')),
          glyph: await tryCall(() => window.api.glyphSearch([-1, 1e9, 'a', null], 5)),
          details: await tryCall(() => window.api.details({ toString: 1 })),
          css: await tryCall(() => window.api.exportCss(5, null)),
          copyBig: await window.api.copyText('x'.repeat(11 * 1024 * 1024)),
          popup: window.open('about:blank') === null
        };
      }
    },
    { js: () => { location.href = 'https://example.com/'; return 'gidiliyor'; } },
    { wait: 2500, js: () => ({ protocol: location.protocol, api: typeof window.api }) },
    { wait: 1500, js: async () => ({ alive: !!(await window.api.init()) }) }
  ],
  check(r, t, ctx) {
    const p = t.step(r, 0, 'protokol');
    t.equal(p.font, 200, 'kitaplıktaki font sunuluyor');
    t.equal(p.sibling, 403, 'önbellek klasörüyle aynı önekli dosya reddediliyor');
    t.equal(p.traversal, 403, '".." ile klasör dışına çıkma reddediliyor');
    t.equal(p.library, 403, 'ayar dosyası (library.json) sunulmuyor');
    t.equal(p.winini, 403, 'sistem dosyası sunulmuyor');
    t.equal(p.cmd, 403, '.cmd dosyası sunulmuyor');
    const a = t.step(r, 1, 'store:set ve openPath');
    t.equal(a.folders, false, 'klasör listesi doğrudan yazılamıyor');
    t.equal(a.active, false, 'aktif font listesi doğrudan yazılamıyor');
    t.equal(a.proto, false, '__proto__ anahtarı reddediliyor');
    t.ok(!(a.folderPaths || []).some(x => /proof\.cmd$/i.test(x)), '.cmd dosyası klasör olarak eklenmedi');
    t.ok(!fs.existsSync(path.join(ctx.dir, 'rce', 'marker.txt')), 'openPath ile dosya ÇALIŞTIRILMADI (uzaktan kod çalıştırma kapalı)');
    const s = t.step(r, 2, 'ayarlar');
    t.equal(s.syncFolder, '', 'senkron klasörü iletişim kutusu olmadan değiştirilemiyor');
    t.equal(s.watchFolder, '', 'izleme klasörü iletişim kutusu olmadan değiştirilemiyor');
    t.equal(s.theme, 'dark', 'geçersiz tema reddediliyor');
    t.ok(s.size >= 8 && s.size <= 200, 'yazı boyutu sınırlandı');
    t.equal(s.color, '', 'geçersiz renk reddediliyor');
    t.ok(s.polluted, 'prototip kirletilmedi');
    const i = t.step(r, 3, 'geçersiz IPC');
    t.equal(i.activate, 'reddedildi', 'geçersiz etkinleştirme isteği reddediliyor');
    t.equal(i.copyBig, false, '10 MB üstü pano yazımı reddediliyor');
    t.ok(i.popup, 'yeni pencere açılamıyor');
    const n = t.step(r, 5, 'gezinme');
    t.equal(n.protocol, 'file:', 'pencere dış bir siteye gidemiyor');
    t.ok(t.step(r, 6, 'son durum').alive, 'uygulama saldırılardan sonra çalışmaya devam ediyor');
  }
};
