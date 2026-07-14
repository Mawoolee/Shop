// backend/src/models/chat.model.js
const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  // Store ID
  storeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Store',
    required: true
  },
  // Customer ID
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Customer info (denormalized)
  customerName: {
    type: String,
    required: true
  },
  customerEmail: {
    type: String,
    required: true
  },
  // Optional order reference
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  // Last message preview
  lastMessage: {
    type: String,
    default: ''
  },
  lastMessageTime: {
    type: Date,
    default: Date.now
  },
  // Unread count for store owner
  unreadCount: {
    type: Number,
    default: 0
  },
  // Chat status
  isActive: {
    type: Boolean,
    default: true
  },
  // When chat was closed
  closedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// ✅ Indexes for faster queries
chatSchema.index({ storeId: 1, updatedAt: -1 });
chatSchema.index({ customerId: 1, storeId: 1 });
chatSchema.index({ storeId: 1, isActive: 1 });

module.exports = mongoose.model('Chat', chatSchema);