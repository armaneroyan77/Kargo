const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET;
// արգելափակված օգտատիրոջ հաղորդագրության մեջ (email կամ հեռախոս)
const SUPPORT_CONTACT = (process.env.SUPPORT_CONTACT || '').trim();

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

module.exports = { tokenPayload, bannedMessage, auth, adminOnly, viewerOf };
