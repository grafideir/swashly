// Renk teması: "Sistem" Windows'un açık/koyu moduna uyar ve mod değişince canlı güncellenir.
const DARK = matchMedia('(prefers-color-scheme: dark)');

export function resolveTheme(theme, prefersDark) {
  if (theme === 'system') return prefersDark ? 'dark' : 'light';
  return theme || 'dark';
}

export function applyTheme(theme) {
  const cls = 'theme-' + resolveTheme(theme, DARK.matches);
  for (const c of [...document.body.classList]) if (c.startsWith('theme-') && c !== cls) document.body.classList.remove(c);
  document.body.classList.add(cls);
}

export function watchSystemTheme(getTheme) {
  DARK.addEventListener('change', () => { if (getTheme() === 'system') applyTheme('system'); });
}
