// src/app/store/store-dashboard/store-dashboard.component.ts
import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { ProductService } from '../../product/product.service';
import { OrderService } from '../../order/order.service';
import { Product } from '../../models/product';
import { Order, OrderStatus, OrderStatusLabels, OrderStatusColors, TrackingInfo } from '../../models/order';
import { User } from '../../models/user';
import { MatSnackBar } from '@angular/material/snack-bar';
import { environment } from '../../../environments/environment';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-store-dashboard',
  templateUrl: './store-dashboard.component.html',
  styleUrls: ['./store-dashboard.component.css']
})
export class StoreDashboardComponent implements OnInit, OnDestroy {
  store: any = null;
  storeProducts: Product[] = [];
  orders: Order[] = [];
  users: User[] = [];
  loading: boolean = true;
  isStoreOwner: boolean = false;
  hasStore: boolean = false;
  isCreatingStore: boolean = false;
  
  activeTab: string = 'products';
  showEditProductForm: boolean = false;
  editingProduct: Product | null = null;
  
  viewMode: string = 'grid';
  
  stats = {
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    outOfStock: 0
  };

  storeForm: FormGroup;
  productForm: FormGroup;

  statusLabels = OrderStatusLabels;
  statusColors = OrderStatusColors;

  availableStatuses: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped'];

  private orderUpdateSubscription: Subscription | null = null;
  private pollingInterval: any = null;
  private isRefreshing = false;
  updatingOrderId: string | null = null;
unreadChatCount: any;

  // ✅ FIXED: Getter for store ID with multiple fallback sources
  get currentStoreId(): string {
    // 1. Get from store object
    if (this.store) {
      const id = this.store._id || this.store.id;
      if (id) {
        console.log('📦 Current store ID from store object:', id);
         return this.store?._id || this.store?.id || '';
      }
    }
    
    // 2. Try localStorage - store
    const storeData = localStorage.getItem('store');
    if (storeData) {
      try {
        const store = JSON.parse(storeData);
        const id = store._id || store.id;
        if (id) {
          console.log('📦 Current store ID from localStorage (store):', id);
          return id;
        }
      } catch (e) {
        console.error('Error parsing store:', e);
      }
    }
    
    // 3. Try from user
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        const id = user?.storeId || user?.store?._id || user?.store?.id;
        if (id) {
          console.log('📦 Current store ID from user:', id);
          return id;
        }
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    console.warn('⚠️ No store ID found');
    return '';
  }

  constructor(
    private authService: AuthService,
    private productService: ProductService,
    private orderService: OrderService,
    private router: Router,
    private fb: FormBuilder,
    private snackBar: MatSnackBar
  ) {
    this.storeForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      address: ['', [Validators.required]],
      city: ['', [Validators.required]],
      province: ['', [Validators.required]],
      logo: [''],
      banner: [''],
      latitude: [14.5995, [Validators.min(-90), Validators.max(90)]],
      longitude: [120.9842, [Validators.min(-180), Validators.max(180)]]
    });

    this.productForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      price: ['', [Validators.required, Validators.min(0)]],
      imageUrl: ['', [Validators.required]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      category: ['', [Validators.required]],
      inStock: ['', [Validators.required, Validators.min(0)]],
      rating: [0]
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnloadHandler(event: any): void {
    this.isRefreshing = true;
  }

  @HostListener('document:visibilitychange')
  visibilityChangeHandler(): void {
    if (document.visibilityState === 'visible') {
      console.log('🔄 Page became visible, refreshing orders...');
      if (this.activeTab === 'orders') {
        this.loadStoreOrders();
      }
    }
  }

  ngOnInit(): void {
    this.checkStoreOwner();
    
    this.orderUpdateSubscription = this.orderService.orderUpdate$.subscribe({
      next: (updatedOrder: Order | null) => {
        if (updatedOrder) {
          console.log('🔄 Real-time order update received:', updatedOrder);
          this.handleRealTimeOrderUpdate(updatedOrder);
        }
      }
    });
    
    this.startPolling();
    this.handlePageRefreshRecovery();
  }

  ngOnDestroy(): void {
    if (this.orderUpdateSubscription) {
      this.orderUpdateSubscription.unsubscribe();
      console.log('🧹 Order update subscription cleaned up');
    }
    this.stopPolling();
    console.log('🧹 Polling stopped');
  }

  private handlePageRefreshRecovery(): void {
    const pendingUpdate = localStorage.getItem('pendingOrderUpdate');
    if (pendingUpdate) {
      try {
        const { orderId, status } = JSON.parse(pendingUpdate);
        console.log('🔄 Recovering pending order update:', orderId, status);
        localStorage.removeItem('pendingOrderUpdate');
        
        this.orderService.getOrder(orderId, true).subscribe({
          next: (order) => {
            if (order && order.status === status) {
              console.log('✅ Order update confirmed after refresh');
              this.snackBar.open(`Order updated to "${this.getOrderStatusLabel(status)}" ✅`, 'Close', { duration: 3000 });
              this.loadStoreOrders();
            } else {
              console.warn('⚠️ Order update may have failed, showing current state');
            }
          },
          error: () => {
            console.warn('⚠️ Could not verify order status after refresh');
          }
        });
      } catch (e) {
        console.error('Error recovering pending update:', e);
        localStorage.removeItem('pendingOrderUpdate');
      }
    }
  }

  checkStoreOwner(): void {
    if (!this.authService.isStoreOwner()) {
      this.snackBar.open('Access denied. Store owner only.', 'Close', { duration: 3000 });
      this.router.navigate(['/']);
      return;
    }
    this.isStoreOwner = true;
    this.loadStoreData();
  }

  // ✅ FIXED: loadStoreData with proper error handling
  loadStoreData(): void {
    this.loading = true;
    
    this.authService.getMyStore().subscribe({
      next: (response: any) => {
        console.log('📦 Get store response:', response);
        if (response && response.success && response.store) {
          this.store = response.store;
          this.hasStore = true;
          
          // ✅ Log the store to verify ID
          console.log('✅ Store loaded:', this.store);
          console.log('✅ Store ID (_id):', this.store._id);
          console.log('✅ Store ID (id):', this.store.id);
          
          // ✅ Patch form with store data
          this.storeForm.patchValue({
            name: this.store.name || '',
            description: this.store.description || '',
            address: this.store.address || '',
            city: this.store.city || '',
            province: this.store.province || '',
            logo: this.store.logo || '',
            banner: this.store.banner || '',
            latitude: this.store.latitude || 14.5995,
            longitude: this.store.longitude || 120.9842
          });
          
          console.log('✅ Form patched with store data:', this.storeForm.value);
          
          this.loadProducts();
          this.loadStoreOrders();
          if (this.authService.isAdmin()) {
            this.loadUsers();
          }
          this.loading = false;
        } else {
          console.log('❌ No store found in response:', response);
          this.hasStore = false;
          this.store = null;
          this.storeProducts = [];
          this.calculateStats();
          this.loading = false;
          this.snackBar.open('No store found. Please create a store first.', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('❌ Error loading store:', error);
        if (error.status === 404 || error.message === 'STORE_NOT_FOUND') {
          console.log('📭 Store not found');
          this.hasStore = false;
          this.store = null;
          this.storeProducts = [];
          this.calculateStats();
          this.loading = false;
          this.snackBar.open('You don\'t have a store yet. Please contact admin.', 'Close', { duration: 3000 });
        } else {
          this.snackBar.open('Error loading store data. Please try again.', 'Close', { duration: 3000 });
          this.loading = false;
        }
      }
    });
  }

  createStoreFromUserData(): void {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      this.snackBar.open('Please login again.', 'Close', { duration: 3000 });
      this.loading = false;
      return;
    }

    const storeData = {
      name: currentUser.storeName || `${currentUser.firstName}'s Store`,
      description: currentUser.storeDescription || 'Welcome to my store!',
      address: currentUser.address || '',
      city: currentUser.city || '',
      province: currentUser.province || '',
      logo: '',
      banner: '',
      latitude: 14.5995,
      longitude: 120.9842
    };

    console.log('📦 Creating store from user data:', storeData);

    this.authService.createStore(storeData).subscribe({
      next: (response: any) => {
        console.log('✅ Store created:', response);
        if (response.success) {
          this.snackBar.open('Store created successfully! Waiting for admin approval.', 'Close', { duration: 5000 });
          this.storeProducts = [];
          this.calculateStats();
          this.loadStoreData();
        } else {
          this.snackBar.open(response.message || 'Failed to create store', 'Close', { duration: 3000 });
          this.loading = false;
        }
      },
      error: (error) => {
        console.error('❌ Error creating store:', error);
        this.snackBar.open(error.message || 'Error creating store. Please try again.', 'Close', { duration: 3000 });
        this.loading = false;
      }
    });
  }

  // ✅ FIXED: Load products with the correct store ID
  loadProducts(): void {
    console.log('🔄 loadProducts() called');
    
    const storeId = this.currentStoreId;
    
    if (!storeId) {
      console.error('❌ No store ID found, cannot load products');
      this.storeProducts = [];
      this.calculateStats();
      this.loading = false;
      return;
    }
    
    console.log('📦 Loading products for store:', storeId);
    
    // ✅ Get products only for this store
    this.productService.getStoreProducts(storeId).subscribe({
      next: (products) => {
        console.log('✅ Store products loaded:', products?.length || 0, 'items');
        console.log('✅ Products data:', JSON.stringify(products, null, 2));
        this.storeProducts = products || [];
        this.calculateStats();
        this.loading = false;
        
        // ✅ Force change detection
        this.storeProducts = [...this.storeProducts];
      },
      error: (error) => {
        console.error('❌ Error loading products:', error);
        this.storeProducts = [];
        this.calculateStats();
        this.loading = false;
      }
    });
  }

  loadUsers(): void {
    this.authService.getAllUsers().subscribe({
      next: (response: any) => {
        if (response.success) {
          this.users = response.users;
        }
      },
      error: (error) => {
        console.error('Error loading users:', error);
      }
    });
  }

  loadStoreOrders(): void {
    if (!this.store || !this.store._id) {
      console.log('❌ No store found, skipping orders fetch');
      this.orders = [];
      this.stats.totalOrders = 0;
      this.loading = false;
      return;
    }
    
    const storeId = this.store._id;
    console.log('📦 Fetching orders for store with ID:', storeId);
    
    this.orderService.getStoreOrders(storeId).subscribe({
      next: (response: any) => {
        console.log('✅ Store orders response:', response);
        
        if (response && response.success) {
          let orders = response.orders || [];
          orders = orders.map((order: Order) => {
            if (order.tracking) {
              const uniqueTracking = this.deduplicateTracking(order.tracking);
              order.tracking = uniqueTracking;
            }
            return order;
          });
          
          orders.sort((a: Order, b: Order) => {
            const dateA = new Date(a.createdAt || a.date || 0);
            const dateB = new Date(b.createdAt || b.date || 0);
            return dateB.getTime() - dateA.getTime();
          });
          
          this.orders = orders;
          this.stats.totalOrders = this.orders.length;
          console.log('📊 Total orders found:', this.stats.totalOrders);
          
          this.calculateStats();
          this.orders = [...this.orders];
        } else {
          this.orders = [];
          this.stats.totalOrders = 0;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('❌ Error loading store orders:', error);
        this.orders = [];
        this.stats.totalOrders = 0;
        this.loading = false;
      }
    });
  }

  deduplicateTracking(tracking: TrackingInfo[]): TrackingInfo[] {
    if (!tracking || !Array.isArray(tracking)) return tracking;
    const seen = new Set<string>();
    const result: TrackingInfo[] = [];
    for (const t of tracking) {
      const key = `${t.status || ''}|${t.location || ''}|${t.timestamp || t.date || ''}|${t.note || ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(t);
      }
    }
    return result;
  }

  calculateStats(): void {
    this.stats.totalProducts = this.storeProducts?.length || 0;
    this.stats.outOfStock = this.storeProducts?.filter(p => p.inStock === 0).length || 0;
    
    this.stats.totalRevenue = this.orders?.reduce((total, order) => {
      if (order.status === 'delivered') {
        return total + (order.grandTotal || order.total || 0);
      }
      return total;
    }, 0) || 0;
  }

  private handleRealTimeOrderUpdate(updatedOrder: Order): void {
    console.log('🔄 Handling real-time order update:', updatedOrder);
    
    const index = this.orders.findIndex(o => o.id === updatedOrder.id || o._id === updatedOrder._id);
    if (index !== -1) {
      if (updatedOrder.tracking) {
        updatedOrder.tracking = this.deduplicateTracking(updatedOrder.tracking);
      }
      this.orders[index] = updatedOrder;
      this.orders = [...this.orders];
      this.calculateStats();
      
      console.log('✅ Order updated in real-time:', updatedOrder.status);
      const statusLabel = this.getOrderStatusLabel(updatedOrder.status);
      this.snackBar.open(`Order #${updatedOrder.orderNumber || updatedOrder.id} updated to "${statusLabel}"`, 'Close', { duration: 3000 });
    } else {
      console.log('🔄 Order not found in list, refreshing all orders...');
      this.loadStoreOrders();
    }
  }

  private startPolling(): void {
    this.pollingInterval = setInterval(() => {
      if (this.activeTab === 'orders' && this.store && this.store._id) {
        console.log('🔄 Polling for order updates...');
        this.loadStoreOrders();
      }
    }, 10000);
    console.log('✅ Polling started (every 10 seconds)');
  }

  private stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      console.log('⏹️ Polling stopped');
    }
  }

  // ✅ FIXED: Update Store with proper error handling and validation
  updateStore(): void {
    if (this.storeForm.invalid) {
      this.storeForm.markAllAsTouched();
      this.snackBar.open('Please fill in all required fields', 'Close', { duration: 3000 });
      
      // Log validation errors for debugging
      Object.keys(this.storeForm.controls).forEach(key => {
        const control = this.storeForm.get(key);
        if (control?.invalid) {
          console.log(`❌ ${key} is invalid:`, control.errors);
        }
      });
      return;
    }

    // ✅ Check if store exists and has an ID
    if (!this.store) {
      console.error('❌ Store is null or undefined');
      this.snackBar.open('Store not found. Please reload the page.', 'Close', { duration: 3000 });
      return;
    }

    // ✅ Get the store ID properly (handle both _id and id)
    const storeId = this.store._id || this.store.id;
    
    if (!storeId) {
      console.error('❌ Store ID is missing:', this.store);
      this.snackBar.open('Store ID not found. Please reload the page.', 'Close', { duration: 3000 });
      return;
    }

    this.loading = true;
    const storeData = this.storeForm.value;
    
    console.log('📝 Updating store with ID:', storeId);
    console.log('📝 Store data:', storeData);
    
    this.authService.updateStore(storeId, storeData).subscribe({
      next: (response: any) => {
        console.log('✅ Store update response:', response);
        this.loading = false;
        
        if (response && response.success) {
          this.snackBar.open('Store updated successfully! ✅', 'Close', { duration: 3000 });
          // ✅ Reload store data to refresh the display
          this.loadStoreData();
        } else {
          this.snackBar.open(response?.message || 'Error updating store', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('❌ Error updating store:', error);
        this.loading = false;
        
        // ✅ Show detailed error message
        let errorMsg = 'Error updating store. Please try again.';
        if (error.error?.message) {
          errorMsg = error.error.message;
        } else if (error.message) {
          errorMsg = error.message;
        }
        this.snackBar.open(errorMsg, 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ Location change handler for map - FIXED
  onLocationChange(event: any): void {
    console.log('📍 Location changed:', event);
    if (event && event.lat !== undefined && event.lng !== undefined) {
      this.storeForm.patchValue({
        latitude: event.lat,
        longitude: event.lng
      });
      // Force update and validation
      this.storeForm.updateValueAndValidity();
      
      // Show feedback
      this.snackBar.open('📍 Location updated on map!', 'Close', { duration: 2000 });
    }
  }

  // ✅ Update coordinates manually
  updateCoordinates(lat: number, lng: number): void {
    console.log('📍 Updating coordinates:', lat, lng);
    this.storeForm.patchValue({
      latitude: lat,
      longitude: lng
    });
    this.storeForm.updateValueAndValidity();
    this.snackBar.open('Coordinates updated successfully!', 'Close', { duration: 2000 });
  }

  // ✅ Debug method to check store and products
  debugStoreAndProducts(): void {
    console.log('🔍 === DEBUG STORE AND PRODUCTS ===');
    
    // Check current store
    console.log('📦 Current store:', this.store);
    console.log('📦 Store ID from component:', this.store?._id || this.store?.id);
    
    // Check localStorage
    const storeData = localStorage.getItem('store');
    if (storeData) {
      try {
        const store = JSON.parse(storeData);
        console.log('📦 Store from localStorage:', store);
        console.log('📦 Store ID from localStorage:', store._id || store.id);
      } catch (e) {
        console.error('Error parsing store:', e);
      }
    }
    
    // Check products in component
    console.log('📦 Products in component:', this.storeProducts);
    console.log('📦 Products count:', this.storeProducts?.length || 0);
    
    // Try fetching products with the store ID
    const storeId = this.store?._id || this.store?.id;
    if (storeId) {
      console.log('📡 Fetching products for store:', storeId);
      this.productService.getStoreProducts(storeId).subscribe({
        next: (products) => {
          console.log('✅ Products from API:', products);
          console.log('✅ Products count:', products?.length || 0);
          if (products && products.length > 0) {
            console.log('📦 First product:', products[0]);
            console.log('📦 Product storeId:', products[0].storeId);
          }
        },
        error: (error) => {
          console.error('❌ Error fetching products:', error);
        }
      });
    }
    
    // Also try getting all products (admin only)
    this.productService.getProducts().subscribe({
      next: (products) => {
        console.log('📦 All products:', products);
        console.log('📦 All products count:', products?.length || 0);
        if (products && products.length > 0) {
          console.log('📦 First product storeId:', products[0]?.storeId);
        }
      },
      error: (error) => {
        console.error('❌ Error fetching all products:', error);
      }
    });
    
    console.log('🔍 === END DEBUG ===');
  }

  // ✅ Debug method to check services
  debugServices(): void {
    console.log('🔍 === DEBUG SERVICES ===');
    console.log('📦 Environment API URL:', environment.apiUrl);
    console.log('📦 Product Service API URL:', (this.productService as any).apiUrl);
    console.log('📦 Order Service API URL:', (this.orderService as any).apiUrl);
    
    // Check which service is being called
    console.log('📦 Product service methods:', Object.keys(this.productService));
    console.log('📦 Order service methods:', Object.keys(this.orderService));
    console.log('🔍 === END DEBUG ===');
  }

  // ✅ Debug method to check store state
  debugStoreState(): void {
    console.log('🔍 DEBUG - Store State:');
    console.log('📦 Store object:', this.store);
    console.log('📦 Store ID (_id):', this.store?._id);
    console.log('📦 Store ID (id):', this.store?.id);
    console.log('📦 Has store:', this.hasStore);
    console.log('📦 Store form value:', this.storeForm.value);
    console.log('📦 Store form valid:', this.storeForm.valid);
    console.log('📦 Store form errors:', this.storeForm.errors);
    Object.keys(this.storeForm.controls).forEach(key => {
      const control = this.storeForm.get(key);
      console.log(`📦 ${key}:`, {
        value: control?.value,
        valid: control?.valid,
        errors: control?.errors,
        touched: control?.touched
      });
    });
  }

  // ✅ Test product creation
  testCreateProduct(): void {
    const storeId = this.currentStoreId;
    if (!storeId) {
      console.error('❌ No store ID');
      this.snackBar.open('No store ID found. Please reload the page.', 'Close', { duration: 3000 });
      return;
    }
    
    const testProduct = {
      name: 'Test Product ' + new Date().getTime(),
      price: 100,
      imageUrl: 'https://via.placeholder.com/200',
      description: 'Test product description',
      category: 'Test',
      inStock: 10,
      rating: 4.5
    };
    
    console.log('🧪 Creating test product:', testProduct);
    
    this.productService.createProduct(testProduct, storeId).subscribe({
      next: (product) => {
        console.log('✅ Test product created:', product);
        this.snackBar.open('Test product created successfully! ✅', 'Close', { duration: 3000 });
        this.loadProducts();
      },
      error: (error) => {
        console.error('❌ Test product failed:', error);
        this.snackBar.open('Failed to create test product. Check console for details.', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ Toggle Product Form
  toggleProductForm(): void {
    this.showEditProductForm = !this.showEditProductForm;
    if (!this.showEditProductForm) {
      this.cancelProductForm();
    }
  }

  // ✅ FIXED: Add Product with store ID
  addProduct(): void {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const storeId = this.currentStoreId;
    
    if (!storeId) {
      this.snackBar.open('Store not found. Please reload the page.', 'Close', { duration: 3000 });
      console.error('❌ No store ID available');
      return;
    }

    const formValue = this.productForm.value;
    const newProduct = {
      name: formValue.name,
      price: formValue.price,
      imageUrl: formValue.imageUrl,
      description: formValue.description,
      category: formValue.category,
      inStock: formValue.inStock,
      rating: formValue.rating || 0
      // ✅ DO NOT include id or _id - it will be auto-generated
    };

    console.log('📦 Adding product to store:', storeId);
    console.log('📦 Product data:', newProduct);

    this.loading = true;

    this.productService.createProduct(newProduct, storeId).subscribe({
      next: (product) => {
        console.log('✅ Product created successfully:', product);
        this.snackBar.open('Product added successfully! ✅', 'Close', { duration: 3000 });
        this.productForm.reset({ rating: 0 });
        this.showEditProductForm = false;
        this.loading = false;
        
        // ✅ Reload products after a short delay
        setTimeout(() => {
          this.loadProducts();
        }, 1000);
      },
      error: (error) => {
        console.error('❌ Error adding product:', error);
        this.loading = false;
        this.snackBar.open(error.message || 'Error adding product. Please try again.', 'Close', { duration: 3000 });
      }
    });
  }
  // ✅ Edit Product
  editProduct(product: Product): void {
    this.editingProduct = product;
    this.showEditProductForm = true;
    this.productForm.patchValue({
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      description: product.description,
      category: product.category,
      inStock: product.inStock,
      rating: product.rating || 0
    });
  }

  // ✅ Update Product
  updateProduct(): void {
    if (this.productForm.invalid || !this.editingProduct) {
      this.productForm.markAllAsTouched();
      return;
    }

    const formValue = this.productForm.value;
    const productId = this.editingProduct.id || this.editingProduct._id;
    
    if (!productId) {
      this.snackBar.open('Product ID not found', 'Close', { duration: 3000 });
      return;
    }

    const updatedProduct = {
      ...this.editingProduct,
      name: formValue.name,
      price: formValue.price,
      imageUrl: formValue.imageUrl,
      description: formValue.description,
      category: formValue.category,
      inStock: formValue.inStock,
      rating: formValue.rating || 0
    };

    this.loading = true;

    this.productService.updateProduct(productId.toString(), updatedProduct).subscribe({
      next: () => {
        this.snackBar.open('Product updated successfully! ✅', 'Close', { duration: 3000 });
        this.loading = false;
        this.showEditProductForm = false;
        this.editingProduct = null;
        this.productForm.reset({ rating: 0 });
        this.loadProducts();
      },
      error: (error) => {
        console.error('Error updating product:', error);
        this.loading = false;
        this.snackBar.open('Error updating product. Please try again.', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ Delete Product
  deleteProduct(productId: string | number | undefined): void {
    if (!productId) {
      this.snackBar.open('Invalid product ID', 'Close', { duration: 3000 });
      return;
    }
    
    // ✅ Find the product to show its name
    const product = this.storeProducts.find(p => 
      p._id === productId || 
      p.id === productId || 
      p.id === parseInt(productId as string)
    );
    
    if (!product) {
      this.snackBar.open('Product not found', 'Close', { duration: 3000 });
      return;
    }
    
    // ✅ Use the MongoDB _id for deletion
    const deleteId = product._id || product.id;
    
    if (!deleteId) {
      this.snackBar.open('Product ID not found', 'Close', { duration: 3000 });
      return;
    }
    
    const productName = product.name || 'this product';
    
    if (!confirm(`Are you sure you want to delete "${productName}"?`)) {
      return;
    }

    this.loading = true;
    
    console.log('🗑️ Deleting product with ID:', deleteId);
    console.log('🗑️ Product:', product);
    
    this.productService.deleteProduct(deleteId.toString()).subscribe({
      next: (response: any) => {
        console.log('✅ Delete response:', response);
        this.loading = false;
        
        if (response && response.success) {
          this.snackBar.open(`"${productName}" deleted successfully!`, 'Close', { duration: 3000 });
          
          // ✅ Remove from local array
          this.storeProducts = this.storeProducts.filter(p => 
            p._id !== deleteId && 
            p.id !== deleteId &&
            p.id !== parseInt(deleteId as string)
          );
          this.calculateStats();
          
          // ✅ Force refresh from server
          setTimeout(() => {
            this.loadProducts();
          }, 500);
        } else {
          this.snackBar.open(response?.message || 'Error deleting product', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('❌ Error deleting product:', error);
        
        // ✅ Show specific error message
        if (error.status === 404) {
          this.snackBar.open('Product not found. It may have been already deleted.', 'Close', { duration: 3000 });
          // Refresh to sync
          this.loadProducts();
        } else {
          this.snackBar.open(error.message || 'Error deleting product', 'Close', { duration: 3000 });
        }
      }
    });
  }

  // ✅ Cancel Product Form
  cancelProductForm(): void {
    this.showEditProductForm = false;
    this.editingProduct = null;
    this.productForm.reset({ rating: 0 });
  }

  // ✅ Set View Mode
  setViewMode(mode: string): void {
    this.viewMode = mode;
  }

  // ✅ Switch Tab
  switchTab(tab: string): void {
    this.activeTab = tab;
    
    if (tab === 'products') {
      this.loadProducts();
    }
    
    if (tab === 'orders') {
      this.loadStoreOrders();
      this.startPolling();
    } else {
      this.stopPolling();
    }
    
    if (tab === 'users' && this.authService.isAdmin()) {
      this.loadUsers();
    }
  }

  // ✅ Get Store Status
  getStoreStatus(): string {
    if (!this.store) return 'No Store';
    if (!this.store.isApproved) {
      return 'Pending Approval';
    }
    return this.store.isActive ? 'Active' : 'Inactive';
  }

  getStoreStatusClass(): string {
    if (!this.store) return '';
    if (!this.store.isApproved) {
      return 'pending';
    }
    return this.store.isActive ? 'active' : 'inactive';
  }

  // ✅ Rating and Image Helpers
  getStarRating(rating: number | undefined): string {
    if (!rating) return '☆☆☆☆☆';
    return '★'.repeat(Math.floor(rating)) + '☆'.repeat(5 - Math.floor(rating));
  }

  getImageUrl(imageName: string | undefined): string {
    if (!imageName) return 'assets/images/placeholder.jpg';
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'assets/images/placeholder.jpg';
  }

  // ✅ Order Status Helpers
  getOrderStatusColor(status: OrderStatus): string {
    return this.statusColors[status] || '#666';
  }

  getOrderStatusLabel(status: OrderStatus): string {
    return this.statusLabels[status] || status;
  }

  viewOrder(orderId: string): void {
    this.router.navigate(['/orders', orderId]);
  }

  // ✅ Update Order Status
  updateOrderStatus(orderId: string, status: OrderStatus | string | Event): void {
    let orderStatus: OrderStatus | null = null;

    if (status instanceof Event) {
      const target = status.target as HTMLSelectElement;
      orderStatus = target.value as OrderStatus;
      if (!orderStatus) return;
    } else if (typeof status === 'string') {
      orderStatus = status as OrderStatus;
    } else {
      orderStatus = status;
    }

    console.log('🔄 updateOrderStatus called with:', orderId, orderStatus);
    
    if (!orderId) {
      this.snackBar.open('Error: Order ID is missing', 'Close', { duration: 3000 });
      return;
    }

    if (this.updatingOrderId === orderId) {
      this.snackBar.open('Updating order, please wait...', 'Close', { duration: 2000 });
      return;
    }

    const statusLabel = this.getOrderStatusLabel(orderStatus);
    
    const existingOrder = this.orders.find(o => o.id === orderId || o._id === orderId);
    if (existingOrder && existingOrder.status === orderStatus) {
      this.snackBar.open(`Order is already in "${statusLabel}" status ✅`, 'Close', { duration: 3000 });
      return;
    }
    
    if (!confirm(`Are you sure you want to update this order to "${statusLabel}"?`)) {
      return;
    }

    this.updatingOrderId = orderId;
    this.loading = true;

    this.orderService.updateOrderStatus(orderId, orderStatus).subscribe({
      next: (response: any) => {
        console.log('✅ Update response:', response);
        this.loading = false;
        this.updatingOrderId = null;
        
        if (response && response.success) {
          this.snackBar.open(`Order status updated to "${statusLabel}" successfully! ✅`, 'Close', { duration: 3000 });
          this.refreshOrdersAutomatically(orderId);
        } else {
          this.snackBar.open(response?.message || 'Failed to update order status', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.loading = false;
        this.updatingOrderId = null;
        console.error('❌ Error updating order status:', error);
        
        if (error.status === 409 || error.message?.includes('already')) {
          this.snackBar.open('Order already updated! Refreshing...', 'Close', { duration: 3000 });
          this.loadStoreOrders();
        } else {
          this.snackBar.open(error.message || 'Failed to update order status', 'Close', { duration: 3000 });
        }
      }
    });
  }

  getEventValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  isOrderCompleted(status: OrderStatus): boolean {
    return status === 'delivered' || status === 'cancelled';
  }

  canUpdateOrder(status: OrderStatus): boolean {
    return status !== 'delivered' && status !== 'cancelled';
  }

  // ✅ Refresh Orders
  private refreshOrdersAutomatically(orderId: string): void {
    console.log('🔄 Auto-refreshing orders...');
    
    const order = this.orders.find(o => o.id === orderId || o._id === orderId);
    if (order) {
      localStorage.setItem('pendingOrderUpdate', JSON.stringify({
        orderId: orderId,
        status: order.status
      }));
    }
    
    this.orderService.getOrder(orderId, true).subscribe({
      next: (updatedOrder: any) => {
        console.log('✅ Single order refreshed:', updatedOrder);
        
        if (updatedOrder) {
          const index = this.orders.findIndex(o => o.id === orderId || o._id === orderId);
          if (index !== -1) {
            if (updatedOrder.tracking) {
              updatedOrder.tracking = this.deduplicateTracking(updatedOrder.tracking);
            }
            this.orders[index] = updatedOrder;
            this.orders = [...this.orders];
            this.calculateStats();
            localStorage.removeItem('pendingOrderUpdate');
          }
        }
      },
      error: (error) => {
        console.warn('⚠️ Single order refresh failed, reloading all orders:', error);
        this.loadStoreOrders();
      }
    });
    
    setTimeout(() => {
      this.loadStoreOrders();
    }, 500);
  }

  // ✅ User Management
  canManageRoles(): boolean {
    return this.authService.isAdmin();
  }

  updateUserRole(userId: string, newRole: string): void {
    if (!this.authService.isAdmin()) {
      this.snackBar.open('Access denied. Admin only.', 'Close', { duration: 3000 });
      return;
    }

    if (!confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
      return;
    }

    this.authService.updateUserRole(userId, newRole).subscribe({
      next: (response: any) => {
        if (response.success) {
          this.snackBar.open(`User role updated to ${newRole} successfully!`, 'Close', { duration: 3000 });
          this.loadUsers();
        } else {
          this.snackBar.open(response.message || 'Error updating user role', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('Update user role error:', error);
        this.snackBar.open(error.message || 'Error updating user role', 'Close', { duration: 3000 });
      }
    });
  }

  toggleUserStatus(userId: string): void {
    if (!this.authService.isAdmin()) {
      this.snackBar.open('Access denied. Admin only.', 'Close', { duration: 3000 });
      return;
    }

    this.authService.toggleUserStatus(userId).subscribe({
      next: (response: any) => {
        if (response.success) {
          this.snackBar.open(response.message, 'Close', { duration: 3000 });
          this.loadUsers();
        } else {
          this.snackBar.open(response.message || 'Error updating user status', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('Toggle user status error:', error);
        this.snackBar.open(error.message || 'Error updating user status', 'Close', { duration: 3000 });
      }
    });
  }

  getRoleLabel(role: string): string {
    const labels: { [key: string]: string } = {
      'admin': 'Administrator',
      'store_owner': 'Store Owner',
      'customer': 'Customer'
    };
    return labels[role] || role;
  }

  getInitials(firstName: string, lastName: string): string {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  }

  // ✅ Logout
  logout(): void {
    this.authService.logout();
  }
}