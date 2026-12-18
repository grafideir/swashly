#!/usr/bin/env node
// Sürüm notunu CHANGELOG.md'den çıkarır, exe'nin boyutunu ve SHA-256 değerini ekler.
//
//   node scripts/release-notes.js <sürüm> <exe> <notlar.md>
//
// Başlığı standart çıktıya yazar. Sürümün CHANGELOG'da bölümü yoksa hata verir,
// böylece notsuz sürüm yayınlanmaz.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [, , version, exe, out] = process.argv;
if (!version || !exe || !out) {
  console.error('Kullanım: node scripts/release-notes.js <sürüm> <exe> <notlar.md>');
  process.exit(2);
}

const changelog = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
const esc = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const m = new RegExp(`^## \\[${esc}\\][ \\t]*[–-][ \\t]*(.+)\\n([\\s\\S]*?)(?=^## \\[|(?![\\s\\S]))`, 'm').exec(changelog);
if (!m) {
  console.error(`CHANGELOG.md içinde "## [${version}] – başlık" bölümü yok. Önce sürüm notunu yazın.`);
  process.exit(1);
}
const title = `GrafideirFontLibrary ${version} – ${m[1].trim()}`;
const body = m[2].trim();
if (!body) {
  console.error(`CHANGELOG.md içindeki ${version} bölümü boş.`);
  process.exit(1);
}

const data = fs.readFileSync(exe);
const sha = crypto.createHash('sha256').update(data).digest('hex').toUpperCase();
const mb = (data.length / 1048576).toFixed(1).replace('.', ',');
const name = path.basename(exe);

const notes = `${body}

---

**Dosya:** \`${name}\` — ${data.length.toLocaleString('tr-TR')} bayt (~${mb} MB)

**SHA-256:** \`${sha}\`

Doğrulamak için PowerShell'de / To verify in PowerShell:

\`\`\`powershell
(Get-FileHash .\\${name} -Algorithm SHA256).Hash
\`\`\`
`;
fs.writeFileSync(out, notes);
console.log(title);
