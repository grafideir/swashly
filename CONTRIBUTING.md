# Katkı rehberi / Contributing

GrafideirFontLibrary'ye katkı vermek istediğiniz için teşekkürler. Hata bildirimleri, öneriler ve çekme istekleri (pull request) memnuniyetle karşılanır.

*Thanks for your interest in contributing. An English summary is at the end.*

## Hata ve öneri bildirmek

- Yeni bir issue açmadan önce aynı konunun açılıp açılmadığına bakın.
- **Hata bildirimi** şablonunu kullanın: sürüm (Ayarlar → Hakkında), kurulum türü, Windows sürümü ve sorunu yeniden oluşturan adımlar en çok işe yarayan bilgilerdir. `%APPDATA%\GrafideirFontLibrary\error.log` dosyasının son satırları da çoğu zaman sorunu gösterir.
- Font dosyası eklemeyin. Sorun belirli bir fonttaysa adını ve nereden indirilebileceğini yazmanız yeterli.
- **Güvenlik açıklarını herkese açık issue olarak açmayın;** [SECURITY.md](SECURITY.md)'deki yolu izleyin.

## Geliştirme ortamı

Gerekenler: Windows 10/11, [Node.js](https://nodejs.org/) 24 veya üstü, Git.

```
git clone https://github.com/grafideir/grafideir-font-library.git
cd grafideir-font-library
npm install
npm start
```

Derleme adımı yoktur: arayüz düz JavaScript (ES modülleri), HTML ve CSS'tir. Değişiklikten sonra uygulamayı kapatıp `npm start` ile yeniden açmanız yeterli.

| Klasör / dosya | İçerik |
|---|---|
| `main.js` | Ana süreç: pencere, IPC, font etkinleştirme, güncelleyici |
| `preload.js` | Arayüze açılan sınırlı köprü (`contextBridge`) |
| `src/` | Ana süreç modülleri: ayar deposu, doğrulama, font okuma, Google Fonts, senkron |
| `renderer/` | Arayüz (sandbox içinde çalışır) |
| `test/` | Uygulamayı gerçekten açan testler |
| `scripts/` | Sürüm notu gibi yardımcı betikler |

## Testler

```
npm test              # temel paket (~40 sn), her çekme isteğinden önce
npm run test:stress   # yoğun kullanım (~3 dk), büyük değişikliklerde
```

Testler uygulamayı geçici bir profille açar; kendi kitaplığınıza ve ayarlarınıza dokunmaz. Davranışı değiştiren her değişiklik için bir test ekleyin ya da var olanı güncelleyin. Bir hatayı düzeltiyorsanız önce hatayı yakalayan testi yazıp başarısız olduğunu görün. Her çekme isteğinde GitHub Actions testleri, kurulum dosyasının derlenmesini ve kurulum testini çalıştırır.

## Kod kuralları

- Var olan stile uyun: 2 boşluk girinti, noktalı virgül, tek tırnak. Ek bir biçimlendirici yoktur.
- Yeni bağımlılık eklemeden önce bir issue'da konuşalım; uygulama küçük kalmalı.
- **Güvenlik sınırlarını koruyun:** arayüz sandbox içinde kalır, ana sürece giden her IPC çağrısı ve diskten ya da ağdan okunan her veri doğrulanır (`src/sanitize.js`). Arayüze HTML basarken kullanıcıdan veya font dosyasından gelen metni kaçırın.
- Repoya font dosyası eklemeyin; testler fontlarını Windows'un Arial'ından üretir.
- Arayüz metinleri Türkçedir.

## Çekme isteği

1. Repoyu çatallayın (fork) ve `main`'den bir dal açın (`fix/...`, `feat/...`, `docs/...`).
2. Değişikliği küçük ve tek konulu tutun; commit mesajları Türkçe ya da İngilizce olabilir.
3. Kullanıcının fark edeceği bir değişiklikse `CHANGELOG.md`'nin en üstündeki bölüme kısa bir not ekleyin.
4. `npm test`'in geçtiğinden emin olup çekme isteğini açın ve şablondaki listeyi doldurun.

Sürüm yayınlamayı proje sahibi yapar; ayrıntılar README'deki "Sürüm yayınlama" bölümünde.

Gönderdiğiniz katkılar projenin [MIT lisansı](LICENSE) altında yayımlanır.

---

## English summary

- **Issues:** use the bug report or feature request template. Include the version (Settings → About), build type, Windows version, steps, and the tail of `%APPDATA%\GrafideirFontLibrary\error.log`. Don't attach font files. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
- **Setup:** Windows 10/11, Node.js 24+, then `npm install` and `npm start`. There is no build step; the UI is plain JavaScript, HTML and CSS.
- **Tests:** run `npm test` (~40 s) before every pull request, and `npm run test:stress` for larger changes. Tests launch the real app with a throwaway profile. Add or update a test for any behaviour change; for a bug fix, write the failing test first.
- **Code:** follow the existing style (2 spaces, semicolons, single quotes). Discuss new dependencies in an issue first. Keep the renderer sandboxed, validate all IPC and on-disk or network data, and escape any text from users or font files before putting it into HTML. No font files in the repo. UI text is Turkish.
- **Pull requests:** branch from `main`, keep changes small and focused, add a note at the top of `CHANGELOG.md` for user-facing changes, and fill in the checklist. Contributions are released under the [MIT License](LICENSE).
