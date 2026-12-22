# Microsoft Store paketini (.appx) denetler: içindeki kimlik, yayıncı ve sürüm
# package.json ile ve Partner Center'daki ürün kimliğiyle aynı olmalı.
# Yanlışsa hata verir; böylece Store'un reddedeceği bir paket sürüme girmez.
#
#   pwsh scripts/check-appx.ps1 [paket.appx]
#
# Paket verilmezse dist/Swashly-<sürüm>.appx denetlenir.
param([string]$Path)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pkg = Get-Content (Join-Path $root 'package.json') -Raw -Encoding utf8 | ConvertFrom-Json
$appx = $pkg.build.appx
if (-not $Path) { $Path = Join-Path $root "dist/Swashly-$($pkg.version).appx" }
if (-not (Test-Path $Path)) { throw "Store paketi bulunamadı: $Path" }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path $Path))
try {
  $entry = $zip.Entries | Where-Object FullName -eq 'AppxManifest.xml'
  if (-not $entry) { throw 'Pakette AppxManifest.xml yok.' }
  $reader = [IO.StreamReader]::new($entry.Open())
  [xml]$manifest = $reader.ReadToEnd()
  $reader.Dispose()
  $files = $zip.Entries.FullName
} finally { $zip.Dispose() }

$errors = @()
$id = $manifest.Package.Identity
$want = "$($pkg.version).0"
if ($id.Name -ne $appx.identityName) { $errors += "Kimlik adı '$($id.Name)', beklenen '$($appx.identityName)'." }
if ($id.Publisher -ne $appx.publisher) { $errors += "Yayıncı '$($id.Publisher)', beklenen '$($appx.publisher)'." }
if ($id.Version -ne $want) { $errors += "Paket sürümü '$($id.Version)', beklenen '$want'." }
if ($id.Publisher -notmatch '^CN=[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$') {
  $errors += "Yayıncı Partner Center'daki biçimde değil (CN=<GUID>): '$($id.Publisher)'."
}
if ($manifest.Package.Properties.PublisherDisplayName -ne $appx.publisherDisplayName) {
  $errors += "Yayıncı görünen adı '$($manifest.Package.Properties.PublisherDisplayName)', beklenen '$($appx.publisherDisplayName)'."
}
if (-not ($manifest.Package.Capabilities.ChildNodes | Where-Object { $_.Name -eq 'runFullTrust' })) {
  $errors += 'runFullTrust yetkisi yok; fontlar etkinleştirilemez.'
}
foreach ($logo in 'StoreLogo', 'Square44x44Logo', 'Square150x150Logo', 'Wide310x150Logo') {
  if (-not ($files -match "^assets/$logo\.png$")) { $errors += "Pakette assets/$logo.png yok." }
}
if (-not ($files -contains 'resources.pri')) {
  $errors += 'Pakette resources.pri yok; arkaplansız görev çubuğu ikonları Windows tarafından kullanılmaz.'
}
foreach ($sz in 16, 24, 32, 48, 256) {
  foreach ($variant in 'altform-unplated', 'altform-lightunplated') {
    $name = "assets/Square44x44Logo.targetsize-${sz}_${variant}.png"
    if (-not ($files -contains $name)) { $errors += "Pakette $name yok." }
  }
}
if ($errors) { throw ("Store paketi hatalı:`n - " + ($errors -join "`n - ")) }

$size = (Get-Item $Path).Length
$hash = (Get-FileHash $Path -Algorithm SHA256).Hash
"Store paketi uygun: $(Split-Path $Path -Leaf)"
"  Kimlik:   $($id.Name)"
"  Yayıncı:  $($id.Publisher)"
"  Sürüm:    $($id.Version)"
"  Boyut:    {0:N1} MB ({1:N0} bayt)" -f ($size / 1MB), $size
"  SHA-256:  $hash"
