// backend/src/routes/chat.routes.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Chat = require('../models/chat.model');
const Message = require('../models/message.model');
const Store = require('../models/store.model');
const User = require('../models/user.model');

// ✅ Authentication middleware
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.user = decoded;
    next();
  } catch (error) {
    console.error('❌ Auth error:', error);
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// ============================================
// ✅ GET ALL CHATS FOR A STORE
// ============================================
router.get('/store/chats', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log('📦 Fetching chats for store owner:', userId);
    
    // ✅ Find the store owned by this user
    const store = await Store.findOne({ ownerId: userId });
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    // ✅ Get all chats for this store
    const chats = await Chat.find({ storeId: store._id })
      .sort({ updatedAt: -1 })
      .populate('customerId', 'firstName lastName email');
    
    console.log(`✅ Found ${chats.length} chats for store`);
    
    // ✅ Get unread count for each chat
    const chatData = await Promise.all(chats.map(async (chat) => {
      const unreadCount = await Message.countDocuments({
        chatId: chat._id,
        sender: 'customer',
        isRead: false
      });
      return {
        ...chat.toObject(),
        unreadCount
      };
    }));
    
    res.json({
      success: true,
      chats: chatData,
      storeId: store._id
    });
  } catch (error) {
    console.error('❌ Error fetching chats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching chats',
      error: error.message 
    });
  }
});

// ============================================
// ✅ GET ALL CHATS FOR A CUSTOMER
// ============================================
router.get('/customer/chats', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log('📦 Fetching chats for customer:', userId);
    
    // ✅ Get all chats for this customer
    const chats = await Chat.find({ 
      customerId: userId,
      isActive: true
    })
    .sort({ updatedAt: -1 })
    .populate('storeId', 'name');
    
    console.log(`✅ Found ${chats.length} chats for customer`);
    
    res.json({
      success: true,
      chats: chats
    });
  } catch (error) {
    console.error('❌ Error fetching customer chats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching chats',
      error: error.message 
    });
  }
});

// ============================================
// ✅ GET MESSAGES FOR A CHAT
// ============================================
router.get('/:chatId/messages', authenticate, async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user.id;
    
    console.log('📦 Fetching messages for chat:', chatId);
    console.log('📦 User ID:', userId);
    
    // ✅ Verify chat exists
    const chat = await Chat.findById(chatId);
    if (!chat) {
      console.log('❌ Chat not found:', chatId);
      return res.status(404).json({ 
        success: false, 
        message: 'Chat not found' 
      });
    }
    
    // ✅ Verify user has access to this chat
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // ✅ Check if user is store owner or customer
    const isStoreOwner = user.role === 'store_owner';
    const isCustomer = user.role === 'customer';
    
    if (isStoreOwner) {
      // ✅ Store owner: check if they own the store
      const store = await Store.findOne({ ownerId: userId });
      if (!store || store._id.toString() !== chat.storeId.toString()) {
        console.log('❌ Store owner does not own this store');
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied' 
        });
      }
    } else if (isCustomer) {
      // ✅ Customer: check if they are the customer
      if (chat.customerId.toString() !== userId) {
        console.log('❌ Customer does not own this chat');
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied' 
        });
      }
    } else {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied' 
      });
    }
    
    // ✅ Mark messages as read for the current user
    if (isStoreOwner) {
      // ✅ Store owner: mark customer messages as read
      await Message.updateMany(
        { chatId: chatId, sender: 'customer', isRead: false },
        { $set: { isRead: true, readAt: new Date() } }
      );
      chat.unreadCount = 0;
      await chat.save();
    } else if (isCustomer) {
      // ✅ Customer: mark store owner messages as read
      await Message.updateMany(
        { chatId: chatId, sender: 'store_owner', isRead: false },
        { $set: { isRead: true, readAt: new Date() } }
      );
    }
    
    // ✅ Get messages
    const messages = await Message.find({ chatId: chatId })
      .sort({ createdAt: 1 });
    
    console.log(`✅ Found ${messages.length} messages`);
    
    res.json({
      success: true,
      messages: messages,
      chat: chat
    });
  } catch (error) {
    console.error('❌ Error fetching messages:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching messages',
      error: error.message 
    });
  }
});

// ============================================
// ✅ SEND MESSAGE
// ============================================
router.post('/:chatId/messages', authenticate, async (req, res) => {
  try {
    const { chatId } = req.params;
    const { content, type, attachmentUrl } = req.body;
    const userId = req.user.id;
    
    console.log('📤 Sending message to chat:', chatId);
    console.log('📤 Content:', content);
    console.log('📤 User ID:', userId);
    
    // ✅ Verify chat exists
    const chat = await Chat.findById(chatId);
    if (!chat) {
      console.log('❌ Chat not found:', chatId);
      return res.status(404).json({ 
        success: false, 
        message: 'Chat not found' 
      });
    }
    
    // ✅ Get user info
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // ✅ Determine sender role
    const isStoreOwner = user.role === 'store_owner';
    const isCustomer = user.role === 'customer';
    
    if (!isStoreOwner && !isCustomer) {
      return res.status(403).json({ 
        success: false, 
        message: 'Invalid user role' 
      });
    }
    
    // ✅ Verify access
    if (isStoreOwner) {
      const store = await Store.findOne({ ownerId: userId });
      if (!store || store._id.toString() !== chat.storeId.toString()) {
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied' 
        });
      }
    } else if (isCustomer) {
      if (chat.customerId.toString() !== userId) {
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied' 
        });
      }
    }
    
    const sender = isStoreOwner ? 'store_owner' : 'customer';
    const senderName = `${user.firstName} ${user.lastName}`;
    
    // ✅ Create message
    const message = new Message({
      chatId: chatId,
      sender: sender,
      senderId: userId,
      senderName: senderName,
      content: content,
      type: type || 'text',
      attachmentUrl: attachmentUrl || '',
      isRead: false
    });
    
    await message.save();
    
    // ✅ Update chat
    chat.lastMessage = content;
    chat.lastMessageTime = new Date();
    
    // ✅ If store owner sends message, increment unread count for customer
    if (isStoreOwner) {
      // Reset store owner's unread count
      chat.unreadCount = 0;
    } else {
      // Customer sent message, increment store owner's unread count
      chat.unreadCount = (chat.unreadCount || 0) + 1;
    }
    
    await chat.save();
    
    console.log('✅ Message sent successfully');
    
    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('❌ Error sending message:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error sending message',
      error: error.message 
    });
  }
});

// ============================================
// ✅ START NEW CHAT
// ============================================
router.post('/start', authenticate, async (req, res) => {
  try {
    const { storeId, customerId, customerName, customerEmail, orderId } = req.body;
    const userId = req.user.id;
    
    console.log('📤 Starting new chat:', { storeId, customerId, customerName });
    
    // ✅ Find the store
    const store = await Store.findById(storeId);
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    // ✅ Verify user is customer (or admin)
    const user = await User.findById(userId);
    if (!user || user.role === 'store_owner') {
      return res.status(403).json({ 
        success: false, 
        message: 'Only customers can start a chat' 
      });
    }
    
    // ✅ Check if chat already exists
    let chat = await Chat.findOne({
      storeId: storeId,
      customerId: userId,
      isActive: true
    });
    
    if (chat) {
      console.log('✅ Existing chat found:', chat._id);
      return res.json({
        success: true,
        chat: chat,
        message: 'Existing chat found'
      });
    }
    
    // ✅ Create new chat
    chat = new Chat({
      storeId: storeId,
      customerId: userId,
      customerName: customerName || `${user.firstName} ${user.lastName}`,
      customerEmail: customerEmail || user.email,
      orderId: orderId || null,
      lastMessage: 'Chat started',
      lastMessageTime: new Date(),
      unreadCount: 1,
      isActive: true
    });
    
    await chat.save();
    
    // ✅ Create welcome message
    const welcomeMessage = new Message({
      chatId: chat._id,
      sender: 'customer',
      senderId: userId,
      senderName: customerName || `${user.firstName} ${user.lastName}`,
      content: 'Chat started',
      type: 'text',
      isRead: false
    });
    
    await welcomeMessage.save();
    
    console.log('✅ Chat started successfully:', chat._id);
    
    res.status(201).json({
      success: true,
      chat: chat,
      message: 'Chat started successfully'
    });
  } catch (error) {
    console.error('❌ Error starting chat:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error starting chat',
      error: error.message 
    });
  }
});

// ============================================
// ✅ CLOSE CHAT
// ============================================
router.put('/:chatId/close', authenticate, async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user.id;
    
    console.log('🔒 Closing chat:', chatId);
    
    // ✅ Verify chat exists
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ 
        success: false, 
        message: 'Chat not found' 
      });
    }
    
    // ✅ Verify ownership
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    const isStoreOwner = user.role === 'store_owner';
    const isCustomer = user.role === 'customer';
    
    if (isStoreOwner) {
      const store = await Store.findOne({ ownerId: userId });
      if (!store || store._id.toString() !== chat.storeId.toString()) {
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied' 
        });
      }
    } else if (isCustomer) {
      if (chat.customerId.toString() !== userId) {
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied' 
        });
      }
    } else {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied' 
      });
    }
    
    chat.isActive = false;
    chat.closedAt = new Date();
    await chat.save();
    
    console.log('✅ Chat closed successfully');
    
    res.json({
      success: true,
      message: 'Chat closed successfully',
      chat: chat
    });
  } catch (error) {
    console.error('❌ Error closing chat:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error closing chat',
      error: error.message 
    });
  }
});

// ============================================
// ✅ GET UNREAD COUNT
// ============================================
router.get('/unread/count', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log('📦 Fetching unread count for user:', userId);
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    let totalUnread = 0;
    
    if (user.role === 'store_owner') {
      // ✅ Store owner: count unread messages from customers
      const store = await Store.findOne({ ownerId: userId });
      if (store) {
        const chats = await Chat.find({ storeId: store._id });
        const chatIds = chats.map(c => c._id);
        totalUnread = await Message.countDocuments({
          chatId: { $in: chatIds },
          sender: 'customer',
          isRead: false
        });
      }
    } else if (user.role === 'customer') {
      // ✅ Customer: count unread messages from store owners
      const chats = await Chat.find({ customerId: userId });
      const chatIds = chats.map(c => c._id);
      totalUnread = await Message.countDocuments({
        chatId: { $in: chatIds },
        sender: 'store_owner',
        isRead: false
      });
    }
    
    console.log(`✅ Total unread: ${totalUnread}`);
    
    res.json({
      success: true,
      count: totalUnread
    });
  } catch (error) {
    console.error('❌ Error fetching unread count:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching unread count',
      error: error.message 
    });
  }
});

module.exports = router;