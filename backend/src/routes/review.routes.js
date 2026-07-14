// backend/src/routes/review.routes.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Review = require('../models/review.model');
const Product = require('../models/product.model');
const Order = require('../models/order.model');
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
// ✅ GET REVIEWS FOR A PRODUCT
// ============================================
router.get('/product/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    
    console.log('📦 Fetching reviews for product:', productId);
    
    const reviews = await Review.find({ 
      productId: productId,
      isDeleted: false 
    })
    .sort({ createdAt: -1 })
    .limit(50);
    
    // Calculate average rating
    const totalReviews = reviews.length;
    const averageRating = totalReviews > 0 
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews 
      : 0;
    
    console.log(`✅ Found ${totalReviews} reviews for product`);
    
    res.json({
      success: true,
      reviews: reviews,
      totalReviews: totalReviews,
      averageRating: Math.round(averageRating * 10) / 10
    });
  } catch (error) {
    console.error('❌ Error fetching reviews:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching reviews',
      error: error.message 
    });
  }
});

// ============================================
// ✅ CREATE REVIEW
// ============================================
router.post('/', authenticate, async (req, res) => {
  try {
    const { productId, rating, comment, title, orderId } = req.body;
    const userId = req.user.id;
    
    console.log('📝 Creating review for product:', productId);
    console.log('📝 User:', userId);
    console.log('📝 Rating:', rating);
    
    // ✅ Validate input
    if (!productId || !rating || !comment) {
      return res.status(400).json({ 
        success: false, 
        message: 'Product ID, rating, and comment are required' 
      });
    }
    
    if (rating < 1 || rating > 5) {
      return res.status(400).json({ 
        success: false, 
        message: 'Rating must be between 1 and 5' 
      });
    }
    
    // ✅ Check if user already reviewed this product
    const existingReview = await Review.findOne({ 
      productId: productId, 
      userId: userId,
      isDeleted: false
    });
    
    if (existingReview) {
      return res.status(400).json({ 
        success: false, 
        message: 'You have already reviewed this product' 
      });
    }
    
    // ✅ Check if product exists
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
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
    
    // ✅ Check if user purchased this product (for verified badge)
    let isVerifiedPurchase = false;
    if (orderId) {
      const order = await Order.findById(orderId);
      if (order && order.userId.toString() === userId) {
        const hasProduct = order.items.some(item => 
          item.productId && item.productId.toString() === productId
        );
        isVerifiedPurchase = hasProduct;
      }
    }
    
    // ✅ Create review
    const review = new Review({
      productId: productId,
      userId: userId,
      rating: rating,
      comment: comment,
      title: title || '',
      userName: `${user.firstName} ${user.lastName}`,
      isVerifiedPurchase: isVerifiedPurchase,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    
    await review.save();
    
    console.log('✅ Review created successfully');
    
    // ✅ Update product rating
    const allReviews = await Review.find({ 
      productId: productId, 
      isDeleted: false 
    });
    const totalReviews = allReviews.length;
    const avgRating = allReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews;
    
    product.rating = Math.round(avgRating * 10) / 10;
    await product.save();
    
    res.status(201).json({
      success: true,
      message: 'Review submitted successfully!',
      review: review,
      productRating: product.rating
    });
  } catch (error) {
    console.error('❌ Error creating review:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error creating review',
      error: error.message 
    });
  }
});

// ============================================
// ✅ UPDATE REVIEW
// ============================================
router.put('/:reviewId', authenticate, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { rating, comment, title } = req.body;
    const userId = req.user.id;
    
    console.log('📝 Updating review:', reviewId);
    
    // ✅ Find review
    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({ 
        success: false, 
        message: 'Review not found' 
      });
    }
    
    // ✅ Check ownership
    if (review.userId.toString() !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied' 
      });
    }
    
    // ✅ Update review
    if (rating) review.rating = rating;
    if (comment) review.comment = comment;
    if (title) review.title = title;
    review.updatedAt = new Date();
    
    await review.save();
    
    console.log('✅ Review updated successfully');
    
    res.json({
      success: true,
      message: 'Review updated successfully!',
      review: review
    });
  } catch (error) {
    console.error('❌ Error updating review:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error updating review',
      error: error.message 
    });
  }
});

// ============================================
// ✅ DELETE REVIEW
// ============================================
router.delete('/:reviewId', authenticate, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.id;
    
    console.log('🗑️ Deleting review:', reviewId);
    
    // ✅ Find review
    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({ 
        success: false, 
        message: 'Review not found' 
      });
    }
    
    // ✅ Check ownership
    if (review.userId.toString() !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied' 
      });
    }
    
    // ✅ Soft delete
    review.isDeleted = true;
    await review.save();
    
    console.log('✅ Review deleted successfully');
    
    res.json({
      success: true,
      message: 'Review deleted successfully!'
    });
  } catch (error) {
    console.error('❌ Error deleting review:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting review',
      error: error.message 
    });
  }
});

// ============================================
// ✅ GET USER'S REVIEWS
// ============================================
router.get('/my-reviews', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log('📦 Fetching user reviews for:', userId);
    
    const reviews = await Review.find({ 
      userId: userId,
      isDeleted: false 
    })
    .sort({ createdAt: -1 })
    .populate('productId', 'name price imageUrl');
    
    console.log(`✅ Found ${reviews.length} reviews`);
    
    res.json({
      success: true,
      reviews: reviews
    });
  } catch (error) {
    console.error('❌ Error fetching user reviews:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching reviews',
      error: error.message 
    });
  }
});

module.exports = router;