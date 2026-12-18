// Önizleme fontlarını FontFace API ile, yalnızca görünür olduklarında yükler.
const faces = new Map();   // font id -> { alias, status: 'idle'|'queued'|'loading'|'ready'|'failed' }
const queue = [];
let running = 0;
let counter = 0;
const MAX = 6;
let wanted = new Set();
const listeners = new Set();

export function onFaceState(fn) { listeners.add(fn); }

export function setWanted(ids) { wanted = new Set(ids); }

export function fontUrlForPath(p) { return 'fontfile://local/?p=' + encodeURIComponent(p); }

function entry(font) {
  let e = faces.get(font.id);
  if (!e) { e = { alias: 'fx' + (++counter).toString(36), status: 'idle', font }; faces.set(font.id, e); }
  return e;
}

// Hemen kullanılacak takma adı döndürür; gerekiyorsa yüklemeyi kuyruğa alır.
export function requestFace(font, priority = false) {
  const e = entry(font);
  if (e.status === 'idle') {
    e.status = 'queued';
    if (priority) queue.unshift(e); else queue.push(e);
    pump();
  }
  return e;
}

export function faceState(font) { return faces.get(font.id)?.status || 'idle'; }

export function ensureFace(font) {
  entry(font).force = true;
  const e = requestFace(font, true);
  if (e.status === 'ready' || e.status === 'failed') return Promise.resolve(e);
  return new Promise(res => {
    const fn = (alias) => { if (alias === e.alias) { listeners.delete(fn); res(e); } };
    listeners.add(fn);
  });
}

function pump() {
  while (running < MAX && queue.length) {
    const e = queue.shift();
    if (!wanted.has(e.font.id) && !e.force) { e.status = 'idle'; continue; }
    running++;
    e.status = 'loading';
    load(e).then(() => { e.status = 'ready'; }, () => { e.status = 'failed'; }).finally(() => {
      running--;
      for (const fn of [...listeners]) fn(e.alias, e.status);
      pump();
    });
  }
}

async function load(e) {
  const f = e.font;
  if (f.source === 'local') {
    const ff = new FontFace(e.alias, `url("${fontUrlForPath(f.path)}")`);
    document.fonts.add(ff);
    await ff.load();
    return;
  }
  // Google: tarayıcı UA'sı ile woff2 + unicode-range blokları
  const fam = encodeURIComponent(f.family).replace(/%20/g, '+');
  const ital = f.italic ? 1 : 0;
  const urls = [
    `https://fonts.googleapis.com/css2?family=${fam}:ital,wght@${ital},${f.weight}&display=block`,
    `https://fonts.googleapis.com/css2?family=${fam}&display=block`
  ];
  let css = '';
  for (const u of urls) {
    const r = await fetch(u);
    if (r.ok) { css = await r.text(); break; }
  }
  const blocks = css.match(/@font-face\s*{[^}]+}/g) || [];
  if (!blocks.length) throw new Error('css yok');
  const list = [];
  for (const b of blocks) {
    const src = (b.match(/src:\s*url\(([^)]+)\)/) || [])[1];
    if (!src) continue;
    const ur = (b.match(/unicode-range:\s*([^;]+);/) || [])[1];
    const ff = new FontFace(e.alias, `url(${src})`, ur ? { unicodeRange: ur.trim() } : {});
    document.fonts.add(ff);
    list.push(ff);
  }
  // Latin bloğunu (ya da sembol fontlarında tümünü) hemen yükle.
  const latin = list.filter(ff => /U\+0000-00FF/i.test(ff.unicodeRange));
  await Promise.all((latin.length ? latin : list.slice(0, 3)).map(ff => ff.load()));
}
