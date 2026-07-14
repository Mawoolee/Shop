// src/app/order/orders-list/orders-list.component.ts
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { OrderService } from '../order.service';
import { Order, OrderStatus, OrderStatusLabels, OrderStatusColors } from '../../models/order';

@Component({
  selector: 'app-orders-list',
  templateUrl: './orders-list.component.html',
  styleUrls: ['./orders-list.component.css']
})
export class OrdersListComponent implements OnInit {
  orders: Order[] = [];
  filteredOrders: Order[] = [];
  loading: boolean = true;
  error: string | null = null;
  
  statusFilter: OrderStatus | 'all' = 'all';
  statusLabels = OrderStatusLabels;
  statusColors = OrderStatusColors;
  statusOptions: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

  constructor(
    private router: Router,
    private orderService: OrderService
  ) { }

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.loading = true;
    this.error = null;
    
    this.orderService.getOrders().subscribe({
      next: (data) => {
        this.orders = data;
        this.applyFilter();
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading orders:', error);
        this.error = 'Failed to load orders';
        this.loading = false;
      }
    });
  }

  applyFilter(): void {
    if (this.statusFilter === 'all') {
      this.filteredOrders = this.orders;
    } else {
      this.filteredOrders = this.orders.filter(o => o.status === this.statusFilter);
    }
  }

  onStatusFilterChange(status: OrderStatus | 'all'): void {
    this.statusFilter = status;
    this.applyFilter();
  }

  viewOrder(orderId: string): void {
    this.router.navigate(['/orders', orderId]);
  }

  getOrderStatusColor(status: OrderStatus): string {
    return this.statusColors[status] || '#666';
  }

  getOrderStatusLabel(status: OrderStatus): string {
    return this.statusLabels[status] || status;
  }

  getImageUrl(imageName: string): string {
    if (!imageName) return 'assets/images/placeholder.jpg';
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  formatDate(date: Date | string): string {
    if (!date) return '';
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }
}