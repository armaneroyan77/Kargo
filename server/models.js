const mongoose = require('mongoose');
const { REGIONS, searchKeyFor } = require('./search');

const CATEGORIES = ['labor', 'pets', 'driver', 'moving', 'other'];
const TYPES = ['need', 'offer'];
const CONTACT_METHODS = ['whatsapp', 'viber', 'telegram'];
const STATUSES = ['active', 'closed'];
// գնի տեսակը. fixed՝ ճշգրիտ գին, from՝ «սկսած», negotiable՝ պայմանագրային, free՝ անվճար
const PRICE_TYPES = ['fixed', 'from', 'negotiable', 'free'];
// գնի միավորը. job՝ ամբողջ աշխատանքի համար, hour/day/month՝ ժամավճար, օրավճար, ամսավճար
const PRICE_UNITS = ['job', 'hour', 'day', 'month'];
// բողոքներ (reports)
const REPORT_TARGETS = ['listing', 'user'];
const REPORT_REASONS = ['spam', 'scam', 'fake', 'inappropriate', 'other'];
const REPORT_STATUSES = ['open', 'resolved', 'dismissed'];
const LISTING_DAYS = 30; // այսքան օր հետո հայտարարությունը ինքնաշխատ անջատվում է
const listingExpiry = () => new Date(Date.now() + LISTING_DAYS * 24 * 60 * 60 * 1000);
// Դաշտերի սահմանները. օգտագործվում են և՛ սխեմաներում, և՛ index.js-ի ստուգումներում
const LIMITS = {
  name: 60,
  city: 80,
  bio: 500,
  titleMin: 3,
  title: 120,
  description: 2000,
  comment: 1000,
  reportComment: 500,
  banReason: 500,
  price: 10_000_000, // ֏
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: LIMITS.name },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, trim: true, maxlength: 30 },
    region: { type: String, enum: REGIONS },
    city: { type: String, trim: true, maxlength: LIMITS.city },
    avatar: { type: String }, // փոքրացված նկար՝ data URL (jpeg)
    bio: { type: String, trim: true, maxlength: LIMITS.bio },
    skills: [{ type: String, enum: CATEGORIES }],
    contactMethods: [{ type: String, enum: CONTACT_METHODS }],
    // գաղտնաբառի վերականգնում. պահում ենք միայն token-ի hash-ը
    // sparse՝ index-ում են միայն այն օգտատերերը, որոնք ունեն token (մնացածի մոտ դաշտը չկա)
    resetTokenHash: { type: String, index: { sparse: true } },
    resetTokenExpires: { type: Date },
    // մոդերացիա
    isAdmin: { type: Boolean, default: false },
    isBanned: { type: Boolean, default: false },
    bannedAt: { type: Date },
    banReason: { type: String, trim: true, maxlength: LIMITS.banReason },
  },
  { timestamps: true }
);

const listingSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerName: { type: String, required: true },
    type: { type: String, enum: TYPES, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, maxlength: LIMITS.title },
    description: { type: String, trim: true, maxlength: LIMITS.description },
    // price-ը և priceUnit-ը կան միայն fixed/from տեսակների համար
    priceType: { type: String, enum: PRICE_TYPES, default: 'negotiable' },
    price: { type: Number, min: 0, max: LIMITS.price },
    priceUnit: { type: String, enum: PRICE_UNITS },
    region: { type: String, enum: REGIONS },
    city: { type: String, trim: true, maxlength: LIMITS.city },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    status: { type: String, enum: STATUSES, default: 'active' },
    // մոդերացիա. hidden՝ մոդերատորը թաքցրել է, ownerBanned՝ տերը արգելափակված է։
    // Առանձին դաշտեր են, որ status-ը (տիրոջ «փակված») չկորչի, իսկ unban-ը չբացի մոդերատորի թաքցրածը
    hidden: { type: Boolean, default: false },
    hiddenAt: { type: Date },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    ownerBanned: { type: Boolean, default: false },
    expiresAt: { type: Date, default: listingExpiry },
    // որոնման համար՝ վերնագիր + նկարագրություն + բնակավայր, տառադարձված (տես search.js)
    searchKey: { type: String, select: false },
  },
  { timestamps: true }
);
// ESR կանոն (Equality → Sort → Range). սկզբում հավասարության դաշտերը (status, hidden, ownerBanned),
// հետո դասավորման դաշտը (createdAt), վերջում միջակայքի պայմանը (expiresAt > now)։
// Այդպես MongoDB-ն արդյունքները կարդում է արդեն դասավորված՝ առանց հիշողության մեջ sort անելու
listingSchema.index({ status: 1, hidden: 1, ownerBanned: 1, createdAt: -1, expiresAt: 1 });
listingSchema.index({ owner: 1, createdAt: -1 });
listingSchema.pre('validate', function () {
  this.searchKey = searchKeyFor(this);
});

const commentSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: LIMITS.comment },
  },
  { timestamps: true }
);
// անունը փոխելիս Comment.updateMany({ author })-ի համար
commentSchema.index({ author: 1 });

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: REPORT_TARGETS, required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    comment: { type: String, trim: true, maxlength: LIMITS.reportComment },
    status: { type: String, enum: REPORT_STATUSES, default: 'open' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);
// մեկ օգտատերը նույն թիրախի մասին կարող է բողոքել միայն մեկ անգամ
reportSchema.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true });
reportSchema.index({ status: 1, createdAt: -1 }); // admin էջ
reportSchema.index({ targetType: 1, targetId: 1, status: 1 }); // բողոքների փակում ըստ թիրախի
reportSchema.index({ reporter: 1, createdAt: -1 }); // օրական սահմանաչափ

module.exports = {
  CATEGORIES,
  TYPES,
  CONTACT_METHODS,
  REGIONS,
  STATUSES,
  PRICE_TYPES,
  PRICE_UNITS,
  LISTING_DAYS,
  LIMITS,
  REPORT_TARGETS,
  REPORT_REASONS,
  listingExpiry,
  User: mongoose.model('User', userSchema),
  Listing: mongoose.model('Listing', listingSchema),
  Comment: mongoose.model('Comment', commentSchema),
  Report: mongoose.model('Report', reportSchema),
};
