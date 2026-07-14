// src/app/product/product.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError, BehaviorSubject, timeout } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { Product } from '../models/product';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  // ✅ FIX: Use correct API URL
  private apiUrl = environment.apiUrl + '/products';
  private products: Product[] = [];
  private productsSubject = new BehaviorSubject<Product[]>([]);
  products$ = this.productsSubject.asObservable();
  
  // ✅ Fallback products for testing when API is down
  private fallbackProducts: Product[] = [
    {
      _id: 'fallback_1',
      id: 1,
      name: 'iPhone 15',
      price: 69999,
      imageUrl: 'Iphone15.png',
      description: 'The latest iPhone 15 features a stunning 6.1-inch display.',
      category: 'Electronics',
      inStock: 25,
      rating: 4.9,
      storeId: '67a1b2c3d4e5f6a7b8c9d0e1',
      storeName: undefined
    },
    {
      _id: 'fallback_2',
      id: 2,
      name: 'JBL Speaker',
      price: 4999,
      imageUrl: 'JBL.png',
      description: 'JBL portable speaker delivers powerful sound with deep bass.',
      category: 'Electronics',
      inStock: 40,
      rating: 4.7,
      storeId: '67a1b2c3d4e5f6a7b8c9d0e1',
      storeName: undefined
    }
  ];

  constructor(private http: HttpClient) {}

  // ✅ Get all products (filtered by user's role)
  getProducts(): Observable<Product[]> {
    const token = localStorage.getItem('token');
    const options = token ? { headers: { 'Authorization': `Bearer ${token}` } } : undefined;
    
    console.log('📦 Fetching all products');
    
    return this.http.get<any>(this.apiUrl, options).pipe(
      timeout(10000),
      tap((response: any) => {
        if (response && response.success) {
          this.products = response.products || [];
          this.productsSubject.next(this.products);
          console.log(`✅ Found ${this.products.length} products`);
        }
      }),
      map((response: any) => response?.products || []),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error loading products:', error);
        console.error('❌ Error status:', error.status);
        console.error('❌ Error message:', error.message);
        // Return fallback products on error
        return of(this.fallbackProducts);
      })
    );
  }

  // ✅ FIX: Get products for a specific store with better error handling
  getStoreProducts(storeId: string): Observable<Product[]> {
    const token = localStorage.getItem('token');
    const headers: { [header: string]: string | string[] } = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    console.log('📦 Fetching products for store:', storeId);
    
    // ✅ CORRECT URL: /api/products/store/:storeId
    const url = `${this.apiUrl}/store/${storeId}`;
    console.log('📡 API URL:', url);
    
    return this.http.get<any>(url, { headers }).pipe(
      timeout(10000),
      tap((response: any) => {
        console.log('✅ Store products response:', response);
        if (response && response.success) {
          this.products = response.products || [];
          this.productsSubject.next(this.products);
          console.log(`✅ Found ${this.products.length} products for store ${storeId}`);
        }
      }),
      map((response: any) => {
        if (response && response.success) {
          return response.products || [];
        }
        return [];
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error loading store products:', error);
        console.error('❌ Error status:', error.status);
        console.error('❌ Error message:', error.message);
        console.error('❌ Error URL:', url);
        
        // ✅ Filter fallback products by storeId
        const filtered = this.fallbackProducts.filter((p: Product) => p.storeId === storeId);
        console.log(`📦 Using ${filtered.length} fallback products for store ${storeId}`);
        
        // If no fallback products, return empty array
        if (filtered.length === 0) {
          console.warn('⚠️ No fallback products found for store:', storeId);
          return of([]);
        }
        return of(filtered);
      })
    );
  }

  // ✅ Get single product
  getProduct(id: string | number): Observable<Product | null> {
    const token = localStorage.getItem('token');
    const options: any = {};
    if (token) {
      options.headers = { 'Authorization': `Bearer ${token}` };
    }
    
    const productId = id.toString();
    console.log('📦 Fetching product:', productId);
    
    return this.http.get<any>(`${this.apiUrl}/${productId}`, options).pipe(
      timeout(10000),
      map((response: any) => {
        console.log('✅ Product API response:', response);
        if (response && response.success) {
          return response.product;
        }
        // ✅ If API returns null, try to find in cache
        const cached = this.loadProductsFromCache();
        const found = cached.find(p => 
          p.id?.toString() === productId || 
          p._id?.toString() === productId
        );
        if (found) {
          console.log('✅ Product found in cache:', found);
          return found;
        }
        return null;
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error loading product:', error);
        
        // ✅ Try to find in cache as fallback
        const cached = this.loadProductsFromCache();
        const found = cached.find(p => 
          p.id?.toString() === productId || 
          p._id?.toString() === productId
        );
        if (found) {
          console.log('✅ Product found in cache (fallback):', found);
          return of(found);
        }
        
        // ✅ Try fallback products
        const fallback = this.fallbackProducts.find(p => 
          p.id?.toString() === productId || 
          p._id?.toString() === productId
        );
        if (fallback) {
          console.log('✅ Product found in fallback:', fallback);
          return of(fallback);
        }
        
        return of(null);
      })
    );
  }

  // ✅ FIX: Create product with storeId
  createProduct(product: any, storeId?: string): Observable<any> {
    const token = localStorage.getItem('token');
    
    let finalStoreId = storeId;
    
    if (!finalStoreId) {
      const storeData = localStorage.getItem('store');
      if (storeData) {
        try {
          const store = JSON.parse(storeData);
          finalStoreId = store._id || store.id;
        } catch (e) {
          console.error('Error parsing store:', e);
        }
      }
    }
    
    if (!finalStoreId) {
      console.error('❌ No store ID available!');
      return throwError(() => new Error('Store ID is required'));
    }

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    // ✅ Create payload WITHOUT id or _id
    const payload = {
      name: product.name,
      price: product.price,
      description: product.description,
      category: product.category,
      inStock: product.inStock || 0,
      imageUrl: product.imageUrl || '',
      rating: product.rating || 0,
      storeId: finalStoreId
      // ✅ DO NOT include id or _id
    };
    
    console.log('📦 Creating product with payload:', payload);
    
    return this.http.post<any>(this.apiUrl, payload, { headers }).pipe(
      timeout(10000),
      tap((response: any) => {
        console.log('✅ Product created response:', response);
      }),
      map((response: any) => response?.product || response),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error creating product:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ FIXED: Update product
  updateProduct(id: string, product: any): Observable<Product> {
    const token = localStorage.getItem('token');
    
    if (!token) {
      console.error('❌ No token found');
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    console.log('📦 Updating product:', id);
    console.log('📦 Update data:', product);
    
    return this.http.put<any>(`${this.apiUrl}/${id}`, product, { headers }).pipe(
      timeout(10000),
      tap((response: any) => {
        console.log('✅ Product updated response:', response);
        if (response && response.success) {
          const index = this.products.findIndex(p =>
            (p.id !== undefined && p.id !== null ? p.id.toString() === id : false) ||
            (p._id !== undefined && p._id !== null ? p._id.toString() === id : false)
          );
          if (index !== -1) {
            this.products[index] = response.product;
            this.productsSubject.next(this.products);
            this.saveProductsToCache(this.products);
          }
        }
      }),
      map((response: any) => response?.product || response),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error updating product:', error);
        console.error('❌ Error status:', error.status);
        console.error('❌ Error message:', error.message);
        
        // ✅ If API fails, update fallback data
        const index = this.products.findIndex(p =>
          (p.id !== undefined && p.id !== null ? p.id.toString() === id : false) ||
          (p._id !== undefined && p._id !== null ? p._id.toString() === id : false)
        );
        if (index !== -1) {
          this.products[index] = { ...this.products[index], ...product };
          this.productsSubject.next(this.products);
          this.saveProductsToCache(this.products);
          console.log('✅ Product updated locally:', this.products[index]);
          return of(this.products[index]);
        }
        return throwError(() => error);
      })
    );
  }

  // ✅ FIXED: Delete product
  deleteProduct(id: string | number): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('🗑️ Deleting product with ID:', id);
    console.log('🗑️ ID type:', typeof id);
    
    // ✅ Convert to string if needed
    const productId = id.toString();
    
    return this.http.delete<any>(`${this.apiUrl}/${productId}`, { headers }).pipe(
      timeout(10000),
      tap((response: any) => {
        console.log('✅ Product deleted response:', response);
        if (response && response.success) {
          // Remove from local cache
          this.products = this.products.filter(p => 
            p.id?.toString() !== productId && 
            p._id?.toString() !== productId
          );
        }
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error deleting product:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Save products to localStorage cache
  private saveProductsToCache(products: Product[]): void {
    try {
      localStorage.setItem('products', JSON.stringify(products));
      console.log('✅ Products saved to cache:', products.length);
    } catch (e) {
      console.error('Error saving products to cache:', e);
    }
  }

  // ✅ Load products from localStorage cache
  private loadProductsFromCache(): Product[] {
    try {
      const cached = localStorage.getItem('products');
      if (cached) {
        const products = JSON.parse(cached);
        console.log('✅ Products loaded from cache:', products.length);
        return products;
      }
    } catch (e) {
      console.error('Error loading products from cache:', e);
    }
    return [];
  }

  // ✅ Clear products cache
  clearProductsCache(): void {
    localStorage.removeItem('products');
    this.products = [];
    this.productsSubject.next([]);
    console.log('🗑️ Products cache cleared');
  }

  // ✅ Refresh products from API
  refreshProducts(storeId?: string): Observable<Product[]> {
    const token = localStorage.getItem('token');
    if (!token) {
      return of(this.products);
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    let url = this.apiUrl;
    if (storeId) {
      url = `${this.apiUrl}/store/${storeId}`;
    }
    
    console.log('🔄 Refreshing products from:', url);
    
    return this.http.get<any>(url, { headers }).pipe(
      timeout(10000),
      tap((response: any) => {
        if (response && response.success) {
          this.products = response.products || [];
          this.productsSubject.next(this.products);
          this.saveProductsToCache(this.products);
          console.log('✅ Products refreshed:', this.products.length);
        }
      }),
      map((response: any) => response?.products || []),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Error refreshing products:', error);
        // Load from cache if available
        const cached = this.loadProductsFromCache();
        if (cached.length > 0) {
          this.products = cached;
          this.productsSubject.next(this.products);
          return of(cached);
        }
        return of(this.products);
      })
    );
  }

  // ✅ DEBUG: Check products in service
  debugProducts(storeId?: string): void {
    console.log('🔍 DEBUG - ProductService State:');
    console.log('📦 API URL:', this.apiUrl);
    console.log('📦 Products in service cache:', this.products);
    console.log('📦 Products count:', this.products?.length || 0);
    console.log('📦 Fallback products:', this.fallbackProducts);
    
    if (storeId) {
      const filtered = this.products.filter(p => p.storeId === storeId);
      console.log(`📦 Products for store ${storeId}:`, filtered);
      console.log(`📦 Products count for store ${storeId}:`, filtered.length);
    }
    
    // Check localStorage
    const cachedProducts = localStorage.getItem('products');
    if (cachedProducts) {
      try {
        const products = JSON.parse(cachedProducts);
        console.log('📦 Products from localStorage:', products);
      } catch (e) {
        console.log('⚠️ No valid products in localStorage');
      }
    }
  }

  // ✅ Helper: Get current store ID from user or store
  getCurrentStoreId(): string | null {
    // Try store first
    const storeData = localStorage.getItem('store');
    if (storeData) {
      try {
        const store = JSON.parse(storeData);
        const id = store._id || store.id;
        if (id) return id;
      } catch (e) {
        console.error('Error parsing store:', e);
      }
    }
    
    // Try user
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        const id = user?.storeId || user?.store?._id || user?.store?.id;
        if (id) return id;
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    return null;
  }

  // ✅ Helper: Get store products from fallback
  getFallbackProducts(storeId: string): Product[] {
    return this.fallbackProducts.filter(p => p.storeId === storeId);
  }

  // ✅ Helper: Get products count for a store
  getProductCount(storeId: string): number {
    const products = this.products.filter(p => p.storeId === storeId);
    return products.length;
  }

  // ✅ Helper: Check if products exist for a store
  hasProducts(storeId: string): boolean {
    return this.getProductCount(storeId) > 0;
  }

  // ✅ Helper: Get all store IDs with products
  getStoreIds(): string[] {
    const storeIds = new Set<string>();
    this.products.forEach(p => {
      if (p.storeId) {
        storeIds.add(p.storeId);
      }
    });
    return Array.from(storeIds);
  }

  // ✅ Helper: Get products by category
  getProductsByCategory(category: string): Product[] {
    return this.products.filter(p => p.category === category);
  }

  // ✅ Helper: Get products in stock
  getInStockProducts(): Product[] {
    return this.products.filter(p => (p.inStock ?? 0) > 0);
  }

  // ✅ Helper: Get out of stock products
  getOutOfStockProducts(): Product[] {
    return this.products.filter(p => (p.inStock ?? 0) === 0);
  }

  // ✅ Helper: Search products
  searchProducts(query: string): Product[] {
    const searchTerm = query.toLowerCase();
    return this.products.filter(p =>
      p.name.toLowerCase().includes(searchTerm) ||
      (p.description?.toLowerCase().includes(searchTerm) ?? false) ||
      (p.category?.toLowerCase().includes(searchTerm) ?? false)
    );
  }
}