// Yalnızca görsel ayarları. Font çiftleri ve eşitleme dosyalarıyla paylaşılmaz.
const { Store } = require('./store');
const { cleanStr, isObj } = require('./sanitize');

const LIMIT = 24;
const key = name => name.toLocaleLowerCase('tr-TR');
const color = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);

function readLayout(data) {
  if (!isObj(data)) return null;
  const name = cleanStr(data.name, 65).normalize('NFC');
  const { format, align, paper, ink, transparent, showInfo } = data;
  if (!name || name.length > 64 || !['auto', 'square', 'post', 'story', 'wide'].includes(format) ||
      !['left', 'center', 'right'].includes(align) || !color(paper) || !color(ink) ||
      typeof transparent !== 'boolean' || typeof showInfo !== 'boolean') return null;
  return { name, format, align, paper: paper.toLowerCase(), ink: ink.toLowerCase(), transparent, showInfo };
}

function normalize(raw) {
  const list = [], used = new Set();
  if (Array.isArray(raw)) for (const row of raw) {
    const item = readLayout(row);
    if (!item || used.has(key(item.name))) continue;
    list.push(item);
    used.add(key(item.name));
    if (list.length === LIMIT) break;
  }
  return list;
}

function createLayouts(file) {
  const store = new Store(file, [], { normalize });
  return (action = 'list', data) => {
    const items = store.data;
    if (action === 'list') return { items };
    if (!isObj(data) || !['save', 'rename', 'update', 'delete'].includes(action)) return { error: 'invalid' };
    const next = items.slice();
    let index = -1;
    if (action !== 'save') {
      // Onay penceresindeki kayıt bu sırada değiştiyse üzerine yazma.
      const old = readLayout(data.previous);
      if (!old) return { error: 'invalid' };
      index = items.findIndex(row => Object.keys(row).every(k => row[k] === old[k]));
      if (index < 0) return { error: 'stale' };
    }
    if (action === 'delete') next.splice(index, 1);
    else {
      let item;
      if (action === 'rename') item = readLayout({ ...items[index], name: data.name });
      else if (action === 'update') item = readLayout({ ...data, name: items[index].name });
      else item = readLayout(data);
      if (!item) return { error: 'invalid' };
      if (items.some((row, i) => i !== index && key(row.name) === key(item.name))) return { error: 'duplicate' };
      if (index >= 0) next[index] = item;
      else {
        if (items.length >= LIMIT) return { error: 'limit' };
        next.unshift(item);
      }
    }
    store.data = next;
    if (!store.flush()) {
      store.data = items;
      return { error: 'write' };
    }
    return { items: next };
  };
}

module.exports = { createLayouts };
