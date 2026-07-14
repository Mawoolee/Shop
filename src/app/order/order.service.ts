// src/app/order/order.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { Order, OrderStatus, TrackingInfo } from '../models/order';
import { Product } from '../models/product';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private apiUrl = environment.apiUrl + '/orders';
  private orders: Order[] = [];
  private ordersSubject = new BehaviorSubject<Order[]>([]);
  private orderUpdateSubject = new BehaviorSubject<Order | null>(null);
  orderUpdate$ = this.orderUpdateSubject.asObservable();

  // ✅ Track pending requests to prevent duplicates
  private pendingRequests = new Map<string, boolean>();

  constructor(private http: HttpClient) {
    const savedOrders = localStorage.getItem('orders');
    if (savedOrders) {
      try {
        this.orders = JSON.parse(savedOrders);
        this.ordersSubject.next(this.orders);
      } catch (e) {
        console.error('Error loading orders:', e);
      }
    }
    if (this.orders.length === 0) {
      this.createDemoOrders();
    }
  }

  getOrders(): Observable<Order[]> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get<any>(`${this.apiUrl}/my`, { headers }).pipe(
      tap((response: any) => {
        if (response.success) {
          this.orders = response.orders || [];
          this.ordersSubject.next(this.orders);
          localStorage.setItem('orders', JSON.stringify(this.orders));
        }
      }),
      map((response: any) => response.orders || []),
      catchError((error) => {
        console.warn('Backend not available, using localStorage data');
        return of(this.orders);
      })
    );
  }

  // ✅ Enhanced getOrder with forceRefresh parameter
  getOrder(orderId: string, forceRefresh: boolean = false): Observable<Order | undefined> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    // ✅ If forceRefresh, always fetch from API
    if (forceRefresh) {
      console.log('🔄 Force refreshing order:', orderId);
      return this.http.get<any>(`${this.apiUrl}/${orderId}`, { headers }).pipe(
        tap((response: any) => {
          if (response.success) {
            const order = response.order;
            if (order && order.tracking) {
              order.tracking = this.removeDuplicateTracking(order.tracking);
            }
            
            const index = this.orders.findIndex(o => o.id === orderId || o._id === orderId);
            if (index !== -1) {
              this.orders[index] = order;
            } else {
              this.orders.push(order);
            }
            this.ordersSubject.next(this.orders);
            localStorage.setItem('orders', JSON.stringify(this.orders));
            
            // ✅ Emit real-time update
            this.orderUpdateSubject.next(order);
          }
        }),
        map((response: any) => response.order),
        catchError((error) => {
          console.warn('⚠️ Backend not available for force refresh, using localStorage data');
          const order = this.orders.find(o => o.id === orderId || o._id === orderId);
          return of(order);
        })
      );
    }
    
    // ✅ Original behavior with cache
    return this.http.get<any>(`${this.apiUrl}/${orderId}`, { headers }).pipe(
      tap((response: any) => {
        if (response.success) {
          const order = response.order;
          if (order && order.tracking) {
            order.tracking = this.removeDuplicateTracking(order.tracking);
          }
          
          const index = this.orders.findIndex(o => o.id === orderId || o._id === orderId);
          if (index !== -1) {
            this.orders[index] = order;
          } else {
            this.orders.push(order);
          }
          this.ordersSubject.next(this.orders);
          localStorage.setItem('orders', JSON.stringify(this.orders));
          
          // ✅ Emit real-time update
          this.orderUpdateSubject.next(order);
        }
      }),
      map((response: any) => response.order),
      catchError((error) => {
        console.warn('⚠️ Backend not available, using localStorage data');
        const order = this.orders.find(o => o.id === orderId || o._id === orderId);
        return of(order);
      })
    );
  }

  getStoreOrders(storeId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    const url = `${this.apiUrl}/store/${storeId}`;
    console.log('📡 Fetching store orders:', url);
    
    return this.http.get<any>(url, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store orders response:', response);
      }),
      map((response: any) => {
        if (response && response.success) {
          // ✅ Remove duplicate tracking entries from all orders
          if (response.orders && Array.isArray(response.orders)) {
            response.orders = response.orders.map((order: Order) => {
              if (order.tracking) {
                order.tracking = this.removeDuplicateTracking(order.tracking);
              }
              return order;
            });
          }
          return response;
        }
        return { success: true, orders: [] };
      }),
      catchError((error) => {
        console.error('❌ Error fetching store orders:', error);
        return of({ success: false, orders: [] });
      })
    );
  }

  createOrder(orderData: any, cartItems: Product[]): Observable<Order> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const orderPayload = {
      items: cartItems.map(item => ({
        productId: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity || 1,
        imageUrl: item.imageUrl,
        subtotal: item.price * (item.quantity || 1)
      })),
      total: cartItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0),
      shippingFee: orderData.shippingFee || 0,
      grandTotal: cartItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0) + (orderData.shippingFee || 0),
      shippingAddress: {
        firstName: orderData.firstName,
        lastName: orderData.lastName,
        address: orderData.address,
        city: orderData.city,
        province: orderData.province,
        zipCode: orderData.zipCode,
        phone: orderData.phone,
        email: orderData.email
      },
      paymentMethod: orderData.paymentMethod
    };

    return this.http.post<any>(`${this.apiUrl}`, orderPayload, { headers }).pipe(
      tap((response: any) => {
        if (response.success) {
          const order = response.order;
          if (!order.createdAt) {
            order.createdAt = new Date();
          }
          this.orders.unshift(order);
          this.ordersSubject.next(this.orders);
          localStorage.setItem('orders', JSON.stringify(this.orders));
          
          // ✅ Emit real-time update
          this.orderUpdateSubject.next(order);
        }
      }),
      map((response: any) => response.order),
      catchError((error) => {
        console.error('❌ Error creating order:', error);
        return throwError(() => error);
      })
    );
  }

  updateOrderStatus(orderId: string, status: OrderStatus): Observable<Order | undefined> {
    // Delegate to internal implementation which handles pending request tracking
    return this.updateOrderStatusInternal(orderId, status);
  }

  // ✅ Internal implementation with request tracking
  private updateOrderStatusInternal(orderId: string, status: OrderStatus): Observable<Order | undefined> {
    const token = localStorage.getItem('token');
    console.log('🔄 updateOrderStatus called with:');
    console.log('  orderId:', orderId);
    console.log('  status:', status);
    
    if (!orderId) {
      console.error('❌ Order ID is undefined!');
      return throwError(() => new Error('Order ID is required'));
    }
    
    if (!token) {
      console.error('❌ No token found!');
      return throwError(() => new Error('Not authenticated'));
    }
    
    // ✅ Check if there's already a pending request for this order
    const requestKey = `${orderId}_${status}`;
    if (this.pendingRequests.has(requestKey)) {
      console.warn('⚠️ Duplicate request detected, ignoring:', requestKey);
      return throwError(() => new Error('Duplicate request. Please wait.'));
    }
    
    // ✅ Mark request as pending
    this.pendingRequests.set(requestKey, true);
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const url = `${this.apiUrl}/${orderId}/status`;
    console.log('📡 URL:', url);
    
    return this.http.put<any>(url, { status }, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Update order status response:', response);
      }),
      map((response: any) => {
        // ✅ Remove from pending requests
        this.pendingRequests.delete(requestKey);
        
        if (response && response.success) {
          const order = response.order;
          if (order) {
            // ✅ Remove duplicate tracking entries
            if (order.tracking && order.tracking.length > 0) {
              const uniqueTracking = this.removeDuplicateTracking(order.tracking);
              order.tracking = uniqueTracking;
            }
            
            // Update local cache
            const index = this.orders.findIndex(o => o.id === orderId || o._id === orderId);
            if (index !== -1) {
              this.orders[index] = order;
            } else {
              this.orders.push(order);
            }
            this.ordersSubject.next(this.orders);
            localStorage.setItem('orders', JSON.stringify(this.orders));
            
            // ✅ Emit real-time update
            this.orderUpdateSubject.next(order);
          }
          return order;
        }
        throw new Error(response?.message || 'Failed to update order status');
      }),
      catchError((error) => {
        // ✅ Remove from pending requests on error
        this.pendingRequests.delete(requestKey);
        console.error('❌ Error updating order status:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Helper methods for status transitions
  confirmOrder(orderId: string): Observable<Order | undefined> {
    return this.updateOrderStatus(orderId, 'confirmed');
  }

  processOrder(orderId: string): Observable<Order | undefined> {
    return this.updateOrderStatus(orderId, 'processing');
  }

  shipOrder(orderId: string): Observable<Order | undefined> {
    return this.updateOrderStatus(orderId, 'shipped');
  }

  deliverOrder(orderId: string): Observable<Order | undefined> {
    return this.updateOrderStatus(orderId, 'delivered');
  }

  cancelOrder(orderId: string): Observable<Order | undefined> {
    return this.updateOrderStatus(orderId, 'cancelled');
  }

  // ✅ Rate product
  rateProduct(orderId: string, productId: number, rating: number, comment: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    return this.http.post<any>(`${this.apiUrl}/${orderId}/rate`, 
      { productId, rating, comment }, 
      { headers }
    ).pipe(
      tap((response: any) => {
        console.log('✅ Product rated:', response);
      }),
      catchError((error) => {
        console.error('❌ Error rating product:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Verify order status
  verifyOrderStatus(orderId: string, expectedStatus: OrderStatus): Observable<boolean> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get<any>(`${this.apiUrl}/${orderId}`, { headers }).pipe(
      map((response: any) => {
        if (response && response.success && response.order) {
          const currentStatus = response.order.status;
          const isCorrect = currentStatus === expectedStatus;
          console.log(`🔍 Verifying order ${orderId}: expected=${expectedStatus}, actual=${currentStatus}, match=${isCorrect}`);
          return isCorrect;
        }
        return false;
      }),
      catchError((error) => {
        console.error('❌ Error verifying order status:', error);
        return of(false);
      })
    );
  }

  // ✅ Helper method to remove duplicate tracking entries
  private removeDuplicateTracking(tracking: TrackingInfo[]): TrackingInfo[] {
    if (!tracking || tracking.length === 0) return tracking;
    
    const uniqueMap = new Map<string, TrackingInfo>();
    
    tracking.forEach(entry => {
      // Create a unique key based on status + date (rounded to minute)
      const date = new Date(entry.date);
      const roundedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), 0);
      const key = `${entry.status}_${roundedDate.getTime()}`;
      
      // Only keep the first occurrence of each status per minute
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, entry);
      }
    });
    
    // Convert back to array and sort by date
    return Array.from(uniqueMap.values()).sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );
  }

  private generateTracking(status: OrderStatus): TrackingInfo[] {
    const tracking: TrackingInfo[] = [];
    const now = new Date();
    
    const statusMap: Record<OrderStatus, { date: Date, status: string, description: string, location: string }> = {
      'pending': {
        date: now,
        status: 'Order Placed',
        description: 'Your order has been placed and is awaiting confirmation.',
        location: 'System'
      },
      'confirmed': {
        date: new Date(now.getTime() + 3600000),
        status: 'Order Confirmed',
        description: 'Your order has been confirmed and is being prepared.',
        location: 'Warehouse'
      },
      'processing': {
        date: new Date(now.getTime() + 7200000),
        status: 'Processing',
        description: 'Your order is being packed and prepared for shipping.',
        location: 'Warehouse'
      },
      'shipped': {
        date: new Date(now.getTime() + 14400000),
        status: 'Shipped',
        description: 'Your order has been shipped and is on its way.',
        location: 'Shipping Center'
      },
      'delivered': {
        date: new Date(now.getTime() + 21600000),
        status: 'Delivered',
        description: 'Your order has been delivered successfully.',
        location: 'Your Address'
      },
      'cancelled': {
        date: now,
        status: 'Cancelled',
        description: 'Your order has been cancelled.',
        location: 'System'
      }
    };
    
    const entry = statusMap[status];
    if (entry) {
      tracking.push({
        date: entry.date,
        status: entry.status,
        description: entry.description,
        location: entry.location,
        note: '',
        timestamp: entry.date
      });
    }
    
    return tracking;
  }

  private saveOrders(): void {
    localStorage.setItem('orders', JSON.stringify(this.orders));
  }

  createDemoOrders(): void {
    const now = new Date();
    const demoOrders: Order[] = [
      {
        id: 'ORD-12345678',
        orderNumber: 'ORD-12345678',
        date: new Date(now.getTime() - 86400000 * 2),
        createdAt: new Date(now.getTime() - 86400000 * 2),
        updatedAt: new Date(now.getTime() - 86400000 * 2),
        status: 'delivered',
        items: [
          {
            productId: 1,
            name: 'iPhone 15',
            price: 69999,
            quantity: 1,
            imageUrl: 'Iphone15.png',
            subtotal: 69999
          }
        ],
        total: 69999,
        shippingFee: 99,
        grandTotal: 70098,
        shippingAddress: {
          firstName: 'Juan',
          lastName: 'Dela Cruz',
          address: '123 Example Street',
          city: 'Manila',
          province: 'Metro Manila',
          zipCode: '1000',
          phone: '09123456789',
          email: 'juan@email.com'
        },
        paymentMethod: 'cod',
        tracking: [
          {
            date: new Date(now.getTime() - 86400000 * 2),
            status: 'Order Placed',
            description: 'Order placed successfully.',
            location: 'System',
            note: '',
            timestamp: new Date(now.getTime() - 86400000 * 2)
          },
          {
            date: new Date(now.getTime() - 86400000 * 1.8),
            status: 'Order Confirmed',
            description: 'Order confirmed by seller.',
            location: 'Warehouse',
            note: '',
            timestamp: new Date(now.getTime() - 86400000 * 1.8)
          },
          {
            date: new Date(now.getTime() - 86400000 * 1.5),
            status: 'Processing',
            description: 'Order is being packed.',
            location: 'Warehouse',
            note: '',
            timestamp: new Date(now.getTime() - 86400000 * 1.5)
          },
          {
            date: new Date(now.getTime() - 86400000 * 1),
            status: 'Shipped',
            description: 'Order is on its way.',
            location: 'Shipping Center',
            note: '',
            timestamp: new Date(now.getTime() - 86400000 * 1)
          },
          {
            date: new Date(now.getTime() - 3600000),
            status: 'Delivered',
            description: 'Order delivered to your address.',
            location: 'Your Address',
            note: '',
            timestamp: new Date(now.getTime() - 3600000)
          }
        ],
        _id: ''
      },
      {
        id: 'ORD-87654321',
        orderNumber: 'ORD-87654321',
        date: new Date(now.getTime() - 86400000),
        createdAt: new Date(now.getTime() - 86400000),
        updatedAt: new Date(now.getTime() - 86400000),
        status: 'shipped',
        items: [
          {
            productId: 2,
            name: 'JBL Speaker',
            price: 4999,
            quantity: 1,
            imageUrl: 'JBL.png',
            subtotal: 4999
          },
          {
            productId: 3,
            name: 'Mechanical Keyboard',
            price: 3299,
            quantity: 1,
            imageUrl: 'Keyboard.png',
            subtotal: 3299
          }
        ],
        total: 8298,
        shippingFee: 199,
        grandTotal: 8497,
        shippingAddress: {
          firstName: 'Maria',
          lastName: 'Santos',
          address: '456 Another Street',
          city: 'Quezon City',
          province: 'Metro Manila',
          zipCode: '1100',
          phone: '09876543210',
          email: 'maria@email.com'
        },
        paymentMethod: 'gcash',
        tracking: [
          {
            date: new Date(now.getTime() - 86400000),
            status: 'Order Placed',
            description: 'Order placed successfully.',
            location: 'System',
            note: '',
            timestamp: new Date(now.getTime() - 86400000)
          },
          {
            date: new Date(now.getTime() - 86400000 * 0.8),
            status: 'Order Confirmed',
            description: 'Order confirmed by seller.',
            location: 'Warehouse',
            note: '',
            timestamp: new Date(now.getTime() - 86400000 * 0.8)
          },
          {
            date: new Date(now.getTime() - 86400000 * 0.5),
            status: 'Processing',
            description: 'Order is being packed.',
            location: 'Warehouse',
            note: '',
            timestamp: new Date(now.getTime() - 86400000 * 0.5)
          },
          {
            date: new Date(now.getTime() - 3600000),
            status: 'Shipped',
            description: 'Order is on its way.',
            location: 'Shipping Center',
            note: '',
            timestamp: new Date(now.getTime() - 3600000)
          }
        ],
        _id: ''
      }
    ];

    this.orders = [...demoOrders, ...this.orders];
    this.saveOrders();
    this.ordersSubject.next(this.orders);
  }
}