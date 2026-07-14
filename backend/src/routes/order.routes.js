// backend/src/routes/order.routes.js
const express = require('express');
const jwt = require('jsonwebtoken');
const Order = require('../models/order.model');
const User = require('../models/user.model');
const Store = require('../models/store.model');
const Product = require('../models/product.model');

const router = express.Router();

// ✅ Create order (Customer)
router.post('/', async (req, res) => {
  console.log('📦 Creating order:', JSON.stringify(req.body, null, 2));
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // ✅ Get storeId from products
    let storeId = null;
    if (req.body.items && req.body.items.length > 0) {
      const productIds = req.body.items.map(item => item.productId);
      const products = await Product.find({ id: { $in: productIds } });
      
      const storeIds = [...new Set(products.map(p => p.storeId?.toString()).filter(id => id))];
      
      if (storeIds.length > 0) {
        storeId = storeIds[0];
        console.log('✅ Using store ID from product:', storeId);
      }
    }
    
    // If no storeId from products, get any active store
    if (!storeId) {
      const store = await Store.findOne({ isActive: true });
      if (store) {
        storeId = store._id.toString();
        console.log('✅ Using fallback store ID:', storeId);
      }
    }

    console.log('📦 Final store ID:', storeId);

    // ✅ Create order data with proper structure
    const orderData = {
      orderNumber: 'ORD-' + Date.now().toString().slice(-8) + '-' + Math.floor(Math.random() * 1000),
      userId: decoded.id,
      storeId: storeId,
      items: req.body.items || [],
      total: req.body.total || 0,
      shippingFee: req.body.shippingFee || 0,
      grandTotal: req.body.grandTotal || 0,
      shippingAddress: {
        firstName: req.body.shippingAddress?.firstName || '',
        lastName: req.body.shippingAddress?.lastName || '',
        address: req.body.shippingAddress?.address || '',
        city: req.body.shippingAddress?.city || '',
        province: req.body.shippingAddress?.province || '',
        zipCode: req.body.shippingAddress?.zipCode || '',
        phone: req.body.shippingAddress?.phone || '',
        email: req.body.shippingAddress?.email || ''
      },
      paymentMethod: req.body.paymentMethod || 'cod',
      status: 'pending',
      tracking: []
    };

    console.log('📦 Order data to save:', JSON.stringify(orderData, null, 2));

    const order = new Order(orderData);
    await order.save();
    console.log('✅ Order created:', order.orderNumber, 'Store ID:', order.storeId);

    res.status(201).json({
      success: true,
      message: 'Order placed successfully!',
      order
    });
  } catch (error) {
    console.error('❌ Error creating order:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to create order' 
    });
  }
});

// ✅ Get my orders (Customer)
router.get('/my', async (req, res) => {
  console.log('📦 Fetching my orders');
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    
    const orders = await Order.find({ userId: decoded.id }).sort({ createdAt: -1 });
    console.log('✅ Orders fetched:', orders.length);

    res.json({ success: true, orders });
  } catch (error) {
    console.error('❌ Error fetching orders:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Get store orders (Store Owner)
router.get('/store/:storeId', async (req, res) => {
  console.log('📦 Fetching store orders for store:', req.params.storeId);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    
    const user = await User.findById(decoded.id);
    if (user.role !== 'store_owner' && user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    let storeIdToUse = req.params.storeId;
    
    if (user.role === 'store_owner') {
      const store = await Store.findOne({ ownerId: decoded.id });
      if (!store) {
        return res.status(404).json({ success: false, message: 'Store not found' });
      }
      storeIdToUse = store._id.toString();
      console.log('🔍 Using store ID from owner:', storeIdToUse);
    }
    
    const orders = await Order.find({ storeId: storeIdToUse }).sort({ createdAt: -1 });
    console.log('✅ Store orders found:', orders.length);

    res.json({ success: true, orders });
  } catch (error) {
    console.error('❌ Error fetching store orders:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Get single order
router.get('/:id', async (req, res) => {
  console.log('📦 Fetching order:', req.params.id);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const user = await User.findById(decoded.id);
    if (order.userId.toString() !== decoded.id && user.role !== 'admin') {
      if (user.role === 'store_owner') {
        const store = await Store.findOne({ ownerId: decoded.id });
        if (!store || store._id.toString() !== order.storeId?.toString()) {
          return res.status(403).json({ success: false, message: 'Unauthorized' });
        }
      } else {
        return res.status(403).json({ success: false, message: 'Unauthorized' });
      }
    }

    res.json({ success: true, order });
  } catch (error) {
    console.error('❌ Error fetching order:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Update order status
router.put('/:id/status', async (req, res) => {
  console.log('📦 Updating order status:');
  console.log('  Order ID:', req.params.id);
  console.log('  Status:', req.body.status);
  
  try {
    const orderId = req.params.id;
    
    // ✅ Validate order ID
    if (!orderId || orderId === 'undefined' || orderId === 'null') {
      console.log('❌ Invalid order ID:', orderId);
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid order ID' 
      });
    }
    
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    
    const user = await User.findById(decoded.id);
    if (!user || (user.role !== 'admin' && user.role !== 'store_owner')) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // ✅ Find order
    const order = await Order.findById(orderId);
    if (!order) {
      console.log('❌ Order not found with ID:', orderId);
      return res.status(404).json({ 
        success: false, 
        message: 'Order not found' 
      });
    }

    // ✅ If store owner, check if they own the store for this order
    if (user.role === 'store_owner') {
      const store = await Store.findOne({ ownerId: decoded.id });
      if (!store || store._id.toString() !== order.storeId?.toString()) {
        return res.status(403).json({ 
          success: false, 
          message: 'Unauthorized - This order does not belong to your store' 
        });
      }
    }

    // ✅ Update order status
    const newStatus = req.body.status;
    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    
    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid status' 
      });
    }

    order.status = newStatus;
    order.tracking.push({
      status: newStatus,
      description: `Order ${newStatus}`,
      location: 'System',
      date: new Date()
    });
    await order.save();

    console.log('✅ Order status updated:', order.orderNumber, 'to:', newStatus);

    res.json({ 
      success: true, 
      message: `Order status updated to ${newStatus} successfully`,
      order 
    });
  } catch (error) {
    console.error('❌ Error updating order status:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to update order status' 
    });
  }
});

module.exports = router;