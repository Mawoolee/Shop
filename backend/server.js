// backend/server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();

// ✅ Enable CORS with specific options
app.use(cors({
  origin: 'http://localhost:4200',
  credentials: true
}));

// ✅ Parse JSON with increased limit
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/lazshopee')
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB Error:', err));

// Import models
const Product = require('./src/models/product.model');
const Store = require('./src/models/store.model');
const User = require('./src/models/user.model');
const Chat = require('./src/models/chat.model');
const Message = require('./src/models/message.model');

// Import routes
const authRoutes = require('./src/routes/auth.routes');
const orderRoutes = require('./src/routes/order.routes');
const chatRoutes = require('./src/routes/chat.routes');
const reviewRoutes = require('./src/routes/review.routes');

// ============================================
// ✅ ROUTES
// ============================================
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/chats', chatRoutes); // ✅ Changed from '/api/chats' to '/api/chat' to match frontend
app.use('/api/reviews', reviewRoutes);

// ============================================
// ✅ PRODUCT ROUTES
// ============================================

// GET products for a specific store
app.get('/api/products/store/:storeId', async (req, res) => {
  console.log('📦 Fetching products for store:', req.params.storeId);
  
  try {
    const { storeId } = req.params;
    
    const products = await Product.find({ 
      $or: [
        { storeId: storeId },
        { storeId: new mongoose.Types.ObjectId(storeId) }
      ]
    });
    
    console.log(`✅ Found ${products.length} products for store ${storeId}`);
    res.json({
      success: true,
      products: products
    });
  } catch (error) {
    console.error('❌ Error fetching store products:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// GET all products
app.get('/api/products', async (req, res) => {
  console.log('📦 Fetching all products');
  
  try {
    const products = await Product.find();
    console.log(`✅ Found ${products.length} products`);
    res.json({
      success: true,
      products: products
    });
  } catch (error) {
    console.error('❌ Error fetching products:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// GET single product by ID
app.get('/api/products/:id', async (req, res) => {
  console.log('📦 Fetching product:', req.params.id);
  
  try {
    const product = await Product.findOne({ 
      $or: [
        { id: parseInt(req.params.id) },
        { _id: req.params.id }
      ]
    });
    
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }
    
    res.json({
      success: true,
      product: product
    });
  } catch (error) {
    console.error('❌ Error fetching product:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// CREATE product
app.post('/api/products', async (req, res) => {
  console.log('📦 Creating product:', req.body);
  
  try {
    const { name, price, imageUrl, description, category, inStock, rating, storeId } = req.body;
    
    let finalStoreId = storeId;
    
    if (!finalStoreId) {
      const authHeader = req.headers.authorization;
      if (authHeader) {
        try {
          const token = authHeader.split(' ')[1];
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
          
          const store = await Store.findOne({ ownerId: decoded.id });
          if (store) {
            finalStoreId = store._id;
            console.log('🔍 Store found from token:', store.name, store._id);
          }
        } catch (error) {
          console.error('Error getting store from token:', error);
        }
      }
    }
    
    if (!finalStoreId) {
      console.error('❌ No store ID available');
      return res.status(400).json({ 
        success: false, 
        message: 'Store ID is required to create a product' 
      });
    }
    
    const product = new Product({
      id: Date.now(),
      name,
      price,
      imageUrl,
      description: description || '',
      category: category || 'Uncategorized',
      inStock: inStock || 0,
      rating: rating || 0,
      storeId: finalStoreId
    });
    
    await product.save();
    console.log('✅ Product created:', product.name, 'Store:', product.storeId);
    
    res.status(201).json({
      success: true,
      product: product,
      message: 'Product created successfully'
    });
  } catch (error) {
    console.error('❌ Error creating product:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// UPDATE product
app.put('/api/products/:id', async (req, res) => {
  console.log('📦 Updating product:', req.params.id);
  console.log('📦 Update data:', req.body);
  
  try {
    const product = await Product.findOne({ 
      $or: [
        { id: parseInt(req.params.id) },
        { _id: req.params.id }
      ]
    });
    
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }
    
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: product._id },
      req.body,
      { new: true }
    );
    
    console.log('✅ Product updated:', updatedProduct);
    res.json({
      success: true,
      product: updatedProduct,
      message: 'Product updated successfully'
    });
  } catch (error) {
    console.error('❌ Error updating product:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// DELETE product
app.delete('/api/products/:id', async (req, res) => {
  console.log('🗑️ Deleting product:', req.params.id);
  
  try {
    const product = await Product.findOne({ 
      $or: [
        { id: parseInt(req.params.id) },
        { _id: req.params.id }
      ]
    });
    
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }
    
    await Product.findOneAndDelete({ _id: product._id });
    console.log('✅ Product deleted:', product.name);
    
    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting product:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// ============================================
// ✅ STORE ROUTES
// ============================================

// GET store by ID
app.get('/api/stores/:id', async (req, res) => {
  console.log('📦 Fetching store:', req.params.id);
  
  try {
    const store = await Store.findById(req.params.id);
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    res.json({
      success: true,
      store: store
    });
  } catch (error) {
    console.error('❌ Error fetching store:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// GET my store
app.get('/api/stores/my', async (req, res) => {
  console.log('📦 Fetching my store');
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ 
        success: false, 
        message: 'Not authenticated' 
      });
    }
    
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    
    const store = await Store.findOne({ ownerId: decoded.id });
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    res.json({
      success: true,
      store: store
    });
  } catch (error) {
    console.error('❌ Error fetching my store:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// UPDATE store
app.put('/api/stores/:id', async (req, res) => {
  console.log('📦 Updating store:', req.params.id);
  console.log('📦 Update data:', req.body);
  
  try {
    const store = await Store.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    console.log('✅ Store updated:', store.name);
    res.json({
      success: true,
      store: store,
      message: 'Store updated successfully'
    });
  } catch (error) {
    console.error('❌ Error updating store:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// ============================================
// ✅ CHAT ROUTES - ADDED FOR DIRECT ACCESS
// ============================================

// GET unread count
app.get('/api/chat/unread/count', async (req, res) => {
  console.log('📦 Fetching unread count');
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ 
        success: false, 
        message: 'Not authenticated' 
      });
    }
    
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const userId = decoded.id;
    
    const store = await Store.findOne({ ownerId: userId });
    let query = {};
    
    if (store) {
      query = { storeId: store._id };
    } else {
      query = { customerId: userId };
    }
    
    const chats = await Chat.find(query);
    const totalUnread = chats.reduce((sum, chat) => sum + chat.unreadCount, 0);
    
    console.log('✅ Unread count:', totalUnread);
    res.json({
      success: true,
      unreadCount: totalUnread
    });
  } catch (error) {
    console.error('❌ Error fetching unread count:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// ============================================
// ✅ HEALTH CHECK
// ============================================
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    mongodb: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
  });
});

// ============================================
// ✅ TEST ROUTE
// ============================================
app.get('/api/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Server is working!',
    routes: {
      health: '/api/health',
      test: '/api/test',
      auth: '/api/auth/test',
      login: '/api/auth/login (POST)',
      register: '/api/auth/register (POST)',
      products: '/api/products',
      'products/store/:storeId': '/api/products/store/:storeId (GET)',
      'products/create': '/api/products (POST)',
      store: '/api/stores/my (GET)',
      'store/update': '/api/stores/:id (PUT)',
      chat: '/api/chat',
      'chat/unread': '/api/chat/unread/count (GET)'
    }
  });
});

// ============================================
// ✅ ERROR HANDLING MIDDLEWARE
// ============================================
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);
  res.status(500).json({ 
    success: false, 
    message: err.message || 'Server error' 
  });
});

// ============================================
// ✅ START SERVER
// ============================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('====================================');
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log('====================================');
  console.log('📡 Available routes:');
  console.log(`  GET  http://localhost:${PORT}/api/health`);
  console.log(`  GET  http://localhost:${PORT}/api/test`);
  console.log(`  GET  http://localhost:${PORT}/api/auth/test`);
  console.log(`  POST http://localhost:${PORT}/api/auth/login`);
  console.log(`  POST http://localhost:${PORT}/api/auth/register`);
  console.log(`  GET  http://localhost:${PORT}/api/products`);
  console.log(`  GET  http://localhost:${PORT}/api/products/store/:storeId`);
  console.log(`  POST http://localhost:${PORT}/api/products`);
  console.log(`  GET  http://localhost:${PORT}/api/stores/my`);
  console.log(`  PUT  http://localhost:${PORT}/api/stores/:id`);
  console.log(`  GET  http://localhost:${PORT}/api/chat/unread/count`);
  console.log(`  GET  http://localhost:${PORT}/api/chat/:chatId/messages`);
  console.log(`  POST http://localhost:${PORT}/api/chat/:chatId/messages`);
  console.log('====================================');
});