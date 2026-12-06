const express = require('express');
const mongoose = require('mongoose');
const { User, Listing, Report, LIMITS, REPORT_TARGETS, REPORT_REASONS } = require('../models');
const { wrap, envInt, DAY_MS } = require('../utils/common');
const { str } = require('../utils/validation');
const { auth } = require('../middleware/auth');

const MAX_REPORTS_PER_DAY = envInt('MAX_REPORTS_PER_DAY', 10);

const router = express.Router();

// ---------- Բողոքներ ----------
router.post(
  '/reports',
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

module.exports = router;
