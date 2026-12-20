// Uygulamanın eski adından (GrafideirFontLibrary) kalan veri klasörünü yeni ada taşır.
// Ayarlar, kitaplık ve önbellek %APPDATA%\<ürün adı> altında durur; ad değişince Electron
// yeni, boş bir klasör kullanır. Bu adım eski klasörü bir kez yeni yerine taşır.
const fs = require('fs');
const path = require('path');

const LEGACY_NAME = 'GrafideirFontLibrary';
const MARKERS = ['library.json', 'google-meta.json'];

const hasData = dir => MARKERS.some(f => fs.existsSync(path.join(dir, f)));

// Sonuç: 'none' (taşınacak bir şey yok), 'renamed', 'copied' ya da 'failed'.
// Yeni klasörde zaten veri varsa hiçbir şeye dokunulmaz. Taşıma yapılamazsa
// (ör. eski sürüm hâlâ açık ve dosyalar kilitli) kopyalanır; eski klasör yerinde kalır.
function migrateUserData(oldDir, newDir) {
  if (!oldDir || !newDir || path.resolve(oldDir) === path.resolve(newDir)) return 'none';
  if (!fs.existsSync(oldDir) || !hasData(oldDir)) return 'none';
  if (fs.existsSync(newDir) && hasData(newDir)) return 'none';
  if (!fs.existsSync(newDir)) {
    try {
      fs.mkdirSync(path.dirname(newDir), { recursive: true });
      fs.renameSync(oldDir, newDir);
      return 'renamed';
    } catch { /* kopyalamayı dene */ }
  }
  try {
    fs.cpSync(oldDir, newDir, { recursive: true, force: false, errorOnExist: false });
    return 'copied';
  } catch {
    return 'failed';
  }
}

module.exports = { migrateUserData, LEGACY_NAME };
