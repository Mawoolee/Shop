// backend/src/models/message.model.js
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  // Chat this message belongs to
  chatId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chat',
    required: true
  },
  // Sender: 'customer' or 'store_owner'
  sender: {
    type: String,
    enum: ['customer', 'store_owner'],
    required: true
  },
  // Sender ID (user ID)
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Sender name (denormalized)
  senderName: {
    type: String,
    required: true
  },
  // Message content
  content: {
    type: String,
    required: true,
    trim: true,
    maxlength: 5000
  },
  // Message type: 'text', 'image', 'file'
  type: {
    type: String,
    enum: ['text', 'image', 'file'],
    default: 'text'
  },
  // Attachment URL (for images/files)
  attachmentUrl: {
    type: String,
    default: ''
  },
  // Read status
  isRead: {
    type: Boolean,
    default: false
  },
  // Read timestamp
  readAt: {
    type: Date
  }
}, {
  timestamps: true
});

// ✅ Indexes for faster queries
messageSchema.index({ chatId: 1, createdAt: -1 });
messageSchema.index({ chatId: 1, isRead: 1 });

module.exports = mongoose.model('Message', messageSchema);