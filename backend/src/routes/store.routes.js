// backend/src/routes/store.routes.js

const express = require('express');
const router = express.Router();
const Store = require('../models/store.model');
const Product = require('../models/product.model');
const User = require('../models/user.model');
const { authenticate, isAdmin } = require('../middleware/auth');

// ✅ GET all stores (Admin only)
router.get('/', authenticate, isAdmin, async (req, res) => {
  try {
    console.log('📦 Fetching all stores...');
    
    const stores = await Store.find({})
      .populate('ownerId', 'firstName lastName email')
      .sort({ createdAt: -1 });
    
    console.log(`✅ Found ${stores.length} stores`);
    
    res.json({
      success: true,
      stores: stores
    });
  } catch (error) {
    console.error('❌ Error fetching stores:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stores',
      error: error.message
    });
  }
});

// ✅ GET store by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const store = await Store.findById(req.params.id)
      .populate('ownerId', 'firstName lastName email');
    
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
    console.error('Error fetching store:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching store'
    });
  }
});

// ✅ APPROVE store (Admin only)
router.put('/:id/approve', authenticate, isAdmin, async (req, res) => {
  try {
    console.log('✅ Approving store:', req.params.id);
    
    const store = await Store.findById(req.params.id);
    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }
    
    store.isActive = true;
    store.isApproved = true;
    await store.save();
    
    console.log('✅ Store approved:', store.name);
    
    res.json({
      success: true,
      message: 'Store approved successfully',
      store: store
    });
  } catch (error) {
    console.error('❌ Error approving store:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving store'
    });
  }
});

// ✅ DEACTIVATE store (Admin only)
router.put('/:id/deactivate', authenticate, isAdmin, async (req, res) => {
  try {
    console.log('🔴 Deactivating store:', req.params.id);
    
    const store = await Store.findById(req.params.id);
    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }
    
    store.isActive = false;
    store.isApproved = false;
    await store.save();
    
    console.log('🔴 Store deactivated:', store.name);
    
    res.json({
      success: true,
      message: 'Store deactivated successfully',
      store: store
    });
  } catch (error) {
    console.error('❌ Error deactivating store:', error);
    res.status(500).json({
      success: false,
      message: 'Error deactivating store'
    });
  }
});

// ✅ DELETE store (Admin only)
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    console.log('🗑️ Deleting store:', req.params.id);
    
    const store = await Store.findById(req.params.id);
    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }
    
    // ✅ Delete all products associated with this store
    const deletedProducts = await Product.deleteMany({ storeId: req.params.id });
    console.log(`✅ Deleted ${deletedProducts.deletedCount} products for store`);
    
    // ✅ Delete the store
    await Store.findByIdAndDelete(req.params.id);
    
    console.log('✅ Store deleted successfully');
    
    res.json({
      success: true,
      message: 'Store and all associated products deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting store:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting store',
      error: error.message
    });
  }
});

module.exports = router;