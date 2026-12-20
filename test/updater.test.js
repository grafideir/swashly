// Otomatik güncelleme: 127.0.0.1'de sahte bir güncelleme sunucusu kurulur ve uygulama ona
// yönlendirilir. Gerçek GitHub'a gidilmez; indirilen dosya hiçbir zaman çalıştırılmaz.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const CURRENT = require('../package.json').version;
const NEWER = CURRENT.replace(/\d+$/, n => String(+n + 1));
const CACHE = 'gfl-test-updater';

// Sahte kurulum dosyası: rastgele 2 MB (gerçek bir program değil).
const PAYLOAD = crypto.randomBytes(2 * 1024 * 1024);
const SHA512 = crypto.createHash('sha512').update(PAYLOAD).digest('base64');

function yml({ version = NEWER, sha512 = SHA512 } = {}) {
  const file = `GrafideirFontLibrary-${version}-setup.exe`;
  return `version: ${version}\nfiles:\n  - url: ${file}\n    sha512: ${sha512}\n    size: ${PAYLOAD.length}\npath: ${file}\nsha512: ${sha512}\nreleaseDate: '2026-12-18T00:00:00.000Z'\n`;
}

// Her test kendi sunucusunu açar; gelen istekler ctx.requests'e yazılır.
function server(ctx, route) {
  ctx.requests = [];
  ctx.times = [];
  return new Promise(resolve => {
    ctx.server = http.createServer((req, res) => {
      ctx.requests.push(req.url);
      ctx.times.push(Date.now());
      const r = route(req.url);
      if (!r) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': r.type || 'application/octet-stream', 'Content-Length': r.body.length });
      res.end(r.body);
    }).listen(0, '127.0.0.1', () => {
      const feed = `http://127.0.0.1:${ctx.server.address().port}/`;
      ctx.config = { updateFeed: feed, updateDelay: 300 };
      fs.mkdirSync(ctx.userData, { recursive: true });
      fs.writeFileSync(path.join(ctx.userData, 'dev-app-update.yml'), `provider: generic\nurl: ${feed}\nupdaterCacheDirName: ${CACHE}\n`);
      resolve();
    });
  });
}

const feedRoute = opts => url => {
  if (url.startsWith('/latest.yml')) return { body: Buffer.from(opts.yml), type: 'text/yaml' };
  if (/-setup\.exe$/.test(url.split('?')[0])) return { body: PAYLOAD };
  return null; // blockmap yok: tam indirmeye düşmeli
};

function cleanup(ctx) {
  if (ctx.server) ctx.server.close();
  fs.rmSync(path.join(process.env.LOCALAPPDATA || os.tmpdir(), CACHE), { recursive: true, force: true });
}

module.exports = [
  {
    name: 'güncelleme: yeni sürüm bildirilir, indirilir ve doğrulanır',
    timeout: 90,
    prepare: async ctx => { await server(ctx, feedRoute({ yml: yml() })); return { version: CURRENT }; },
    cleanup,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const shown = await h.until(() => /Yeni sürüm/.test(h.shown('#updateCard')) && h.shown('#updateCard'), 20000);
          return { shown: shown || '', status: await window.api.updateStatus() };
        }
      },
      {
        js: async (v, h) => {
          document.querySelector('#updateCard [data-u="download"]').click();
          const ready = await h.until(() => /Güncelleme hazır/.test(h.shown('#updateCard')) && h.shown('#updateCard'), 30000);
          return { ready: ready || '', status: await window.api.updateStatus(), hasInstall: !!document.querySelector('#updateCard [data-u="install"]') };
        }
      },
      {
        // "Sonra": kart kapanır; Ayarlar sayfası durumu gösterir.
        js: async (v, h) => {
          document.querySelector('#updateCard [data-u="later"]').click();
          document.querySelector('.rail-btn[data-page="settings"]').click();
          const line = await h.until(() => document.querySelector('#sUpdState')?.innerText);
          return { cardAfter: h.shown('#updateCard'), line, about: document.querySelector('#settingsPage').innerText.includes('GrafideirFontLibrary ' + v.version) };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'bildirim');
      t.ok(a.shown.includes(NEWER), `kartta yeni sürüm yazıyor (${a.shown})`);
      t.equal(a.status && a.status.state, 'available', 'durum: yeni sürüm var');
      const b = t.step(r, 1, 'indirme');
      t.ok(b.ready.includes(NEWER), `indirildi ve kurulmaya hazır (${b.ready || JSON.stringify(b.status)})`);
      t.equal(b.status && b.status.state, 'downloaded', 'durum: indirildi');
      t.ok(b.hasInstall, '"Yeniden başlat ve kur" düğmesi var');
      const c = t.step(r, 2, 'sonra');
      t.equal(c.cardAfter, '', '"Sonra" kartı kapatıyor');
      t.ok(/Kurulmaya hazır/.test(c.line || ''), `Ayarlar durumu gösteriyor (${c.line})`);
      t.ok(c.about, 'Hakkında bölümü gerçek sürümü gösteriyor');
      t.ok(ctx.requests.some(u => u.startsWith('/latest.yml')), 'sunucuya soruldu');
      t.ok(ctx.requests.some(u => u.includes('-setup.exe')), 'kurulum dosyası indirildi');
      const log = path.join(ctx.userData, 'error.log');
      const logText = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
      t.ok(!/disableWebInstaller/.test(logText), `hata günlüğüne gereksiz güncelleyici uyarısı yazılmadı (${logText.slice(0, 200)})`);
    }
  },
  {
    name: 'güncelleme: SHA-512 tutmayan dosya reddedilir',
    timeout: 90,
    prepare: ctx => server(ctx, feedRoute({ yml: yml({ sha512: crypto.createHash('sha512').update('başka dosya').digest('base64') }) })),
    cleanup,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          await h.until(() => /Yeni sürüm/.test(h.shown('#updateCard')), 20000);
          document.querySelector('#updateCard [data-u="download"]').click();
          await h.until(async () => ['error', 'downloaded'].includes((await window.api.updateStatus()).state), 30000);
          const toast = await h.until(() => h.shown('#toast'), 5000);
          return { status: await window.api.updateStatus(), card: h.shown('#updateCard'), toast: toast || '' };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'bozuk dosya');
      t.equal(a.status && a.status.state, 'error', `indirme reddedildi (${JSON.stringify(a.status)})`);
      t.ok(!/Güncelleme hazır/.test(a.card || ''), 'kurulmaya hazır görünmüyor');
      t.ok(/sha512|checksum/i.test((a.status && a.status.message) || ''), `neden: sağlama tutmadı (${a.status && a.status.message})`);
      t.ok(/indirilemedi.*doğrulanamadı/.test(a.toast || ''), `kullanıcıya söylendi (${a.toast})`);
    }
  },
  {
    name: 'güncelleme: aynı sürümde kart çıkmaz, elle denetim "güncel" der',
    timeout: 60,
    prepare: ctx => server(ctx, feedRoute({ yml: yml({ version: CURRENT }) })),
    cleanup,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          await h.until(async () => (await window.api.updateStatus()).state === 'none', 20000);
          document.querySelector('.rail-btn[data-page="settings"]').click();
          (await h.until(() => document.querySelector('#sUpdNow'))).click();
          const toast = await h.until(() => /güncel/.test(document.querySelector('#toast').innerText) && document.querySelector('#toast').innerText, 15000);
          return { status: await window.api.updateStatus(), card: h.shown('#updateCard'), toast: toast || '' };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'güncel');
      t.equal(a.status && a.status.state, 'none', 'durum: güncel');
      t.equal(a.card, '', 'kart gösterilmiyor');
      t.ok(/güncel/.test(a.toast), `elle denetimde bilgi verildi (${a.toast})`);
      t.ok(ctx.requests.filter(u => u.startsWith('/latest.yml')).length >= 2, 'otomatik ve elle iki kez soruldu');
    }
  },
  {
    name: 'güncelleme: bozuk yanıtta sessiz kalır, uygulama çalışmaya devam eder',
    timeout: 60,
    prepare: ctx => server(ctx, url => url.startsWith('/latest.yml') ? { body: Buffer.from('{{{ bu yaml değil: [', 'utf8') } : null),
    cleanup,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          await h.until(async () => (await window.api.updateStatus()).state === 'error', 20000);
          await h.sleep(300);
          const s = await window.api.init();
          return { status: await window.api.updateStatus(), card: h.shown('#updateCard'), toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').innerText, alive: Array.isArray(s.fonts) };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'bozuk yanıt');
      t.equal(a.status && a.status.state, 'error', 'hata durumu kaydedildi');
      t.equal(a.card, '', 'kart gösterilmiyor');
      t.ok(!/Güncelleme/.test(a.toast), `otomatik denetim hatası kullanıcıya gösterilmiyor (${a.toast})`);
      t.ok(a.alive, 'uygulama yanıt veriyor');
    }
  },
  {
    name: 'güncelleme: taşınabilir sürüm yalnızca haber verir',
    timeout: 60,
    async prepare(ctx) { await server(ctx, feedRoute({ yml: yml() })); ctx.config.portable = true; },
    cleanup,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const shown = await h.until(() => /Yeni sürüm/.test(h.shown('#updateCard')) && h.shown('#updateCard'), 20000);
          const refused = await window.api.updateDownload();
          await h.sleep(1500);
          return { shown: shown || '', hasDownload: !!document.querySelector('#updateCard [data-u="download"]'), hasPage: !!document.querySelector('#updateCard [data-u="page"]'), refused, status: await window.api.updateStatus() };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'taşınabilir');
      t.ok(/İndirme sayfası/.test(a.shown) && a.shown.includes(NEWER), `yeni sürüm bildirildi (${a.shown})`);
      t.ok(!a.hasDownload && a.hasPage, 'İndir düğmesi yok, indirme sayfası düğmesi var');
      t.equal(a.refused, false, 'indirme isteği reddedildi');
      t.equal(a.status && a.status.state, 'available', 'durum değişmedi');
      t.ok(!ctx.requests.some(u => u.includes('-setup.exe')), 'kurulum dosyası indirilmedi');
    }
  },
  {
    name: 'güncelleme: Microsoft Store sürümünde kendi güncelleyicimiz çalışmaz',
    timeout: 60,
    async prepare(ctx) { await server(ctx, feedRoute({ yml: yml() })); ctx.config.store = true; },
    cleanup,
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          await h.sleep(3000);
          const manual = await window.api.updateCheck();
          const download = await window.api.updateDownload();
          document.querySelector('.rail-btn[data-page="settings"]').click();
          const box = await h.until(() => document.querySelector('#sUpdAuto'));
          return { status: await window.api.updateStatus(), manual, download, card: h.shown('#updateCard'), text: document.querySelector('#sUpdState').textContent, boxDisabled: box.disabled, nowDisabled: document.querySelector('#sUpdNow').disabled };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'store');
      t.equal(ctx.requests.length, 0, 'güncelleme sunucusuna hiç gidilmedi');
      t.ok(a.status && a.status.store === true && a.status.supported === false, 'durum: Store, kendi güncelleyici yok');
      t.equal(a.card, '', 'güncelleme kartı gösterilmiyor');
      t.equal(a.download, false, 'indirme isteği reddedildi');
      t.equal(a.text, 'Güncellemeleri Microsoft Store yapar', `Ayarlar'daki yazı (${a.text})`);
      t.ok(a.boxDisabled && a.nowDisabled, 'otomatik denetim kutusu ve "Şimdi denetle" kapalı');
    }
  },
  {
    name: 'güncelleme: ayar kapalıyken sunucuya hiç gidilmez',
    timeout: 60,
    async prepare(ctx) {
      await server(ctx, feedRoute({ yml: yml() }));
      ctx.writeLibrary({ settings: { checkUpdates: false } });
    },
    cleanup,
    steps: [
      { js: async (v, h) => { await h.booted(); await h.sleep(3000); return { at: Date.now(), status: await window.api.updateStatus(), card: h.shown('#updateCard') }; } },
      {
        // Ayar yeniden açılınca denetim başlar.
        js: async (v, h) => {
          document.querySelector('.rail-btn[data-page="settings"]').click();
          const box = await h.until(() => document.querySelector('#sUpdAuto'));
          const was = box.checked;
          box.click();
          const shown = await h.until(() => /Yeni sürüm/.test(h.shown('#updateCard')), 10000);
          return { checked: was, shown: !!shown, saved: (await window.api.init()).state.settings.checkUpdates };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'kapalı');
      t.equal(ctx.times.filter(x => x <= a.at).length, 0, 'kapalıyken hiç istek yapılmadı');
      t.equal(a.card, '', 'kart gösterilmiyor');
      const b = t.step(r, 1, 'ayar');
      t.equal(b.checked, false, 'Ayarlar\'da kutu kapalı görünüyor');
      t.equal(b.saved, true, 'kutu açılınca ayar kaydedildi');
      t.ok(b.shown && ctx.requests.length > 0, `ayar açılınca denetim başladı (${ctx.requests.length} istek)`);
    }
  }
,
  {
    name: 'güncelleme: yeni sürümle ilk açılışta "güncellendi" denir, bir kez',
    timeout: 60,
    prepare(ctx) { ctx.writeLibrary({ settings: { lastVersion: '1.0.0' } }); },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const toast = await h.until(() => h.shown('#toast'), 5000);
          const again = await window.api.init();
          return { toast: toast || '', again: again.notice, saved: again.state.settings.lastVersion };
        }
      }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'güncellendi');
      t.ok(a.toast.includes('1.0.0 → ' + CURRENT) && /güncellendi/.test(a.toast), `bildirim gösterildi (${a.toast})`);
      t.equal(a.again, null, 'ikinci kez gösterilmiyor');
      t.equal(a.saved, CURRENT, 'yeni sürüm kaydedildi');
    }
  },
  {
    // 1.1.0 ve öncesinin kitaplığında lastVersion yok: bunlar da güncellenmiş sayılır.
    name: 'güncelleme: eski kitaplıkta (sürüm kaydı yok) da bildirilir',
    timeout: 60,
    prepare(ctx) {
      ctx.writeLibrary({});
      const f = path.join(ctx.userData, 'library.json');
      const lib = JSON.parse(fs.readFileSync(f, 'utf8'));
      delete lib.settings.lastVersion;
      fs.writeFileSync(f, JSON.stringify(lib));
    },
    steps: [
      { js: async (v, h) => { await h.booted(); return { toast: (await h.until(() => h.shown('#toast'), 5000)) || '' }; } }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'eski kitaplık');
      t.ok(a.toast.includes(CURRENT + ' sürümüne güncellendi') && !a.toast.includes('→'), `bildirim gösterildi (${a.toast})`);
      const saved = JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8')).settings.lastVersion;
      t.equal(saved, CURRENT, 'sürüm diske yazıldı');
    }
  },
  {
    name: 'güncelleme: sürüm değişmediyse bildirim yok',
    timeout: 60,
    steps: [
      { js: async (v, h) => { await h.booted(); await h.sleep(800); return { toast: h.shown('#toast'), notice: (await window.api.init()).notice }; } }
    ],
    check(r, t) {
      const a = t.step(r, 0, 'aynı sürüm');
      t.ok(!/güncellendi/.test(a.toast), `bildirim yok (${a.toast})`);
      t.equal(a.notice, null, 'snapshot bildirimi boş');
    }
  }
];
