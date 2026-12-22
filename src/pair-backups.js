// Yedekler ayrı bir dosyada. Geri alma planı ve içeriği ana süreçte belirlenir.
// Arayüz yalnızca önizlemedeki yedeği ve işaretlenen satır adlarını seçer.
const path = require('path');
const { Store } = require('./store');

const MAX_BACKUPS = 5;
const sameDesign = (a, b) => a.leading === b.leading && a.dark === b.dark &&
  a.ids.head === b.ids.head && a.ids.body === b.ids.body &&
  a.size.head === b.size.head && a.size.body === b.size.body;

function copyName(name, n) {
  const suffix = ' (' + n + ')';
  // Uzun bir adın sonunda tek başına yarım bir Unicode karakteri bırakma.
  return name.slice(0, 64 - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + suffix;
}

function preview(saved, items, key) {
  const live = new Map(items.map(p => [key(p.name), p]));
  const reserved = new Set(saved.map(p => key(p.name)));
  return saved.map(pair => {
    let target = pair.name;
    let match = live.get(key(target));
    if (match && !sameDesign(pair, match)) {
      // Aynı yedeği tekrar açınca daha önce alınmış kopyayı bul. Yedekteki
      // diğer adları ve bu işlemde önerdiğimiz adları da ayır.
      match = items.find(item => {
        if (!sameDesign(pair, item) || reserved.has(key(item.name))) return false;
        const n = Number(/ \((\d+)\)$/.exec(item.name)?.[1]);
        return n >= 2 && key(item.name) === key(copyName(pair.name, n));
      });
      if (match) target = match.name;
      else {
        let n = 2;
        do { target = copyName(pair.name, n++); }
        while (reserved.has(key(target)) || live.has(key(target)));
      }
      reserved.add(key(target));
    }
    const kind = match ? (pair.starred && !match.starred ? 'star' : 'same') :
      target === pair.name ? 'add' : 'copy';
    return { ...pair, target: match?.name ?? target, kind };
  });
}

function createBackups(file, { normalize, key, limit }) {
  function load(raw) {
    const ids = new Set(), backups = [];
    if (Array.isArray(raw)) for (const row of raw) {
      const id = row?.id;
      if (!Number.isSafeInteger(id) || id < 1 || id > 8640000000000000 || ids.has(id)) continue;
      const items = normalize(row.items);
      if (!items.length) continue;
      ids.add(id);
      backups.push({ id, items });
      if (backups.length === MAX_BACKUPS) break;
    }
    return backups;
  }

  let store;
  return (action, data, items, revision, commit) => {
    store ??= new Store(path.join(path.dirname(file), 'pairings-backups.json'), [], { normalize: load });
    const backups = store.data;
    const selected = data?.id === undefined && action === 'backups' ? backups[0] :
      backups.find(b => b.id === data?.id);
    function view(active) {
      return {
        backups: store.data.map(b => ({ id: b.id, count: b.items.length, stars: b.items.filter(p => p.starred).length })),
        id: active?.id, revision, rows: active ? preview(active.items, items, key) : [],
        free: limit - items.length, count: items.length, max: MAX_BACKUPS
      };
    }
    if (action === 'backups') return view(selected);
    if (action === 'restore') {
      if (!selected || revision !== data.revision) return { error: 'stale' };
      const { names } = data;
      if (!Array.isArray(names) || !names.length || names.length > selected.items.length) return { error: 'invalid' };
      const wanted = new Set(names);
      const rows = preview(selected.items, items, key).filter(row => row.kind !== 'same' && wanted.has(row.name));
      if (rows.length !== names.length) return { error: 'invalid' };
      const next = items.slice();
      for (const row of rows) {
        if (row.kind === 'star') {
          const index = items.findIndex(pair => pair.name === row.target);
          next[index] = { ...items[index], starred: true };
        } else {
          if (next.length >= limit) return { error: 'limit' };
          const pair = selected.items.find(p => p.name === row.name);
          next.push({ ...pair, name: row.target });
        }
      }
      return commit(next, rows[0].target);
    }

    if (action === 'backup') {
      if (!items.length) return { error: 'empty' };
      if (backups.length >= MAX_BACKUPS) return { error: 'backupLimit' };
      let id = Date.now();
      while (backups.some(b => b.id === id)) id++;
      store.data = [{ id, items: structuredClone(items) }, ...backups];
    } else if (action === 'deleteBackup' && selected) {
      store.data = backups.filter(b => b !== selected);
    } else return { error: 'invalid' };
    if (!store.flush()) {
      store.data = backups;
      return { error: 'write' };
    }
    return view(store.data[0]);
  };
}

module.exports = { createBackups };
