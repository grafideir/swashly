# Swashly

[![CI](https://github.com/grafideir/swashly/actions/workflows/ci.yml/badge.svg)](https://github.com/grafideir/swashly/actions/workflows/ci.yml)

Windows için açık kaynaklı font yöneticisi. Fontları Windows'a **kurmadan** etkinleştirir, Google Fonts kataloğunu ve yerel klasörlerinizi tek bir kitaplıkta toplar.

*An open-source font manager for Windows. Activate fonts without installing them, browse Google Fonts and your local folders in one library, organize collections, inspect glyphs and licensing.*

![Koyu temada font listesi / Font list, dark theme](docs/screenshots/liste-koyu.png)

| Aile ayrıntıları / Family details | Glifler / Glyphs | Açık tema, ızgara / Light theme, grid |
|---|---|---|
| ![Playfair Display stilleri](docs/screenshots/ayrinti.png) | ![Playfair Display glifleri](docs/screenshots/glifler.png) | ![Başlıklar koleksiyonu, ızgara görünümü](docs/screenshots/izgara-acik.png) |

## Kurulum / Installation

- **Kurulum (önerilen):** [Releases](../../releases) sayfasından `Swashly-x.y.z-setup.exe` dosyasını indirip çalıştırın. Başlat menüsü ve masaüstü kısayolu oluşturur; Ayarlar → Uygulamalar'dan kaldırılabilir. Yönetici izni gerekmez (isterseniz tüm kullanıcılar için de kurulabilir).
- **Taşınabilir:** `Swashly-x.y.z-portable.exe` kurulum gerektirmez; USB bellekten de çalışır.
- Dosyalar dijital olarak imzalı olmadığı için Windows SmartScreen ilk açılışta uyarı gösterebilir (“Ek bilgi → Yine de çalıştır”). İndirdiğiniz dosyayı sürüm notundaki SHA-256 değeriyle doğrulayabilirsiniz.
- Kaldırma ayarlarınızı ve kitaplığınızı silmez; bunlar `%APPDATA%\Swashly` klasöründe kalır.
- **Güncellemeler:** Kurulu sürüm, GitHub'da yeni bir sürüm yayımlandığında sağ altta haber verir. "İndir" deyince indirir, SHA-512 ile doğrular ve "Yeniden başlat ve kur" ile kurar; siz onaylamadan hiçbir şey indirmez. Taşınabilir sürüm yalnızca haber verir. Ayarlar → Güncellemeler'den kapatılabilir.
- **Kaynaktan:**
  ```
  npm install
  npm start
  ```
- **Paketleme:** `npm run dist` → `dist/` klasöründe kurulum dosyası ve taşınabilir exe. `npm run dist:store` → Microsoft Store için MSIX paketi (`.appx`); Store sürümünü Store imzalar ve günceller, uygulamanın kendi güncelleyicisi orada kapalıdır.

Ayarlar ve kitaplık bilgisi `%APPDATA%\Swashly` klasöründe tutulur (uygulamanın eski adıyla kullanılan `%APPDATA%\GrafideirFontLibrary` klasörü ilk açılışta buraya taşınır). Uygulama hiçbir veriyi dışarı göndermez; tek ağ trafiği Google Fonts kataloğu, font dosyaları ve (kapatılmadıysa) GitHub'daki sürüm denetimidir. Ayrıntılar: [PRIVACY.md](PRIVACY.md).

## Özellikler / Features

- **Font eşleştirme** · Ctrl ile iki aile seçip **Font eşleştir** düğmesine tıklayın. Başlık ve gövde için metin, stil ve boyut seçin. Önizleme fontları Windows'ta etkinleştirmez. Yazdığınız metin yalnızca o oturumda kalır.
- **Benzer fontlar** · Yerel bir aileye sağ tıklayıp **Benzer fontlar** seçeneğini açın. Oklarla üçer üçer gezdiğiniz kartlar, seçtiğiniz başlık veya gövde metninden bir örnek gösterir. Bir karta tıklayınca yalnızca ilgili font değişir. Sıralama en az iki ortak ölçüye dayanan yaklaşık bir karşılaştırmadır.
- **Metnime uygun** · **Benzer fontlar** bölümünde **Başlık için** veya **Gövde için** seçeneğini belirleyin. **Metnime uygun** kutusunu işaretleyince yalnızca o yazıdaki tüm karakterleri içeren yerel öneriler kalır. Örneğin “Kadıköy → Karaköy” için ok işareti bulunmayan fontlar elenir. Oklarla ilerledikçe yeni adaylar denetlenir. Tüm adaylar denetlendiğinde toplam sayı belli olur. Kutuyu kapatarak taramayı durdurabilirsiniz.
- **Font seçimini geri alma** · Üstteki kıvrık oklarla son 20 font değişikliğini geri alabilir veya yineleyebilirsiniz. Metinler, boyutlar, satır aralığı ve zemin korunur. Yeni bir seçimle açtığınızda veya **Sıfırla** düğmesine bastığınızda geçmiş temizlenir.
- **Eksik karakterler** · Başlık, gövde ve öneriler için seçili yerel stilin karakterleri ayrı denetlenir. Örneğin “Kadıköy → Karaköy” yazdığınızda ok işareti başka bir fonttan geliyorsa uyarıyı görebilirsiniz. İşaretlerin kodları için uyarının üzerine gelin. Kartta metnin başı görünse de denetim metnin tamamını kapsar.
  - Her alan için en fazla 512 farklı karakter denetlenir. Boşluklar ile görünmez biçim işaretleri sayılmaz. Bu sınır aşılırsa uyarı çıkar ve metniniz korunur.
  - Denetim fontun karakter tablosuna bakar. Birleşik emojilerin ve karmaşık yazıların nasıl çizileceğini sınamaz. Google Fonts için ek indirme veya denetim yapılmaz.
- **Yerel font ölçüleri** · **Filtreler** bölümünde x yüksekliğini ve a–z harflerinin ortalama genişliğini yazı boyutunun yüzdesi olarak sınırlayın. Çizgi farkı, H harfinde kalın çizginin inceye oranıdır. Örneğin 2×, bir çizginin diğerinden iki kat kalın olduğunu gösterir. Ölçüsü eksik aileler o sınırı kaldırınca tekrar görünür. Eski kitaplıklarda ölçüler arka planda tamamlanır.

- **Kurulumsuz aktivasyon** — `AddFontResourceEx` ile oturum boyunca tüm programlara açılır. Bilgisayar yeniden başlatıldığında fontlar, uygulama açılınca tekrar etkinleşir.
- **Kitaplık** — Tümü, Son kullanılanlar, Favoriler, Aktif, Pasif; koleksiyonlar, klasörler, etiketler; sürükle-bırak.
- **Klasör ağacı** — kitaplık klasörlerinin alt klasörleri kenar çubuğunda açılır; alt klasöre tıklayınca yalnızca oradaki fontlar görünür.
- **Alt koleksiyonlar** — koleksiyonlar 5 düzeye kadar iç içe; üst koleksiyon alttakilerin fontlarını da gösterir; menüyle ya da sürükleyerek taşıma. Eski sürümlerle aynı senkron klasöründe sorunsuz çalışır.
- **Aile adını düzeltme** — yanlış gruplanan ailelerin ve stillerin adı yalnızca Swashly içinde düzeltilir; font dosyasına dokunulmaz, CSS ve diğer programlar özgün adı kullanır.
- **Google Fonts** — ~1960 aile / ~8000 stil; etkinleştirilen fontlar indirilip önbelleğe alınır.
- **Önizleme** — liste / ızgara, 8–200 px, satır aralığı, hizalama, metin ve arka plan rengi, ters renk, hazır metinler (Türkçe pangram dahil).
- **Şelale** — aynı metni 120 px'ten 10 px'e kadar 13 boyutta alt alta gösterir; stile çift tıklayınca açılır.
- **OpenType özellikleri** — fontun desteklediği bağlamalar, rakam biçimleri, küçük büyük harfler, stil setleri; açıp kapatınca önizleme değişir, `font-feature-settings` olarak kopyalanır.
- **SuperSearch** — kategori, kalınlık, genişlik, değişken / italik / eşaralıklı, kaynak, alfabe desteği, tasarımcı.
- **Karşılaştırma** — 2–8 aileyi aynı metin ve boyutla alt alta ya da renkli katmanlar halinde üst üste gösterir; her satırda stil seçilebilir.
- **Değişken fontlar** — yerel değişken fontlarda kalınlık, genişlik, eğim gibi eksenler için kaydırıcılar; ayarlanan değerler CSS olarak kopyalanır.
- **Glifler ve glif arama** — Unicode blokları, karakter / U+ kodu ile arama, kopyalama; belirli karakterleri (ör. ğ ş İ ₺) içeren fontları bulma.
- **Lisans bilgisi** — font dosyasındaki lisans metni ve adresi, gömme izni (fsType), telif, sürüm, Türkçe desteği.
- **CSS dışa aktarma**, **koleksiyon dışa aktarma**, **yazdırma / PDF örnek sayfası**.
- **Koleksiyon senkronizasyonu** — koleksiyonlar, favoriler, etiketler ve aile adı düzeltmeleri OneDrive / Google Drive / Dropbox klasörü üzerinden bilgisayarlar arasında.
- **Otomatik aktivasyon** — PSD, AI, PDF, SVG, IDML, HTML, CSS… belgelerindeki fontları bulup etkinleştirir; izleme klasörü.
- **Canlı klasörler** — kitaplık klasörlerine eklenen ya da silinen fontlar yeniden taramadan listeye yansır. İsteğe bağlı **otomatik etkinleştirme klasörü**: sonradan gelen fontlar kendiliğinden etkinleşir (senkron klasöründe kapalı).
- **Renk temaları** — Sistem (Windows açık / koyu moduna uyar), Koyu, Açık, Gece mavisi, Nord, Gül, Orman, Kâğıt.
- **Sistem tepsisi ve başlangıç** — pencere kapatılınca saatin yanındaki simgede çalışmaya devam eder (ayarlardan kapatılabilir); izleme klasörü işlemeyi sürdürür. İsteğe bağlı: Windows açılınca tepside başlar; çıkınca etkin fontları Windows'tan kaldırır.
- **Türkçe ve İngilizce arayüz** — Windows diline göre kendiliğinden seçilir, Ayarlar'dan değiştirilebilir. *English UI: picked from the Windows language, changeable in Settings.*

## Notlar / Notes

- Bu proje bağımsızdır; başka bir font yöneticisi ürünü veya Google ile bağlantılı değildir ve onlar tarafından desteklenmemektedir.
- *This project is independent and is not affiliated with or endorsed by Google or any other font manager vendor.*
- Uygulama hiçbir font dosyası içermez. Google Fonts fontları kendi açık lisanslarıyla (SIL OFL, Apache 2.0, UFL) sunulur. Yerel fontlarınızın lisans koşulları size aittir.
- Google Fonts kataloğu `fonts.google.com/metadata/fonts` ve `fonts.googleapis.com/css2` adreslerinden okunur. Bunlar herkese açık ama resmî olarak belgelenmiş bir API değildir; Google değiştirirse güncelleme gerekebilir.

## Güvenlik / Security

- Arayüz sandbox içinde çalışır; ana sürece yalnızca uygulamanın kendi sayfası komut gönderebilir ve pencere başka bir adrese yönlendirilemez.
- Font adları, ayar dosyası, Google kataloğu ve senkron dosyası doğrulanır; bozuk bir dosya uygulamayı açılamaz hale getirmez. Bozuk `library.json` silinmez, `library.json.corrupt-<zaman>` olarak yedeklenir. Hatalar `%APPDATA%\Swashly\error.log` dosyasına yazılır.
- **Güven sınırları:** Etkinleştirilen fontlar Windows'un kendi font ayrıştırıcısına verilir; güvenmediğiniz kaynaklardan gelen fontları etkinleştirmeyin. Senkron klasörünün `fonts/` alt klasörü kitaplığa otomatik eklenir; bu klasörü yalnızca güvendiğiniz kişilerle paylaşın.
- `C:\Windows\Fonts` ve kullanıcı font klasöründeki (kurulu) fontlar etkinleştirilmez ve kaldırılmaz.
- Bir güvenlik açığı bulursanız lütfen herkese açık issue yerine GitHub'daki "Report a vulnerability" (Security) sekmesini kullanın.
- *The renderer is sandboxed and only the app's own page may call the main process. All on-disk and synced data is validated. Fonts you activate are parsed by Windows itself, so only activate fonts you trust. Treat a shared sync folder as a trust boundary. Please report vulnerabilities privately via GitHub's Security tab.*

## Testler / Tests

Testler uygulamayı gerçekten açar, geçici bir profille adımları çalıştırır ve sonuçları denetler. Yalnızca Windows'ta çalışır. Test fontları Windows'un Arial'ından türetilir; repoda font dosyası yoktur.

```
npm test                 # temel paket: işlevler, güvenlik, kötü niyetli fontlar, senkron, çökme (~40 sn)
npm run test:stress      # yoğun kullanım: toplu etkinleştirme, eşzamanlı istekler, 300 MB belge, arayüz (~3 dk)
npm run test:packaged    # hepsi, paketlenmiş uygulamaya karşı (önce npm run dist)
npm run test:installer -- --yes   # kurulum dosyasını gerçekten kurar, açar ve kaldırır (CI'da her seferinde çalışır)
npm run test:upgrade -- --yes     # eski adla yayımlanan 1.1.2'yi kurar, yeni sürümü üzerine kurar, taşımayı denetler (CI'da çalışır)
node test/run.js crash   # adında "crash"/"çökme" geçen testler; --verbose ile ayrıntılı çıktı, --keep ile geçici klasör kalır
```

| Dosya | Neyi denetler |
|---|---|
| `smoke.test.js` | Açılış, tarama, etkinleştirme, Bilgi sekmesi, kopyalama, CSS |
| `security.test.js` | Dosya çalıştırma (RCE), `fontfile://` protokolünden dosya sızması, ayar dayatma, dış siteye gezinme, geçersiz IPC |
| `hostile-fonts.test.js` | XSS içeren adlar, yön değiştirme karakterleri, bozuk/rastgele/boş dosyalar, TTC bombası |
| `sync.test.js` | Kötü niyetli senkron dosyası, prototip kirletme, çoğalan koleksiyonlar |
| `features.test.js` | İngilizce arayüzde Türkçe metin kalmaması, çeviri sözlüğünün eksiksizliği, dil ayarı, değişken font eksenleri, karşılaştırma, sistem tepsisi |
| `discovery.test.js` | Yerel ölçüler, filtreler, benzerlik sırası, eşleştirme ve otomatik klasör içindeki eşitleme klasörü |
| `pair-match.test.js` | Metne uygun öneriler, sayfa sırası, iptal, okuma hatası, seçim geçmişi, dar görünüm ve iki dil |
| `pair-coverage.test.js` | Eksik karakterler, Türkçe birleşik harfler, uzun metin, önerilerde sayfa geçişi, klavye ve iki dil |
| `organize.test.js` | Klasör ağacı, alt koleksiyonlar, 1.4.0 kitaplığı ve senkron dosyasıyla uyum, eski sürüm açılıp kapatılınca düzenin geri gelmesi, bozuk ağaçlar |
| `familyfix.test.js` | Aile adını düzeltme: kayıt, senkron, eski sürüm, yeniden adlandırma, aileye katılma, stil önerisi, etiketler, CSS ve belgelerde özgün ad |
| `crash.test.js` | Bozuk, yanlış biçimli, salt okunur ayar ve önbellek dosyalarıyla açılış (8 durum) |
| `stress.test.js` | 120 font toplu etkinleştirme, 40 eşzamanlı istek, 300 MB belge, arama/kaydırma/glif araması, 10.000 font / 1.000 alt klasör ve 1.000 koleksiyonluk kenar çubuğu |

Testler etkinleştirdikleri fontları sonunda Windows'tan kaldırır ve geçici klasörleri siler. Temel paket panoya bir kez "GFL test" yazar. Yoğun kullanım testleri ~300 MB geçici dosya yazar ve Windows'un font ekleme hızı nedeniyle birkaç dakika sürer.

*Tests launch the real app with a throwaway profile and check the results. Windows only. Run `npm test` before every release; `npm run test:stress` and `npm run test:packaged` for larger changes.*

## Sürüm yayınlama / Releasing

Derleme ve sürüm oluşturma GitHub Actions ile otomatiktir:

- **CI** (`.github/workflows/ci.yml`): her gönderimde ve çekme isteğinde testleri çalıştırır, exe'yi derler, paketlenmiş uygulamayı da test eder, Microsoft Store paketini derleyip denetler. Exe, Actions sayfasında 14 gün indirilebilir kalır.
- **Release** (`.github/workflows/release.yml`): `v1.2.3` biçiminde bir etiket gönderildiğinde testleri çalıştırır, exe'yi derler ve notları hazır bir **taslak** sürüm oluşturur. Notlar `CHANGELOG.md`'den alınır; dosya boyutu ve SHA-256 otomatik eklenir. Microsoft Store paketi (`.appx`) de derlenir, `scripts/check-appx.ps1` ile kimliği ve sürümü denetlenir ve iş akışının Actions sayfasında 90 gün saklanır.

Yeni sürüm için:

1. `CHANGELOG.md`'nin en üstüne `## [1.0.2] – Başlık` bölümünü yazın (Türkçe notlar ve kısa bir `### English` bölümü).
2. Sürümü güncelleyin: `npm version 1.0.2 --no-git-tag-version` (`package.json` ve `package-lock.json`).
3. Değişiklikleri `main`'e gönderin, sonra etiketi gönderin:
   ```
   git tag v1.0.2
   git push origin v1.0.2
   ```
4. Actions'taki **Release** iş akışı bitince (~10 dk) GitHub → **Releases**'ta taslak sürüm belirir. Gözden geçirip **Publish release** ile yayınlayın.
5. Microsoft Store: aynı iş akışının sayfasında, en alttaki **Artifacts** bölümünden `Store-paketi-1.0.2`'yi indirip zip'ten çıkarın. Partner Center → Swashly → **Update** (yeni gönderim) → **Packages**'a yükleyin, gerekirse "What's new" alanını doldurup **Submit for certification**'a basın. Ayrıntılar: [docs/store/listing.md](docs/store/listing.md).

Etiket `package.json` sürümüyle eşleşmezse, `CHANGELOG.md`'de bölüm yoksa ya da bir test başarısız olursa sürüm oluşturulmaz.

*Releases are built by GitHub Actions: push a `vX.Y.Z` tag matching `package.json` with a `CHANGELOG.md` section, and a draft release with the exe and its SHA-256 appears under Releases. The Microsoft Store package is checked and kept as a workflow artifact for 90 days.*

## Katkı / Contributing

Hata bildirimi, öneri ve çekme isteklerine açığız; ayrıntılar [CONTRIBUTING.md](CONTRIBUTING.md)'de. Güvenlik açıkları için [SECURITY.md](SECURITY.md).

*Bug reports, ideas and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). For vulnerabilities see [SECURITY.md](SECURITY.md).*

## Lisans / License

[MIT](LICENSE). Bağımlılıklar (Electron, fontkit, koffi) da MIT lisanslıdır.
