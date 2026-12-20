# Microsoft Store sayfası metinleri

Partner Center → GrafideirFontLibrary → gönderim → **Store listings** alanlarına yapıştırılır. Türkçe ve İngilizce için ayrı birer liste açın.

## Türkçe (tr-TR)

**Kısa açıklama**
Fontları Windows'a kurmadan etkinleştiren ücretsiz, açık kaynaklı font yöneticisi.

**Açıklama**
GrafideirFontLibrary, fontlarınızı Windows'a kurmadan etkinleştirir. Google Fonts kataloğunu ve bilgisayarınızdaki font klasörlerini tek bir kitaplıkta toplar; ihtiyacınız olan fontu tek tıkla açar, işiniz bitince kapatırsınız. Etkinleştirdiğiniz fontlar Photoshop, Illustrator, Word ve diğer tüm programlarda hemen görünür.

• Kurulumsuz etkinleştirme: fontlar sistem klasörüne kopyalanmaz, Windows'u şişirmez.
• Google Fonts: yaklaşık 2.000 aile, 8.000 stil; etkinleştirilen fontlar indirilip önbelleğe alınır.
• Kitaplık: koleksiyonlar, favoriler, etiketler, son kullanılanlar, yerel klasörler.
• Önizleme: kendi metninizle, 8–200 px, liste ve ızgara görünümü, renk ve ters renk.
• Gelişmiş arama: kategori, kalınlık, genişlik, değişken ve italik fontlar, alfabe desteği, tasarımcı.
• Glifler: tüm karakterleri inceleyin, kopyalayın; belirli karakterleri (ör. ğ ş İ ₺) içeren fontları bulun.
• Lisans bilgisi: fonttaki lisans metni, gömme izni ve Türkçe desteği.
• Otomatik etkinleştirme: PSD, AI, PDF, SVG, IDML, HTML ve CSS belgelerindeki fontları bulup açar.
• Koleksiyonları OneDrive, Google Drive ya da Dropbox klasörüyle bilgisayarlar arasında eşitleme.
• Yedi renk teması.

Hesap, reklam ya da veri toplama yoktur. Kaynak kodu GitHub'da MIT lisansıyla açıktır.

**Özellikler (Product features, her satır ayrı)**
Fontları Windows'a kurmadan etkinleştirme
Google Fonts kataloğu ve yerel font klasörleri tek kitaplıkta
Koleksiyonlar, favoriler ve etiketler
Kendi metninizle canlı önizleme
Glif görüntüleyici ve karaktere göre font arama
Belgelerdeki fontları otomatik etkinleştirme
Koleksiyonları bilgisayarlar arasında eşitleme
Hesap, reklam ve veri toplama yok

**Arama terimleri (en fazla 7)**
font yöneticisi, font, google fonts, yazı tipi, font etkinleştirme, tipografi, glif

## English (en-US)

**Short description**
A free, open-source font manager that activates fonts without installing them.

**Description**
GrafideirFontLibrary activates fonts without installing them into Windows. It brings the Google Fonts catalog and the font folders on your computer together in one library: turn a font on with one click and off again when you're done. Activated fonts show up right away in Photoshop, Illustrator, Word and every other program.

• Activate without installing: nothing is copied into the system fonts folder.
• Google Fonts: about 2,000 families and 8,000 styles; activated fonts are downloaded and cached.
• Library: collections, favorites, tags, recently used, local folders.
• Preview with your own text, 8–200 px, list and grid views, colors and inverted colors.
• Advanced search: category, weight, width, variable and italic fonts, script support, designer.
• Glyphs: browse and copy every character, and find fonts that contain specific characters.
• License info: the license text in the font, embedding permissions and language support.
• Auto-activation: finds and activates the fonts used in PSD, AI, PDF, SVG, IDML, HTML and CSS files.
• Sync collections between computers through a OneDrive, Google Drive or Dropbox folder.
• Seven color themes.

No accounts, no ads, no data collection. The source code is on GitHub under the MIT License. The interface is in Turkish.

**Product features**
Activate fonts without installing them
Google Fonts and local font folders in one library
Collections, favorites and tags
Live preview with your own text
Glyph viewer and search by character
Auto-activate the fonts used in your documents
Sync collections between computers
No accounts, ads or data collection

**Search terms**
font manager, fonts, google fonts, typography, font activation, glyphs, typeface

## Diğer alanlar

- **Ekran görüntüleri:** `docs/screenshots/` içindeki dört PNG (1600×1000).
- **Gizlilik politikası adresi:** https://github.com/grafideir/grafideir-font-library/blob/main/PRIVACY.md
- **Web sitesi:** https://github.com/grafideir/grafideir-font-library
- **Destek iletişimi:** https://github.com/grafideir/grafideir-font-library/issues
- **Telif / Copyright:** © 2026 Kadir Kartakgül

## Gönderim seçenekleri (Submission options)

**Restricted capabilities → runFullTrust gerekçesi** (İngilizce yazın):

> GrafideirFontLibrary is a desktop (Win32/Electron) font manager. Its core feature is activating fonts for the current Windows session without installing them, so that other applications (e.g. Adobe Photoshop, Microsoft Word) can use them. This requires calling the Win32 GDI APIs AddFontResourceExW / RemoveFontResourceExW and broadcasting WM_FONTCHANGE, and reading font files from folders the user chooses. These are not available to apps without full trust. The app does not install drivers, services or system fonts, and does not modify system settings.

**Notes for certification** (İngilizce):

> No account or sign-in is needed. To test the main feature: start the app, wait for the Google Fonts catalog to load, find a family (e.g. "Pacifico") and turn on its switch. Then open Paint (Text tool) or Microsoft Word: the font is listed and usable. Turning the switch off removes it again. The app's own update checker is disabled in the Store build; updates come from the Store. The interface is in Turkish.
