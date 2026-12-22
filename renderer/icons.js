const s = (d, extra = '') => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const icons = {
  pencil: s('<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>'),
  trash: s('<path d="M3 6h18M9 6V3h6v3M5.5 6l1 15h11l1-15M10 10v7M14 10v7"/>'),
  caretDown: '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M2 3.5 5 6.5 8 3.5" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/></svg>',
  caretUp: '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M2 6.5 5 3.5 8 6.5Z" fill="currentColor"/></svg>',
  tri: '<svg viewBox="0 0 10 10" width="9" height="9"><path d="M1.5 7 5 3 8.5 7Z" fill="currentColor"/></svg>',
  sparkle: s('<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/>'),
  sort: s('<path d="M4 6h16M4 12h11M4 18h6"/>'),
  help: s('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/>'),
  winMin: s('<path d="M6 12h12"/>', 'stroke-width="1.2"'),
  winMax: s('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>', 'stroke-width="1.2"'),
  winRestore: s('<rect x="5.5" y="8.5" width="10" height="10" rx="1.5"/><path d="M8.5 8.5V6.9c0-.8.6-1.4 1.4-1.4h7.2c.8 0 1.4.6 1.4 1.4v7.2c0 .8-.6 1.4-1.4 1.4h-1.6"/>', 'stroke-width="1.2"'),
  winClose: s('<path d="M7 7l10 10M17 7 7 17"/>', 'stroke-width="1.2"'),
  menu: s('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  fonts: s('<path d="M4 18 9 6l5 12M5.8 14h6.4"/><path d="M15 9h5M17.5 9v9h2.5"/>'),
  glyph: s('<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4Z"/><path d="M9.5 15.5 12 8.5l2.5 7M10.3 13.3h3.4"/>'),
  target: s('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12 19 5M16 5h3v3"/>'),
  dots: s('<circle cx="12" cy="5.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="18.5" r="1" fill="currentColor"/>'),
  plusCircle: '<svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M8 4.8v6.4M4.8 8h6.4" stroke="var(--bg)" stroke-width="1.6" stroke-linecap="round"/></svg>',
  viewList: s('<rect x="4" y="5" width="16" height="5" rx="1"/><rect x="4" y="14" width="16" height="5" rx="1"/>'),
  viewGrid: s('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>'),
  alignLeft: s('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
  alignCenter: s('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
  alignRight: s('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
  palette: s('<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.5-1-2.5 0-.9.7-1.6 1.6-1.6h2.1c2.2 0 4-1.8 4-4 0-4-3.8-7.2-8.5-7.2Z"/><circle cx="7.8" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="14.8" cy="7.8" r="1"/>'),
  undo: s('<path d="m9 4-6 6 6 6M3 10h11a7 7 0 0 1 7 7v2"/>'),
  redo: s('<path d="m15 4 6 6-6 6M21 10H10a7 7 0 0 0-7 7v2"/>'),
  reset: s('<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M7 3.5V7H3.5"/>'),
  x: s('<path d="M7 7l10 10M17 7 7 17"/>'),
  star: s('<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8Z"/>'),
  starFill: s('<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8Z" fill="currentColor"/>'),
  folderPlus: s('<path d="M3.5 7.5c0-1.1.9-2 2-2h4l2 2h7c1.1 0 2 .9 2 2v7c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2Z"/><path d="M12 10.5v5M9.5 13h5"/>'),
  collection: s('<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M7 4h10M12 10.5v6M9 13.5h6"/>'),
  more: s('<circle cx="6" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="18" cy="12" r="1" fill="currentColor"/>'),
  back: s('<path d="M15 5 8 12l7 7"/>'),
  copy: s('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  folder: s('<path d="M3.5 7.5c0-1.1.9-2 2-2h4l2 2h7c1.1 0 2 .9 2 2v7c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2Z"/>'),
  tag: s('<path d="M3.5 12.2V4.5c0-.6.4-1 1-1h7.7l8.3 8.3-8.7 8.7Z"/><circle cx="8" cy="8" r="1.3"/>'),
  print: s('<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2"/><rect x="7" y="14" width="10" height="6"/>'),
  code: s('<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>'),
  download: s('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  check: s('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  search: s('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
  info: s('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>'),
  chevron: s('<path d="m9 6 6 6-6 6"/>'),
  sidebar: s('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>'),
  gear: s('<circle cx="12" cy="12" r="3"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"/>'),
  chevDown: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>',
  type: s('<path d="M5 7V5h14v2M12 5v14M9 19h6"/>'),
  contrast: s('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor"/>'),
  library: s('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  clock: s('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  power: s('<path d="M12 3.5v8"/><path d="M7 6.8a7 7 0 1 0 10 0"/>'),
  circle: s('<circle cx="12" cy="12" r="8"/>'),
  hash: s('<path d="M9.5 4 8 20M16 4l-1.5 16M4.5 9h15M4 15h15"/>'),
  globe: s('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5s1.1-5.9 3.6-8.5Z"/>'),
  sync: s('<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M4 4v4h4M20 20v-4h-4"/>'),
  compare: s('<rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/><path d="M6 9h2M16 9h2M6 12.5h2M16 12.5h2"/>'),
  layers: s('<path d="m12 4 8.5 4.5L12 13 3.5 8.5Z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>'),
  rows: s('<rect x="4" y="5" width="16" height="5" rx="1.2"/><rect x="4" y="14" width="16" height="5" rx="1.2"/>')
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
