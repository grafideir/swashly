// Arayüz dili. Metinler Türkçe yazılır ve t() ile geçirilir; İngilizce arayüzde karşılığı
// lang-en.js'ten gelir. Dil, ön yükleme betiğinden ilk çizimden önce alınır; değişince
// sayfa yeniden yüklenir.
import { EN } from './lang-en.js';

export const LANG = window.api && window.api.lang === 'en' ? 'en' : 'tr';
export const LOCALE = LANG === 'en' ? 'en-US' : 'tr-TR';

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

export function t(s, vars) {
  if (LANG !== 'en' || !Object.hasOwn(EN, s)) return fill(s, vars);
  const v = EN[s];
  return fill(typeof v === 'function' ? v(vars || {}) : v, vars);
}

// index.html'deki sabit metinler: metin düğümleri ile title ve placeholder öznitelikleri.
export function translateDom(root = document.body) {
  document.documentElement.lang = LANG;
  if (LANG === 'tr') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const key = n.nodeValue.trim();
    if (key && Object.hasOwn(EN, key)) n.nodeValue = n.nodeValue.replace(key, t(key));
  }
  for (const attr of ['title', 'placeholder']) {
    for (const el of root.querySelectorAll(`[${attr}]`)) {
      const key = el.getAttribute(attr);
      if (Object.hasOwn(EN, key)) el.setAttribute(attr, t(key));
    }
  }
}
