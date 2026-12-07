const express = require('express');
const mongoose = require('mongoose');
const { User, Listing, Report, LIMITS, REPORT_TARGETS } = require('../models');
const { wrap } = require('../utils/common');
const { str } = require('../utils/validation');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();

// ---------- Admin (մոդերացիա) ----------
// բաց բողոքները փակում ենք՝ նշելով ով և երբ
const closeReports = (filter, status, adminId) =>
  Report.updateMany({ ...filter, status: 'open' }, { status, resolvedBy: adminId, resolvedAt: new Date() });

// Բաց բողոքներ՝ խմբավորված ըստ թիրախի, նորերը վերևում
router.get(
  '/admin/reports',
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
      Listing.find({ _id: { $in: ids('listing') } })
        .select('title owner ownerName hidden ownerBanned')
        .lean(),
      User.find({ _id: { $in: ids('user') } })
        .select('name isBanned')
        .lean(),
    ]);
    // listing-ների տերերի արգելափակման վիճակը
    const owners = await User.find({ _id: { $in: listings.map((l) => l.owner) } })
      .select('isBanned')
      .lean();
    const byId = (list) => new Map(list.map((x) => [x._id.toString(), x]));
    const listingMap = byId(listings);
    const userMap = byId(users);
    const ownerMap = byId(owners);

    res.json(
      groups.map((g) => {
        const id = g._id.targetId.toString();
        const reasonCounts = {};
        for (const r of g.reasons) reasonCounts[r] = (reasonCounts[r] || 0) + 1;
        const base = {
          targetType: g._id.targetType,
          targetId: id,
          count: g.count,
          reasons: reasonCounts,
          comments: g.comments.filter(Boolean).slice(0, 5),
          lastAt: g.lastAt,
        };
        if (g._id.targetType === 'listing') {
          const l = listingMap.get(id);
          return {
            ...base,
            exists: !!l,
            title: l?.title,
            hidden: !!l?.hidden,
            ownerId: l?.owner?.toString(),
            ownerName: l?.ownerName,
            ownerBanned: !!ownerMap.get(l?.owner?.toString())?.isBanned,
          };
        }
        const u = userMap.get(id);
        return { ...base, exists: !!u, title: u?.name, ownerId: id, ownerName: u?.name, ownerBanned: !!u?.isBanned };
      })
    );
  })
);

// Թաքցված հայտարարություններ և արգելափակված օգտատերեր (վերականգնելու համար)
router.get(
  '/admin/moderated',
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
  const listing = mongoose.isValidObjectId(req.params.id)
    ? await Listing.findById(req.params.id).select('_id owner').lean()
    : null;
  if (!listing) res.status(404).json({ error: req.t('listingNotFound') });
  return listing;
}

router.post(
  '/admin/listings/:id/hide',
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

router.post(
  '/admin/listings/:id/restore',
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

router.post(
  '/admin/users/:id/ban',
  auth,
  adminOnly,
  wrap(async (req, res) => {
    const user = await adminUser(req, res);
    if (!user) return;
    if (user.isAdmin || user._id.toString() === req.user.id) return res.status(400).json({ error: req.t('cannotBanAdmin') });
    const banReason = str(req.body.reason).slice(0, LIMITS.banReason);
    await User.updateOne({ _id: user._id }, { $set: { isBanned: true, bannedAt: new Date(), ...(banReason && { banReason }) } });
    // նրա բոլոր հայտարարությունները անհետանում են հանրային էջերից
    await Listing.updateMany({ owner: user._id }, { ownerBanned: true });
    const listingIds = await Listing.find({ owner: user._id }).distinct('_id');
    await closeReports(
      {
        $or: [
          { targetType: 'user', targetId: user._id },
          { targetType: 'listing', targetId: { $in: listingIds } },
        ],
      },
      'resolved',
      req.user.id
    );
    res.json({ ok: true });
  })
);

router.post(
  '/admin/users/:id/unban',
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

router.post(
  '/admin/reports/dismiss',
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

module.exports = router;
