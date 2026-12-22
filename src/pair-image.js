const { nativeImage, ClipboardItem } = require('electron');
const fs = require('fs');
const path = require('path');

// Arayüz bir dosya yolu veya ad göndermez. Yalnızca önizlemedeki PNG alınır.
// Başlık boyutunu açmadan önce sınırla, sonrasında yalnızca pikselleri aktar.
const signature = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
function readPreview(data) {
  if (!(data instanceof Uint8Array) || data.length < 67 || data.length > 24 * 1024 * 1024) return;
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (!bytes.subarray(0, signature.length).equals(signature)) return;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  const auto = (width === 1440 || width === 2880) && height > 0 && height <= 5400;
  const fixed = (width === 1080 && [1080, 1350, 1920].includes(height)) || (width === 1920 && height === 1080);
  if (!auto && !fixed) return;
  const image = nativeImage.createFromBuffer(bytes);
  const size = image.getSize();
  if (image.isEmpty() || size.width !== width || size.height !== height) return;
  return image.toPNG();
}

async function exportImage(action, data, chooseFile, writeClipboard) {
  if (action !== 'save' && action !== 'copy') return 'invalid';
  try {
    const png = readPreview(data);
    if (!png?.length) return 'invalid';
    if (action === 'copy') {
      const item = new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) });
      await writeClipboard([item]);
      return 'copied';
    }
    const { canceled, filePath } = await chooseFile();
    if (canceled) return 'cancel';
    if (!filePath || path.extname(filePath).toLowerCase() !== '.png') return 'extension';
    await fs.promises.writeFile(filePath, png);
    return 'saved';
  } catch {
    return 'error';
  }
}

module.exports = { exportImage };
