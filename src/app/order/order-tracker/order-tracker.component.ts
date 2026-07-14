// src/app/order/order-tracker/order-tracker.component.ts
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { OrderService } from '../order.service';
import { Order, OrderStatus, OrderStatusLabels, OrderStatusColors, OrderStatusIcons } from '../../models/order';

@Component({
  selector: 'app-order-tracker',
  templateUrl: './order-tracker.component.html',
  styleUrls: ['./order-tracker.component.css']
})
export class OrderTrackerComponent implements OnInit {
  order: Order | undefined;
  loading: boolean = true;
  error: string | null = null;
  orderId: string = '';
  
  statusLabels = OrderStatusLabels;
  statusColors = OrderStatusColors;
  statusIcons = OrderStatusIcons;

  // Status steps for tracking timeline - use OrderStatus type
  statusSteps: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private orderService: OrderService
  ) { }

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.orderId = params['id'];
      if (this.orderId) {
        this.loadOrder();
      } else {
        this.loadAllOrders();
      }
    });
  }

  loadOrder(): void {
    this.loading = true;
    this.error = null;
    
    this.orderService.getOrder(this.orderId).subscribe({
      next: (data) => {
        if (data) {
          this.order = data;
          this.loading = false;
        } else {
          this.error = 'Order not found';
          this.loading = false;
        }
      },
      error: (error) => {
        console.error('Error loading order:', error);
        this.error = 'Failed to load order details';
        this.loading = false;
      }
    });
  }

  loadAllOrders(): void {
    this.router.navigate(['/orders']);
  }

  getStatusIndex(status: OrderStatus): number {
    return this.statusSteps.indexOf(status);
  }

  isStepComplete(step: OrderStatus, currentStatus: OrderStatus): boolean {
    const stepIndex = this.statusSteps.indexOf(step);
    const currentIndex = this.statusSteps.indexOf(currentStatus);
    return stepIndex <= currentIndex;
  }

  isStepActive(step: OrderStatus, currentStatus: OrderStatus): boolean {
    return this.statusSteps.indexOf(step) === this.statusSteps.indexOf(currentStatus);
  }

  getOrderStatusColor(status: OrderStatus): string {
    return this.statusColors[status] || '#666';
  }

  getOrderStatusLabel(status: OrderStatus): string {
    return this.statusLabels[status] || status;
  }

  getOrderStatusIcon(status: OrderStatus): string {
    return this.statusIcons[status] || 'help';
  }

  getStatusProgress(status: OrderStatus): number {
    const currentIndex = this.statusSteps.indexOf(status);
    const totalSteps = this.statusSteps.length - 1;
    return (currentIndex / totalSteps) * 100;
  }

  formatDate(date: Date | string): string {
    if (!date) return '';
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getImageUrl(imageName: string): string {
    if (!imageName) return 'assets/images/placeholder.jpg';
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  cancelOrder(): void {
    if (this.order && confirm('Are you sure you want to cancel this order?')) {
      this.orderService.cancelOrder(this.order.id).subscribe({
        next: (updatedOrder) => {
          if (updatedOrder) {
            this.order = updatedOrder;
            alert('Order cancelled successfully');
          }
        },
        error: (error) => {
          console.error('Error cancelling order:', error);
          alert('Failed to cancel order. Please try again.');
        }
      });
    }
  }

  goBack(): void {
    this.router.navigate(['/orders']);
  }

  trackOrder(): void {
    alert('Tracking details sent to your email.');
  }

  getTotalItems(): number {
    if (!this.order) return 0;
    return this.order.items.reduce((sum, item) => sum + item.quantity, 0);
  }
}