#!/usr/bin/env node
// Sürüm notunu CHANGELOG.md'den çıkarır; indirme dosyalarının boyutunu ve SHA-256 değerini ekler.
//
//   node scripts/release-notes.js <sürüm> <notlar.md> <dosya.exe> [dosya.exe ...]
//
// Başlığı standart çıktıya yazar. Sürümün CHANGELOG'da bölümü yoksa hata verir,
// böylece notsuz sürüm yayınlanmaz.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [, , version, out, ...files] = process.argv;
if (!version || !out || !files.length) {
  console.error('Kullanım: node scripts/release-notes.js <sürüm> <notlar.md> <dosya.exe> [dosya.exe ...]');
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

const describe = name => /-setup\.exe$/i.test(name) ? 'Kurulum (önerilen) / Installer (recommended)'
  : /-portable\.exe$/i.test(name) ? 'Taşınabilir, kurulum gerektirmez / Portable, no install'
  : '';
const rows = files.map(f => {
  const data = fs.readFileSync(f);
  const name = path.basename(f);
  return {
    name,
    what: describe(name),
    size: `${(data.length / 1048576).toFixed(1).replace('.', ',')} MB`,
    sha: crypto.createHash('sha256').update(data).digest('hex').toUpperCase()
  };
});

const notes = `${body}

---

### İndirme / Download

| Dosya / File | | Boyut / Size |
|---|---|---|
${rows.map(r => `| \`${r.name}\` | ${r.what} | ${r.size} |`).join('\n')}

**SHA-256**

${rows.map(r => `- \`${r.name}\`  \n  \`${r.sha}\``).join('\n')}

Doğrulamak için PowerShell'de / To verify in PowerShell:

\`\`\`powershell
(Get-FileHash .\\${rows[0].name} -Algorithm SHA256).Hash
\`\`\`
`;
fs.writeFileSync(out, notes);
console.log(title);
