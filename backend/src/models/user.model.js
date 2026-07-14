// backend/src/models/user.model.js

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  firstName: {
    type: String,
    required: true
  },
  lastName: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['admin', 'store_owner', 'customer'],
    default: 'customer'
  },
  phone: {
    type: String,
    default: ''
  },
  address: {
    type: String,
    default: ''
  },
  city: {
    type: String,
    default: ''
  },
  province: {
    type: String,
    default: ''
  },
  zipCode: {
    type: String,
    default: ''
  },
  isActive: {
    type: Boolean,
    default: true
  },
  storeName: {
    type: String,
    default: ''
  },
  storeDescription: {
    type: String,
    default: ''
  },
  // ✅ Reset password fields
  resetPasswordToken: {
    type: String,
    default: null
  },
  resetPasswordExpires: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// ✅ Pre-save hook to hash password
userSchema.pre('save', async function(next) {
  // Only hash if password is modified and not already hashed
  if (!this.isModified('password')) return next();
  
  // Check if password is already hashed (starts with $2)
  if (this.password.startsWith('$2')) {
    return next();
  }
  
  try {
    console.log('🔐 Hashing password for:', this.email);
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    console.log('✅ Password hashed successfully');
    next();
  } catch (error) {
    console.error('❌ Error hashing password:', error);
    next(error);
  }
});

// ✅ Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    console.log('🔐 Comparing password...');
    console.log('🔐 Candidate password:', candidatePassword);
    console.log('🔐 Stored hash (first 20 chars):', this.password.substring(0, 20) + '...');
    
    const isMatch = await bcrypt.compare(candidatePassword, this.password);
    console.log('🔐 Password match result:', isMatch);
    return isMatch;
  } catch (error) {
    console.error('❌ Error comparing password:', error);
    return false;
  }
};

// ✅ Method to generate password reset token
userSchema.methods.generatePasswordResetToken = function() {
  const crypto = require('crypto');
  const token = crypto.randomBytes(32).toString('hex');
  
  this.resetPasswordToken = token;
  this.resetPasswordExpires = Date.now() + 3600000; // 1 hour
  
  return token;
};

// ✅ Method to check if reset token is expired
userSchema.methods.isResetTokenExpired = function() {
  if (!this.resetPasswordExpires) return true;
  return this.resetPasswordExpires < Date.now();
};

// ✅ Method to clear reset token
userSchema.methods.clearResetToken = function() {
  this.resetPasswordToken = null;
  this.resetPasswordExpires = null;
};

module.exports = mongoose.model('User', userSchema);