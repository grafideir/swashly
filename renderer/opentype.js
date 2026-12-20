// OpenType özellikleri: Türkçe adlar, gruplar, örnek metinler ve CSS üretimi.
// Ayrıntı sayfasındaki OpenType sekmesi ve Şelale bunları kullanır.
import { t } from './i18n.js';

// Yazının doğru şekillenmesi için gereken, açıp kapatmanın anlamı olmayan özellikler.
export const OT_HIDDEN = new Set([
  'ccmp', 'locl', 'mark', 'mkmk', 'rlig', 'rclt', 'rvrn', 'init', 'medi', 'fina', 'isol', 'curs', 'dist',
  'abvm', 'blwm', 'abvs', 'blws', 'abvf', 'akhn', 'rphf', 'pref', 'blwf', 'half', 'pstf', 'pres', 'psts',
  'haln', 'cjct', 'nukt', 'vatu', 'ljmo', 'vjmo', 'tjmo', 'aalt', 'size'
]);

// Tarayıcının kendiliğinden açık tuttuğu özellikler.
export const OT_DEFAULT_ON = new Set(['liga', 'clig', 'calt', 'kern']);

// Görünen adlar (çevrilir). Her girdi tek satırda: test/i18n-keys.js bu tabloyu okur.
export const OT_NAMES = {
  liga: 'Standart bitişik harfler',
  dlig: 'Seçmeli bitişik harfler',
  clig: 'Bağlamsal bitişik harfler',
  hlig: 'Tarihî bitişik harfler',
  calt: 'Bağlamsal alternatifler',
  salt: 'Stil alternatifleri',
  swsh: 'Kuyruklu harfler',
  cswh: 'Bağlamsal kuyruklu harfler',
  hist: 'Tarihî biçimler',
  titl: 'Başlık biçimleri',
  ornm: 'Süsler',
  nalt: 'Alternatif açıklama biçimleri',
  falt: 'Satır sonu alternatifleri',
  smcp: 'Küçük büyük harf',
  c2sc: 'Büyük harften küçük büyük harfe',
  pcap: 'Dar küçük büyük harf',
  c2pc: 'Büyük harften dar küçük büyük harfe',
  unic: 'Tek boy harfler',
  case: 'Büyük harfe duyarlı biçimler',
  cpsp: 'Büyük harf aralığı',
  onum: 'Eski stil rakamlar',
  lnum: 'Hizalı rakamlar',
  tnum: 'Eşit genişlikte rakamlar',
  pnum: 'Orantılı rakamlar',
  zero: 'Çizgili sıfır',
  frac: 'Kesirler',
  afrc: 'Yatay kesirler',
  numr: 'Pay rakamları',
  dnom: 'Payda rakamları',
  sups: 'Üst simge',
  subs: 'Alt simge',
  sinf: 'Bilimsel alt simge',
  ordn: 'Sıra göstergeleri',
  kern: 'Harf aralığı düzeltme (kerning)'
};

// Gruplar: [kimlik, görünen ad, etiketler]. Stil takımı ve karakter çeşitleri "forms" grubundadır.
export const OT_GROUPS = [
  ['lig', 'Bitişik harfler', ['liga', 'dlig', 'clig', 'hlig']],
  ['forms', 'Harf biçimleri ve stil takımları', ['calt', 'salt', 'swsh', 'cswh', 'hist', 'titl', 'ornm', 'nalt', 'falt']],
  ['case', 'Büyük/küçük harf', ['smcp', 'c2sc', 'pcap', 'c2pc', 'unic', 'case', 'cpsp']],
  ['num', 'Rakamlar', ['onum', 'lnum', 'tnum', 'pnum', 'zero']],
  ['pos', 'Konum (üst/alt simge, kesir)', ['frac', 'afrc', 'numr', 'dnom', 'sups', 'subs', 'sinf', 'ordn']],
  ['other', 'Diğer', ['kern']]
];

// Her özelliğin etkisini gösteren kısa örnek (kapalı → açık hâliyle çizilir).
export const OT_SAMPLES = {
  liga: 'fi fl ffi ffl', dlig: 'ct st sp Th', clig: 'fi fl ffi', hlig: 'ct st',
  calt: 'Merhaba dünya', salt: 'a g y R Q', swsh: 'A Q R Th', cswh: 'Th Qu', hist: 's long ſ', titl: 'BAŞLIK',
  ornm: 'a b c d', nalt: '1 2 3 A B', falt: 'son. e r',
  smcp: 'Küçük Harf', c2sc: 'ABC ÇĞŞ', pcap: 'Dar Harf', c2pc: 'ABC ÇĞŞ', unic: 'Tek Boy', case: '(H-[x]) {¿}', cpsp: 'BÜYÜK HARF',
  onum: '0123456789', lnum: '0123456789', tnum: '1111 0000', pnum: '1111 0000', zero: '0 10 100',
  frac: '1/2 3/4 5/8', afrc: '1/2 3/4', numr: '1234', dnom: '1234', sups: 'x2 m3', subs: 'H2O CO2', sinf: 'H2O CO2', ordn: '1a 2o No',
  kern: 'AVATAR To Ty Wa'
};
const DEFAULT_SAMPLE = 'Aa Gg Rr Yy 147';

const TAG = /^[A-Za-z0-9]{4}$/;

// Fontun özellik listesinden kartı gösterilecekleri seçer: tekrarları, zorunluları ve
// biçimi bozuk etiketleri (bozuk fontlardan gelebilir; CSS'e ve HTML'e girmesin) atar.
export function visibleFeatures(tags) {
  const out = [];
  const seen = new Set();
  for (const tag of Array.isArray(tags) ? tags : []) {
    if (typeof tag !== 'string' || !TAG.test(tag) || OT_HIDDEN.has(tag) || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

export function featureName(tag) {
  let m = /^ss(\d\d)$/.exec(tag);
  if (m) return t('Stil takımı {n}', { n: +m[1] });
  m = /^cv(\d\d)$/.exec(tag);
  if (m) return t('Karakter çeşidi {n}', { n: +m[1] });
  return OT_NAMES[tag] ? t(OT_NAMES[tag]) : tag;
}

export function featureGroup(tag) {
  if (/^(ss|cv)\d\d$/.test(tag)) return 'forms';
  const g = OT_GROUPS.find(([, , tags]) => tags.includes(tag));
  return g ? g[0] : 'other';
}

export const featureSample = tag => OT_SAMPLES[tag] || DEFAULT_SAMPLE;

// Kullanıcının değiştirdiği özellikler (on: { etiket: 0|1 }) → font-feature-settings değeri.
export function featureSettingsCss(on) {
  const tags = Object.keys(on || {}).filter(tag => TAG.test(tag) && (on[tag] === 0 || on[tag] === 1)).sort();
  return tags.length ? tags.map(tag => `"${tag}" ${on[tag]}`).join(', ') : 'normal';
}

// Bir özelliğin geçerli durumu: kullanıcı değiştirmediyse tarayıcının varsayılanı.
export const featureState = (on, tag) => (Object.hasOwn(on, tag) ? on[tag] : (OT_DEFAULT_ON.has(tag) ? 1 : 0));
