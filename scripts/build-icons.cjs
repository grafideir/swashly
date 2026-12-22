'use strict';
// Tek kaynak vektörden (build/logo.svg) tüm uygulama ve Microsoft Store ikonlarını üretir.
// Windows görev çubuğundaki arkaplansız (altform-unplated / altform-lightunplated)
// dosyalar da burada üretilir; böylece yuvarlatılmış köşelerin arkasında tema rengi plakası çıkmaz.
//
// Kullanım:
//   npx electron scripts/build-icons.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

app.disableHardwareAcceleration();
app.on('window-all-closed', e => e.preventDefault());

const ROOT = path.resolve(__dirname, '..');
const SVG_PATH = path.join(ROOT, 'build', 'logo.svg');
const APPX_DIR = path.join(ROOT, 'build', 'appx');
const RENDERER_ICON = path.join(ROOT, 'renderer', 'icon.png');

const TARGETS = [
  // Ana uygulama, tepsi, pencere, NSIS ve taşınabilir paket ikonu
  { out: RENDERER_ICON, w: 512, h: 512, pad: 0 },

  // Store logosu (100%–400%)
  { out: path.join(APPX_DIR, 'StoreLogo.png'), w: 50, h: 50, pad: 0.04 },
  { out: path.join(APPX_DIR, 'StoreLogo.scale-100.png'), w: 50, h: 50, pad: 0.04 },
  { out: path.join(APPX_DIR, 'StoreLogo.scale-125.png'), w: 63, h: 63, pad: 0.04 },
  { out: path.join(APPX_DIR, 'StoreLogo.scale-150.png'), w: 75, h: 75, pad: 0.04 },
  { out: path.join(APPX_DIR, 'StoreLogo.scale-200.png'), w: 100, h: 100, pad: 0.04 },
  { out: path.join(APPX_DIR, 'StoreLogo.scale-400.png'), w: 200, h: 200, pad: 0.04 },

  // Uygulama listesi ve görev çubuğu (ölçekli)
  { out: path.join(APPX_DIR, 'Square44x44Logo.png'), w: 44, h: 44, pad: 0.02 },
  { out: path.join(APPX_DIR, 'Square44x44Logo.scale-100.png'), w: 44, h: 44, pad: 0.02 },
  { out: path.join(APPX_DIR, 'Square44x44Logo.scale-125.png'), w: 55, h: 55, pad: 0.02 },
  { out: path.join(APPX_DIR, 'Square44x44Logo.scale-150.png'), w: 66, h: 66, pad: 0.02 },
  { out: path.join(APPX_DIR, 'Square44x44Logo.scale-200.png'), w: 88, h: 88, pad: 0.02 },
  { out: path.join(APPX_DIR, 'Square44x44Logo.scale-400.png'), w: 176, h: 176, pad: 0.02 },

  // Görev çubuğu hedef boyutları (arkaplansız: koyu ve açık Windows görev çubuğu)
  ...[16, 24, 32, 48, 256].flatMap(s => [
    { out: path.join(APPX_DIR, `Square44x44Logo.targetsize-${s}.png`), w: s, h: s, pad: 0 },
    { out: path.join(APPX_DIR, `Square44x44Logo.targetsize-${s}_altform-unplated.png`), w: s, h: s, pad: 0 },
    { out: path.join(APPX_DIR, `Square44x44Logo.targetsize-${s}_altform-lightunplated.png`), w: s, h: s, pad: 0, lightRim: true },
  ]),

  // Başlat menüsü kutucukları
  { out: path.join(APPX_DIR, 'SmallTile.png'), w: 71, h: 71, pad: 0.10 },
  { out: path.join(APPX_DIR, 'SmallTile.scale-200.png'), w: 142, h: 142, pad: 0.10 },
  { out: path.join(APPX_DIR, 'Square150x150Logo.png'), w: 150, h: 150, pad: 0.14 },
  { out: path.join(APPX_DIR, 'Square150x150Logo.scale-200.png'), w: 300, h: 300, pad: 0.14 },
  { out: path.join(APPX_DIR, 'Wide310x150Logo.png'), w: 310, h: 150, pad: 0.14 },
  { out: path.join(APPX_DIR, 'Wide310x150Logo.scale-200.png'), w: 620, h: 300, pad: 0.14 },
  { out: path.join(APPX_DIR, 'LargeTile.png'), w: 310, h: 310, pad: 0.18 },
  { out: path.join(APPX_DIR, 'LargeTile.scale-200.png'), w: 620, h: 620, pad: 0.18 },
];

app.whenReady().then(async () => {
  try {
    fs.mkdirSync(APPX_DIR, { recursive: true });
    const baseSvg = fs.readFileSync(SVG_PATH, 'utf8');
    const lightSvg = baseSvg.replace('stroke="#C4BA9F" stroke-opacity="0.45"', 'stroke="#B4A992" stroke-opacity="0.72"');

    const win = new BrowserWindow({
      show: false,
      width: 640,
      height: 640,
      webPreferences: { offscreen: true, contextIsolation: true }
    });
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<!doctype html><html><body style="margin:0;background:transparent"></body></html>'));

    for (const item of TARGETS) {
      const svg = item.lightRim ? lightSvg : baseSvg;
      const b64 = await win.webContents.executeJavaScript(`(async () => {
        const svg = ${JSON.stringify(svg)};
        const w = ${item.w}, h = ${item.h}, pad = ${item.pad};
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        await img.decode();
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const side = Math.min(w, h) * (1 - pad * 2);
        const x = (w - side) / 2;
        const y = (h - side) / 2;
        ctx.drawImage(img, x, y, side, side);
        return c.toDataURL('image/png').split(',')[1];
      })()`);
      fs.writeFileSync(item.out, Buffer.from(b64, 'base64'));
    }
    win.destroy();
    console.log(`Üretilen ikon sayısı: ${TARGETS.length}`);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    app.quit();
  }
});
