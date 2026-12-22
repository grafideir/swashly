import { t } from './i18n.js';

// Örneğin kendisini değiştirmeden birleşik harfleri tek biçimde denetle.
// Boşluklar, yön işaretleri ve emoji biçim seçicileri ayrı glif gerektirmez.
export function sampleChars(text) {
  const seen = new Set();
  for (const ch of text.normalize('NFC')) {
    if (/[\s\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}]/u.test(ch)) continue;
    seen.add(ch.codePointAt(0));
    if (seen.size > 512) return null;
  }
  return [...seen];
}

// Sonuçlar benzerlik sırasındadır. Sonraki sayfanın ilk adayı bulunduğunda
// okumayı durdur. Geri giderken zaten denetlenen aileleri yeniden açma.
export function textMatches(candidates, cps, read = window.api.missingChars) {
  const list = {
    checked: 0, unread: 0, matches: [],
    async fill(count, current, progress) {
      while (list.checked < candidates.length && list.matches.length < count && current()) {
        const fam = candidates[list.checked];
        let missing;
        try { missing = await read(fam.rep.id, cps); } catch { /* Dosya artık erişilemiyor. */ }
        if (!current()) return;
        list.checked++;
        if (!Array.isArray(missing)) list.unread++;
        else if (!missing.length) list.matches.push(fam);
        progress?.();
      }
    }
  };
  return list;
}

export function showSupported(el) {
  show(el, 'ok', t('Tüm karakterler var'));
}

// Yalnızca görünür etiket ve o anki stil için bilinen karakterleri tut.
// Yeniden taramada aynı yolda yeni bir yüz nesnesi gelirse baştan oku.
const slots = new WeakMap();

function show(el, state, text, hint = '') {
  el.dataset.coverage = state;
  el.textContent = text;
  el.title = hint;
}

export async function checkCoverage(el, font, cps, read = window.api.missingChars) {
  let slot = slots.get(el);
  if (slot?.font !== font) {
    slot = { font, known: new Map(), revision: 0 };
    slots.set(el, slot);
  }
  const revision = ++slot.revision;
  if (!cps) return show(el, 'limit', t('512 farklı karaktere kadar denetlenebilir.'));
  if (!cps.length) return show(el, 'empty', '');
  if (font.source !== 'local') return show(el, 'remote', t('Yalnızca yerel fontlar denetlenir.'));

  const known = slot.known;
  if (known.size > 1024) known.clear();
  const pending = cps.filter(cp => !known.has(cp));
  if (pending.length) {
    show(el, 'pending', t('Denetleniyor…'));
    let missing;
    try { missing = await read(font.id, pending); } catch { /* Dosya taşınmış olabilir. */ }
    if (!el.isConnected || slots.get(el) !== slot || revision !== slot.revision) return;
    if (!Array.isArray(missing)) return show(el, 'unknown', t('Karakterler denetlenemedi.'));
    const absent = new Set(missing);
    for (const cp of pending) known.set(cp, !absent.has(cp));
  }

  const missing = cps.filter(cp => !known.get(cp));
  if (!missing.length) return showSupported(el);
  const { list, codes } = missingDetails(missing);
  show(el, 'missing', t('Eksik karakterler') + ' · ' + list, codes);
}

export function missingDetails(missing, max = 6) {
  const list = missing.slice(0, max).map(cp => String.fromCodePoint(cp)).join(' ');
  const more = missing.length > max ? '  +' + (missing.length - max) : '';
  const codes = missing.map(cp => String.fromCodePoint(cp) + ' U+' + cp.toString(16).toUpperCase().padStart(4, '0'));
  return { list: list + more, codes: codes.join('  ·  ') };
}
