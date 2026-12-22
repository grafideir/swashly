import { S, api } from './state.js';
import { $, toast } from './ui.js';
import { icons } from './icons.js';
import { t } from './i18n.js';
import { ensureFace } from './fontload.js';
import { sampleChars, missingDetails } from './coverage.js';
import { paintImage } from './pair-art.js';
import { layoutDialogs, mountLayouts } from './image-layouts.js';
import { layoutPanel, mountLayout } from './pair-layout.js';

export function imageDialog() {
  return `<dialog id="pairImageDialog" class="modal" aria-labelledby="pairImageTitle" aria-describedby="pairImageNote">
    <header>
      <h2 id="pairImageTitle">${t('Görsel al')}</h2>
      <button class="icon-btn" id="pairImageClose" aria-label="${t('Görsel önizlemesini kapat')}">${icons.x}</button>
    </header>
    <div class="image-options">
      <label><input type="checkbox" id="pairImageBoth">${t('Yan yana')}</label>
      <label><input type="checkbox" id="pairImageInfo">${t('Font bilgileri')}</label>
      <label><input type="checkbox" id="pairImageClear">${t('Saydam zemin')}</label>
      <button class="btn" id="pairImageReuse" hidden>${t('Son düzeni kullan')}</button>
      <button class="btn" id="layoutUndo" hidden>${icons.undo}${t('Düzeni geri al')}</button>
      <button class="btn" id="pairImageZoom" aria-controls="pairImagePreview" aria-pressed="false" disabled></button>
    </div>
    <div class="image-stage">
      <div id="pairImagePreview" tabindex="0">
        <canvas id="pairImageCanvas" role="img" aria-label="${t('Görsel önizlemesi')}" hidden></canvas>
      </div>
      ${layoutPanel()}
    </div>
    <p id="pairImageNote">${t('Yazdığınız metin görselde yer alır. Font dosyaları eklenmez.')}</p>
    <div id="pairImageStatus" role="status"></div>
    <div class="foot">
      <span id="pairImageSize"></span>
      <button class="btn" id="pairImageCopy" disabled>${icons.copy}${t('Görseli kopyala')}</button>
      <button class="btn primary" id="pairImageSave" disabled>${icons.download}${t('PNG kaydet')}</button>
    </div>
  </dialog>
  ${layoutDialogs()}`;
}

// Yalnızca iki metin alanını ve görünür tasarımın çizim ayarlarını al.
// Dosya konumları, kayıt adları ve arayüzdeki uyarılar tuvale yazılmaz.
function snapshot(design, text) {
  const parts = [];
  for (const role of ['head', 'body']) {
    if (!text[role].trim()) continue;
    const face = S.byId.get(design.ids[role]);
    parts.push({ role, face, text: text[role], size: design.size[role], leading: role === 'head' ? 1.09 : design.leading });
  }
  return { dark: design.dark, parts };
}

async function preparePart(part) {
  const { face, size, text } = part;
  if (!face) throw new Error();
  const preview = await ensureFace(face);
  if (preview.status !== 'ready') throw new Error();
  const font = size + 'px ' + preview.alias;
  // Google Fonts'ta bir stil birden çok karakter bloğuna ayrılabilir.
  if (face.source === 'google') await document.fonts.load(font, text);
  const cps = sampleChars(text);
  let absent;
  if (cps && face.source === 'local') absent = await api.missingChars(face.id, cps).catch(() => null);
  return { ...part, alias: preview.alias, family: face.family, style: face.style, absent };
}

async function prepare(design) {
  return { dark: design.dark, parts: await Promise.all(design.parts.map(preparePart)) };
}

function warning(designs) {
  const parts = designs.flatMap(d => d.parts);
  const missing = [...new Set(parts.flatMap(p => p.absent || []))];
  const notes = [];
  if (missing.length) notes.push(t('Eksik karakterler') + ' · ' + missingDetails(missing).list);
  if (parts.some(p => !Array.isArray(p.absent))) notes.push(t('Bazı karakterler denetlenemedi.'));
  return notes.join('  ·  ');
}

export function mountImage(current, reference) {
  const dialog = $('#pairImageDialog'), close = $('#pairImageClose'), canvas = $('#pairImageCanvas');
  const both = $('#pairImageBoth'), info = $('#pairImageInfo'), clear = $('#pairImageClear');
  const save = $('#pairImageSave'), copy = $('#pairImageCopy'), status = $('#pairImageStatus');
  const size = $('#pairImageSize'), preview = $('#pairImagePreview');
  const zoom = $('#pairImageZoom');
  const layout = mountLayout($('#pairImageLayout'), draw);
  const reuse = $('#pairImageReuse');
  // Yalnız bu eşleştirme sayfasında kalır. Metin ve fontlar her zaman günceldir.
  let lastLayout = null;
  let designs, revision = 0, busy = false, showInfo = true, note = '';

  const undo = $('#layoutUndo');
  let prepared, beforeApply;
  const layouts = mountLayouts({
    current: settings, design: () => prepared,
    apply(item) {
      beforeApply = settings();
      restore(item);
      layouts.notice(t('Uygulandı · {name}', item));
    }
  });

  function settings() {
    const options = layout.read(clear.checked);
    if (!options) return null;
    const { format, align, ink, paper } = options;
    return { format, align, paper, ink, transparent: clear.checked, showInfo };
  }

  function restore(item) {
    layout.apply(designs[0].dark, item);
    clear.checked = item.transparent;
    showInfo = item.showInfo;
    info.checked = showInfo && !clear.checked;
    draw();
  }

  function magnify(full) {
    canvas.classList.toggle('full-size', full);
    zoom.setAttribute('aria-pressed', full);
    zoom.textContent = full ? t('Sığdır') : t('Gerçek boyut · %100');
    preview.scrollTo(0, 0);
  }
  zoom.onclick = () => magnify(!canvas.classList.contains('full-size'));

  function controls() {
    layout.controls(busy, both.checked, clear.checked);
    layouts.controls(busy || both.checked, !canvas.hidden);
    undo.hidden = both.checked || !beforeApply;
    undo.disabled = busy;
    reuse.hidden = both.checked || !lastLayout;
    reuse.disabled = busy;
    both.disabled = close.disabled = busy;
    clear.disabled = busy || both.checked;
    info.disabled = busy || clear.checked;
    copy.disabled = save.disabled = zoom.disabled = busy || canvas.hidden;
  }

  function resetCanvas() {
    canvas.hidden = true;
    canvas.width = canvas.height = 0;
    size.textContent = '';
    note = '';
    controls();
  }

  function draw() {
    const id = ++revision;
    layouts.notice('');
    resetCanvas();
    status.textContent = t('Görsel hazırlanıyor…');
    const active = () => dialog.open && dialog.isConnected && id === revision;
    const selected = both.checked ? designs : designs.slice(0, 1);
    const options = both.checked ? null : layout.read(clear.checked);
    if (!both.checked && !options) {
      status.textContent = t('Altı basamaklı bir renk kodu girin. Örnek #FF6B3D');
      return;
    }
    if (!selected[0].parts.length) {
      status.textContent = t('Önce başlık veya gövde için bir metin yazın.');
      return;
    }
    const shorter = t('Metni kısaltın veya yazı boyutunu küçültün. Görsel kırpılmadı.');
    if (selected[0].parts.some(p => p.text.length > 12000)) {
      status.textContent = shorter;
      return;
    }
    // Seçenek değişirken aynı font denetimini yineleme. Kapanan pencerenin
    // gecikmiş sonucu sonraki önizlemeyi değiştiremez.
    Promise.all(selected.map(d => d.ready ??= prepare(d))).then(ready => {
      if (!active()) return;
      prepared = ready[0];
      const scale = paintImage(canvas, ready, info.checked, clear.checked, options);
      note = [
        scale < 100 && t('Metin görsele sığması için %{scale} ölçeğinde çizildi.', { scale }),
        options?.warn && t('Kontrast düşük. Yazı ve zemin için daha farklı tonlar seçebilirsiniz.'),
        warning(ready)
      ].filter(Boolean).join('  ·  ');
      status.textContent = note;
      size.textContent = canvas.width + ' × ' + canvas.height + ' px';
      canvas.classList.toggle('transparent', clear.checked);
      canvas.classList.toggle('light-ink', options?.lightInk ?? ready[0].dark);
      canvas.hidden = false;
      preview.scrollTo(0, 0);
      controls();
    }).catch(error => {
      if (!active()) return;
      const tooTall = options && options.format !== 'auto' ?
        t('Metin bu ölçüye sığmadı. Otomatik boyutu seçin veya metni kısaltın.') : shorter;
      status.textContent = error instanceof RangeError ? tooTall : t('Font yüklenemedi. Başka bir stil seçin.');
    });
  }

  async function send(action) {
    if (busy || canvas.hidden || !dialog.open) return;
    busy = true;
    controls();
    const id = revision;
    status.textContent = t('Görsel hazırlanıyor…');
    let result;
    try {
      const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (dialog.open && id === revision) result = await api.exportPairImage(action, bytes);
    } catch { result = 'error'; }
    busy = false;
    if (id !== revision || !dialog.open) return;
    if (!both.checked && (result === 'saved' || result === 'copied')) {
      lastLayout = settings();
    }
    controls();
    if (result === 'saved') {
      dialog.close();
      toast(t('PNG kaydedildi.'));
    } else if (result === 'copied') {
      status.textContent = t('Görsel panoya kopyalandı.');
    } else if (result === 'cancel') status.textContent = note;
    else if (result === 'extension') status.textContent = t('Dosya adının sonuna .png ekleyin.');
    else status.textContent = action === 'copy' ? t('Görsel kopyalanamadı. PNG olarak kaydetmeyi deneyin.') :
      t('Görsel kaydedilemedi. Başka bir konum seçin.');
  }

  $('#pairImage').onclick = () => {
    const design = current(), other = reference();
    prepared = beforeApply = null;
    designs = [snapshot(design, design.text)];
    if (other) designs.push(snapshot(other, design.text));
    both.parentElement.hidden = !other;
    both.checked = !!other;
    layout.apply(design.dark);
    clear.checked = false;
    showInfo = info.checked = true;
    magnify(false);
    dialog.showModal();
    draw();
  };
  reuse.onclick = () => restore(lastLayout);
  undo.onclick = () => {
    const old = beforeApply;
    beforeApply = null;
    restore(old);
  };
  both.onchange = () => {
    if (both.checked) clear.checked = false;
    info.checked = showInfo;
    draw();
  };
  clear.onchange = () => {
    info.checked = !clear.checked && showInfo;
    draw();
  };
  info.onchange = () => { showInfo = info.checked; draw(); };
  copy.onclick = () => send('copy');
  save.onclick = () => send('save');
  close.onclick = () => dialog.close();
  dialog.onkeydown = e => e.stopPropagation();
  dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => {
    if (dialog.open) return;
    revision++;
    prepared = beforeApply = designs = null;
    resetCanvas();
    status.textContent = '';
  };
}
