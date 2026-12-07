const express = require('express');
const { rateLimit } = require('express-rate-limit');
const mongoose = require('mongoose');
const { User, Listing, Comment, CATEGORIES, TYPES, REGIONS, LIMITS, listingExpiry } = require('../models');
const { searchFilter } = require('../search');
const { wrap, envInt, DAY_MS, visibleFilter, isModerated } = require('../utils/common');
const { str, validateListing } = require('../utils/validation');
const { auth, viewerOf } = require('../middleware/auth');

const MAX_LISTINGS_PER_DAY = envInt('MAX_LISTINGS_PER_DAY', 3);
const PAGE_SIZE = 20;
const LIST_DESCRIPTION_LENGTH = 200;
// կրճատում է տեքստը (Array.from՝ որ emoji-ն մեջտեղից չկտրվի)
const shorten = (text, max) => {
  if (!text || text.length <= max) return text;
  return Array.from(text).slice(0, max).join('');
};

// հեռախոսահամարը (scraping-ի դեմ). մեկ օգտատիրոջից ժամում առավելագույնը այսքան հարցում
const PHONE_LIMIT_PER_HOUR = 30;
const phoneLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: PHONE_LIMIT_PER_HOUR,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // auth-ից հետո է, ուստի հաշվում ենք ըստ օգտատիրոջ, ոչ թե IP-ի
  keyGenerator: (req) => req.user.id,
  handler: (req, res, next, options) => res.status(options.statusCode).json({ error: req.t('tooManyRequests') }),
});

const router = express.Router();

// ---------- Հայտարարություններ ----------
router.get(
  '/listings',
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
      // հեռախոսը հանրային ցուցակում չկա (scraping-ի դեմ). այն տրվում է միայն /api/listings/:id/phone-ով
      Listing.find(filter)
        .select('-phone')
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE + 1)
        .lean(),
      page === 1 ? Listing.countDocuments(filter) : null,
    ]);
    const hasMore = found.length > PAGE_SIZE;
    // ցուցակում ամբողջ նկարագրությունը պետք չէ (քարտը ցույց է տալիս 2 տող), ամբողջը՝ /api/listings/:id-ում
    const items = found.slice(0, PAGE_SIZE).map((l) => ({ ...l, description: shorten(l.description, LIST_DESCRIPTION_LENGTH) }));
    res.json({ items, total, page, hasMore });
  })
);

router.get(
  '/my/listings',
  auth,
  wrap(async (req, res) => {
    res.json(await Listing.find({ owner: req.user.id }).sort({ createdAt: -1 }).limit(100).lean());
  })
);

router.get(
  '/listings/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t('listingNotFound') });
    // առանց հեռախոսի (տես /api/listings/:id/phone)
    const listing = await Listing.findById(req.params.id).select('-phone');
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

// Հեռախոսահամար՝ միայն մուտք գործածների համար։ Տերը և admin-ը՝ միշտ,
// մյուսները՝ միայն երևացող (ոչ թաքցված, ակտիվ, չժամկետանց) հայտարարության համար
router.get(
  '/listings/:id/phone',
  auth,
  phoneLimiter,
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t('listingNotFound') });
    const listing = await Listing.findById(req.params.id).select('owner phone status expiresAt hidden ownerBanned').lean();
    if (!listing) return res.status(404).json({ error: req.t('listingNotFound') });
    if (!(req.user.isAdmin || req.user.id === listing.owner.toString())) {
      // նույնը, ինչ մանրամասն էջում. թաքցվածը՝ 404
      if (isModerated(listing)) return res.status(404).json({ error: req.t('listingNotFound') });
      if (listing.status !== 'active' || listing.expiresAt <= new Date())
        return res.status(403).json({ error: req.t('phoneUnavailable') });
    }
    res.json({ phone: listing.phone });
  })
);

router.post(
  '/listings',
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

router.put(
  '/listings/:id',
  auth,
  wrap(async (req, res) => {
    const listing = await findOwned(req, res);
    if (!listing) return;
    const { data, error } = validateListing(req.body);
    if (error) return res.status(400).json({ error: req.t(error) });
    Object.assign(listing, data);
    // պայմանագրային/անվճար. գինը և միավորը հանում ենք փաստաթղթից ($unset)
    if (data.price === undefined) listing.price = undefined;
    if (data.priceUnit === undefined) listing.priceUnit = undefined;
    await listing.save();
    res.json(listing);
  })
);

// Կարգավիճակ. close — «Գտնված է / փակված», activate — նորից ակտիվ ևս 30 օրով
router.patch(
  '/listings/:id/status',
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

router.delete(
  '/listings/:id',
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
router.post(
  '/listings/:id/comments',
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

router.delete(
  '/comments/:id',
  auth,
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t('notFound') });
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ error: req.t('notFound') });
    // ջնջել կարող է մեկնաբանության հեղինակը կամ հայտարարության տերը
    if (comment.author.toString() !== req.user.id) {
      const listing = await Listing.findById(comment.listing).select('owner');
      if (!listing || listing.owner.toString() !== req.user.id) return res.status(403).json({ error: req.t('notYourComment') });
    }
    await comment.deleteOne();
    res.json({ ok: true });
  })
);

module.exports = router;
