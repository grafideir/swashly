const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { Store } = require('./src/store');
const { Google } = require('./src/google');
const scanner = require('./src/scanner');
const activation = require('./src/activation');

protocol.registerSchemesAsPrivileged([{
  scheme: 'fontfile',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
}]);

// Test kancası: ayrı veri klasörü ve betikli ekran görüntüleri
const TEST = process.env.GFL_TEST ? JSON.parse(process.env.GFL_TEST) : null;
if (TEST && TEST.userData) app.setPath('userData', TEST.userData);

if (!TEST && !app.requestSingleInstanceLock()) app.quit();

const userDir = app.getPath('userData');
const store = new Store(path.join(userDir, 'library.json'), {
  folders: [],          // [{id, path}]
  active: [],           // font id'leri
  favorites: [],
  recent: [],           // [{id, t}]
  collections: [],      // [{id, name, fonts: [], open}]
  tags: {},             // { family-key: [tag] }
  providers: { google: true },
  settings: {
    theme: 'dark', previewText: 'The quick brown fox jumps over the lazy dog.', size: 42,
    view: 'list', align: 'left', invert: false, color: '', bg: '', sort: 'az',
    sidebar: true, syncFolder: '', watchFolder: '', autoActivate: true, sectionsClosed: {}
  }
});
const scanCachePath = path.join(userDir, 'scan-cache.json');
let scanCache = {};
try { scanCache = JSON.parse(fs.readFileSync(scanCachePath, 'utf8')); } catch { /* */ }
const saveScanCache = () => fs.writeFile(scanCachePath, JSON.stringify(scanCache), () => {});

const google = new Google(userDir);
let win = null;
let localFonts = [];   // tüm yerel yüzler
let googleFonts = [];
const fontIndex = new Map();
const allowedFiles = new Set();

function reindex() {
  fontIndex.clear();
  allowedFiles.clear();
  for (const f of googleFonts) fontIndex.set(f.id, f);
  for (const f of localFonts) { fontIndex.set(f.id, f); allowedFiles.add(path.resolve(f.path)); }
}

const send = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); };

// ---------- Aktivasyon ----------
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

async function setActive(ids, on) {
  const active = new Set(store.get('active'));
  const errors = [];
  let done = 0;
  for (const id of ids) {
    const f = fontIndex.get(id);
    if (!f) continue;
    try {
      if (on) {
        const file = await fileForFont(f);
        if (file && activation.activate(file)) active.add(id);
        else errors.push(f.fullName);
      } else {
        // Aynı dosyayı paylaşan diğer aktif yüzler varsa (TTC) dosyayı bırakma.
        active.delete(id);
        const file = await fileForFont(f, false);
        if (file) {
          const shared = f.source === 'local' && [...active].some(a => fontIndex.get(a)?.path === f.path);
          if (!shared) activation.deactivate(file);
        }
      }
    } catch (e) { errors.push(f.fullName + ': ' + e.message); }
    done++;
    if (ids.length > 3 && done % 3 === 0) send('progress', { label: on ? 'Etkinleştiriliyor' : 'Devre dışı', done, total: ids.length });
  }
  send('progress', null);
  store.set('active', [...active]);
  if (on) {
    const now = Date.now();
    const recent = store.get('recent').filter(r => !ids.includes(r.id));
    store.set('recent', [...ids.map(id => ({ id, t: now })), ...recent].slice(0, 100));
  }
  return { active: store.get('active'), recent: store.get('recent'), errors };
}

async function restoreActive() {
  const keep = [];
  for (const id of store.get('active')) {
    const f = fontIndex.get(id);
    if (!f) { keep.push(id); continue; } // klasör geçici olarak yoksa koru
    try {
      const file = await fileForFont(f, false);
      if (file && fs.existsSync(file) && activation.activate(file)) keep.push(id);
    } catch { /* */ }
  }
  store.set('active', keep);
}

// ---------- Tarama ----------
async function scanAll() {
  const all = [];
  for (const folder of store.get('folders')) {
    send('progress', { label: 'Taranıyor: ' + path.basename(folder.path), done: 0, total: 1 });
    const fonts = await scanner.scanFolder(folder, scanCache, (d, t) =>
      send('progress', { label: 'Taranıyor: ' + path.basename(folder.path), done: d, total: t }));
    all.push(...fonts);
  }
  send('progress', null);
  localFonts = all;
  saveScanCache();
  reindex();
}

async function addFolder(p) {
  const folders = store.get('folders');
  const norm = path.resolve(p);
  if (folders.some(f => path.resolve(f.path) === norm)) return false;
  folders.push({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), path: norm });
  store.set('folders', folders);
  return true;
}

function snapshot() {
  return {
    fonts: [...googleFonts, ...localFonts],
    state: store.data,
    activationAvailable: activation.isAvailable(),
    downloaded: googleFonts.filter(f => google.isDownloaded(f.family, f.variant)).map(f => f.id)
  };
}

// ---------- Otomatik aktivasyon ----------
function compact(s) { return (s || '').replace(/[\s_]/g, '').toLowerCase(); }

function matchDocumentText(text) {
  const ps = new Map();      // postscript benzeri ad -> id
  const fam = new Map();     // aile adı -> ids
  for (const f of fontIndex.values()) {
    const keys = [f.psName, f.family.replace(/\s/g, '') + '-' + f.style.replace(/\s/g, '')];
    if (f.style === 'Regular') keys.push(f.family.replace(/\s/g, ''));
    for (const k of keys) if (k && k.length >= 4) ps.set(k.toLowerCase(), f.id);
    const fk = compact(f.family);
    if (!fam.has(fk)) fam.set(fk, []);
    fam.get(fk).push(f);
  }
  const found = new Set();
  const tokenRe = /[A-Za-z][A-Za-z0-9]{2,40}(?:-[A-Za-z0-9]{2,30})?/g;
  let m;
  while ((m = tokenRe.exec(text))) {
    const id = ps.get(m[0].toLowerCase());
    if (id) found.add(id);
  }
  const ffRe = /font-family\s*[:=]\s*["']?([^;"'>\n]+)/gi;
  while ((m = ffRe.exec(text))) {
    for (const name of m[1].split(',')) {
      const list = fam.get(compact(name.replace(/["']/g, '')));
      if (list) {
        const regular = list.find(f => f.style === 'Regular') || list[0];
        found.add(regular.id);
      }
    }
  }
  return [...found];
}

function readDocument(file) {
  const buf = fs.readFileSync(file);
  const latin = buf.toString('latin1');
  // UTF-16 metinleri (ör. PSD) yakalamak için sıfır baytları çıkar.
  const stripped = Buffer.from(buf.filter(b => b !== 0)).toString('latin1');
  return latin + '\n' + stripped;
}

async function autoActivateFile(file) {
  const ids = matchDocumentText(readDocument(file)).filter(id => !store.get('active').includes(id));
  if (ids.length) await setActive(ids, true);
  return ids;
}

let watcher = null;
const DOC_EXT = new Set(['.psd', '.psb', '.ai', '.pdf', '.eps', '.svg', '.html', '.htm', '.css', '.idml', '.indd', '.sketch', '.txt', '.json', '.xml']);
function setupWatcher() {
  if (watcher) { watcher.close(); watcher = null; }
  const dir = store.get('settings').watchFolder;
  if (!dir || !fs.existsSync(dir)) return;
  const pending = new Map();
  watcher = fs.watch(dir, { recursive: true }, (_ev, name) => {
    if (!name || !DOC_EXT.has(path.extname(name).toLowerCase())) return;
    const full = path.join(dir, name);
    clearTimeout(pending.get(full));
    pending.set(full, setTimeout(async () => {
      pending.delete(full);
      try {
        if (!fs.existsSync(full)) return;
        const ids = await autoActivateFile(full);
        if (ids.length) send('auto-activated', { file: path.basename(full), ids, active: store.get('active'), recent: store.get('recent') });
      } catch { /* */ }
    }, 800));
  });
}

// ---------- Senkronizasyon ----------
function portableKey(f) {
  return f.source === 'google' ? f.id : 'p:' + (f.psName || f.fullName);
}

function syncExport() {
  const dir = store.get('settings').syncFolder;
  if (!dir) return false;
  const fontsDir = path.join(dir, 'fonts');
  fs.mkdirSync(fontsDir, { recursive: true });
  const toKey = id => { const f = fontIndex.get(id); return f ? portableKey(f) : null; };
  const collections = store.get('collections').map(c => ({ name: c.name, fonts: c.fonts.map(toKey).filter(Boolean) }));
  for (const c of store.get('collections')) {
    for (const id of c.fonts) {
      const f = fontIndex.get(id);
      if (f && f.source === 'local' && !path.resolve(f.path).startsWith(path.resolve(fontsDir))) {
        const target = path.join(fontsDir, path.basename(f.path));
        if (!fs.existsSync(target)) { try { fs.copyFileSync(f.path, target); } catch { /* */ } }
      }
    }
  }
  const data = {
    version: 1, updated: Date.now(), collections,
    favorites: store.get('favorites').map(toKey).filter(Boolean),
    tags: store.get('tags')
  };
  fs.writeFileSync(path.join(dir, 'grafideir-sync.json'), JSON.stringify(data, null, 1));
  return true;
}

async function syncImport() {
  const dir = store.get('settings').syncFolder;
  if (!dir) return false;
  const file = path.join(dir, 'grafideir-sync.json');
  if (!fs.existsSync(file)) return false;
  const fontsDir = path.join(dir, 'fonts');
  if (fs.existsSync(fontsDir) && await addFolder(fontsDir)) await scanAll();
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const byKey = new Map();
  for (const f of fontIndex.values()) if (!byKey.has(portableKey(f))) byKey.set(portableKey(f), f.id);
  const cols = store.get('collections');
  for (const c of data.collections || []) {
    let target = cols.find(x => x.name === c.name);
    if (!target) { target = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: c.name, fonts: [] }; cols.push(target); }
    const set = new Set(target.fonts);
    for (const k of c.fonts) { const id = byKey.get(k); if (id) set.add(id); }
    target.fonts = [...set];
  }
  store.set('collections', cols);
  const fav = new Set(store.get('favorites'));
  for (const k of data.favorites || []) { const id = byKey.get(k); if (id) fav.add(id); }
  store.set('favorites', [...fav]);
  store.set('tags', Object.assign({}, data.tags || {}, store.get('tags')));
  return true;
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.handle('init', async () => {
    googleFonts = store.get('providers').google !== false ? await google.loadCatalog() : [];
    await scanAll();
    await restoreActive();
    try { await syncImport(); } catch { /* */ }
    setupWatcher();
    return snapshot();
  });

  ipcMain.handle('provider:toggle', async (_e, name, on) => {
    const p = store.get('providers'); p[name] = on; store.set('providers', p);
    googleFonts = on ? await google.loadCatalog() : [];
    reindex();
    return snapshot();
  });
  ipcMain.handle('provider:refresh', async () => {
    googleFonts = await google.loadCatalog(true); reindex(); return snapshot();
  });

  ipcMain.handle('folder:add', async (_e, given) => {
    let paths = given;
    if (!paths) {
      const r = await dialog.showOpenDialog(win, { title: 'Font klasörü ekle', properties: ['openDirectory', 'multiSelections'] });
      if (r.canceled) return null;
      paths = r.filePaths;
    }
    let added = false;
    for (const p of paths) {
      const stat = fs.existsSync(p) && fs.statSync(p);
      if (!stat) continue;
      added = (await addFolder(stat.isDirectory() ? p : path.dirname(p))) || added;
    }
    if (added) await scanAll();
    return snapshot();
  });
  ipcMain.handle('folder:remove', async (_e, id) => {
    const folder = store.get('folders').find(f => f.id === id);
    if (folder) {
      const ids = localFonts.filter(f => f.folderId === id).map(f => f.id).filter(x => store.get('active').includes(x));
      if (ids.length) await setActive(ids, false);
    }
    store.set('folders', store.get('folders').filter(f => f.id !== id));
    await scanAll();
    return snapshot();
  });
  ipcMain.handle('folder:rescan', async () => { await scanAll(); return snapshot(); });

  ipcMain.handle('activate', (_e, ids, on) => setActive(ids, on));
  ipcMain.handle('store:set', (_e, key, value) => {
    store.set(key, value);
    if (key === 'settings') setupWatcher();
    return true;
  });

  ipcMain.handle('font:details', async (_e, id) => {
    const f = fontIndex.get(id);
    if (!f) return null;
    const file = await fileForFont(f);
    const d = scanner.details(file, f.index || 0);
    return { ...d, file, url: fontUrl(file) };
  });
  ipcMain.handle('font:url', async (_e, id) => {
    const f = fontIndex.get(id);
    if (!f) return null;
    return fontUrl(await fileForFont(f));
  });

  ipcMain.handle('glyph:search', async (_e, cps, onlyIds) => {
    cps = [].concat(cps);
    const res = [];
    const seen = new Map();
    const list = onlyIds ? onlyIds.map(i => fontIndex.get(i)).filter(Boolean) : [...fontIndex.values()];
    let n = 0;
    for (const f of list) {
      n++;
      if (n % 40 === 0) { send('progress', { label: 'Glifler aranıyor', done: n, total: list.length }); await new Promise(r => setImmediate(r)); }
      let file = f.source === 'local' ? f.path : (google.isDownloaded(f.family, f.variant) ? google.fileFor(f.family, f.variant) : null);
      if (!file) continue;
      const key = file + '#' + (f.index || 0);
      if (!seen.has(key)) seen.set(key, scanner.hasChars(file, f.index || 0, cps));
      if (seen.get(key)) res.push(f.id);
    }
    send('progress', null);
    return res;
  });

  ipcMain.handle('export:fonts', async (_e, ids, name) => {
    const r = await dialog.showOpenDialog(win, { title: 'Dışa aktarılacak klasörü seç', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled) return null;
    const dir = path.join(r.filePaths[0], (name || 'GrafideirFontLibrary').replace(/[\\/:*?"<>|]/g, '_'));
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
      send('progress', { label: 'Dışa aktarılıyor', done: count, total: ids.length });
    }
    send('progress', null);
    shell.openPath(dir);
    return { dir, count };
  });

  ipcMain.handle('export:css', async (_e, css, name) => {
    const r = await dialog.showSaveDialog(win, { title: 'CSS kaydet', defaultPath: (name || 'fonts') + '.css', filters: [{ name: 'CSS', extensions: ['css'] }] });
    if (r.canceled) return null;
    fs.writeFileSync(r.filePath, css);
    return r.filePath;
  });

  ipcMain.handle('auto:file', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Belgedeki fontları etkinleştir', properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Tasarım belgeleri', extensions: [...DOC_EXT].map(e => e.slice(1)) }, { name: 'Tümü', extensions: ['*'] }]
    });
    if (r.canceled) return null;
    const ids = [];
    for (const f of r.filePaths) ids.push(...await autoActivateFile(f));
    return { ids, active: store.get('active'), recent: store.get('recent') };
  });

  ipcMain.handle('auto:paths', async (_e, paths) => {
    const ids = [];
    for (const f of paths) { try { if (fs.statSync(f).isFile()) ids.push(...await autoActivateFile(f)); } catch { /* */ } }
    return { ids, active: store.get('active'), recent: store.get('recent') };
  });

  ipcMain.handle('shell:openPath', (_e, p) => {
    if (store.get('folders').some(f => path.resolve(f.path) === path.resolve(p))) shell.openPath(p);
  });

  ipcMain.handle('pick:folder', async (_e, title) => {
    const r = await dialog.showOpenDialog(win, { title, properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });

  ipcMain.handle('sync:now', async () => {
    try { await syncImport(); syncExport(); } catch (e) { return { error: e.message }; }
    return snapshot();
  });
  ipcMain.handle('sync:export', () => { try { return syncExport(); } catch { return false; } });

  ipcMain.handle('shell:show', (_e, id) => {
    const f = fontIndex.get(id);
    if (f && f.path) shell.showItemInFolder(f.path);
    else if (f && f.source === 'google') {
      const file = google.fileFor(f.family, f.variant);
      if (fs.existsSync(file)) shell.showItemInFolder(file);
      else shell.openExternal('https://fonts.google.com/specimen/' + f.family.replace(/ /g, '+'));
    }
  });
  ipcMain.handle('shell:open', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

  ipcMain.on('win', (_e, cmd) => {
    if (!win) return;
    if (cmd === 'min') win.minimize();
    else if (cmd === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
    else if (cmd === 'close') win.close();
    else if (cmd === 'devtools') win.webContents.toggleDevTools();
  });
}

function fontUrl(file) {
  return 'fontfile://local/?p=' + encodeURIComponent(file);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 560,
    frame: false, backgroundColor: '#141414', show: false,
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('maximize', () => send('maximized', true));
  win.on('unmaximize', () => send('maximized', false));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  if (TEST) runTest();
}

async function runTest() {
  win.webContents.on('console-message', (e, level, message) => {
    console.log('[console]', e.level ?? level, e.message ?? message);
  });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await new Promise(r => win.webContents.once('did-finish-load', r));
  for (const step of TEST.steps || []) {
    if (step.wait) await wait(step.wait);
    if (step.js) {
      try { const r = await win.webContents.executeJavaScript(step.js); if (r !== undefined) console.log('[js]', JSON.stringify(r)); }
      catch (err) { console.log('[js-error]', err.message); }
    }
    if (step.shot) { const img = await win.webContents.capturePage(); fs.writeFileSync(step.shot, img.toPNG()); console.log('[shot]', step.shot); }
  }
  if (!TEST.keepOpen) app.quit();
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('fontfile', req => {
    const p = new URL(req.url).searchParams.get('p') || '';
    const resolved = path.resolve(p);
    if (!allowedFiles.has(resolved) && !resolved.startsWith(path.resolve(google.cacheDir))) {
      return new Response('forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(resolved).toString());
  });
  registerIpc();
  createWindow();
});

app.on('before-quit', () => { store.flush(); });
app.on('window-all-closed', () => app.quit());
