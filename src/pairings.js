// Font çifti kayıtları yalnızca bu profilde tutulur. Kitaplık ve eşitleme
// dosyalarından bağımsızdır. Önizleme metni veya arama geçmişi kabul edilmez.
const { Store } = require('./store');
const { createBackups } = require('./pair-backups');
const { cleanStr, isObj } = require('./sanitize');

const MAX_PAIRS = 200;
const key = name => name.toLocaleLowerCase('tr-TR');
const validSize = n => Number.isInteger(n) && n >= 8 && n <= 200;
const validId = id => typeof id === 'string' && id.length <= 4096 && /^[lg]:.+/.test(id) && cleanStr(id, 4096) === id;
function readName(value) {
  const name = cleanStr(value, 65).normalize('NFC');
  return name.length <= 64 ? name : '';
}

function readPair(item) {
  if (!isObj(item)) return null;
  const { ids, size, leading, dark } = item;
  const name = readName(item.name);
  if (!name || !validId(ids?.head) || !validId(ids?.body) || !validSize(size?.head) || !validSize(size?.body) ||
      !Number.isFinite(leading) || leading < 0.8 || leading > 2.5 || !Number.isInteger(leading * 20) ||
      typeof dark !== 'boolean') return null;
  return { name, ids: { head: ids.head, body: ids.body }, size: { head: size.head, body: size.body }, leading, dark };
}

function normalize(raw) {
  const items = [], names = new Set();
  if (Array.isArray(raw)) for (const row of raw) {
    const pair = readPair(row);
    if (!pair || names.has(key(pair.name))) continue;
    if (row.starred === true) pair.starred = true;
    names.add(key(pair.name));
    items.push(pair);
    if (items.length === MAX_PAIRS) break;
  }
  return items;
}

function createPairings(file, fonts) {
  const store = new Store(file, [], { normalize });
  const backups = createBackups(file, { normalize, key, limit: MAX_PAIRS });
  let revision = 0;
  function commit(next, name) {
    const previous = store.data;
    store.data = next;
    if (!store.flush()) {
      store.data = previous;
      return { error: 'write' };
    }
    revision++;
    return { items: next, name };
  }
  return (action = 'list', data) => {
    const items = store.data;
    if (action === 'list') return { items };
    if (['backups', 'backup', 'deleteBackup', 'restore'].includes(action)) {
      return backups(action, data, items, revision, commit);
    }
    if (!isObj(data)) return { error: 'invalid' };
    const next = items.slice();
    const index = items.findIndex(p => p.name === data.previous);
    if (action !== 'save' && index === -1) return { error: 'invalid' };
    let name;
    if (action === 'delete') next.splice(index, 1);
    else if (action === 'star') {
      if (typeof data.starred !== 'boolean') return { error: 'invalid' };
      const pair = next[index] = { ...items[index] };
      if (data.starred) pair.starred = true;
      else delete pair.starred;
      name = pair.name;
    } else if (action === 'repair') {
      // Tarama sürerken bir font geri gelmiş olabilir. Yalnız şu anda eksik
      // olan alanların tamamını değiştir. Kalan tasarımı disk kaydından al.
      const pair = items[index];
      const lost = ['head', 'body'].filter(role => !fonts.has(pair.ids[role]));
      if (!lost.length || !isObj(data.ids) || Object.keys(data.ids).length !== lost.length) return { error: 'invalid' };
      const ids = { ...pair.ids };
      for (const role of lost) {
        const id = data.ids[role];
        if (!validId(id) || !fonts.has(id)) return { error: 'missing' };
        ids[role] = id;
      }
      name = pair.name;
      next[index] = { ...pair, ids };
    } else {
      name = readName(data.name);
      if (!name || !['save', 'rename'].includes(action)) return { error: 'invalid' };
      if (items.some((p, i) => (action === 'save' || i !== index) && key(p.name) === key(name))) return { error: 'duplicate' };
      if (action === 'rename') next[index] = { ...items[index], name };
      else {
        const pair = readPair(data);
        if (!pair) return { error: 'invalid' };
        if (!fonts.has(pair.ids.head) || !fonts.has(pair.ids.body)) return { error: 'missing' };
        if (items.length >= MAX_PAIRS) return { error: 'limit' };
        next.unshift(pair);
      }
    }
    return commit(next, name);
  };
}

module.exports = { createPairings };
