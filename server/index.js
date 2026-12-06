require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Listing, Comment, CATEGORIES, TYPES, CONTACT_METHODS, REGIONS, LIMITS, listingExpiry } = require('./models');
const { searchFilter, searchKeyFor, guessRegion } = require('./search');
const { sendMail } = require('./mailer');
const { i18n } = require('./messages');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
// հղումը, որը դրվում է գաղտնաբառի վերականգնման նամակում
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');

const app = express();
app.use(i18n);
app.use(express.json({ limit: '1mb' })); // avatar-ի համար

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
const visibleFilter = () => ({ status: 'active', expiresAt: { $gt: new Date() } });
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

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: req.t('loginRequired') });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: req.t('sessionExpired') });
  }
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
    // փակված կամ ժամկետանց հայտարարությանը մեկնաբանել չի կարելի
    if (listing.status !== 'active' || listing.expiresAt <= new Date())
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
}

// Index-ները համապատասխանեցնում ենք սխեմաներին. ջնջվում են սխեմայում չեղածները
// (օր.՝ հին { status, expiresAt, createdAt }), ստեղծվում են նորերը
async function syncIndexes() {
  const started = Date.now();
  await Listing.syncIndexes();
  await Comment.syncIndexes();
  await User.syncIndexes();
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
