// Uygulamanın eski adından (GrafideirFontLibrary) kalan veri klasörünü yeni ada taşır.
// Ayarlar, kitaplık ve önbellek %APPDATA%\<ürün adı> altında durur; ad değişince Electron
// yeni, boş bir klasör kullanır. Bu adım eski klasörü bir kez yeni yerine taşır.
const fs = require('fs');
const path = require('path');

const LEGACY_NAME = 'GrafideirFontLibrary';
const MARKERS = ['library.json', 'google-meta.json'];
// Kopyalanarak taşındıysa eski klasör sonraki açılışlarda silinmeyi dener.
const PENDING = 'eski-klasor-silinecek.txt';

const hasData = dir => MARKERS.some(f => fs.existsSync(path.join(dir, f)));
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Windows yeni yazılmış dosyaları kısa bir süre açık tutabilir (virüs tarayıcı, arama
// dizini); klasör o sırada taşınamaz. Birkaç kez, artan aralıklarla yeniden denenir.
function renameWithRetry(from, to, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try { fs.renameSync(from, to); return true; } catch { if (i < tries - 1) pause(250 * (i + 1)); }
  }
  return false;
}

function removeLegacy(oldDir, newDir) {
  try { fs.rmSync(oldDir, { recursive: true, force: true }); } catch { /* sonraki açılışta yeniden denenir */ }
  if (!fs.existsSync(oldDir)) { try { fs.rmSync(path.join(newDir, PENDING), { force: true }); } catch { /* */ } }
}

// Sonuç: 'none' (taşınacak bir şey yok), 'renamed', 'copied' ya da 'failed'.
// Yeni klasörde zaten veri varsa kitaplığa dokunulmaz. Taşıma yapılamazsa (ör. eski sürüm
// hâlâ açık ve dosyalar kilitli) kopyalanır; eski klasör, kilit kalkınca silinir.
function migrateUserData(oldDir, newDir) {
  if (!oldDir || !newDir || path.resolve(oldDir) === path.resolve(newDir)) return 'none';
  if (fs.existsSync(newDir) && hasData(newDir)) {
    if (fs.existsSync(path.join(newDir, PENDING)) && fs.existsSync(oldDir)) removeLegacy(oldDir, newDir);
    return 'none';
  }
  if (!fs.existsSync(oldDir) || !hasData(oldDir)) return 'none';
  // Yeni klasör varsa ama kitaplık yoksa içinde yalnızca önbellek vardır: taşımanın önünden kaldır.
  if (fs.existsSync(newDir)) { try { fs.rmSync(newDir, { recursive: true, force: true }); } catch { /* */ } }
  if (!fs.existsSync(newDir)) {
    try { fs.mkdirSync(path.dirname(newDir), { recursive: true }); } catch { /* */ }
    if (renameWithRetry(oldDir, newDir)) return 'renamed';
  }
  try {
    fs.cpSync(oldDir, newDir, { recursive: true, force: false, errorOnExist: false });
  } catch {
    return 'failed';
  }
  try { fs.writeFileSync(path.join(newDir, PENDING), oldDir); } catch { /* */ }
  removeLegacy(oldDir, newDir);
  return 'copied';
}

module.exports = { migrateUserData, LEGACY_NAME };
