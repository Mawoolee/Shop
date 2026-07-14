// backend/src/routes/product.routes.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Product = require('../models/product.model');
const Store = require('../models/store.model');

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
// ✅ GET PRODUCTS FOR A SPECIFIC STORE
// ============================================
router.get('/store/:storeId', authenticate, async (req, res) => {
  try {
    const { storeId } = req.params;
    
    console.log('📦 GET /products/store/:storeId');
    console.log('📦 Store ID:', storeId);
    
    // ✅ Verify store exists
    const store = await Store.findById(storeId);
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    // ✅ Get products - EXCLUDE deleted products
    const products = await Product.find({ 
      storeId: storeId,
      isDeleted: { $ne: true }  // ✅ Only get products where isDeleted is NOT true
    }).sort({ createdAt: -1 });
    
    console.log(`✅ Found ${products.length} products for store ${storeId}`);
    
    res.json({
      success: true,
      products: products,
      count: products.length
    });
  } catch (error) {
    console.error('❌ Error fetching products:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching products',
      error: error.message 
    });
  }
});

// ============================================
// ✅ CREATE PRODUCT
// ============================================
router.post('/', authenticate, async (req, res) => {
  try {
    const { 
      name, price, description, category, 
      inStock, imageUrl, rating, storeId 
    } = req.body;
    
    console.log('📦 POST /products - Creating product:');
    console.log('📦 Product data:', { name, price, category, storeId });
    
    // ✅ Validate storeId
    if (!storeId) {
      console.log('❌ No storeId provided!');
      return res.status(400).json({ 
        success: false, 
        message: 'storeId is required' 
      });
    }
    
    // ✅ Verify store exists
    const store = await Store.findById(storeId);
    if (!store) {
      console.log('❌ Store not found:', storeId);
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    // ✅ Create product WITHOUT setting _id - Mongoose will auto-generate it
    const product = new Product({
      name,
      price,
      description,
      category,
      inStock: inStock || 0,
      imageUrl: imageUrl || '',
      rating: rating || 0,
      storeId: storeId
      // ✅ DO NOT set _id here - Mongoose handles it automatically
    });
    
    await product.save();
    
    console.log('✅ Product created successfully:');
    console.log('✅ Product ID:', product._id);
    console.log('✅ Store ID:', product.storeId);
    console.log('✅ Product name:', product.name);
    
    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product: product
    });
  } catch (error) {
    console.error('❌ Error creating product:', error);
    
    // ✅ Handle validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Error creating product',
      error: error.message 
    });
  }
});

// ============================================
// ✅ GET ALL PRODUCTS (with filter for store owners)
// ============================================
router.get('/', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;
    
    console.log('📦 GET /products');
    console.log('📦 User ID:', userId);
    console.log('📦 User Role:', userRole);
    
    let products;
    
    // ✅ If admin, get all products
    if (userRole === 'admin') {
      products = await Product.find({ isDeleted: { $ne: true } })
        .sort({ createdAt: -1 })
        .populate('storeId', 'name');
    } else {
      // ✅ If store owner, get only their store's products
      const store = await Store.findOne({ ownerId: userId });
      
      if (!store) {
        return res.json({
          success: true,
          products: [],
          message: 'No store found for this user'
        });
      }
      
      products = await Product.find({ 
        storeId: store._id,
        isDeleted: { $ne: true } 
      }).sort({ createdAt: -1 });
    }
    
    console.log(`✅ Found ${products.length} products`);
    
    res.json({
      success: true,
      products: products,
      count: products.length
    });
  } catch (error) {
    console.error('❌ Error fetching products:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching products',
      error: error.message 
    });
  }
});

// ============================================
// ✅ GET SINGLE PRODUCT
// ============================================
router.get('/store/:storeId', authenticate, async (req, res) => {
  try {
    const { storeId } = req.params;
    const userId = req.user.id;
    
    console.log('📦 GET /products/store/:storeId');
    console.log('📦 Store ID:', storeId);
    console.log('📦 User ID:', userId);
    
    // ✅ Verify store exists
    const store = await Store.findById(storeId);
    if (!store) {
      console.log('❌ Store not found:', storeId);
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    // ✅ Check ownership
    const isOwner = store.ownerId.toString() === userId;
    const isAdmin = req.user.role === 'admin';
    
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied' 
      });
    }
    
    // ✅ Get products - EXCLUDE soft-deleted
    const products = await Product.find({ 
      storeId: storeId,
      isDeleted: { $ne: true }  // ✅ Only get products where isDeleted is NOT true
    }).sort({ createdAt: -1 });
    
    console.log(`✅ Found ${products.length} active products for store`);
    
    // ✅ Log first product for debugging
    if (products.length > 0) {
      console.log('📦 First product:', {
        id: products[0]._id,
        name: products[0].name,
        isDeleted: products[0].isDeleted
      });
    }
    
    res.json({
      success: true,
      products: products,
      count: products.length
    });
  } catch (error) {
    console.error('❌ Error fetching products:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching products',
      error: error.message 
    });
  }
});

// ============================================
// ✅ UPDATE PRODUCT
// ============================================
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { 
      name, price, description, category, 
      inStock, imageUrl, rating 
    } = req.body;
    
    const productId = req.params.id;
    const userId = req.user.id;
    
    console.log('📝 PUT /products/:id');
    console.log('📝 Product ID:', productId);
    
    // ✅ Get product and verify ownership
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }
    
    // ✅ Verify store ownership
    const store = await Store.findById(product.storeId);
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    if (store.ownerId.toString() !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied. You do not own this store.' 
      });
    }
    
    // ✅ Update product
    product.name = name || product.name;
    product.price = price !== undefined ? price : product.price;
    product.description = description || product.description;
    product.category = category || product.category;
    product.inStock = inStock !== undefined ? inStock : product.inStock;
    product.imageUrl = imageUrl || product.imageUrl;
    product.rating = rating !== undefined ? rating : product.rating;
    product.updatedAt = new Date();
    
    await product.save();
    
    console.log('✅ Product updated:', product.name);
    
    res.json({
      success: true,
      message: 'Product updated successfully',
      product: product
    });
  } catch (error) {
    console.error('❌ Error updating product:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error updating product',
      error: error.message 
    });
  }
});

// ============================================
// ✅ DELETE PRODUCT (Soft Delete)
// ============================================
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const productId = req.params.id;
    const userId = req.user.id;
    
    console.log('🗑️ DELETE /products/:id');
    console.log('🗑️ Product ID:', productId);
    console.log('🗑️ User ID:', userId);
    
    // ✅ Check if product exists (including soft-deleted)
    let product = await Product.findById(productId);
    
    if (!product) {
      // ✅ Try to find by custom id field if using numeric IDs
      const numericId = parseInt(productId);
      if (!isNaN(numericId)) {
        product = await Product.findOne({ id: numericId });
      }
    }
    
    if (!product) {
      console.log('❌ Product not found:', productId);
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }
    
    console.log('✅ Product found:', product.name);
    console.log('✅ Product storeId:', product.storeId);
    console.log('✅ isDeleted:', product.isDeleted);
    
    // ✅ Verify store ownership
    const store = await Store.findById(product.storeId);
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }
    
    const isOwner = store.ownerId.toString() === userId;
    const isAdmin = req.user.role === 'admin';
    
    console.log('✅ Is owner:', isOwner);
    console.log('✅ Is admin:', isAdmin);
    
    if (!isOwner && !isAdmin) {
      console.log('❌ Access denied');
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied. You do not own this store.' 
      });
    }
    
    // ✅ OPTION 1: Hard Delete (Permanently remove)
    await Product.findByIdAndDelete(product._id);
    console.log('✅ Product permanently deleted:', product.name);
    
    // ✅ OPTION 2: Soft Delete (Just mark as deleted)
    // product.isDeleted = true;
    // product.updatedAt = new Date();
    // await product.save();
    // console.log('✅ Product soft deleted:', product.name);
    
    res.json({
      success: true,
      message: 'Product deleted successfully',
      deletedProduct: {
        id: product._id,
        name: product.name
      }
    });
  } catch (error) {
    console.error('❌ Error deleting product:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting product',
      error: error.message 
    });
  }
});

module.exports = router;