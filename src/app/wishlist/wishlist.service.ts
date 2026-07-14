// src/app/wishlist/wishlist.service.ts
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Product } from '../models/product';

@Injectable({
  providedIn: 'root'
})
export class WishlistService {
  private wishlistItems: Product[] = [];
  private wishlistSubject = new BehaviorSubject<Product[]>([]);

  constructor() {
    // Load wishlist from localStorage
    const savedWishlist = localStorage.getItem('wishlist');
    if (savedWishlist) {
      try {
        this.wishlistItems = JSON.parse(savedWishlist);
        this.wishlistSubject.next(this.wishlistItems);
      } catch (e) {
        console.error('Error loading wishlist:', e);
      }
    }
  }

  getWishlistItems(): Observable<Product[]> {
    return this.wishlistSubject.asObservable();
  }

  addToWishlist(product: Product): Observable<void> {
    const existingItem = this.wishlistItems.find(item => item.id === product.id);
    
    if (!existingItem) {
      this.wishlistItems.push({ ...product });
      this.wishlistSubject.next([...this.wishlistItems]);
      localStorage.setItem('wishlist', JSON.stringify(this.wishlistItems));
      console.log('Added to wishlist:', product.name);
    }
    
    return new Observable(observer => {
      observer.next();
      observer.complete();
    });
  }

  removeFromWishlist(productId: number): Observable<void> {
    this.wishlistItems = this.wishlistItems.filter(item => item.id !== productId);
    this.wishlistSubject.next([...this.wishlistItems]);
    localStorage.setItem('wishlist', JSON.stringify(this.wishlistItems));
    return new Observable(observer => {
      observer.next();
      observer.complete();
    });
  }

  isInWishlist(productId: number): boolean {
    return this.wishlistItems.some(item => item.id === productId);
  }

  clearWishlist(): Observable<void> {
    this.wishlistItems = [];
    this.wishlistSubject.next([]);
    localStorage.removeItem('wishlist');
    return new Observable(observer => {
      observer.next();
      observer.complete();
    });
  }

  getWishlistCount(): number {
    return this.wishlistItems.length;
  }
}