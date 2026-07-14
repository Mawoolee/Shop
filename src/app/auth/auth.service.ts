// src/app/auth/auth.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { User, LoginCredentials, RegisterData } from '../models/user';
import { Router } from '@angular/router';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl + '/auth';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  
  private isLoggedInSubject = new BehaviorSubject<boolean>(false);
  public isLoggedIn$ = this.isLoggedInSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    this.restoreSession();
  }

  private restoreSession(): void {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('currentUser');
    
    if (token && savedUser) {
      try {
        const user = JSON.parse(savedUser);
        this.currentUserSubject.next(user);
        this.isLoggedInSubject.next(true);
        this.verifyToken(token);
        return;
      } catch (e) {
        console.error('Error parsing user from localStorage:', e);
        this.clearSession();
      }
    } else {
      this.clearSession();
    }
  }

  private verifyToken(token: string): void {
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    this.http.get(`${this.apiUrl}/me`, { headers }).subscribe({
      next: (response: any) => {
        if (response.success) {
          this.currentUserSubject.next(response.user);
          this.isLoggedInSubject.next(true);
          localStorage.setItem('currentUser', JSON.stringify(response.user));
          // ✅ Save store info if exists
          if (response.user?.store) {
            this.saveStore(response.user.store);
          }
        } else {
          this.clearSession();
        }
      },
      error: (error) => {
        if (error.status === 401 || error.status === 403) {
          this.clearSession();
        }
      }
    });
  }

  private clearSession(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    this.clearStore();
    this.currentUserSubject.next(null);
    this.isLoggedInSubject.next(false);
    console.log('🔐 Session cleared');
  }

  // ✅ Email validation rules
  validateEmailForRole(email: string, role: string): { valid: boolean; message: string } {
    if (role === 'admin') {
      // Admin: Must end with @lazshopee.com
      if (!email.endsWith('@lazshopee.com')) {
        return { 
          valid: false, 
          message: 'Admin email must end with @lazshopee.com' 
        };
      }
      return { valid: true, message: '' };
    }
    
    if (role === 'store_owner') {
      // Store Owner: Must end with @laz.com
      if (!email.endsWith('@laz.com')) {
        return { 
          valid: false, 
          message: 'Store owner email must end with @laz.com' 
        };
      }
      return { valid: true, message: '' };
    }
    
    // Customer: Any email is allowed
    return { valid: true, message: '' };
  }

  register(registerData: RegisterData): Observable<any> {
    // ✅ Validate email based on role
    const validation = this.validateEmailForRole(registerData.email, registerData.role || 'customer');
    if (!validation.valid) {
      return throwError(() => new Error(validation.message));
    }

    console.log('📝 Registering user:', registerData.email, 'Role:', registerData.role);

    return this.http.post(`${this.apiUrl}/register`, registerData).pipe(
      tap((response: any) => {
        if (response.success && response.token) {
          localStorage.setItem('token', response.token);
          localStorage.setItem('currentUser', JSON.stringify(response.user));
          this.currentUserSubject.next(response.user);
          this.isLoggedInSubject.next(true);
          console.log('✅ Registration successful, user logged in');
          
          // ✅ Save store info if exists
          if (response.user?.store) {
            this.saveStore(response.user.store);
          }
        }
      }),
      catchError((error) => {
        console.error('❌ Registration error:', error);
        return throwError(() => error);
      })
    );
  }

  login(credentials: LoginCredentials): Observable<any> {
    console.log('🔐 Attempting login:', credentials.email);
    
    return this.http.post(`${this.apiUrl}/login`, credentials).pipe(
      tap((response: any) => {
        if (response.success && response.token) {
          localStorage.setItem('token', response.token);
          localStorage.setItem('currentUser', JSON.stringify(response.user));
          this.currentUserSubject.next(response.user);
          this.isLoggedInSubject.next(true);
          console.log('✅ Login successful:', response.user.email, 'Role:', response.user.role);
          
          // ✅ Save store info if exists
          if (response.user?.store) {
            this.saveStore(response.user.store);
          }
        }
      }),
      catchError((error) => {
        console.error('❌ Login error:', error);
        return throwError(() => error);
      })
    );
  }

  logout(): void {
    this.clearSession();
    this.clearStore();
    this.router.navigate(['/login']);
    console.log('🚪 Logged out, session cleared');
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  isLoggedIn(): boolean {
    return this.isLoggedInSubject.value;
  }

  hasRole(role: string | string[]): boolean {
    const user = this.getCurrentUser();
    if (!user) return false;
    if (Array.isArray(role)) {
      return role.includes(user.role);
    }
    return user.role === role;
  }

  isAdmin(): boolean {
    return this.hasRole('admin');
  }

  isStoreOwner(): boolean {
    return this.hasRole('store_owner');
  }

  isCustomer(): boolean {
    return this.hasRole('customer');
  }

  // ✅ STORE MANAGEMENT METHODS
  getCurrentStore(): any {
    const store = localStorage.getItem('store');
    if (store) {
      try {
        return JSON.parse(store);
      } catch (e) {
        console.error('Error parsing store from localStorage:', e);
        return null;
      }
    }
    return null;
  }

  saveStore(store: any): void {
    if (store) {
      localStorage.setItem('store', JSON.stringify(store));
      console.log('✅ Store saved to localStorage');
    }
  }

  clearStore(): void {
    localStorage.removeItem('store');
    console.log('🗑️ Store cleared from localStorage');
  }

  // ✅ STORE CRUD OPERATIONS
  
  // ✅ FIXED: Create Store
  createStore(storeData: any): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const payload = {
      name: storeData.name,
      description: storeData.description || '',
      address: storeData.address || '',
      city: storeData.city || '',
      province: storeData.province || '',
      logo: storeData.logo || '',
      banner: storeData.banner || '',
      latitude: storeData.latitude || 14.5995,
      longitude: storeData.longitude || 120.9842,
      isApproved: false
    };
    
    console.log('📦 Creating store with payload:', payload);
    
    return this.http.post(`${this.apiUrl}/stores`, payload, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Create store response:', response);
        if (response.success && response.store) {
          this.saveStore(response.store);
        }
      }),
      catchError(this.handleError)
    );
  }

  // ✅ FIXED: Get My Store
  getMyStore(): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('📦 Fetching store for user...');
    
    return this.http.get(`${this.apiUrl}/stores/my`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Get store response:', response);
        if (response.success && response.store) {
          this.saveStore(response.store);
        }
      }),
      catchError((error) => {
        console.error('❌ Error fetching store:', error);
        if (error.status === 404) {
          return throwError(() => new Error('STORE_NOT_FOUND'));
        }
        return throwError(() => error);
      })
    );
  }

  // ✅ FIXED: Update Store with proper error handling
  updateStore(storeId: string, storeData: any): Observable<any> {
    const token = localStorage.getItem('token');
    
    console.log('📤 updateStore called with:');
    console.log('  storeId:', storeId);
    console.log('  storeData:', storeData);
    
    if (!token) {
      console.error('❌ No token found');
      return throwError(() => new Error('Not authenticated'));
    }
    
    if (!storeId) {
      console.error('❌ Store ID is missing');
      return throwError(() => new Error('Store ID is required'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    // ✅ Clean up the payload - remove undefined values
    const payload: any = {
      name: storeData.name,
      description: storeData.description,
      address: storeData.address,
      city: storeData.city,
      province: storeData.province,
      logo: storeData.logo || '',
      banner: storeData.banner || '',
      latitude: storeData.latitude !== undefined && storeData.latitude !== null ? storeData.latitude : 14.5995,
      longitude: storeData.longitude !== undefined && storeData.longitude !== null ? storeData.longitude : 120.9842
    };
    
    // ✅ Use the correct URL with the store ID
    const url = `${this.apiUrl}/stores/${storeId}`;
    console.log('📡 PUT URL:', url);
    console.log('📦 Payload:', payload);
    
    return this.http.put(url, payload, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store updated successfully:', response);
        if (response.success && response.store) {
          this.saveStore(response.store);
          // ✅ Update current user's store in localStorage
          const currentUser = this.getCurrentUser();
          if (currentUser) {
            currentUser.storeId = response.store;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            this.currentUserSubject.next(currentUser);
          }
        }
      }),
      catchError((error) => {
        console.error('❌ Error updating store:', error);
        // ✅ Enhanced error message
        let errorMsg = 'Error updating store';
        if (error.error?.message) {
          errorMsg = error.error.message;
        } else if (error.message) {
          errorMsg = error.message;
        }
        return throwError(() => new Error(errorMsg));
      })
    );
  }

  // ✅ Get Store by ID
  getStoreById(storeId: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get(`${this.apiUrl}/stores/${storeId}`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store fetched:', response);
      }),
      catchError(this.handleError)
    );
  }

  // ✅ ADMIN: Approve store
  approveStore(storeId: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    console.log('✅ Approving store:', storeId);
    
    return this.http.put(`${this.apiUrl}/admin/stores/${storeId}/approve`, {}, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store approved:', response);
        if (response.success && response.store) {
          this.saveStore(response.store);
        }
      }),
      catchError(this.handleError)
    );
  }

  // ✅ ADMIN: Deactivate store
  deactivateStore(storeId: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    console.log('🔴 Deactivating store:', storeId);
    
    return this.http.put(`${this.apiUrl}/admin/stores/${storeId}/deactivate`, {}, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store deactivated:', response);
        if (response.success && response.store) {
          this.saveStore(response.store);
        }
      }),
      catchError(this.handleError)
    );
  }

  // ✅ ADMIN: Delete store
  deleteStore(storeId: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('🗑️ Deleting store:', storeId);
    
    return this.http.delete(`${this.apiUrl}/admin/stores/${storeId}`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store deleted:', response);
        if (response.success) {
          // Clear store from localStorage if it was the current store
          const currentStore = this.getCurrentStore();
          if (currentStore && currentStore._id === storeId) {
            this.clearStore();
          }
        }
      }),
      catchError((error) => {
        console.error('❌ Error deleting store:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ ADMIN: Get all stores
  getAllStores(): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get(`${this.apiUrl}/admin/stores`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Stores loaded:', response);
      }),
      catchError(this.handleError)
    );
  }

  // ✅ ADMIN: Get all users
  getAllUsers(): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get(`${this.apiUrl}/users`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Users loaded:', response);
      }),
      catchError(this.handleError)
    );
  }

  // ✅ ADMIN: Delete user
  deleteUser(userId: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    console.log('🗑️ Deleting user:', userId);
    
    return this.http.delete(`${this.apiUrl}/users/${userId}`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ User deleted:', response);
      }),
      catchError((error) => {
        console.error('❌ Delete user error:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ ADMIN: Toggle user status
  toggleUserStatus(userId: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    return this.http.put(`${this.apiUrl}/users/${userId}/toggle`, {}, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Toggle user status response:', response);
      }),
      catchError((error) => {
        console.error('❌ Toggle user status error:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ ADMIN: Update user role
  updateUserRole(userId: string, newRole: string): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    return this.http.put(`${this.apiUrl}/users/${userId}/role`, { role: newRole }, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ User role updated:', response);
      }),
      catchError(this.handleError)
    );
  }

  // ✅ Helper method to refresh user data
  refreshUserData(): Observable<any> {
    const token = localStorage.getItem('token');
    if (!token) {
      return throwError(() => new Error('Not authenticated'));
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get(`${this.apiUrl}/me`, { headers }).pipe(
      tap((response: any) => {
        if (response.success) {
          this.currentUserSubject.next(response.user);
          this.isLoggedInSubject.next(true);
          localStorage.setItem('currentUser', JSON.stringify(response.user));
          if (response.user?.store) {
            this.saveStore(response.user.store);
          }
          console.log('✅ User data refreshed');
        }
      }),
      catchError((error) => {
        console.error('❌ Error refreshing user data:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Error handler
  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Client Error: ${error.error.message}`;
      console.error('Client-side error:', error.error);
    } else {
      // Server-side error
      errorMessage = `Server Error: ${error.status} - ${error.message}`;
      console.error('Server-side error:', error);
      
      if (error.status === 0) {
        errorMessage = 'Cannot connect to server. Make sure backend is running on port 3000.';
      } else if (error.status === 401) {
        errorMessage = error.error?.message || 'Unauthorized. Please login again.';
        this.clearSession();
      } else if (error.status === 404) {
        errorMessage = error.error?.message || 'Resource not found';
      } else if (error.error?.message) {
        errorMessage = error.error.message;
      }
    }
    
    return throwError(() => new Error(errorMessage));
  }
  
  // ✅ Add this method for debugging
  debugAuthState(): void {
    console.log('🔍 === AUTH DEBUG ===');
    console.log('🔍 Token:', localStorage.getItem('token') ? 'Exists' : 'None');
    console.log('🔍 Current User:', this.getCurrentUser());
    console.log('🔍 Is Logged In:', this.isLoggedIn());
    console.log('🔍 User ID:', this.getCurrentUser()?.id || this.getCurrentUser()?._id || 'None');
    console.log('🔍 === END DEBUG ===');
  }
  // ✅ Forgot Password - Request reset link
  forgotPassword(email: string): Observable<any> {
    console.log('📧 Sending password reset link to:', email);
    
    return this.http.post(`${this.apiUrl}/forgot-password`, { email }).pipe(
      tap((response: any) => {
        console.log('✅ Password reset email sent:', response);
      }),
      catchError((error) => {
        console.error('❌ Forgot password error:', error);
        // Return a user-friendly message
        let errorMessage = 'Failed to send reset link. Please try again.';
        if (error.error?.message) {
          errorMessage = error.error.message;
        } else if (error.status === 404) {
          errorMessage = 'Password reset service is not available. Please contact support.';
        }
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  // ✅ Verify Reset Token
  verifyResetToken(token: string): Observable<any> {
    console.log('🔍 Verifying reset token');
    
    return this.http.post(`${this.apiUrl}/verify-reset-token`, { token }).pipe(
      tap((response: any) => {
        console.log('✅ Token verified:', response);
      }),
      catchError((error) => {
        console.error('❌ Token verification error:', error);
        let errorMessage = 'Invalid or expired reset link.';
        if (error.error?.message) {
          errorMessage = error.error.message;
        }
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  // ✅ Reset Password - Set new password
  resetPassword(token: string, newPassword: string): Observable<any> {
    console.log('🔑 Resetting password');
    
    return this.http.post(`${this.apiUrl}/reset-password`, { 
      token, 
      newPassword 
    }).pipe(
      tap((response: any) => {
        console.log('✅ Password reset successful:', response);
      }),
      catchError((error) => {
        console.error('❌ Reset password error:', error);
        let errorMessage = 'Failed to reset password. Please try again.';
        if (error.error?.message) {
          errorMessage = error.error.message;
        }
        return throwError(() => new Error(errorMessage));
      })
    );
  }
}