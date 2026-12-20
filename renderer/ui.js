import { icons, hydrateIcons } from './icons.js';
import { t } from './i18n.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

let toastTimer;
export function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

export function progress(p) {
  const el = $('#progress');
  if (!p) { el.hidden = true; return; }
  el.hidden = false;
  $('.progress-label', el).textContent = p.label + (p.total > 1 ? ` (${p.done}/${p.total})` : '');
  $('.progress-bar i', el).style.width = (p.total ? Math.round(p.done / p.total * 100) : 0) + '%';
}

// ---------- Menü ----------
// items: [{label, icon, key, checked, action, submenu, sep, header}]
let menuCloser = null;
export function openMenu(items, x, y) {
  const menu = $('#menu');
  closePopover();
  menu.innerHTML = '';
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { menu.insertAdjacentHTML('beforeend', '<div class="sep"></div>'); continue; }
    if (it.header) { menu.insertAdjacentHTML('beforeend', `<div class="hdr">${esc(it.header)}</div>`); continue; }
    const b = document.createElement('button');
    b.className = 'mi' + (it.checked ? ' checked' : '');
    if (it.disabled) b.disabled = true;
    if (it.title) b.title = it.title;
    b.innerHTML = (it.icon ? icons[it.icon] : '') + `<span>${esc(it.label)}</span>` + (it.key ? `<span class="k">${esc(it.key)}</span>` : '') + (it.submenu ? `<span class="k">›</span>` : '');
    b.onclick = e => {
      e.stopPropagation();
      if (it.submenu) { const r = b.getBoundingClientRect(); openMenu(it.submenu, r.right + 2, r.top - 5); return; }
      closeMenu();
      it.action && it.action();
    };
    menu.appendChild(b);
  }
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  setTimeout(() => {
    menuCloser = e => { if (!menu.contains(e.target)) closeMenu(); };
    document.addEventListener('mousedown', menuCloser);
  });
}
export function closeMenu() {
  $('#menu').hidden = true;
  if (menuCloser) document.removeEventListener('mousedown', menuCloser);
  menuCloser = null;
}
export function menuAt(el, items) {
  const r = el.getBoundingClientRect();
  openMenu(items, r.left, r.bottom + 4);
}

// ---------- Popover ----------
let popCloser = null;
export function openPopover(anchor, html, setup) {
  const pop = $('#popover');
  closeMenu();
  pop.innerHTML = html;
  hydrateIcons(pop);
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pr.width - 8)) + 'px';
  pop.style.top = (r.bottom + 6) + 'px';
  setup && setup(pop);
  setTimeout(() => {
    popCloser = e => { if (!pop.contains(e.target) && !anchor.contains(e.target)) closePopover(); };
    document.addEventListener('mousedown', popCloser);
  });
}
export function closePopover() {
  $('#popover').hidden = true;
  if (popCloser) document.removeEventListener('mousedown', popCloser);
  popCloser = null;
}

// ---------- Modal ----------
export function openModal(html, setup) {
  const m = $('#modal');
  m.innerHTML = `<div class="modal">${html}</div>`;
  hydrateIcons(m);
  m.hidden = false;
  m.onmousedown = e => { if (e.target === m) closeModal(); };
  setup && setup(m.firstElementChild);
}
export function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }

export function prompt(title, value = '', okLabel = t('Tamam')) {
  return new Promise(resolve => {
    openModal(`<h2>${esc(title)}</h2><input type="text" id="pmInput" value="${esc(value)}"><div class="foot"><button class="btn ghost" id="pmCancel">${esc(t('Vazgeç'))}</button><button class="btn primary" id="pmOk">${esc(okLabel)}</button></div>`, m => {
      const input = $('#pmInput', m);
      input.focus(); input.select();
      const done = v => { closeModal(); resolve(v); };
      $('#pmOk', m).onclick = () => done(input.value.trim());
      $('#pmCancel', m).onclick = () => done(null);
      input.onkeydown = e => { if (e.key === 'Enter') done(input.value.trim()); if (e.key === 'Escape') done(null); };
    });
  });
}

export function confirmDialog(title, text, okLabel = t('Evet')) {
  return new Promise(resolve => {
    openModal(`<h2>${esc(title)}</h2><p class="lead">${esc(text)}</p><div class="foot"><button class="btn ghost" id="cfNo">${esc(t('Vazgeç'))}</button><button class="btn primary" id="cfYes">${esc(okLabel)}</button></div>`, m => {
      $('#cfYes', m).onclick = () => { closeModal(); resolve(true); };
      $('#cfNo', m).onclick = () => { closeModal(); resolve(false); };
    });
  });
}

export async function copyText(text, msg = t('Panoya kopyalandı')) {
  try { if (!(await window.api.copyText(String(text)))) throw new Error(); toast(msg); } catch { toast(t('Kopyalanamadı')); }
}
