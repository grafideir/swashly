// Windows font aktivasyonu: kurulum yapmadan AddFontResourceExW ile yükler.
// Yüklenen fontlar oturum boyunca tüm uygulamalarca görülür; uygulama açılışta
// aktif listeyi yeniden yükler.
//
// Windows her genel (public) font ekleme/kaldırma işlemini sıraya koyar ve bir işlem
// ~0,5 sn sürebilir. Bu yüzden çağrılar koffi'nin arka plan iş parçacığında (async)
// yapılır: ana süreç donmaz, arayüz yanıt vermeye devam eder.
const path = require('path');

let api = null;
let broadcastTimer = null;

function init() {
  if (api !== null) return api;
  if (process.platform !== 'win32') { api = false; return api; }
  try {
    const koffi = require('koffi');
    const gdi = koffi.load('gdi32.dll');
    const user = koffi.load('user32.dll');
    api = {
      add: gdi.func('int __stdcall AddFontResourceExW(str16 name, uint32 fl, void *res)'),
      remove: gdi.func('bool __stdcall RemoveFontResourceExW(str16 name, uint32 fl, void *res)'),
      send: user.func('intptr __stdcall SendMessageTimeoutW(intptr hWnd, uint32 Msg, uintptr wParam, intptr lParam, uint32 fuFlags, uint32 uTimeout, _Out_ uintptr *lpdwResult)')
    };
  } catch (e) {
    console.error('koffi yüklenemedi', e);
    api = false;
  }
  return api;
}

const call = (fn, ...args) => new Promise((resolve, reject) => fn.async(...args, (err, r) => (err ? reject(err) : resolve(r))));

// Windows'un kendi font klasörleri: buradaki dosyalar zaten kurulu. Bunları kaldırmak
// sistemin kendi kaydını oturum boyunca silebilir, bu yüzden hiç dokunulmaz.
const SYSTEM_DIRS = [
  path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'),
  process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts') : null
].filter(Boolean).map(d => path.resolve(d).toLowerCase() + path.sep);

function isSystemFont(file) {
  const p = path.resolve(file).toLowerCase();
  return SYSTEM_DIRS.some(d => p.startsWith(d));
}

const loaded = new Set();

function broadcast() {
  clearTimeout(broadcastTimer);
  broadcastTimer = setTimeout(() => {
    const a = init();
    if (!a) return;
    const out = [0];
    // HWND_BROADCAST = 0xffff, WM_FONTCHANGE = 0x001D, SMTO_ABORTIFHUNG = 2
    a.send.async(0xffff, 0x001d, 0, 0, 2, 1500, out, () => {});
  }, 250);
}

async function activate(file) {
  const a = init();
  if (!a) return false;
  const key = path.resolve(file);
  if (isSystemFont(key)) return true; // zaten kurulu
  if (loaded.has(key)) return true;
  const n = await call(a.add, key, 0, null);
  if (n > 0) { loaded.add(key); broadcast(); return true; }
  return false;
}

async function deactivate(file) {
  const a = init();
  if (!a) return false;
  const key = path.resolve(file);
  if (isSystemFont(key)) return false;
  // Önceki oturumlardan kalan referansları da temizle.
  let guard = 0;
  while (guard++ < 16 && await call(a.remove, key, 0, null)) { /* refcount düşür */ }
  loaded.delete(key);
  broadcast();
  return true;
}

function isAvailable() { return !!init(); }

module.exports = { activate, deactivate, isAvailable, isSystemFont };
