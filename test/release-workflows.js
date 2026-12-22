// Yapılandırmayı çalıştırmadan GitHub izinlerini ve sürüm adımlarını doğrula.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const semver = require('semver');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const load = name => yaml.load(read('.github/workflows/' + name + '.yml'));
const ci = load('ci');
const release = load('release');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json')).packages;
const flows = [ci, release];
const steps = job => job.steps;
const commands = job => steps(job).map(s => s.run).filter(Boolean);

test('Yalnızca taslak işi depoya yazabilir ve proje kodu çalıştırmaz', () => {
  for (const flow of flows) {
    assert.deepEqual(flow.permissions, { contents: 'read' });
    for (const [id, job] of Object.entries(flow.jobs)) {
      if (flow === release && id === 'draft') continue;
      assert.deepEqual(job.permissions ?? flow.permissions, { contents: 'read' });
      assert.doesNotMatch(JSON.stringify(job), /GH_TOKEN|github\.token|secrets\.GITHUB_TOKEN/i);
    }
  }
  const { build, draft } = release.jobs;
  assert.ok(build && draft);
  assert.equal(draft.needs, 'build');
  assert.deepEqual(draft.permissions, { contents: 'write' });
  assert.equal(draft.if, undefined);
  assert.deepEqual(steps(draft).filter(s => s.uses).map(s => s.uses.split('@')[0]), ['actions/download-artifact']);
  assert.equal(commands(draft).length, 1);
  const cmd = commands(draft)[0];
  assert.match(cmd, /gh release create .*--draft\b.*--verify-tag\b/);
  assert.match(cmd, /--repo\s+\$env:GITHUB_REPOSITORY/);
  assert.doesNotMatch(cmd, /\b(node|npm|npx|iex|Invoke-Expression|Start-Process)\b|\.ps1\b/i);
  assert.doesNotMatch(cmd, /\$\{\{/);
});

test('Dış adımlar tam kayıt kimliğine sabitlenir, Git kimliği diskte tutulmaz', () => {
  for (const flow of flows) {
    for (const job of Object.values(flow.jobs)) {
      for (const s of steps(job).filter(s => s.uses)) {
        assert.match(s.uses, /^actions\/[a-z-]+@[0-9a-f]{40}$/);
        if (s.uses.startsWith('actions/checkout@')) assert.equal(s.with?.['persist-credentials'], false);
      }
    }
  }
});

test('Her iki derleme de kaynak ve yoğun kullanım dahil paket testlerini zorunlu tutar', () => {
  assert.equal(pkg.scripts['test:packaged'], 'node test/run.js --all --app dist/win-unpacked/resources/app.asar');
  for (const job of [ci.jobs['test-and-build'], release.jobs.build]) {
    const tasks = commands(job);
    let last = -1;
    for (const task of ['npm ci', 'npm test', 'npm run dist', 'npm run test:packaged', 'node test/installer.js', 'node test/upgrade.js']) {
      const pos = tasks.indexOf(task);
      assert.ok(pos > last, task);
      assert.ok(!job.steps.find(s => s.run === task)['continue-on-error']);
      last = pos;
    }
    assert.ok(tasks.some(s => s.includes('npm run dist:store')));
    assert.ok(tasks.some(s => s.includes('scripts/check-appx.ps1')));
    assert.ok(tasks.includes('npm audit --omit=dev --audit-level=moderate'));
  }
});

test('Taslak sadece bu çalışmanın doğrulanmış dört dosyasını alır, mağaza paketi ayrıdır', () => {
  const {build, draft} = release.jobs;
  assert.ok(build && draft);
  const upload = steps(build).find(s => s.with?.name === 'github-release');
  const download = steps(draft).find(s => s.uses?.startsWith('actions/download-artifact@'));
  assert.ok(upload && download);
  assert.equal(upload.with['if-no-files-found'], 'error');
  assert.equal(download.with.name, upload.with.name);
  assert.equal(download.with['digest-mismatch'], 'error');
  assert.ok(!('run-id' in download.with));
  assert.ok(!('repository' in download.with));
  assert.ok(steps(build).some(s => s.with?.path?.endsWith('.appx') && s.with['retention-days'] === 90));
  const cmd = commands(draft)[0];
  assert.match(cmd, /-setup\.exe/);
  assert.match(cmd, /-portable\.exe/);
  assert.match(cmd, /\.blockmap/);
  assert.match(cmd, /latest\.yml/);
  assert.match(cmd, /Get-FileHash .*SHA256/);
  assert.doesNotMatch(cmd, /\.appx|gh release (upload|edit)/);
});

test('Güncelleyici ve derleyicide düzeltilmiş semver kullanılıyor', () => {
  for (const dep of ['electron-updater','app-builder-lib']) {
    const entry = lock['node_modules/' + dep + '/node_modules/semver'] ?? lock['node_modules/semver'];
    assert.ok(semver.satisfies(entry.version, '^7.8.6'), dep + ' / ' + entry.version);
  }
});

test('Güncelleme yönlendirmeleri için düzeltilmiş sürümler kilitli', () => {
  const updater = lock['node_modules/electron-updater'];
  assert.ok(semver.satisfies(updater.version, '^6.8.12'), updater.version);
  assert.ok(semver.subset(pkg.dependencies['electron-updater'], '^6.8.12'));
  for (const name of ['electron-updater', 'app-builder-lib']) {
    const mod = 'node_modules/' + name;
    const runtime = lock[mod + '/node_modules/builder-util-runtime'] ?? lock['node_modules/builder-util-runtime'];
    assert.ok(semver.satisfies(runtime.version, '^9.7.1'), name + ' / ' + runtime.version);
    assert.ok(semver.satisfies(runtime.version, lock[mod].dependencies['builder-util-runtime']));
  }
});

test('Zorunlu test-and-build denetimi yalnızca belge değiştiğinde de başlar', () => {
  assert.ok(ci.jobs['test-and-build']);
  for (const event of ['push', 'pull_request']) {
    assert.ok(Object.hasOwn(ci.on, event));
    assert.equal(ci.on[event]?.paths, undefined);
    assert.equal(ci.on[event]?.['paths-ignore'], undefined);
  }
});

test('Paketleme araçlarında bilinen uyarıları taşıyan sürümlere dönülmez', () => {
  const ranges = { tar: '>=8.0.2', minimatch: '<7 || >=11.0.8', plist: '>=5.0.1' };
  for (const [key, entry] of Object.entries(lock)) {
    const name = key.split('/').pop();
    if (!Object.hasOwn(ranges, name)) continue;
    assert.ok(semver.satisfies(entry.version, ranges[name]), key + ' / ' + entry.version);
  }
});

test('İki iş akışında da yüksek riskli derleme bağımlılığı paketlemeyi durdurur', () => {
  for (const job of [ci.jobs['test-and-build'], release.jobs.build]) {
    const tasks = commands(job);
    const index = tasks.indexOf('npm audit --include=dev --audit-level=high');
    assert.ok(index > tasks.indexOf('npm ci') && index < tasks.indexOf('npm run dist'));
    assert.ok(!steps(job).find(s => s.run === tasks[index])['continue-on-error']);
  }
});

test('Yerel modül derleyicisi arşiv aracının desteklediği sürümü ister', () => {
  const dir = 'node_modules/node-gyp';
  const version = (lock[dir + '/node_modules/tar'] ?? lock['node_modules/tar']).version;
  assert.ok(semver.satisfies(version, lock[dir].dependencies.tar), 'node-gyp / tar ' + version);
});
