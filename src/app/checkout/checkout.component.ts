// src/app/checkout/checkout.component.ts
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from '../cart/cart.service';
import { OrderService } from '../order/order.service';
import { AuthService } from '../auth/auth.service';
import { Product } from '../models/product';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
  styleUrls: ['./checkout.component.css']
})
export class CheckoutComponent implements OnInit {
  cartItems: Product[] = [];
  totalPrice: number = 0;
  totalItems: number = 0;
  loading: boolean = false;
  orderPlaced: boolean = false;
  orderNumber: string = '';
  orderError: string | null = null;

  checkoutForm: FormGroup;

  shippingMethods = [
    { id: 'standard', name: 'Standard Delivery', price: 99, days: '3-5 business days' },
    { id: 'express', name: 'Express Delivery', price: 199, days: '1-2 business days' },
    { id: 'same-day', name: 'Same Day Delivery', price: 299, days: 'Within 24 hours' }
  ];

  paymentMethods = [
    { id: 'cod', name: 'Cash on Delivery', icon: 'payments' },
    { id: 'gcash', name: 'GCash', icon: 'phone_android' },
    { id: 'paypal', name: 'PayPal', icon: 'payment' },
    { id: 'credit', name: 'Credit/Debit Card', icon: 'credit_card' }
  ];

  constructor(
    private cartService: CartService,
    private orderService: OrderService,
    private router: Router,
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private authService: AuthService
  ) {
    this.checkoutForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, Validators.pattern('^[0-9]{10,11}$')]],
      address: ['', [Validators.required, Validators.minLength(10)]],
      city: ['', [Validators.required]],
      province: ['', [Validators.required]],
      zipCode: ['', [Validators.required, Validators.pattern('^[0-9]{4}$')]],
      shippingMethod: ['standard', [Validators.required]],
      paymentMethod: ['cod', [Validators.required]],
      agreeTerms: [false, [Validators.requiredTrue]]
    });
  }

  ngOnInit(): void {
    if (!this.authService.isLoggedIn()) {
      this.snackBar.open('Please login to checkout', 'Close', { duration: 3000 });
      this.router.navigate(['/login']);
      return;
    }
    this.loadCart();
  }

  loadCart(): void {
    this.cartService.getCartItems().subscribe({
      next: (data) => {
        this.cartItems = data;
        this.calculateTotals();
        
        if (this.cartItems.length === 0) {
          this.router.navigate(['/cart']);
        }
      },
      error: (error) => {
        console.error('Error loading cart:', error);
        this.router.navigate(['/cart']);
      }
    });
  }

  calculateTotals(): void {
    this.totalPrice = this.cartItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    this.totalItems = this.cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }

  getShippingPrice(): number {
    const method = this.checkoutForm.get('shippingMethod')?.value;
    const selected = this.shippingMethods.find(m => m.id === method);
    return selected ? selected.price : 0;
  }

  getTotalWithShipping(): number {
    return this.totalPrice + this.getShippingPrice();
  }

  getImageUrl(imageName: string): string {
    if (!imageName) return 'assets/images/placeholder.jpg';
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  placeOrder(): void {
    if (this.checkoutForm.invalid) {
      Object.keys(this.checkoutForm.controls).forEach(key => {
        this.checkoutForm.get(key)?.markAsTouched();
      });
      this.snackBar.open('Please fill in all required fields', 'Close', { duration: 3000 });
      return;
    }

    this.loading = true;
    this.orderError = null;

    const formValues = this.checkoutForm.value;
    
    // ✅ Get storeId from first product (if exists)
    let storeId = null;
    if (this.cartItems.length > 0 && this.cartItems[0].storeId) {
      storeId = this.cartItems[0].storeId;
    }

    const orderData = {
      firstName: formValues.firstName,
      lastName: formValues.lastName,
      email: formValues.email,
      phone: formValues.phone,
      address: formValues.address,
      city: formValues.city,
      province: formValues.province,
      zipCode: formValues.zipCode,
      shippingFee: this.getShippingPrice(),
      paymentMethod: formValues.paymentMethod,
      storeId: storeId // ✅ Add storeId to order
    };

    console.log('📦 Order Data:', orderData);
    console.log('🛒 Cart Items:', this.cartItems);

    this.orderService.createOrder(orderData, this.cartItems).subscribe({
      next: (order) => {
        console.log('✅ Order created:', order);
        this.orderNumber = order.orderNumber || order.id;
        this.orderPlaced = true;
        this.loading = false;
        
        this.cartService.clearCart().subscribe();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        this.snackBar.open('Order placed successfully! 🎉', 'Close', { duration: 3000 });
      },
      error: (error) => {
        console.error('❌ Error placing order:', error);
        this.loading = false;
        this.orderError = error.message || 'Failed to place order. Please try again.';
        this.snackBar.open(this.orderError ?? 'Failed to place order', 'Close', { duration: 3000 });
      }
    });
  }

  continueShopping(): void {
    this.router.navigate(['/products']);
  }

  viewOrder(): void {
    this.router.navigate(['/orders', this.orderNumber]);
  }

  getErrorMessage(field: string): string {
    const control = this.checkoutForm.get(field);
    if (control?.touched && control?.errors) {
      const errors = control.errors;
      if (errors['required']) return 'This field is required';
      if (errors['email']) return 'Please enter a valid email address';
      if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} characters required`;
      if (errors['pattern']) {
        if (field === 'phone') return 'Please enter a valid phone number (10-11 digits)';
        if (field === 'zipCode') return 'Please enter a valid 4-digit zip code';
      }
    }
    return '';
  }

  isFormValid(): boolean {
    return this.checkoutForm.valid && this.cartItems.length > 0;
  }
}