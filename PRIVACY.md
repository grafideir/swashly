# Gizlilik / Privacy

**Swashly kişisel veri toplamaz, saklamaz ve kimseyle paylaşmaz.** Hesap, reklam, analiz ya da telemetri yoktur.

- **Bilgisayarınızda kalanlar:** kitaplığınız, koleksiyonlarınız ve ayarlarınız yalnızca bu bilgisayardaki uygulama veri klasöründe tutulur. Koleksiyon senkronizasyonunu açarsanız, seçtiğiniz klasöre (ör. OneDrive) bir dosya yazılır; o klasörü yöneten hizmetin kendi koşulları geçerlidir.
- **Font eşleştirme** sırasında yazdığınız metin kayıtlı çiftlere veya yedeklere eklenmez. **PNG kaydet** ile seçtiğiniz dosyada veya **Görseli kopyala** ile Windows panosunda metin görsel olarak yer alır. Font dosyaları görsele eklenmez.
- **Düzenlerim** özelliği verdiğiniz adı, görsel ölçüsünü, renkleri, hizalamayı, saydamlık ve font bilgilerini gösterme tercihlerini yalnızca bu bilgisayardaki `image-layouts.json` dosyasına kaydeder. Metin, font adları ve dosya yolları düzene eklenmez. Düzenler eşitlenmez ve çift yedeklerine girmez.
- **Ağ bağlantıları:** uygulama yalnızca şu adreslere bağlanır:
  - `fonts.google.com` ve `fonts.googleapis.com` / `fonts.gstatic.com`: Google Fonts kataloğunu ve etkinleştirdiğiniz font dosyalarını indirmek için. Bu isteklere Google'ın [gizlilik politikası](https://policies.google.com/privacy) uygulanır.
  - `github.com`: yeni sürüm denetimi için (yalnızca GitHub'dan indirilen sürümde; Ayarlar'dan kapatılabilir). Microsoft Store sürümünü Store günceller.
- Bu isteklerle sizin hakkınızda bir bilgi, font listeniz ya da belgeleriniz gönderilmez.

Sorularınız için: [GitHub Issues](https://github.com/grafideir/swashly/issues)

---

Text entered in Font pairing is excluded from saved pairs and their backups. **Save PNG** puts your text in the image file you choose. **Copy image** places it on the Windows clipboard as an image. Neither action embeds font files.

**My layouts** saves the name you enter, image size, colors, alignment, transparency and font details preference locally in `image-layouts.json`. Layouts exclude the preview text, font names and file paths. They are neither synced nor included in pair backups.

**Swashly does not collect, store or share personal data.** There are no accounts, ads, analytics or telemetry. Your library and settings stay in the app's data folder on your computer (and in a sync folder of your choice, if you turn sync on). The app only connects to Google Fonts (catalog and the font files you activate; Google's [privacy policy](https://policies.google.com/privacy) applies) and, in the GitHub build only, to GitHub to check for new versions. Nothing about you, your fonts or your documents is sent.
