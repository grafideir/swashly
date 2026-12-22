// Ana süreçteki metinlerin İngilizcesi. Anahtar Türkçe metnin kendisidir; Türkçe
// arayüzde metin olduğu gibi kullanılır. {ad} yer tutucuları değerlerle doldurulur.
const EN = {
  'Etkinleştiriliyor': 'Activating',
  'Devre dışı bırakılıyor': 'Deactivating',
  'Etkin fontlar yükleniyor': 'Loading active fonts',
  'Fontlar kapatılıyor': 'Turning fonts off',
  'Taranıyor: {name}': 'Scanning: {name}',
  'Swashly {from}{to} sürümüne güncellendi': 'Swashly updated {from}to {to}',
  'Ayar dosyası bozuk olduğu için sıfırlandı. Eski dosya yedeklendi: {file}': 'The settings file was damaged and has been reset. The old file was backed up as {file}',
  'Ayarlar kaydedilemedi: {msg}': 'Settings could not be saved: {msg}',
  'geçersiz sürüm bilgisi': 'invalid version information',
  'senkron dosyası çok büyük': 'the sync file is too large',
  'senkron dosyası tanınmadı': 'the sync file was not recognized',
  'geçersiz istek': 'invalid request',
  'Font klasörü ekle': 'Add font folder',
  'Glifler aranıyor': 'Searching glyphs',
  'Dışa aktarılacak klasörü seç': 'Choose a folder to export to',
  'Dışa aktarılıyor': 'Exporting',
  'CSS kaydet': 'Save CSS',
  'PNG kaydet': 'Save PNG',
  'Belgedeki fontları etkinleştir': 'Activate fonts used in a document',
  'Tasarım belgeleri': 'Design documents',
  'Tümü': 'All files',
  'Klasör seç': 'Choose folder',
  // Sistem tepsisi
  'Swashly’yi aç': 'Open Swashly',
  'Tüm etkin fontları devre dışı bırak': 'Deactivate all active fonts',
  'Çıkış': 'Quit',
  'Swashly arka planda çalışıyor': 'Swashly is still running',
  'Etkin fontlar ve izleme klasörü açık kalır. Tamamen kapatmak için tepsi simgesine sağ tıklayıp Çıkış’ı seçin.':
    'Active fonts and the watch folder stay on. To quit completely, right-click the tray icon and choose Quit.'
};

function resolve(setting, locale) {
  if (setting === 'tr' || setting === 'en') return setting;
  return /^tr\b/i.test(String(locale || '')) ? 'tr' : 'en';
}

function translate(lang, s, vars) {
  let out = lang === 'en' && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return out;
}

module.exports = { EN, resolve, translate };
