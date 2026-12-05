const mongoose = require('mongoose');

const CATEGORIES = ['labor', 'pets', 'driver', 'moving', 'other'];
const TYPES = ['need', 'offer'];
const CONTACT_METHODS = ['whatsapp', 'viber', 'telegram'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, trim: true, maxlength: 30 },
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
    city: { type: String, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
  },
  { timestamps: true }
);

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
  User: mongoose.model('User', userSchema),
  Listing: mongoose.model('Listing', listingSchema),
  Comment: mongoose.model('Comment', commentSchema),
};
