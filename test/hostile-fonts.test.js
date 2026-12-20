// Kötü niyetli ve bozuk font dosyaları: XSS denemesi içeren adlar, yön değiştirme
// karakterleri, 15.000 karakterlik ad, bozuk tablolar, rastgele baytlar, TTC bombası.
const path = require('path');
const { hostileFonts } = require('./fixtures');

module.exports = {
  name: 'kötü niyetli fontlar',
  timeout: 120,
  prepare(ctx) {
    const { dir } = hostileFonts(path.join(ctx.dir, 'evil'));
    ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    return {};
  },
  steps: [
    {
      js: async (v, h) => {
        const ok = await h.booted();
        const s = await window.api.init();
        const names = h.local(s).flatMap(f => [f.family, f.fullName, f.style, f.psName || '']);
        await h.sleep(500);
        return {
          ok,
          count: h.local(s).length,
          title: document.title,
          injected: document.querySelectorAll('img[src="x"], svg[onload], [onerror]').length,
          unsafeChars: names.filter(n => /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(n)).length,
          longest: Math.max(...names.map(n => n.length)),
          xssKept: names.some(n => n.includes('<img src=x'))
        };
      }
    },
    {
      // Arayüzde ara, ayrıntıları aç, tüm sekmeleri gez: hiçbiri çökmemeli, kod çalışmamalı.
      js: async (v, h) => {
        const search = document.getElementById('search');
        search.value = 'GFL Cmap';
        search.dispatchEvent(new Event('input'));
        const fam = await h.until(() => [...document.querySelectorAll('.fam')].find(e => e.textContent.includes('GFL Cmap Full')));
        fam.click();
        const seen = {};
        for (const tab of ['glyphs', 'info', 'css', 'opentype', 'waterfall', 'styles']) {
          const b = await h.until(() => document.querySelector(`.tab[data-tab="${tab}"]`));
          b.click();
          await h.sleep(800);
          seen[tab] = document.querySelector('.detail, #detail, main')?.innerText.length || 0;
        }
        const info = document.querySelector('.tab[data-tab="info"]');
        info.click();
        const file = await h.until(() => { const e = document.querySelector('#infoFile'); return e && /cmapfull/i.test(e.innerText); }, 10000);
        return { seen, infoWorks: !!file, title: document.title };
      }
    },
    {
      js: async (v, h) => {
        const ids = h.local(await window.api.init()).map(f => f.id);
        let detailsOk = 0;
        for (const id of ids) { try { await window.api.details(id); detailsOk++; } catch { /* ayrıntı okunamadı: kabul edilebilir */ } }
        const glyphs = await window.api.glyphSearch([65, 0x10ffff]);
        const on = await window.api.activate(ids, true);
        const off = await window.api.activate(ids, false);
        return { ids: ids.length, detailsOk, glyphs: Array.isArray(glyphs), errors: on.errors.length, after: off.active.length };
      }
    },
    {
      js: async () => {
        const pages = await import('./pages.js');
        const st = await import('./state.js');
        const fams = [...st.S.families.values()].filter(f => f.source === 'local').map(fam => ({ fam, styles: fam.styles }));
        const el = document.createElement('style');
        el.textContent = pages.cssFor(fams).all;
        document.head.appendChild(el);
        const rules = el.sheet.cssRules.length;
        el.remove();
        return { rules, expected: fams.length + fams.reduce((n, x) => n + x.styles.length, 0), title: document.title };
      }
    }
  ],
  check(r, t) {
    const a = t.step(r, 0, 'tarama');
    t.ok(a.ok, 'uygulama kötü niyetli fontlarla açıldı');
    t.ok(a.count >= 4, `okunabilen fontlar listelendi (${a.count})`);
    t.ok(a.xssKept, 'XSS denemesi içeren ad metin olarak gösteriliyor');
    t.equal(a.injected, 0, 'font adından sayfaya HTML/kod enjekte edilmedi');
    t.equal(a.unsafeChars, 0, 'denetim ve yön değiştirme karakterleri temizlendi');
    t.ok(a.longest <= 4000, `çok uzun adlar kısaltıldı (${a.longest})`);
    const b = t.step(r, 1, 'ayrıntı sekmeleri');
    t.ok(b.infoWorks, 'tarayıcının reddettiği fontta Bilgi sekmesi çalışıyor');
    const c = t.step(r, 2, 'ayrıntı, glif, etkinleştirme');
    t.ok(c.detailsOk >= 1, 'ayrıntılar okunabiliyor');
    t.ok(c.glyphs, 'glif araması sonuç döndürdü');
    t.equal(c.after, 0, 'tüm fontlar devre dışı bırakıldı');
    const d = t.step(r, 3, 'CSS');
    t.ok(d.expected > 0 && d.rules === d.expected, `kötü niyetli adlarla üretilen CSS geçerli (${d.rules}/${d.expected})`);
    for (const [i, x] of [a, b, d].entries()) t.ok(x.title === 'Swashly', `sayfa başlığı değişmedi (adım ${i})`);
  }
};
