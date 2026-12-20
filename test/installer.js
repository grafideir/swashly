#!/usr/bin/env node
// Kurulum dosyası testi: sessiz kurulum, dosyalar, kısayollar, kayıt defteri, uygulamanın
// açılması, uygulama içi güncellemenin yaptığı gibi üzerine kurulum, sessiz kaldırma ve
// geride bir şey kalmaması.
//
//   node test/installer.js [setup.exe] --yes
//
// Bilgisayara gerçekten kurup kaldırdığı için (Başlat menüsü, masaüstü kısayolu, kayıt
// defteri) yerelde yalnızca --yes ile çalışır; GitHub Actions'ta (CI) kendiliğinden çalışır.
const { spawnSync, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pkg = require(path.join(ROOT, 'package.json'));
const NAME = pkg.build.productName;
const args = process.argv.slice(2);
if (process.platform !== 'win32') { console.error('Yalnızca Windows.'); process.exit(1); }
if (!process.env.CI && !args.includes('--yes')) {
  console.error('Bu test uygulamayı bilgisayara kurup kaldırır. Çalıştırmak için: node test/installer.js --yes');
  process.exit(2);
}
const setup = path.resolve(args.find(a => !a.startsWith('--')) || path.join(ROOT, 'dist', `${NAME}-${pkg.version}-setup.exe`));
if (!fs.existsSync(setup)) { console.error('Kurulum dosyası yok: ' + setup + '\nÖnce: npm run dist'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
// Yolları karşılaştırmadan önce uzun biçime çevir: Windows geçici klasörü kısa "8.3" adıyla
// (C:\Users\RUNNER~1\...) verebilir, kısayollar ise uzun adı tutar.
const real = p => { try { return fs.realpathSync.native(p).toLowerCase(); } catch { return path.resolve(p).toLowerCase(); } };
const samePath = (a, b) => !!a && !!b && real(a) === real(b);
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
// GitHub Actions'ta başarısızlıklar "annotation" olarak da yazılır: oturum açmadan görülebilir.
const ok = (cond, msg) => {
  count++;
  console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`);
  if (!cond) { fails.push(msg); if (process.env.GITHUB_ACTIONS) console.log(`::error title=Kurulum testi::${msg.replace(/\r?\n/g, ' ')}`); }
};

const uninstallEntry = () => {
  const out = ps(`Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '${NAME}*' } | Select-Object -First 1 DisplayName, DisplayVersion, InstallLocation, UninstallString, Publisher | ConvertTo-Json -Compress`);
  try { return out ? JSON.parse(out) : null; } catch { return null; }
};
const uninstallCount = () => +ps(`@(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '${NAME}*' }).Count`);
const shortcutTarget = lnk => ps(`if (Test-Path -LiteralPath '${lnk}') { (New-Object -ComObject WScript.Shell).CreateShortcut('${lnk}').TargetPath }`);
const appProcesses = dir => ps(`@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith('${dir}', 'OrdinalIgnoreCase') }).Count`);
// "Windows açılınca başlat" kaydı: kullanıcının önceki değerleri test sonunda geri yazılır.
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const APPROVED_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run';
const regRead = (key, name) => {
  const r = spawnSync('reg', ['query', key, '/v', name], { encoding: 'utf8' });
  const m = r.status === 0 && r.stdout.match(new RegExp('^\\s+' + name + '\\s+(REG_\\w+)\\s+(.*)$', 'm'));
  return m ? { key, type: m[1], data: m[2].trim() } : null;
};
const regAdd = (key, name, type, data) => spawnSync('reg', ['add', key, '/v', name, '/t', type, '/d', data, '/f'], { encoding: 'utf8' }).status === 0;
const regDel = (key, name) => spawnSync('reg', ['delete', key, '/v', name, '/f'], { encoding: 'utf8' });
let startupBackup = null;
const killApp = dir => ps(`Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith('${dir}', 'OrdinalIgnoreCase') } | Stop-Process -Force`);

(async () => {
  console.log(`Kurulum testi: ${path.basename(setup)}\n`);
  if (uninstallEntry()) { console.error(`${NAME} bu bilgisayarda zaten kurulu; test mevcut kurulumu bozmamak için durdu.`); process.exit(1); }

  const dir = path.join(fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'gfl-install-'))), NAME);
  const exe = path.join(dir, NAME + '.exe');
  const desktop = ps(`[Environment]::GetFolderPath('Desktop')`);
  const startMenu = ps(`[Environment]::GetFolderPath('Programs')`);
  const lnkDesktop = path.join(desktop, NAME + '.lnk');
  const lnkStart = path.join(startMenu, NAME + '.lnk');
  const userData = path.join(process.env.APPDATA, NAME);

  try {
    // 1. Sessiz kurulum (/D son argüman olmalı ve tırnaksız yazılır).
    const t0 = Date.now();
    const r = spawnSync(setup, ['/S', `/D=${dir}`], { windowsVerbatimArguments: true, timeout: 300000 });
    ok(r.status === 0, `sessiz kurulum bitti (çıkış kodu ${r.status}, ${((Date.now() - t0) / 1000).toFixed(0)} sn)`);
    await sleep(2000);
    killApp(dir); // kurulum sonrası kendiliğinden açıldıysa kapat

    // 2. Dosyalar
    ok(fs.existsSync(exe), `uygulama dosyası kuruldu (${fs.existsSync(dir) ? fs.readdirSync(dir).slice(0, 8).join(', ') : dir + ' yok'})`);
    ok(fs.existsSync(path.join(dir, `Uninstall ${NAME}.exe`)), 'kaldırma programı kuruldu');
    ok(fs.existsSync(path.join(dir, 'resources', 'app.asar')), 'uygulama paketi (app.asar) var');
    ok(fs.existsSync(path.join(dir, 'resources', 'app.asar.unpacked', 'node_modules', 'koffi')), 'font etkinleştirme kitaplığı (koffi) paket dışında');

    // 3. Kayıt defteri (Ayarlar → Uygulamalar)
    const entry = uninstallEntry();
    ok(!!entry, `"Uygulamalar" listesine eklendi (${JSON.stringify(entry)})`);
    ok(entry && entry.DisplayVersion === pkg.version, `görünen sürüm ${entry && entry.DisplayVersion}`);
    // Kullanıcı başına kurulumda InstallLocation yazılmaz; klasör kaldırma komutundan okunur.
    const uninstaller = entry && /"([^"]+)"/.exec(entry.UninstallString || '');
    ok(uninstaller && samePath(path.dirname(uninstaller[1]), dir), `kaldırma komutu kurulum klasörünü gösteriyor (${entry && entry.UninstallString})`);

    // 4. Kısayollar
    ok(samePath(shortcutTarget(lnkStart), exe), `Başlat menüsü kısayolu uygulamayı gösteriyor (${lnkStart} → ${shortcutTarget(lnkStart) || 'yok'})`);
    ok(samePath(shortcutTarget(lnkDesktop), exe), `masaüstü kısayolu uygulamayı gösteriyor (${lnkDesktop} → ${shortcutTarget(lnkDesktop) || 'yok'})`);

    // 5. Uygulama açılıyor mu? (init çalışınca scan-cache.json yazılır)
    const cache = path.join(userData, 'scan-cache.json');
    const before = fs.existsSync(cache) ? fs.statSync(cache).mtimeMs : 0;
    const child = spawn(exe, [], { detached: true, stdio: 'ignore' });
    child.unref();
    const title = await until(() => ps(`(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' -and $_.MainWindowTitle } | Select-Object -First 1).MainWindowTitle`), 60000, 1000);
    ok(title === NAME, `uygulama penceresi açıldı (${title || 'pencere yok'})`);
    const inited = await until(() => fs.existsSync(cache) && fs.statSync(cache).mtimeMs > before, 60000, 1000);
    ok(!!inited, 'uygulama kitaplığı yükledi');
    // Pencereyi kapatmak uygulamayı sistem tepsisine gizler (varsayılan ayar): süreç çalışmaya
    // devam eder, görünür pencere kalmaz.
    ps(`Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' } | ForEach-Object { $_.CloseMainWindow() | Out-Null }`);
    const hidden = await until(() => !ps(`(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' -and $_.MainWindowTitle } | Select-Object -First 1).MainWindowTitle`), 20000, 500);
    ok(!!hidden && appProcesses(dir) !== '0', 'pencere kapatılınca uygulama tepside çalışmaya devam ediyor');
    killApp(dir);
    const log = path.join(userData, 'error.log');
    const logText = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
    ok(!/uncaught|rejection/.test(logText), `hata günlüğünde beklenmeyen hata yok ${logText.slice(-300)}`);

    // Başlangıç kaydı varmış gibi yap: güncelleme korumalı, kaldırma silmeli.
    startupBackup = [RUN_KEY, APPROVED_KEY].map(k => regRead(k, NAME)).filter(Boolean);
    regAdd(RUN_KEY, NAME, 'REG_SZ', `"${exe}" --hidden`);
    regAdd(APPROVED_KEY, NAME, 'REG_BINARY', '020000000000000000000000');

    // 6. Güncelleme: uygulama içi güncelleme indirdiği kurulum dosyasını bu argümanlarla
    // çalıştırır (/D yok: kurulum eski klasörü kendisi bulmalı). Ardından uygulama açılır.
    const marker = path.join(dir, 'resources', 'gfl-eski-surum.txt');
    fs.writeFileSync(marker, 'güncellemede silinmeli');
    const t1 = Date.now();
    const u = spawnSync(setup, ['--updated', '/S', '--force-run'], { timeout: 300000 });
    ok(u.status === 0, `güncelleme kurulumu bitti (çıkış kodu ${u.status}, ${((Date.now() - t1) / 1000).toFixed(0)} sn)`);
    ok(fs.existsSync(exe), 'uygulama aynı (seçilen) klasörde');
    ok(!fs.existsSync(marker), 'eski sürümün dosyaları temizlendi');
    const defaultDir = path.join(process.env.LOCALAPPDATA, 'Programs', NAME);
    ok(samePath(dir, defaultDir) || !fs.existsSync(defaultDir), `varsayılan klasöre ikinci bir kopya kurulmadı (${defaultDir})`);
    ok(uninstallCount() === 1, `"Uygulamalar" listesinde tek kayıt var (${uninstallCount()})`);
    const reopened = await until(() => ps(`(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${exe}' -and $_.MainWindowTitle } | Select-Object -First 1).MainWindowTitle`), 60000, 1000);
    ok(reopened === NAME, `güncellemeden sonra uygulama kendiliğinden açıldı (${reopened || 'pencere yok'})`);
    killApp(dir);
    ok(fs.existsSync(path.join(userData, 'library.json')), 'güncellemeden sonra kitaplık yerinde');
    ok(!!regRead(RUN_KEY, NAME) && !!regRead(APPROVED_KEY, NAME), 'başlangıç kaydı güncellemede korundu');

    // 7. Sessiz kaldırma (kaldırıcı kendini geçici klasöre kopyalayıp oradan çalışır)
    spawnSync(path.join(dir, `Uninstall ${NAME}.exe`), ['/S'], { timeout: 120000 });
    const gone = await until(() => !fs.existsSync(exe), 90000, 1000);
    ok(!!gone, 'kaldırma uygulama dosyalarını sildi');
    // Kaldırıcı önce dosyaları, sonra kısayolları ve kaydı siler; sabit bir süre yerine bitmesini bekle.
    ok(!!await until(() => !uninstallEntry(), 30000, 1000), '"Uygulamalar" listesinden çıkarıldı');
    ok(!!await until(() => !fs.existsSync(lnkStart), 30000, 1000), 'Başlat menüsü kısayolu silindi');
    ok(!!await until(() => !fs.existsSync(lnkDesktop), 30000, 1000), 'masaüstü kısayolu silindi');
    ok(!!await until(() => !regRead(RUN_KEY, NAME) && !regRead(APPROVED_KEY, NAME), 30000, 1000), 'başlangıç kaydı kaldırmada silindi');
    ok(fs.existsSync(path.join(userData, 'library.json')), `kullanıcı kitaplığı korundu (${fs.existsSync(userData) ? fs.readdirSync(userData).join(', ') : 'klasör yok'})`);
  } catch (e) {
    fails.push('test çalıştırılamadı: ' + (e.stack || e));
  } finally {
    // Test yarıda kesildiyse geride kurulum bırakma.
    killApp(dir);
    const un = path.join(dir, `Uninstall ${NAME}.exe`);
    if (fs.existsSync(un)) { spawnSync(un, ['/S'], { timeout: 120000 }); await until(() => !fs.existsSync(exe), 60000, 1000); }
    try { fs.rmSync(path.dirname(dir), { recursive: true, force: true }); } catch { /* */ }
    if (startupBackup) {
      regDel(RUN_KEY, NAME);
      regDel(APPROVED_KEY, NAME);
      for (const b of startupBackup) regAdd(b.key, NAME, b.type, b.data);
    }
  }

  console.log(`\n${count - fails.length}/${count} denetim geçti`);
  if (fails.length) { console.log('Başarısız:\n' + fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
})();
