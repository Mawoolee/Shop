// src/app/cart/cart.service.ts
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { Product } from '../models/product';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private cartItems: Product[] = [];
  private cartSubject = new BehaviorSubject<Product[]>([]);

  constructor() {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      try {
        this.cartItems = JSON.parse(savedCart);
        this.cartSubject.next(this.cartItems);
      } catch (e) {
        console.error('Error loading cart from localStorage:', e);
      }
    }
  }

  getCartItems(): Observable<Product[]> {
    return this.cartSubject.asObservable();
  }

  addToCart(product: Product): Observable<void> {
    const existingItem = this.cartItems.find(item => item.id === product.id);
    
    if (existingItem) {
      existingItem.quantity = (existingItem.quantity || 1) + (product.quantity || 1);
    } else {
      this.cartItems.push({ ...product, quantity: product.quantity || 1 });
    }
    
    this.cartSubject.next([...this.cartItems]);
    localStorage.setItem('cart', JSON.stringify(this.cartItems));
    
    return of(void 0);
  }

  removeFromCart(productId: number): Observable<void> {
    this.cartItems = this.cartItems.filter(item => item.id !== productId);
    this.cartSubject.next([...this.cartItems]);
    localStorage.setItem('cart', JSON.stringify(this.cartItems));
    return of(void 0);
  }

  clearCart(): Observable<void> {
    this.cartItems = [];
    this.cartSubject.next([]);
    localStorage.removeItem('cart');
    return of(void 0);
  }

  updateQuantity(productId: number, newQuantity: number): Observable<void> {
    const item = this.cartItems.find(item => item.id === productId);
    if (item) {
      if (newQuantity <= 0) {
        return this.removeFromCart(productId);
      }
      item.quantity = newQuantity;
      this.cartSubject.next([...this.cartItems]);
      localStorage.setItem('cart', JSON.stringify(this.cartItems));
    }
    return of(void 0);
  }

  getTotalItems(): number {
    return this.cartItems.reduce((total, item) => total + (item.quantity || 1), 0);
  }

  getTotalPrice(): number {
    return this.cartItems.reduce((total, item) => total + (item.price * (item.quantity || 1)), 0);
  }
}