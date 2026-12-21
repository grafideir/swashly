// Basit JSON kalıcılığı (userData içinde).
// - Bozuk dosya sessizce silinmez: library.json.corrupt-<zaman> olarak yedeklenir.
// - Okunan veri normalize() ile doğrulanır; yanlış türde değerler açılışı engellemez.
// - Yazma hataları (salt okunur dosya, OneDrive/antivirüs kilidi) uygulamayı çökertmez.
const fs = require('fs');
const path = require('path');

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// - serialize: bellekteki veriyi diskteki biçime çevirir; onSaved: başarılı kayıttan sonra çağrılır.
class Store {
  constructor(file, defaults, { normalize = (raw, d) => ({ ...structuredClone(d), ...raw }), serialize = d => d, onSaved = () => {}, onError = () => {} } = {}) {
    this.file = file;
    this.onError = onError;
    this.serialize = serialize;
    this.onSaved = onSaved;
    this.timer = null;
    this.failed = false;
    let raw = {};
    this.existed = fs.existsSync(file); // ilk açılış mı, yoksa var olan bir kitaplık mı
    if (this.existed) {
      try {
        raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (e) {
        const backup = `${file}.corrupt-${Date.now()}`;
        try { fs.renameSync(file, backup); } catch { /* */ }
        this.recovered = backup;
        raw = {};
      }
    }
    try { fs.rmSync(file + '.tmp', { force: true }); } catch { /* */ }
    this.data = normalize(raw, defaults);
  }

  get(k) { return this.data[k]; }
  set(k, v) { this.data[k] = v; this.save(); }

  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    clearTimeout(this.timer);
    const tmp = this.file + '.tmp';
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(tmp, JSON.stringify(this.serialize(this.data)));
      let err = null;
      for (let i = 0; i < 6; i++) {
        try { fs.renameSync(tmp, this.file); err = null; break; } catch (e) {
          err = e;
          if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) break;
          sleepSync(50 * (i + 1));
        }
      }
      if (err) throw err;
      this.failed = false;
      try { this.onSaved(this.data); } catch (e) { this.onError(e); }
      return true;
    } catch (e) {
      try { fs.rmSync(tmp, { force: true }); } catch { /* */ }
      if (!this.failed) this.onError(e);
      this.failed = true;
      return false;
    }
  }
}

module.exports = { Store };
