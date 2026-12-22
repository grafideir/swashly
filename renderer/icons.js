// Swashly — İsviçre Seramik ve Mürekkep ikon sistemi
// Ortak 24×24 optik ızgara, 1.85 px baskı mürekkebi çizgi kalınlığı ve
// seramik iç dolgu katmanı (.ico-fill).
const s = (d, extra = '') => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const icons = {
  // Görünümdeki üç ışık düzeyi
  dimLight: s('<circle class="ico-fill" cx="12" cy="12" r="6.3"/><circle cx="12" cy="12" r="6.3"/>'),
  softLight: s('<path class="ico-fill" d="M5 16a7 7 0 0 1 14 0Z"/><path d="M3 16h18M5 16a7 7 0 0 1 14 0M8 20h8M12 3v2.5M3.5 7.5l1.7 1.7m15.3-1.7-1.7 1.7"/>'),
  brightLight: s('<circle class="ico-fill" cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5m15 0H22M5 5l1.8 1.8m10.4 10.4L19 19M5 19l1.8-1.8M17.2 6.8 19 5"/>'),

  // Ana gezinme sekmeleri
  fonts: s('<rect class="ico-fill" x="3.5" y="3.5" width="17" height="17" rx="4"/><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 16.4 12 7.2l4 9.2M9.3 13.6h5.4M7 16.4h2M15 16.4h2"/>'),
  glyph: s('<path class="ico-fill" d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z"/><path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z"/><path d="M9.3 15.6 12 8.2l2.7 7.4M10.2 13.4h3.6"/>'),
  target: s('<circle class="ico-fill" cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M12 2.4v2.1M12 19.5v2.1M2.4 12h2.1M19.5 12h2.1"/>'),
  gear: s('<circle class="ico-fill" cx="12" cy="12" r="6.8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),

  // Kenar çubuğu kitaplık görünümleri
  library: s('<rect class="ico-fill" x="3.8" y="3.8" width="7" height="7" rx="2"/><rect class="ico-fill" x="13.2" y="13.2" width="7" height="7" rx="2"/><rect x="3.8" y="3.8" width="7" height="7" rx="2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2"/>'),
  clock: s('<circle class="ico-fill" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.4 2"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>'),
  star: s('<path class="ico-fill" d="m12 3.6 2.55 5.2 5.75.83-4.15 4.05.98 5.72L12 16.7l-5.13 2.7.98-5.72L3.7 9.63l5.75-.83Z"/><path d="m12 3.6 2.55 5.2 5.75.83-4.15 4.05.98 5.72L12 16.7l-5.13 2.7.98-5.72L3.7 9.63l5.75-.83Z"/>'),
  starFill: s('<path d="m12 3.6 2.55 5.2 5.75.83-4.15 4.05.98 5.72L12 16.7l-5.13 2.7.98-5.72L3.7 9.63l5.75-.83Z" fill="currentColor"/>'),
  power: s('<circle class="ico-fill" cx="12" cy="12.5" r="7.2"/><path d="M12 3.5v7.8"/><path d="M7.2 6.8a7.2 7.2 0 1 0 9.6 0"/>'),
  circle: s('<circle class="ico-fill" cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="8" stroke-dasharray="3.2 2.8"/>'),
  globe: s('<circle class="ico-fill" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M3.6 12h16.8M12 3.5c2.6 2.5 3.7 5.4 3.7 8.5s-1.1 6-3.7 8.5c-2.6-2.5-3.7-5.4-3.7-8.5s1.1-6 3.7-8.5Z"/>'),
  hash: s('<rect class="ico-fill" x="4" y="4" width="16" height="16" rx="3.5"/><path d="M9.6 4.5 8 19.5M16 4.5l-1.6 15M4.5 9.4h15M4 14.8h15"/>'),

  // Klasör, koleksiyon ve düzenleme
  folder: s('<path class="ico-fill" d="M3.5 7.2a2.2 2.2 0 0 1 2.2-2.2h3.8l2 2h6.8a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2Z"/><path d="M3.5 7.2a2.2 2.2 0 0 1 2.2-2.2h3.8l2 2h6.8a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2Z"/>'),
  folderPlus: s('<path class="ico-fill" d="M3.5 7.2a2.2 2.2 0 0 1 2.2-2.2h3.8l2 2h6.8a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2Z"/><path d="M3.5 7.2a2.2 2.2 0 0 1 2.2-2.2h3.8l2 2h6.8a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2Z"/><path d="M12 10.6v4.8M9.6 13h4.8"/>'),
  collection: s('<rect class="ico-fill" x="4" y="7.5" width="16" height="12.5" rx="2.6"/><rect x="4" y="7.5" width="16" height="12.5" rx="2.6"/><path d="M7.2 4.2h9.6M12 11v5.5M9.25 13.75h5.5"/>'),
  tag: s('<path class="ico-fill" d="M3.8 11.8V5.2A1.4 1.4 0 0 1 5.2 3.8h6.6l8.4 8.4-8 8Z"/><path d="M3.8 11.8V5.2A1.4 1.4 0 0 1 5.2 3.8h6.6l8.4 8.4-8 8Z"/><circle cx="8.2" cy="8.2" r="1.35" fill="currentColor" stroke="none"/>'),
  pencil: s('<path class="ico-fill" d="m4.2 16 11.8-11.8a2.7 2.7 0 0 1 3.8 3.8L8 19.8l-4.5.7Z"/><path d="m4.2 16 11.8-11.8a2.7 2.7 0 0 1 3.8 3.8L8 19.8l-4.5.7Z"/><path d="m14 6.2 3.8 3.8"/>'),
  trash: s('<path class="ico-fill" d="M5.8 6.5h12.4l-.9 13a1.8 1.8 0 0 1-1.8 1.7H8.5a1.8 1.8 0 0 1-1.8-1.7Z"/><path d="M3.5 6.5h17M9.2 6.5V4a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1v2.5M5.8 6.5l.9 13a1.8 1.8 0 0 0 1.8 1.7h7a1.8 1.8 0 0 0 1.8-1.7l.9-13M10 10.5v6.5M14 10.5v6.5"/>'),
  plusCircle: s('<rect class="ico-fill" x="3.5" y="3.5" width="17" height="17" rx="5"/><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8.2v7.6M8.2 12h7.6"/>'),

  // Başlık çubuğu ve araç çubuğu
  search: s('<circle class="ico-fill" cx="10.8" cy="10.8" r="6.6"/><circle cx="10.8" cy="10.8" r="6.6"/><path d="m15.7 15.7 4.5 4.5"/>'),
  sparkle: s('<path class="ico-fill" d="M11.5 3.2c.65 4.3 2.75 6.4 7.1 7.05-4.35.65-6.45 2.75-7.1 7.1-.65-4.35-2.75-6.45-7.1-7.1 4.35-.65 6.45-2.75 7.1-7.05Z"/><path d="M11.5 3.2c.65 4.3 2.75 6.4 7.1 7.05-4.35.65-6.45 2.75-7.1 7.1-.65-4.35-2.75-6.45-7.1-7.1 4.35-.65 6.45-2.75 7.1-7.05Z"/><circle cx="18.6" cy="18.2" r="1.4" fill="currentColor" stroke="none"/>'),
  sort: s('<path d="M4 6.5h16M4 12h11M4 17.5h6"/><circle cx="18.5" cy="17.5" r="1.6" fill="currentColor" stroke="none"/>'),
  sidebar: s('<rect class="ico-fill" x="3.5" y="4.5" width="6.2" height="15" rx="1.2"/><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.7 4.5v15"/>'),
  help: s('<circle class="ico-fill" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="8.8"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.3 2.4c-.55.22-.9.6-.9 1.2v.4"/><circle cx="12" cy="16.8" r="1" fill="currentColor" stroke="none"/>'),
  type: s('<rect class="ico-fill" x="4" y="4" width="16" height="16" rx="3.5"/><path d="M6.2 7.5V5.8h11.6v1.7M12 5.8v12.4M9 18.2h6"/>'),
  palette: s('<path class="ico-fill" d="M12 3.5a8.5 8.5 0 1 0 0 17c1.25 0 1.9-.82 1.9-1.75 0-1.15-1-1.5-1-2.5 0-.9.75-1.65 1.65-1.65h2.15c2.15 0 3.8-1.75 3.8-3.9 0-4-3.75-7.2-8.5-7.2Z"/><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.25 0 1.9-.82 1.9-1.75 0-1.15-1-1.5-1-2.5 0-.9.75-1.65 1.65-1.65h2.15c2.15 0 3.8-1.75 3.8-3.9 0-4-3.75-7.2-8.5-7.2Z"/><circle cx="7.8" cy="11.2" r="1.15" fill="currentColor" stroke="none"/><circle cx="10.6" cy="7.5" r="1.15" fill="currentColor" stroke="none"/><circle cx="15" cy="7.9" r="1.15" fill="currentColor" stroke="none"/>'),
  contrast: s('<circle class="ico-fill" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor" stroke="none"/>'),
  viewList: s('<rect class="ico-fill" x="3.8" y="4.8" width="16.4" height="5.4" rx="1.8"/><rect class="ico-fill" x="3.8" y="13.8" width="16.4" height="5.4" rx="1.8"/><rect x="3.8" y="4.8" width="16.4" height="5.4" rx="1.8"/><rect x="3.8" y="13.8" width="16.4" height="5.4" rx="1.8"/>'),
  viewGrid: s('<rect class="ico-fill" x="3.8" y="3.8" width="7" height="7" rx="2"/><rect class="ico-fill" x="13.2" y="3.8" width="7" height="7" rx="2"/><rect class="ico-fill" x="3.8" y="13.2" width="7" height="7" rx="2"/><rect class="ico-fill" x="13.2" y="13.2" width="7" height="7" rx="2"/><rect x="3.8" y="3.8" width="7" height="7" rx="2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2"/>'),
  alignLeft: s('<path d="M4 6h16M4 10.2h10.5M4 14.4h14.5M4 18.6h8.5"/>'),
  alignCenter: s('<path d="M4 6h16M6.75 10.2h10.5M4.75 14.4h14.5M7.75 18.6h8.5"/>'),
  alignRight: s('<path d="M4 6h16M9.5 10.2H20M5.5 14.4H20M11.5 18.6H20"/>'),
  reset: s('<path d="M4.8 12.2a7.2 7.2 0 1 0 2.1-5.1"/><path d="M4.2 3.8v4.2h4.2"/>'),

  // Eşleştirme, karşılaştırma ve eylemler
  swap: s('<path d="M4.5 8.5h15M15.8 5l3.7 3.5-3.7 3.5M19.5 15.5h-15M8.2 12l-3.7 3.5 3.7 3.5"/>'),
  undo: s('<path d="m8.8 5-5 5 5 5"/><path d="M4 10h10.2a5.8 5.8 0 0 1 0 11.6H12"/>'),
  redo: s('<path d="m15.2 5 5 5-5 5"/><path d="M20 10H9.8a5.8 5.8 0 0 0 0 11.6H12"/>'),
  compare: s('<rect class="ico-fill" x="3.5" y="4.8" width="7.2" height="14.4" rx="2"/><rect class="ico-fill" x="13.3" y="4.8" width="7.2" height="14.4" rx="2"/><rect x="3.5" y="4.8" width="7.2" height="14.4" rx="2"/><rect x="13.3" y="4.8" width="7.2" height="14.4" rx="2"/><path d="M6 9h2.2M15.8 9H18M6 12.6h2.2M15.8 12.6H18"/>'),
  layers: s('<path class="ico-fill" d="m12 4 8.5 4.4L12 12.8 3.5 8.4Z"/><path d="m12 4 8.5 4.4L12 12.8 3.5 8.4Z"/><path d="m3.5 12.8 8.5 4.4 8.5-4.4M3.5 16.6 12 21l8.5-4.4"/>'),
  rows: s('<rect class="ico-fill" x="3.8" y="4.8" width="16.4" height="5.4" rx="1.8"/><rect class="ico-fill" x="3.8" y="13.8" width="16.4" height="5.4" rx="1.8"/><rect x="3.8" y="4.8" width="16.4" height="5.4" rx="1.8"/><rect x="3.8" y="13.8" width="16.4" height="5.4" rx="1.8"/>'),
  copy: s('<rect class="ico-fill" x="8.2" y="8.2" width="11.8" height="11.8" rx="2.4"/><rect x="8.2" y="8.2" width="11.8" height="11.8" rx="2.4"/><path d="M15.8 8.2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.8a2 2 0 0 0 2 2h2.2"/>'),
  print: s('<rect class="ico-fill" x="7" y="14" width="10" height="6" rx="1.2"/><path d="M7 9V4.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1V9M7 17H5.2A1.7 1.7 0 0 1 3.5 15.3v-4.6A1.7 1.7 0 0 1 5.2 9h13.6a1.7 1.7 0 0 1 1.7 1.7v4.6A1.7 1.7 0 0 1 18.8 17H17"/><rect x="7" y="14" width="10" height="6" rx="1.2"/>'),
  code: s('<path d="m8.2 7.2-4.8 4.8 4.8 4.8M15.8 7.2l4.8 4.8-4.8 4.8M13.6 5.5l-3.2 13"/>'),
  download: s('<path d="M12 4.2v10.8M7.4 10.6 12 15.2l4.6-4.6M4.8 19.5h14.4"/>'),
  sync: s('<path d="M19.8 11.2a7.8 7.8 0 0 0-14-4.6L4.2 8.2M4.2 12.8a7.8 7.8 0 0 0 14 4.6l1.6-1.6"/><path d="M4.2 4.2v4h4M19.8 19.8v-4h-4"/>'),
  info: s('<circle class="ico-fill" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="8.8"/><path d="M12 11.2v5.3"/><circle cx="12" cy="7.9" r="1.05" fill="currentColor" stroke="none"/>'),
  check: s('<path d="m4.8 12.4 4.7 4.7 9.7-9.7"/>'),
  x: s('<path d="M6.8 6.8 17.2 17.2M17.2 6.8 6.8 17.2"/>'),
  back: s('<path d="M15 5.2 8.2 12 15 18.8"/>'),
  chevron: s('<path d="M9.2 5.8 15.4 12l-6.2 6.2"/>'),
  menu: s('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  more: s('<circle cx="5.8" cy="12" r="1.45" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.45" fill="currentColor" stroke="none"/><circle cx="18.2" cy="12" r="1.45" fill="currentColor" stroke="none"/>'),
  dots: s('<circle cx="12" cy="5.8" r="1.45" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.45" fill="currentColor" stroke="none"/><circle cx="12" cy="18.2" r="1.45" fill="currentColor" stroke="none"/>'),

  // Küçük oklar ve pencere düğmeleri
  caretDown: '<svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>',
  caretUp: '<svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5 6 4.5 9 7.5"/></svg>',
  tri: '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M1.8 7 5 3.2 8.2 7Z" fill="currentColor"/></svg>',
  chevDown: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.2 6.2 3.8 3.8 3.8-3.8"/></svg>',
  winMin: s('<path d="M6.5 12h11"/>', 'stroke-width="1.5"'),
  winMax: s('<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>', 'stroke-width="1.5"'),
  winRestore: s('<rect x="5.6" y="8.4" width="10" height="10" rx="1.8"/><path d="M8.6 8.4V6.8a1.4 1.4 0 0 1 1.4-1.4h7.2a1.4 1.4 0 0 1 1.4 1.4V14a1.4 1.4 0 0 1-1.4 1.4h-1.6"/>', 'stroke-width="1.5"'),
  winClose: s('<path d="M7 7 17 17M17 7 7 17"/>', 'stroke-width="1.5"')
};

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    const name = el.dataset.icon;
    if (el.dataset.iconDone === name) return;
    const holder = el.querySelector(':scope > .ico') || el;
    if (holder === el) el.innerHTML = icons[name] || '';
    el.dataset.iconDone = name;
  });
}

export function setIcon(el, name) {
  el.dataset.icon = name;
  el.innerHTML = icons[name] || '';
  el.dataset.iconDone = name;
}
