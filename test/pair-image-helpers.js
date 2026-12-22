// Gerçek font, çizim, PNG ve pano öğesi. Pano ve kayıt penceresi yerine geçici profil kullanılır.
const fs = require('fs');
const path = require('path');

function prepare(ctx, lang = 'tr', output = 'save') {
  const root = path.join(ctx.dir, 'Yerel');
  fs.mkdirSync(root);
  for (const f of ['arial', 'georgia', 'arialbd', 'times']) {
    fs.copyFileSync(path.join(process.env.WINDIR, 'Fonts', f + '.ttf'), path.join(root, f + '.ttf'));
  }
  ctx.config = { pairImage: output };
  ctx.writeLibrary({ folders: [{ id: 'ok', path: root }], settings: { lang } });
  const pair = {
    name: 'Özel kayıt', ids: { head: 'l:' + path.join(root, 'arialbd.ttf') + '#0', body: 'l:' + path.join(root, 'times.ttf') + '#0' },
    size: { head: 52, body: 21 }, leading: 1.5, dark: true
  };
  fs.writeFileSync(path.join(ctx.userData, 'pairings.json'), JSON.stringify([pair]));
  return { pair };
}
const start = { js: async ({ pair }, h) => {
  await h.booted();
  const { S } = await import('./state.js');
  const pages = await import('./pages.js');
  const $ = sel => document.querySelector(sel);
  pages.openPair(['Arial', 'Georgia'].map(n => S.famByKey.get('local|' + n)));
  if (!$('#pairImage')) throw Error('Görsel düğmesi yok');
  if (!await h.until(() => $('#pairSaved').value === pair.name, 2000)) throw Error('Çift okunamadı');
  const input = (role, value) => {
    const field = $('[data-pair-text=' + role + ']');
    field.textContent = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const ready = () => h.until(() => !$('#pairImageSave').disabled && !$('#pairImageCanvas').hidden, 4000, 30);
  const canvas = $('#pairImageCanvas');
  const pixel = (x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data].join(',');
  window.pic = { $, S, input, ready, canvas, pixel };
  input('head', 'Gizli bir başlık <b>İzmir</b>');
  input('body', 'Şehirde ilk ışık\nGüne doğru');
  return $('#pairImage').textContent.trim();
} };
const outputFile = (ctx, name = 'pair-test.png') => path.join(ctx.userData, name);
const clean = (t, ctx) => {
  t.equal(fs.readFileSync(outputFile(ctx, 'pairings.json'), 'utf8'), JSON.stringify([ctx.vars.pair]), 'kayıt değişmemeli');
  t.ok(!fs.readFileSync(outputFile(ctx, 'library.json'), 'utf8').includes('Gizli bir başlık'), 'metin kitaplığa girmemeli');
};

const formatStart = { js: async () => {
  const { $, ready } = window.pic;
  window.pic.select = async (format) => {
    const el = $('#pairImageFormat');
    if (!el) throw Error('Ölçü seçimi eksik');
    el.value = format;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (!await ready()) throw Error($('#pairImageStatus').textContent);
  };
  window.pic.color = (id, value) => {
    const el = $(id);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  return true;
} };

module.exports = { prepare, start, outputFile, clean, formatStart };
