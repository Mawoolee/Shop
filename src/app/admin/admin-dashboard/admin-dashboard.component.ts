// src/app/admin/admin-dashboard/admin-dashboard.component.ts
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { User } from '../../models/user';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  users: User[] = [];
  stores: any[] = [];
  loading: boolean = true;
  activeTab: string = 'users';
  stats = {
    totalUsers: 0,
    totalStores: 0,
    pendingStores: 0,
    activeUsers: 0
  };

  constructor(
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) { }

  ngOnInit(): void {
    if (!this.authService.isAdmin()) {
      this.snackBar.open('Access denied. Admin only.', 'Close', { duration: 3000 });
      this.router.navigate(['/']);
      return;
    }
    this.loadData();
  }

  loadData(): void {
    this.loading = true;
    
    this.authService.getAllUsers().subscribe({
      next: (response: any) => {
        if (response.success) {
          this.users = response.users;
          this.stats.totalUsers = this.users.length;
          this.stats.activeUsers = this.users.filter(u => u.isActive).length;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading users:', error);
        this.loading = false;
        this.snackBar.open('Failed to load users', 'Close', { duration: 3000 });
      }
    });

    this.authService.getAllStores().subscribe({
      next: (response: any) => {
        if (response.success) {
          this.stores = response.stores;
          this.stats.totalStores = this.stores.length;
          this.stats.pendingStores = this.stores.filter(s => !s.isApproved).length;
          console.log('✅ Stores loaded:', this.stores);
        }
      },
      error: (error) => {
        console.error('Error loading stores:', error);
        this.snackBar.open('Failed to load stores', 'Close', { duration: 3000 });
      }
    });
  }

  toggleUserStatus(userId: string): void {
    console.log('🔄 Toggling user status for:', userId);
    
    if (!userId) {
      this.snackBar.open('Invalid user ID', 'Close', { duration: 3000 });
      return;
    }
    
    this.authService.toggleUserStatus(userId).subscribe({
      next: (response: any) => {
        if (response.success) {
          this.snackBar.open(response.message, 'Close', { duration: 3000 });
          this.loadData();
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

  deleteUser(userId: string, userEmail: string): void {
    console.log('🗑️ Deleting user:', userId, userEmail);
    
    if (!userId) {
      this.snackBar.open('Invalid user ID', 'Close', { duration: 3000 });
      return;
    }
    
    const user = this.users.find(u => u.id === userId || u._id === userId);
    const isActive = user?.isActive;
    
    let message = `Are you sure you want to permanently delete this user (${userEmail})?`;
    if (isActive) {
      message = `⚠️ This user is ACTIVE. Are you sure you want to permanently delete this user (${userEmail})? This action cannot be undone.`;
    } else {
      message = `Are you sure you want to permanently delete this inactive user (${userEmail})? This action cannot be undone.`;
    }
    
    if (!confirm(message)) {
      return;
    }

    this.authService.deleteUser(userId).subscribe({
      next: (response: any) => {
        if (response.success) {
          this.snackBar.open(response.message, 'Close', { duration: 3000 });
          this.loadData();
        } else {
          this.snackBar.open(response.message || 'Error deleting user', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('Delete user error:', error);
        this.snackBar.open(error.message || 'Error deleting user', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ APPROVE STORE - Updated to use authService properly
  approveStore(storeId: string): void {
    console.log('✅ Approving store with ID:', storeId);
    
    if (!storeId) {
      console.error('❌ Store ID is undefined or null');
      this.snackBar.open('Invalid store ID', 'Close', { duration: 3000 });
      return;
    }
    
    this.loading = true;

    // ✅ Use authService.approveStore
    this.authService.approveStore(storeId).subscribe({
      next: (response: any) => {
        console.log('✅ Approve store response:', response);
        this.loading = false;
        
        if (response && response.success) {
          this.snackBar.open(response.message || 'Store approved successfully', 'Close', { duration: 3000 });
          this.loadData();
        } else {
          this.snackBar.open(response?.message || 'Error approving store', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('❌ Approve store error:', error);
        this.snackBar.open(error.message || 'Error approving store', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ DEACTIVATE STORE - Updated to use authService properly
  deactivateStore(storeId: string): void {
    console.log('🔴 Deactivating store with ID:', storeId);
    
    if (!storeId) {
      this.snackBar.open('Invalid store ID', 'Close', { duration: 3000 });
      return;
    }
    
    const store = this.stores.find(s => s._id === storeId || s.id === storeId);
    const storeName = store?.name || 'this store';
    
    if (!confirm(`Are you sure you want to deactivate "${storeName}"?`)) {
      return;
    }

    this.loading = true;

    // ✅ Use authService.deactivateStore
    this.authService.deactivateStore(storeId).subscribe({
      next: (response: any) => {
        console.log('✅ Deactivate store response:', response);
        this.loading = false;
        
        if (response && response.success) {
          this.snackBar.open(response.message || 'Store deactivated successfully', 'Close', { duration: 3000 });
          this.loadData();
        } else {
          this.snackBar.open(response?.message || 'Error deactivating store', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('❌ Deactivate store error:', error);
        this.snackBar.open(error.message || 'Error deactivating store', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ DELETE STORE - Updated to use authService properly
  deleteStore(storeId: string): void {
    console.log('🗑️ Deleting store with ID:', storeId);
    
    if (!storeId) {
      this.snackBar.open('Invalid store ID', 'Close', { duration: 3000 });
      return;
    }
    
    // ✅ Find store to show name in confirmation
    const store = this.stores.find(s => s._id === storeId || s.id === storeId);
    const storeName = store?.name || 'this store';
    
    if (!confirm(`Are you sure you want to permanently delete "${storeName}"? This will also delete all products associated with this store. This action cannot be undone.`)) {
      return;
    }

    this.loading = true;

    // ✅ Use authService.deleteStore
    this.authService.deleteStore(storeId).subscribe({
      next: (response: any) => {
        console.log('✅ Delete store response:', response);
        this.loading = false;
        
        if (response && response.success) {
          this.snackBar.open(response.message || 'Store deleted successfully', 'Close', { duration: 3000 });
          this.loadData();
        } else {
          this.snackBar.open(response?.message || 'Error deleting store', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('❌ Delete store error:', error);
        this.snackBar.open(error.message || 'Error deleting store', 'Close', { duration: 3000 });
      }
    });
  }

  switchTab(tab: string): void {
    console.log('📋 Switching to tab:', tab);
    this.activeTab = tab;
  }

  getRoleLabel(role: string): string {
    const labels: { [key: string]: string } = {
      'admin': 'Administrator',
      'store_owner': 'Store Owner',
      'customer': 'Customer'
    };
    return labels[role] || role;
  }

  getStatusBadgeClass(isActive: boolean): string {
    return isActive ? 'active' : 'inactive';
  }

  getStatusLabel(isActive: boolean): string {
    return isActive ? 'Active' : 'Inactive';
  }

  getStoreOwnerName(store: any): string {
    if (store.ownerId) {
      if (typeof store.ownerId === 'object') {
        return `${store.ownerId.firstName || ''} ${store.ownerId.lastName || ''}`.trim() || store.ownerId.email || 'Unknown';
      }
      return store.ownerId;
    }
    return 'Unknown';
  }

  getStoreOwnerEmail(store: any): string {
    if (store.ownerId && typeof store.ownerId === 'object') {
      return store.ownerId.email || '';
    }
    return '';
  }

  getInitials(firstName: string, lastName: string): string {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  }

  refresh(): void {
    console.log('🔄 Refreshing data...');
    this.loadData();
  }

  logout(): void {
    console.log('🔓 Logging out...');
    this.authService.logout();
  }
}