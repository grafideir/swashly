#!/usr/bin/env node
// Eski addan yükseltme testi: uygulamanın eski adıyla (GrafideirFontLibrary) yayımlanan
// 1.1.2 kurulumunu GitHub'dan indirip kurar, sonra yeni kurulum dosyasını uygulama içi
// güncellemenin yaptığı gibi üzerine çalıştırır. Denetlenenler: tek kayıt kalması, eski
// exe ve kısayolların gitmesi, ayar ve kitaplığın yeni klasöre taşınması.
//
//   node test/upgrade.js [yeni-setup.exe] --yes
//
// Bilgisayara gerçekten kurup kaldırdığı için yerelde yalnızca --yes ile çalışır; uygulamanın
// eski ya da yeni adıyla bir kurulum veya veri klasörü varsa hiçbir şeye dokunmadan durur.
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pkg = require(path.join(ROOT, 'package.json'));
const NAME = pkg.build.productName;
const OLD = { name: 'GrafideirFontLibrary', version: '1.1.2', repo: 'grafideir/grafideir-font-library' };
const args = process.argv.slice(2);
if (process.platform !== 'win32') { console.error('Yalnızca Windows.'); process.exit(1); }
if (!process.env.CI && !args.includes('--yes')) {
  console.error('Bu test uygulamanın eski ve yeni sürümünü bilgisayara kurup kaldırır. Çalıştırmak için: node test/upgrade.js --yes');
  process.exit(2);
}
const setup = path.resolve(args.find(a => !a.startsWith('--')) || path.join(ROOT, 'dist', `${NAME}-${pkg.version}-setup.exe`));
if (!fs.existsSync(setup)) { console.error('Kurulum dosyası yok: ' + setup + '\nÖnce: npm run dist'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const ps = cmd => {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${cmd}`], { encoding: 'utf8' });
  return (r.stdout || '').trim();
};
async function until(fn, ms, every = 500) {
  const t = Date.now();
  while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(every); }
  return false;
}
const fails = [];
let count = 0;
const ok = (cond, msg) => {
  count++;
  console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`);
  if (!cond) { fails.push(msg); if (process.env.GITHUB_ACTIONS) console.log(`::error title=Yükseltme testi::${msg.replace(/\r?\n/g, ' ')}`); }
};

const entries = () => {
  const out = ps(`@(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '${NAME}*' -or $_.DisplayName -like '${OLD.name}*' } | Select-Object DisplayName, DisplayVersion, UninstallString) | ConvertTo-Json -Compress`);
  try { return out ? [].concat(JSON.parse(out)) : []; } catch { return []; }
};
const installDir = e => { const m = e && /"([^"]+)"/.exec(e.UninstallString || ''); return m ? path.dirname(m[1]) : null; };
const shortcutTarget = lnk => ps(`if (Test-Path -LiteralPath '${lnk}') { (New-Object -ComObject WScript.Shell).CreateShortcut('${lnk}').TargetPath }`);
const real = p => { try { return fs.realpathSync.native(p).toLowerCase(); } catch { return path.resolve(p).toLowerCase(); } };
const samePath = (a, b) => !!a && !!b && real(a) === real(b);
const killIn = dir => dir && ps(`Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith('${dir}', 'OrdinalIgnoreCase') } | Stop-Process -Force`);
const windowTitle = exe => ps(`(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' -and $_.MainWindowTitle } | Select-Object -First 1).MainWindowTitle`);

async function download(dest) {
  const rel = await (await fetch(`https://api.github.com/repos/${OLD.repo}/releases/tags/v${OLD.version}`, { headers: { 'User-Agent': 'swashly-upgrade-test' } })).json();
  const asset = (rel.assets || []).find(a => a.name === `${OLD.name}-${OLD.version}-setup.exe`);
  if (!asset) throw new Error(`${OLD.version} sürümünün kurulum dosyası GitHub'da bulunamadı`);
  const res = await fetch(asset.browser_download_url, { headers: { 'User-Agent': 'swashly-upgrade-test' } });
  if (!res.ok) throw new Error(`indirme başarısız: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const digest = 'sha256:' + crypto.createHash('sha256').update(buf).digest('hex');
  if (asset.digest && asset.digest !== digest) throw new Error(`indirilen dosyanın SHA-256 değeri GitHub'dakiyle aynı değil (${digest})`);
  fs.writeFileSync(dest, buf);
  return buf.length;
}

(async () => {
  const appData = process.env.APPDATA;
  const oldData = path.join(appData, OLD.name), newData = path.join(appData, NAME);
  const desktop = ps(`[Environment]::GetFolderPath('Desktop')`);
  const startMenu = ps(`[Environment]::GetFolderPath('Programs')`);
  console.log(`Yükseltme testi: ${OLD.name} ${OLD.version} → ${path.basename(setup)}\n`);
  // CI tek kullanımlık bir makinedir: önceki kurulum testinin bilerek bıraktığı kullanıcı
  // verisi (kaldırma kitaplığı silmez) burada temizlenir. Yerelde hiçbir şeye dokunulmaz.
  if (process.env.CI && !entries().length) for (const d of [oldData, newData]) fs.rmSync(d, { recursive: true, force: true });
  if (entries().length || fs.existsSync(oldData) || fs.existsSync(newData)) {
    console.error('Uygulama (eski ya da yeni adıyla) bu bilgisayarda kurulu ya da veri klasörü var; test mevcut kurulumu bozmamak için durdu.');
    process.exit(1);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gfl-upgrade-'));
  let oldDir = null, newDir = null;
  try {
    // 1. Eski sürümü indir ve varsayılan klasöre sessizce kur (kullanıcıların çoğu gibi).
    const oldSetup = path.join(tmp, 'old-setup.exe');
    const size = await download(oldSetup);
    ok(size > 10e6, `${OLD.name} ${OLD.version} kurulumu indirildi (${(size / 1e6).toFixed(1)} MB, SHA-256 doğrulandı)`);
    const r = spawnSync(oldSetup, ['/S'], { timeout: 300000 });
    ok(r.status === 0, `eski sürüm kuruldu (çıkış kodu ${r.status})`);
    await sleep(2000);
    const before = entries();
    oldDir = installDir(before[0]);
    killIn(oldDir);
    ok(before.length === 1 && before[0].DisplayName.startsWith(OLD.name), `eski sürüm "Uygulamalar" listesinde (${JSON.stringify(before)})`);
    ok(!!oldDir && fs.existsSync(path.join(oldDir, OLD.name + '.exe')), `eski exe kurulu (${oldDir})`);

    // 2. Eski sürümün kullanıcı verisi
    fs.mkdirSync(path.join(oldData, 'google'), { recursive: true });
    fs.writeFileSync(path.join(oldData, 'library.json'), JSON.stringify({
      providers: { google: false },
      settings: { autoActivate: false, lastVersion: OLD.version, checkUpdates: false },
      collections: [{ id: 'c1', name: 'Yükseltme testi', fonts: [] }]
    }));
    fs.writeFileSync(path.join(oldData, 'google', 'iz.txt'), 'önbellek');

    // 3. Yeni kurulum, uygulama içi güncellemenin kullandığı argümanlarla (/D yok).
    const u = spawnSync(setup, ['--updated', '/S', '--force-run'], { timeout: 300000 });
    ok(u.status === 0, `yeni sürüm üzerine kuruldu (çıkış kodu ${u.status})`);
    const after = await until(() => { const e = entries(); return e.length === 1 && e[0].DisplayName.startsWith(NAME) ? e : null; }, 30000, 1000) || entries();
    ok(after.length === 1, `"Uygulamalar" listesinde tek kayıt var (${JSON.stringify(after)})`);
    ok(after[0] && after[0].DisplayName.startsWith(NAME) && after[0].DisplayVersion === pkg.version, `kayıt yeni adı ve sürümü gösteriyor (${after[0] && after[0].DisplayName} ${after[0] && after[0].DisplayVersion})`);
    newDir = installDir(after[0]);
    const exe = newDir && path.join(newDir, NAME + '.exe');
    ok(!!exe && fs.existsSync(exe), `yeni exe kurulu (${exe})`);
    ok(!!newDir && !fs.existsSync(path.join(newDir, OLD.name + '.exe')), 'eski exe silindi');
    ok(!fs.existsSync(path.join(desktop, OLD.name + '.lnk')) && !fs.existsSync(path.join(startMenu, OLD.name + '.lnk')), 'eski adlı kısayollar kaldırıldı');
    ok(samePath(shortcutTarget(path.join(startMenu, NAME + '.lnk')), exe), 'Başlat menüsünde yeni adlı kısayol yeni exe\'yi gösteriyor');
    ok(samePath(shortcutTarget(path.join(desktop, NAME + '.lnk')), exe), 'masaüstünde yeni adlı kısayol yeni exe\'yi gösteriyor');

    // 4. Güncellemeden sonra açılan uygulama veriyi taşır.
    const title = await until(() => windowTitle(exe), 60000, 1000);
    ok(title === NAME, `güncellemeden sonra uygulama açıldı (${title || 'pencere yok'})`);
    const moved = await until(() => fs.existsSync(path.join(newData, 'library.json')), 30000, 1000);
    ok(!!moved, `kitaplık yeni klasöre taşındı (${newData})`);
    const lib = moved ? fs.readFileSync(path.join(newData, 'library.json'), 'utf8') : '';
    ok(lib.includes('Yükseltme testi'), 'eski koleksiyon yeni kitaplıkta');
    ok(fs.existsSync(path.join(newData, 'google', 'iz.txt')), 'önbellek klasörü de taşındı');
    ok(!!await until(() => !fs.existsSync(oldData), 10000, 500), `eski veri klasörü kalmadı${fs.existsSync(oldData) ? ' (içinde: ' + fs.readdirSync(oldData).join(', ') + ')' : ''}`);
    ps(`Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' } | ForEach-Object { $_.CloseMainWindow() | Out-Null }`);
    await until(() => ps(`@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' }).Count`) === '0', 20000);
    killIn(newDir);
    const log = path.join(newData, 'error.log');
    const logText = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
    ok(!/uncaught|rejection|migrate/.test(logText), `hata günlüğünde beklenmeyen hata yok ${logText.slice(-300)}`);

    // 5. Kaldırma
    spawnSync(path.join(newDir, `Uninstall ${NAME}.exe`), ['/S'], { timeout: 120000 });
    ok(!!await until(() => !fs.existsSync(exe), 90000, 1000), 'kaldırma uygulama dosyalarını sildi');
    ok(!!await until(() => !entries().length, 30000, 1000), '"Uygulamalar" listesinden çıkarıldı');
  } catch (e) {
    fails.push('test çalıştırılamadı: ' + (e.stack || e));
  } finally {
    // Test yarıda kesildiyse geride kurulum ya da test verisi bırakma.
    for (const d of [newDir, oldDir]) killIn(d);
    for (const e of entries()) {
      const dir = installDir(e);
      const un = dir && fs.readdirSync(dir).find(f => /^Uninstall .*\.exe$/i.test(f));
      if (un) spawnSync(path.join(dir, un), ['/S'], { timeout: 120000 });
    }
    await until(() => !entries().length, 60000, 1000);
    for (const n of [OLD.name, NAME]) for (const f of [path.join(desktop, n + '.lnk'), path.join(startMenu, n + '.lnk')]) { try { fs.rmSync(f, { force: true }); } catch { /* */ } }
    for (const d of [oldData, newData, tmp]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* */ } }
  }
  console.log(`\n${count - fails.length}/${count} denetim geçti`);
  if (fails.length) { console.log('Başarısız:\n' + fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
})();
