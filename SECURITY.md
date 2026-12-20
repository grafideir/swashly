# Güvenlik politikası / Security policy

## Desteklenen sürümler / Supported versions

Güvenlik düzeltmeleri yalnızca en son sürüme gelir. Kurulu sürüm yeni sürümleri kendisi bildirir; taşınabilir sürümü kullanıyorsanız [Releases](https://github.com/grafideir/grafideir-font-library/releases/latest) sayfasından güncelleyin.

*Security fixes are made for the latest release only.*

## Açık bildirmek / Reporting a vulnerability

Lütfen güvenlik açıklarını herkese açık issue olarak açmayın. Bunun yerine GitHub'daki gizli bildirim formunu kullanın:

**[Security → Report a vulnerability](https://github.com/grafideir/grafideir-font-library/security/advisories/new)**

Bildiriminizde şunlar işe yarar: etkilenen sürüm, açığı yeniden oluşturan adımlar ya da örnek dosya, ve olası etkisi. Bildirimi en kısa sürede yanıtlamaya, doğrulanan açıkları bir sonraki sürümde düzeltmeye ve isterseniz sürüm notunda adınızı anmaya çalışırım.

*Please don't open a public issue. Use the private form above and include the affected version, steps or a sample file, and the impact. Confirmed issues are fixed in the next release, and you can be credited in the release notes if you like.*

## Kapsam / Scope

Kapsamda olanlar, örneğin: arayüzden ana sürece yetki yükseltme, font adları ya da dosyalarıyla kod çalıştırma veya HTML enjeksiyonu, uygulamanın kendi protokolü üzerinden dosya okuma, ayar ya da senkron dosyalarıyla uygulamayı ele geçirme, güncelleme dosyasının doğrulanmadan kurulması.

Kapsam dışı: Windows'un kendi font ayrıştırıcısındaki açıklar (Microsoft'a bildirilmelidir), bilgisayarda zaten yönetici yetkisi olan bir saldırgan, ve README'de "güven sınırları" altında anlatılan durumlar (ör. güvenmediğiniz bir fontu bilerek etkinleştirmek, senkron klasörünü güvenmediğiniz biriyle paylaşmak).

*In scope: renderer-to-main privilege escalation, code execution or HTML injection via font names or files, file disclosure through the app's protocol, takeover via settings or sync files, and installing an update without verification. Out of scope: bugs in Windows' own font parser (report to Microsoft), attackers who already have admin rights, and the trust boundaries described in the README.*
