// İsviçre Seramik ve Mürekkep logosu, arkaplansız Windows Store görev çubuğu ikonları
// ve yenilenen arayüz temaları için doğrulama testleri.
const fs = require('fs');
const path = require('path');
const { uniqueFonts } = require('./fixtures');

const ROOT = path.resolve(__dirname, '..');
const UNPLATED_SIZES = [16, 24, 32, 48, 256];

function pngSize(buf) {
  if (!buf || buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

module.exports = [
  {
    name: 'tasarım: İsviçre Seramik logosu ve arkaplansız Store ikonları',
    timeout: 60,
    steps: [{
      js: async (_v, h) => {
        await h.booted();
        const img = document.querySelector('.titlebar .logo');
        await h.until(() => img && img.complete && img.naturalWidth > 0, 5000);
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const { data, width: w, height: hh } = ctx.getImageData(0, 0, c.width, c.height);
        const alphaAt = (x, y) => data[(y * w + x) * 4 + 3];
        let ceramic = 0, ink = 0, coral = 0;
        for (let y = Math.floor(hh * 0.12); y < Math.floor(hh * 0.88); y += 2) {
          for (let x = Math.floor(w * 0.12); x < Math.floor(w * 0.88); x += 2) {
            const i = (y * w + x) * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
            if (a < 200) continue;
            if (r > 220 && g > 215 && b > 205 && Math.abs(r - b) < 35) ceramic++;
            else if (r < 42 && g < 44 && b < 50) ink++;
            else if (r > 205 && g < 150 && b < 105 && r - b > 110) coral++;
          }
        }
        return {
          w, h: hh,
          corners: [alphaAt(0, 0), alphaAt(w - 1, 0), alphaAt(0, hh - 1), alphaAt(w - 1, hh - 1)],
          ceramic, ink, coral
        };
      }
    }],
    check(r, t) {
      const svgPath = path.join(ROOT, 'build', 'logo.svg');
      t.ok(fs.existsSync(svgPath), 'build/logo.svg kaynak vektörü var');
      if (fs.existsSync(svgPath)) {
        const svg = fs.readFileSync(svgPath, 'utf8').toLowerCase();
        t.ok(svg.includes('#f7f4ed') || svg.includes('#f4f1ea'), 'logoda sıcak porselen seramik tonu var');
        t.ok(svg.includes('#ff6b3d') || svg.includes('#ff7847') || svg.includes('#e84d20'), 'logoda Swashly mercan vurgusu var');
      }

      const o = t.step(r, 0, 'uygulama logosu');
      t.equal(o.w, 512, 'renderer/icon.png 512 px genişlikte');
      t.equal(o.h, 512, 'renderer/icon.png 512 px yükseklikte');
      t.equal(JSON.stringify(o.corners), '[0,0,0,0]', 'ikonun dört dış köşesi tamamen saydam');
      t.ok(o.ceramic > 20000 && o.ceramic > o.ink * 2, 'ikon gövdesinde sıcak seramik fildişi yüzeyi baskın');
      t.ok(o.ink > 1500, 'ikon merkezinde mürekkep siyahı tipografi gövdesi var');
      t.ok(o.coral > 600, 'ikon merkezinde mercan swash kıvrımı var');

      const appxDir = path.join(ROOT, 'build', 'appx');
      for (const sz of UNPLATED_SIZES) {
        for (const variant of ['altform-unplated', 'altform-lightunplated']) {
          const name = `Square44x44Logo.targetsize-${sz}_${variant}.png`;
          const p = path.join(appxDir, name);
          t.ok(fs.existsSync(p), `Store görev çubuğu ikonu var: ${name}`);
          if (fs.existsSync(p)) {
            const dim = pngSize(fs.readFileSync(p));
            t.equal(dim && dim.w, sz, `${name} genişliği ${sz} px`);
            t.equal(dim && dim.h, sz, `${name} yüksekliği ${sz} px`);
          }
        }
      }
      for (const extra of ['StoreLogo.scale-200.png', 'Square44x44Logo.scale-200.png', 'Square150x150Logo.scale-200.png']) {
        t.ok(fs.existsSync(path.join(appxDir, extra)), `yüksek DPI Store ikonu var: ${extra}`);
      }

      const checkScript = fs.readFileSync(path.join(ROOT, 'scripts', 'check-appx.ps1'), 'utf8');
      t.ok(/resources\.pri/.test(checkScript), 'check-appx.ps1 resources.pri varlığını denetler');
      t.ok(/altform-unplated/.test(checkScript), 'check-appx.ps1 arkaplansız görev çubuğu ikonlarını denetler');
    }
  },
  {
    name: 'tasarım: İsviçre Seramik ve Mürekkep temaları arayüzde uygulanır',
    timeout: 60,
    steps: [{
      js: async (_v, h) => {
        await h.booted();
        const readVars = () => {
          const cs = getComputedStyle(document.body);
          const get = k => cs.getPropertyValue(k).trim().toLowerCase();
          return { bg: get('--bg'), side: get('--side'), title: get('--title'), fg: get('--fg'), accent: get('--accent'), raised: get('--raised') };
        };
        const darkVars = readVars();
        document.querySelector('.rail-btn[data-page="settings"]').click();
        const lightCard = await h.until(() => document.querySelector('[data-theme="light"]'), 5000);
        const swatchCount = document.querySelectorAll('.theme-swatch').length;
        lightCard.click();
        await h.sleep(150);
        const lightVars = readVars();
        const logoRect = document.querySelector('.titlebar .logo').getBoundingClientRect();
        return { darkVars, lightVars, swatchCount, logoW: Math.round(logoRect.width), logoH: Math.round(logoRect.height) };
      }
    }],
    check(r, t) {
      const o = t.step(r, 0, 'tema değişkenleri');
      t.equal(o.swatchCount, 8, 'tüm 8 renk teması kartı görünür');
      t.ok(o.logoW >= 22 && o.logoH >= 22, 'başlık çubuğu logosu görünür boyutta');
      t.equal(o.darkVars.bg, '#15161a', 'koyu temada sıcak mürekkep arka planı (#15161a)');
      t.equal(o.darkVars.fg, '#f4f1ea', 'koyu temada sıcak seramik fildişi metin (#f4f1ea)');
      t.equal(o.darkVars.accent, '#ff6b3d', 'koyu temada Swashly mercan vurgusu (#ff6b3d)');
      t.equal(o.lightVars.bg, '#f7f4ed', 'açık temada sıcak İsviçre seramik arka planı (#f7f4ed)');
      t.equal(o.lightVars.side, '#f2eee5', 'açık temada sıcak seramik kenar çubuğu (#f2eee5)');
      t.equal(o.lightVars.fg, '#141519', 'açık temada baskı mürekkebi metin (#141519)');
      t.equal(o.lightVars.accent, '#eb5224', 'açık temada yüksek kontrastlı mercan vurgu (#eb5224)');
    }
  },
  {
    name: 'tasarım: tipografi, özgün ikon dili ve dokunsal İsviçre Seramik kontrolleri',
    timeout: 60,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 2, 'Ds');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{
      js: async (_v, h) => {
        await h.booted();
        await document.fonts.ready;
        const { icons } = await import('./icons.js');

        // Açık (İsviçre Seramik) temaya geç ve kontrolleri ölç
        document.querySelector('.rail-btn[data-page="settings"]').click();
        const lightCard = await h.until(() => document.querySelector('[data-theme="light"]'), 5000);
        lightCard.click();
        await h.sleep(320);

        const loadedFamilies = [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/^["']|["']$/g, '')))];
        const bodyFont = getComputedStyle(document.body).fontFamily;
        const sizeFont = getComputedStyle(document.getElementById('sizeLabel')).fontFamily;
        const brandEl = document.querySelector('.appmenu-btn');
        const brandFont = getComputedStyle(brandEl).fontFamily;
        const pageH1Font = getComputedStyle(document.querySelector('#settingsPage .page-head h1')).fontFamily;
        const selectStyle = getComputedStyle(document.getElementById('sLang'));
        const checkStyle = getComputedStyle(document.getElementById('sGoogle'));
        const btnStyle = getComputedStyle(document.getElementById('sAddFolder'));
        const activeRailStyle = getComputedStyle(document.querySelector('.rail-btn.active'));
        const navPillEl = document.querySelector('.navtabs .nav-pill');
        const activeSurfaceBg = navPillEl ? getComputedStyle(navPillEl).backgroundColor : activeRailStyle.backgroundColor;
        const sideAddStyle = getComputedStyle(document.getElementById('addFolderBtn'));

        const iconEntries = Object.entries(icons);
        const duotoneCount = iconEntries.filter(([, svg]) => svg.includes('ico-fill')).length;
        const hasSwapIcon = Boolean(icons.swap && icons.swap.includes('<svg'));

        // Font eşleştirme sayfasında yer değiştir düğmesinde özel SVG ikon kullanıldığını denetle
        const pages = await import('./pages.js');
        pages.openPair();
        await h.sleep(150);
        const swapHasSvg = Boolean(document.querySelector('#pairSwap svg'));

        return {
          loadedFamilies,
          bodyFont,
          sizeFont,
          brandFont,
          pageH1Font,
          selectAppearance: selectStyle.appearance || selectStyle.webkitAppearance,
          selectBgImg: selectStyle.backgroundImage,
          checkAppearance: checkStyle.appearance || checkStyle.webkitAppearance,
          btnShadow: btnStyle.boxShadow,
          sideAddShadow: sideAddStyle.boxShadow,
          activeRailBg: activeSurfaceBg,
          duotoneCount,
          hasSwapIcon,
          swapHasSvg
        };
      }
    }],
    check(r, t) {
      const fontDir = path.join(ROOT, 'renderer', 'fonts');
      const requiredFonts = [
        'instrument-sans-latin.woff2',
        'instrument-sans-latin-ext.woff2',
        'newsreader-latin.woff2',
        'newsreader-latin-ext.woff2',
        'newsreader-italic-latin.woff2',
        'newsreader-italic-latin-ext.woff2',
        'jetbrains-mono-latin.woff2',
        'jetbrains-mono-latin-ext.woff2',
        'LICENSES.txt'
      ];
      for (const f of requiredFonts) {
        t.ok(fs.existsSync(path.join(fontDir, f)), `yerel uygulama font dosyası var: ${f}`);
      }

      const o = t.step(r, 0, 'tipografi, ikonlar ve kontroller');
      t.ok(o.bodyFont.includes('Instrument Sans'), `gövde tipografisi Instrument Sans (${o.bodyFont})`);
      t.ok(o.sizeFont.includes('JetBrains Mono'), `ölçü ve sayaç tipografisi JetBrains Mono (${o.sizeFont})`);
      t.ok(o.brandFont.includes('Newsreader') && o.pageH1Font.includes('Newsreader'), `editöryal başlık tipografisi Newsreader (${o.brandFont} / ${o.pageH1Font})`);
      t.ok(o.loadedFamilies.includes('Instrument Sans'), `Instrument Sans çevrimdışı yüklendi (${o.loadedFamilies.join(', ')})`);
      t.ok(o.loadedFamilies.includes('JetBrains Mono'), `JetBrains Mono çevrimdışı yüklendi`);
      t.ok(o.loadedFamilies.includes('Newsreader'), `Newsreader çevrimdışı yüklendi`);
      t.ok(o.duotoneCount >= 20, `özgün seramik dolgulu ikon dili uygulandı (${o.duotoneCount} ikon)`);
      t.ok(o.hasSwapIcon && o.swapHasSvg, 'özel swap vektör ikonu tanımlı ve eşleştirmede kullanılıyor');
      t.equal(o.selectAppearance, 'none', 'açılır listeler özel İsviçre Seramik stilinde (appearance: none)');
      t.ok(o.selectBgImg && o.selectBgImg !== 'none', 'açılır listelerde özel vektör ok çizimi var');
      t.equal(o.checkAppearance, 'none', 'onay kutuları özel İsviçre Seramik stilinde (appearance: none)');
      t.ok(o.btnShadow && o.btnShadow !== 'none', 'düğmelerde dokunsal seramik derinlik gölgesi var');
      t.ok(o.sideAddShadow && o.sideAddShadow !== 'none', 'kenar çubuğu ana düğmesinde dokunsal derinlik var');
      t.equal(o.activeRailBg, 'rgb(20, 21, 25)', `açık temada etkin sekme derin mürekkep (#141519) yüzeyinde (${o.activeRailBg})`);
    }
  },
  {
    name: 'tasarım: stüdyo ışığı, yaylı kayan sekmeler, etkinleştirme dalgası ve mikro hareketler',
    timeout: 60,
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 2, 'Mt');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{
      js: async (_v, h) => {
        await h.booted();

        // 1. Yaylı kayan kenar çubuğu sekme göstergesi
        const navPill = document.querySelector('.navtabs .nav-pill');
        const pillBefore = navPill ? navPill.style.transform : '';
        document.querySelector('.rail-btn[data-page="settings"]').click();
        await h.sleep(120);
        const pillAfter = navPill ? navPill.style.transform : '';
        const pillMoved = Boolean(navPill && pillAfter && pillAfter !== pillBefore);

        // 2. Fareyi izleyen seramik yüzey ışığı (cursor sheen)
        const card = document.querySelector('#settingsPage .settings-card');
        let sheenOk = false;
        if (card) {
          const r = card.getBoundingClientRect();
          card.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + 48, clientY: r.top + 32 }));
          await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
          const mx = card.style.getPropertyValue('--mx');
          const my = card.style.getPropertyValue('--my');
          const glow = card.style.getPropertyValue('--glow');
          sheenOk = Boolean(mx.endsWith('px') && my.endsWith('px') && glow === '1');
        }

        // 3. Detay sayfasında yaylı kayan alt sekme çizgisi
        document.querySelector('.rail-btn[data-page="fonts"]').click();
        await h.sleep(80);
        document.querySelector('.row .fam').click();
        await h.until(() => document.querySelector('#detailPage .tabs .tab-ink'), 4000);
        const tabInk = document.querySelector('#detailPage .tabs .tab-ink');
        const inkBefore = tabInk ? tabInk.style.transform : '';
        document.querySelector('#detailPage .tab[data-tab="info"]').click();
        await h.sleep(100);
        const inkAfter = tabInk ? tabInk.style.transform : '';
        const tabInkMoved = Boolean(tabInk && inkAfter && inkAfter !== inkBefore);

        // 4. Etkinleştirme ışık nefesi (Windows GDI dokunmadan görsel tetikleme doğrulaması)
        document.getElementById('dBack').click();
        await h.sleep(80);
        const firstRow = document.querySelector('.row');
        const firstDot = firstRow && firstRow.querySelector('.dot');
        let pulseOk = false;
        if (firstDot) {
          const mod = await import('./motion.js');
          if (typeof mod.pulseActivation === 'function') {
            firstDot.classList.add('on');
            mod.pulseActivation(firstDot);
            pulseOk = firstDot.classList.contains('pulse-on') && firstRow.classList.contains('act-flash');
          }
        }

        // 5. Mikro ikon hareketi (sıfırla düğmesi dönüşü)
        const resetBtn = document.getElementById('resetBtn');
        resetBtn.click();
        const resetSpin = resetBtn.classList.contains('ico-spin');

        // 6. CSS içinde prefers-reduced-motion ve ortam stüdyo ışığı tanımları
        const cssText = await fetch('styles.css').then(r => r.text());
        const hasReducedMotion = cssText.includes('prefers-reduced-motion');
        const hasAmbientLight = cssText.includes('.content::before') && cssText.includes('@keyframes coralSweep');
        const hasFrostedMenu = /blur\(/i.test(getComputedStyle(document.getElementById('menu')).backdropFilter || '');

        return {
          hasNavPill: Boolean(navPill),
          pillMoved,
          sheenOk,
          tabInkMoved,
          pulseOk,
          resetSpin,
          reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
          hasReducedMotion,
          hasAmbientLight,
          hasFrostedMenu
        };
      }
    }],
    check(r, t) {
      const o = t.step(r, 0, 'stüdyo hareket ve ışık efektleri');
      t.ok(o.hasNavPill && o.pillMoved, 'kenar çubuğu sekme göstergesi yaylı olarak kayar (.nav-pill)');
      t.equal(o.sheenOk, !o.reduced, 'imleç ışığı hareket tercihine uyar');
      t.ok(o.tabInkMoved, 'detay sayfası sekme alt çizgisi yaylı olarak kayar (.tab-ink)');
      t.equal(o.pulseOk, !o.reduced, 'etkinleştirme halkası ve ışık dalgası hareket tercihine uyar');
      t.equal(o.resetSpin, !o.reduced, 'ikon dönüşü hareket tercihine uyar');
      t.ok(o.hasReducedMotion, 'Windows animasyon azaltma ayarına (prefers-reduced-motion) uyulur');
      t.ok(o.hasAmbientLight, 'stüdyo ortam ışığı ve mercan dalga animasyonu tanımlı');
      t.ok(o.hasFrostedMenu, 'menü ve açılır yüzeylerde buzlu cam derinliği tanımlı');
    }
  },
  {
    name: 'stüdyo ayarı: düzey değişikliği anında uygulanır, seçim ve tema korunur',
    prepare(ctx) { ctx.writeLibrary({ settings: { effects: 'invalid' } }); },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const $ = s => document.querySelector(s);
      const choice = key => $('#sEffects input[value="' + key + '"]');
      $('.rail-btn[data-page="settings"]').click();
      const defaults = $('#sEffects input:checked')?.value;
      const card = $('#settingsPage .settings-card');
      const light = () => getComputedStyle(card, '::after').backgroundImage;
      const shine = async () => {
        card.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 340, clientY: 220 }));
        await new Promise(requestAnimationFrame);
        return card.style.getPropertyValue('--glow') === '1';
      };
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const before = await shine();
      const standard = light();
      choice('plain')?.click();
      const cleared = card.style.getPropertyValue('--glow') !== '1';
      const quiet = !(await shine()) && getComputedStyle(card, '::after').display === 'none' &&
        getComputedStyle($('.nav-pill')).transitionDuration === '0s';
      choice('vivid')?.click();
      const vivid = light() !== standard && await shine();
      $('[data-theme="light"]').click();
      const selected = $('#sEffects input:checked')?.value;
      return { defaults, before, reduced, cleared, quiet, vivid, selected, theme: document.body.classList.contains('theme-light') };
    }}],
    check(r, t, ctx) {
      const o = t.step(r, 0, 'ışık ve hareket');
      t.equal(o.defaults, 'studio', 'geçersiz ayar Stüdyo düzeyine döner');
      t.equal(o.before, !o.reduced, 'başlangıçta Windows tercihi geçerli');
      t.ok(o.cleared && o.quiet, 'Sade seçilince var olan ışık da kapanır, geçişler durur');
      t.equal(o.vivid, !o.reduced, 'Canlı ışığın görünümü farklıdır ve Windows tercihine uyar');
      t.ok(o.selected === 'vivid' && o.theme, 'temayı değiştirmek seçimi sıfırlamaz');
      const data = JSON.parse(fs.readFileSync(path.join(ctx.userData, 'library.json'), 'utf8'));
      t.equal(data.settings.effects, 'vivid', 'düzey yerel profile kaydedilir');
    }
  },
  {
    name: 'stüdyo ayarı: liste ve filtrelerde ışık kaydırırken takılı kalmaz',
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 4, 'Lx');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const $ = s => document.querySelector(s);
      const shine = async el => {
        const box = el.getBoundingClientRect();
        el.firstElementChild.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: box.x+25, clientY: box.y+30 }));
        await new Promise(requestAnimationFrame);
        return el.style.getPropertyValue('--glow') === '1' &&
          [getComputedStyle(el), getComputedStyle(el, '::after')].some(s => s.backgroundImage.includes('radial-gradient'));
      };
      const row = $('.row');
      const list = await shine(row);
      $('#list').dispatchEvent(new Event('scroll'));
      const cleared = row.style.getPropertyValue('--glow') !== '1';
      $('#superBtn').click();
      const panel = $('#superPanel');
      panel.style.maxHeight = '160px';
      // Kaydırma ışığı temizler. İmleci ancak kaydırma işlenip açılış tamamlanınca taşı.
      let scrolled = false;
      panel.addEventListener('scroll', () => { scrolled = true; }, { once: true });
      panel.scrollTop = 190;
      const ready = await h.until(() => scrolled &&
        !panel.getAnimations().some(a => a.animationName === 'panelReveal' && a.playState !== 'finished'), 5000, 16);
      if (!ready) throw new Error('Filtre paneli açılışı veya kaydırma tamamlanmadı');
      await new Promise(requestAnimationFrame);
      const filter = await shine(panel);
      const scrollable = getComputedStyle(panel).overflowY === 'auto' && panel.scrollTop > 150;
      const anchored = getComputedStyle(panel).backgroundImage.includes('radial-gradient') &&
        getComputedStyle(panel).backgroundAttachment === 'scroll';
      window.dispatchEvent(new Event('blur'));
      return { list, cleared, filter, scrollable, anchored, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        blurred: $('#superPanel').style.getPropertyValue('--glow') !== '1' };
    }}],
    check(r, t) {
      const o = t.step(r, 0, 'yüzey ışığı');
      t.equal(o.list, !o.reduced, 'liste satırında ışık görünür');
      t.ok(o.cleared && o.blurred, 'kaydırırken ve odaktan çıkarken parlama temizlenir');
      t.equal(o.filter, !o.reduced, 'filtre panelinde ışık görünür');
      t.ok(o.scrollable, 'filtre paneli kaydırılabilir');
      t.ok(o.reduced || o.anchored, 'ışık kaydırılmış içeriğe değil görünen panel yüzeyine bağlı');
    }
  },
  {
    name: 'stüdyo ayarı: Windows hareketi azalttığında Canlı seçimi saklanır ve hareketler durur',
    prepare(ctx) {
      ctx.args = ['--force-prefers-reduced-motion'];
      ctx.writeLibrary({ settings: { effects: 'vivid', lang: 'en' } });
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      document.querySelector('.rail-btn[data-page="settings"]').click();
      const card = document.querySelector('.settings-card');
      card.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
      await new Promise(requestAnimationFrame);
      const spin = document.getElementById('sRescan');
      const evt = new MouseEvent('click', { bubbles: true });
      spin.addEventListener('click', e => e.stopImmediatePropagation(), { capture: true, once: true });
      spin.dispatchEvent(evt);
      return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        picked: document.querySelector('#sEffects input:checked')?.value,
        copy: document.getElementById('sEffects')?.innerText,
        hidden: getComputedStyle(card, '::after').display === 'none',
        still: !spin.classList.contains('ico-spin') && card.style.getPropertyValue('--glow') !== '1' };
    }}],
    check(r, t) {
      const o = t.step(r, 0, 'Windows hareket tercihi');
      t.ok(o.reduced, 'azaltılmış hareket benzetimi etkin');
      t.equal(o.picked, 'vivid', 'saklanan Canlı seçimi korunur');
      t.ok(o.copy?.includes('Vivid') && o.copy.includes('Studio'), 'İngilizce seçenekler var');
      t.ok(o.hidden && o.still, 'imleç ışığı ve ikon dönüşü kapalı');
    }
  },
  {
    name: 'stüdyo ayarı: favori ve etkinleştirme geri bildirimi yeniden çizimde kesilmez',
    prepare(ctx) {
      const dir = path.join(ctx.dir, 'fonts');
      uniqueFonts(dir, 1, 'Fx');
      ctx.writeLibrary({ folders: [{ id: 'f1', path: dir }] });
    },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const { S, emit } = await import('./state.js');
      const $ = s => document.querySelector(s);
      const animates = (s, name) => getComputedStyle($(s)).animationName === name;
      $('.row [data-act=fav]').click();
      const listStar = animates('.row [data-act=fav] svg', 'starPop');
      const id = S.fonts[0].id;
      // Windows'a font yüklemeden, önce yerel yanıtı sonra doğrulamayı canlandır.
      S.activeSet.add(id);
      emit('active');
      emit('active');
      const pulse = animates('.row .dot', 'dotHalo');
      S.activeSet.delete(id);
      emit('active');
      const stopped = !$('.row').classList.contains('act-flash') && !$('.row .dot').classList.contains('pulse-on');
      $('.row .fam').click();
      await h.until(() => $('#dFav'));
      $('#dFav').click();
      const detailStar = animates('#dFav svg', 'starPop');
      return { listStar, detailStar, pulse, stopped, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
    }}],
    check(r, t) {
      const o = t.step(r, 0, 'favori ve anahtar');
      t.equal(o.listStar, !o.reduced, 'liste yıldızı yerinde hareket eder');
      t.equal(o.detailStar, !o.reduced, 'ayrıntı yıldızı yerinde hareket eder');
      t.equal(o.pulse, !o.reduced, 'doğrulama anahtar halkasını silmez');
      t.ok(o.stopped, 'hızlı kapatmada satırda ışık kalmaz');
    }
  },
  {
    name: 'stüdyo ayarı: dar pencerede tema kartları ve ışık düzeyleri sığar',
    steps: [{ js: async (_, h) => {
      await h.booted();
      const $ = s => document.querySelector(s);
      $('.rail-btn[data-page=settings]').click();
      $('#settingsPage').style.width = '628px';
      const cards = [...document.querySelectorAll('.theme-swatch')];
      const fit = [...cards, ...document.querySelectorAll('#sEffects label')].every(el => el.scrollWidth <= el.clientWidth + 1);
      return { fit, heights: new Set(cards.map(el => el.offsetHeight)).size,
        rows: new Set(cards.map(el => el.offsetTop)).size, width: $('#sEffects').clientWidth };
    }}],
    check(r, t) {
      const o = t.step(r, 0, 'dar görünüm');
      t.ok(o.fit && o.heights === 1 && o.rows === 2, 'tema kartları iki eşit sırada, metinler kesilmeden görünür');
      t.ok(o.width >= 440, 'üç seçenek dar alanda kartın genişliğini kullanır');
    }
  },
  ...['tr', 'en'].map(lang => ({
    name: 'arayüz fontları: yerel örnekler, lisans metni ve hareket ipucu ' + lang,
    prepare(ctx) { ctx.writeLibrary({ settings: { lang } }); },
    steps: [{ js: async (_, h) => {
      await h.booted();
      const $ = s => document.querySelector(s);
      $('.rail-btn[data-page=settings]').click();
      const trigger = $('#sFonts');
      const file = await fetch('fonts/LICENSES.txt').then(r => r.text());
      trigger?.click();
      if (trigger) await h.until(() => $('#fontLicense')?.textContent.includes('DISCLAIMER'), 2500);
      const pane = $('#fontLicense');
      const specimens = [...document.querySelectorAll('#modal .type-sample')];
      const title = $('#modal h2')?.textContent;
      const upright = specimens.map(el => getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, ''));
      const matches = !!pane && pane.textContent === file;
      const complete = ['PREAMBLE', 'DEFINITIONS', 'PERMISSION & CONDITIONS', 'TERMINATION', 'DISCLAIMER'].every(s => file.includes(s));
      const credits = ['Instrument Sans', 'Newsreader', 'JetBrains Mono'].every(s => file.includes(s + ' Project Authors'));
      $('#fontOK')?.click();
      const closed = $('#modal').hidden;
      $('#helpBtn').click();
      return { title, upright, matches, complete, credits, closed, help: $('#modal').innerText };
    }}],
    check(r, t) {
      const o = t.step(r, 0, 'yazı tipleri ve yardım');
      t.equal(o.title, lang === 'tr' ? 'Arayüz yazı tipleri' : 'Interface fonts', 'başlık seçilen dilde');
      t.equal(o.upright?.join('|'), 'Instrument Sans|Newsreader|JetBrains Mono', 'her örnek kendi ailesiyle gösterilir');
      t.ok(o.complete && o.credits, 'yerel lisansın tüm bölümleri ve üç telif bildirimi var');
      t.ok(o.matches && o.closed, 'penceredeki metin paketle aynı ve pencere kapanır');
      t.ok(o.help.includes(lang === 'tr' ? 'Işık ve hareket' : 'Light and motion'), 'yardımda yeni ayar açıklanır');
    }
  }))
];
