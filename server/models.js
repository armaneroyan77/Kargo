const mongoose = require('mongoose');
const { REGIONS, searchKeyFor } = require('./search');

const CATEGORIES = ['labor', 'pets', 'driver', 'moving', 'other'];
const TYPES = ['need', 'offer'];
const CONTACT_METHODS = ['whatsapp', 'viber', 'telegram'];
const STATUSES = ['active', 'closed'];
const LISTING_DAYS = 30; // այսքան օր հետո հայտարարությունը ինքնաշխատ անջատվում է
const listingExpiry = () => new Date(Date.now() + LISTING_DAYS * 24 * 60 * 60 * 1000);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, trim: true, maxlength: 30 },
    region: { type: String, enum: REGIONS },
    city: { type: String, trim: true, maxlength: 80 },
    avatar: { type: String }, // փոքրացված նկար՝ data URL (jpeg)
    bio: { type: String, trim: true, maxlength: 500 },
    skills: [{ type: String, enum: CATEGORIES }],
    contactMethods: [{ type: String, enum: CONTACT_METHODS }],
    // գաղտնաբառի վերականգնում. պահում ենք միայն token-ի hash-ը
    resetTokenHash: { type: String, index: true },
    resetTokenExpires: { type: Date },
  },
  { timestamps: true }
);

const listingSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerName: { type: String, required: true },
    type: { type: String, enum: TYPES, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000 },
    price: { type: Number, min: 0 },
    region: { type: String, enum: REGIONS },
    city: { type: String, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    status: { type: String, enum: STATUSES, default: 'active' },
    expiresAt: { type: Date, default: listingExpiry },
    // որոնման համար՝ վերնագիր + նկարագրություն + բնակավայր, տառադարձված (տես search.js)
    searchKey: { type: String, select: false },
  },
  { timestamps: true }
);
listingSchema.index({ status: 1, expiresAt: 1, createdAt: -1 });
listingSchema.index({ owner: 1, createdAt: -1 });
listingSchema.pre('validate', function () {
  this.searchKey = searchKeyFor(this);
});

const commentSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

module.exports = {
  CATEGORIES,
  TYPES,
  CONTACT_METHODS,
  REGIONS,
  STATUSES,
  LISTING_DAYS,
  listingExpiry,
  User: mongoose.model('User', userSchema),
  Listing: mongoose.model('Listing', listingSchema),
  Comment: mongoose.model('Comment', commentSchema),
};
