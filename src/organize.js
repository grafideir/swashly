// Alt koleksiyonlar: ağaç onarımı, disk ve yan dosya biçimi, eski sürümlerle uyum.
//
// Bellekte koleksiyon: { id, name (kısa ad), fonts, parent (üst koleksiyonun yerel kimliği | null),
//   uid (bilgisayarlar arası kalıcı kimlik), moved (üstünün son değiştiği zaman), aka (eski düz yollar) }.
//
// Eski sürümler (1.4.0 ve öncesi) library.json'daki bilmedikleri alanları atar ve dosyayı ilk
// kayıtta ekler olmadan yazar. Bu yüzden:
//  - library.json'da koleksiyonun adı düz yoldur ("Müşteri A › Logo"): eski sürüm alt koleksiyonu
//    bu adla görür, senkronda adla eşleştirdiği için kopya oluşturmaz. Kısa ad `short` alanındadır.
//  - Aynı bilgiler library-extra.json yan dosyasında da tutulur; eski sürüm bu dosyayı bilmez.
//    library.json'da `short` yoksa (eski sürüm yazmış) düzen yan dosyadan geri kurulur.
const fs = require('fs');
const crypto = require('crypto');
const { cleanStr, isObj, strArray, FORBIDDEN_KEYS, fixes: cleanFixes, MAX_FIXES } = require('./sanitize');

const SEP = ' › ';
const MAX_DEPTH = 5;
const NAME_MAX = 120;

// Eski sürümlerin göreceği düz ad, eski sürümün kestiği uzunlukta. İki kez temizlemek aynı
// sonucu verir: eski sürüm okuyup yeniden yazınca ad değişmez.
const flatName = s => cleanStr(cleanStr(s, NAME_MAX), NAME_MAX);

function byIdMap(list) {
  const m = new Map();
  for (const c of list) m.set(c.id, c);
  return m;
}

// Kendine bağlantı, olmayan üst, döngü ve 5 düzeyi aşan zincir: o koleksiyon üst düzeye alınır,
// hiçbir şey silinmez. Her koleksiyon için en fazla 6 adım yürünür.
function fixTree(list) {
  const byId = byIdMap(list);
  for (const c of list) if (!c.parent || c.parent === c.id || !byId.has(c.parent)) c.parent = null;
  for (const c of list) {
    let p = c.parent, depth = 1;
    const seen = new Set([c.id]);
    while (p) {
      if (seen.has(p) || ++depth > MAX_DEPTH) { c.parent = null; break; }
      seen.add(p);
      p = byId.get(p).parent;
    }
  }
  return list;
}

// Kökten koleksiyona adlar (ağaç onarılmış varsayılır; yine de en fazla 6 adım).
function pathsOf(list) {
  const byId = byIdMap(list);
  const out = new Map();
  for (const c of list) {
    const names = [c.name];
    let p = c.parent;
    for (let n = 0; p && n <= MAX_DEPTH; n++) {
      const pc = byId.get(p);
      if (!pc) break;
      names.unshift(pc.name);
      p = pc.parent;
    }
    out.set(c.id, names);
  }
  return out;
}

function flatPaths(list) {
  const m = new Map();
  for (const [id, names] of pathsOf(list)) m.set(id, flatName(names.join(SEP)));
  return m;
}

// Kalıcı kimlik: eski (kimliksiz) koleksiyonlarda yoldan türetilir; aynı ad iki bilgisayarda
// aynı kimliği verir. 1.5.0'da yeni oluşturulanlar (fresh) rastgele kimlik alır.
const hashUid = s => 'h' + crypto.createHash('sha1').update(s, 'utf8').digest('hex').slice(0, 16);
const randomUid = () => 'r' + crypto.randomBytes(8).toString('hex');
function ensureUids(list, fresh = new Set()) {
  const seen = new Set();
  for (const c of list) {
    if (typeof c.uid === 'string' && c.uid && !seen.has(c.uid)) seen.add(c.uid);
    else c.uid = null;
  }
  let flats = null;
  for (const c of list) {
    if (c.uid) continue;
    let uid;
    if (fresh.has(c.id)) { do uid = randomUid(); while (seen.has(uid)); } else {
      flats = flats || flatPaths(list);
      const base = flats.get(c.id);
      uid = hashUid(base);
      for (let k = 2; seen.has(uid); k++) uid = hashUid(base + '#' + k);
    }
    seen.add(uid);
    c.uid = uid;
  }
  return list;
}

// Yolu değişen (taşınan, yeniden adlandırılan ya da üstü değişen) koleksiyonların eski düz yolu
// hatırlanır: eski sürümlü bir bilgisayar o yolu senkrona yazarsa aynı koleksiyonla eşleşir.
function trackAliases(before, after) {
  const old = flatPaths(before), now = flatPaths(after);
  for (const c of after) {
    const o = old.get(c.id), n = now.get(c.id);
    if (!o || o === n) continue;
    c.aka = [o, ...(c.aka || []).filter(x => x !== o)].filter(x => x !== n).slice(0, 8);
  }
}

const shape = c => ({ id: c.id, name: c.name, fonts: c.fonts, parent: c.parent || null, uid: c.uid || null, moved: c.moved || 0, aka: Array.isArray(c.aka) ? c.aka : [] });

// Arayüzden gelen liste: arayüz yalnızca ad, font ve üst bağlantıyı değiştirir. Kimlik, taşınma
// zamanı ve eski yollar ana süreçte tutulur; arayüzün gönderdiği değerler yok sayılır.
function fromUi(prev, list, now = Date.now()) {
  const old = byIdMap(prev);
  const fresh = new Set();
  const out = list.map(c => {
    const o = old.get(c.id);
    if (!o) fresh.add(c.id);
    return { id: c.id, name: c.name, fonts: c.fonts, parent: c.parent || null, uid: o ? o.uid : null, moved: o ? (o.moved || 0) : 0, aka: o && Array.isArray(o.aka) ? [...o.aka] : [] };
  });
  fixTree(out);
  for (const n of out) {
    const o = old.get(n.id);
    if ((o ? o.parent || null : null) !== n.parent) n.moved = now;
  }
  ensureUids(out, fresh);
  trackAliases(prev, out);
  return out;
}

// Üst düzeyde, alt koleksiyonu olmayan ve adı iç içe bir koleksiyonun yolu olan düz kopya
// ("Müşteri A › Logo", eski sürümün yazdığı) o koleksiyonla birleştirilir; fontları korunur.
function dedupeFlat(list) {
  const hasKids = new Set(list.filter(c => c.parent).map(c => c.parent));
  const flats = flatPaths(list);
  const nested = new Map();
  for (const c of list) if (c.parent && !nested.has(flats.get(c.id))) nested.set(flats.get(c.id), c);
  const drop = new Set();
  for (const c of list) {
    if (c.parent || hasKids.has(c.id) || !c.name.includes(SEP)) continue;
    const n = nested.get(c.name);
    if (!n || n === c) continue;
    n.fonts = [...new Set([...n.fonts, ...c.fonts])];
    drop.add(c.id);
  }
  if (drop.size) {
    const keep = list.filter(c => !drop.has(c.id));
    list.length = 0;
    list.push(...keep);
  }
  return drop.size;
}

// Kimliksiz ya da eksik alanlı koleksiyonları tamamlar ve ağacı onarır.
function tidy(list) {
  const shaped = list.map(shape);
  fixTree(shaped);
  ensureUids(shaped);
  list.length = 0;
  list.push(...shaped);
  return list;
}

// ---------- Senkron ----------
const MAX_COLLECTIONS = 1000; // açılıştaki sınırla aynı

// Ağaç sırası (üst önce, kardeşler kayıt sırasıyla). Ağaç onarılmış varsayılır.
function treeOrder(list) {
  const kids = new Map();
  for (const c of list) {
    const p = c.parent || null;
    if (!kids.has(p)) kids.set(p, []);
    kids.get(p).push(c);
  }
  const out = [], seen = new Set();
  const walk = p => { for (const c of kids.get(p) || []) if (!seen.has(c.id)) { seen.add(c.id); out.push(c); walk(c.id); } };
  walk(null);
  for (const c of list) if (!seen.has(c.id)) { seen.add(c.id); out.push(c); }
  return out;
}

// Senkron dosyasına: { name: düz yol, fonts } (eski sürümlerin okuduğu) + { id: kalıcı kimlik,
// short, parent: üstün kalıcı kimliği, moved }. Üst önce yazılır.
function exportEntries(list, toKey) {
  const flats = flatPaths(list);
  const uidOf = new Map(list.map(c => [c.id, c.uid]));
  return treeOrder(list).map(c => ({
    name: flats.get(c.id), fonts: c.fonts.map(toKey).filter(Boolean),
    id: c.uid, short: c.name, parent: c.parent ? uidOf.get(c.parent) || null : null, moved: c.moved || 0
  }));
}

// Senkron dosyasından içe aktarma (girdiler sanitize.syncCollections'tan geçmiş olmalı).
// Eşleştirme: kalıcı kimlik → düz yol → eski yollar (aka) → yeni koleksiyon. Kısa adla eşleştirilmez:
// "Müşteri A › Logo" ile "Müşteri B › Logo" karışmaz. Fontlar her zaman birleştirilir; silme ve
// yeniden adlandırma yayılmaz. Üst bağlantı yalnızca 1.5.0 girdisinden ve şu durumlarda uygulanır:
// koleksiyon bu içe aktarmada oluşturulduysa, girdinin taşınma zamanı yereldekinden yeniyse ya da
// yereldeki koleksiyon eski sürümün bıraktığı düz kopyaysa (üst düzeyde, adı tam olarak girdinin yolu).
function importCollections(prev, entries, toId, { now = Date.now(), newId } = {}) {
  const list = prev.map(shape).map(c => ({ ...c, aka: [...c.aka] }));
  const flats = flatPaths(list);
  const byUid = new Map(), byFlat = new Map(), byAka = new Map();
  for (const c of list) if (c.uid && !byUid.has(c.uid)) byUid.set(c.uid, c);
  // Aynı yolda hem iç içe hem düz kopya varsa iç içe olan tercih edilir (düz kopya sonra birleşir).
  for (const c of [...list.filter(c => c.parent), ...list.filter(c => !c.parent)]) if (!byFlat.has(flats.get(c.id))) byFlat.set(flats.get(c.id), c);
  for (const c of list) for (const a of c.aka) if (!byFlat.has(a) && !byAka.has(a)) byAka.set(a, c);

  const hits = [];
  const byEntryUid = new Map();
  for (const e of entries) {
    let t = (e.uid && byUid.get(e.uid)) || byFlat.get(e.name) || byAka.get(e.name) || null;
    let created = false;
    if (!t) {
      if (list.length >= MAX_COLLECTIONS) continue;
      t = { id: newId(), name: e.short || e.name, fonts: [], parent: null, uid: e.uid || null, moved: 0, aka: [] };
      list.push(t);
      created = true;
      if (t.uid) byUid.set(t.uid, t);
      byFlat.set(e.name, t);
    }
    const set = new Set(t.fonts);
    for (const k of e.fonts) { const id = toId(k); if (id) set.add(id); }
    t.fonts = [...set];
    if (e.uid) {
      if (!byEntryUid.has(e.uid)) byEntryUid.set(e.uid, t);
      hits.push({ e, t, created });
    }
  }

  for (const { e, t, created } of hits) {
    const want = e.parent ? byEntryUid.get(e.parent) || byUid.get(e.parent) : null;
    if (want === undefined || want === t) continue; // üst bu dosyada da burada da yok: yerinde kalır
    const flatCopy = !t.parent && t.name === e.name && e.name !== e.short;
    if (!created && !flatCopy && !(e.moved > t.moved)) continue;
    if (flatCopy) t.name = e.short;
    t.parent = want ? want.id : null;
    if (e.moved > t.moved) t.moved = Math.min(e.moved, now + 86400000);
  }

  fixTree(list);
  ensureUids(list);
  trackAliases(prev, list);
  dedupeFlat(list);
  return list;
}

// ---------- Aile adı düzeltmeleri ----------
// Senkron birleştirmesi: anahtar başına zamanı yeni olan kazanır ("özgün ada döndür" işareti de).
// Zamanlar eşitse iki bilgisayar da aynı kaydı seçsin diye metin karşılaştırılır. Yerel nesne değişmez.
function mergeFixes(local, incoming) {
  const out = { ...local };
  let changed = false, n = Object.keys(out).length;
  for (const [k, e] of Object.entries(incoming || {})) {
    const cur = out[k];
    if (!cur) {
      if (n >= MAX_FIXES) continue;
      n++;
    } else if (!(e.t > cur.t || (e.t === cur.t && JSON.stringify(e) > JSON.stringify(cur)))) continue;
    out[k] = e;
    changed = true;
  }
  return { fixes: out, changed };
}

// ---------- Disk ----------
function toDisk(data) {
  const cols = data.collections || [];
  const flats = flatPaths(cols);
  return {
    ...data,
    collections: cols.map(c => ({
      id: c.id, name: flats.get(c.id), fonts: c.fonts, short: c.name, parent: c.parent || null,
      uid: c.uid || undefined, moved: c.moved || 0, aka: c.aka && c.aka.length ? c.aka : undefined
    }))
  };
}

function sideOf(data) {
  const cols = data.collections || [];
  const flats = flatPaths(cols);
  const collections = {};
  for (const c of cols) {
    if (FORBIDDEN_KEYS.has(c.id)) continue;
    collections[c.id] = { short: c.name, full: flats.get(c.id), parent: c.parent || null, uid: c.uid || null, moved: c.moved || 0, aka: c.aka || [] };
  }
  return { version: 1, collections, fixes: data.fixes || {} };
}

// Yan dosya yerel ama yine de doğrulanır: bozuk ya da elle düzenlenmiş olabilir.
function parseSide(raw) {
  if (!isObj(raw) || !isObj(raw.collections)) return null;
  const m = new Map();
  for (const [id, e] of Object.entries(raw.collections)) {
    if (FORBIDDEN_KEYS.has(id) || id.length > 64 || !isObj(e)) continue;
    const short = cleanStr(e.short, NAME_MAX);
    if (!short) continue;
    const full = typeof e.full === 'string' ? flatName(e.full) : '';
    m.set(id, {
      short, full: full || short,
      parent: typeof e.parent === 'string' && e.parent && e.parent.length <= 64 ? e.parent : null,
      uid: typeof e.uid === 'string' && e.uid && e.uid.length <= 64 ? e.uid : null,
      moved: Number.isFinite(e.moved) && e.moved > 0 ? Math.floor(e.moved) : 0,
      aka: strArray(e.aka, 8, 500).map(x => cleanStr(x, NAME_MAX)).filter(Boolean)
    });
    if (m.size >= 5000) break;
  }
  return { collections: m, fixes: isObj(raw.fixes) ? cleanFixes(raw.fixes) : null };
}

function readSide(file) {
  try { return parseSide(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { return null; }
}

// library.json'u (sanitize.libraryState sonrası) bellekteki biçime çevirir. `short` varsa dosyayı
// 1.5.0 yazmıştır; yoksa eski sürüm yazmıştır ve düzen yan dosyadan geri kurulur.
function load(state, raw, side) {
  const list = state.collections;
  const ids = new Set(list.map(c => c.id));
  const sc = side ? side.collections : new Map();
  for (const c of list) {
    if (c.short !== undefined) {
      if (c.short) c.name = c.short;
      delete c.short;
      continue;
    }
    c.parent = null; c.uid = null; c.moved = 0; c.aka = [];
    const s = sc.get(c.id);
    if (!s) continue; // eski sürümde oluşturulmuş ya da 1.4.0'dan gelen koleksiyon
    if (c.name === s.full) c.name = s.short;
    else {
      // Eski sürümde yeniden adlandırılmış: "Müşteri B › Logolar" → "Logolar"; eski yol hatırlanır.
      const prefix = s.full.length > s.short.length && s.full.endsWith(SEP + s.short) ? s.full.slice(0, s.full.length - s.short.length) : '';
      if (prefix && c.name.startsWith(prefix) && c.name.length > prefix.length) c.name = c.name.slice(prefix.length).trim() || c.name;
      c.aka = [s.full];
    }
    // Eski sürüm üstü silmişse yan dosyadaki zincirde yukarı çıkılır: alt koleksiyon bir üst düzeye.
    let p = s.parent;
    for (let n = 0; p && !ids.has(p) && n < 10; n++) { const ps = sc.get(p); p = ps ? ps.parent : null; }
    c.parent = p && ids.has(p) ? p : null;
    c.uid = s.uid;
    c.moved = s.moved;
    c.aka = [...new Set([...c.aka, ...s.aka])].slice(0, 8);
  }
  state.collections = list.map(shape);
  // Düzeltmeler: library.json'da alan yoksa (eski sürüm kaydetmiş) yan dosyadakiler geçerli.
  if (!(isObj(raw) && Object.hasOwn(raw, 'fixes')) && side && side.fixes) state.fixes = side.fixes;
  fixTree(state.collections);
  ensureUids(state.collections);
  dedupeFlat(state.collections);
  return state;
}

module.exports = {
  SEP, MAX_DEPTH, flatName, fixTree, pathsOf, flatPaths, ensureUids, trackAliases, fromUi, dedupeFlat, tidy,
  exportEntries, importCollections, mergeFixes, toDisk, sideOf, parseSide, readSide, load
};
