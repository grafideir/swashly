// 1.3.0 ve 1.4.0 özellikleri: İngilizce arayüz, değişken font eksenleri, karşılaştırma, sistem tepsisi;
// OpenType ve Şelale sekmeleri, satır aralığı, Sistem teması, başlangıç, çıkışta kapatma, canlı klasörler.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');
const { allKeys } = require('./i18n-keys');

const TR_LETTERS = /[çğışöüÇĞİŞÖÜ]/;
const readLib = ctx => JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8'));
// Çıkışta kapatma testleri: n yerel font ve isteğe bağlı ayar.
const quitLibrary = (ctx, n, on) => {
  const dir = path.join(ctx.dir, 'quit');
  uniqueFonts(dir, n, 'Qx');
  ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], settings: { deactivateOnQuit: on } });
};
// Yerel fontların hepsini etkinleştirir; uygulama son adımdan sonra kendisi çıkar.
const quitActivate = async (v, h) => {
  await h.booted();
  const ids = h.local(await window.api.init()).map(f => f.id);
  const r = await window.api.activate(ids, true);
  return { ids, active: r.active };
};

// Sayfada görünen metinlerde (ve title/placeholder'larda) Türkçe harf arar. Fontların kendi
// önizlemeleri, glif listeleri, dosya yolları ve dil seçicideki "Türkçe" sayılmaz.
const SCAN = `(root => {
  const c = root.cloneNode(true);
  c.querySelectorAll('.preview, .axis-preview, .ot-sample, .ot-preview, .wf-line, .glyph-grid, .glyph-inspect, .info-grid dd, code, pre, .path, #sLang, #gsQuick, #print, option').forEach(e => e.remove());
  const hits = [];
  const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const s = walk.currentNode.nodeValue.trim(); if (/[çğışöüÇĞİŞÖÜ]/.test(s)) hits.push(s.slice(0, 80)); }
  for (const el of c.querySelectorAll('[title], [placeholder]')) for (const a of ['title', 'placeholder']) { const v = el.getAttribute(a); if (v && /[çğışöüÇĞİŞÖÜ]/.test(v) && el.id !== 'gsInput') hits.push(a + ': ' + v.slice(0, 80)); }
  return hits;
})`;

module.exports = [
  {
    name: 'dil: çeviri sözlüğü eksiksiz',
    timeout: 60,
    steps: [{ js: async (v, h) => {
      await h.booted();
      const { EN } = await import('./lang-en.js');
      return { keys: Object.keys(EN) };
    } }],
    check(r, t) {
      const en = new Set(t.step(r, 0, 'sözlük').keys || []);
      const missing = allKeys().filter(k => !en.has(k));
      t.ok(missing.length === 0, `her metnin İngilizcesi var (eksik: ${missing.slice(0, 8).join(' | ')})`);
      // Ana süreç: pencere başlıkları, dosya türleri, tepsi menüsü, bildirimler (src/lang.js)
      const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
      const mainKeys = new Set();
      for (const m of main.matchAll(/\bM\(([^()]*?)(?:,|\))/g)) for (const s of m[1].matchAll(/'([^']+)'/g)) mainKeys.add(s[1]);
      for (const m of main.matchAll(/updatedNotice = \{ s: '([^']+)'/g)) mainKeys.add(m[1]);
      const { EN: MAIN_EN } = require('../src/lang');
      const mainMissing = [...mainKeys].filter(k => !(k in MAIN_EN));
      t.ok(mainKeys.size >= 15, `ana süreç metinleri bulundu (${mainKeys.size})`);
      t.ok(mainMissing.length === 0, `ana süreç metinlerinin İngilizcesi var (eksik: ${mainMissing.join(' | ')})`);
      // Ana süreçte M() dışında kalmış Türkçe metin (hata günlüğü ve konsol yazıları hariç)
      const loose = main.split('\n').filter(l => /'[^']*[çğışöüÇĞİŞÖÜ][^']*'/.test(l) && !/\bM\(|^\s*\/\/|logError|console\.|updatedNotice = |DEFAULTS|require\(/.test(l));
      t.ok(loose.length === 0, `ana süreçte çevrilmeden gösterilen metin yok (${loose.map(l => l.trim().slice(0, 90)).join(' | ')})`);
    }
  },
  {
    name: 'dil: İngilizce Windows\'ta arayüz İngilizce',
    timeout: 120,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 3, 'Ln');
      // 1.3.0 ile açılmış kitaplık: eski kullanıcıları Türkçeye sabitleme kuralı burada işlemez.
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], settings: { lastVersion: '1.3.0' } });
      ctx.config = { locale: 'en-US' };
    },
    steps: [
      {
        js: `(async () => {
          const h = { until: async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, 100)); } return false; } };
          await h.until(() => document.getElementById('loading').hidden, 90000);
          const scan = ${SCAN};
          const out = { lang: document.documentElement.lang, search: document.getElementById('search').placeholder, hits: {} };
          out.hits.main = scan(document.getElementById('app'));
          const page = async (p) => { document.querySelector('.rail-btn[data-page="' + p + '"]').click(); await new Promise(r => setTimeout(r, 300)); out.hits[p] = scan(document.getElementById('app')); };
          await page('settings'); await page('glyphs'); await page('auto');
          document.querySelector('.rail-btn[data-page="fonts"]').click();
          document.querySelector('.fam').click();
          for (const tab of ['styles', 'waterfall', 'opentype', 'glyphs', 'info', 'css']) {
            document.querySelector('.tab[data-tab="' + tab + '"]').click();
            await new Promise(r => setTimeout(r, 900));
            out.hits['detail-' + tab] = scan(document.getElementById('app'));
          }
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          const rows = document.querySelectorAll('.row');
          rows[0].click();
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          rows[0].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
          rows[1].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
          out.hits.bulk = scan(document.getElementById('bulkBar'));
          document.querySelector('[data-b="cmp"]').click();
          await new Promise(r => setTimeout(r, 300));
          out.hits.compare = scan(document.getElementById('app'));
          document.getElementById('helpBtn').click();
          out.hits.help = scan(document.getElementById('modal'));
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          document.querySelector('#foldersNav .side-item').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 60, clientY: 200 }));
          await new Promise(r => setTimeout(r, 200));
          out.hits.folderMenu = document.getElementById('menu').hidden ? ['(menü açılmadı)'] : scan(document.getElementById('menu'));
          out.sample = document.querySelector('#comparePage h1') && document.querySelector('#comparePage h1').textContent;
          return out;
        })()`
      },
      {
        // Ayarlardan Türkçeye geçilir; sayfa yeniden yüklenir.
        js: `(async () => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          document.querySelector('.rail-btn[data-page="settings"]').click();
          const sel = document.getElementById('sLang');
          sel.value = 'tr';
          setTimeout(() => sel.dispatchEvent(new Event('change')), 50);
          return true;
        })()`
      },
      {
        wait: 2500,
        js: async (v, h) => {
          await h.booted();
          return { lang: document.documentElement.lang, search: document.getElementById('search').placeholder, setting: (await window.api.init()).state.settings.lang };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'İngilizce arayüz');
      t.equal(a.lang, 'en', 'sayfa dili en');
      t.equal(a.search, 'Search fonts', 'arama kutusu İngilizce');
      t.equal(a.sample, 'Compare', 'karşılaştırma başlığı İngilizce');
      for (const [where, hits] of Object.entries(a.hits || {})) t.ok(!hits.length, `${where}: Türkçe metin kalmadı (${(hits || []).slice(0, 4).join(' | ')})`);
      const b = t.step(r, 2, 'Türkçeye geçiş');
      t.equal(b.lang, 'tr', 'ayardan Türkçe seçilince arayüz Türkçe');
      t.equal(b.search, 'Fontlarda ara', 'arama kutusu Türkçe');
      t.equal(readLib(ctx).settings.lang, 'tr', 'dil ayarı kaydedildi');
    }
  },
  {
    name: 'dil: eski kitaplık İngilizce Windows\'ta Türkçe kalır',
    timeout: 60,
    prepare(ctx) {
      ctx.writeLibrary({ settings: { lastVersion: '1.2.0' } });
      ctx.config = { locale: 'en-US' };
    },
    steps: [{ js: async (v, h) => { await h.booted(); return { lang: document.documentElement.lang, setting: (await window.api.init()).state.settings.lang }; } }],
    check(r, t) {
      const a = t.step(r, 0, 'güncelleme');
      t.equal(a.lang, 'tr', 'arayüz Türkçe kaldı');
      t.equal(a.setting, 'tr', 'dil Türkçeye sabitlendi');
    }
  },
  {
    name: 'değişken font eksenleri',
    timeout: 90,
    prepare(ctx) {
      const src = path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', 'bahnschrift.ttf');
      const dir = path.join(ctx.dir, 'vf');
      fs.mkdirSync(dir, { recursive: true });
      const have = fs.existsSync(src);
      if (have) fs.copyFileSync(src, path.join(dir, 'vf.ttf'));
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
      return { have };
    },
    steps: [{
      js: async (v, h) => {
        if (!v.have) return { skipped: true };
        await h.booted();
        const st = await import('./state.js');
        const pages = await import('./pages.js');
        const fam = st.S.families.find(f => f.variable);
        if (!fam) return { fam: null };
        pages.openDetail(fam.key);
        const tab = document.querySelector('.tab[data-tab="axes"]');
        if (!tab) return { fam: fam.family, tab: false };
        tab.click();
        const sliders = await h.until(() => { const s = document.querySelectorAll('input[data-axis]'); return s.length && s; }, 15000);
        if (!sliders) return { fam: fam.family, tab: true, sliders: 0, body: document.getElementById('dBody').innerText.slice(0, 200) };
        // Metin tek satırda ölçülür: dar ekranda (CI) genişleyen metin alt satıra kayarsa
        // ölçülen, metnin değil kutunun genişliği olur.
        document.getElementById('axPreview').style.whiteSpace = 'nowrap';
        const width = () => { const el = document.getElementById('axPreview'); const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
        // Ölçmeden önce font gerçekten yüklenmiş olmalı; yoksa yedek fontla ölçülür.
        const alias = getComputedStyle(document.getElementById('axPreview')).fontFamily.split(',')[0].trim();
        await document.fonts.load(`48px ${alias}`);
        await document.fonts.ready;
        const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const set = (tag, val) => { const s = document.querySelector(`input[data-axis="${tag}"]`); s.value = val; s.dispatchEvent(new Event('input', { bubbles: true })); };
        const wdth = document.querySelector('input[data-axis="wdth"]');
        let narrow = 0, wide = 0;
        if (wdth) { set('wdth', wdth.min); await frame(); await h.sleep(150); narrow = width(); set('wdth', wdth.max); await frame(); await h.sleep(150); wide = width(); }
        return { fam: fam.family, tab: true, tags: [...sliders].map(s => s.dataset.axis), css: document.getElementById('axPreview').style.fontVariationSettings, narrow, wide };
      }
    }],
    check(r, t) {
      const a = t.step(r, 0, 'eksenler');
      if (a.skipped) { t.ok(true, 'bu Windows\'ta Bahnschrift yok, atlandı'); return; }
      t.ok(!!a.fam, 'değişken font tanındı');
      t.ok(a.tab, 'Eksenler sekmesi görünüyor');
      t.ok((a.tags || []).includes('wght') && (a.tags || []).includes('wdth'), `kalınlık ve genişlik kaydırıcıları var (${(a.tags || []).join(', ')})`);
      t.ok(/wdth/.test(a.css || ''), `önizlemeye font-variation-settings uygulandı (${a.css})`);
      t.ok(a.wide > a.narrow * 1.05, `genişlik ekseni metni gerçekten genişletiyor (${Math.round(a.narrow)} → ${Math.round(a.wide)} px)`);
    }
  },
  {
    name: 'karşılaştırma',
    timeout: 90,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 3, 'Cm');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const rows = document.querySelectorAll('.row');
        for (const r of rows) r.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
        const btn = document.querySelector('[data-b="cmp"]');
        if (!btn) return { button: false };
        btn.click();
        const page = document.getElementById('comparePage');
        const out = { button: true, visible: !page.hidden, rows: page.querySelectorAll('.cmp-row').length };
        document.getElementById('cText').value = 'Karşılaştırma';
        document.getElementById('cText').dispatchEvent(new Event('input'));
        out.text = [...page.querySelectorAll('[data-cmp-text]')].every(e => e.textContent === 'Karşılaştırma');
        page.querySelector('[data-mode="overlay"]').click();
        out.layers = page.querySelectorAll('.cmp-layer').length;
        page.querySelector('[data-rm]').click();
        out.afterRemove = page.querySelectorAll('.cmp-layer').length;
        out.removeLeft = page.querySelectorAll('[data-rm]').length; // 2 aile kalınca çıkarma düğmesi yok
        page.querySelector('[data-mode="rows"]').click();
        await h.sleep(500);
        out.ready = page.querySelectorAll('.cmp-row .preview:not(.pending)').length;
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        out.closed = page.hidden;
        return out;
      }
    }],
    check(r, t) {
      const a = t.step(r, 0, 'karşılaştırma');
      t.ok(a.button, 'çoklu seçimde Karşılaştır düğmesi var');
      t.ok(a.visible, 'karşılaştırma sayfası açıldı');
      t.equal(a.rows, 3, 'üç aile alt alta');
      t.ok(a.text, 'önizleme metni hepsinde değişti');
      t.equal(a.layers, 3, 'üst üste görünümde üç katman');
      t.equal(a.afterRemove, 2, 'bir aile çıkarıldı');
      t.equal(a.removeLeft, 0, 'iki aile kalınca çıkarma düğmesi gizlendi');
      t.equal(a.ready, 2, 'fontlar yüklendi');
      t.ok(a.closed, 'Esc ile kapandı');
    }
  },
  {
    name: 'sistem tepsisi',
    timeout: 60,
    prepare(ctx) {
      ctx.config = { noTray: false, reportWindow: true };
    },
    steps: [
      { js: async (v, h) => { await h.booted(); window.api.win('close'); return true; } },
      // Yük altında gizlenme gecikebilir: sabit süre yerine gizlenmeyi bekle.
      { wait: 300, js: async (v, h) => ({ alive: true, hidden: !!await h.until(() => document.hidden, 5000) }) },
      {
        js: async () => {
          const s = (await window.api.init()).state.settings;
          await window.api.set('settings', { ...s, tray: false });
          return true;
        }
      }
    ],
    check(r, t, ctx) {
      t.ok(t.step(r, 1, 'kapatma').alive, 'pencere kapatılınca uygulama tepside çalışmaya devam etti');
      t.ok(t.step(r, 1, 'kapatma').hidden, 'pencere gizlendi');
      // Açılıştaki 'hazır olunca göster' gizlenmiş pencereyi yeniden açmamalı.
      const line = ctx.log.find(l => l.includes('[test] window'));
      t.ok(line && JSON.parse(line.slice(line.indexOf('{'))).visible === false, 'pencere gizli kaldı (' + (line || 'rapor yok') + ')');
      const s = readLib(ctx).settings;
      t.ok(s.trayHintShown === true, 'tepsi bilgisi bir kez gösterildi olarak işaretlendi');
      t.ok(s.tray === false, 'tepsi ayarı kapatılabiliyor');
    }
  },
  {
    name: 'ayarlar: 1.4.0 ayarları doğrulanır',
    timeout: 60,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'a'), b = path.join(ctx.dir, 'b');
      fs.mkdirSync(a); fs.mkdirSync(b);
      ctx.writeLibrary({
        folders: [{ id: 'fa', path: a, autoActivate: true }, { id: 'fb', path: b, autoActivate: 'evet' }],
        settings: { lineHeight: 5, deactivateOnQuit: 'evet' }
      });
    },
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const s0 = (await window.api.init()).state;
        const set = async lh => {
          const s = (await window.api.init()).state.settings;
          await window.api.set('settings', { ...s, lineHeight: lh });
          return (await window.api.init()).state.settings.lineHeight;
        };
        return {
          lh: s0.settings.lineHeight, dq: s0.settings.deactivateOnQuit, folders: s0.folders,
          low: await set(0.1), round: await set(1.333), bad: await set('x'), nan: await set(NaN)
        };
      }
    }],
    check(r, t) {
      const o = t.step(r, 0, 'ayarlar');
      t.equal(o.lh, 2, 'aralık dışı satır aralığı 2.0\'a sıkıştırıldı');
      t.equal(o.dq, false, 'geçersiz "çıkışta kapat" değeri kapalıya döndü');
      t.equal(o.folders && o.folders[0].autoActivate, true, 'klasörün autoActivate: true değeri korundu');
      t.ok(o.folders && !('autoActivate' in o.folders[1]), 'geçersiz autoActivate değeri atıldı');
      t.equal(o.low, 0.8, 'satır aralığı alt sınırı 0.8');
      t.equal(o.round, 1.33, 'satır aralığı iki ondalığa yuvarlandı');
      t.equal(o.bad, 1.33, 'geçersiz satır aralığı mevcut değeri korudu');
      t.equal(o.nan, 1.33, 'NaN satır aralığı mevcut değeri korudu');
    }
  },
  {
    name: 'OpenType sekmesi',
    timeout: 90,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'ot');
      fs.mkdirSync(dir);
      fs.copyFileSync(path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', 'arial.ttf'), path.join(dir, 'arial.ttf'));
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const ot = await import('./opentype.js');
        const unit = {
          vis: ot.visibleFeatures(['ccmp', 'mark', 'ss01', 'ss01', '"x"y', 'liga', 'kern']),
          css: ot.featureSettingsCss({ ss01: 1, liga: 0 }),
          empty: ot.featureSettingsCss({}),
          ss: ot.featureName('ss03'), cv: ot.featureName('cv12'), unk: ot.featureName('zzzz')
        };
        const st = await import('./state.js');
        const pages = await import('./pages.js');
        const fam = st.S.families.find(f => f.family === 'Arial');
        if (!fam) return { unit, fam: null };
        pages.openDetail(fam.key);
        document.querySelector('.tab[data-tab="opentype"]').click();
        await h.until(() => document.querySelector('.ot-card'), 20000);
        const tags = [...document.querySelectorAll('.ot-card')].map(e => e.dataset.tag);
        const pv = () => getComputedStyle(document.getElementById('otPreview')).fontFeatureSettings;
        const card = tag => document.querySelector('.ot-card[data-tag="' + tag + '"]');
        const cardOn = card('kern').classList.contains('on') && card('kern').getAttribute('aria-pressed') === 'true';
        const before = pv();
        card('onum').click();
        card('kern').click();
        return { unit, tags, before, after: pv(), cardOn, kernOff: !card('kern').classList.contains('on') };
      }
    }],
    check(r, t) {
      const o = t.step(r, 0, 'OpenType');
      const u = o.unit || {};
      t.equal(JSON.stringify(u.vis), '["ss01","liga","kern"]', 'gizli, tekrar eden ve bozuk etiketler atıldı');
      t.equal(u.css, '"liga" 0, "ss01" 1', 'CSS yalnızca değişenleri alfabetik yazıyor');
      t.equal(u.empty, 'normal', 'değişiklik yoksa normal');
      t.equal(u.ss, 'Stil takımı 3', 'stil takımı adı');
      t.equal(u.cv, 'Karakter çeşidi 12', 'karakter çeşidi adı');
      t.equal(u.unk, 'zzzz', 'bilinmeyen etiket koduyla gösterilir');
      const tags = o.tags || [];
      t.ok(['ss01', 'onum', 'frac'].every(x => tags.includes(x)), 'Arial\'ın özellikleri listelendi (' + tags.join(' ') + ')');
      t.ok(!tags.some(x => ['ccmp', 'mark', 'mkmk'].includes(x)), 'zorunlu özellikler gizli');
      t.equal(tags.filter(x => x === 'ss01').length, 1, 'her etiket bir kez');
      t.ok(o.cardOn, 'kern kartı başta açık görünüyor');
      t.ok(o.kernOff, 'kern kartı kapatılabildi');
      t.ok(/"kern" 0/.test(o.after || '') && /"onum"(?: 1)?(?:,|$)/.test(o.after || ''), 'kartlar önizlemeyi değiştirdi (' + o.before + ' → ' + o.after + ')');
    }
  },
  {
    name: 'Şelale sekmesi',
    timeout: 90,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'wf');
      fs.mkdirSync(dir);
      for (const n of ['arial.ttf', 'arialbd.ttf']) fs.copyFileSync(path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', n), path.join(dir, n));
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const st = await import('./state.js');
        const pages = await import('./pages.js');
        const fam = st.S.families.find(f => f.family === 'Arial');
        if (!fam) return { fam: null };
        pages.openDetail(fam.key);
        const tabs = [...document.querySelectorAll('.tab')].map(e => e.dataset.tab);
        document.querySelector('.tab[data-tab="waterfall"]').click();
        await h.until(() => document.querySelectorAll('.wf-line').length, 20000);
        const lines = [...document.querySelectorAll('.wf-line')];
        const sizes = lines.map(e => parseFloat(getComputedStyle(e).fontSize));
        const labels = [...document.querySelectorAll('.wf-size')].map(e => e.textContent.trim());
        const box = document.getElementById('wfText');
        box.focus();
        box.value = 'Merhaba şelale';
        box.dispatchEvent(new Event('input', { bubbles: true }));
        await h.sleep(400);
        const focused = document.activeElement && document.activeElement.id;
        const lineText = document.querySelector('.wf-line').textContent;
        const toolbar = document.getElementById('previewText').value;
        document.querySelector('.tab[data-tab="opentype"]').click();
        await h.until(() => document.querySelector('.ot-card[data-tag="onum"]'), 20000);
        document.querySelector('.ot-card[data-tag="onum"]').click();
        document.querySelector('.tab[data-tab="waterfall"]').click();
        await h.until(() => document.querySelector('.wf-line'), 20000);
        const wfFeatures = getComputedStyle(document.querySelector('.wf-line')).fontFeatureSettings;
        document.querySelector('.tab[data-tab="styles"]').click();
        const second = document.querySelectorAll('.style-row')[1];
        second.querySelector('.preview').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await h.until(() => document.getElementById('wfStyle'), 5000);
        return {
          tabs, sizes, labels, focused, lineText, toolbar, wfFeatures, secondId: second.dataset.id,
          activeTab: document.querySelector('.tab.active') && document.querySelector('.tab.active').dataset.tab,
          wfStyle: document.getElementById('wfStyle') && document.getElementById('wfStyle').value
        };
      }
    }, { wait: 700, js: () => true }],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'Şelale');
      t.equal((o.tabs || []).join(), 'styles,waterfall,opentype,glyphs,info,css', 'sekme sırası');
      t.equal((o.sizes || []).join(), '120,96,72,60,48,36,30,24,20,16,14,12,10', 'Şelale boyutları');
      t.equal((o.labels || [])[2], '72 px', 'boyut etiketi');
      t.equal(o.focused, 'wfText', 'yazarken metin kutusundaki imleç kaybolmadı');
      t.equal(o.lineText, 'Merhaba şelale', 'satırlar yazılan metni gösteriyor');
      t.equal(o.toolbar, 'Merhaba şelale', 'araç çubuğundaki önizleme metni de değişti');
      t.ok(/"onum"(?: 1)?(?:,|$)/.test(o.wfFeatures || ''), 'OpenType seçimi Şelale\'de uygulandı (' + o.wfFeatures + ')');
      t.equal(o.activeTab, 'waterfall', 'stile çift tıklama Şelale\'yi açtı');
      t.equal(o.wfStyle, o.secondId, 'çift tıklanan stil seçili');
      t.equal(readLib(ctx).settings.previewText, 'Merhaba şelale', 'önizleme metni kaydedildi');
    }
  },
  {
    name: 'satır aralığı',
    timeout: 60,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'lh');
      fs.mkdirSync(dir);
      uniqueFonts(dir, 3, 'Lh');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }], settings: { view: 'list', size: 42 } });
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          await h.until(() => document.querySelector('.row'), 20000);
          const row = () => document.querySelector('.row');
          const lh = () => getComputedStyle(document.body).getPropertyValue('--lh').trim();
          const h0 = row().offsetHeight;
          document.getElementById('colorBtn').click();
          const slider = await h.until(() => document.getElementById('plh'), 5000);
          slider.value = '2';
          slider.dispatchEvent(new Event('input', { bubbles: true }));
          await h.sleep(100);
          return {
            h0, lh2: lh(), h2: row().offsetHeight, shown: document.getElementById('plhVal').textContent,
            previewLh: getComputedStyle(row().querySelector('.preview')).lineHeight
          };
        }
      },
      { wait: 700, js: async () => (await window.api.init()).state.settings.lineHeight },
      {
        js: async (v, h) => {
          document.getElementById('resetBtn').click();
          await h.sleep(100);
          return { lh: getComputedStyle(document.body).getPropertyValue('--lh').trim(), h: document.querySelector('.row').offsetHeight };
        }
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'kaydırıcı');
      t.equal(a.h0, 99, 'varsayılan satır yüksekliği değişmedi');
      t.equal(a.lh2, '2', '--lh değişkeni ayarlandı');
      t.equal(a.h2, 130, 'satır yüksekliği satır aralığına göre büyüdü');
      t.equal(a.previewLh, '84px', 'önizlemenin satır aralığı uygulandı');
      t.ok(/^2([.,]0+)?$/.test(a.shown || ''), 'kaydırıcının yanında değer yazıyor (' + a.shown + ')');
      t.equal(t.step(r, 1, 'kayıt'), 2, 'satır aralığı kaydedildi');
      const b = t.step(r, 2, 'sıfırlama');
      t.equal(b.lh, '1.25', 'sıfırlama satır aralığını 1.25 yaptı');
      t.equal(b.h, 99, 'sıfırlamadan sonra satır yüksekliği eski hâline döndü');
      t.equal(readLib(ctx).settings.lineHeight, 1.25, 'sıfırlama kaydedildi');
    }
  },
  {
    name: 'tema: yeni kurulumda Sistem, Windows moduna uyar',
    noLibrary: true,
    timeout: 60,
    prepare(ctx) { ctx.config = { themeSource: 'dark', reportWindow: true }; },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          return { theme: (await window.api.init()).state.settings.theme, cls: [...document.body.classList] };
        }
      },
      { themeSource: 'light', wait: 600, js: () => [...document.body.classList] },
      {
        js: async (v, h) => {
          document.querySelector('.rail-btn[data-page="settings"]').click();
          (await h.until(() => document.querySelector('[data-theme="nord"]'), 5000)).click();
          await h.sleep(200);
          const nord = [...document.body.classList];
          const sys = await h.until(() => document.querySelector('[data-theme="system"]'), 5000);
          if (!sys) return { nord, noCard: true };
          sys.click();
          await h.sleep(600);
          return {
            nord, cls: [...document.body.classList],
            on: !!document.querySelector('[data-theme="system"].on'),
            theme: (await window.api.init()).state.settings.theme
          };
        }
      }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'açılış');
      t.equal(a.theme, 'system', 'yeni kurulumda tema Sistem');
      t.ok((a.cls || []).includes('theme-dark'), 'Windows koyu modda koyu tema');
      const b = t.step(r, 1, 'Windows açık moda geçti') || [];
      t.ok(b.includes('theme-light') && !b.includes('theme-dark'), 'tema canlı değişti');
      t.equal(b.filter(c => c.startsWith('theme-')).length, 1, 'body\'de tek tema sınıfı var');
      const c = t.step(r, 2, 'Ayarlar');
      t.ok((c.nord || []).includes('theme-nord'), 'başka tema seçilebiliyor');
      t.equal(c.theme, 'system', 'Sistem kartı ayarı Sistem yaptı');
      t.ok((c.cls || []).includes('theme-light') && !(c.cls || []).includes('theme-nord'), 'Sistem kartı Windows moduna döndü');
      t.ok(c.on, 'Sistem kartı seçili görünüyor');
      t.ok(/\[test\] window .*"bg":"#141414"/.test(ctx.log.join('\n')), 'koyu modda pencere arka planı koyu');
    }
  },
  {
    name: 'tema: eski kitaplıkta kayıtlı tema korunur',
    timeout: 60,
    prepare(ctx) {
      ctx.config = { themeSource: 'light' };
      ctx.writeLibrary({ settings: { theme: undefined, lastVersion: '1.3.0' } });
    },
    steps: [{
      js: async (v, h) => {
        await h.booted();
        return { theme: (await window.api.init()).state.settings.theme, cls: [...document.body.classList] };
      }
    }, { wait: 700, js: () => true }],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'açılış');
      t.equal(o.theme, 'dark', 'eski kullanıcının teması Grafit kaldı');
      t.ok((o.cls || []).includes('theme-dark'), 'Windows açık modda olsa da koyu tema');
      t.equal(readLib(ctx).settings.theme, 'dark', 'tema kaydedildi');
    }
  },
  {
    name: 'başlangıç: ayar açılıp kapatılır',
    timeout: 60,
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const before = await window.api.startupStatus();
        document.querySelector('.rail-btn[data-page="settings"]').click();
        const box = await h.until(() => document.getElementById('sStartup'), 5000);
        await h.until(() => !box.dataset.loading, 5000);
        box.click();
        const on = await h.until(async () => { const st = await window.api.startupStatus(); return st.enabled ? st : null; }, 5000);
        box.click();
        await h.sleep(300);
        const off = await window.api.startupStatus();
        return { before, on, off, checked: box.checked, label: box.closest('.field').innerText };
      }
    }],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'ayar');
      t.ok(o.before && o.before.supported === true && o.before.enabled === false, 'başta kapalı ve destekleniyor');
      t.ok(o.on && o.on.enabled === true, 'kutuya tıklayınca açıldı');
      t.ok(o.off && o.off.enabled === false, 'ikinci tıklamada kapandı');
      t.equal(o.checked, false, 'kutu kapalı görünüyor');
      const sets = ctx.log.filter(l => l.includes('[test] login-item')).map(l => JSON.parse(l.slice(l.indexOf('{'))));
      t.equal(sets.length, 2, 'Windows başlangıç kaydı iki kez yazıldı');
      t.ok(sets[0] && sets[0].openAtLogin === true && sets[0].name === 'Swashly' && JSON.stringify(sets[0].args) === '["--hidden"]', 'kayıt Swashly adıyla, gizli açılış argümanıyla yazıldı');
      t.ok(sets[0] && typeof sets[0].path === 'string' && sets[0].path.length > 0, 'kayıtta uygulama yolu var');
      t.ok(sets[1] && sets[1].openAtLogin === false && sets[1].name === 'Swashly', 'kapatınca kayıt silindi');
    }
  },
  {
    name: 'başlangıç: Store sürümünde devre dışı',
    timeout: 60,
    prepare(ctx) { ctx.config = { store: true }; },
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const st = await window.api.startupStatus();
        const after = await window.api.setStartup(true);
        document.querySelector('.rail-btn[data-page="settings"]').click();
        const box = await h.until(() => document.getElementById('sStartup'), 5000);
        await h.sleep(300);
        return { st, after, disabled: box.disabled, text: box.closest('.field').innerText };
      }
    }],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'Store');
      t.ok(o.st && o.st.supported === false && o.st.enabled === false, 'Store sürümünde desteklenmiyor');
      t.ok(o.after && o.after.enabled === false, 'açma isteği yok sayıldı');
      t.ok(o.disabled, 'kutu devre dışı');
      t.ok(/Microsoft Store sürümünde henüz yok/.test(o.text || ''), 'neden açılamadığı yazıyor');
      t.ok(!ctx.log.some(l => l.includes('[test] login-item')), 'Windows başlangıç kaydına dokunulmadı');
    }
  },
  {
    name: 'başlangıç: --hidden, tepsi yokken simge durumunda',
    timeout: 60,
    prepare(ctx) { ctx.args = ['--hidden']; ctx.config = { reportWindow: true }; },
    steps: [{ js: async (v, h) => { await h.booted(); return true; } }, { wait: 500, js: () => true }],
    check(r, t, ctx) {
      t.step(r, 0, 'açılış');
      const line = ctx.log.find(l => l.includes('[test] window'));
      const w = line ? JSON.parse(line.slice(line.indexOf('{'))) : {};
      t.equal(w.minimized, true, 'pencere simge durumunda açıldı');
      t.equal(w.tray, false, 'tepsi simgesi yok');
    }
  },
  {
    name: 'başlangıç: --hidden, tepsi varken pencere görünmez',
    timeout: 60,
    prepare(ctx) { ctx.args = ['--hidden']; ctx.config = { noTray: false, reportWindow: true }; },
    steps: [{ js: async (v, h) => { await h.booted(); return true; } }, { wait: 500, js: () => true }],
    check(r, t, ctx) {
      t.step(r, 0, 'açılış');
      const line = ctx.log.find(l => l.includes('[test] window'));
      const w = line ? JSON.parse(line.slice(line.indexOf('{'))) : {};
      t.equal(w.visible, false, 'pencere gösterilmedi');
      t.equal(w.tray, true, 'tepsi simgesi var');
    }
  },
  {
    name: 'çıkışta kapatma: fontlar kaldırılır, etkin listesi korunur',
    timeout: 60,
    prepare: ctx => quitLibrary(ctx, 2, false),
    steps: [{
      js: async (v, h) => {
        await h.booted();
        const ids = h.local(await window.api.init()).map(f => f.id);
        const r = await window.api.activate(ids, true);
        document.querySelector('.rail-btn[data-page="settings"]').click();
        const box = await h.until(() => document.getElementById('sDeactQuit'), 5000);
        box.click();
        await h.sleep(300);
        return { ids, active: r.active, setting: (await window.api.init()).state.settings.deactivateOnQuit };
      }
    }],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'etkinleştirme');
      t.equal((o.active || []).length, 2, 'iki font etkinleştirildi');
      t.equal(o.setting, true, 'Ayarlar\'daki kutu ayarı açtı');
      t.ok(ctx.log.some(l => /\[test\] quit-deactivated 2$/.test(l)), 'çıkışta iki font Windows\'tan kaldırıldı');
      const lib = readLib(ctx);
      t.ok((o.ids || []).length === 2 && o.ids.every(id => lib.active.includes(id)), 'etkin listesi korundu (bir sonraki açılışta yeniden yüklenir)');
      t.equal(lib.settings.deactivateOnQuit, true, 'ayar kaydedildi');
    }
  },
  {
    name: 'çıkışta kapatma: ayar kapalıyken dokunulmaz',
    timeout: 60,
    prepare: ctx => quitLibrary(ctx, 2, false),
    steps: [{ js: quitActivate }],
    check(r, t, ctx) {
      t.equal((t.step(r, 0, 'etkinleştirme').active || []).length, 2, 'iki font etkinleştirildi');
      t.ok(!ctx.log.some(l => l.includes('quit-deactivated')), 'çıkışta fontlara dokunulmadı');
      t.equal(readLib(ctx).active.length, 2, 'etkin listesi aynı');
    }
  },
  {
    name: 'çıkışta kapatma: Windows kapanırken yapılmaz',
    timeout: 60,
    prepare(ctx) { quitLibrary(ctx, 2, true); ctx.config = { simulateSessionEnd: true }; },
    steps: [{ js: quitActivate }],
    check(r, t, ctx) {
      t.equal((t.step(r, 0, 'etkinleştirme').active || []).length, 2, 'iki font etkinleştirildi');
      t.ok(!ctx.log.some(l => l.includes('quit-deactivated')), 'oturum kapanırken fontlara dokunulmadı');
      t.equal(readLib(ctx).active.length, 2, 'etkin listesi aynı');
    }
  },
  {
    name: 'çıkışta kapatma: süre sınırında yine çıkar',
    timeout: 60,
    prepare(ctx) { quitLibrary(ctx, 3, true); ctx.config = { deactivateDelay: 700, quitDeadline: 1000 }; },
    steps: [{ js: quitActivate }],
    check(r, t, ctx) {
      t.equal((t.step(r, 0, 'etkinleştirme').active || []).length, 3, 'üç font etkinleştirildi');
      const line = ctx.log.find(l => l.includes('[test] quit-deactivated'));
      const n = line ? +line.split(' ').pop() : -1;
      t.ok(n >= 1 && n < 3, 'süre dolunca kaldırma durdu (' + n + ' font kaldırıldı)');
      t.ok(!ctx.log.includes('[zaman aşımı]'), 'uygulama süre sınırından sonra kapandı');
      t.equal(readLib(ctx).active.length, 3, 'etkin listesi aynı');
    }
  },
  {
    name: 'canlı izleme: eklenen ve silinen font listeye yansır',
    timeout: 90,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), b = path.join(ctx.dir, 'B'), x = path.join(ctx.dir, 'x');
      const [old] = uniqueFonts(a, 1, 'Wa');
      uniqueFonts(b, 40, 'Wb');
      const [nw] = uniqueFonts(x, 1, 'Wn');
      ctx.writeLibrary({ folders: [{ id: 'fa', path: a }, { id: 'fb', path: b }], settings: { view: 'list', size: 42 } });
      return { a, oldFile: old.file, newFile: nw.file };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const st = await import('./state.js');
          // Bildirimler birkaç saniyede kaybolur: hepsini topla.
          window.__toasts = [];
          new MutationObserver(() => { const el = document.getElementById('toast'); if (!el.hidden) window.__toasts.push(el.textContent); })
            .observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true, attributes: true });
          const row = (await h.until(() => document.querySelectorAll('#list .row')[1], 10000));
          row.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
          const list = document.getElementById('list');
          list.scrollTop = 150;
          await h.sleep(300);
          return { fams: st.S.families.length, sel: [...st.S.selection], top: list.scrollTop };
        }
      },
      {
        fs: v => [{ op: 'copy', from: v.newFile, to: path.join(v.a, 'Wn001.ttf') }, { op: 'remove', from: v.oldFile }],
        js: async (v, h) => {
          const st = await import('./state.js');
          const t0 = Date.now();
          const has = n => st.S.families.some(f => f.family === n);
          const ok = await h.until(() => has('Wn001') && !has('Wa001'), 10000);
          await h.sleep(300);
          return { ok: !!ok, ms: Date.now() - t0, sel: [...st.S.selection], top: document.getElementById('list').scrollTop, toasts: window.__toasts };
        }
      },
      { wait: 800, js: () => true }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'başlangıç');
      const b = t.step(r, 1, 'değişiklik');
      t.equal(a.fams, 41, 'başta 41 aile');
      t.ok(b.ok, 'yeni font göründü, silinen kayboldu (' + b.ms + ' ms)');
      t.ok((a.sel || []).length === 1 && JSON.stringify(b.sel) === JSON.stringify(a.sel), 'seçim korundu');
      t.ok(a.top > 0 && Math.abs(b.top - a.top) <= 2, 'kaydırma konumu korundu (' + a.top + ' → ' + b.top + ')');
      const all = (b.toasts || []).join(' | ');
      t.ok(/1 yeni font/.test(all), 'yeni font bildirildi (' + all + ')');
      t.ok(/1 font kaldırıldı/.test(all), 'kaldırılan font bildirildi');
      const cache = JSON.parse(fs.readFileSync(path.join(ctx.userData, 'scan-cache.json'), 'utf8'));
      const bDir = path.join(ctx.dir, 'B');
      t.ok(fs.readdirSync(bDir).every(n => Object.hasOwn(cache, path.join(bDir, n))), 'öteki klasörün tarama önbelleği silinmedi');
    }
  },
  {
    name: 'canlı izleme: klasör taşınınca içindeki fontlar gelir',
    timeout: 60,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), pack = path.join(ctx.dir, 'pack');
      uniqueFonts(a, 1, 'Wa');
      uniqueFonts(pack, 2, 'Wp');
      ctx.writeLibrary({ folders: [{ id: 'fa', path: a }] });
      return { a, pack };
    },
    steps: [
      { js: async (v, h) => { await h.booted(); return true; } },
      {
        fs: v => [{ op: 'rename', from: v.pack, to: path.join(v.a, 'pack') }],
        js: async (v, h) => {
          const st = await import('./state.js');
          const has = n => st.S.families.some(f => f.family === n);
          return { ok: !!await h.until(() => has('Wp001') && has('Wp002'), 10000), fams: st.S.families.length };
        }
      }
    ],
    check(r, t) {
      t.step(r, 0, 'açılış');
      const o = t.step(r, 1, 'taşıma');
      t.ok(o.ok, 'taşınan klasördeki iki font göründü');
      t.equal(o.fams, 3, 'toplam 3 aile');
    }
  },
  {
    name: 'canlı izleme: toplu kopyada az tarama',
    timeout: 90,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), src = path.join(ctx.dir, 'src');
      uniqueFonts(a, 1, 'Wa');
      uniqueFonts(src, 50, 'Wc');
      ctx.writeLibrary({ folders: [{ id: 'fa', path: a }] });
      return { a, src };
    },
    steps: [
      { js: async (v, h) => { await h.booted(); return true; } },
      {
        // Ortam değişkeni sınırı için dosya listesi adımda üretilir.
        fs: v => fs.readdirSync(v.src).map(n => ({ op: 'copy', from: path.join(v.src, n), to: path.join(v.a, n) })),
        js: async (v, h) => {
          const st = await import('./state.js');
          await h.until(() => st.S.families.length === 51, 20000);
          await h.sleep(2500); // geç gelen olaylar da taransın
          return st.S.families.length;
        }
      }
    ],
    check(r, t, ctx) {
      t.equal(t.step(r, 1, 'kopya'), 51, '50 yeni aile göründü');
      const n = ctx.log.filter(l => l.includes('[test] rescan')).length;
      t.ok(n >= 1 && n <= 3, '50 dosya için ' + n + ' tarama');
    }
  },
  {
    name: 'canlı izleme: izlenen klasör silinince uygulama çalışır, etkin liste korunur',
    timeout: 60,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), b = path.join(ctx.dir, 'B');
      uniqueFonts(a, 1, 'Wa');
      uniqueFonts(b, 3, 'Wd');
      ctx.writeLibrary({ folders: [{ id: 'fa', path: a }, { id: 'fb', path: b }] });
      return { b };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const id = (await window.api.init()).fonts.find(f => f.folderId === 'fb').id;
          const r = await window.api.activate([id], true);
          return { id, active: r.active };
        }
      },
      {
        fs: v => [{ op: 'remove', from: v.b }],
        js: async (v, h) => {
          const st = await import('./state.js');
          const gone = await h.until(() => st.S.families.length === 1, 10000);
          return { alive: true, gone: !!gone };
        }
      },
      { wait: 500, js: () => true }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'etkinleştirme');
      t.ok((a.active || []).includes(a.id), 'B\'deki font etkinleştirildi');
      const b = t.step(r, 1, 'silme');
      t.ok(b.alive, 'uygulama yanıt veriyor');
      t.ok(b.gone, 'silinen klasörün fontları listeden kalktı');
      t.ok(readLib(ctx).active.includes(a.id), 'etkin listesi korundu');
      t.ok(!ctx.log.some(l => l.includes('[test] fs-error')), 'dosya işlemi yapıldı');
    }
  },
  {
    name: 'otomatik klasör: yalnızca bayraktan sonra gelen font etkinleşir',
    timeout: 60,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A'), x = path.join(ctx.dir, 'x');
      uniqueFonts(a, 1, 'Va');
      const [f2] = uniqueFonts(x, 1, 'Vb');
      ctx.writeLibrary({ folders: [{ id: 'fA', path: a }] });
      return { a, f2: f2.file };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          window.__toasts = [];
          new MutationObserver(() => { const el = document.getElementById('toast'); if (!el.hidden) window.__toasts.push(el.textContent); })
            .observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true, attributes: true });
          document.querySelector('#foldersNav .side-item').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 60, clientY: 200 }));
          const item = await h.until(() => [...document.querySelectorAll('#menu .mi')].find(b => b.textContent.includes('Yeni fontları otomatik etkinleştir')), 3000);
          if (!item) return { noItem: true };
          const wasChecked = item.classList.contains('checked');
          item.click();
          const mark = await h.until(() => document.querySelector('#foldersNav .auto-mark'), 3000);
          return { wasChecked, mark: !!mark, title: mark ? mark.title : '' };
        }
      },
      {
        fs: v => [{ op: 'copy', from: v.f2, to: path.join(v.a, 'Vb001.ttf') }],
        js: async (v, h) => {
          const st = await import('./state.js');
          const on = await h.until(() => st.S.st.active.some(id => id.includes('Vb001')), 10000);
          await h.sleep(300);
          return { on: !!on, toasts: window.__toasts };
        }
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'menü');
      t.ok(!a.noItem, 'klasör menüsünde seçenek var');
      t.equal(a.wasChecked, false, 'seçenek başta kapalı');
      t.ok(a.mark, 'kenar çubuğunda otomatik işareti göründü');
      t.equal(a.title, 'Yeni fontlar otomatik etkinleşir', 'işaretin açıklaması');
      const b = t.step(r, 1, 'yeni font');
      t.ok(b.on, 'sonradan gelen font etkinleşti');
      t.ok((b.toasts || []).some(x => /1 yeni font etkinleştirildi/.test(x)), 'bildirildi (' + (b.toasts || []).join(' | ') + ')');
      const lib = readLib(ctx);
      t.equal(lib.folders[0].autoActivate, true, 'ayar kaydedildi');
      t.ok(lib.active.some(id => id.includes('Vb001')), 'yeni font etkin listesinde');
      t.ok(!lib.active.some(id => id.includes('Va001')), 'önceden duran font etkinleşmedi');
    }
  },
  {
    name: 'otomatik klasör: kapalıyken eklenen font açılışta etkinleşir',
    timeout: 60,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A');
      const [f1] = uniqueFonts(a, 1, 'Va');
      uniqueFonts(a, 1, 'Vb');
      ctx.writeLibrary({ folders: [{ id: 'fA', path: a, autoActivate: true }] });
      fs.writeFileSync(path.join(ctx.userData, 'auto-known.json'), JSON.stringify({ fA: [path.resolve(f1.file).toLowerCase()] }));
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const st = await import('./state.js');
          await h.until(() => st.S.st.active.length > 0, 10000);
          await h.sleep(500);
          return st.S.st.active;
        }
      },
      { wait: 700, js: () => true }
    ],
    check(r, t, ctx) {
      const shown = t.step(r, 0, 'açılış') || [];
      t.ok(shown.length === 1 && shown[0].includes('Vb001'), 'arayüzde yalnızca yeni font etkin');
      const lib = readLib(ctx);
      t.ok(lib.active.length === 1 && lib.active[0].includes('Vb001'), 'yalnızca kapalıyken eklenen font etkinleşti');
      const known = JSON.parse(fs.readFileSync(path.join(ctx.userData, 'auto-known.json'), 'utf8'));
      t.equal((known.fA || []).length, 2, 'taban güncellendi');
    }
  },
  {
    name: 'otomatik klasör: taban yoksa hiçbir şey etkinleşmez',
    timeout: 60,
    prepare(ctx) {
      const a = path.join(ctx.dir, 'A');
      uniqueFonts(a, 1, 'Va');
      uniqueFonts(a, 1, 'Vb');
      ctx.writeLibrary({ folders: [{ id: 'fA', path: a, autoActivate: true }] });
    },
    steps: [{ js: async (v, h) => { await h.booted(); await h.sleep(1500); return (await window.api.init()).state.active; } }, { wait: 500, js: () => true }],
    check(r, t, ctx) {
      t.equal((t.step(r, 0, 'açılış') || []).length, 0, 'hiçbir font etkinleşmedi');
      t.equal(readLib(ctx).active.length, 0, 'etkin listesi boş');
      const file = path.join(ctx.userData, 'auto-known.json');
      const known = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
      t.equal((known.fA || []).length, 2, 'taban iki dosyayla yazıldı');
    }
  },
  {
    name: 'otomatik klasör: üst klasör açıkken eşitleme altındaki font pasif kalır',
    timeout: 60,
    prepare(ctx) {
      const root = path.join(ctx.dir, 'Kitaplık'), syncFolder = path.join(root, 'Ortak');
      uniqueFonts(path.join(root, 'Ortak-Yerel'), 1, 'Vm');
      uniqueFonts(path.join(syncFolder, 'Alt'), 1, 'Vp');
      ctx.writeLibrary({ folders: [{ id: 'kok', path: root, autoActivate: true }], settings: { syncFolder } });
      fs.writeFileSync(path.join(ctx.userData, 'auto-known.json'), JSON.stringify({ kok: [] }));
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S } = await import('./state.js');
      const active = name => S.st.active.some(id => id.includes(name));
      await h.until(() => active('Vm001'), 9000);
      await h.sleep(400);
      return { normal: active('Vm001'), shared: active('Vp001'),
        seen: S.fonts.some(f => f.id.includes('Vp001')) };
    } }],
    check(r, t) {
      const a = t.step(r, 0, 'eşitleme alt klasörü');
      t.ok(a.seen, 'ortak dosya kitaplıkta var');
      t.ok(a.normal, 'benzer adlı sıradan klasörde yeni font etkin');
      t.equal(a.shared, false, 'eşitleme klasörünün altındaki font pasif');
    }
  },
  {
    name: 'otomatik klasör: senkron klasöründe reddedilir',
    timeout: 60,
    prepare(ctx) {
      const sync = path.join(ctx.dir, 'S'), fontsDir = path.join(sync, 'fonts'), a = path.join(ctx.dir, 'A'), x = path.join(ctx.dir, 'x');
      const [old] = uniqueFonts(fontsDir, 1, 'Vs');
      uniqueFonts(a, 1, 'Va');
      const [nw] = uniqueFonts(x, 1, 'Vn');
      const folders = [{ id: 'fS', path: sync }, { id: 'fF', path: fontsDir, autoActivate: true }, { id: 'fA', path: a }];
      ctx.writeLibrary({ folders, settings: { syncFolder: sync } });
      fs.writeFileSync(path.join(ctx.userData, 'auto-known.json'), JSON.stringify({ fF: [path.resolve(old.file).toLowerCase()] }));
      return { fontsDir, nw: nw.file, folders };
    },
    steps: [
      {
        js: async (v, h) => {
          await h.booted();
          const snap = await window.api.init();
          const calls = [['fS', true], ['fF', true], ['yok', true], ['C:\\Windows\\Fonts', true], ['fA', 'evet']];
          const out = [];
          for (const [id, on] of calls) { const r = await window.api.setFolderAuto(id, on); out.push(!!(r && r.error)); }
          return { errors: out, blocked: Object.fromEntries(snap.state.folders.map(f => [f.id, !!f.autoBlocked])) };
        }
      },
      {
        fs: v => [{ op: 'copy', from: v.nw, to: path.join(v.fontsDir, 'Vn001.ttf') }],
        js: async (v, h) => {
          const st = await import('./state.js');
          await h.until(() => st.S.families.some(f => f.family === 'Vn001'), 10000);
          await h.sleep(1500);
          return { seen: st.S.families.some(f => f.family === 'Vn001'), active: st.S.st.active };
        }
      },
      { wait: 500, js: () => true }
    ],
    check(r, t, ctx) {
      const a = t.step(r, 0, 'istekler');
      t.equal(JSON.stringify(a.errors), '[true,true,true,true,true]', 'senkron klasörü, yanlış kimlik, yol ve yanlış değer reddedildi');
      t.equal(JSON.stringify(a.blocked), '{"fS":true,"fF":true,"fA":false}', 'senkron klasörleri arayüzde kilitli');
      const b = t.step(r, 1, 'senkron klasörüne font');
      t.ok(b.seen, 'yeni font listede');
      t.equal((b.active || []).length, 0, 'senkron klasöründeki yeni font etkinleşmedi');
      const lib = readLib(ctx);
      t.equal(JSON.stringify(lib.folders), JSON.stringify(ctx.vars.folders), 'klasör kayıtları değişmedi');
      t.equal(lib.active.length, 0, 'etkin listesi boş');
      const syncFile = path.join(ctx.dir, 'S', 'swashly-sync.json');
      t.ok(!fs.existsSync(syncFile) || !fs.readFileSync(syncFile, 'utf8').includes('autoActivate'), 'senkron dosyasında otomatik ayarı yok');
    }
  }
];
