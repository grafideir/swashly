# Sürüm geçmişi / Changelog

Her sürüm `## [sürüm] – başlık` satırıyla başlar. GitHub'daki sürüm notu bu bölümden otomatik
oluşturulur; dosya boyutu ve SHA-256 değeri derleme sırasında eklenir. Yeni sürüm için önce
buraya bir bölüm ekleyin, `package.json` içindeki sürümü güncelleyin, sonra etiketi gönderin
(ayrıntılar README'nin "Sürüm yayınlama" bölümünde).

## [1.8.0] – İsviçre Seramik ve Mürekkep

### Yenilikler
- **Yeni görünüm.** Swashly’nin yeni simgesi, yazı tipleri ve mercan vurguları listeden font eşleştirmeye kadar tüm arayüzde yerini aldı. Sekiz tema arasından seçiminizi küçük önizlemelerle yapın.
- **Işık ve hareket.** Ayarlar › Görünüm bölümünde yumuşak geçişler için **Stüdyo**, daha belirgin ışık için **Canlı**, hareketsiz bir arayüz için **Sade** seçin. Varsayılan seçenek Stüdyo. Windows’ta animasyonları kapattığınızda Swashly seçiminizi saklar ve hareketleri durdurur.
- **Etkileşimler.** Kartlarda ışık imleci izler. Sekme işareti yeni seçime kayar. Bir fontu etkinleştirdiğinizde satırda veya kartta kısa bir mercan parıltısı görünür.
- **Çevrimdışı yazı tipleri.** Instrument Sans, Newsreader ve JetBrains Mono uygulamayla gelir. Örnekleri ve lisans metnini Ayarlar › Hakkında bölümünde inceleyebilirsiniz.
- **Windows simgeleri.** Mağaza paketine açık ve koyu görev çubukları için beş boyutta arka plansız simgeler eklendi.
- **Güncelleme güvenliği.** Uygulama içi güncellemelerde indirme adresi değiştiğinde hassas bağlantı bilgilerinin korunması güçlendirildi.

### English
- **A new look.** Swiss Ceramic and Ink brings a new app icon, typography and coral accents to the entire interface, from the font list to font pairing. Preview all eight themes in Settings.
- **Light and motion.** Under Settings › Appearance, choose **Studio** (the default) for soft transitions, **Vivid** for brighter highlights or **Minimal** for a still interface. When animations are off in Windows, Swashly keeps your preference and pauses motion.
- **Visual feedback.** Highlights follow your pointer across cards. The tab indicator slides into place, and activating a font briefly lights up its row or card in coral.
- **Offline typefaces.** Instrument Sans, Newsreader and JetBrains Mono are included with the app. View samples and the license under Settings › About.
- **Windows icons.** The Store package now includes unplated icons in five sizes for both light and dark taskbars.
- **Update security.** The updater now better protects sensitive request headers when a download is redirected.

## [1.7.0] – Kayıtlı font çiftleri ve yan yana karşılaştırma

### Yenilikler
- **Çifti kaydet.** Başlık ve gövde stillerini boyutları, satır aralığı ve zeminle birlikte adlandırıp saklayın. Çiftler bu bilgisayarda kalır. Örnek metin çift kaydına girmez.
- **Galeri.** Kayıtlı çiftleri ad, font ve stile göre arayın. Yerel fontları kendi yazınızla altışarlı kartlarda görün. Eksik fontu olan çiftleri süzüp yalnızca kayıp stilleri değiştirin.
- **Yıldızlılar ve metin uyumu.** Beğendiğiniz çiftlere yıldız ekleyin. Galeri kartlarında başlıkta ve gövdede eksik işaretleri görün. **Metnime uygun** ile yazınızı destekleyen yerel çiftleri bulun.
- **Yedekler.** Kayıtlı çiftleriniz ve yıldızlarınız için bu bilgisayarda beş yedek tutabilirsiniz. Geri getireceğiniz çiftleri ve yıldızları seçin. Aynı adlı farklı tasarımlar ayrı kopyalar halinde saklanır.
- **Karşılaştır.** Kayıtlı çiftle geçerli seçimi yan yana görün. Metni değiştirdiğinizde iki önizleme de güncellenir. Dar pencerede tasarımlar alt alta gelir. Kayıtlı yerel stillerde eksik harfler ayrıca gösterilir.
- **Görsel al.** Tek tasarımı veya yan yana karşılaştırmayı gerçek boyutta inceleyin, PNG olarak kaydedin ya da panoya kopyalayın. Font adlarını ve boyutlarını ekleyebilir veya tek tasarımda yalnızca yazıyı saydam zeminle alabilirsiniz.
- **Görsel düzeni.** Tek tasarımda kare, dikey gönderi, hikâye veya yatay ölçülerden birini seçin. Altı palet veya kendi renklerinizle metni hizalayın. Yazı gerektiğinde küçülür. Kontrast düşükse veya metin sığmazsa uyarı alırsınız. Aynı sayfada son düzeni yeni yazıya uygulayabilirsiniz.
- **Düzenlerim.** Tekli görseller için en fazla 24 düzeni adlandırıp bu bilgisayarda saklayın. Kendi metninizle altı önizlemeyi bir arada görün. Bir tıkla düzen uygulayın veya önceki ayarlara dönün. Güncelleme ve silme onay gerektirir.
- **Uygula ve geri al.** Kaydettiğiniz font çiftini metninize uygulayın veya tek adımda önceki seçime dönün. Bir font eksikse mevcut seçiminiz korunur. Çiftleri yeniden adlandırabilir ve font dosyalarına dokunmadan silebilirsiniz.

### English
- **Save pair.** Name a heading and body combination and keep both styles, sizes, line spacing and background on this computer. Your preview text is never saved with the pair.
- **Gallery.** Search saved pairs by name, font and style. Preview your text in local fonts on six cards per page. Filter pairs with missing fonts and replace only the missing styles.
- **Stars and text support.** Star your favorite pairs. Gallery cards flag missing characters separately for the heading and body. Select **Supports my text** to find local pairs that cover both.
- **Backups.** Keep up to five local backups of your saved pairs and stars. Choose which pairs and stars to restore. Different designs with the same name are kept as separate copies.
- **Compare.** See the current design and a saved pair side by side. Both previews update as you type and stack in narrow windows. Missing characters in saved local styles are flagged separately.
- **Export image.** Inspect a design or a side-by-side comparison at actual size, save it as a PNG or copy it to the clipboard. Include font names and sizes, or export just the text on a transparent background for a single design.
- **Image layout.** Choose square, portrait post, story or landscape dimensions for a single design. Align your text and use one of six palettes or your own colors. Text scales down as needed. Warnings highlight low contrast or text that still does not fit. Reuse the last layout on the same pairing page.
- **My layouts.** Save up to 24 named layouts for single images on this computer. Preview six at a time using your current text. Click to apply a layout or undo the last selection. Updating or deleting a layout requires confirmation.
- **Apply and undo.** Apply a saved font pair to your text or return to the previous selection in one step. If a font is missing, your current selection stays intact. Rename or delete pairs without changing any font files.

## [1.6.0] – Font eşleştirme, benzer fontlar ve yerel ölçüler

### Yenilikler
- **Font eşleştirme.** Ctrl ile iki aile seçip **Font eşleştir** düğmesine tıklayın. Başlık ve gövde metnini kendiniz yazabilir, stilleri ve boyutları ayrı ayrı değiştirebilirsiniz. Fontların yerini değiştirin, satır aralığını ayarlayın ve açık ya da koyu zeminde deneyin. Örnek metin yalnızca bu oturumda kalır.
- **Benzer fontlar.** Yerel bir aileye sağ tıklayın. En az iki ortak ölçüye göre sıralanan önerileri kendi metninizle üçer üçer inceleyin. Bir karta tıkladığınızda yalnızca seçtiğiniz başlık veya gövde fontu değişir.
- **Metnime uygun.** Başlık veya gövde metninin tüm karakterlerini içeren yerel önerileri süzün. Yeni sayfaya geçtikçe fontlar benzerlik sırasına göre denetlenir.
- **Geri al ve yinele.** Eşleştirme ekranındaki üst oklarla son 20 font seçimi arasında geçiş yapın. Yazınız ve görünüm ayarlarınız korunur.
- **Eksik karakterler.** Başlık ve gövdede seçtiğiniz yerel stiller ile öneri kartları, metninizdeki hangi işaretleri içermediklerini gösterir. Her metinde 512 farklı karaktere kadar denetim yapılır.
- **Yerel font ölçüleri.** Filtrelerde küçük x harfinin yüksekliği, ortalama harf genişliği ve ince ile kalın çizgi arasındaki fark için sınır koyabilirsiniz. Eski kitaplıkta eksik ölçüler arka planda tamamlanır.

### English
- **Font pairing.** Ctrl-click two families and choose **Pair fonts**. Type a headline and body text, set their styles and sizes separately, swap the fonts, adjust line spacing and try both light and dark backgrounds. Preview text lasts for the current session only.
- **Similar fonts.** Right-click a local family and browse suggestions three at a time using your own text. Suggestions are ranked by at least two shared measurements. A click changes only the selected heading or body font.
- **Supports my text.** Limit local suggestions to fonts that contain every character in the heading or body. More fonts are checked in similarity order as you browse.
- **Undo and redo.** Use the top arrows in Font pairing to revisit up to 20 font choices without changing your text or layout.
- **Missing characters.** See which characters are missing from the local styles used for your heading, body and suggestions. Each text is checked for up to 512 distinct characters.
- **Local measurements.** Filter by x-height, average letter width and stroke contrast. Missing measurements in existing libraries are filled in the background.

## [1.5.0] – Klasör ağacı, alt koleksiyonlar, aile adını düzeltme

### Yenilikler
- **Klasör ağacı.** Kenar çubuğunda bir kitaplık klasörünün yanındaki oka tıklayınca alt klasörleri açılır. Bir alt klasöre tıklayınca yalnızca o klasördeki ve altındaki fontlar görünür; sayılar alt klasörleri de kapsar. Yalnızca font bulunan klasörler gösterilir ve hangi klasörlerin açık olduğu hatırlanır. Alt klasörün sağ tık menüsünden bütün fontları etkinleştirilebilir, klasör Gezgin'de açılabilir ya da font dosyaları dışa aktarılabilir.
- **Alt koleksiyonlar.** Bir koleksiyona sağ tıklayıp **Alt koleksiyon ekle…**'yi seçin (en fazla 5 düzey). Üst koleksiyona tıklayınca alt koleksiyonlarındaki fontlar da görünür ve sayılır. Koleksiyonlar sağ tık › **Taşı** ile ya da sürükleyerek başka bir koleksiyonun altına alınır; **Koleksiyonlar** başlığına bırakılan koleksiyon üst düzeye çıkar. Silinen koleksiyonun alt koleksiyonları silinmez, bir üst düzeye çıkar. **Koleksiyona ekle** menüleri alt koleksiyonları yoluyla gösterir (ör. "Müşteri A › Logo").
- **Aile adını düzeltme.** Yanlış gruplanan bir aileye sağ tıklayıp **Aile adını düzelt…**'i seçin. Yazdığınız ad var olan bir aileyle aynıysa stiller o aileye katılır ve stil adı önerilir ("Roboto Light" ailesinin "Italic" stili "Roboto"ya katılınca "Light Italic" olur). Ayrıntı sayfasının Stiller sekmesinde tek bir stil başka aileye taşınabilir ya da stil adı düzeltilebilir. **Özgün ada döndür** düzeltmeyi geri alır. Düzeltilen ad yalnızca Swashly'de görünür: font dosyasına dokunulmaz; diğer programlar, CSS çıktısı ve belgelerden otomatik etkinleştirme özgün adı kullanır. Arama iki adı da bulur, Bilgi sekmesi özgün adı gösterir. Etiketler aileyle birlikte taşınır; düzeltmeler senkron klasörüyle diğer bilgisayarlara da geçer.

### Eski sürümlerle birlikte kullanım
- 1.5.0'a güncellemek hiçbir koleksiyonu, favoriyi ya da etiketi değiştirmez.
- Aynı senkron klasörünü Swashly'nin eski bir sürümüyle kullanan bilgisayarlar alt koleksiyonları "Müşteri A › Logo" gibi düz adlarla görür. Koleksiyonlar çoğalmaz; eski sürümde eklenen fontlar 1.5.0'da doğru alt koleksiyona gelir. Düzeltilmiş aile adları eski sürümde özgün adlarıyla görünür.
- Aynı bilgisayarda eski bir sürüm (ör. taşınabilir 1.4.0) açılıp kapatılsa da alt koleksiyon düzeni ve düzeltilmiş adlar korunur; yalnızca kenar çubuğunda hangi klasör ve koleksiyonların açık olduğu bilgisi sıfırlanabilir.

Bu sürüm 1.1.x, 1.2.0, 1.3.0 ve 1.4.0 kurulu olanlara uygulama içinden gelir.

### English
- **Folder tree.** Click the arrow next to a library folder in the sidebar to open its subfolders. Clicking a subfolder shows only the fonts in it and below it; counts include subfolders. Only folders that contain fonts are listed, and Swashly remembers which ones are open. A subfolder's right-click menu can activate all its fonts, open it in Explorer or export its font files.
- **Subcollections.** Right-click a collection and choose **Add subcollection…** (up to 5 levels). Clicking a parent collection also shows and counts the fonts in its subcollections. Move collections with right-click › **Move to** or by dragging them onto another collection; drop one on the **Collections** heading to make it top level. Deleting a collection moves its subcollections up one level instead of deleting them. **Add to collection** menus show subcollections by path (e.g. "Client A › Logo").
- **Fix family names.** Right-click a wrongly grouped family and choose **Fix family name…**. If the name matches an existing family, the styles join it and a style name is suggested ("Roboto Light" "Italic" joining "Roboto" becomes "Light Italic"). In the details page's Styles tab you can move a single style to another family or fix its style name. **Restore original name** undoes a fix. Fixed names are shown only in Swashly: font files are never changed, and other programs, CSS output and document auto-activation keep using the original names. Search finds both names, and the Info tab shows the original ones. Tags move with the family, and fixes travel to your other computers through the sync folder.
- **Older versions.** Upgrading changes no collection, favorite or tag. Computers on an older Swashly sharing the same sync folder see subcollections as flat names like "Client A › Logo"; nothing is duplicated, and fonts added there arrive in the right subcollection. Running an older version on the same computer keeps your subcollections and fixed names; only the open/closed state of sidebar trees may reset.

## [1.4.0] – OpenType, Şelale, canlı klasörler, başlangıç

### Yenilikler
- **OpenType sekmesi.** Ayrıntı sayfasında fontun desteklediği OpenType özellikleri (bağlamalar, eski stil rakamlar, küçük büyük harfler, kesirler, stil setleri…) kart olarak listelenir. Her kartta özelliğin ne yaptığını gösteren kısa bir örnek vardır; anahtarı açıp kapatınca önizleme anında değişir. Seçimler `font-feature-settings` olarak CSS'e kopyalanabilir.
- **Şelale.** Ayrıntı sayfasındaki yeni **Şelale** sekmesi aynı metni 120 px'ten 10 px'e kadar 13 boyutta alt alta gösterir; fontun küçük ve büyük boyutlarda nasıl durduğu tek bakışta görünür. Stiller listesinde bir stile çift tıklayınca o stilin Şelale'si açılır.
- **Satır aralığı.** Önizleme renkleri menüsünde (palet düğmesi) yeni bir **Satır aralığı** kaydırıcısı var (0,8–2). Liste, ızgara, karşılaştırma ve Şelale buna göre çizilir.
- **Sistem teması.** Tema listesinin başında yeni **Sistem** seçeneği var: Swashly, Windows'un açık / koyu moduna uyar ve Windows'ta mod değişince kendiliğinden geçer. Yeni kurulumlarda varsayılan budur; daha önce Swashly kullananlarda seçili tema değişmez.
- **Windows açılınca başlat.** Ayarlar › Başlangıç ve tepsi › **Açılışta başlat**. Swashly oturum açılınca tepside sessizce başlar; etkin fontlar ve izleme klasörü hazır olur. Tepsi kapalıysa pencere simge durumunda açılır. Uygulama kaldırılınca bu kayıt da silinir. Microsoft Store sürümünde bu ayar henüz yok.
- **Çıkınca fontları kapat.** İsteğe bağlı (Ayarlar › Başlangıç ve tepsi). Açıksa, Swashly tamamen kapanınca bu oturumda etkinleştirilen fontlar Windows'tan kaldırılır; etkin listeniz korunur ve bir sonraki açılışta fontlar yeniden yüklenir. Windows kapanırken ve güncelleme kurulurken uygulanmaz.
- **Canlı klasörler.** Kitaplıktaki bir klasöre font eklediğinizde, sildiğinizde ya da içine bir klasör taşıdığınızda liste birkaç saniye içinde kendiliğinden güncellenir; **Yeniden tara**'ya gerek kalmaz. Seçiminiz ve kaydırma konumunuz korunur, kısa bir bildirim neyin değiştiğini söyler. Klasörden silinip geri gelen etkin bir font yeniden etkinleştirilir.
- **Otomatik etkinleştirme klasörü.** Bir klasörün sağ tık menüsünden (ya da Ayarlar › Font klasörleri'nden) **Yeni fontları otomatik etkinleştir**'i açın: o andan sonra klasöre gelen fontlar kendiliğinden etkinleşir, önceden duranlar etkinleşmez. Swashly kapalıyken gelen fontlar bir sonraki açılışta etkinleşir. Kenar çubuğunda bu klasörlerin yanında küçük bir işaret görünür. Güvenlik için senkron klasöründe ve onun içindeki klasörlerde kullanılamaz. Otomatik etkinleştirdiğiniz bir klasörün içinde eşitleme klasörü varsa, eşitleme klasörüne veya onun altına gelen yeni fontlar kapalı kalır.

Bu sürüm 1.1.x, 1.2.0 ve 1.3.0 kurulu olanlara uygulama içinden gelir.

### English
- **OpenType tab.** The details page lists the OpenType features a font supports (ligatures, old-style figures, small caps, fractions, stylistic sets…) as cards, each with a short sample. Toggle a card and the preview changes at once; copy the result as `font-feature-settings` CSS.
- **Waterfall.** A new **Waterfall** tab shows the same text in 13 sizes from 120 px down to 10 px. Double-click a style in the Styles list to open its waterfall.
- **Line height.** The preview colors menu (palette button) has a new **Line height** slider (0.8–2), used by the list, grid, compare and waterfall views.
- **System theme.** A new **System** theme follows the Windows light / dark mode and switches when Windows does. It is the default for new installs; existing users keep their theme.
- **Start with Windows.** Settings › Startup and tray › **Start at sign-in**. Swashly starts quietly in the tray, so active fonts and the watch folder are ready. Without the tray icon the window opens minimized. Uninstalling removes the entry. Not available in the Microsoft Store version yet.
- **Turn fonts off on exit.** Optional (Settings › Startup and tray). When on, fonts activated in this session are removed from Windows when Swashly quits; your active list is kept and loaded again next time. Skipped when Windows shuts down and while an update installs.
- **Live folders.** When you add or delete fonts in a library folder, or move a folder into it, the list updates by itself within a few seconds, with no rescan. Your selection and scroll position stay, and a short notice says what changed. An active font that comes back to the folder is activated again.
- **Auto-activate folder.** Turn on **Activate new fonts automatically** in a folder's right-click menu (or in Settings › Font folders): fonts added to the folder from then on are activated automatically, fonts already there are not. Fonts added while Swashly was closed are activated at the next start. A small mark appears next to such folders in the sidebar. For safety it is not available in the sync folder or folders inside it. New fonts in a sync folder or its subfolders stay inactive even when the parent folder has automatic activation enabled.

## [1.3.0] – İngilizce arayüz, karşılaştırma, değişken fontlar, sistem tepsisi

### Yenilikler
- **İngilizce arayüz.** Swashly artık Türkçe ve İngilizce. Dil, Windows diline göre kendiliğinden seçilir; Ayarlar › Dil bölümünden değiştirilebilir. Daha önce Swashly kullananlarda arayüz Türkçe kalır.
- **Fontları karşılaştırma.** Birden çok aileyi seçip **Karşılaştır**'a basın (seçim çubuğunda, sağ tık menüsünde ve koleksiyon menüsünde). 2–8 aile aynı metin ve boyutla alt alta gösterilir. Her satırda stil seçilebilir. **Üst üste** görünümünde her font ayrı renkte, aynı çizgi üzerinde çizilir; harf biçimlerinin farkı bir bakışta görünür.
- **Değişken font eksenleri.** Yerel değişken fontların ayrıntı sayfasında yeni **Eksenler** sekmesi var. Kalınlık, genişlik, eğim gibi her eksen için bir kaydırıcı bulunur ve önizleme anında değişir. Ayarlanan değerler `font-variation-settings` olarak CSS'e kopyalanabilir.
- **Sistem tepsisi.** Pencereyi kapattığınızda Swashly saatin yanındaki simgede çalışmaya devam eder ve izleme klasörü belgeleri işlemeyi sürdürür. Simgeye tıklayınca pencere açılır. Sağ tık menüsünde **Tüm etkin fontları devre dışı bırak** ve **Çıkış** var. İstemiyorsanız Ayarlar › Sistem tepsisi'nden kapatabilirsiniz.

Bu sürüm 1.1.x ve 1.2.0 kurulu olanlara uygulama içinden gelir.

### English
- **English interface.** Swashly now comes in English and Turkish. The language follows Windows and can be changed in Settings › Language. Existing users keep the Turkish interface.
- **Compare fonts.** Select several families and choose **Compare** (selection bar, right-click menu or collection menu). See 2–8 families with the same text and size, stacked, or **overlaid** in separate colors on one baseline. Each row has its own style picker.
- **Variable font axes.** Local variable fonts get a new **Axes** tab with a slider for each axis (weight, width, slant…). The preview updates instantly, and the values can be copied as `font-variation-settings` CSS.
- **System tray.** Closing the window keeps Swashly running in the notification area, so the watch folder keeps working. Click the icon to open the window; right-click it to deactivate all fonts or quit. You can turn this off in Settings › System tray.

## [1.2.0] – Yeni ad: Swashly

Uygulamanın adı **GrafideirFontLibrary** iken **Swashly** oldu. Özellikler aynı; yalnızca ad değişti.

### Değişenler
- Uygulama, kısayollar, kurulum dosyası ve pencere başlığı artık "Swashly" adını taşıyor.
- Ayarlarınız ve kitaplığınız ilk açılışta eski klasörden (`%APPDATA%\GrafideirFontLibrary`) yenisine (`%APPDATA%\Swashly`) kendiliğinden taşınır. Hiçbir şey yapmanız gerekmez.
- Kurulu uygulama eski kurulumun üzerine güncellenir; Başlat menüsü ve masaüstü kısayolları yeni adla yenilenir. Uygulamalar listesinde tek bir "Swashly" kalır.
- Senkron klasöründeki dosyanın adı `swashly-sync.json` oldu. Eski sürümü kullanan bir bilgisayar da aynı klasörle eşitleniyorsa eski adlı dosya da güncel tutulur; bütün bilgisayarlar güncellenince `grafideir-sync.json` silinebilir.
- GitHub deposunun yeni adresi: https://github.com/grafideir/swashly (eski adres yeni adrese yönlenir).

Bu sürüm 1.1.x kurulu olanlara uygulama içinden gelir.

### English
- The app is now called **Swashly** (formerly GrafideirFontLibrary). Features are unchanged.
- Your settings and library move automatically from `%APPDATA%\GrafideirFontLibrary` to `%APPDATA%\Swashly` on first launch.
- The installed app updates in place; Start menu and desktop shortcuts are renamed, and one "Swashly" entry remains in Installed apps.
- The sync file is now `swashly-sync.json`. If a computer still on the old version syncs with the same folder, the old `grafideir-sync.json` is kept up to date too.
- New repository address: https://github.com/grafideir/swashly (the old address redirects).

## [1.1.2] – Küçük düzeltmeler

### Düzeltmeler
- Güncelleme indirilirken hata günlüğüne (`error.log`) yazılan gereksiz "disableWebInstaller" uyarısı kaldırıldı.

### Proje
- README'ye ekran görüntüleri eklendi.
- Hata bildirimi ve öneri formları, katkı rehberi (`CONTRIBUTING.md`) ve güvenlik politikası (`SECURITY.md`) eklendi.

Bu sürüm 1.1.0 veya 1.1.1 kurulu olanlara uygulama içinden gelir.

### English
- Removed a needless "disableWebInstaller" warning that was written to the error log on every update download.
- Added screenshots to the README, issue forms, a contributing guide and a security policy.
- Installed 1.1.0 and 1.1.1 users get this update from inside the app.

## [1.1.1] – Güncelleme iyileştirmeleri

Bu sürüm, 1.1.0'ı kuranlara uygulama içinden gelen ilk güncellemedir.

### Düzeltmeler ve iyileştirmeler
- Güncellemeden sonraki ilk açılışta hangi sürüme geçildiği bir kez bildiriliyor (ör. "1.1.0 → 1.1.1 sürümüne güncellendi").
- Güncelleme kartı açıkken sayfanın alt kısmı (ör. Ayarlar'daki "Şimdi denetle" düğmesi) artık kartın arkasında kalmıyor.

### English
- After an update, the first launch tells you once which version you moved to.
- While the update notice is open, the bottom of the page (such as the "Şimdi denetle" button in Settings) is no longer hidden behind it.

## [1.1.0] – Kurulum dosyası ve otomatik güncelleme

> **1.0.1 kullanıcıları:** Eski sürümde güncelleyici olmadığı için 1.1.0'ı bir kez elle kurun: `GrafideirFontLibrary-1.1.0-setup.exe` dosyasını indirip çalıştırın. Ayarlarınız ve kitaplığınız (`%APPDATA%\GrafideirFontLibrary`) olduğu gibi kullanılır. Taşınabilir exe'yi kullandıysanız artık silebilirsiniz. Bundan sonraki sürümler uygulama içinden gelir.

### Yeni
- **Kurulum dosyası:** `GrafideirFontLibrary-1.1.0-setup.exe` ile uygulama kurulabilir. Başlat menüsü ve masaüstü kısayolu oluşturur, Ayarlar → Uygulamalar'dan kaldırılabilir, yönetici izni gerektirmez. Kaldırma ayarlarınızı ve kitaplığınızı silmez.
- **Otomatik güncelleme:** Kurulu sürüm açılışta ve açık kaldıkça 6 saatte bir GitHub'daki yayımlanmış sürümlere bakar. Yeni sürüm varsa sağ altta haber verir; "İndir" ile indirir, SHA-512 ile doğrular, "Yeniden başlat ve kur" ile kurar. Onayınız olmadan indirmez. Ayarlar → Güncellemeler'den kapatılabilir veya "Şimdi denetle" ile elle denetlenebilir.
- Taşınabilir sürüm (`-portable.exe`) olduğu gibi sunulmaya devam ediyor; yeni sürüm çıkınca yalnızca haber verir.
- Ayarlar → Hakkında artık gerçek sürüm numarasını gösteriyor.

### English
- **Installer:** `GrafideirFontLibrary-1.1.0-setup.exe` adds Start menu and desktop shortcuts, can be removed from Settings → Apps and needs no admin rights. Uninstalling keeps your settings and library.
- **Automatic updates:** the installed app checks GitHub's published releases at start-up and every 6 hours. When a new version is out it shows a notice; "İndir" downloads and verifies it (SHA-512) and "Yeniden başlat ve kur" installs it. Nothing is downloaded without your consent. It can be turned off in Settings → Güncellemeler.
- The portable build is still available; it only notifies you about new versions.
- **1.0.1 users:** 1.0.1 has no updater, so install 1.1.0 once by hand with the setup file. Your settings and library are kept. Later versions arrive from inside the app.

## [1.0.1] – Güvenlik ve kararlılık güncellemesi

**1.0.0 kullanan herkesin bu sürüme geçmesi önerilir.** Bu sürüm güvenlik açıklarını kapatır.

### Güvenlik
- Arayüz üzerinden bilgisayarda dosya çalıştırılabilmesine yol açan açık kapatıldı.
- Pencere artık uygulama dışındaki bir adrese yönlendirilemez; ana sürece yalnızca uygulamanın kendi sayfası komut gönderebilir. Arayüz sandbox içinde çalışır.
- Font dosyası sunucusu yalnızca kitaplıktaki font dosyalarını verir.
- Font adlarındaki görünmez ve yön değiştiren karakterler temizlenir.
- Ayar dosyası, Google kataloğu ve senkron dosyası doğrulanır.
- Dışa aktarılan CSS'de font adları güvenli biçimde yazılır.

### Kararlılık
- Bozuk ayar dosyası artık uygulamanın açılmasını engellemez; eski dosya yedeklenir.
- Çok büyük belgelerle otomatik etkinleştirmede oluşan çökme giderildi.
- Çok sayıda font etkinleştirilirken arayüz artık donmaz; aynı anda gelen istekler birbirini ezmez.
- Windows'ta kurulu fontlar etkinleştirilmez ve kaldırılmaz.
- Hatalar `%APPDATA%\GrafideirFontLibrary\error.log` dosyasına yazılır.

### Düzeltmeler
- Tarayıcının önizleyemediği fontlarda Bilgi ve lisans sekmesi yine çalışır.
- Kopyalama düğmeleri daha güvenilir çalışır.
- Boyut kaydırıcısı daha akıcı.

### English
Security and stability update. **All 1.0.0 users should upgrade.** It closes a flaw that let files on the computer be run from the app's interface, blocks navigation away from the app, sandboxes the renderer and validates all stored and synced data. Corrupt settings no longer stop the app from starting, very large documents no longer crash auto-activation, and bulk activation no longer freezes the UI.

## [1.0.0] – İlk sürüm

Windows için açık kaynaklı font yöneticisinin ilk sürümü.

- Fontları Windows'a kurmadan etkinleştirme; uygulama açılınca önceki oturumun fontları geri gelir.
- Google Fonts kataloğu ve yerel klasörler tek kitaplıkta: koleksiyonlar, favoriler, etiketler, son kullanılanlar.
- Liste ve ızgara önizleme, gelişmiş filtreler, glif tarayıcısı ve belirli karakterleri içeren fontları bulma.
- Lisans ve gömme izni bilgisi, CSS ve koleksiyon dışa aktarma, örnek sayfa yazdırma.
- Bulut klasörü üzerinden koleksiyon senkronizasyonu ve belgelerdeki fontları otomatik etkinleştirme.
- Yedi renk teması.

### English
First release of an open-source font manager for Windows: activate fonts without installing them, browse Google Fonts and local folders in one library, preview, inspect glyphs and licenses, export CSS and sync collections.
