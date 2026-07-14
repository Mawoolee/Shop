// src/app/product/product-detail/product-detail.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductService } from '../product.service';
import { CartService } from 'src/app/cart/cart.service';
import { WishlistService } from 'src/app/wishlist/wishlist.service';
import { AuthService } from 'src/app/auth/auth.service';
import { ChatService } from 'src/app/chat/chat.service';
import { ReviewService } from 'src/app/services/review.service';
import { Product } from 'src/app/models/product';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-product-detail',
  templateUrl: './product-detail.component.html',
  styleUrls: ['./product-detail.component.css']
})
export class ProductDetailComponent implements OnInit, OnDestroy {
  product: Product | null = null;
  loading: boolean = false;
  error: string | null = null;
  quantity: number = 1;
  isLoggedIn: boolean = false;
  isInWishlist: boolean = false;
  reviews: any[] = [];
  averageRating: number = 0;
  totalReviews: number = 0;
  
  // Review form
  showReviewForm: boolean = false;
  reviewRating: number = 5;
  reviewComment: string = '';
  reviewTitle: string = '';
  isSubmittingReview: boolean = false;
  userHasReviewed: boolean = false;
  userReview: any | null = null;
  
  private authSubscription: Subscription | null = null;
  private userSubscription: Subscription | null = null;
  private currentUser: any = null;

  // ✅ Store info - with hardcoded fallback
  private storeId: string = '6a5460e6edcc4797def417d2'; // Replace with your actual store ID
  private storeName: string = "Carmie's Store";

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private cartService: CartService,
    private wishlistService: WishlistService,
    private authService: AuthService,
    private chatService: ChatService,
    private reviewService: ReviewService,
    private snackBar: MatSnackBar
  ) { }

  ngOnInit(): void {
    console.log('🔄 ProductDetailComponent initialized');
    
    this.checkAuthState();
    this.authService.debugAuthState();
    
    this.authSubscription = this.authService.isLoggedIn$.subscribe({
      next: (isLoggedIn) => {
        console.log('🔐 Auth status stream emitted:', isLoggedIn);
        this.isLoggedIn = isLoggedIn;
        if (this.isLoggedIn) {
          this.currentUser = this.authService.getCurrentUser();
          console.log('👤 Current user from auth:', this.currentUser);
        } else {
          this.currentUser = null;
        }
        if (this.product) {
          this.checkWishlistStatus();
        }
      },
      error: (error) => {
        console.error('❌ Auth subscription error:', error);
      }
    });

    this.userSubscription = this.authService.currentUser$.subscribe({
      next: (user) => {
        console.log('👤 User stream emitted:', user);
        if (user) {
          this.isLoggedIn = true;
          this.currentUser = user;
          if (this.product) {
            this.checkWishlistStatus();
          }
        } else {
          this.isLoggedIn = false;
          this.currentUser = null;
        }
      },
      error: (error) => {
        console.error('❌ User subscription error:', error);
      }
    });

    this.route.params.subscribe(params => {
      const id = params['id'];
      console.log('📦 Product ID from route:', id);
      if (id) {
        this.loadProduct(id);
      } else {
        console.error('❌ No product ID found in route');
        this.error = 'Product ID not found';
        this.loading = false;
      }
    });
  }

  ngOnDestroy(): void {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
  }

  loadProduct(id: number | string): void {
    console.log('🔄 Loading product with ID:', id);
    this.loading = true;
    this.error = null;
    
    const productId = id.toString();
    
    this.productService.getProduct(productId).subscribe({
      next: (data) => {
        console.log('✅ Product data received:', data);
        if (data) {
          this.product = data;
          
          // ✅ Extract store info from product
          this.extractStoreInfo(data);
          
          this.loadReviews(productId);
          this.checkWishlistStatus();
          console.log('✅ Product loaded successfully:', this.product.name);
        } else {
          console.warn('⚠️ Product data is null or empty');
          this.error = 'Product not found';
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('❌ Error loading product:', error);
        this.error = 'Failed to load product details. Please try again.';
        this.loading = false;
        this.snackBar.open('Error loading product', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ Extract store info from product with fallback
  extractStoreInfo(product: Product): void {
    // Try to get store info from product
    if (product.storeId) {
      this.storeId = product.storeId;
      console.log('✅ Store ID from product:', this.storeId);
    }
    
    // Try to get store name
    if (product.storeName) {
      this.storeName = product.storeName;
      console.log('✅ Store name from product:', this.storeName);
    } else {
      this.storeName = "Carmie's Store";
    }
    
    // If still no storeId, try to get from localStorage
    if (!this.storeId) {
      const storeData = localStorage.getItem('store');
      if (storeData) {
        try {
          const store = JSON.parse(storeData);
          this.storeId = store._id || store.id;
          this.storeName = store.name || "Carmie's Store";
          console.log('📦 Store info from localStorage:', { id: this.storeId, name: this.storeName });
        } catch (e) {
          console.error('Error parsing store:', e);
        }
      }
    }
    
    // If still no storeId, try to get from user
    if (!this.storeId) {
      const userData = localStorage.getItem('currentUser');
      if (userData) {
        try {
          const user = JSON.parse(userData);
          this.storeId = user?.storeId || user?.store?._id || user?.store?.id;
          this.storeName = user?.storeName || user?.store?.name || "Carmie's Store";
          console.log('📦 Store info from user:', { id: this.storeId, name: this.storeName });
        } catch (e) {
          console.error('Error parsing user:', e);
        }
      }
    }
    
    // ✅ FALLBACK: If still no storeId, use the hardcoded one
    if (!this.storeId) {
      this.storeId = '6a5460e6edcc4797def417d2';
      console.log('📦 Using fallback store ID:', this.storeId);
    }
    
    console.log('📦 Final store info:', { id: this.storeId, name: this.storeName });
  }

  // ✅ Get the actual store ID from the product with fallback
  getStoreIdFromProduct(): string {
    // Check if product has storeId
    if (this.product?.storeId) {
      return this.product.storeId;
    }
    
    // Try to get from store object
    const storeData = localStorage.getItem('store');
    if (storeData) {
      try {
        const store = JSON.parse(storeData);
        const id = store._id || store.id;
        if (id) return id;
      } catch (e) {
        console.error('Error parsing store:', e);
      }
    }
    
    // Try to get from user
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        const id = user?.storeId || user?.store?._id || user?.store?.id;
        if (id) return id;
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    // ✅ FALLBACK: Return the hardcoded store ID
    console.log('📦 Using fallback store ID from hardcoded value');
    return '6a5460e6edcc4797def417d2';
  }

  // ✅ Load reviews for this product
  loadReviews(productId: string): void {
    this.reviewService.getProductReviews(productId).subscribe({
      next: (response) => {
        if (response.success) {
          this.reviews = response.reviews;
          this.totalReviews = response.totalReviews;
          this.averageRating = response.averageRating;
          this.checkUserReview();
          console.log('✅ Reviews loaded:', this.reviews.length);
        }
      },
      error: (error) => {
        console.error('❌ Error loading reviews:', error);
        // Use mock reviews as fallback
        this.reviews = this.getMockReviews();
        this.totalReviews = this.reviews.length;
        this.averageRating = this.reviews.reduce((sum, r) => sum + r.rating, 0) / this.reviews.length;
      }
    });
  }

  // ✅ Check if user already reviewed this product
  checkUserReview(): void {
    if (!this.isLoggedIn || !this.product || !this.currentUser) {
      this.userHasReviewed = false;
      this.userReview = null;
      return;
    }
    
    const userId = this.currentUser.id || this.currentUser._id;
    if (userId && this.reviews.length > 0) {
      const existingReview = this.reviews.find(r => 
        r.userId === userId || r.userId === this.currentUser.id
      );
      if (existingReview) {
        this.userHasReviewed = true;
        this.userReview = existingReview;
        this.reviewRating = existingReview.rating;
        this.reviewComment = existingReview.comment;
        this.reviewTitle = existingReview.title || '';
      } else {
        this.userHasReviewed = false;
        this.userReview = null;
      }
    }
  }

  // ✅ Mock reviews (fallback)
  getMockReviews(): any[] {
    return [
      {
        id: 1,
        user: 'John D.',
        rating: 5,
        date: '2 days ago',
        comment: 'Excellent product! Highly recommended.',
        userId: undefined,
        userName: undefined,
        title: ''
      },
      {
        id: 2,
        user: 'Sarah K.',
        rating: 4,
        date: '1 week ago',
        comment: 'Good product, but could be better.',
        userId: undefined,
        userName: undefined,
        title: ''
      }
    ];
  }

  checkWishlistStatus(): void {
    if (this.product && this.isLoggedIn) {
      this.isInWishlist = this.wishlistService.isInWishlist(this.product.id);
    } else {
      this.isInWishlist = false;
    }
  }

  calculateRating(): void {
    if (this.reviews && this.reviews.length > 0) {
      const total = this.reviews.reduce((sum, review) => sum + review.rating, 0);
      this.averageRating = total / this.reviews.length;
      this.totalReviews = this.reviews.length;
    } else if (this.product?.rating) {
      this.averageRating = this.product.rating;
      this.totalReviews = 24;
    } else {
      this.averageRating = 4.5;
      this.totalReviews = 0;
    }
  }

  toggleWishlist(): void {
    if (!this.isLoggedIn) {
      this.snackBar.open('Please login to add items to your wishlist.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }

    if (!this.product) return;

    if (this.isInWishlist) {
      this.wishlistService.removeFromWishlist(this.product.id).subscribe({
        next: () => {
          this.isInWishlist = false;
          this.snackBar.open('Removed from wishlist', 'Close', { duration: 2000 });
        },
        error: (error) => {
          console.error('Error removing from wishlist:', error);
          this.snackBar.open('Failed to remove from wishlist', 'Close', { duration: 3000 });
        }
      });
    } else {
      this.wishlistService.addToWishlist(this.product).subscribe({
        next: () => {
          this.isInWishlist = true;
          this.snackBar.open('Added to wishlist!', 'Close', { duration: 2000 });
        },
        error: (error) => {
          console.error('Error adding to wishlist:', error);
          this.snackBar.open('Failed to add to wishlist', 'Close', { duration: 3000 });
        }
      });
    }
  }

  // ✅ UPDATED: Chat with Seller with fallback store ID
  chatWithSeller(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    
    console.log('💬 Chat button clicked.');
    console.log('📊 isLoggedIn:', this.isLoggedIn);
    
    if (!this.isLoggedIn) {
      this.snackBar.open('Please login to chat with the seller.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }

    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      this.snackBar.open('Please login to chat with the seller.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }

    // ✅ Check user role
    if (currentUser.role === 'store_owner' || currentUser.role === 'admin') {
      this.snackBar.open('Store owners and admins cannot chat as customers.', 'Close', { duration: 3000 });
      return;
    }

    // ✅ Get the actual store ID from product with fallback
    const storeId = this.getStoreIdFromProduct();
    const storeName = this.storeName || "Carmie's Store";

    if (!storeId) {
      this.snackBar.open('Store not found. Please try again.', 'Close', { duration: 3000 });
      console.error('❌ No store ID found');
      return;
    }
    
    console.log('✅ Starting chat with store ID:', storeId);
    console.log('✅ Store name:', storeName);
    console.log('✅ Customer ID:', currentUser.id);
    console.log('✅ Customer name:', currentUser.firstName, currentUser.lastName);
    
    // ✅ Start conversation
    this.chatService.startConversation(storeId, storeName).subscribe({
      next: (response: any) => {
        console.log('✅ Conversation started:', response);
        if (response.success && response.chat) {
          this.router.navigate(['/chat', response.chat._id]);
        } else if (response && response.chat) {
          this.router.navigate(['/chat', response.chat._id]);
        } else {
          this.snackBar.open('Failed to start chat. Please try again.', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('❌ Error starting conversation:', error);
        this.snackBar.open(error.message || 'Failed to start chat. Please try again.', 'Close', { duration: 3000 });
      }
    });
  }

  checkAuthState(): void {
    const token = localStorage.getItem('token');
    const user = this.authService.getCurrentUser();
    
    console.log('🔍 Checking auth state - Token exists?', !!token);
    console.log('🔍 Checking auth state - User exists?', !!user);
    
    if (token && user) {
      const userId = user.id || user._id || user['userId'];
      if (userId) {
        this.isLoggedIn = true;
        this.currentUser = {
          ...user,
          id: userId
        };
        console.log('✅ User is logged in:', this.currentUser?.email);
        console.log('✅ User ID:', this.currentUser?.id);
      } else {
        console.warn('⚠️ User has no ID');
        this.isLoggedIn = false;
        this.currentUser = null;
      }
    } else {
      console.log('❌ User is not logged in');
      this.isLoggedIn = false;
      this.currentUser = null;
    }
  }

  addToCart(): void {
    if (!this.isLoggedIn) {
      this.snackBar.open('Please login to add items to your cart.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }
    
    if (this.product) {
      if ((this.product.inStock || 0) <= 0) {
        this.snackBar.open('Sorry, this product is out of stock.', 'Close', { duration: 3000 });
        return;
      }

      if (this.quantity > (this.product.inStock || 0)) {
        this.snackBar.open(`Only ${this.product.inStock} items available in stock.`, 'Close', { duration: 3000 });
        return;
      }

      const productToAdd = { ...this.product, quantity: this.quantity };
      this.cartService.addToCart(productToAdd).subscribe({
        next: () => {
          this.snackBar.open(`${this.product?.name} added to cart!`, 'Close', { duration: 3000 });
        },
        error: (error) => {
          console.error('Error adding to cart:', error);
          this.snackBar.open('Failed to add item to cart. Please try again.', 'Close', { duration: 3000 });
        }
      });
    }
  }

  updateQuantity(value: number): void {
    const newQuantity = this.quantity + value;
    if (newQuantity >= 1 && this.product && newQuantity <= (this.product.inStock || 10)) {
      this.quantity = newQuantity;
    }
  }

  isStoreOwner(): boolean {
    const user = this.currentUser || this.authService.getCurrentUser();
    return user?.role === 'store_owner' || user?.role === 'admin';
  }

  // ✅ TOGGLE REVIEW FORM
  toggleReviewForm(): void {
    if (!this.isLoggedIn) {
      this.snackBar.open('Please login to write a review.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }
    this.showReviewForm = !this.showReviewForm;
    if (this.showReviewForm && this.userReview) {
      this.reviewRating = this.userReview.rating;
      this.reviewComment = this.userReview.comment;
      this.reviewTitle = this.userReview.title || '';
    } else if (this.showReviewForm) {
      this.reviewRating = 5;
      this.reviewComment = '';
      this.reviewTitle = '';
    }
  }

  // ✅ SUBMIT REVIEW
  submitReview(): void {
    if (!this.isLoggedIn) {
      this.snackBar.open('Please login to write a review.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }

    if (!this.product) {
      this.snackBar.open('Product not found.', 'Close', { duration: 3000 });
      return;
    }

    if (!this.reviewComment.trim() || this.reviewComment.length < 10) {
      this.snackBar.open('Please write a review with at least 10 characters.', 'Close', { duration: 3000 });
      return;
    }

    if (this.reviewRating < 1 || this.reviewRating > 5) {
      this.snackBar.open('Please select a rating between 1 and 5.', 'Close', { duration: 3000 });
      return;
    }

    this.isSubmittingReview = true;
    console.log('🔄 Submitting review...');

    const productId = this.product._id || this.product.id?.toString() || '';

    if (this.userHasReviewed && this.userReview) {
      this.reviewService.updateReview(
        this.userReview._id?.toString() || this.userReview.id?.toString() || '',
        this.reviewRating,
        this.reviewComment,
        this.reviewTitle
      ).subscribe({
        next: (response) => {
          console.log('✅ Review updated response:', response);
          this.isSubmittingReview = false;
          
          if (response && response.success) {
            this.snackBar.open('Review updated successfully! ✅', 'Close', { duration: 3000 });
            this.showReviewForm = false;
            this.loadReviews(productId);
          } else {
            this.snackBar.open(response?.message || 'Error updating review.', 'Close', { duration: 3000 });
          }
        },
        error: (error) => {
          console.error('❌ Error updating review:', error);
          this.isSubmittingReview = false;
          this.snackBar.open(error.message || 'Error updating review. Please try again.', 'Close', { duration: 3000 });
        }
      });
    } else {
      console.log('📝 Creating new review...');
      this.reviewService.createReview(
        productId,
        this.reviewRating,
        this.reviewComment,
        this.reviewTitle
      ).subscribe({
        next: (response) => {
          console.log('✅ Review created response:', response);
          this.isSubmittingReview = false;
          
          if (response && response.success) {
            this.snackBar.open('Review submitted successfully! ✅', 'Close', { duration: 3000 });
            this.showReviewForm = false;
            this.reviewComment = '';
            this.reviewTitle = '';
            this.reviewRating = 5;
            this.loadReviews(productId);
          } else {
            this.snackBar.open(response?.message || 'Error submitting review.', 'Close', { duration: 3000 });
          }
        },
        error: (error) => {
          console.error('❌ Error submitting review:', error);
          this.isSubmittingReview = false;
          this.snackBar.open(error.message || 'Error submitting review. Please try again.', 'Close', { duration: 3000 });
        }
      });
    }
  }

  // ✅ DELETE REVIEW
  deleteReview(): void {
    if (!this.userReview) return;
    
    if (!confirm('Are you sure you want to delete your review?')) {
      return;
    }

    this.isSubmittingReview = true;
    console.log('🗑️ Deleting review...');

    this.reviewService.deleteReview(this.userReview._id?.toString() || this.userReview.id?.toString() || '').subscribe({
      next: (response) => {
        console.log('✅ Review deleted response:', response);
        this.isSubmittingReview = false;
        
        if (response && response.success) {
          this.snackBar.open('Review deleted successfully!', 'Close', { duration: 3000 });
          this.userHasReviewed = false;
          this.userReview = null;
          this.showReviewForm = false;
          this.reviewComment = '';
          this.reviewTitle = '';
          this.reviewRating = 5;
          
          const productId = this.product?._id || this.product?.id?.toString() || '';
          if (productId) {
            this.loadReviews(productId);
          }
        } else {
          this.snackBar.open(response?.message || 'Error deleting review.', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('❌ Error deleting review:', error);
        this.isSubmittingReview = false;
        this.snackBar.open(error.message || 'Error deleting review. Please try again.', 'Close', { duration: 3000 });
      }
    });
  }

  getStars(rating: number): string {
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5 ? 1 : 0;
    const emptyStars = 5 - fullStars - halfStar;
    return '★'.repeat(fullStars) + (halfStar ? '½' : '') + '☆'.repeat(emptyStars);
  }

  getFullStars(rating: number): string {
    return '★'.repeat(Math.floor(rating)) + '☆'.repeat(5 - Math.floor(rating));
  }

  goBack(): void {
    this.router.navigate(['/products']);
  }

  getImageUrl(imageName: string): string {
    if (!imageName) {
      return 'assets/images/placeholder.jpg';
    }
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'assets/images/placeholder.jpg';
  }

  writeReview(): void {
    if (!this.isLoggedIn) {
      this.snackBar.open('Please login to write a review.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }
    this.toggleReviewForm();
  }
}