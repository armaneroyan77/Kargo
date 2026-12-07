const express = require('express');
const mongoose = require('mongoose');
const { User, Listing, Comment } = require('../models');
const { wrap, visibleFilter } = require('../utils/common');
const { validateProfile } = require('../utils/validation');
const { signToken, publicUser, profileView } = require('../utils/users');
const { auth, viewerOf } = require('../middleware/auth');

const router = express.Router();

// ---------- Պրոֆիլ ----------
router.get(
  '/me',
  auth,
  wrap(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ error: req.t('sessionExpired') });
    res.json(publicUser(user));
  })
);

router.put(
  '/me',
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

router.get(
  '/users/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t('userNotFound') });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: req.t('userNotFound') });
    // արգելափակված օգտատիրոջ պրոֆիլը տեսնում է միայն admin-ը
    if (user.isBanned && !(await viewerOf(req))?.isAdmin) return res.status(404).json({ error: req.t('userNotFound') });
    // առանց հեռախոսի (scraping-ի դեմ)
    const listings = await Listing.find({ owner: user._id, ...visibleFilter() })
      .select('-phone')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ user: profileView(user), listings });
  })
);

module.exports = router;
