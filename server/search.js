// Որոնման օգնականներ.
// Ամեն տեքստ (հայերեն, ռուսերեն կամ լատինատառ) վերածում ենք մեկ «հնչյունային բանալու»,
// որ «բեռնակիր», «bernakir» և «БЕРНАКИР» գրությունները համընկնեն։

const REGIONS = [
  'yerevan',
  'aragatsotn',
  'ararat',
  'armavir',
  'gegharkunik',
  'kotayk',
  'lori',
  'shirak',
  'syunik',
  'tavush',
  'vayots_dzor',
];

const ARMENIAN = {
  ա: 'a',
  բ: 'b',
  գ: 'g',
  դ: 'd',
  ե: 'e',
  զ: 'z',
  է: 'e',
  ը: 'y',
  թ: 't',
  ժ: 'zh',
  ի: 'i',
  լ: 'l',
  խ: 'x',
  ծ: 'c',
  կ: 'k',
  հ: 'h',
  ձ: 'dz',
  ղ: 'gh',
  ճ: 'ch',
  մ: 'm',
  յ: 'y',
  ն: 'n',
  շ: 'sh',
  ո: 'o',
  չ: 'ch',
  պ: 'p',
  ջ: 'j',
  ռ: 'r',
  ս: 's',
  վ: 'v',
  տ: 't',
  ր: 'r',
  ց: 'c',
  ւ: 'v',
  փ: 'p',
  ք: 'k',
  օ: 'o',
  ֆ: 'f',
  և: 'ev',
};

const RUSSIAN = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'x',
  ц: 'c',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

// Լատինատառ գրության տարբերակները բերում ենք մեկ ձևի (kh=x, ts=c, q=k ...)
const LATIN_RULES = [
  [/kh/g, 'x'],
  [/t[sz]/g, 'c'],
  [/zh/g, 'j'],
  [/ph/g, 'p'],
  [/th/g, 't'],
  [/q/g, 'k'],
  [/w/g, 'v'],
  [/ou/g, 'u'],
  [/ye/g, 'e'],
  [/@/g, 'y'],
  [/([a-z])\1+/g, '$1'], // կրկնակի տառեր
];

function phonetic(text = '') {
  let s = String(text).toLowerCase();
  // «ու»-ն մեկ ձայն է, «ո»-ն բառասկզբում հնչում է «վո»
  s = s.replace(/ու/g, 'u').replace(/(^|[^\p{L}])ո/gu, '$1vo');
  s = s.replace(/[ա-և]/g, (c) => ARMENIAN[c] ?? c);
  s = s.replace(/[а-яё]/g, (c) => RUSSIAN[c] ?? c);
  for (const [re, to] of LATIN_RULES) s = s.replace(re, to);
  return s.replace(/[^a-z0-9]+/g, ' ').trim();
}

// Բառի վերջավորությունները (բեռնակիրներ → բեռնակիր), որ բառի տարբեր ձևերը գտնվեն
const SUFFIXES = ['nerov', 'nerin', 'neri', 'ner', 'eri', 'ov', 'um', 'ic', 'in', 'y', 'i', 'n'];
const MIN_STEM = 4;

function stem(word) {
  for (const suf of SUFFIXES) {
    if (word.endsWith(suf) && word.length - suf.length >= MIN_STEM) return word.slice(0, -suf.length);
  }
  return word;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Հայտարարության որոնման բանալին
const searchKeyFor = (listing) => phonetic([listing.title, listing.description, listing.city].filter(Boolean).join(' '));

// «բեռնատար Աջափնյակ» → երկու բառն էլ պետք է լինեն, ցանկացած հերթականությամբ
function searchFilter(query) {
  const words = phonetic(query).split(' ').filter(Boolean).slice(0, 8).map(stem);
  if (!words.length) return null;
  return { $and: words.map((w) => ({ searchKey: new RegExp(escapeRegex(w)) })) };
}

// Ազատ տեքստով քաղաքից գուշակում ենք մարզը (հին տվյալների և ինքնալրացման համար)
const PLACES = {
  yerevan: ['Երևան'],
  aragatsotn: ['Արագածոտն', 'Աշտարակ', 'Ապարան', 'Թալին'],
  ararat: ['Արտաշատ', 'Արարատ', 'Մասիս', 'Վեդի'],
  armavir: ['Արմավիր', 'Էջմիածին', 'Վաղարշապատ', 'Մեծամոր'],
  gegharkunik: ['Գեղարքունիք', 'Գավառ', 'Սևան', 'Մարտունի', 'Վարդենիս', 'Ճամբարակ'],
  kotayk: ['Կոտայք', 'Աբովյան', 'Հրազդան', 'Չարենցավան', 'Ծաղկաձոր', 'Բյուրեղավան', 'Եղվարդ', 'Նոր Հաճն'],
  lori: ['Լոռի', 'Վանաձոր', 'Ալավերդի', 'Սպիտակ', 'Ստեփանավան', 'Տաշիր'],
  shirak: ['Շիրակ', 'Գյումրի', 'Արթիկ', 'Մարալիկ'],
  syunik: ['Սյունիք', 'Կապան', 'Գորիս', 'Սիսիան', 'Մեղրի', 'Քաջարան'],
  tavush: ['Տավուշ', 'Իջևան', 'Դիլիջան', 'Բերդ', 'Նոյեմբերյան'],
  vayots_dzor: ['Վայոց Ձոր', 'Եղեգնաձոր', 'Ջերմուկ', 'Վայք'],
};
const PLACE_KEYS = Object.entries(PLACES).flatMap(([region, names]) => names.map((n) => [phonetic(n), region]));

function guessRegion(text) {
  const key = ` ${phonetic(text)} `;
  if (!key.trim()) return undefined;
  const hit = PLACE_KEYS.find(([name]) => key.includes(` ${name} `) || key.includes(` ${name}`));
  return hit?.[1];
}

module.exports = { REGIONS, phonetic, searchKeyFor, searchFilter, guessRegion };
