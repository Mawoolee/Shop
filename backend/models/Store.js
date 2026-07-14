// backend/models/Store.js

const mongoose = require('mongoose');

const storeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  address: {
    type: String,
    required: true
  },
  city: {
    type: String,
    required: true
  },
  province: {
    type: String,
    required: true
  },
  logo: {
    type: String,
    default: ''
  },
  banner: {
    type: String,
    default: ''
  },
  latitude: {
    type: Number,
    default: 14.5995
  },
  longitude: {
    type: Number,
    default: 120.9842
  },
  // ✅ Associate store with owner
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true // ✅ One store per user
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isApproved: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// ✅ Index for faster queries
storeSchema.index({ ownerId: 1 });
storeSchema.index({ isApproved: 1, isActive: 1 });

module.exports = mongoose.model('Store', storeSchema);