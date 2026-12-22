const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu, Tray, nativeImage, session, clipboard, nativeTheme } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL, fileURLToPath } = require('url');
const { Store } = require('./src/store');
const { Google } = require('./src/google');
const scanner = require('./src/scanner');
const activation = require('./src/activation');
const sanitize = require('./src/sanitize');
const organize = require('./src/organize');
const { createPairings } = require('./src/pairings');
const { createLayouts } = require('./src/image-layouts');
const { exportImage } = require('./src/pair-image');
const { migrateUserData, LEGACY_NAME } = require('./src/migrate');
const lang = require('./src/lang');

protocol.registerSchemesAsPrivileged([{
  scheme: 'fontfile',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
}]);

// Test kancası: yalnızca geliştirme sırasında (paketlenmiş uygulamada kapalı).
const TEST = !app.isPackaged && process.env.GFL_TEST ? JSON.parse(process.env.GFL_TEST) : null;
if (TEST && TEST.userData) app.setPath('userData', TEST.userData);

// Eski addan (GrafideirFontLibrary) kalan ayar ve kitaplığı yeni klasöre taşı. Tek örnek
// kilidi klasörü oluşturmadan önce yapılmalı. Testlerde yalnızca legacyUserData verilirse çalışır.
const migration = migrateUserData(
  TEST ? TEST.legacyUserData : path.join(app.getPath('appData'), LEGACY_NAME),
  app.getPath('userData'));
if (!TEST && process.env.LOCALAPPDATA) {
  // Eski güncelleyicinin indirme önbelleği; artık kullanılmıyor.
  try { fs.rmSync(path.join(process.env.LOCALAPPDATA, 'grafideir-font-library-updater'), { recursive: true, force: true }); } catch { /* */ }
}

if (!TEST && !app.requestSingleInstanceLock()) app.quit();

const userDir = app.getPath('userData');
const INDEX_FILE = path.join(__dirname, 'renderer', 'index.html');
const FONT_EXT = new Set(['.ttf', '.otf', '.ttc', '.otc']);

// ---------- Hata günlüğü ----------
const logFile = path.join(userDir, 'error.log');
function logError(where, e) {
  console.error(`[${where}]`, e);
  try {
    fs.mkdirSync(userDir, { recursive: true });
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > 1024 * 1024) fs.renameSync(logFile, logFile + '.old');
    fs.appendFileSync(logFile, `${new Date().toISOString()} [${where}] ${(e && e.stack) || e}\n`);
  } catch { /* günlük yazılamıyorsa yapılacak bir şey yok */ }
}
process.on('uncaughtException', e => logError('uncaught', e));
process.on('unhandledRejection', e => logError('rejection', e));
if (migration === 'failed') logError('migrate', new Error(`eski veri klasörü (${LEGACY_NAME}) taşınamadı`));

const DEFAULTS = {
  folders: [],          // [{id, path, autoActivate?}]
  active: [],           // font id'leri
  favorites: [],
  recent: [],           // [{id, t}]
  collections: [],      // [{id, name, fonts: [], parent, uid, moved, aka}] — bkz. src/organize.js
  tags: {},             // { family-key: [tag] }
  fixes: {},            // aile adı düzeltmeleri { taşınabilir anahtar: { f?, s?, t } } — yalnızca Swashly'de görünür
  providers: { google: true },
  settings: {
    theme: 'system', effects: 'studio', previewText: 'The quick brown fox jumps over the lazy dog.', size: 42,
    view: 'list', align: 'left', invert: false, color: '', bg: '', sort: 'az',
    sidebar: true, syncFolder: '', watchFolder: '', autoActivate: true, checkUpdates: true, lastVersion: '', sectionsClosed: {},
    lang: 'auto', tray: true, trayHintShown: false, lineHeight: 1.25, deactivateOnQuit: false,
    open: {}            // kenar çubuğunda açık ağaç düğümleri (klasör ve koleksiyon)
  }
};
// 1.5.0 eklerinin yan dosyası: eski bir sürüm library.json'u bu ekler olmadan yeniden yazarsa
// alt koleksiyon düzeni buradan geri gelir (bkz. src/organize.js). Eski sürümler bu dosyayı bilmez.
const extraPath = path.join(userDir, 'library-extra.json');
let extraSaved = '';
function saveExtra(data) {
  const json = JSON.stringify(organize.sideOf(data));
  if (json === extraSaved) return;
  try {
    fs.writeFileSync(extraPath + '.tmp', json);
    fs.renameSync(extraPath + '.tmp', extraPath);
    extraSaved = json;
  } catch (e) { logError('store', e); }
}
const store = new Store(path.join(userDir, 'library.json'), DEFAULTS, {
  normalize: (raw, d) => organize.load(sanitize.libraryState(raw, d), raw, organize.readSide(extraPath)),
  serialize: organize.toDisk,
  onSaved: saveExtra,
  onError: e => { logError('store', e); send('notice', M('Ayarlar kaydedilemedi: {msg}', { msg: e.message })); }
});

// Arayüz dili: ayar (auto/tr/en) ve Windows dili. Ana süreç ve sayfa aynı sonucu kullanır.
const LANG = () => lang.resolve(store.get('settings').lang, TEST && TEST.locale ? TEST.locale : app.getLocale());
const M = (s, vars) => lang.translate(LANG(), s, vars);

const scanCachePath = path.join(userDir, 'scan-cache.json');
let scanCache = {};
try { scanCache = JSON.parse(fs.readFileSync(scanCachePath, 'utf8')); } catch { /* */ }
if (!sanitize.isObj(scanCache)) scanCache = {};
// Büyük kitaplıklarda arka plan ölçümü tarama yazımıyla çakışabilir.
let cacheWriting = false, cachePending = false;
const saveScanCache = () => {
  if (cacheWriting) { cachePending = true; return; }
  cacheWriting = true;
  const tmp = scanCachePath + '.tmp';
  const done = () => {
    cacheWriting = false;
    if (cachePending) { cachePending = false; saveScanCache(); }
  };
  fs.writeFile(tmp, JSON.stringify(scanCache), err => err ? done() : fs.rename(tmp, scanCachePath, done));
};

// Otomatik etkinleştirme klasörlerinin "bilinen dosyalar" tabanı: { [klasör kimliği]: [küçük harfli yol] }.
// Yalnızca tabanda olmayan (sonradan gelen) dosyalar etkinleştirilir. Bu bilgisayara özgüdür, eşitlenmez.
const autoKnownPath = path.join(userDir, 'auto-known.json');
let autoKnown = {};
try {
  const v = JSON.parse(fs.readFileSync(autoKnownPath, 'utf8'));
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, list] of Object.entries(v)) if (Array.isArray(list)) autoKnown[k] = list.filter(x => typeof x === 'string');
} catch { /* yok ya da bozuk: boş taban */ }
const saveAutoKnown = () => {
  try {
    const tmp = autoKnownPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(autoKnown));
    fs.renameSync(tmp, autoKnownPath);
  } catch (e) { logError('auto', e); }
};

const google = new Google(userDir);
let win = null;
let localFonts = [];   // tüm yerel yüzler
let googleFonts = [];
const fontIndex = new Map();
const allowedFiles = new Set();
const pickedFolders = new Set(); // kullanıcının iletişim kutusunda seçtiği klasörler

function reindex() {
  fontIndex.clear();
  allowedFiles.clear();
  for (const f of googleFonts) fontIndex.set(f.id, f);
  for (const f of localFonts) { fontIndex.set(f.id, f); allowedFiles.add(path.resolve(f.path)); }
}

const send = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); };

// Aynı yol mu? (Windows'ta büyük/küçük harf ve sondaki ayraç farkı önemsiz)
const samePath = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

// dir içinde mi? (önek karşılaştırması değil: "google" ile "google-meta.json" karışmasın)
function within(dir, file) {
  const rel = path.relative(path.resolve(dir), path.resolve(file));
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

const isStrArray = (v, max) => Array.isArray(v) && v.length <= max && v.every(x => typeof x === 'string' && x.length < 4096);

// ---------- Aktivasyon ----------
// Tüm aktivasyon işlemleri tek sırada çalışır: aynı anda gelen istekler birbirinin
// sonucunu ezmez ve Windows'a paralel çağrı gitmez.
let chain = Promise.resolve();
function exclusive(fn) {
  const p = chain.then(fn, fn);
  chain = p.catch(() => {});
  return p;
}

async function fileForFont(f, download = true) {
  if (f.source === 'local') return f.path;
  if (f.source === 'google') {
    if (!download && !google.isDownloaded(f.family, f.variant)) return null;
    const file = await google.download(f.family, f.variant);
    allowedFiles.add(path.resolve(file));
    return file;
  }
  return null;
}

function setActive(ids, on) {
  return exclusive(async () => {
    const active = new Set(store.get('active'));
    const errors = [];
    let done = 0;
    for (const id of ids) {
      const f = fontIndex.get(id);
      done++;
      if (!f) continue;
      try {
        if (on) {
          const file = await fileForFont(f);
          if (file && activation.isSystemFont(file)) errors.push(f.fullName + ' (Windows\'ta zaten kurulu)');
          else if (file && await activation.activate(file)) active.add(id);
          else errors.push(f.fullName);
        } else {
          // Aynı dosyayı paylaşan diğer aktif yüzler varsa (TTC) dosyayı bırakma.
          active.delete(id);
          const file = await fileForFont(f, false);
          if (file) {
            const shared = f.source === 'local' && [...active].some(a => fontIndex.get(a)?.path === f.path);
            if (!shared) await activation.deactivate(file);
          }
        }
      } catch (e) { errors.push(f.fullName + ': ' + e.message); }
      if (ids.length > 1) send('progress', { label: M(on ? 'Etkinleştiriliyor' : 'Devre dışı bırakılıyor'), done, total: ids.length });
    }
    send('progress', null);
    store.set('active', [...active]);
    if (on) {
      const now = Date.now();
      const set = new Set(ids);
      const recent = store.get('recent').filter(r => !set.has(r.id));
      store.set('recent', [...ids.filter(id => active.has(id)).map(id => ({ id, t: now })), ...recent].slice(0, 100));
    }
    return { active: store.get('active'), recent: store.get('recent'), errors };
  });
}

// Açılışta önceki oturumun aktif fontlarını arka planda yeniden yükler.
function restoreActive() {
  return exclusive(async () => {
    const keep = [];
    const list = store.get('active');
    let done = 0;
    for (const id of list) {
      done++;
      const f = fontIndex.get(id);
      if (!f) { keep.push(id); continue; } // klasör geçici olarak yoksa koru
      try {
        const file = await fileForFont(f, false);
        if (file && fs.existsSync(file) && !activation.isSystemFont(file) && await activation.activate(file)) keep.push(id);
      } catch (e) { logError('restore', e); }
      if (list.length > 5 && done % 5 === 0) send('progress', { label: M('Etkin fontlar yükleniyor'), done, total: list.length });
    }
    send('progress', null);
    store.set('active', keep);
    send('active-sync', { active: keep, recent: store.get('recent') });
  });
}

// ---------- Tarama ----------
// Taramalar tek sırada çalışır: tam tarama ile klasör izleyicisinin taraması localFonts'u
// aynı anda değiştirmesin. Kilitli bir işin içinden scanAll() çağrılmaz (kilitlenir).
let scanChain = Promise.resolve();
function scanLocked(fn) {
  const p = scanChain.then(fn, fn);
  scanChain = p.catch(() => {});
  return p;
}
const scanAll = () => scanLocked(scanAllNow);

async function scanAllNow() {
  const all = [];
  const seen = new Set();
  for (const folder of store.get('folders')) {
    const label = M('Taranıyor: {name}', { name: path.basename(folder.path) });
    send('progress', { label, done: 0, total: 1 });
    try {
      const fonts = await scanner.scanFolder(folder, scanCache, (d, t) => send('progress', { label, done: d, total: t }), seen);
      all.push(...fonts);
    } catch (e) { logError('scan', e); }
  }
  for (const k of Object.keys(scanCache)) if (!seen.has(k)) delete scanCache[k];
  send('progress', null);
  localFonts = all;
  saveScanCache();
  reindex();
  armFolderWatchers();
}

// Tek bir klasörü yeniden tarar; öteki klasörlerin fontlarına ve önbelleğine dokunmaz.
async function rescanFolderNow(id) {
  const folder = store.get('folders').find(f => f.id === id);
  if (!folder) return { added: [], removed: [], activated: 0 };
  const seen = new Set();
  let fonts = [];
  try { fonts = await scanner.scanFolder(folder, scanCache, null, seen); } catch (e) { logError('scan', e); }
  const before = new Set(localFonts.filter(f => f.folderId === id).map(f => f.id));
  const after = new Set(fonts.map(f => f.id));
  localFonts = [...localFonts.filter(f => f.folderId !== id), ...fonts];
  for (const k of Object.keys(scanCache)) if (within(folder.path, k) && !seen.has(k)) delete scanCache[k];
  saveScanCache();
  reindex();
  const added = [...after].filter(x => !before.has(x));
  const removed = [...before].filter(x => !after.has(x));
  // Klasöre geri gelen etkin fontlar Windows'a yeniden yüklenir; etkin listesi değişmez.
  const active = new Set(store.get('active'));
  const back = added.filter(x => active.has(x)).map(x => fontIndex.get(x)).filter(f => f && !activation.isSystemFont(f.path));
  let activated = 0;
  if (back.length) {
    await exclusive(async () => {
      for (const f of back) { try { if (await activation.activate(f.path)) activated++; } catch (e) { logError('watch', e); } }
    });
  }
  if (TEST) console.log('[test] rescan', id, '+' + added.length, '-' + removed.length);
  return { added, removed, activated };
}

// ---------- Kitaplık klasörlerini canlı izleme ----------
// Klasöre font eklenince, silinince ya da içine klasör taşınınca o klasör kısa bir beklemeden
// sonra yeniden taranır. Toplu kopyada her dosya için ayrı tarama yapılmaz.
const folderWatchers = new Map(); // klasör kimliği -> { watcher, timer }
function armFolderWatchers() {
  for (const w of folderWatchers.values()) { clearTimeout(w.timer); try { w.watcher.close(); } catch { /* */ } }
  folderWatchers.clear();
  for (const folder of store.get('folders')) {
    if (!fs.existsSync(folder.path)) continue;
    const entry = { watcher: null, timer: null };
    const schedule = () => {
      clearTimeout(entry.timer);
      entry.timer = setTimeout(() => { entry.timer = null; rescanAndNotify(folder.id); }, 1500);
    };
    try {
      entry.watcher = fs.watch(folder.path, { recursive: true }, (ev, name) => {
        if (!name) return schedule();
        const full = path.join(folder.path, name);
        if (FONT_EXT.has(path.extname(name).toLowerCase())) {
          // Önizleme için okunan dosya da "change" olayı verebilir: içerik değişmediyse tarama yok.
          if (ev === 'change') {
            const c = scanCache[full];
            try { const st = fs.statSync(full); if (c && c.m === st.mtimeMs && c.s === st.size) return; } catch { /* silinmiş */ }
          }
          return schedule();
        }
        // Klasör olayları: içeri taşınan klasör (artık var) ya da dışarı taşınan/silinen klasör
        // (içinde bilinen fontlar vardı). Klasörün kendi "change" olayları yok sayılır.
        if (ev !== 'rename') return;
        let isDir = false;
        try { isDir = fs.statSync(full).isDirectory(); } catch { /* yok */ }
        if (isDir || Object.keys(scanCache).some(k => within(full, k))) schedule();
      });
      // Klasör silinir ya da erişim kaybolursa: izleyici kapanır, son durum yine de taranır.
      // Elle "Yeniden tara" yapılınca izleyici yeniden kurulur.
      entry.watcher.on('error', e => {
        logError('watch', e);
        try { entry.watcher.close(); } catch { /* */ }
        if (folderWatchers.get(folder.id) === entry) folderWatchers.delete(folder.id);
        schedule();
      });
      folderWatchers.set(folder.id, entry);
    } catch (e) { logError('watch', e); }
  }
}

function rescanAndNotify(id) {
  return scanLocked(async () => {
    const folder = store.get('folders').find(f => f.id === id);
    if (!folder) return;
    const r = await rescanFolderNow(id);
    const auto = await autoActivateNew(id);
    if (!r.added.length && !r.removed.length && !auto) return;
    const sync = store.get('settings').syncFolder;
    send('library-changed', {
      fonts: allFonts(), folderId: id, name: path.basename(folder.path),
      added: r.added.length, removed: r.removed.length, activated: r.activated, autoActivated: auto,
      // Senkron klasörüne Swashly'nin kendi kopyaladığı fontlar için bildirim gösterilmez.
      quiet: !!sync && samePath(folder.path, path.join(sync, 'fonts')),
      active: store.get('active'), recent: store.get('recent')
    });
  }).catch(e => logError('watch', e));
}

async function addFolder(p) {
  if (typeof p !== 'string' || !path.isAbsolute(p)) return false;
  const folders = store.get('folders');
  const norm = path.resolve(p);
  if (folders.some(f => path.resolve(f.path).toLowerCase() === norm.toLowerCase())) return false;
  folders.push({ id: sanitize.newId('f'), path: norm });
  store.set('folders', folders);
  return true;
}

// ---------- Güncellemeler ----------
// Güncellemeden sonraki ilk açılışta bir kez "x.y.z sürümüne güncellendi" denir. İlk kurulumda
// (kitaplık dosyası yokken) bir şey söylenmez. lastVersion'ı olmayan eski kitaplıklar (1.1.0
// ve öncesi) güncellenmiş sayılır.
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
let updatedNotice = null;
{
  const current = app.getVersion();
  const last = store.get('settings').lastVersion;
  // 1.3.0'dan önceki kitaplıklar Türkçe arayüzle kullanılıyordu: Windows dili İngilizce olsa da
  // güncellemeden sonra dil kendiliğinden değişmesin.
  if (store.existed && (!last || newer('1.3.0', last)) && store.get('settings').lang === 'auto') {
    store.set('settings', { ...store.get('settings'), lang: 'tr' });
  }
  // 1.4.0'dan önceki kitaplıklarda tema seçimi yoksa Grafit'ti: varsayılanın Sistem olması
  // eski kullanıcının görünümünü değiştirmesin.
  if (store.existed && (!last || newer('1.4.0', last)) && store.get('settings').theme === 'system') {
    store.set('settings', { ...store.get('settings'), theme: 'dark' });
  }
  if (last !== current) {
    if (store.existed && (!last || newer(current, last))) updatedNotice = { s: 'Swashly {from}{to} sürümüne güncellendi', v: { from: last ? last + ' → ' : '', to: current } };
    store.set('settings', { ...store.get('settings'), lastVersion: current });
  }
}

// Kurulu sürüm GitHub'daki son yayımlanmış sürümü denetler, onayla indirir ve yeniden
// başlatınca kurar. İndirilen dosya latest.yml'deki SHA-512 ile doğrulanır. Taslak ve
// ön sürümler dikkate alınmaz. Taşınabilir sürüm kendini güncelleyemez: yalnızca haber verir.
const PORTABLE = !!process.env.PORTABLE_EXECUTABLE_DIR || !!(TEST && TEST.portable);
const RELEASES_URL = 'https://github.com/grafideir/swashly/releases/latest';
const SEMVER = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
let updater = null;
let updateState = { state: 'idle' };
let updateManual = false;

// Microsoft Store sürümünü Store günceller; kendi güncelleyicimiz orada çalışmaz.
const STORE = !!process.windowsStore || !!(TEST && TEST.store);

function updatesSupported() {
  if (STORE) return false;
  return app.isPackaged || !!(TEST && TEST.updateFeed);
}

function setUpdate(s) {
  updateState = s;
  send('update-status', { ...s, manual: updateManual, portable: PORTABLE });
}

function getUpdater() {
  if (updater) return updater;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.disableWebInstaller = true; // web kurulumu kullanılmıyor (yoksa günlüğe her indirmede uyarı yazılır)
  autoUpdater.logger = { info() {}, debug() {}, warn: m => logError('update', m), error: m => logError('update', m) };
  if (TEST && TEST.updateFeed) {
    autoUpdater.autoInstallOnAppQuit = false; // test, indirilen dosyayı asla çalıştırmamalı
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.updateConfigPath = path.join(TEST.userData, 'dev-app-update.yml'); // önbellek klasörünün adı
    autoUpdater.setFeedURL({ provider: 'generic', url: TEST.updateFeed });
  }
  const version = info => (info && SEMVER.test(String(info.version)) ? String(info.version) : null);
  autoUpdater.on('checking-for-update', () => setUpdate({ state: 'checking' }));
  autoUpdater.on('update-available', info => {
    const v = version(info);
    setUpdate(v ? { state: 'available', version: v } : { state: 'error', message: M('geçersiz sürüm bilgisi') });
  });
  autoUpdater.on('update-not-available', () => setUpdate({ state: 'none' }));
  autoUpdater.on('download-progress', p => setUpdate({ state: 'downloading', version: updateState.version, percent: Math.max(0, Math.min(100, Math.round(p.percent || 0))) }));
  autoUpdater.on('update-downloaded', info => setUpdate({ state: 'downloaded', version: version(info) || updateState.version }));
  autoUpdater.on('error', e => {
    logError('update', e);
    const during = updateState.state === 'downloading' ? 'download' : 'check';
    setUpdate({ state: 'error', during, version: updateState.version, message: String((e && e.message) || e).slice(0, 300) });
  });
  updater = autoUpdater;
  return updater;
}

async function checkForUpdates(manual) {
  if (!updatesSupported()) return updateState;
  if (['checking', 'downloading', 'downloaded'].includes(updateState.state)) return updateState;
  updateManual = !!manual;
  try { await getUpdater().checkForUpdates(); } catch (e) { setUpdate({ state: 'error', message: String(e.message || e).slice(0, 300) }); }
  return updateState;
}

let updateTimer = null;
function scheduleUpdateChecks() {
  clearTimeout(updateTimer);
  if (!updatesSupported() || store.get('settings').checkUpdates === false) return;
  const first = TEST && Number.isFinite(TEST.updateDelay) ? TEST.updateDelay : 10000;
  updateTimer = setTimeout(function tick() {
    if (store.get('settings').checkUpdates === false) return;
    checkForUpdates(false);
    updateTimer = setTimeout(tick, 6 * 60 * 60 * 1000); // açık kaldıkça 6 saatte bir
  }, first);
}

const allFonts = () => [...googleFonts, ...localFonts];

// Senkron klasörü (ve içi) başka bilgisayarlarla/kişilerle paylaşılabilir: oradaki dosyalar
// kendiliğinden etkinleştirilmez.
function inSyncFolder(p) {
  const sync = store.get('settings').syncFolder;
  if (!sync) return false;
  const root = path.resolve(sync).toLowerCase();
  const target = path.resolve(p).toLowerCase();
  return target === root || target.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
}
// Arayüze giden klasör listesi: autoBlocked saklanmaz, her seferinde hesaplanır.
const foldersView = () => store.get('folders').map(f => ({ ...f, autoBlocked: inSyncFolder(f.path) }));

const folderFiles = id => [...new Set(localFonts.filter(f => f.folderId === id).map(f => path.resolve(f.path).toLowerCase()))];

// Otomatik klasöre tabandan sonra gelen fontları etkinleştirir; etkinleşen sayıyı döndürür.
// Koşul her seferinde yeniden denetlenir (klasör bu arada senkron klasörünün içine girmiş olabilir).
async function autoActivateNew(folderId) {
  const folder = store.get('folders').find(f => f.id === folderId);
  if (!folder || folder.autoActivate !== true || inSyncFolder(folder.path)) return 0;
  const files = folderFiles(folderId);
  const known = autoKnown[folderId];
  autoKnown[folderId] = files;
  saveAutoKnown();
  if (!Array.isArray(known)) return 0; // ilk kez: yalnızca taban kaydedilir
  const old = new Set(known);
  // Üst klasör otomatik olsa bile içindeki eşitleme klasörü pasif kalır.
  const fresh = new Set(files.filter(f => !old.has(f) && !inSyncFolder(f)));
  if (!fresh.size) return 0;
  const active = new Set(store.get('active'));
  const ids = localFonts.filter(f => f.folderId === folderId && fresh.has(path.resolve(f.path).toLowerCase()) && !active.has(f.id) && !activation.isSystemFont(f.path)).map(f => f.id);
  if (!ids.length) return 0;
  const r = await setActive(ids, true);
  return ids.filter(id => r.active.includes(id)).length;
}

// Açılışta: uygulama kapalıyken otomatik klasörlere gelen fontlar. Açılış beklemez; sonuç
// library-changed ile bildirilir (arayüz hazır değilse açılışta uygulanır).
function autoActivateOnStart() {
  for (const folder of store.get('folders')) {
    if (folder.autoActivate !== true) continue;
    autoActivateNew(folder.id).then(n => {
      if (n) send('library-changed', { fonts: allFonts(), folderId: folder.id, name: path.basename(folder.path), added: 0, removed: 0, activated: 0, autoActivated: n, quiet: false, active: store.get('active'), recent: store.get('recent') });
    }).catch(e => logError('auto', e));
  }
}

function snapshot() {
  return {
    fonts: allFonts(),
    state: { ...store.data, folders: foldersView() },
    activationAvailable: activation.isAvailable(),
    downloaded: googleFonts.filter(f => google.isDownloaded(f.family, f.variant)).map(f => f.id),
    version: app.getVersion(),
    update: { ...updateState, supported: updatesSupported(), portable: PORTABLE, store: STORE },
    lang: LANG(),
    notice: store.recovered ? M('Ayar dosyası bozuk olduğu için sıfırlandı. Eski dosya yedeklendi: {file}', { file: path.basename(store.recovered) }) : updatedNotice && M(updatedNotice.s, updatedNotice.v)
  };
}

// ---------- Otomatik aktivasyon ----------
function compact(s) { return (s || '').replace(/[\s_]/g, '').toLowerCase(); }

function buildMatcher() {
  const ps = new Map();      // postscript benzeri ad -> id
  const fam = new Map();     // aile adı -> yüzler
  for (const f of fontIndex.values()) {
    const keys = [f.psName, f.family.replace(/\s/g, '') + '-' + f.style.replace(/\s/g, '')];
    if (f.style === 'Regular') keys.push(f.family.replace(/\s/g, ''));
    for (const k of keys) if (k && k.length >= 4) ps.set(k.toLowerCase(), f.id);
    const fk = compact(f.family);
    if (!fam.has(fk)) fam.set(fk, []);
    fam.get(fk).push(f);
  }
  return { ps, fam };
}

function matchText(text, { ps, fam }, found) {
  const tokenRe = /[A-Za-z][A-Za-z0-9]{2,40}(?:-[A-Za-z0-9]{2,30})?/g;
  let m;
  while ((m = tokenRe.exec(text))) {
    const id = ps.get(m[0].toLowerCase());
    if (id) found.add(id);
  }
  const ffRe = /font-family\s*[:=]\s*["']?([^;"'>\n]{1,300})/gi;
  while ((m = ffRe.exec(text))) {
    for (const name of m[1].split(',')) {
      const list = fam.get(compact(name.replace(/["']/g, '')));
      if (list) {
        const regular = list.find(f => f.style === 'Regular') || list[0];
        found.add(regular.id);
      }
    }
  }
}

// Büyük belgeler (yüzlerce MB'lık PSD) belleğe tek seferde alınmaz: 8 MB'lık
// parçalar halinde, parça sınırında kalan adları kaçırmamak için örtüşmeli okunur.
const DOC_CHUNK = 8 * 1024 * 1024;
const DOC_OVERLAP = 1024;
const DOC_MAX = 4 * 1024 * 1024 * 1024;
function stripZeros(buf) {
  const out = Buffer.allocUnsafe(buf.length);
  let n = 0;
  for (let i = 0; i < buf.length; i++) if (buf[i] !== 0) out[n++] = buf[i];
  return out.subarray(0, n);
}

async function scanDocument(file) {
  const matcher = buildMatcher();
  const found = new Set();
  const fh = await fs.promises.open(file, 'r');
  try {
    const total = Math.min((await fh.stat()).size, DOC_MAX);
    const buf = Buffer.allocUnsafe(DOC_CHUNK);
    let pos = 0;
    let carry = Buffer.alloc(0);
    while (pos < total) {
      const { bytesRead } = await fh.read(buf, 0, Math.min(DOC_CHUNK, total - pos), pos);
      if (!bytesRead) break;
      pos += bytesRead;
      const data = Buffer.concat([carry, buf.subarray(0, bytesRead)]);
      matchText(data.toString('latin1'), matcher, found);
      // UTF-16 metinleri (ör. PSD katman adları) yakalamak için sıfır baytları çıkar.
      matchText(stripZeros(data).toString('latin1'), matcher, found);
      carry = Buffer.from(data.subarray(Math.max(0, data.length - DOC_OVERLAP)));
      await new Promise(r => setImmediate(r));
    }
  } finally {
    await fh.close();
  }
  return [...found];
}

async function autoActivateFile(file) {
  const found = await scanDocument(file);
  const active = new Set(store.get('active'));
  const ids = found.filter(id => !active.has(id) && !activation.isSystemFont(fontIndex.get(id)?.path || ''));
  if (ids.length) await setActive(ids, true);
  return ids;
}

let watcher = null;
const DOC_EXT = new Set(['.psd', '.psb', '.ai', '.pdf', '.eps', '.svg', '.html', '.htm', '.css', '.idml', '.indd', '.sketch', '.txt', '.json', '.xml']);
function setupWatcher() {
  if (watcher) { try { watcher.close(); } catch { /* */ } watcher = null; }
  const dir = store.get('settings').watchFolder;
  if (!dir || !fs.existsSync(dir)) return;
  const pending = new Map();
  try {
    watcher = fs.watch(dir, { recursive: true }, (_ev, name) => {
      if (!name || !DOC_EXT.has(path.extname(name).toLowerCase())) return;
      const full = path.join(dir, name);
      clearTimeout(pending.get(full));
      pending.set(full, setTimeout(async () => {
        pending.delete(full);
        try {
          if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return;
          const ids = await autoActivateFile(full);
          if (ids.length) send('auto-activated', { file: path.basename(full), ids, active: store.get('active'), recent: store.get('recent') });
        } catch (e) { logError('watch', e); }
      }, 800));
    });
    // İzlenen klasör silinirse ya da erişim kaybolursa uygulama çökmesin.
    watcher.on('error', e => { logError('watch', e); try { watcher.close(); } catch { /* */ } watcher = null; });
  } catch (e) { logError('watch', e); watcher = null; }
}

// ---------- Senkronizasyon ----------
function portableKey(f) {
  return f.source === 'google' ? f.id : 'p:' + (f.psName || f.fullName);
}

const SYNC_FILE = 'swashly-sync.json';
const LEGACY_SYNC_FILE = 'grafideir-sync.json';

function syncExport() {
  const dir = store.get('settings').syncFolder;
  if (!dir) return false;
  const fontsDir = path.join(dir, 'fonts');
  fs.mkdirSync(fontsDir, { recursive: true });
  const toKey = id => { const f = fontIndex.get(id); return f ? portableKey(f) : null; };
  // Düz yol + 1.5.0 ekleri (kalıcı kimlik, kısa ad, üst, taşınma zamanı); eski sürümler yalnızca ad ve fontları okur.
  const collections = organize.exportEntries(store.get('collections'), toKey);
  for (const c of store.get('collections')) {
    for (const id of c.fonts) {
      const f = fontIndex.get(id);
      if (f && f.source === 'local' && !within(fontsDir, f.path) && !activation.isSystemFont(f.path)) {
        const target = path.join(fontsDir, path.basename(f.path));
        if (!fs.existsSync(target)) { try { fs.copyFileSync(f.path, target); } catch { /* */ } }
      }
    }
  }
  const data = {
    version: 1, updated: Date.now(), collections,
    favorites: store.get('favorites').map(toKey).filter(Boolean),
    tags: store.get('tags'),
    fixes: store.get('fixes')
  };
  // Klasörde eski adlı dosya varsa, uygulamanın eski sürümünü kullanan başka bir bilgisayar
  // da bu klasörle eşitleniyordur: o da güncel kalsın diye eski adlı dosya da yazılır.
  for (const name of [SYNC_FILE, LEGACY_SYNC_FILE]) {
    const file = path.join(dir, name);
    if (name === LEGACY_SYNC_FILE && !fs.existsSync(file)) continue;
    fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 1));
    fs.renameSync(file + '.tmp', file);
  }
  return true;
}

// Senkron klasörü başka kişilerle paylaşılabilir: içeriği güvenilmez veri olarak ele alınır.
// Hem yeni hem eski adlı dosya okunur (eski sürümü kullanan bilgisayarlar eski adı yazar);
// içe aktarma birleştirerek çalıştığı için ikisini sırayla almak güvenlidir.
async function syncImport() {
  const dir = store.get('settings').syncFolder;
  if (!dir) return false;
  const files = [SYNC_FILE, LEGACY_SYNC_FILE].map(n => path.join(dir, n)).filter(f => fs.existsSync(f));
  if (!files.length) return false;
  const all = files.map(file => {
    if (fs.statSync(file).size > 20 * 1024 * 1024) throw new Error(M('senkron dosyası çok büyük'));
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!sanitize.isObj(data)) throw new Error(M('senkron dosyası tanınmadı'));
    return data;
  });
  const fontsDir = path.join(dir, 'fonts');
  if (fs.existsSync(fontsDir) && await addFolder(fontsDir)) await scanAll();
  for (const data of all) importSyncData(data);
  return true;
}

function importSyncData(data) {
  const byKey = new Map();
  for (const f of fontIndex.values()) if (!byKey.has(portableKey(f))) byKey.set(portableKey(f), f.id);
  // Eşleştirme kalıcı kimlik → düz yol → eski yollar; alt koleksiyon düzeni bkz. src/organize.js.
  store.set('collections', organize.importCollections(store.get('collections'), sanitize.syncCollections(data.collections), k => byKey.get(k), { newId: () => sanitize.newId('c') }));
  const fav = new Set(store.get('favorites'));
  for (const k of sanitize.strArray(data.favorites)) { const id = byKey.get(k); if (id) fav.add(id); }
  store.set('favorites', [...fav]);
  store.set('tags', sanitize.tags({ ...sanitize.tags(data.tags), ...store.get('tags') }));
  const fx = organize.mergeFixes(store.get('fixes'), sanitize.fixes(data.fixes));
  if (fx.changed) store.set('fixes', fx.fixes);
}

// ---------- IPC ----------
// Yalnızca uygulamanın kendi sayfası IPC çağırabilir. Pencere bir şekilde başka bir
// adrese giderse (ör. sürüklenen bağlantı) o sayfa hiçbir komut çalıştıramaz.
function trusted(e) {
  try {
    const url = e.senderFrame && e.senderFrame.url;
    return !!url && !!win && e.sender === win.webContents && path.resolve(fileURLToPath(url.split('#')[0])) === path.resolve(INDEX_FILE);
  } catch { return false; }
}
function handle(ch, fn) {
  ipcMain.handle(ch, (e, ...a) => {
    if (!trusted(e)) throw new Error('izin verilmeyen kaynak');
    return fn(e, ...a);
  });
}

const SETTABLE = {
  settings(v) {
    const cur = store.get('settings');
    // Geçersiz bir değer varsayılana değil, o anki değere döner.
    const next = sanitize.settings(v, { ...DEFAULTS.settings, ...cur });
    // Klasör yolları yalnızca kullanıcının iletişim kutusunda seçtiği değerlere değişebilir.
    for (const k of ['syncFolder', 'watchFolder']) {
      if (next[k] && next[k] !== cur[k] && !pickedFolders.has(next[k])) next[k] = cur[k];
    }
    // Ana sürecin tuttuğu değerler: sayfadaki eski kopya bunları geri almasın.
    next.trayHintShown = cur.trayHintShown || next.trayHintShown;
    return next;
  },
  collections: v => organize.fromUi(store.get('collections'), sanitize.collections(v)),
  favorites: v => sanitize.strArray(v),
  fixes: v => sanitize.fixes(v),
  tags: v => sanitize.tags(v)
};

function registerIpc() {
  const layouts = createLayouts(path.join(userDir, 'image-layouts.json'));
  handle('image-layouts', (_e, action, data) => layouts(action, data));
  const pairings = createPairings(path.join(userDir, 'pairings.json'), fontIndex);
  handle('pairings', (_e, action, data) => pairings(action, data));

  // Arayüz yol iletmez. Yalnız son taramada bulunan yerel dosyaları oku.
  const measuring = new WeakMap();
  handle('font:measure', () => {
    const fonts = localFonts;
    if (!measuring.has(fonts)) {
      const task = scanner.fillMetrics(fonts, scanCache).then(rows => {
        if (rows.length) saveScanCache();
        return rows;
      }).finally(() => measuring.delete(fonts));
      measuring.set(fonts, task);
    }
    return measuring.get(fonts);
  });
  handle('init', async () => {
    googleFonts = store.get('providers').google !== false ? await google.loadCatalog() : [];
    await scanAll();
    try { await syncImport(); } catch (e) { logError('sync', e); }
    setupWatcher();
    restoreActive().catch(e => logError('restore', e));
    autoActivateOnStart();
    if (!updateTimer) scheduleUpdateChecks();
    const snap = snapshot();
    updatedNotice = null; // yalnızca ilk açılışta gösterilir
    return snap;
  });

  handle('provider:toggle', async (_e, name, on) => {
    if (name !== 'google' || typeof on !== 'boolean') return snapshot();
    const p = store.get('providers'); p.google = on; store.set('providers', p);
    googleFonts = on ? await google.loadCatalog() : [];
    reindex();
    return snapshot();
  });
  handle('provider:refresh', async () => {
    googleFonts = await google.loadCatalog(true); reindex(); return snapshot();
  });

  handle('folder:add', async (_e, given) => {
    let paths = isStrArray(given, 500) ? given : null;
    if (!paths) {
      const r = await dialog.showOpenDialog(win, { title: M('Font klasörü ekle'), properties: ['openDirectory', 'multiSelections'] });
      if (r.canceled) return null;
      paths = r.filePaths;
    }
    let added = false;
    for (const p of paths) {
      try {
        if (!path.isAbsolute(p)) continue;
        const stat = fs.statSync(p);
        added = (await addFolder(stat.isDirectory() ? p : path.dirname(p))) || added;
      } catch { /* yok */ }
    }
    if (added) await scanAll();
    return snapshot();
  });
  handle('folder:remove', async (_e, id) => {
    if (typeof id !== 'string') return snapshot();
    const folder = store.get('folders').find(f => f.id === id);
    if (folder) {
      const active = new Set(store.get('active'));
      const ids = localFonts.filter(f => f.folderId === id && active.has(f.id)).map(f => f.id);
      if (ids.length) await setActive(ids, false);
    }
    store.set('folders', store.get('folders').filter(f => f.id !== id));
    if (Object.hasOwn(autoKnown, id)) { delete autoKnown[id]; saveAutoKnown(); }
    await scanAll();
    return snapshot();
  });
  handle('folder:rescan', async () => { await scanAll(); return snapshot(); });
  // Yalnızca kayıtlı bir klasörün kimliği kabul edilir, yol asla. Senkron klasöründe açılamaz.
  handle('folder:auto', (_e, id, on) => {
    const folders = store.get('folders');
    const folder = typeof id === 'string' ? folders.find(f => f.id === id) : null;
    if (!folder || typeof on !== 'boolean') return { error: 'invalid' };
    if (on && inSyncFolder(folder.path)) return { error: 'sync' };
    store.set('folders', folders.map(f => {
      if (f.id !== id) return f;
      const { autoActivate, ...rest } = f;
      return on ? { ...rest, autoActivate: true } : rest;
    }));
    if (on) autoKnown[id] = folderFiles(id); else delete autoKnown[id];
    saveAutoKnown();
    return { folders: foldersView() };
  });

  handle('activate', (_e, ids, on) => {
    if (!isStrArray(ids, 50000) || typeof on !== 'boolean') throw new Error(M('geçersiz istek'));
    return setActive(ids, on);
  });
  handle('store:set', (_e, key, value) => {
    if (!Object.hasOwn(SETTABLE, key)) return false;
    const before = store.get('settings').watchFolder;
    const updatesBefore = store.get('settings').checkUpdates;
    store.set(key, SETTABLE[key](value));
    if (key === 'settings' && store.get('settings').watchFolder !== before) setupWatcher();
    if (key === 'settings' && store.get('settings').checkUpdates !== updatesBefore) scheduleUpdateChecks();
    if (key === 'settings') updateTray();
    return true;
  });

  handle('font:details', async (_e, id) => {
    const f = typeof id === 'string' && fontIndex.get(id);
    if (!f) return null;
    const file = await fileForFont(f);
    const d = scanner.details(file, f.index || 0);
    return { ...d, file, url: fontUrl(file) };
  });
  handle('font:url', async (_e, id) => {
    const f = typeof id === 'string' && fontIndex.get(id);
    if (!f) return null;
    return fontUrl(await fileForFont(f));
  });

  handle('glyph:missing', (_e, id, cps) => {
    const f = typeof id === 'string' && fontIndex.get(id);
    if (!f || f.source !== 'local' || !Array.isArray(cps) || cps.length > 512) return null;
    for (const cp of cps) {
      if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return null;
    }
    return scanner.missingChars(f.path, f.index, cps);
  });

  handle('glyph:search', async (_e, cps, onlyIds) => {
    cps = [].concat(cps).filter(n => Number.isInteger(n) && n >= 0 && n <= 0x10ffff).slice(0, 64);
    if (!cps.length) return [];
    const res = [];
    const seen = new Map();
    const list = isStrArray(onlyIds, 100000) ? onlyIds.map(i => fontIndex.get(i)).filter(Boolean) : [...fontIndex.values()];
    let n = 0;
    for (const f of list) {
      n++;
      if (n % 40 === 0) { send('progress', { label: M('Glifler aranıyor'), done: n, total: list.length }); await new Promise(r => setImmediate(r)); }
      const file = f.source === 'local' ? f.path : (google.isDownloaded(f.family, f.variant) ? google.fileFor(f.family, f.variant) : null);
      if (!file) continue;
      const key = file + '#' + (f.index || 0);
      if (!seen.has(key)) seen.set(key, scanner.hasChars(file, f.index || 0, cps));
      if (seen.get(key)) res.push(f.id);
    }
    send('progress', null);
    return res;
  });

  handle('export:fonts', async (_e, ids, name) => {
    if (!isStrArray(ids, 50000)) return null;
    const r = await dialog.showOpenDialog(win, { title: M('Dışa aktarılacak klasörü seç'), properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled) return null;
    const safeName = sanitize.cleanStr(typeof name === 'string' ? name : '', 100).replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '') || 'Swashly';
    const dir = path.join(r.filePaths[0], safeName);
    fs.mkdirSync(dir, { recursive: true });
    let count = 0;
    for (const id of ids) {
      const f = fontIndex.get(id);
      if (!f) continue;
      try {
        const file = await fileForFont(f);
        const target = path.join(dir, path.basename(file));
        if (!fs.existsSync(target)) { fs.copyFileSync(file, target); count++; }
      } catch { /* */ }
      send('progress', { label: M('Dışa aktarılıyor'), done: count, total: ids.length });
    }
    send('progress', null);
    shell.openPath(dir);
    return { dir, count };
  });

  handle('export:pair-image', (_e, action, data) => exportImage(action, data, () => {
    // Denemeler kayıt penceresi açmaz, gerçek panoya yazmaz.
    if (TEST) return {
      canceled: TEST.pairImage === 'cancel',
      filePath: path.join(userDir, TEST.pairImage === 'error' ? 'missing' : '', 'pair-test.png')
    };
    return dialog.showSaveDialog(win, {
      title: M('PNG kaydet'), defaultPath: 'Swashly.png', filters: [{ name: 'PNG', extensions: ['png'] }]
    });
  }, async items => {
    if (!TEST) return clipboard.write(items);
    const blob = await items[0].getType('image/png');
    await fs.promises.writeFile(path.join(userDir, 'pair-clipboard.png'), new Uint8Array(await blob.arrayBuffer()));
  }));

  handle('export:css', async (_e, css, name) => {
    if (typeof css !== 'string' || css.length > 10 * 1024 * 1024) return null;
    const base = sanitize.cleanStr(typeof name === 'string' ? name : '', 100).replace(/[\\/:*?"<>|]/g, '_') || 'fonts';
    const r = await dialog.showSaveDialog(win, { title: M('CSS kaydet'), defaultPath: base + '.css', filters: [{ name: 'CSS', extensions: ['css'] }] });
    if (r.canceled) return null;
    fs.writeFileSync(r.filePath, css);
    return r.filePath;
  });

  handle('auto:file', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: M('Belgedeki fontları etkinleştir'), properties: ['openFile', 'multiSelections'],
      filters: [{ name: M('Tasarım belgeleri'), extensions: [...DOC_EXT].map(e => e.slice(1)) }, { name: M('Tümü'), extensions: ['*'] }]
    });
    if (r.canceled) return null;
    const ids = [];
    for (const f of r.filePaths) { try { ids.push(...await autoActivateFile(f)); } catch (e) { logError('auto', e); } }
    return { ids, active: store.get('active'), recent: store.get('recent') };
  });

  handle('auto:paths', async (_e, paths) => {
    const ids = [];
    if (!isStrArray(paths, 500)) return { ids, active: store.get('active'), recent: store.get('recent') };
    for (const f of paths) {
      try { if (path.isAbsolute(f) && fs.statSync(f).isFile()) ids.push(...await autoActivateFile(f)); } catch (e) { logError('auto', e); }
    }
    return { ids, active: store.get('active'), recent: store.get('recent') };
  });

  // Yalnızca kitaplıktaki bir klasörü ya da onun bir alt klasörünü Gezgin'de açar; dosya
  // (ör. .exe/.cmd) asla çalıştırılmaz. Testte açmak yerine günlüğe yazılır.
  handle('shell:openPath', (_e, p) => {
    if (typeof p !== 'string' || !path.isAbsolute(p)) return;
    const known = store.get('folders').some(f => samePath(f.path, p) || within(f.path, p));
    try {
      if (!known || !fs.statSync(p).isDirectory()) return;
      if (TEST) console.log('[test] open-path', path.resolve(p)); else shell.openPath(p);
    } catch { /* */ }
  });

  handle('pick:folder', async (_e, title) => {
    const r = await dialog.showOpenDialog(win, { title: sanitize.cleanStr(String(title || ''), 100) || M('Klasör seç'), properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled) return null;
    pickedFolders.add(r.filePaths[0]);
    return r.filePaths[0];
  });

  handle('sync:now', async () => {
    try { await syncImport(); syncExport(); } catch (e) { logError('sync', e); return { error: e.message }; }
    return snapshot();
  });
  handle('sync:export', () => { try { return syncExport(); } catch (e) { logError('sync', e); return false; } });

  handle('shell:show', (_e, id) => {
    const f = typeof id === 'string' && fontIndex.get(id);
    if (!f) return;
    if (f.path) shell.showItemInFolder(f.path);
    else if (f.source === 'google') {
      const file = google.fileFor(f.family, f.variant);
      if (fs.existsSync(file)) shell.showItemInFolder(file);
      else shell.openExternal('https://fonts.google.com/specimen/' + encodeURIComponent(f.family).replace(/%20/g, '+'));
    }
  });
  handle('shell:open', (_e, url) => openExternalSafe(url));

  handle('update:status', () => ({ ...updateState, supported: updatesSupported(), portable: PORTABLE, store: STORE }));
  handle('update:check', () => checkForUpdates(true));
  handle('update:download', async () => {
    if (PORTABLE || updateState.state !== 'available') return false;
    updateManual = true; // kullanıcı istedi: indirme hatası mutlaka gösterilir
    setUpdate({ state: 'downloading', version: updateState.version, percent: 0 });
    try { await getUpdater().downloadUpdate(); return true; } catch (e) {
      if (updateState.state !== 'error') setUpdate({ state: 'error', during: 'download', version: updateState.version, message: String(e.message || e).slice(0, 300) });
      return false;
    }
  });
  handle('update:install', () => {
    if (updateState.state !== 'downloaded') return false;
    store.flush();
    quitting = true; // tepsiye gizlenmek yerine gerçekten kapansın
    installingUpdate = true; // kurulum hemen başlasın; fontlar yeni sürüm açılınca yeniden yüklenir
    setImmediate(() => getUpdater().quitAndInstall(true, true)); // sessiz kur, ardından uygulamayı aç
    return true;
  });
  handle('update:releases', () => openExternalSafe(RELEASES_URL));
  handle('startup:status', () => startupStatus());
  handle('startup:set', (_e, on) => setStartup(on));
  // Görsel denemesinde olduğu gibi test metni de yalnızca geçici profilde kalır.
  handle('clipboard:write', async (_e, text) => {
    if (typeof text !== 'string' || text.length > 10 * 1024 * 1024) return false;
    if (TEST) await fs.promises.writeFile(path.join(userDir, 'test-clipboard.txt'), text);
    else await clipboard.writeText(text);
    return true;
  });

  ipcMain.on('win', (e, cmd) => {
    if (!win || !trusted(e)) return;
    if (cmd === 'min') win.minimize();
    else if (cmd === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
    else if (cmd === 'close') win.close();
    else if (cmd === 'devtools' && !app.isPackaged) win.webContents.toggleDevTools();
  });
  // Ön yükleme betiği dili açılışta eşzamanlı ister; sayfa ilk çizimden önce doğru dilde olur.
  ipcMain.on('lang', e => { e.returnValue = LANG(); });
}

// ---------- Windows açılınca başlat ----------
// Kayıt HKCU\...\Run altına "Swashly" adıyla yazılır; Windows açılınca uygulama --hidden ile
// tepside (tepsi kapalıysa simge durumunda) başlar. Store sürümünde paket bu kaydı yazamaz.
const LOGIN_NAME = 'Swashly';
const HIDDEN_ARG = '--hidden';
const LAUNCHED_HIDDEN = process.argv.includes(HIDDEN_ARG);
const loginItemPath = () => process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
// Testte Windows kaydına dokunulmaz: ayar bellekte tutulur ve günlüğe yazılır.
const loginItem = TEST ? (() => {
  let saved = null;
  return {
    set(o) { saved = o.openAtLogin ? o : null; console.log('[test] login-item', JSON.stringify(o)); },
    get() { return { launchItems: saved ? [{ name: saved.name, path: saved.path, args: saved.args, enabled: true }] : [] }; }
  };
})() : { set: o => app.setLoginItemSettings(o), get: o => app.getLoginItemSettings(o) };

function startupStatus() {
  // Geliştirme sürümü (electron.exe) kayda yazılmaz: Windows açılınca boş bir Electron başlardı.
  if (STORE || !(app.isPackaged || TEST)) return { supported: false, enabled: false };
  let enabled = false;
  // Görev Yöneticisi'nde kapatılan kayıt "enabled: false" gelir ve kapalı görünür.
  try { enabled = loginItem.get({ path: loginItemPath(), args: [HIDDEN_ARG] }).launchItems.some(i => i.name === LOGIN_NAME && i.enabled); } catch (e) { logError('startup', e); }
  return { supported: true, enabled };
}

function setStartup(on) {
  if (typeof on !== 'boolean' || !startupStatus().supported) return startupStatus();
  try { loginItem.set({ openAtLogin: on, path: loginItemPath(), args: [HIDDEN_ARG], name: LOGIN_NAME }); } catch (e) { logError('startup', e); }
  return startupStatus();
}

// ---------- Sistem tepsisi ----------
// Ayar açıkken pencereyi kapatmak uygulamayı tepsiye gizler; izleme klasörü çalışmaya devam
// eder. Tepsi menüsündeki Çıkış, uygulamayı tamamen kapatır.
let tray = null;
let quitting = false;
// Çıkışta fontları kapatma: Windows kapanırken ve güncelleme kurulurken yapılmaz.
let sessionEnding = false;
let installingUpdate = false;
let deactivatedOnQuit = false;

function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function trayMenu() {
  return Menu.buildFromTemplate([
    { label: M('Swashly’yi aç'), click: showWindow },
    { label: M('Tüm etkin fontları devre dışı bırak'), enabled: store.get('active').length > 0, click: async () => {
      try { const r = await setActive(store.get('active'), false); send('active-sync', { active: r.active, recent: r.recent }); } catch (e) { logError('tray', e); }
    } },
    { type: 'separator' },
    { label: M('Çıkış'), click: () => { quitting = true; app.quit(); } }
  ]);
}

function updateTray() {
  const want = store.get('settings').tray !== false && !(TEST && TEST.noTray);
  if (want && !tray) {
    try {
      const icon = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'icon.png')).resize({ width: 32, height: 32 });
      tray = new Tray(icon);
      tray.setToolTip('Swashly');
      tray.on('click', showWindow);
      tray.on('right-click', () => tray.popUpContextMenu(trayMenu()));
    } catch (e) { logError('tray', e); tray = null; }
  } else if (!want && tray) {
    tray.destroy();
    tray = null;
  }
}

// Pencere ilk kez gösterilmeden tepsiye kapatıldıysa açılıştaki "göster" onu yeniden açmaz.
let closedToTray = false;
function hideToTray(e) {
  if (quitting || !tray || store.get('settings').tray === false) return;
  e.preventDefault();
  win.hide();
  closedToTray = true;
  const st = store.get('settings');
  if (!st.trayHintShown) {
    store.set('settings', { ...st, trayHintShown: true });
    if (!TEST) try { tray.displayBalloon({ iconType: 'info', title: M('Swashly arka planda çalışıyor'), content: M('Etkin fontlar ve izleme klasörü açık kalır. Tamamen kapatmak için tepsi simgesine sağ tıklayıp Çıkış’ı seçin.') }); } catch { /* */ }
  }
}

function openExternalSafe(url) {
  try {
    const u = new URL(String(url));
    if (u.protocol === 'https:') shell.openExternal(u.href);
  } catch { /* geçersiz adres */ }
}

function fontUrl(file) {
  return 'fontfile://local/?p=' + encodeURIComponent(file);
}

// Pencerenin ilk boyanan rengi temaya uysun: açık temada açılışta koyu bir kare görünmesin.
function windowBackground(theme) {
  if (theme === 'light') return '#ece7dc';
  if (theme === 'paper') return '#efe9db';
  if (theme === 'system') return nativeTheme.shouldUseDarkColors ? '#141414' : '#ece7dc';
  return '#141414';
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 560,
    frame: false, backgroundColor: windowBackground(store.get('settings').theme), show: false,
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false
    }
  });
  const wc = win.webContents;
  // Uygulama sayfası dışında hiçbir yere gidilmez (sürüklenen bağlantılar, yönlendirmeler).
  const isIndex = url => { try { return path.resolve(fileURLToPath(url.split('#')[0])) === path.resolve(INDEX_FILE); } catch { return false; } };
  wc.on('will-navigate', (e, url) => { if (!isIndex(url)) e.preventDefault(); });
  wc.on('will-redirect', (e, url) => { if (!isIndex(url)) e.preventDefault(); });
  wc.on('will-attach-webview', e => e.preventDefault());
  wc.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
  wc.on('render-process-gone', (_e, d) => logError('renderer', d.reason));

  win.loadFile(INDEX_FILE);
  win.once('ready-to-show', () => {
    if (!LAUNCHED_HIDDEN) return closedToTray ? undefined : win.show();
    // Windows açılışında: tepsi simgesi varsa pencere hiç gösterilmez, yoksa simge durumunda açılır.
    if (tray) return;
    if (!win.isVisible()) win.showInactive();
    win.minimize();
  });
  win.on('maximize', () => send('maximized', true));
  win.on('unmaximize', () => send('maximized', false));
  win.on('close', hideToTray);
  // Windows kapanırken veya oturum kapanırken tepsiye gizlenme: kapanmayı engellememeli.
  win.on('query-session-end', () => { quitting = true; sessionEnding = true; });
  win.on('session-end', () => { quitting = true; sessionEnding = true; });
  if (TEST) runTest();
}

async function runTest() {
  win.webContents.on('console-message', e => console.log('[console]', e.level, e.message));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await new Promise(r => win.webContents.once('did-finish-load', r));
  // Her adımın sonucu "[step N] <json>" satırı olarak yazılır; test/run.js bunları okur.
  const steps = TEST.steps || [];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.themeSource) nativeTheme.themeSource = step.themeSource;
    for (const o of step.fs || []) {
      try {
        if (o.op === 'copy') fs.copyFileSync(o.from, o.to);
        else if (o.op === 'rename') fs.renameSync(o.from, o.to);
        else if (o.op === 'remove') {
          // Dosyası silinen font Windows'tan artık kaldırılamaz: test fontu oturumda kalmasın.
          for (const f of activation.loadedFiles()) if (samePath(f, o.from) || within(o.from, f)) await activation.deactivate(f);
          fs.rmSync(o.from, { recursive: true, force: true });
        }
      } catch (e) { console.log('[test] fs-error', o.op, e.message); }
    }
    if (step.wait) await wait(step.wait);
    if (step.js) {
      let out;
      try { const r = await win.webContents.executeJavaScript(step.js); out = r === undefined ? null : r; }
      catch (err) { out = { __error: err.message }; }
      console.log(`[step ${i}]`, JSON.stringify(out));
    }
    if (step.shot) { const img = await win.webContents.capturePage(); fs.writeFileSync(step.shot, img.toPNG()); console.log('[shot]', step.shot); }
  }
  if (TEST.simulateSessionEnd) win.emit('session-end');
  if (TEST.reportWindow) {
    const bg = win.getBackgroundColor().toLowerCase().replace(/^#ff([0-9a-f]{6})$/, '#$1');
    console.log('[test] window', JSON.stringify({ visible: win.isVisible(), minimized: win.isMinimized(), tray: !!tray, bg }));
  }
  if (!TEST.keepOpen) app.quit();
}

// Windows açılışında ikinci kez başlatılırsa (--hidden) açık pencereyi öne getirme.
app.on('second-instance', (_e, argv) => { if (!argv.includes(HIDDEN_ARG)) showWindow(); });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  protocol.handle('fontfile', req => {
    let resolved;
    try { resolved = path.resolve(new URL(req.url).searchParams.get('p') || ''); } catch { return new Response('bad request', { status: 400 }); }
    const ok = FONT_EXT.has(path.extname(resolved).toLowerCase()) && (allowedFiles.has(resolved) || within(google.cacheDir, resolved));
    if (!ok) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(resolved).toString());
  });
  registerIpc();
  if (TEST && TEST.themeSource) nativeTheme.themeSource = TEST.themeSource;
  createWindow();
  updateTray();
});

// Çıkınca fontları kapat: bu oturumda yüklenen dosyalar Windows'tan kaldırılır. Kayıtlı etkin
// listesi değişmez; bir sonraki açılışta yeniden yüklenir. Süre sınırı aşılırsa yine çıkılır.
const sleep = ms => new Promise(r => setTimeout(r, ms));
function deactivateAllOnQuit(deadlineMs) {
  const end = Date.now() + deadlineMs;
  const work = exclusive(async () => {
    const files = activation.loadedFiles();
    const show = win && !win.isDestroyed() && win.isVisible();
    let done = 0;
    for (const file of files) {
      if (Date.now() >= end) break;
      if (TEST && TEST.deactivateDelay) await sleep(TEST.deactivateDelay);
      try { await activation.deactivate(file); done++; } catch (e) { logError('quit', e); }
      if (show) send('progress', { label: M('Fontlar kapatılıyor'), done, total: files.length });
    }
    await Promise.race([activation.flushBroadcast(), sleep(2000)]);
    if (done < files.length) logError('quit', new Error(`süre doldu: ${files.length - done} font yüklü kaldı`));
    return done;
  });
  // Sırada uzun bir iş varsa (tarama, açılışta yükleme) çıkış süre sınırını aşmasın.
  return Promise.race([work, sleep(deadlineMs + 3000).then(() => -1)]);
}

app.on('before-quit', e => {
  quitting = true;
  store.flush();
  if (deactivatedOnQuit || sessionEnding || installingUpdate) return;
  if (!store.get('settings').deactivateOnQuit || !activation.loadedFiles().length) return;
  deactivatedOnQuit = true;
  e.preventDefault();
  deactivateAllOnQuit((TEST && TEST.quitDeadline) || 10000)
    .catch(err => { logError('quit', err); return -1; })
    .then(n => { if (TEST) console.log('[test] quit-deactivated', n); app.quit(); });
});
app.on('window-all-closed', () => app.quit());
