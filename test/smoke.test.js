// Temel işlevler: açılış, tarama, etkinleştirme, ayrıntılar, kopyalama, CSS.
const path = require('path');
const fs = require('fs');
const { uniqueFonts } = require('./fixtures');

module.exports = {
  name: 'temel işlevler',
  timeout: 90,
  prepare(ctx) {
    const dir = path.join(ctx.dir, 'fonts');
    const fonts = uniqueFonts(dir, 3, 'Gs');
    ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    return { families: fonts.map(f => f.family) };
  },
  steps: [
    {
      js: async (v, h) => {
        const ok = await h.booted();
        const s = await window.api.init();
        return { ok, local: h.local(s).map(f => f.family).sort(), activation: s.activationAvailable, rows: document.querySelectorAll('.row,.card').length };
      }
    },
    {
      js: async (v, h) => {
        const id = h.local(await window.api.init())[0].id;
        const on = await window.api.activate([id], true);
        const off = await window.api.activate([id], false);
        return { on: on.active.includes(id), errors: on.errors, recent: on.recent.some(r => r.id === id), off: off.active.includes(id) };
      }
    },
    {
      // Arayüzden: aileyi aç, "Bilgi ve lisans" sekmesine geç.
      js: async (v, h) => {
        document.querySelector('.fam').click();
        const tab = await h.until(() => document.querySelector('.tab[data-tab="info"]'));
        tab.click();
        const info = await h.until(() => { const t = document.querySelector('#infoFile'); return t && /\.ttf/i.test(t.innerText) && t.innerText; }, 15000);
        return { info: info || '' };
      }
    },
    {
      js: async (v, h) => {
        const copied = await window.api.copyText('GFL test');
        const pages = await import('./pages.js');
        const st = await import('./state.js');
        const fams = [...st.S.families.values()].filter(f => f.source === 'local').map(fam => ({ fam, styles: fam.styles }));
        const el = document.createElement('style');
        el.textContent = pages.cssFor(fams).all;
        document.head.appendChild(el);
        const rules = el.sheet.cssRules.length;
        el.remove();
        return { copied, rules, expected: fams.length + fams.reduce((n, x) => n + x.styles.length, 0) };
      }
    }
  ],
  check(r, t, { vars, userData }) {
    const boot = t.step(r, 0, 'açılış');
    t.ok(boot.ok, 'uygulama açıldı');
    t.equal(JSON.stringify(boot.local), JSON.stringify(vars.families), 'klasördeki 3 font bulundu');
    t.ok(boot.activation, 'Windows font etkinleştirme kullanılabilir');
    t.ok(boot.rows > 0, 'liste çizildi');
    const act = t.step(r, 1, 'etkinleştirme');
    t.ok(act.on, 'font etkinleştirildi');
    t.equal((act.errors || []).length, 0, 'etkinleştirmede hata yok');
    t.ok(act.recent, 'son kullanılanlara eklendi');
    t.ok(act.off === false, 'font devre dışı bırakıldı');
    t.ok(/\.ttf/.test(t.step(r, 2, 'bilgi sekmesi').info || ''), 'Bilgi sekmesi dosya yolunu gösteriyor');
    const misc = t.step(r, 3, 'kopyalama ve CSS');
    t.ok(misc.copied === true, 'kopyalama kabul edildi');
    const capture = path.join(userData, 'test-clipboard.txt');
    t.ok(fs.existsSync(capture) && fs.readFileSync(capture, 'utf8') === 'GFL test', 'metin yalnızca geçici test panosuna yazılmalı');
    t.ok(misc.expected > 0 && misc.rules === misc.expected, `üretilen CSS geçerli: stil başına @font-face + aile başına sınıf (${misc.rules}/${misc.expected})`);
  }
};
