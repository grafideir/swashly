import { t } from './i18n.js';
import { icons } from './icons.js';
import { dark, light, frames } from './pair-art.js';

const themes = {
  paper: { ...light, label: t('Kâğıt') },
  night: { ...dark, label: t('Gece') },
  ocean: { paper: '#143853', ink: '#ffebce', accent: '#72daca', label: t('Okyanus') },
  rose: { paper: '#f9dfdf', ink: '#6a1d3b', accent: '#872544', label: t('Gül kurusu') },
  sage: { paper: '#dae7d1', ink: '#143d34', accent: '#355541', label: t('Adaçayı') },
  apricot: { paper: '#ffbc8f', ink: '#422234', accent: '#622629', label: t('Kayısı') }
};

function colors(id, label, code) {
  return `<div class="image-color">
    <label for="${id}">${label}</label>
    <div>
      <input id="${id}" type="color">
      <input id="${id}Hex" type="text" autocomplete="off" spellcheck="false" aria-label="${code}">
    </div>
  </div>`;
}

export const names = { auto: t('Otomatik'), square: t('Kare'), post: t('Dikey gönderi'), story: t('Hikâye'), wide: t('Yatay') };

export function layoutPanel() {
  const align = [['left', t('Sola hizala'), icons.alignLeft], ['center', t('Ortala'), icons.alignCenter],
    ['right', t('Sağa hizala'), icons.alignRight]];
  return `<div id="pairImageLayout">
    <div class="image-format">
      <label for="pairImageFormat">${t('Görsel boyutu')}</label>
      <select id="pairImageFormat">
        <option value="auto">${t('Otomatik')} · ${t('Metin yüksekliği')}</option>
        ${Object.entries(frames).map(([key, [w, h]]) =>
          `<option value="${key}">${names[key]} · ${w} × ${h}</option>`).join('')}
      </select>
    </div>
    <div class="image-align" role="group" aria-label="${t('Hizalama')}">
      <span>${t('Hizalama')}</span>
      <div>${align.map(([id, title, icon]) =>
        `<button data-image-align="${id}" title="${title}" aria-label="${title}">${icon}</button>`).join('')}</div>
    </div>
    <div class="image-themes" role="group" aria-label="${t('Hazır renkler')}">
      <span>${t('Hazır renkler')}</span>
      <div>${Object.entries(themes).map(([id, theme]) =>
        `<button data-image-theme="${id}" title="${theme.label}" aria-label="${theme.label}"
          style="background:${theme.paper};color:${theme.ink}">Aa</button>`).join('')}</div>
    </div>
    ${colors('pairImageInk', t('Yazı rengi'), t('Yazı renk kodu'))}
    ${colors('pairImagePaper', t('Zemin rengi'), t('Zemin renk kodu'))}
    <div class="layout-actions">
      <button class="btn" id="layoutSave" aria-haspopup="dialog" disabled>${icons.plusCircle}${t('Düzeni kaydet')}</button>
      <button class="btn" id="layoutBrowse" aria-haspopup="dialog" disabled>${icons.viewGrid}${t('Düzenlerim')} <span id="layoutCount"></span></button>
    </div>
    <div id="layoutMessage" role="status" hidden></div>
  </div>`;
}

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
  const [r, g, b] = channels.map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}

export function palette(ink, paper) {
  const theme = Object.values(themes).find(row => row.ink === ink && row.paper === paper);
  const a = luminance(ink), b = luminance(paper);
  const contrast = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  return { accent: theme?.accent ?? ink, lightInk: a > .35, lowContrast: contrast < 4.5 };
}

export function mountLayout(panel, draw) {
  const format = panel.querySelector('select');
  const aligners = panel.querySelectorAll('[data-image-align]');
  const swatches = panel.querySelectorAll('[data-image-theme]');
  const fields = panel.querySelectorAll('button, input, select');
  let align;

  function colorField(id) {
    const picker = panel.querySelector('#' + id);
    const text = panel.querySelector('#' + id + 'Hex');
    function set(hex) {
      picker.value = hex;
      text.value = hex.toUpperCase();
      text.removeAttribute('aria-invalid');
    }
    picker.oninput = () => { set(picker.value); draw(); };
    text.oninput = () => {
      const complete = /^#?[\da-f]{6}$/i.test(text.value.trim());
      text.setAttribute('aria-invalid', !complete);
      if (complete) picker.value = '#' + text.value.trim().replace(/^#/, '');
      draw();
    };
    text.onchange = () => { if (valid()) set(picker.value); };
    function valid() { return text.getAttribute('aria-invalid') !== 'true'; }
    return { set, valid, picker, text };
  }

  const ink = colorField('pairImageInk'), paper = colorField('pairImagePaper');
  function useTheme(theme) {
    ink.set(theme.ink);
    paper.set(theme.paper);
  }

  function setAlign(value) {
    align = value;
    for (const btn of aligners) btn.setAttribute('aria-pressed', btn.dataset.imageAlign === align);
  }

  format.onchange = draw;
  for (const btn of aligners) btn.onclick = () => { setAlign(btn.dataset.imageAlign); draw(); };
  for (const btn of swatches) btn.onclick = () => { useTheme(themes[btn.dataset.imageTheme]); draw(); };

  return {
    apply(isDark, previous) {
      format.value = previous?.format ?? 'auto';
      setAlign(previous?.align ?? 'left');
      useTheme(previous ?? (isDark ? dark : light));
    },
    controls(busy, both, clear) {
      panel.hidden = both;
      for (const field of fields) field.disabled = busy || both;
      paper.picker.disabled = paper.text.disabled = busy || both || clear;
    },
    read(clear) {
      const valid = ink.valid() && (clear || paper.valid());
      const fg = ink.picker.value, bg = paper.picker.value;
      for (const btn of swatches) {
        const theme = themes[btn.dataset.imageTheme];
        const selected = valid && theme.ink === fg && theme.paper === bg;
        btn.setAttribute('aria-pressed', selected);
      }
      if (!valid) return null;
      const { accent, lightInk, lowContrast } = palette(fg, bg);
      return { format: format.value, align, paper: bg, ink: fg, accent, lightInk, warn: !clear && lowContrast };
    }
  };
}
