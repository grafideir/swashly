// Basit JSON kalıcılığı (userData içinde).
const fs = require('fs');
const path = require('path');

class Store {
  constructor(file, defaults) {
    this.file = file;
    this.data = structuredClone(defaults);
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      Object.assign(this.data, raw);
      for (const k of Object.keys(defaults)) {
        if (defaults[k] && typeof defaults[k] === 'object' && !Array.isArray(defaults[k])) {
          this.data[k] = Object.assign(structuredClone(defaults[k]), raw[k] || {});
        }
      }
    } catch { /* ilk çalıştırma */ }
    this.timer = null;
  }
  get(k) { return this.data[k]; }
  set(k, v) { this.data[k] = v; this.save(); }
  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 300);
  }
  flush() {
    clearTimeout(this.timer);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
}

module.exports = { Store };
