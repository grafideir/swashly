# Microsoft Store sayfası metinleri

Partner Center → Swashly → gönderim → **Store listings** alanlarına yapıştırılır. Türkçe ve İngilizce için ayrı birer liste açın.

## Yeni sürümü Store'a gönderme

1. GitHub'da sürüm etiketini gönderin (README → "Sürüm yayınlama"). **Release** iş akışı Store paketini de derler ve denetler.
2. İş akışının Actions sayfasında en alttaki **Artifacts** bölümünden `Store-paketi-<sürüm>`'ü indirin, zip'ten çıkarın (içinde `Swashly-<sürüm>.appx` var). Sayfanın özetinde paketin kimliği, sürümü ve SHA-256 değeri yazar.
3. Partner Center → **Apps and games** → Swashly → **Update** ile yeni bir gönderim açın. Önceki gönderimdeki her şey kopyalanır.
4. **Packages**: eski paketi kaldırıp yenisini sürükleyin, **Save**.
5. **Store listings**: her iki dilde **What's new in this version** alanına CHANGELOG'daki notun kısa hâlini yazın, **Save**.
6. **Submit for certification**. İnceleme birkaç saat ile 3 iş günü sürer; sonuç e-postayla gelir.

Paketteki yayıncı görünen adı (`package.json` → `build.appx.publisherDisplayName`, şu an "Kadir Kartakgül") Partner Center → Hesap ayarları → Yasal → Geliştirici bölümündeki **yayıncı görünen adıyla** birebir aynı olmalıdır; tutmazsa paket reddedilir. Biri değişirse öbürü de değiştirilir.

Store her gönderimde paket sürümünün bir öncekinden büyük olmasını ister; `package.json` sürümü zaten her sürümde artar (1.1.2 → paket 1.1.2.0).

Not: Paket runFullTrust kullandığı için Properties'te gizlilik politikası adresi zorunludur. Partner Center adres kutusunu yalnızca "Yes, my product uses personal information" seçilince gösterir; uygulama veri toplamasa da bu seçenekle adres girilir. Politika metni ([PRIVACY.md](../../PRIVACY.md)) veri toplanmadığını açıkça söyler.

## Türkçe (tr-TR)

**Kısa açıklama**
Fontları Windows'a kurmadan etkinleştiren ücretsiz, açık kaynaklı font yöneticisi.

**Açıklama**
Swashly, fontlarınızı Windows'a kurmadan etkinleştirir. Google Fonts kataloğunu ve bilgisayarınızdaki font klasörlerini tek bir kitaplıkta toplar; ihtiyacınız olan fontu tek tıkla açar, işiniz bitince kapatırsınız. Etkinleştirdiğiniz fontlar Photoshop, Illustrator, Word ve diğer tüm programlarda hemen görünür.

• Kurulumsuz etkinleştirme: fontlar sistem klasörüne kopyalanmaz, Windows'u şişirmez.
• Google Fonts: yaklaşık 2.000 aile, 8.000 stil; etkinleştirilen fontlar indirilip önbelleğe alınır.
• Kitaplık: koleksiyonlar, favoriler, etiketler, son kullanılanlar, yerel klasörler.
• Önizleme: kendi metninizle, 8–200 px, liste ve ızgara görünümü, renk ve ters renk.
• Gelişmiş arama: kategori, kalınlık, genişlik, değişken ve italik fontlar, alfabe desteği, tasarımcı.
• Glifler: tüm karakterleri inceleyin, kopyalayın; belirli karakterleri (ör. ğ ş İ ₺) içeren fontları bulun.
• Lisans bilgisi: fonttaki lisans metni, gömme izni ve Türkçe desteği.
• Otomatik etkinleştirme: PSD, AI, PDF, SVG, IDML, HTML ve CSS belgelerindeki fontları bulup açar.
• Koleksiyonları OneDrive, Google Drive ya da Dropbox klasörüyle bilgisayarlar arasında eşitleme.
• Font çiftlerini kaydedin, kendi metninizle karşılaştırın ve tasarımınızı PNG olarak dışa aktarın.
• Sekiz tema arasından seçim yapın. Işık ve hareket düzeyini Sade, Stüdyo veya Canlı olarak ayarlayın.

Hesap, reklam ya da veri toplama yoktur. Kaynak kodu GitHub'da MIT lisansıyla açıktır. Arayüz Türkçe ve İngilizce kullanılabilir.

**Bu sürümdeki yenilikler (1.8.0)**
Swashly’nin simgesi, yazı tipleri ve düğmeleri yenilendi. Ayarlar › Görünüm bölümünde üç ışık ve hareket düzeyinden birini seçebilirsiniz. Swashly, Windows’ta animasyonları kapattığınızda seçiminizi saklar ve hareketleri durdurur. Açık ve koyu görev çubukları için arka plansız simgeler eklendi.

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
Swashly activates fonts without installing them into Windows. It brings the Google Fonts catalog and the font folders on your computer together in one library: turn a font on with one click and off again when you're done. Activated fonts show up right away in Photoshop, Illustrator, Word and every other program.

• Activate without installing: nothing is copied into the system fonts folder.
• Google Fonts: about 2,000 families and 8,000 styles; activated fonts are downloaded and cached.
• Library: collections, favorites, tags, recently used, local folders.
• Preview with your own text, 8–200 px, list and grid views, colors and inverted colors.
• Advanced search: category, weight, width, variable and italic fonts, script support, designer.
• Glyphs: browse and copy every character, and find fonts that contain specific characters.
• License info: the license text in the font, embedding permissions and language support.
• Auto-activation: finds and activates the fonts used in PSD, AI, PDF, SVG, IDML, HTML and CSS files.
• Sync collections between computers through a OneDrive, Google Drive or Dropbox folder.
• Save font pairs, compare them using your own text and export your design as a PNG.
• Choose from eight themes and set light and motion to Minimal, Studio or Vivid.

No accounts, no ads, no data collection. The source code is on GitHub under the MIT License. The interface is available in Turkish and English.

**What's new in this version (1.8.0)**
Swashly has a new icon, typography and buttons. Choose one of three light and motion levels under Settings › Appearance. When you turn off animations in Windows, Swashly remembers your choice and pauses motion. The app now includes unplated icons for light and dark taskbars.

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
- **Gizlilik politikası adresi:** https://github.com/grafideir/swashly/blob/main/PRIVACY.md
- **Web sitesi:** https://github.com/grafideir/swashly
- **Destek iletişimi:** https://github.com/grafideir/swashly/issues
- **Telif / Copyright:** © 2026 Kadir Kartakgül

## Gönderim seçenekleri (Submission options)

**Restricted capabilities → runFullTrust gerekçesi** (İngilizce, en fazla 500 karakter; ilk gönderimde kullanılan metin):

> Desktop (Win32/Electron) font manager. Its core feature activates fonts for the current Windows session without installing them, so other apps (e.g. Photoshop, Word) can use them. This needs the Win32 GDI APIs AddFontResourceExW/RemoveFontResourceExW, a WM_FONTCHANGE broadcast, and reading font files from folders the user picks, which require full trust. The app installs no drivers, services or system fonts and changes no system settings.

**Notes for certification** (İngilizce; Partner Center'da sol menüdeki **Additional Testing Information** sayfasına girilir):

> No account or sign-in is needed. Start the app, wait for the Google Fonts catalog to load, find a family such as Pacifico and turn on its switch. Open the Text tool in Paint or open Microsoft Word and select the font. Turning the switch off removes it again. Updates come from the Store. The app's own update checker is disabled in the Store build. The interface is available in Turkish and English.
