const { CATEGORIES, TYPES, CONTACT_METHODS, REGIONS, LIMITS, PRICE_TYPES, PRICE_UNITS } = require('../models');
const { guessRegion } = require('../search');

// տեքստային դաշտ. ոչ string արժեքը (թիվ, օբյեկտ, զանգված) դառնում է դատարկ տող
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
// Գաղտնաբառի ստուգում։ bcrypt-ը օգտագործում է միայն առաջին 72 բայթը, ուստի ավելի երկարը չենք ընդունում
function passwordError(password) {
  if (typeof password !== 'string' || password.length < 6) return 'passwordTooShort';
  if (Buffer.byteLength(password) > 72) return 'passwordTooLong';
  return null;
}
const MAX_PRICE = LIMITS.price; // 10 000 000 ֏
// մարզը ցուցակից է, իսկ եթե չի նշված՝ գուշակում ենք բնակավայրից
const pickRegion = (region, city) => (REGIONS.includes(region) ? region : guessRegion(city));
// Հայկական հեռախոսահամար. +374 և 8 թիվ (կամ 0-ով սկսվող 9 թիվ)։
// Վերադարձնում է միասնական ձևաչափ՝ «+374 XX XXXXXX», կամ null, եթե համարը սխալ է
function normalizePhone(raw) {
  const value = String(raw || '').trim();
  if (!/^\+?[\d\s()-]+$/.test(value)) return null; // տառեր և այլ նշաններ չեն թույլատրվում
  const digits = value.replace(/\D/g, '');
  const m = digits.match(/^(?:00374|374|0)?([1-9]\d{7})$/);
  if (!m) return null;
  return `+374 ${m[1].slice(0, 2)} ${m[1].slice(2)}`;
}
const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_LENGTH = 300 * 1024;

// Պրոֆիլի դաշտերի ստուգում։ Սխալի դեպքում վերադարձնում է թարգմանության բանալին
function validateProfile(body) {
  const data = {
    name: str(body.name),
    phone: str(body.phone),
    city: str(body.city).slice(0, LIMITS.city),
    bio: str(body.bio).slice(0, LIMITS.bio),
    skills: [...new Set([].concat(body.skills || []))].filter((s) => CATEGORIES.includes(s)),
    contactMethods: [...new Set([].concat(body.contactMethods || []))].filter((m) => CONTACT_METHODS.includes(m)),
  };
  if (!data.name) return { error: 'nameRequired' };
  if (data.name.length > LIMITS.name) return { error: 'nameTooLong' };
  if (!data.phone) return { error: 'phoneRequired' };
  data.phone = normalizePhone(data.phone);
  if (!data.phone) return { error: 'invalidPhone' };
  data.region = pickRegion(body.region, data.city);
  if (!data.region) return { error: 'regionRequired' };
  if (body.avatar !== undefined) {
    const avatar = body.avatar || '';
    if (avatar && (avatar.length > MAX_AVATAR_LENGTH || !AVATAR_RE.test(avatar))) return { error: 'invalidAvatar' };
    data.avatar = avatar;
  }
  return { data };
}

// Գինը. դատարկ՝ undefined, թիվ կամ թվային տող՝ Number, այլ տիպ՝ NaN
function parsePrice(value) {
  if (value == null || (typeof value === 'string' && !value.trim())) return undefined;
  if (typeof value !== 'number' && typeof value !== 'string') return NaN;
  return Number(value);
}

// սխալի դեպքում վերադարձնում է թարգմանության բանալին
function validateListing(body) {
  const data = {
    type: body.type,
    category: body.category,
    title: str(body.title),
    description: str(body.description),
    city: str(body.city).slice(0, LIMITS.city),
    phone: str(body.phone),
    // հին client-ները priceType չեն ուղարկում՝ համարում ենք պայմանագրային
    priceType: body.priceType ?? 'negotiable',
  };
  if (!TYPES.includes(data.type)) return { error: 'chooseType' };
  if (!CATEGORIES.includes(data.category)) return { error: 'chooseCategory' };
  if (data.title.length < LIMITS.titleMin) return { error: 'titleTooShort' };
  if (data.title.length > LIMITS.title) return { error: 'titleTooLong' };
  if (data.description.length > LIMITS.description) return { error: 'descriptionTooLong' };
  data.region = pickRegion(body.region, data.city);
  if (!data.region) return { error: 'regionRequired' };
  if (!data.phone) return { error: 'phoneRequired' };
  data.phone = normalizePhone(data.phone);
  if (!data.phone) return { error: 'invalidPhone' };
  if (!PRICE_TYPES.includes(data.priceType)) return { error: 'choosePriceType' };
  if (data.priceType === 'fixed' || data.priceType === 'from') {
    data.price = parsePrice(body.price);
    if (data.price === undefined) return { error: 'priceRequired' };
    // ամբողջ, վերջավոր, դրական թիվ («1e400»-ը Infinity է, 0.5-ը ամբողջ չէ, 0-ի համար կա «անվճար»)
    if (!Number.isFinite(data.price) || !Number.isInteger(data.price) || data.price < 1) return { error: 'invalidPrice' };
    if (data.price > MAX_PRICE) return { error: 'priceTooHigh' };
    data.priceUnit = body.priceUnit || 'job'; // չնշված միավորը՝ ամբողջ աշխատանքի համար
    if (!PRICE_UNITS.includes(data.priceUnit)) return { error: 'invalidPriceUnit' };
  } else {
    // պայմանագրային/անվճար. client-ի ուղարկած գինը (օր.՝ ձևում մնացած հին արժեքը) անտեսում ենք
    data.price = undefined;
    data.priceUnit = undefined;
  }
  return { data };
}

module.exports = {
  str,
  EMAIL_RE,
  MAX_EMAIL_LENGTH,
  passwordError,
  MAX_PRICE,
  pickRegion,
  normalizePhone,
  AVATAR_RE,
  MAX_AVATAR_LENGTH,
  validateProfile,
  parsePrice,
  validateListing,
};
