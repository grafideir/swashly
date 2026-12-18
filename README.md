# GrafideirFontLibrary

Windows için açık kaynaklı font yöneticisi. Fontları Windows'a **kurmadan** etkinleştirir, Google Fonts kataloğunu ve yerel klasörlerinizi tek bir kitaplıkta toplar.

*An open-source font manager for Windows. Activate fonts without installing them, browse Google Fonts and your local folders in one library, organize collections, inspect glyphs and licensing.*

## Kurulum / Installation

- **Hazır sürüm:** [Releases](../../releases) sayfasından `GrafideirFontLibrary-x.y.z-portable.exe` dosyasını indirin. Kurulum gerektirmez.
  Exe dijital olarak imzalı olmadığı için Windows SmartScreen ilk açılışta uyarı gösterebilir (“Ek bilgi → Yine de çalıştır”).
- **Kaynaktan:**
  ```
  npm install
  npm start
  ```
- **Paketleme:** `npm run dist` → `dist/` klasörü

Ayarlar ve kitaplık bilgisi `%APPDATA%\GrafideirFontLibrary` klasöründe tutulur. Uygulama hiçbir veriyi dışarı göndermez; tek ağ trafiği Google Fonts kataloğu ve font dosyalarıdır.

## Özellikler / Features

- **Kurulumsuz aktivasyon** — `AddFontResourceEx` ile oturum boyunca tüm programlara açılır. Bilgisayar yeniden başlatıldığında fontlar, uygulama açılınca tekrar etkinleşir.
- **Kitaplık** — Tümü, Son kullanılanlar, Favoriler, Aktif, Pasif; koleksiyonlar, klasörler, etiketler; sürükle-bırak.
- **Google Fonts** — ~1960 aile / ~8000 stil; etkinleştirilen fontlar indirilip önbelleğe alınır.
- **Önizleme** — liste / ızgara, 8–200 px, hizalama, metin ve arka plan rengi, ters renk, hazır metinler (Türkçe pangram dahil).
- **SuperSearch** — kategori, kalınlık, genişlik, değişken / italik / eşaralıklı, kaynak, alfabe desteği, tasarımcı.
- **Glifler ve glif arama** — Unicode blokları, karakter / U+ kodu ile arama, kopyalama; belirli karakterleri (ör. ğ ş İ ₺) içeren fontları bulma.
- **Lisans bilgisi** — font dosyasındaki lisans metni ve adresi, gömme izni (fsType), telif, sürüm, Türkçe desteği.
- **CSS dışa aktarma**, **koleksiyon dışa aktarma**, **yazdırma / PDF örnek sayfası**.
- **Koleksiyon senkronizasyonu** — OneDrive / Google Drive / Dropbox klasörü üzerinden bilgisayarlar arasında.
- **Otomatik aktivasyon** — PSD, AI, PDF, SVG, IDML, HTML, CSS… belgelerindeki fontları bulup etkinleştirir; izleme klasörü.
- **Renk temaları** — Koyu, Açık, Gece mavisi, Nord, Gül, Orman, Kâğıt.

## Notlar / Notes

- Bu proje bağımsızdır; başka bir font yöneticisi ürünü veya Google ile bağlantılı değildir ve onlar tarafından desteklenmemektedir.
- *This project is independent and is not affiliated with or endorsed by Google or any other font manager vendor.*
- Uygulama hiçbir font dosyası içermez. Google Fonts fontları kendi açık lisanslarıyla (SIL OFL, Apache 2.0, UFL) sunulur. Yerel fontlarınızın lisans koşulları size aittir.
- Google Fonts kataloğu `fonts.google.com/metadata/fonts` ve `fonts.googleapis.com/css2` adreslerinden okunur. Bunlar herkese açık ama resmî olarak belgelenmiş bir API değildir; Google değiştirirse güncelleme gerekebilir.

## Güvenlik / Security

- Arayüz sandbox içinde çalışır; ana sürece yalnızca uygulamanın kendi sayfası komut gönderebilir ve pencere başka bir adrese yönlendirilemez.
- Font adları, ayar dosyası, Google kataloğu ve senkron dosyası doğrulanır; bozuk bir dosya uygulamayı açılamaz hale getirmez. Bozuk `library.json` silinmez, `library.json.corrupt-<zaman>` olarak yedeklenir. Hatalar `%APPDATA%\GrafideirFontLibrary\error.log` dosyasına yazılır.
- **Güven sınırları:** Etkinleştirilen fontlar Windows'un kendi font ayrıştırıcısına verilir; güvenmediğiniz kaynaklardan gelen fontları etkinleştirmeyin. Senkron klasörünün `fonts/` alt klasörü kitaplığa otomatik eklenir; bu klasörü yalnızca güvendiğiniz kişilerle paylaşın.
- `C:\Windows\Fonts` ve kullanıcı font klasöründeki (kurulu) fontlar etkinleştirilmez ve kaldırılmaz.
- Bir güvenlik açığı bulursanız lütfen herkese açık issue yerine GitHub'daki "Report a vulnerability" (Security) sekmesini kullanın.
- *The renderer is sandboxed and only the app's own page may call the main process. All on-disk and synced data is validated. Fonts you activate are parsed by Windows itself, so only activate fonts you trust. Treat a shared sync folder as a trust boundary. Please report vulnerabilities privately via GitHub's Security tab.*

## Lisans / License

[MIT](LICENSE). Bağımlılıklar (Electron, fontkit, koffi) da MIT lisanslıdır.
