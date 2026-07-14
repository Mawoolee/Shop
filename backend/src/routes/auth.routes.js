// backend/src/routes/auth.routes.js
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const Store = require('../models/store.model');

const router = express.Router();

// ============================================
// ✅ TEST ROUTE
// ============================================
router.get('/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Auth routes are working!'
  });
});

// ============================================
// ✅ AUTH ROUTES
// ============================================

// REGISTER
router.post('/register', async (req, res) => {
  console.log('📝 Register attempt - Request body:', req.body);
  console.log('📝 Email:', req.body.email);
  console.log('📝 Role:', req.body.role);
  
  try {
    const { 
      email, 
      password, 
      firstName, 
      lastName, 
      role, 
      phone, 
      address, 
      city, 
      province, 
      zipCode,
      storeName,
      storeDescription
    } = req.body;

    // ✅ Validate required fields
    const requiredFields = ['email', 'password', 'firstName', 'lastName'];
    const missingFields = requiredFields.filter(field => !req.body[field]);
    
    if (missingFields.length > 0) {
      console.log('❌ Missing required fields:', missingFields);
      return res.status(400).json({ 
        success: false, 
        message: `Missing required fields: ${missingFields.join(', ')}` 
      });
    }

    // ✅ Validate email format
    if (!email || !email.includes('@')) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address'
      });
    }

    // ✅ Check if email already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      console.log('❌ Email already registered:', email);
      return res.status(400).json({ 
        success: false, 
        message: 'Email already registered' 
      });
    }

    // ✅ Create user
    const userData = {
      email: email.toLowerCase(),
      password,
      firstName,
      lastName,
      role: role || 'customer',
      phone: phone || '',
      address: address || '',
      city: city || '',
      province: province || '',
      zipCode: zipCode || '',
      isActive: true
    };

    // ✅ Add store fields if store owner
    if (role === 'store_owner') {
      userData.storeName = storeName || '';
      userData.storeDescription = storeDescription || '';
    }

    const user = new User(userData);
    await user.save();

    console.log('✅ User created:', user.email, 'Role:', user.role);

    // ✅ Generate token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || 'your_secret_key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isActive: user.isActive,
        phone: user.phone,
        address: user.address,
        city: user.city,
        province: user.province,
        zipCode: user.zipCode,
        storeName: user.storeName,
        storeDescription: user.storeDescription
      }
    });
  } catch (error) {
    console.error('❌ Registration error:', error);
    console.error('❌ Error stack:', error.stack);
    
    // ✅ Check for validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Registration failed' 
    });
  }
});

// ============================================
// ✅ ENHANCED LOGIN ROUTE with password hashing check
// ============================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    console.log('========================================');
    console.log('🔐 Login attempt:', email);
    console.log('========================================');
    
    // ✅ Validate input
    if (!email || !password) {
      console.log('❌ Missing email or password');
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }
    
    // ✅ Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      console.log('❌ User not found:', email);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }
    
    console.log('👤 User found:', user.email);
    console.log('👤 User role:', user.role);
    console.log('👤 User active:', user.isActive);
    console.log('🔑 Stored password hash (first 20 chars):', user.password.substring(0, 20) + '...');
    
    // ✅ Check if password is hashed (starts with $2)
    const isHashed = user.password.startsWith('$2');
    console.log('🔐 Is password hashed:', isHashed);
    
    if (!isHashed) {
      console.log('⚠️ WARNING: Password is NOT hashed!');
      console.log('⚠️ Stored as plain text:', user.password);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }
    
    // ✅ Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    console.log('🔐 Password match:', isMatch);
    
    if (!isMatch) {
      console.log('❌ Password does not match for:', email);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }
    
    console.log('✅ Password matched successfully!');
    
    // ✅ Check if user is active
    if (!user.isActive) {
      console.log('❌ User is inactive:', email);
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Please contact admin.'
      });
    }
    
    // ✅ Generate token
    const token = jwt.sign(
      { 
        id: user._id, 
        email: user.email, 
        role: user.role 
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );
    
    console.log('✅ Login successful:', email);
    console.log('✅ Token generated for role:', user.role);
    console.log('========================================');
    
    // ✅ Return user without password
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: userResponse
    });
  } catch (error) {
    console.error('❌ Login error:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// GET current user
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, user });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

// ============================================
// ✅ STORE ROUTES
// ============================================

// ✅ CREATE STORE (with approval workflow)
router.post('/stores', async (req, res) => {
  console.log('📦 Create store attempt:', req.body);
  console.log('🔑 Headers:', req.headers);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      console.log('❌ No authorization header');
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    console.log('🔑 Token received:', token ? 'Yes' : 'No');
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    console.log('👤 Decoded token:', decoded);
    
    const user = await User.findById(decoded.id);
    if (!user) {
      console.log('❌ User not found');
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    if (user.role !== 'store_owner') {
      console.log('❌ User is not a store owner. Role:', user.role);
      return res.status(403).json({ success: false, message: 'Only store owners can create stores' });
    }

    // Check if user already has a store
    const existingStore = await Store.findOne({ ownerId: user._id });
    if (existingStore) {
      console.log('❌ User already has a store:', existingStore.name);
      return res.status(400).json({ success: false, message: 'You already have a store' });
    }

    // ✅ Create store with isApproved: false
    const store = new Store({
      name: req.body.name || `${user.firstName}'s Store`,
      description: req.body.description || 'Welcome to my store!',
      logo: req.body.logo || '',
      banner: req.body.banner || '',
      address: req.body.address || '',
      city: req.body.city || '',
      province: req.body.province || '',
      latitude: req.body.latitude || 14.5995,
      longitude: req.body.longitude || 120.9842,
      ownerId: user._id,
      isActive: false,
      isApproved: false
    });

    await store.save();
    console.log('✅ Store created, waiting for approval:', store.name);
    console.log('📊 Store status - Active:', store.isActive, 'Approved:', store.isApproved);
    
    res.status(201).json({ 
      success: true, 
      message: 'Store created successfully! Waiting for admin approval.',
      store: store
    });
  } catch (error) {
    console.error('❌ Create store error:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to create store' 
    });
  }
});

// ✅ Get my store (with approval status)
router.get('/stores/my', async (req, res) => {
  console.log('📦 Fetching store for user...');
  console.log('🔑 Headers:', req.headers);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      console.log('❌ No authorization header');
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    console.log('🔑 Token received:', token ? 'Yes' : 'No');
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    console.log('👤 Decoded token:', decoded);
    
    const store = await Store.findOne({ ownerId: decoded.id });
    
    if (!store) {
      console.log('❌ Store not found for user:', decoded.id);
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }

    console.log('✅ Store found:', store.name);
    console.log('📊 Store status - Active:', store.isActive, 'Approved:', store.isApproved);
    res.json({ success: true, store });
  } catch (error) {
    console.error('❌ Get my store error:', error);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid token' 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to get store' 
    });
  }
});

// ✅ UPDATE STORE (with location)
router.put('/stores/:id', async (req, res) => {
  console.log('📝 Update store attempt:', req.params.id);
  console.log('📦 Update data:', req.body);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const store = await Store.findById(req.params.id);
    
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    if (store.ownerId.toString() !== decoded.id) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // ✅ Update store with location fields
    const updatedStore = await Store.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name || store.name,
        description: req.body.description || store.description,
        logo: req.body.logo || store.logo,
        banner: req.body.banner || store.banner,
        address: req.body.address || store.address,
        city: req.body.city || store.city,
        province: req.body.province || store.province,
        latitude: req.body.latitude !== undefined ? req.body.latitude : (store.latitude || 14.5995),
        longitude: req.body.longitude !== undefined ? req.body.longitude : (store.longitude || 120.9842)
      },
      { new: true }
    );

    console.log('✅ Store updated successfully:', updatedStore.name);
    res.json({ 
      success: true, 
      message: 'Store updated successfully', 
      store: updatedStore 
    });
  } catch (error) {
    console.error('❌ Update store error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================
// ✅ ADMIN ROUTES
// ============================================

// Get all stores (Admin only)
router.get('/admin/stores', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const stores = await Store.find().populate('ownerId', 'firstName lastName email');
    console.log('📊 Stores fetched:', stores.length);
    res.json({ success: true, stores });
  } catch (error) {
    console.error('❌ Get stores error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Admin: Approve store (sets both isApproved and isActive)
router.put('/admin/stores/:id/approve', async (req, res) => {
  console.log('✅ Admin approving store with ID:', req.params.id);
  
  try {
    const storeId = req.params.id;
    
    // ✅ Validate store ID
    if (!storeId || storeId === 'undefined' || storeId === 'null') {
      console.log('❌ Invalid store ID:', storeId);
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid store ID' 
      });
    }
    
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    // ✅ Find store by ID
    const store = await Store.findById(storeId);
    if (!store) {
      console.log('❌ Store not found with ID:', storeId);
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }

    // ✅ Check if already approved
    if (store.isApproved) {
      return res.status(400).json({ 
        success: false, 
        message: 'Store is already approved' 
      });
    }

    store.isApproved = true;
    store.isActive = true;
    await store.save();

    console.log('✅ Store approved:', store.name);
    res.json({ 
      success: true, 
      message: `Store "${store.name}" approved successfully!`,
      store 
    });
  } catch (error) {
    console.error('❌ Approve store error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to approve store' 
    });
  }
});

// ✅ Admin: Deactivate store
router.put('/admin/stores/:id/deactivate', async (req, res) => {
  console.log('🔴 Admin deactivating store with ID:', req.params.id);
  
  try {
    const storeId = req.params.id;
    
    if (!storeId || storeId === 'undefined' || storeId === 'null') {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid store ID' 
      });
    }
    
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const store = await Store.findById(storeId);
    if (!store) {
      return res.status(404).json({ 
        success: false, 
        message: 'Store not found' 
      });
    }

    store.isActive = false;
    await store.save();

    console.log('✅ Store deactivated:', store.name);
    res.json({ 
      success: true, 
      message: `Store "${store.name}" deactivated successfully`,
      store 
    });
  } catch (error) {
    console.error('❌ Deactivate store error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to deactivate store' 
    });
  }
});

// ✅ ADMIN: Delete user
router.delete('/users/:id', async (req, res) => {
  console.log('🗑️ Admin deleting user:', req.params.id);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const userToDelete = await User.findById(req.params.id);
    if (!userToDelete) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // ✅ Prevent admin from deleting themselves
    if (userToDelete._id.toString() === decoded.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    // ✅ Delete user
    await User.findByIdAndDelete(req.params.id);

    // ✅ Also delete associated store if exists
    const store = await Store.findOne({ ownerId: req.params.id });
    if (store) {
      await Store.findByIdAndDelete(store._id);
      console.log('✅ Associated store deleted:', store.name);
    }

    console.log('✅ User deleted:', userToDelete.email);
    res.json({ 
      success: true, 
      message: `User ${userToDelete.email} deleted successfully` 
    });
  } catch (error) {
    console.error('❌ Delete user error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to delete user' 
    });
  }
});

// ✅ Get all users (Admin only)
router.get('/users', async (req, res) => {
  console.log('👥 Fetching all users');
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const users = await User.find().select('-password');
    console.log('✅ Users fetched:', users.length);
    
    res.json({ success: true, users });
  } catch (error) {
    console.error('❌ Get users error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Toggle user status (Admin only)
router.put('/users/:id/toggle', async (req, res) => {
  console.log('🔄 Toggling user status for ID:', req.params.id);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Prevent admin from deactivating themselves
    if (user._id.toString() === decoded.id) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate your own account' });
    }

    user.isActive = !user.isActive;
    await user.save();

    console.log('✅ User status toggled:', user.email, 'Active:', user.isActive);

    res.json({ 
      success: true, 
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully` 
    });
  } catch (error) {
    console.error('❌ Toggle user status error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to toggle user status' 
    });
  }
});

// ============================================
// ✅ UPDATE USER ROLE (Admin only)
// ============================================
router.put('/users/:id/role', async (req, res) => {
  console.log('🔄 Updating user role:', req.params.id, 'to:', req.body.role);
  
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
    const adminUser = await User.findById(decoded.id);
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // ✅ Prevent changing own role
    if (user._id.toString() === decoded.id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot change your own role' 
      });
    }

    // ✅ Validate role
    const validRoles = ['admin', 'store_owner', 'customer'];
    if (!validRoles.includes(req.body.role)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid role. Must be one of: admin, store_owner, customer' 
      });
    }

    // ✅ Check if trying to demote last admin
    if (user.role === 'admin' && req.body.role !== 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({ 
          success: false, 
          message: 'Cannot demote the last admin user' 
        });
      }
    }

    user.role = req.body.role;
    await user.save();

    console.log('✅ User role updated:', user.email, 'to:', user.role);

    res.json({ 
      success: true, 
      message: `User role updated to ${user.role} successfully`,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isActive: user.isActive
      }
    });
  } catch (error) {
    console.error('❌ Update user role error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to update user role' 
    });
  }
});

// ============================================
// ✅ FORGOT PASSWORD ROUTES
// ============================================

// Forgot Password - Send reset link
router.post('/forgot-password', async (req, res) => {
  console.log('📧 Forgot password request for:', req.body.email);
  
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email is required' 
      });
    }

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal that the email doesn't exist for security
      return res.status(200).json({ 
        success: true, 
        message: 'If your email is registered, you will receive a reset link.' 
      });
    }

    // Generate reset token (simple version - in production use crypto)
    const resetToken = require('crypto').randomBytes(32).toString('hex');
    
    // Save token to user (you'll need to add these fields to your User model)
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    // In production, send email here
    // For development, we'll return the token in the response
    console.log('🔑 Reset token for:', email, 'Token:', resetToken);

    // TODO: Send email with reset link
    // const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:4200'}/reset-password/${resetToken}`;
    
    res.json({ 
      success: true, 
      message: 'Password reset link sent to your email.',
      // For development only - remove in production
      resetToken: resetToken 
    });
    
  } catch (error) {
    console.error('❌ Forgot password error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to process request' 
    });
  }
});

// Verify Reset Token
router.post('/verify-reset-token', async (req, res) => {
  console.log('🔍 Verifying reset token');
  
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ 
        success: false, 
        message: 'Token is required' 
      });
    }

    const user = await User.findOne({ 
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid or expired reset token' 
      });
    }

    res.json({ 
      success: true, 
      message: 'Token is valid',
      email: user.email 
    });
    
  } catch (error) {
    console.error('❌ Verify token error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to verify token' 
    });
  }
});

// Reset Password
router.post('/reset-password', async (req, res) => {
  console.log('🔑 Resetting password');
  
  try {
    const { token, newPassword } = req.body;
    
    if (!token || !newPassword) {
      return res.status(400).json({ 
        success: false, 
        message: 'Token and new password are required' 
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ 
        success: false, 
        message: 'Password must be at least 6 characters' 
      });
    }

    const user = await User.findOne({ 
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid or expired reset token' 
      });
    }

    // Update password
    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ 
      success: true, 
      message: 'Password reset successful' 
    });
    
  } catch (error) {
    console.error('❌ Reset password error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to reset password' 
    });
  }
});

module.exports = router;