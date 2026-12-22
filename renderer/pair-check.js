import { sampleChars, missingDetails } from './coverage.js';
import { t } from './i18n.js';

const roles = ['head', 'body'];

// Bir galeri açılışı boyunca aynı alan ve stile ait kartlar ile filtre
// aynı okumayı paylaşır. Yeniden taramada yeni bir denetim başlatılır.
export function pairCheck(text, fonts, read = window.api.missingChars) {
  const chars = { head: sampleChars(text.head), body: sampleChars(text.body) };
  const cache = { head: new Map(), body: new Map() };
  const problem = roles.some(role => !chars[role]) ? t('512 farklı karaktere kadar denetlenebilir.') :
    roles.every(role => !chars[role].length) ? t('Denetlemek için bir metin yazın.') : '';

  async function inspect(id, cps) {
    let missing;
    try { missing = await read(id, cps); } catch { /* Dosya taşınmış olabilir. */ }
    if (!Array.isArray(missing)) return { status: 'unknown' };
    return missing.length ? { status: 'missing', missing } : { status: 'ok' };
  }

  function check(pair, role) {
    const id = pair.ids[role], cps = chars[role];
    if (fonts.get(id)?.source !== 'local' || !cps?.length) return;
    if (!cache[role].has(id)) cache[role].set(id, inspect(id, cps));
    return cache[role].get(id);
  }

  async function fits(pair, current) {
    if (problem || roles.some(role => fonts.get(pair.ids[role])?.source !== 'local')) return false;
    for (const role of roles) {
      if (!current()) return false;
      if (!chars[role].length) continue;
      const result = await check(pair, role);
      if (!current() || result?.status !== 'ok') return false;
    }
    return true;
  }

  async function badge(el, pair, role, label) {
    if (fonts.get(pair.ids[role])?.source !== 'local') return;
    const result = await check(pair, role);
    if (!el.isConnected) return;
    if (!result && chars[role]) return;
    const status = result?.status || 'limit';
    let hint, value;
    if (status === 'ok') {
      hint = t('Tüm karakterler var');
      value = '✓';
    } else if (status === 'missing') {
      const { list, codes } = missingDetails(result.missing, 3);
      hint = t('Eksik karakterler') + ' · ' + codes;
      value = t('Eksik') + ' · ' + list;
    } else {
      hint = status === 'limit' ? problem : t('Karakterler denetlenemedi.');
      value = '?';
    }
    el.hidden = false;
    el.dataset.status = status;
    el.textContent = value;
    el.title = label + ' · ' + hint;
    el.setAttribute('aria-label', el.title);
  }

  return { problem, fits, badge };
}
