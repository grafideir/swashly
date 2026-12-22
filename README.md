# Swashly

[![CI](https://github.com/grafideir/swashly/actions/workflows/ci.yml/badge.svg)](https://github.com/grafideir/swashly/actions/workflows/ci.yml)

Windows için açık kaynaklı font yöneticisi. Fontları Windows'a **kurmadan** etkinleştirir, Google Fonts kataloğunu ve yerel klasörlerinizi tek bir kitaplıkta toplar.

*An open-source font manager for Windows. Activate fonts without installing them, browse Google Fonts and your local folders in one library, organize collections, inspect glyphs and licensing.*

![Grafit temada font listesi / Font list in the Graphite theme](docs/screenshots/grafit-liste.png)

| Aile ayrıntıları / Family details | Glifler / Glyphs | Açık tema, ızgara / Light theme, grid |
|---|---|---|
| ![Georgia ailesinin dört stili](docs/screenshots/grafit-aile.png) | ![Georgia glifleri](docs/screenshots/grafit-glifler.png) | ![Açık temada yerel fontlar](docs/screenshots/seramik-izgara.png) |

## Kurulum / Installation

- **Kurulum (önerilen):** [Releases](../../releases) sayfasından `Swashly-x.y.z-setup.exe` dosyasını indirip çalıştırın. Başlat menüsü ve masaüstü kısayolu oluşturur; Ayarlar → Uygulamalar'dan kaldırılabilir. Yönetici izni gerekmez (isterseniz tüm kullanıcılar için de kurulabilir).
- **Taşınabilir:** `Swashly-x.y.z-portable.exe` kurulum gerektirmez; USB bellekten de çalışır.
- GitHub'daki EXE dosyaları dijital imza taşımıyor. Windows ilk açılışta uyarı gösterebilir. Dosyanın SHA-256 değerini sürüm notundaki değerle karşılaştırın. Değerler farklıysa dosyayı çalıştırmayın.
- Kaldırma ayarlarınızı ve kitaplığınızı silmez; bunlar `%APPDATA%\Swashly` klasöründe kalır.
- **Güncellemeler:** Kurulu sürüm, GitHub'da yeni bir sürüm yayımlandığında sağ altta haber verir. "İndir" deyince indirir, SHA-512 ile doğrular ve "Yeniden başlat ve kur" ile kurar; siz onaylamadan hiçbir şey indirmez. Taşınabilir sürüm yalnızca haber verir. Ayarlar → Güncellemeler'den kapatılabilir.
- **Kaynaktan çalıştırma.** Windows ve Node.js 24 LTS (24.15.0 veya daha yeni bir 24.x sürümü) ile deneyin.
  ```
  npm ci
  npm start
  ```
- **Paketleme:** `npm run dist` → `dist/` klasöründe kurulum dosyası ve taşınabilir exe. `npm run dist:store` → Microsoft Store için MSIX paketi (`.appx`); Store sürümünü Store imzalar ve günceller, uygulamanın kendi güncelleyicisi orada kapalıdır.

Ayarlar ve kitaplık bilgisi `%APPDATA%\Swashly` klasöründe tutulur (uygulamanın eski adıyla kullanılan `%APPDATA%\GrafideirFontLibrary` klasörü ilk açılışta buraya taşınır). Uygulama hiçbir veriyi dışarı göndermez; tek ağ trafiği Google Fonts kataloğu, font dosyaları ve (kapatılmadıysa) GitHub'daki sürüm denetimidir. Ayrıntılar: [PRIVACY.md](PRIVACY.md).

## Özellikler / Features

- **Font eşleştirme** · Ctrl ile iki aile seçip **Font eşleştir** düğmesine tıklayın. Başlık ve gövde için metin, stil ve boyut seçin. Önizleme fontları Windows'ta etkinleştirmez. Siz görseli kaydedene veya kopyalayana kadar metin yalnızca o oturumda kalır.
- **Kayıtlı çiftler** · **Çifti kaydet** ile tasarımınıza ad verin. Seçilen iki stil, boyutlar, satır aralığı ve zemin bu bilgisayardaki `pairings.json` dosyasında saklanır. Önizleme metni kayda girmez. Kalem simgesiyle adı değiştirin, çöp kutusuyla yalnızca seçtiğiniz kaydı silin. En fazla 200 çift saklayabilirsiniz.
- **Galeri** · İlk çiftinizi kaydettikten sonra **Galeri** ile altışar kartta kendi metninizin başlangıcını görün. Çift adı, font ailesi ve stili birlikte arayabilirsiniz. Kartlar, yerel fontları sabit örnek boyutlarında gösterir. Kayıtlı ölçülerle veya Google Fonts ile görmek için **Karşılaştır** düğmesine basın.
- **Yıldızlılar** · Kartın sağ üst köşesindeki yıldızla bir çifti işaretleyin. Yıldız bu bilgisayarda kalır ve kayıtlı çiftler listesinde de görünür. **Yıldızlılar** ile bu çiftleri süzün. İşareti kaldırmak için aynı yıldıza tekrar basın.
- **Yerel yedekler** · **Yedekler → Yedek oluştur** ile o andaki tüm kayıtlı çiftler ve yıldızları bu profildeki `pairings-backups.json` dosyasına kaydedilir. Yedekleri siz oluşturursunuz. En fazla beş tane tutabilirsiniz. Eski yedekler kendiliğinden silinmez. Yedeklerde fontların konumları bulunur. Font dosyaları ve yazdığınız metin yedeğe girmez.
- **Seçerek geri alma** · **Yedekler** listesinden tarihi seçin, değişiklikleri inceleyin ve istediğiniz satırları işaretleyip **Seçilenleri geri getir** düğmesine basın. Aynı ad ve tasarım için yalnızca kayıp yıldız eklenir. Aynı adı taşıyan farklı bir tasarım numaralı kopya olarak gelir. Adı değişmiş bir çift eski adıyla ayrı eklenir. Yedek silmek kayıtlı çiftleri etkilemez.
- **Galeri metin denetimi** · Her kartta başlık ve gövde ayrı denetlenir. Yeşil onay o alandaki tüm karakterlerin bulunduğunu gösterir. Turuncu uyarının üzerine gelerek eksik işaretleri görebilirsiniz. **Metnime uygun** ile yalnızca yazdığınız metni destekleyen yerel çiftleri görün. Aramayı ve **Yıldızlılar** seçeneğini bu filtreyle birlikte kullanabilirsiniz. Boş alanlar atlanır. Alan başına en fazla 512 farklı karakter denetlenir. Denetlenemeyen çiftler süzülmüş sonuçlara girmez.
- **Eksik fontları değiştir** · Bir dosya taşındıysa yeni klasörü kitaplığa ekleyin. Galeride **Eksik fontu olanlar** kutusunu işaretleyin. İlgili kartta **Eksik fontları değiştir** ile her eksik alan için aile ve stil seçin. **Değiştir** kaydı günceller. Sağlam stiller, ölçüler, zemin ve font dosyaları korunur. Tasarımı önizlemeye geçirmek için **Uygula** düğmesine basın.
- **İki tasarımı karşılaştırma** · Kayıtlı bir çift seçip **Karşılaştır** düğmesine basın. İlk önizlemeye yazdığınız metin diğerinde de görünür. Dar pencerede tasarımlar alt alta gösterilir. **Uygula** ile kayıtlı düzeni mevcut metninize geçirin. Bir stil kitaplıkta yoksa seçim korunur ve eksik alan belirtilir.
- **Görsel al** · Satır aralığının yanındaki düğmeyle çıktıyı inceleyin. **Gerçek boyut · %100** ile ayrıntılara bakın. **PNG kaydet** ile bir konum seçin veya **Görseli kopyala** ile panoya alın. Otomatik boyutta tek tasarım 1.440 piksel, **Yan yana** karşılaştırma 2.880 piksel genişliğindedir. Yükseklik yazınıza göre en çok 5.400 piksel olur.
- **Görsel boyutu** · Tek tasarımda kare (1080 × 1080), dikey gönderi (1080 × 1350), hikâye (1080 × 1920) veya yatay (1920 × 1080) seçin. Metin gerekirse %60 ölçeğe kadar küçülür. Yine sığmazsa yazıyı kısaltın veya **Otomatik** seçin. Metin kırpılmaz.
- **Renkler ve hizalama** · Tek tasarımda metni sola, ortaya veya sağa hizalayın. Altı hazır paletten birini seçin ya da yazı ve zemin rengini ayrı ayarlayın. Renk kutusuna tıklayabilir veya `#143853` gibi altı basamaklı bir kod girebilirsiniz. Yazı ve zemin birbirine çok yakın tonlardaysa uyarı görünür.
- **Saydam zemin** · Tek tasarımda yalnızca yazıyı almak için işaretleyin. Kareli desen önizlemeye özeldir. Normal zeminde **Font bilgileri** ile aile, stil ve seçilen boyut satırlarını açıp kapatabilirsiniz. Görselde yazdığınız metin görünür. Font dosyaları eklenmez.
- **Son düzeni kullan** · Tek görseli kaydedin veya kopyalayın. Eşleştirme sayfasından ayrılmadan yazınızı veya fontları değiştirin. **Görsel al → Son düzeni kullan** ile önceki ölçüyü, renkleri, hizalamayı, saydamlık ve font bilgisi tercihlerini uygulayın. Bu seçimler sayfadan ayrılınca silinir ve kayıtlı çifti değiştirmez.
- **Düzeni kaydet** · **Görsel al** penceresinde tek tasarımın ayarlarına ad verin. PNG kaydetmeden de kullanabilirsiniz. En fazla 24 düzen bu bilgisayarda `image-layouts.json` dosyasında saklanır. Her düzen ölçü, renkler, hizalama, saydamlık ve font bilgilerini gösterme tercihini içerir. Yazınız, font çiftiniz ve yazı boyutlarınız değişmez. Düzenler eşitlenmez ve çift yedeklerine girmez.
- **Düzenlerim** · Swashly’yi yeniden açtıktan sonra da aynı ayarlara ulaşabilirsiniz. Bir sayfada altı düzeni yeni metniniz ve fontlarınızla inceleyin. Uygulamak için önizlemeye tıklayın. **Düzeni geri al** ile son uygulamadan önceki geçerli ayarlara dönün. Metin sığmazsa başka bir ölçü seçin.
- **Düzenleri yönetme** · Kalemle adı değiştirin. Açık görselin ayarlarını bir kayda geçirmek için o karttaki **Güncelle** düğmesini kullanın. Çöp kutusu yalnızca seçili düzeni siler. Güncelleme ve silme için onay istenir.
- **Benzer fontlar** · Yerel bir aileye sağ tıklayıp **Benzer fontlar** seçeneğini açın. Oklarla üçer üçer gezdiğiniz kartlar, seçtiğiniz başlık veya gövde metninden bir örnek gösterir. Bir karta tıklayınca yalnızca ilgili font değişir. Sıralama en az iki ortak ölçüye dayanan yaklaşık bir karşılaştırmadır.
- **Metnime uygun** · **Benzer fontlar** bölümünde **Başlık için** veya **Gövde için** seçeneğini belirleyin. **Metnime uygun** kutusunu işaretleyince yalnızca o yazıdaki tüm karakterleri içeren yerel öneriler kalır. Örneğin “Kadıköy → Karaköy” için ok işareti bulunmayan fontlar elenir. Oklarla ilerledikçe yeni adaylar denetlenir. Tüm adaylar denetlendiğinde toplam sayı belli olur. Kutuyu kapatarak taramayı durdurabilirsiniz.
- **Font seçimini geri alma** · Üstteki kıvrık oklarla son 20 font değişikliğini geri alabilir veya yineleyebilirsiniz. Normal font seçimlerinde boyutlar, satır aralığı ve zemin korunur. Kayıtlı bir çift uygularsanız onunla değişen görünümü de aynı adımda geri alabilirsiniz. Yazınız korunur. Yeni bir seçimle açtığınızda veya **Sıfırla** düğmesine bastığınızda geçmiş temizlenir.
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
- **Renk temaları.** Sistem (Windows görünümünü izler), Grafit, Açık, Gece mavisi, Nord, Gül, Orman ve Kâğıt.
- **Işık ve hareket.** Ayarlar › Görünüm bölümünde Sade, Stüdyo (varsayılan) veya Canlı seçin. Windows’ta animasyonları kapattığınızda seçiminiz saklanır ve hareketler durur.
  *Choose Minimal, Studio (default) or Vivid under Settings › Appearance › Light and motion. Swashly respects the Windows animation setting.*
- **Sistem tepsisi ve başlangıç** — pencere kapatılınca saatin yanındaki simgede çalışmaya devam eder (ayarlardan kapatılabilir); izleme klasörü işlemeyi sürdürür. İsteğe bağlı: Windows açılınca tepside başlar; çıkınca etkin fontları Windows'tan kaldırır.
- **Türkçe ve İngilizce arayüz** — Windows diline göre kendiliğinden seçilir, Ayarlar'dan değiştirilebilir. *English UI: picked from the Windows language, changeable in Settings.*

## Notlar / Notes

- Bu proje bağımsızdır; başka bir font yöneticisi ürünü veya Google ile bağlantılı değildir ve onlar tarafından desteklenmemektedir.
- *This project is independent and is not affiliated with or endorsed by Google or any other font manager vendor.*
- Arayüzde kullanılan Instrument Sans, Newsreader ve JetBrains Mono, [SIL Open Font License 1.1](renderer/fonts/LICENSES.txt) ile pakete dahildir. [Örnekleri ve lisansı](docs/screenshots/arayuz-yazi-tipleri.png) Ayarlar › Hakkında bölümünde çevrimdışı inceleyebilirsiniz. Google Fonts kataloğundaki ve kendi klasörlerinizdeki fontların ayrı lisansları vardır.
  *Swashly includes Instrument Sans, Newsreader and JetBrains Mono for its interface. View samples and the license offline under Settings › About.*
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
npm test                 # yayın ayarları, temel işlevler, güvenlik, senkron ve çökme testleri
npm run test:stress      # yoğun kullanım: toplu etkinleştirme, eşzamanlı istekler, 300 MB belge, arayüz (~3 dk)
npm run test:packaged    # hepsi, paketlenmiş uygulamaya karşı (önce npm run dist)
npm run test:installer -- --yes   # kurulum dosyasını gerçekten kurar, açar ve kaldırır (CI'da her seferinde çalışır)
npm run test:upgrade -- --yes     # eski adla yayımlanan 1.1.2'yi kurar, yeni sürümü üzerine kurar, taşımayı denetler (CI'da çalışır)
node test/run.js crash   # adında "crash"/"çökme" geçen testler; --verbose ile ayrıntılı çıktı, --keep ile geçici klasör kalır
```

| Dosya | Neyi denetler |
|---|---|
| `smoke.test.js` | Açılış, tarama, etkinleştirme, Bilgi sekmesi, kopyalama, CSS |
| `design.test.js` | Logo ve görev çubuğu simgeleri, temalar, ışık ve hareket, dar görünüm, arayüz yazı tipleri ve lisans metni |
| `security.test.js` | Dosya çalıştırma (RCE), `fontfile://` protokolünden dosya sızması, ayar dayatma, dış siteye gezinme, geçersiz IPC |
| `hostile-fonts.test.js` | XSS içeren adlar, yön değiştirme karakterleri, bozuk/rastgele/boş dosyalar, TTC bombası |
| `sync.test.js` | Kötü niyetli senkron dosyası, prototip kirletme, çoğalan koleksiyonlar |
| `features.test.js` | İngilizce arayüzde Türkçe metin kalmaması, çeviri sözlüğünün eksiksizliği, dil ayarı, değişken font eksenleri, karşılaştırma, sistem tepsisi |
| `discovery.test.js` | Yerel ölçüler, filtreler, benzerlik sırası, eşleştirme ve otomatik klasör içindeki eşitleme klasörü |
| `pair-match.test.js` | Metne uygun öneriler, sayfa sırası, iptal, okuma hatası, seçim geçmişi, dar görünüm ve iki dil |
| `pair-saved.test.js` | Kayıtlı çiftler, canlı karşılaştırma, eksik font ve karakterler, yazı gizliliği, kayıt hatası ve geri alma |
| `pair-gallery.test.js` | Kayıtlı çiftlerde arama, kartlar, sayfalama, eksik stil değişimi, canlı tarama ve dar görünüm |
| `pair-filter.test.js` | Yıldızlı çiftler, metnin iki alanını birlikte süzme, klavye odağı, eksik karakterler, tarama ve kayıt hatası |
| `pair-backup.test.js` | Yerel yedekler, seçerek geri alma, yıldızlar, ad çakışmaları, sınırlar ve yazma hataları |
| `pair-coverage.test.js` | Eksik karakterler, Türkçe birleşik harfler, uzun metin, önerilerde sayfa geçişi, klavye ve iki dil |
| `organize.test.js` | Klasör ağacı, alt koleksiyonlar, 1.4.0 kitaplığı ve senkron dosyasıyla uyum, eski sürüm açılıp kapatılınca düzenin geri gelmesi, bozuk ağaçlar |
| `familyfix.test.js` | Aile adını düzeltme: kayıt, senkron, eski sürüm, yeniden adlandırma, aileye katılma, stil önerisi, etiketler, CSS ve belgelerde özgün ad |
| `crash.test.js` | Bozuk, yanlış biçimli, salt okunur ayar ve önbellek dosyalarıyla açılış (8 durum) |
| `stress.test.js` | 120 font toplu etkinleştirme, 40 eşzamanlı istek, 300 MB belge, arama/kaydırma/glif araması, 10.000 font / 1.000 alt klasör ve 1.000 koleksiyonluk kenar çubuğu |

Testler etkinleştirdikleri fontları sonunda Windows'tan kaldırır ve geçici klasörleri siler. Metin ve görsel kopyalama denemeleri geçici profili kullanır. Windows panosu korunur. Yoğun kullanım testleri ~300 MB geçici dosya yazar ve Windows'un font ekleme hızı nedeniyle birkaç dakika sürer.

*Tests launch the real app with a throwaway profile and check the results. Windows only. Run `npm test` before every release; `npm run test:stress` and `npm run test:packaged` for larger changes.*

## Sürüm yayınlama / Releasing

Derleme ve sürüm oluşturma GitHub Actions ile otomatiktir:

- **CI** (`.github/workflows/ci.yml`): her gönderimde ve çekme isteğinde testleri çalıştırır, exe'yi derler, paketlenmiş uygulamayı da test eder, Microsoft Store paketini derleyip denetler. Exe, Actions sayfasında 14 gün indirilebilir kalır.
- **Release** (`.github/workflows/release.yml`): `v1.2.3` biçiminde bir etiket gönderildiğinde testleri çalıştırır, exe'yi derler ve notları hazır bir **taslak** sürüm oluşturur. Notlar `CHANGELOG.md`'den alınır; dosya boyutu ve SHA-256 otomatik eklenir. Microsoft Store paketi (`.appx`) de derlenir, `scripts/check-appx.ps1` ile kimliği ve sürümü denetlenir ve iş akışının Actions sayfasında 90 gün saklanır.

Yeni sürüm için:

1. `CHANGELOG.md`'nin en üstüne `## [1.0.2] – Başlık` bölümünü yazın (Türkçe notlar ve kısa bir `### English` bölümü).
2. Sürümü güncelleyin: `npm version 1.0.2 --no-git-tag-version` (`package.json` ve `package-lock.json`).
3. Önce çalışma dalını gönderin. `test-and-build` başarıyla tamamlanınca doğrulanan kaydı `main` dalına alın. Ana dalın testlerinden sonra depo yöneticisi olarak etiket oluşturup gönderin. Önceki etiketler değiştirilemez.
   ```
   git tag v1.0.2
   git push origin v1.0.2
   ```
4. Actions'taki **Release** iş akışı bitince (~10 dk) GitHub → **Releases**'ta taslak sürüm belirir. İki EXE dosyasını, kurulumun .blockmap dosyasını, latest.yml içeriğini ve iki dilde notları doğrulayın. **Publish release** ile yayımlanınca dosyalar ve etiket kilitlenir.
5. Microsoft Store: aynı iş akışının sayfasında, en alttaki **Artifacts** bölümünden `Store-paketi-1.0.2`'yi indirip zip'ten çıkarın. Partner Center → Swashly → **Update** (yeni gönderim) → **Packages**'a yükleyin, gerekirse "What's new" alanını doldurup **Submit for certification**'a basın. Ayrıntılar: [docs/store/listing.md](docs/store/listing.md).

Etiket `package.json` sürümüyle eşleşmezse, `CHANGELOG.md`'de bölüm yoksa ya da bir test başarısız olursa sürüm oluşturulmaz.

*Releases are built by GitHub Actions: push a `vX.Y.Z` tag matching `package.json` with a `CHANGELOG.md` section, and a draft release with the exe and its SHA-256 appears under Releases. The Microsoft Store package is checked and kept as a workflow artifact for 90 days.*

## Katkı / Contributing

Hata bildirimi, öneri ve çekme isteklerine açığız; ayrıntılar [CONTRIBUTING.md](CONTRIBUTING.md)'de. Güvenlik açıkları için [SECURITY.md](SECURITY.md).

*Bug reports, ideas and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). For vulnerabilities see [SECURITY.md](SECURITY.md).*

## Lisans / License

[MIT](LICENSE). Bağımlılıklar (Electron, fontkit, koffi) da MIT lisanslıdır.
