require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Listing, Comment, CATEGORIES, TYPES } = require('./models');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const app = express();
app.use(express.json());

// ---------- օգնական ֆունկցիաներ ----------
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), name: user.name }, JWT_SECRET, { expiresIn: '7d' });
const publicUser = (user) => ({ id: user._id.toString(), name: user.name, email: user.email });

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Խնդրում ենք մուտք գործել' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Սեսիան ավարտվել է, մուտք գործեք նորից' });
  }
}

function validateListing(body) {
  const data = {
    type: body.type,
    category: body.category,
    title: (body.title || '').trim(),
    description: (body.description || '').trim(),
    city: (body.city || '').trim(),
    phone: (body.phone || '').trim(),
    price: body.price === '' || body.price == null ? undefined : Number(body.price),
  };
  if (!TYPES.includes(data.type)) return { error: 'Ընտրեք հայտարարության տեսակը' };
  if (!CATEGORIES.includes(data.category)) return { error: 'Ընտրեք կատեգորիան' };
  if (data.title.length < 3) return { error: 'Վերնագիրը պետք է լինի առնվազն 3 նիշ' };
  if (!data.phone) return { error: 'Նշեք հեռախոսահամարը' };
  if (data.price !== undefined && (Number.isNaN(data.price) || data.price < 0))
    return { error: 'Գինը սխալ է' };
  return { data };
}

// ---------- Auth ----------
app.post(
  '/api/register',
  wrap(async (req, res) => {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    if (!name || !email || password.length < 6)
      return res.status(400).json({ error: 'Լրացրեք բոլոր դաշտերը (գաղտնաբառը՝ առնվազն 6 նիշ)' });
    if (await User.findOne({ email }))
      return res.status(409).json({ error: 'Այս email-ով օգտատեր արդեն կա' });
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

app.post(
  '/api/login',
  wrap(async (req, res) => {
    const email = (req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(req.body.password || '', user.passwordHash)))
      return res.status(401).json({ error: 'Սխալ email կամ գաղտնաբառ' });
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// ---------- Հայտարարություններ ----------
app.get(
  '/api/listings',
  wrap(async (req, res) => {
    const { q, type, category, city } = req.query;
    const filter = {};
    if (TYPES.includes(type)) filter.type = type;
    if (CATEGORIES.includes(category)) filter.category = category;
    if (city) filter.city = new RegExp(escapeRegex(String(city)), 'i');
    if (q) {
      const re = new RegExp(escapeRegex(String(q)), 'i');
      filter.$or = [{ title: re }, { description: re }];
    }
    const listings = await Listing.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json(listings);
  })
);

app.get(
  '/api/my/listings',
  auth,
  wrap(async (req, res) => {
    res.json(await Listing.find({ owner: req.user.id }).sort({ createdAt: -1 }));
  })
);

app.get(
  '/api/listings/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ error: 'Հայտարարությունը չի գտնվել' });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Հայտարարությունը չի գտնվել' });
    const comments = await Comment.find({ listing: listing._id }).sort({ createdAt: 1 });
    res.json({ listing, comments });
  })
);

app.post(
  '/api/listings',
  auth,
  wrap(async (req, res) => {
    const { data, error } = validateListing(req.body);
    if (error) return res.status(400).json({ error });
    const listing = await Listing.create({ ...data, owner: req.user.id, ownerName: req.user.name });
    res.status(201).json(listing);
  })
);

async function findOwned(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: 'Հայտարարությունը չի գտնվել' });
    return null;
  }
  const listing = await Listing.findById(req.params.id);
  if (!listing) {
    res.status(404).json({ error: 'Հայտարարությունը չի գտնվել' });
    return null;
  }
  if (listing.owner.toString() !== req.user.id) {
    res.status(403).json({ error: 'Դուք կարող եք փոփոխել միայն ձեր հայտարարությունները' });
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
    if (error) return res.status(400).json({ error });
    Object.assign(listing, data);
    if (data.price === undefined) listing.price = undefined;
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
    const body = (req.body.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Մեկնաբանությունը դատարկ է' });
    if (!mongoose.isValidObjectId(req.params.id) || !(await Listing.exists({ _id: req.params.id })))
      return res.status(404).json({ error: 'Հայտարարությունը չի գտնվել' });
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
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Չի գտնվել' });
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ error: 'Չի գտնվել' });
    if (comment.author.toString() !== req.user.id)
      return res.status(403).json({ error: 'Կարող եք ջնջել միայն ձեր մեկնաբանությունները' });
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
  console.error(err);
  res.status(500).json({ error: 'Սերվերի սխալ' });
});

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI-ն նշված չէ։ Ստեղծեք .env ֆայլ (տես .env.example)');
  process.exit(1);
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
