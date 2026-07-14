// src/app/home/home.component.ts

import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ProductService } from '../product/product.service';
import { CartService } from '../cart/cart.service';
import { AuthService } from '../auth/auth.service';
import { Product } from '../models/product';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  featuredProducts: Product[] = [];
  justForYouProducts: Product[] = [];
  trendingProducts: Product[] = [];
  loading: boolean = true;
  error: string | null = null;
  
  private readonly FALLBACK_IMAGE = 'https://via.placeholder.com/200/CCCCCC/666666?text=No+Image';

  constructor(
    private productService: ProductService,
    private cartService: CartService,
    private router: Router,
    public authService: AuthService,
    private snackBar: MatSnackBar
  ) { }

  ngOnInit(): void {
    // ✅ Redirect store owners to store dashboard
    if (this.authService.isStoreOwner()) {
      this.router.navigate(['/store-dashboard']);
      return;
    }
    // ✅ Admin can still view home page but with admin options
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading = true;
    this.error = null;
    
    this.productService.getProducts().subscribe({
      next: (data) => {
        console.log('All products loaded:', data.length);
        this.justForYouProducts = this.getRandomProducts(data, 8);
        this.trendingProducts = this.getTopRatedProducts(data, 6);
        this.featuredProducts = this.getRandomProducts(data, 4);
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading products:', error);
        this.error = 'Failed to load products. Please try again.';
        this.loading = false;
      }
    });
  }

  getRandomProducts(products: Product[], count: number): Product[] {
    if (!products || products.length === 0) {
      return [];
    }
    const shuffled = [...products];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
  }

  getTopRatedProducts(products: Product[], count: number): Product[] {
    if (!products || products.length === 0) {
      return [];
    }
    return [...products]
      .filter(p => p.rating && p.rating >= 4.0)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, count);
  }

  // ✅ FIX: View product - allow all users
  viewProduct(id: number | string | undefined): void {
    console.log('🔍 Viewing product with ID:', id);
    
    if (!id) {
      console.error('❌ Product ID is undefined');
      return;
    }
    
    // ✅ Always navigate regardless of role
    this.router.navigate(['/products', id]);
  }

  // ✅ FIX: Add to cart with better checks
  addToCart(product: Product, event: Event): void {
    event.stopPropagation();
    
    // ✅ Check if user is logged in
    if (!this.authService.isLoggedIn()) {
      this.snackBar.open('Please login to add items to your cart.', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }
    
    // ✅ Check if user is store owner or admin (they can't buy)
    if (this.authService.isStoreOwner()) {
      this.snackBar.open('Store owners cannot purchase items.', 'Close', { duration: 3000 });
      return;
    }
    
    if (this.authService.isAdmin()) {
      this.snackBar.open('Admins cannot purchase items.', 'Close', { duration: 3000 });
      return;
    }
    
    // ✅ Add to cart
    this.cartService.addToCart(product).subscribe({
      next: () => {
        this.snackBar.open(`${product.name} added to cart!`, 'Close', { duration: 3000 });
        console.log('Product added to cart:', product.name);
      },
      error: (error) => {
        console.error('Error adding to cart:', error);
        this.snackBar.open('Error adding to cart', 'Close', { duration: 3000 });
      }
    });
  }

  getImageUrl(imageName: string): string {
    if (!imageName) {
      return this.FALLBACK_IMAGE;
    }
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = this.FALLBACK_IMAGE;
  }

  getStarRating(rating: number): string {
    if (!rating) return '☆☆☆☆☆';
    return '★'.repeat(Math.floor(rating)) + '☆'.repeat(5 - Math.floor(rating));
  }

  viewAllProducts(): void {
    // ✅ Allow navigation regardless of role
    this.router.navigate(['/products']);
  }

  isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  isStoreOwner(): boolean {
    return this.authService.isStoreOwner();
  }
}