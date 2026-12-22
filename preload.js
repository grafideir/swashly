const { contextBridge, ipcRenderer, webUtils } = require('electron');

const invoke = (ch, ...a) => ipcRenderer.invoke(ch, ...a);

// Arayüz dili ilk çizimden önce bilinmeli: bir kez, eşzamanlı alınır.
let lang = 'tr';
try { lang = ipcRenderer.sendSync('lang') === 'en' ? 'en' : 'tr'; } catch { /* */ }

contextBridge.exposeInMainWorld('api', {
  lang,
  init: () => invoke('init'),
  fillMetrics: () => invoke('font:measure'),
  imageLayouts: (action, data) => invoke('image-layouts', action, data),
  pairings: (action, data) => invoke('pairings', action, data),
  toggleProvider: (name, on) => invoke('provider:toggle', name, on),
  refreshProvider: () => invoke('provider:refresh'),
  addFolder: paths => invoke('folder:add', paths),
  removeFolder: id => invoke('folder:remove', id),
  rescan: () => invoke('folder:rescan'),
  setFolderAuto: (id, on) => invoke('folder:auto', id, on),
  activate: (ids, on) => invoke('activate', ids, on),
  set: (key, value) => invoke('store:set', key, value),
  details: id => invoke('font:details', id),
  fontUrl: id => invoke('font:url', id),
  glyphSearch: (cp, ids) => invoke('glyph:search', cp, ids),
  missingChars: (id, cps) => invoke('glyph:missing', id, cps),
  exportFonts: (ids, name) => invoke('export:fonts', ids, name),
  exportCss: (css, name) => invoke('export:css', css, name),
  exportPairImage: (action, data) => invoke('export:pair-image', action, data),
  autoFile: () => invoke('auto:file'),
  autoPaths: paths => invoke('auto:paths', paths),
  pathForFile: file => webUtils.getPathForFile(file),
  copyText: text => ipcRenderer.invoke('clipboard:write', text),
  openPath: p => invoke('shell:openPath', p),
  pickFolder: title => invoke('pick:folder', title),
  syncNow: () => invoke('sync:now'),
  syncExport: () => invoke('sync:export'),
  showInFolder: id => invoke('shell:show', id),
  openUrl: url => invoke('shell:open', url),
  updateStatus: () => invoke('update:status'),
  updateCheck: () => invoke('update:check'),
  updateDownload: () => invoke('update:download'),
  updateInstall: () => invoke('update:install'),
  openReleases: () => invoke('update:releases'),
  startupStatus: () => invoke('startup:status'),
  setStartup: on => invoke('startup:set', on),
  win: cmd => ipcRenderer.send('win', cmd),
  on: (ch, fn) => ipcRenderer.on(ch, (_e, ...a) => fn(...a))
});
