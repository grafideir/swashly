// Swashly — İsviçre Seramik ve Mürekkep stüdyo hareket ve ışık motoru.
// Görünür satır sayısından bağımsız olarak kare başına tek imleç güncellemesi.
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
let still = REDUCED.matches;
let clearSheen;

export function applyEffects(level = 'studio') {
  const body = document.body;
  if (body.dataset.effects !== level) body.dataset.effects = level;
  still = level === 'plain' || REDUCED.matches;
  body.classList.toggle('motion-off', still);
  if (still) clearSheen?.();
}

const SHEEN_SEL = [
  '.row',
  '.superpanel',
  '.card',
  '.ot-card',
  '.settings-card',
  '.theme-swatch',
  '.pair-paper',
  '.pair-shelf',
  '#pairResults button',
  '.side-add',
  '.btn.primary',
  '.auto-drop'
].join(', ');

const SPIN_SEL = '#resetBtn, #pairReset, #sRescan, #sGRefresh, #sSyncNow, #sUpdNow, #axReset, #otReset, #pairRepair';
const FLIP_SEL = '#pairSwap';
const PULSE_HOST = '.row, .card, .style-row, .ot-card, .side-item';

const timers = new WeakMap();
function flashClass(el, cls, ms) {
  if (!el || still) return;
  const prev = timers.get(el);
  if (prev && prev[cls]) clearTimeout(prev[cls]);
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  const map = prev || {};
  map[cls] = setTimeout(() => { el.classList.remove(cls); delete map[cls]; }, ms);
  timers.set(el, map);
}

export function popFavorite(button) {
  flashClass(button, 'ico-pop', 380);
}

// Ana süreç aynı durumu onayladığında devam eden halka yeniden başlamamalı.
export function updateDot(dot, next, newlyOn) {
  const wasOn = dot.classList.contains('on');
  dot.classList.toggle('on', next === 'on');
  dot.classList.toggle('partial', next === 'partial');
  if (!wasOn && next === 'on') newlyOn.push(dot);
  if (wasOn && next !== 'on') {
    dot.classList.remove('pulse-on');
    dot.closest(PULSE_HOST)?.classList.remove('act-flash');
  }
}

// Etkinleştirme ışık nefesi: anahtar halkası + satır/kart mercan ışık dalgası
export function pulseActivation(dot) {
  if (!dot || still) return;
  flashClass(dot, 'pulse-on', 600);
  const host = dot.closest(PULSE_HOST);
  if (host) flashClass(host, 'act-flash', 640);
}

// ---------- 1. Fareyi izleyen seramik yüzey ışığı ----------
function initSpecularSheen() {
  let active = null;
  let raf = 0;
  let lastX = 0;
  let lastY = 0;
  let pendingTarget = null;

  const clearActive = () => {
    if (!active) return;
    active.style.setProperty('--glow', '0');
    active = null;
  };

  const paint = () => {
    raf = 0;
    const hit = pendingTarget && pendingTarget.closest ? pendingTarget.closest(SHEEN_SEL) : null;
    pendingTarget = null;
    if (hit !== active) {
      clearActive();
      active = hit;
    }
    if (!active || !active.isConnected) { active = null; return; }
    const r = active.getBoundingClientRect();
    active.style.setProperty('--mx', Math.round(lastX - r.left) + 'px');
    active.style.setProperty('--my', Math.round(lastY - r.top) + 'px');
    active.style.setProperty('--glow', '1');
  };

  document.addEventListener('pointermove', e => {
    if (still || e.pointerType === 'touch') return;
    lastX = e.clientX;
    lastY = e.clientY;
    pendingTarget = e.target;
    if (!raf) raf = requestAnimationFrame(paint);
  }, { passive: true });

  clearSheen = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    pendingTarget = null;
    clearActive();
  };
  document.documentElement.addEventListener('pointerleave', clearSheen);
  document.addEventListener('pointercancel', clearSheen);
  document.addEventListener('scroll', clearSheen, { capture: true, passive: true });
  window.addEventListener('blur', clearSheen);
}

// ---------- 2. Yaylı kayan kenar çubuğu sekme göstergesi ----------
function initNavPill() {
  const nav = document.querySelector('.navtabs');
  if (!nav) return;
  let pill = nav.querySelector('.nav-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'nav-pill no-anim';
    pill.setAttribute('aria-hidden', 'true');
    nav.prepend(pill);
  }

  let initialized = false;
  let lastKey = '';
  const sync = (animate = true) => {
    const active = nav.querySelector('.rail-btn.active');
    if (!active) return;
    const x = active.offsetLeft;
    const y = active.offsetTop;
    const w = active.offsetWidth;
    const h = active.offsetHeight;
    if (!w || !h) return;
    const key = `${x}|${y}|${w}|${h}`;
    if (key === lastKey && initialized) return;
    lastKey = key;
    const wantNoAnim = !animate || !initialized || still;
    pill.classList.toggle('no-anim', wantNoAnim);
    pill.style.width = w + 'px';
    pill.style.height = h + 'px';
    pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (!initialized) {
      initialized = true;
      requestAnimationFrame(() => pill.classList.remove('no-anim'));
    }
  };

  sync(false);
  new MutationObserver(records => {
    if (records.some(m => m.target !== pill && m.target.classList?.contains('rail-btn'))) sync(true);
  }).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class'] });
  new ResizeObserver(() => { lastKey = ''; sync(false); }).observe(nav);
  document.fonts?.ready?.then(() => { lastKey = ''; sync(false); });
}

// ---------- 3. Detay sayfası yaylı kayan alt sekme çizgisi ----------
function initDetailTabs() {
  const detail = document.getElementById('detailPage');
  if (!detail) return;
  let boundTabs = null;
  let ink = null;
  let ro = null;
  let lastKey = '';

  const sync = (animate = true) => {
    if (!boundTabs || !ink) return;
    const active = boundTabs.querySelector('.tab.active');
    if (!active) return;
    const pad = 10;
    const x = active.offsetLeft + pad;
    const w = Math.max(12, active.offsetWidth - pad * 2);
    const key = `${x}|${w}`;
    if (key === lastKey) return;
    lastKey = key;
    ink.classList.toggle('no-anim', !animate || still);
    ink.style.width = w + 'px';
    ink.style.transform = `translate3d(${x}px, 0, 0)`;
  };

  const attach = records => {
    // Kendi eklediğimiz .tab-ink düğümündeki değişiklikleri yoksay (sonsuz döngü koruması)
    if (records && !records.some(m => {
      if (m.target === ink) return false;
      if (m.type === 'attributes') return m.target === detail || m.target.classList?.contains('tab');
      if (m.type === 'childList') {
        const nodes = [...m.addedNodes, ...m.removedNodes];
        return nodes.some(n => n !== ink);
      }
      return false;
    })) return;

    const tabs = detail.querySelector('.tabs');
    if (!tabs) { boundTabs = null; ink = null; lastKey = ''; return; }
    if (tabs !== boundTabs) {
      boundTabs = tabs;
      lastKey = '';
      ink = tabs.querySelector('.tab-ink');
      if (!ink) {
        ink = document.createElement('span');
        ink.className = 'tab-ink no-anim';
        ink.setAttribute('aria-hidden', 'true');
        tabs.appendChild(ink);
      }
      if (ro) ro.disconnect();
      ro = new ResizeObserver(() => { lastKey = ''; sync(false); });
      ro.observe(tabs);
      sync(false);
      requestAnimationFrame(() => ink && ink.classList.remove('no-anim'));
    } else {
      sync(true);
    }
  };

  new MutationObserver(attach).observe(detail, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  attach();
}

// ---------- 4. Dokunsal mikro ikon hareketleri ----------
function initMicroIcons() {
  document.addEventListener('click', e => {
    if (still) return;
    const spin = e.target.closest?.(SPIN_SEL);
    if (spin) flashClass(spin, 'ico-spin', 500);
    const flip = e.target.closest?.(FLIP_SEL);
    if (flip) flashClass(flip, 'ico-flip', 380);
    const pop = e.target.closest?.('[data-action="star"]');
    if (pop) popFavorite(pop);
  }, true);
}

let started = false;
export function initMotion() {
  if (started) return;
  started = true;
  initSpecularSheen();
  REDUCED.addEventListener('change', () => applyEffects(document.body.dataset.effects));
  applyEffects();
  initNavPill();
  initDetailTabs();
  initMicroIcons();
}
