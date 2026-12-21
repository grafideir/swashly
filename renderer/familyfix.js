// Aile adını düzeltme iletişim kutusu. Ad yalnızca Swashly'de değişir; font dosyasına,
// belgeden otomatik etkinleştirmeye ve CSS'e özgün ad gider (bkz. state.js).
import { $, $$, esc, toast, openModal, closeModal } from './ui.js';
import { S, cleanName, localFamilyNamed, fixFamily, moveStyle } from './state.js';
import { t, LOCALE } from './i18n.js';

// Katılırken stil adı önerisi: eski aile adı yeni adla başlıyorsa fazlası stile eklenir
// ("Roboto Light" ailesinin "Italic"i "Roboto"ya katılınca "Light Italic"). "Regular" düşer;
// geriye bir şey kalmazsa "Regular". Başka durumlarda stil adı aynen kalır.
export function suggestStyle(oldFamily, style, newFamily) {
  const o = String(oldFamily || '').trim(), n = String(newFamily || '').trim();
  if (!n || o.length <= n.length + 1 || o.slice(0, n.length + 1).toLowerCase() !== (n + ' ').toLowerCase()) return style;
  const parts = [o.slice(n.length + 1).trim(), style].filter(x => x && !/^regular$/i.test(x));
  return parts.join(' ') || 'Regular';
}

// fam: düzeltilen aile. font verilirse yalnızca o stil başka aileye taşınır.
// done(yeni aile anahtarı) düzeltme uygulandıktan sonra çağrılır.
export function openFamilyFix({ fam, font = null, done = () => {} }) {
  const single = !!font;
  const styles = single ? [font] : fam.styles;
  const names = S.families.filter(f => f.source === 'local' && f !== fam).map(f => f.family)
    .sort((a, b) => a.localeCompare(b, LOCALE, { sensitivity: 'base' }));
  openModal(`<h2>${esc(single ? t('Başka aileye taşı') : t('Aile adını düzelt'))}</h2>
    <p class="lead">${esc(t('Düzeltilen ad yalnızca Swashly’de görünür; diğer programlar fontu özgün adıyla görür.'))}</p>
    <label class="ff-label" for="ffName">${esc(t('Aile adı'))}</label>
    <input type="text" id="ffName" list="ffList" value="${esc(single ? '' : fam.family)}" spellcheck="false" maxlength="120">
    <datalist id="ffList">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div id="ffJoin" class="ff-join" hidden></div>
    <div class="foot"><button class="btn ghost" id="ffCancel">${esc(t('Vazgeç'))}</button><button class="btn primary" id="ffOk">${esc(t('Düzelt'))}</button></div>`, m => {
    const input = $('#ffName', m), join = $('#ffJoin', m), ok = $('#ffOk', m);
    const edited = new Map(); // kullanıcının değiştirdiği stil adları korunur
    let shownFor = null;
    const update = () => {
      const name = cleanName(input.value);
      const found = name ? localFamilyNamed(name) : null;
      const target = found && found !== fam ? found : null;
      ok.disabled = !name || (!single && name === fam.family);
      // Stil satırları: tek stil taşınırken her zaman, bütün aile başka bir aileye katılırken.
      const into = name && (single || target) ? (target ? target.family : name) : null;
      if (into === shownFor) return;
      shownFor = into;
      join.hidden = !into;
      join.innerHTML = !into ? '' : `<p>${esc(target ? t('“{name}” ailesine katılır. Stil adları:', { name: target.family }) : t('Stil adı'))}</p>` +
        styles.map(s => `<div class="ff-row"><span class="ff-old">${esc(s.family)} — ${esc(s.style)}</span><input type="text" data-id="${esc(s.id)}" value="${esc(edited.has(s.id) ? edited.get(s.id) : suggestStyle(s.family, s.style, into))}" spellcheck="false" maxlength="120"></div>`).join('');
    };
    const submit = () => {
      if (ok.disabled) return;
      const name = cleanName(input.value);
      const styleNames = {};
      $$('.ff-row input', join).forEach(i => { styleNames[i.dataset.id] = i.value; });
      closeModal();
      const key = single ? moveStyle(font, name, styleNames[font.id]) : fixFamily(fam, name, styleNames);
      if (!key) return;
      toast(t('Ad düzeltildi'));
      done(key);
    };
    input.oninput = update;
    input.onkeydown = e => { if (e.key === 'Enter') submit(); };
    join.oninput = e => { if (e.target.dataset.id) edited.set(e.target.dataset.id, e.target.value); };
    join.onkeydown = e => { if (e.key === 'Enter') submit(); };
    ok.onclick = submit;
    $('#ffCancel', m).onclick = () => closeModal();
    update();
    input.focus();
    input.select();
  });
}
