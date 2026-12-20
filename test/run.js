#!/usr/bin/env node
// Swashly test çalıştırıcısı.
//
//   npm test                     temel paket (güvenlik, kötü niyetli fontlar, senkron, çökme)
//   npm run test:stress          yoğun kullanım testleri (yavaş, ~300 MB geçici dosya yazar)
//   node test/run.js --all       hepsi
//   node test/run.js crash       adında "crash" geçen testler
//   node test/run.js --app dist/win-unpacked/resources/app.asar   paketlenmiş uygulamayı test eder
//
// Her test, geçici bir klasörde boş bir kullanıcı profiliyle uygulamayı açar, adımları
// sayfada çalıştırır ve sonuçları Node tarafında denetler. Testlerin etkinleştirdiği
// fontlar sonunda Windows'tan kaldırılır, geçici klasör silinir.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const flag = f => args.includes(f);
const appIdx = args.indexOf('--app');
const APP = appIdx >= 0 ? path.resolve(args[appIdx + 1]) : ROOT;
const filters = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--app');
const groups = flag('--all') ? ['default', 'stress'] : flag('--stress') ? ['stress'] : ['default'];
const KEEP = flag('--keep');
const VERBOSE = flag('--verbose');

if (process.platform !== 'win32') { console.error('Testler yalnızca Windows\'ta çalışır.'); process.exit(1); }
const ELECTRON = require('electron'); // electron paketi Node'dan çağrılınca exe yolunu verir

// Sayfa içinde her adıma verilen yardımcılar.
const HELPERS = `{
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  async until(fn, ms = 30000, every = 100) {
    const t = Date.now();
    while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch {} await new Promise(r => setTimeout(r, every)); }
    return false;
  },
  booted() { return this.until(() => document.getElementById('loading') && document.getElementById('loading').hidden, 90000); },
  local: s => s.fonts.filter(f => f.source === 'local'),
  // Görünen öğenin metni; gizliyse ya da yoksa boş.
  shown: sel => { const e = document.querySelector(sel); return e && !e.hidden ? e.innerText : ''; },
  // Sayfanın donup donmadığını ölçer: iş sürerken 100 ms'lik zamanlayıcının kaç kez çalıştığı.
  ticker() { let n = 0; const iv = setInterval(() => n++, 100); return { stop: () => { clearInterval(iv); return n; } }; }
}`;

function stepSource(step, vars) {
  const fn = typeof step.js === 'function' ? step.js.toString() : `async () => { return (${step.js}); }`;
  return `(async () => { const h = ${HELPERS}; return await (${fn})(${JSON.stringify(vars)}, h); })()`;
}

function writeLibrary(ctx, lib) {
  fs.mkdirSync(ctx.userData, { recursive: true });
  // Google Fonts testlerde varsayılan olarak kapalı: ağ gerektirmesin.
  // lastVersion: testler "sürüme güncellendi" bildirimini görmesin (o, kendi testinde denenir).
  // theme: eski testler koyu temayı bekler; Sistem teması kendi testinde denenir.
  const data = { providers: { google: false }, ...lib, settings: { autoActivate: false, theme: 'dark', lastVersion: require('../package.json').version, ...(lib.settings || {}) } };
  fs.writeFileSync(path.join(ctx.userData, 'library.json'), JSON.stringify(data));
}

function runApp(test, ctx, vars) {
  return new Promise(resolve => {
    // js dışındaki alanlar (wait, shot, themeSource, fs…) main'e olduğu gibi gider; işlevse vars ile hesaplanır.
    const steps = test.steps.map(s => {
      const { js, ...rest } = s;
      const out = { wait: 0 };
      for (const [k, v] of Object.entries(rest)) out[k] = typeof v === 'function' ? v(vars) : v;
      if (js) out.js = stepSource(s, vars);
      return out;
    });
    // Varsayılanlar: Türkçe Windows (CI makinesi İngilizce olsa da) ve tepsi simgesi yok.
    // Dil ve tepsi testleri bunları ctx.config ile değiştirir.
    const env = { ...process.env, GFL_TEST: JSON.stringify({ locale: 'tr-TR', noTray: true, ...(ctx.config || {}), userData: ctx.userData, steps }) };
    delete env.ELECTRON_RUN_AS_NODE;
    // ctx.args: uygulamaya verilen komut satırı argümanları (ör. --hidden).
    const p = spawn(ELECTRON, [APP, ...(ctx.args || [])], { env, cwd: ROOT });
    const results = [];
    const uncaught = [];
    const log = [];
    let buf = '';
    const onData = d => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const line of lines) {
        const m = /^\[step (\d+)\] (.*)$/.exec(line);
        if (m) { try { results[+m[1]] = JSON.parse(m[2]); } catch { results[+m[1]] = { __error: 'çözümlenemedi: ' + m[2].slice(0, 200) }; } }
        else if (/^\[console\] (error|3) .*Uncaught/.test(line)) uncaught.push(line);
        if (line.trim()) log.push(line);
        if (VERBOSE) console.log('    │ ' + line.slice(0, 300));
      }
    };
    p.stdout.on('data', onData);
    p.stderr.on('data', onData);
    const timer = setTimeout(() => { log.push('[zaman aşımı]'); p.kill(); }, (test.timeout || 120) * 1000);
    p.on('exit', code => { clearTimeout(timer); resolve({ results, uncaught, log, code }); });
  });
}

// Geçici klasördeki fontları Windows'un oturum font listesinden kaldırır.
function unloadFonts(dir) {
  let koffi;
  try { koffi = require('koffi'); } catch { return 0; }
  const gdi = koffi.load('gdi32.dll');
  const remove = gdi.func('bool __stdcall RemoveFontResourceExW(str16 name, uint32 fl, void *res)');
  let n = 0;
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ttf|otf|ttc|otc)$/i.test(e.name)) { let k = 0; while (k < 16 && remove(p, 0, null)) k++; if (k) n++; }
    }
  };
  try { walk(dir); } catch { /* */ }
  if (n) {
    const user32 = koffi.load('user32.dll');
    const send = user32.func('intptr __stdcall SendMessageTimeoutW(intptr h, uint32 m, uintptr w, intptr l, uint32 f, uint32 t, _Out_ uintptr *r)');
    send(0xffff, 0x001d, 0, 0, 2, 1500, [0]);
  }
  return n;
}

function removeDir(dir) {
  const fixPerms = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      try { fs.chmodSync(p, 0o666); } catch { /* */ }
      if (e.isDirectory()) fixPerms(p);
    }
  };
  try { fixPerms(dir); } catch { /* */ }
  for (let i = 0; i < 10; i++) {
    try { fs.rmSync(dir, { recursive: true, force: true }); return true; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); }
  }
  return false;
}

function makeAssert() {
  const fails = [];
  let count = 0;
  const t = {
    ok(cond, msg) { count++; if (!cond) fails.push(msg); },
    equal(a, b, msg) { count++; if (a !== b) fails.push(`${msg} (beklenen ${JSON.stringify(b)}, gelen ${JSON.stringify(a)})`); },
    step(r, i, msg) {
      const v = r[i];
      if (v === undefined) { fails.push(`${msg}: adım ${i} sonuç vermedi`); return {}; }
      if (v && v.__error) { fails.push(`${msg}: adım ${i} hata verdi: ${v.__error}`); return {}; }
      return v || {};
    }
  };
  return { t, fails, count: () => count };
}

function loadTests() {
  const out = [];
  for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort()) {
    for (const test of [].concat(require(path.join(__dirname, f)))) {
      test.file = f;
      test.group = test.group || 'default';
      out.push(test);
    }
  }
  return out.filter(t => groups.includes(t.group) && (!filters.length || filters.some(f => t.name.includes(f))));
}

(async () => {
  const tests = loadTests();
  if (!tests.length) { console.error('Çalıştırılacak test yok.'); process.exit(1); }
  console.log(`Swashly testleri — ${tests.length} test — uygulama: ${path.relative(ROOT, APP) || '.'}\n`);
  const t0 = Date.now();
  let failed = 0;
  for (const test of tests) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gfl-test-'));
    const ctx = { dir, userData: path.join(dir, 'userData'), writeLibrary: lib => writeLibrary(ctx, lib) };
    const started = Date.now();
    const { t, fails, count } = makeAssert();
    let run = { results: [], uncaught: [], log: [] };
    try {
      const vars = (await (test.prepare ? test.prepare(ctx) : null)) || {};
      // noLibrary: test kullanıcı klasörünü kendisi hazırlar (ör. eski klasörden taşıma testi).
      if (!test.noLibrary && !fs.existsSync(path.join(ctx.userData, 'library.json'))) writeLibrary(ctx, {});
      run = await runApp(test, ctx, vars);
      await test.check(run.results, t, { ...ctx, vars, log: run.log });
      if (!test.allowUncaught) t.ok(!run.uncaught.length, 'arayüzde yakalanmamış hata: ' + run.uncaught.join(' | ').slice(0, 300));
    } catch (e) {
      fails.push('test çalıştırılamadı: ' + (e.stack || e));
    } finally {
      if (test.cleanup) { try { await test.cleanup(ctx); } catch (e) { fails.push('temizlik başarısız: ' + e.message); } }
      const unloaded = unloadFonts(dir);
      if (unloaded && VERBOSE) console.log(`    │ ${unloaded} test fontu Windows'tan kaldırıldı`);
      if (!KEEP) removeDir(dir);
    }
    const sec = ((Date.now() - started) / 1000).toFixed(1);
    if (fails.length) {
      failed++;
      console.log(`✗ ${test.name}  (${sec} sn)`);
      for (const f of fails) console.log('    - ' + f);
      if (!VERBOSE) for (const l of run.log.slice(-15)) console.log('    │ ' + l.slice(0, 300));
    } else {
      console.log(`✓ ${test.name}  (${count()} denetim, ${sec} sn)`);
    }
    if (KEEP) console.log('    geçici klasör: ' + dir);
  }
  console.log(`\n${tests.length - failed} geçti, ${failed} başarısız — ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
  process.exit(failed ? 1 : 0);
})();
