// cart/cart-list/cart-list.component.ts
import { Component, OnInit } from '@angular/core';
import { CartService } from '../cart.service';
import { Product } from 'src/app/models/product';
import { Router } from '@angular/router'

@Component({
  selector: 'app-cart-list',
  templateUrl: './cart-list.component.html',
  styleUrls: ['./cart-list.component.css']
})
export class CartListComponent implements OnInit {

  cartItems: Product[] = [];
  totalPrice: number = 0;
  totalItems: number = 0;
  
  constructor(
    private cartService: CartService,
    private router: Router
) { }

  ngOnInit(): void {
    this.loadCart();
  }

  loadCart(): void {
    this.cartService.getCartItems().subscribe(data => {
      console.log('Cart items loaded:', data);
      this.cartItems = data;
      this.calculateTotals();
    });
  }

  calculateTotals(): void {
    this.totalPrice = this.cartItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    this.totalItems = this.cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
    console.log('Total price:', this.totalPrice);
    console.log('Total items:', this.totalItems);
  }

  removeItem(productId: number): void {
    console.log('Removing item:', productId);
    this.cartService.removeFromCart(productId).subscribe(() => {
      this.loadCart();
    });
  }

  updateQuantity(productId: number, newQuantity: number): void {
    if (newQuantity < 1) {
      this.removeItem(productId);
    } else {
      this.cartService.updateQuantity(productId, newQuantity).subscribe(() => {
        this.loadCart();
      });
    }
  }

  clearCart(): void {
    console.log('Clearing cart');
    this.cartService.clearCart().subscribe(() => {
      this.cartItems = [];
      this.totalPrice = 0;
      this.totalItems = 0;
    });
  }

  checkout(): void {
    console.log('Proceeding to checkout with total:', this.totalPrice);
    console.log('Total items:', this.totalItems);
  }
  goToCheckout(): void {
  if (this.cartItems.length > 0) {
    this.router.navigate(['/checkout']);
  }
}
}