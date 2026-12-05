const mongoose = require('mongoose');

const CATEGORIES = ['labor', 'pets', 'driver', 'moving', 'other'];
const TYPES = ['need', 'offer'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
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
  User: mongoose.model('User', userSchema),
  Listing: mongoose.model('Listing', listingSchema),
  Comment: mongoose.model('Comment', commentSchema),
};
