// src/app/wishlist/wishlist-page/wishlist-page.component.ts
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { WishlistService } from '../wishlist.service';
import { CartService } from 'src/app/cart/cart.service';
import { Product } from 'src/app/models/product';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-wishlist-page',
  templateUrl: './wishlist-page.component.html',
  styleUrls: ['./wishlist-page.component.css']
})
export class WishlistPageComponent implements OnInit {
  wishlistItems: Product[] = [];
  loading: boolean = true;
  error: string | null = null;
  private readonly FALLBACK_IMAGE = 'https://via.placeholder.com/200/CCCCCC/666666?text=No+Image';

  constructor(
    private wishlistService: WishlistService,
    private cartService: CartService,
    private router: Router,
    private snackBar: MatSnackBar
  ) { }

  ngOnInit(): void {
    this.loadWishlist();
  }

  loadWishlist(): void {
    this.loading = true;
    this.error = null;
    
    this.wishlistService.getWishlistItems().subscribe({
      next: (data) => {
        this.wishlistItems = data;
        this.loading = false;
        console.log('Wishlist items:', this.wishlistItems.length);
      },
      error: (error) => {
        console.error('Error loading wishlist:', error);
        this.error = 'Failed to load wishlist';
        this.loading = false;
      }
    });
  }

  removeFromWishlist(productId: number): void {
    this.wishlistService.removeFromWishlist(productId).subscribe({
      next: () => {
        this.wishlistItems = this.wishlistItems.filter(item => item.id !== productId);
        this.snackBar.open('Removed from wishlist', 'Close', { duration: 2000 });
      }
    });
  }

  addToCart(product: Product): void {
    this.cartService.addToCart(product).subscribe({
      next: () => {
        this.snackBar.open(`${product.name} added to cart!`, 'Close', { duration: 3000 });
      },
      error: (error) => {
        console.error('Error adding to cart:', error);
        this.snackBar.open('Failed to add item to cart', 'Close', { duration: 3000 });
      }
    });
  }

  viewProduct(id: number): void {
    this.router.navigate(['/products', id]);
  }

  getImageUrl(imageName: string): string {
    if (!imageName) return this.FALLBACK_IMAGE;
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
    return '★'.repeat(Math.floor(rating)) + '☆'.repeat(5 - Math.floor(rating));
  }

  clearWishlist(): void {
    if (this.wishlistItems.length === 0) return;
    
    if (confirm('Are you sure you want to clear your wishlist?')) {
      this.wishlistService.clearWishlist().subscribe({
        next: () => {
          this.wishlistItems = [];
          this.snackBar.open('Wishlist cleared', 'Close', { duration: 2000 });
        }
      });
    }
  }

  continueShopping(): void {
    this.router.navigate(['/products']);
  }
}