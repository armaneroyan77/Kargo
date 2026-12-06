require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Listing, Comment, Report, CATEGORIES, TYPES, CONTACT_METHODS, REGIONS, LIMITS, REPORT_TARGETS, REPORT_REASONS, listingExpiry } = require('./models');
const { searchFilter, searchKeyFor, guessRegion } = require('./search');
const { sendMail } = require('./mailer');
const { i18n } = require('./messages');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
// հղումը, որը դրվում է գաղտնաբառի վերականգնման նամակում
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
// սպամի դեմ սահմանաչափեր (24 ժամում մեկ օգտատիրոջ համար)
const envInt = (name, fallback) => {
  const n = parseInt(process.env[name], 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};
const MAX_LISTINGS_PER_DAY = envInt('MAX_LISTINGS_PER_DAY', 3);
const MAX_REPORTS_PER_DAY = envInt('MAX_REPORTS_PER_DAY', 10);
// արգելափակված օգտատիրոջ հաղորդագրության մեջ (email կամ հեռախոս)
const SUPPORT_CONTACT = (process.env.SUPPORT_CONTACT || '').trim();
const DAY_MS = 24 * 60 * 60 * 1000;

const app = express();
// Render-ում հավելվածը proxy-ի հետևում է. 1՝ որ req.ip-ն լինի իրական client-ի IP-ն, ոչ թե proxy-ինը
app.set('trust proxy', 1);
app.use(i18n);
app.use(express.json({ limit: '1mb' })); // avatar-ի համար

// ---------- brute-force-ի դեմ սահմանաչափեր (ըստ IP-ի) ----------
const MIN_MS = 60 * 1000;
const limiter = (max, windowMs) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // նույն { error } ձևը, ինչ մնացած սխալներինը, թարգմանված
    handler: (req, res, next, options) => res.status(options.statusCode).json({ error: req.t('tooManyRequests') }),
  });
const LIMITED_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];
app.post('/api/login', limiter(envInt('RATE_LIMIT_LOGIN', 10), 15 * MIN_MS));
app.post('/api/register', limiter(envInt('RATE_LIMIT_REGISTER', 5), 60 * MIN_MS));
app.post('/api/forgot-password', limiter(envInt('RATE_LIMIT_PASSWORD_RESET', 5), 60 * MIN_MS));
app.post('/api/reset-password', limiter(envInt('RATE_LIMIT_PASSWORD_RESET', 5), 60 * MIN_MS));
// մնացած բոլոր /api հարցումները՝ մեծ, ընդհանուր սահմանաչափ (վերևի ուղիները այստեղ չեն հաշվվում)
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * MIN_MS,
    limit: envInt('RATE_LIMIT_API', 300),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.method === 'POST' && LIMITED_PATHS.includes(req.path),
    handler: (req, res, next, options) => res.status(options.statusCode).json({ error: req.t('tooManyRequests') }),
  })
);

// ---------- օգնական ֆունկցիաներ ----------
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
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
const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), name: user.name }, JWT_SECRET, { expiresIn: '7d' });
// Օգտատիրոջ սեփական տվյալները (ներառյալ email և հեռախոս)
const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  region: user.region || '',
  city: user.city || '',
  avatar: user.avatar || '',
  bio: user.bio || '',
  skills: user.skills || [],
  contactMethods: user.contactMethods || [],
  isAdmin: !!user.isAdmin,
  createdAt: user.createdAt,
});
// Ուրիշներին երևացող պրոֆիլ (առանց email-ի և հեռախոսի)
const profileView = (user) => ({
  id: user._id.toString(),
  name: user.name,
  region: user.region || '',
  city: user.city || '',
  avatar: user.avatar || '',
  bio: user.bio || '',
  skills: user.skills || [],
  contactMethods: user.contactMethods || [],
  createdAt: user.createdAt,
});
const PAGE_SIZE = 20;
const LIST_DESCRIPTION_LENGTH = 200;
// կրճատում է տեքստը (Array.from՝ որ emoji-ն մեջտեղից չկտրվի)
const shorten = (text, max) => {
  if (!text || text.length <= max) return text;
  return Array.from(text).slice(0, max).join('');
};
const MAX_PRICE = LIMITS.price; // 10 000 000 ֏
// հանրային ցուցակներում երևում են միայն ակտիվ և չժամկետանցված հայտարարությունները
// + մոդերատորի թաքցրածները և արգելափակված օգտատերերի հայտարարությունները չեն երևում
const visibleFilter = () => ({ status: 'active', hidden: false, ownerBanned: false, expiresAt: { $gt: new Date() } });
// մոդերացիայի պատճառով թաքցված է (տեսնում են միայն տերը և admin-ը)
const isModerated = (listing) => !!(listing.hidden || listing.ownerBanned);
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
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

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

// token-ից օգտատիրոջ id-ն (առանց սխալի). null, եթե token չկա կամ սխալ է
function tokenPayload(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

const bannedMessage = (req) =>
  SUPPORT_CONTACT ? req.t('accountBannedContact', { contact: SUPPORT_CONTACT }) : req.t('accountBanned');

// Ամեն հարցման ժամանակ ստուգում ենք բազայում. արգելափակված օգտատիրոջ
// հին token-ները անմիջապես դադարում են աշխատել (401՝ client-ը կանի logout)
async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return res.status(401).json({ error: req.t('loginRequired') });
  const payload = tokenPayload(req);
  if (!payload) return res.status(401).json({ error: req.t('sessionExpired') });
  try {
    const user = await User.findById(payload.id).select('isBanned isAdmin').lean();
    if (!user) return res.status(401).json({ error: req.t('sessionExpired') });
    if (user.isBanned) return res.status(401).json({ error: bannedMessage(req), banned: true });
    req.user = { ...payload, isAdmin: !!user.isAdmin };
    next();
  } catch (err) {
    next(err);
  }
}

function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: req.t('adminOnly') });
  next();
}

// Ոչ պարտադիր մուտք. դիտողը (տեր կամ admin) կամ null
async function viewerOf(req) {
  const payload = tokenPayload(req);
  if (!payload || !mongoose.isValidObjectId(payload.id)) return null;
  const user = await User.findById(payload.id).select('isBanned isAdmin').lean();
  if (!user || user.isBanned) return null;
  return { id: payload.id, isAdmin: !!user.isAdmin };
}

// Գինը. դատարկ՝ պայմանագրային (undefined), թիվ կամ թվային տող՝ Number, այլ տիպ՝ NaN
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
    price: parsePrice(body.price),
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
  if (data.price !== undefined) {
    // ամբողջ, վերջավոր, ոչ բացասական թիվ («1e400»-ը Infinity է, 0.5-ը ամբողջ չէ)
    if (!Number.isFinite(data.price) || !Number.isInteger(data.price) || data.price < 0)
      return { error: 'invalidPrice' };
    if (data.price > MAX_PRICE) return { error: 'priceTooHigh' };
  }
  return { data };
}

// ---------- Auth ----------
app.post(
  '/api/register',
  wrap(async (req, res) => {
    const email = str(req.body.email).toLowerCase();
    const { password } = req.body;
    if (!str(req.body.name) || !email || typeof password !== 'string' || !password)
      return res.status(400).json({ error: req.t('fillAllFields') });
    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_RE.test(email))
      return res.status(400).json({ error: req.t('invalidEmail') });
    const passwordErr = passwordError(password);
    if (passwordErr) return res.status(400).json({ error: req.t(passwordErr) });
    const { data, error } = validateProfile({ name: req.body.name, phone: req.body.phone, region: req.body.region, city: req.body.city });
    if (error) return res.status(400).json({ error: req.t(error) });
    if (await User.exists({ email }))
      return res.status(409).json({ error: req.t('emailTaken') });
    let user;
    try {
      user = await User.create({ ...data, email, passwordHash: await bcrypt.hash(password, 10) });
    } catch (err) {
      // երկու միաժամանակյա գրանցում նույն email-ով. unique index-ը թույլ չի տալիս
      if (err.code === 11000) return res.status(409).json({ error: req.t('emailTaken') });
      throw err;
    }
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

app.post(
  '/api/login',
  wrap(async (req, res) => {
    const email = str(req.body.email).toLowerCase();
    const { password } = req.body;
    const user = email ? await User.findOne({ email }) : null;
    // ոչ string գաղտնաբառը համարում ենք սխալ տվյալ
    if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash)))
      return res.status(401).json({ error: req.t('wrongCredentials') });
    if (user.isBanned) return res.status(403).json({ error: bannedMessage(req), banned: true });
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// ---------- Գաղտնաբառի վերականգնում ----------
app.post(
  '/api/forgot-password',
  wrap(async (req, res) => {
    const email = str(req.body.email).toLowerCase();
    // avatar-ը այստեղ պետք չէ (կարող է լինել մինչև 300 KB)
    const user = email && (await User.findOne({ email }).select('-avatar'));
    // պատասխանը միշտ նույնն է, որ չբացահայտենք՝ email-ը գրանցված է, թե ոչ
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      user.resetTokenHash = hashToken(token);
      user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      const link = `${APP_URL}/reset-password?token=${token}`;
      // նամակի սխալը չպետք է հանգեցնի 500-ի (օր.՝ Render-ի free tier-ում SMTP-ն փակ է)
      try {
        await sendMail({
          to: user.email,
          subject: req.t('resetEmailSubject'),
          text: req.t('resetEmailText', { name: user.name, link }),
        });
      } catch (err) {
        console.error('Password reset email failed:', err.message);
      }
    }
    res.json({ ok: true });
  })
);

app.post(
  '/api/reset-password',
  wrap(async (req, res) => {
    const token = String(req.body.token || '');
    const { password } = req.body;
    const passwordErr = passwordError(password);
    if (passwordErr) return res.status(400).json({ error: req.t(passwordErr) });
    const user = token
      ? await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } })
      : null;
    if (!user) return res.status(400).json({ error: req.t('resetInvalid') });
    if (user.isBanned) return res.status(403).json({ error: bannedMessage(req), banned: true });
    user.passwordHash = await bcrypt.hash(password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// ---------- Պրոֆիլ ----------
app.get(
  '/api/me',
  auth,
  wrap(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ error: req.t('sessionExpired') });
    res.json(publicUser(user));
  })
);

app.put(
  '/api/me',
  auth,
  wrap(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ error: req.t('sessionExpired') });
    const { data, error } = validateProfile(req.body);
    if (error) return res.status(400).json({ error: req.t(error) });
    const nameChanged = data.name !== user.name;
    Object.assign(user, data);
    if (data.avatar === '') user.avatar = undefined;
    await user.save();
    // անունը պահված է նաև հայտարարությունների և մեկնաբանությունների մեջ
    if (nameChanged) {
      await Listing.updateMany({ owner: user._id }, { ownerName: user.name });
      await Comment.updateMany({ author: user._id }, { authorName: user.name });
    }
    // token-ում անունն էլ կա, ուստի տալիս ենք նորը
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

app.get(
  '/api/users/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ error: req.t('userNotFound') });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: req.t('userNotFound') });
    // արգելափակված օգտատիրոջ պրոֆիլը տեսնում է միայն admin-ը
    if (user.isBanned && !(await viewerOf(req))?.isAdmin)
      return res.status(404).json({ error: req.t('userNotFound') });
    const listings = await Listing.find({ owner: user._id, ...visibleFilter() }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ user: profileView(user), listings });
  })
);

// ---------- Հայտարարություններ ----------
app.get(
  '/api/listings',
  wrap(async (req, res) => {
    const { q, type, category, region } = req.query;
    const page = Math.max(1, Math.min(500, parseInt(req.query.page, 10) || 1));
    const filter = visibleFilter();
    if (TYPES.includes(type)) filter.type = type;
    if (CATEGORIES.includes(category)) filter.category = category;
    if (REGIONS.includes(region)) filter.region = region;
    const words = q && searchFilter(String(q));
    if (words) Object.assign(filter, words);
    // ընդհանուր քանակը հաշվում ենք միայն 1-ին էջում, իսկ hasMore-ի համար վերցնում ենք մեկ ավելի
    const [found, total] = await Promise.all([
      Listing.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1).lean(),
      page === 1 ? Listing.countDocuments(filter) : null,
    ]);
    const hasMore = found.length > PAGE_SIZE;
    // ցուցակում ամբողջ նկարագրությունը պետք չէ (քարտը ցույց է տալիս 2 տող), ամբողջը՝ /api/listings/:id-ում
    const items = found.slice(0, PAGE_SIZE).map((l) => ({ ...l, description: shorten(l.description, LIST_DESCRIPTION_LENGTH) }));
    res.json({ items, total, page, hasMore });
  })
);

app.get(
  '/api/my/listings',
  auth,
  wrap(async (req, res) => {
    res.json(await Listing.find({ owner: req.user.id }).sort({ createdAt: -1 }).limit(100).lean());
  })
);

app.get(
  '/api/listings/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ error: req.t('listingNotFound') });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: req.t('listingNotFound') });
    // թաքցվածը՝ 404 բոլորի համար, բացի տիրոջից և admin-ից
    if (isModerated(listing)) {
      const viewer = await viewerOf(req);
      if (!viewer || !(viewer.isAdmin || viewer.id === listing.owner.toString()))
        return res.status(404).json({ error: req.t('listingNotFound') });
    }
    const [comments, owner] = await Promise.all([
      Comment.find({ listing: listing._id }).sort({ createdAt: 1 }).lean(),
      User.findById(listing.owner).select('avatar contactMethods').lean(),
    ]);
    res.json({
      listing,
      comments,
      owner: { avatar: owner?.avatar || '', contactMethods: owner?.contactMethods || [] },
    });
  })
);

app.post(
  '/api/listings',
  auth,
  wrap(async (req, res) => {
    const { data, error } = validateListing(req.body);
    if (error) return res.status(400).json({ error: req.t(error) });
    // սպամի դեմ. 24 ժամում առավելագույնը MAX_LISTINGS_PER_DAY նոր հայտարարություն
    const recent = await Listing.countDocuments({ owner: req.user.id, createdAt: { $gt: new Date(Date.now() - DAY_MS) } });
    if (recent >= MAX_LISTINGS_PER_DAY)
      return res.status(429).json({ error: req.t('listingLimit', { n: MAX_LISTINGS_PER_DAY }) });
    const listing = await Listing.create({ ...data, owner: req.user.id, ownerName: req.user.name });
    res.status(201).json(listing);
  })
);

async function findOwned(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: req.t('listingNotFound') });
    return null;
  }
  const listing = await Listing.findById(req.params.id);
  if (!listing) {
    res.status(404).json({ error: req.t('listingNotFound') });
    return null;
  }
  if (listing.owner.toString() !== req.user.id) {
    res.status(403).json({ error: req.t('notYourListing') });
    return null;
  }
  return listing;
}

app.put(
  '/api/listings/:id',
  auth,
  wrap(async (req, res) => {
    const listing = await findOwned(req, res);
    if (!listing) return;
    const { data, error } = validateListing(req.body);
    if (error) return res.status(400).json({ error: req.t(error) });
    Object.assign(listing, data);
    if (data.price === undefined) listing.price = undefined;
    await listing.save();
    res.json(listing);
  })
);

// Կարգավիճակ. close — «Գտնված է / փակված», activate — նորից ակտիվ ևս 30 օրով
app.patch(
  '/api/listings/:id/status',
  auth,
  wrap(async (req, res) => {
    const listing = await findOwned(req, res);
    if (!listing) return;
    if (req.body.action === 'close') {
      listing.status = 'closed';
    } else if (req.body.action === 'activate') {
      listing.status = 'active';
      listing.expiresAt = listingExpiry();
    } else {
      return res.status(400).json({ error: req.t('badAction') });
    }
    await listing.save();
    res.json(listing);
  })
);

app.delete(
  '/api/listings/:id',
  auth,
  wrap(async (req, res) => {
    const listing = await findOwned(req, res);
    if (!listing) return;
    await Comment.deleteMany({ listing: listing._id });
    await listing.deleteOne();
    res.json({ ok: true });
  })
);

// ---------- Մեկնաբանություններ ----------
app.post(
  '/api/listings/:id/comments',
  auth,
  wrap(async (req, res) => {
    const body = str(req.body.body);
    if (!body) return res.status(400).json({ error: req.t('emptyComment') });
    if (body.length > LIMITS.comment) return res.status(400).json({ error: req.t('commentTooLong') });
    const listing = mongoose.isValidObjectId(req.params.id) ? await Listing.findById(req.params.id) : null;
    if (!listing) return res.status(404).json({ error: req.t('listingNotFound') });
    // փակված, ժամկետանց կամ թաքցված հայտարարությանը մեկնաբանել չի կարելի
    if (listing.status !== 'active' || listing.expiresAt <= new Date() || isModerated(listing))
      return res.status(400).json({ error: req.t('listingInactive') });
    const comment = await Comment.create({
      listing: req.params.id,
      author: req.user.id,
      authorName: req.user.name,
      body,
    });
    res.status(201).json(comment);
  })
);

app.delete(
  '/api/comments/:id',
  auth,
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t('notFound') });
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ error: req.t('notFound') });
    // ջնջել կարող է մեկնաբանության հեղինակը կամ հայտարարության տերը
    if (comment.author.toString() !== req.user.id) {
      const listing = await Listing.findById(comment.listing).select('owner');
      if (!listing || listing.owner.toString() !== req.user.id)
        return res.status(403).json({ error: req.t('notYourComment') });
    }
    await comment.deleteOne();
    res.json({ ok: true });
  })
);

// ---------- Բողոքներ ----------
app.post(
  '/api/reports',
  auth,
  wrap(async (req, res) => {
    const targetType = req.body.targetType;
    const targetId = req.body.targetId;
    const reason = req.body.reason;
    const comment = str(req.body.comment);
    if (!REPORT_TARGETS.includes(targetType) || !mongoose.isValidObjectId(targetId))
      return res.status(400).json({ error: req.t('invalidData') });
    if (!REPORT_REASONS.includes(reason)) return res.status(400).json({ error: req.t('chooseReason') });
    if (comment.length > LIMITS.reportComment) return res.status(400).json({ error: req.t('reportCommentTooLong') });

    // թիրախը պետք է գոյություն ունենա, և չի կարելի բողոքել սեփականի մասին
    const ownerId =
      targetType === 'listing'
        ? (await Listing.findById(targetId).select('owner').lean())?.owner?.toString()
        : (await User.exists({ _id: targetId })) && String(targetId);
    if (!ownerId) return res.status(404).json({ error: req.t('notFound') });
    if (ownerId === req.user.id) return res.status(400).json({ error: req.t('cannotReportOwn') });

    const recent = await Report.countDocuments({ reporter: req.user.id, createdAt: { $gt: new Date(Date.now() - DAY_MS) } });
    if (recent >= MAX_REPORTS_PER_DAY) return res.status(429).json({ error: req.t('reportLimit') });

    try {
      await Report.create({ reporter: req.user.id, targetType, targetId, reason, comment: comment || undefined });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: req.t('alreadyReported') });
      throw err;
    }
    res.status(201).json({ ok: true });
  })
);

// ---------- Admin (մոդերացիա) ----------
// բաց բողոքները փակում ենք՝ նշելով ով և երբ
const closeReports = (filter, status, adminId) =>
  Report.updateMany({ ...filter, status: 'open' }, { status, resolvedBy: adminId, resolvedAt: new Date() });

// Բաց բողոքներ՝ խմբավորված ըստ թիրախի, նորերը վերևում
app.get(
  '/api/admin/reports',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const groups = await Report.aggregate([
      { $match: { status: 'open' } },
      {
        $group: {
          _id: { targetType: '$targetType', targetId: '$targetId' },
          count: { $sum: 1 },
          reasons: { $push: '$reason' },
          comments: { $push: '$comment' },
          lastAt: { $max: '$createdAt' },
        },
      },
      { $sort: { lastAt: -1 } },
      { $limit: 200 },
    ]);
    const ids = (type) => groups.filter((g) => g._id.targetType === type).map((g) => g._id.targetId);
    const [listings, users] = await Promise.all([
      Listing.find({ _id: { $in: ids('listing') } }).select('title owner ownerName hidden ownerBanned').lean(),
      User.find({ _id: { $in: ids('user') } }).select('name isBanned').lean(),
    ]);
    // listing-ների տերերի արգելափակման վիճակը
    const owners = await User.find({ _id: { $in: listings.map((l) => l.owner) } }).select('isBanned').lean();
    const byId = (list) => new Map(list.map((x) => [x._id.toString(), x]));
    const listingMap = byId(listings);
    const userMap = byId(users);
    const ownerMap = byId(owners);

    res.json(
      groups.map((g) => {
        const id = g._id.targetId.toString();
        const reasonCounts = {};
        for (const r of g.reasons) reasonCounts[r] = (reasonCounts[r] || 0) + 1;
        const base = { targetType: g._id.targetType, targetId: id, count: g.count, reasons: reasonCounts, comments: g.comments.filter(Boolean).slice(0, 5), lastAt: g.lastAt };
        if (g._id.targetType === 'listing') {
          const l = listingMap.get(id);
          return { ...base, exists: !!l, title: l?.title, hidden: !!l?.hidden, ownerId: l?.owner?.toString(), ownerName: l?.ownerName, ownerBanned: !!ownerMap.get(l?.owner?.toString())?.isBanned };
        }
        const u = userMap.get(id);
        return { ...base, exists: !!u, title: u?.name, ownerId: id, ownerName: u?.name, ownerBanned: !!u?.isBanned };
      })
    );
  })
);

// Թաքցված հայտարարություններ և արգելափակված օգտատերեր (վերականգնելու համար)
app.get(
  '/api/admin/moderated',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const [hiddenListings, bannedUsers] = await Promise.all([
      Listing.find({ hidden: true }).select('title owner ownerName hiddenAt').sort({ hiddenAt: -1 }).limit(100).lean(),
      User.find({ isBanned: true }).select('name email bannedAt banReason').sort({ bannedAt: -1 }).limit(100).lean(),
    ]);
    res.json({ hiddenListings, bannedUsers });
  })
);

// updateOne՝ save()-ի փոխարեն, որ հին տվյալների (օր.՝ հին սահմաններից մեծ գին) վալիդացիան չխանգարի մոդերացիային
async function adminListing(req, res) {
  const listing = mongoose.isValidObjectId(req.params.id) ? await Listing.findById(req.params.id).select('_id owner').lean() : null;
  if (!listing) res.status(404).json({ error: req.t('listingNotFound') });
  return listing;
}

app.post(
  '/api/admin/listings/:id/hide',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const listing = await adminListing(req, res);
    if (!listing) return;
    await Listing.updateOne({ _id: listing._id }, { $set: { hidden: true, hiddenAt: new Date(), hiddenBy: req.user.id } });
    await closeReports({ targetType: 'listing', targetId: listing._id }, 'resolved', req.user.id);
    res.json({ ok: true });
  })
);

app.post(
  '/api/admin/listings/:id/restore',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const listing = await adminListing(req, res);
    if (!listing) return;
    await Listing.updateOne({ _id: listing._id }, { $set: { hidden: false }, $unset: { hiddenAt: 1, hiddenBy: 1 } });
    await closeReports({ targetType: 'listing', targetId: listing._id }, 'resolved', req.user.id);
    res.json({ ok: true });
  })
);

async function adminUser(req, res) {
  const user = mongoose.isValidObjectId(req.params.id) ? await User.findById(req.params.id).select('_id isAdmin').lean() : null;
  if (!user) res.status(404).json({ error: req.t('userNotFound') });
  return user;
}

app.post(
  '/api/admin/users/:id/ban',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const user = await adminUser(req, res);
    if (!user) return;
    if (user.isAdmin || user._id.toString() === req.user.id)
      return res.status(400).json({ error: req.t('cannotBanAdmin') });
    const banReason = str(req.body.reason).slice(0, LIMITS.banReason);
    await User.updateOne({ _id: user._id }, { $set: { isBanned: true, bannedAt: new Date(), ...(banReason && { banReason }) } });
    // նրա բոլոր հայտարարությունները անհետանում են հանրային էջերից
    await Listing.updateMany({ owner: user._id }, { ownerBanned: true });
    const listingIds = await Listing.find({ owner: user._id }).distinct('_id');
    await closeReports({ $or: [{ targetType: 'user', targetId: user._id }, { targetType: 'listing', targetId: { $in: listingIds } }] }, 'resolved', req.user.id);
    res.json({ ok: true });
  })
);

app.post(
  '/api/admin/users/:id/unban',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const user = await adminUser(req, res);
    if (!user) return;
    await User.updateOne({ _id: user._id }, { $set: { isBanned: false }, $unset: { bannedAt: 1, banReason: 1 } });
    // մոդերատորի առանձին թաքցրած հայտարարությունները (hidden) թաքցված են մնում
    await Listing.updateMany({ owner: user._id }, { ownerBanned: false });
    await closeReports({ targetType: 'user', targetId: user._id }, 'resolved', req.user.id);
    res.json({ ok: true });
  })
);

app.post(
  '/api/admin/reports/dismiss',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const { targetType, targetId } = req.body;
    if (!REPORT_TARGETS.includes(targetType) || !mongoose.isValidObjectId(targetId))
      return res.status(400).json({ error: req.t('invalidData') });
    await closeReports({ targetType, targetId }, 'dismissed', req.user.id);
    res.json({ ok: true });
  })
);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// ---------- React frontend (production build) ----------
const distPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(distPath));
app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(distPath, 'index.html')));

// ---------- սխալների մշակում ----------
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: req.t('invalidAvatar') });
  // Mongoose-ի սխեմայի սխալ (մի սահման, որը վերևում բաց ենք թողել)՝ 400, ոչ թե 500
  if (err.name === 'ValidationError') return res.status(400).json({ error: req.t('invalidData') });
  console.error(err);
  res.status(500).json({ error: req.t('serverError') });
});

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI-ն նշված չէ։ Ստեղծեք .env ֆայլ (տես .env.example)');
  process.exit(1);
}
if (!JWT_SECRET) {
  console.error('JWT_SECRET-ը նշված չէ։ Ավելացրեք այն .env ֆայլում (տես .env.example)');
  process.exit(1);
}

// Հին տվյալների թարմացում. որոնման բանալի, մարզ, կարգավիճակ, ժամկետ
async function migrate() {
  const listings = await Listing.collection
    .find({ $or: [{ searchKey: { $exists: false } }, { status: { $exists: false } }, { expiresAt: { $exists: false } }, { region: { $exists: false } }] })
    .toArray();
  for (const l of listings) {
    const set = { searchKey: searchKeyFor(l) };
    if (!l.status) set.status = 'active';
    if (!l.expiresAt) set.expiresAt = listingExpiry(); // հիններին տալիս ենք նոր 30 օր
    const region = l.region || guessRegion(l.city);
    if (region) set.region = region;
    await Listing.collection.updateOne({ _id: l._id }, { $set: set });
  }
  const users = await User.collection.find({ region: { $exists: false }, city: { $exists: true } }).toArray();
  let usersUpdated = 0;
  for (const u of users) {
    const region = guessRegion(u.city);
    if (region) {
      await User.collection.updateOne({ _id: u._id }, { $set: { region } });
      usersUpdated++;
    }
  }
  if (listings.length || usersUpdated)
    console.log(`Migration: ${listings.length} listings, ${usersUpdated} users updated`);

  // Մոդերացիայի դաշտեր. եղած տվյալներին տալիս ենք լռելյայն արժեքներ (ոչինչ չի ջնջվում)
  const moderation = await Promise.all([
    Listing.collection.updateMany({ hidden: { $exists: false } }, { $set: { hidden: false } }),
    Listing.collection.updateMany({ ownerBanned: { $exists: false } }, { $set: { ownerBanned: false } }),
    User.collection.updateMany({ isBanned: { $exists: false } }, { $set: { isBanned: false } }),
    User.collection.updateMany({ isAdmin: { $exists: false } }, { $set: { isAdmin: false } }),
  ]);
  const changed = moderation.map((r) => r.modifiedCount);
  if (changed.some(Boolean))
    console.log(`Migration (moderation): listings hidden=${changed[0]}, ownerBanned=${changed[1]}; users isBanned=${changed[2]}, isAdmin=${changed[3]}`);
}

// Index-ները համապատասխանեցնում ենք սխեմաներին. ջնջվում են սխեմայում չեղածները
// (օր.՝ հին { status, expiresAt, createdAt }), ստեղծվում են նորերը
async function syncIndexes() {
  const started = Date.now();
  await Listing.syncIndexes();
  await Comment.syncIndexes();
  await User.syncIndexes();
  await Report.syncIndexes();
  console.log(`syncIndexes finished in ${Date.now() - started} ms`);
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(migrate)
  .then(syncIndexes)
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
