const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { sendMail } = require('../mailer');
const { wrap } = require('../utils/common');
const { str, EMAIL_RE, MAX_EMAIL_LENGTH, passwordError, validateProfile } = require('../utils/validation');
const { signToken, publicUser } = require('../utils/users');
const { bannedMessage } = require('../middleware/auth');

// հղումը, որը դրվում է գաղտնաբառի վերականգնման նամակում
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const router = express.Router();

// ---------- Auth ----------
router.post(
  '/register',
  wrap(async (req, res) => {
    const email = str(req.body.email).toLowerCase();
    const { password } = req.body;
    if (!str(req.body.name) || !email || typeof password !== 'string' || !password)
      return res.status(400).json({ error: req.t('fillAllFields') });
    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_RE.test(email)) return res.status(400).json({ error: req.t('invalidEmail') });
    const passwordErr = passwordError(password);
    if (passwordErr) return res.status(400).json({ error: req.t(passwordErr) });
    const { data, error } = validateProfile({
      name: req.body.name,
      phone: req.body.phone,
      region: req.body.region,
      city: req.body.city,
    });
    if (error) return res.status(400).json({ error: req.t(error) });
    if (await User.exists({ email })) return res.status(409).json({ error: req.t('emailTaken') });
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

router.post(
  '/login',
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
router.post(
  '/forgot-password',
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

router.post(
  '/reset-password',
  wrap(async (req, res) => {
    const token = String(req.body.token || '');
    const { password } = req.body;
    const passwordErr = passwordError(password);
    if (passwordErr) return res.status(400).json({ error: req.t(passwordErr) });
    const user = token ? await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } }) : null;
    if (!user) return res.status(400).json({ error: req.t('resetInvalid') });
    if (user.isBanned) return res.status(403).json({ error: bannedMessage(req), banned: true });
    user.passwordHash = await bcrypt.hash(password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

module.exports = router;
