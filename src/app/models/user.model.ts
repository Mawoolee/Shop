// src/app/models/user.model.ts

// ============================================
// ✅ USER INTERFACE
// ============================================
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'store_owner' | 'customer';
  isActive: boolean;
  phone?: string;
  address?: string;
  city?: string;
  province?: string;
  zipCode?: string;
  storeName?: string;
  storeDescription?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

// ============================================
// ✅ AUTH INTERFACES
// ============================================
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  role?: 'customer' | 'store_owner';
  storeName?: string;
  storeDescription?: string;
  phone?: string;
  address?: string;
  city?: string;
  province?: string;
  zipCode?: string;
}

// ============================================
// ✅ APPROVED STORE EMAILS (matching backend)
// ============================================
export const APPROVED_STORE_EMAILS = [
  'store@lazshopee.com',
  'carmie@lazshopee.com',
  'seller@lazshopee.com'
] as const;

// ============================================
// ✅ VALIDATION HELPERS
// ============================================

/**
 * Check if email is approved for store owner registration
 * @param email - Email to check
 * @returns boolean indicating if email is approved
 */
export function isApprovedStoreEmail(email: string): boolean {
  return APPROVED_STORE_EMAILS.includes(email.toLowerCase().trim() as any);
}

/**
 * Validate register data before submission
 * @param data - Register data to validate
 * @returns Object with validation result and errors
 */
export function validateRegisterData(data: RegisterData): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // ✅ Email validation
  if (!data.email || !data.email.includes('@')) {
    errors.push('Please enter a valid email address');
  }

  // ✅ Password validation
  if (!data.password || data.password.length < 6) {
    errors.push('Password must be at least 6 characters');
  }

  if (data.password !== data.confirmPassword) {
    errors.push('Passwords do not match');
  }

  // ✅ Store owner email validation (matches backend validation)
  if (data.role === 'store_owner') {
    if (!isApprovedStoreEmail(data.email)) {
      errors.push('This email is not approved for store owner registration. Please use an approved email address.');
    }
  }

  // ✅ Required fields
  if (!data.firstName || data.firstName.trim() === '') {
    errors.push('First name is required');
  }

  if (!data.lastName || data.lastName.trim() === '') {
    errors.push('Last name is required');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Get list of approved store emails for UI display
 * @returns Array of approved store email addresses
 */
export function getApprovedStoreEmails(): string[] {
  return [...APPROVED_STORE_EMAILS];
}

/**
 * Check if a user can register as a store owner
 * @param email - Email to check
 * @returns boolean indicating if user can register as store owner
 */
export function canRegisterAsStoreOwner(email: string): boolean {
  return isApprovedStoreEmail(email);
}

// ============================================
// ✅ PRODUCT MODEL
// ============================================
export interface Product {
  id: number;
  name: string;
  price: number;
  imageUrl: string;
  description?: string;
  category?: string;
  inStock?: number;
  rating?: number;
  quantity?: number;
  storeId?: string;
  storeName?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Category {
  id: number;
  name: string;
  count?: number;
}

export interface ProductFilters {
  category?: string;
  search?: string;
  sort?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
}

// ============================================
// ✅ ORDER MODEL
// ============================================
export interface Order {
  id: string;
  orderNumber: string;
  date: Date;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  items: OrderItem[];
  total: number;
  shippingFee: number;
  grandTotal: number;
  shippingAddress?: {
    address: string;
    city: string;
    province: string;
    zipCode: string;
  };
  paymentMethod?: string;
  paymentStatus?: 'pending' | 'paid' | 'failed';
  notes?: string;
  userId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  subtotal: number;
}

// ============================================
// ✅ CART MODEL
// ============================================
export interface CartItem {
  productId: number;
  product: Product;
  quantity: number;
  subtotal: number;
}

// ============================================
// ✅ API RESPONSE MODELS
// ============================================
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  user?: User;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ============================================
// ✅ STORE MODEL
// ============================================
export interface Store {
  id: string;
  name: string;
  description?: string;
  logo?: string;
  banner?: string;
  address?: string;
  city?: string;
  province?: string;
  latitude?: number;
  longitude?: number;
  ownerId: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface StoreCreateData {
  name: string;
  description?: string;
  logo?: string;
  banner?: string;
  address?: string;
  city?: string;
  province?: string;
  latitude?: number;
  longitude?: number;
}

export interface StoreUpdateData extends Partial<StoreCreateData> {
  id: string;
}

// ============================================
// ✅ ENUMS AND CONSTANTS
// ============================================
export const UserRoles = {
  ADMIN: 'admin',
  STORE_OWNER: 'store_owner',
  CUSTOMER: 'customer'
} as const;

export type UserRole = typeof UserRoles[keyof typeof UserRoles];

export const OrderStatus = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
} as const;

export type OrderStatusType = typeof OrderStatus[keyof typeof OrderStatus];

export const OrderStatusLabels: Record<OrderStatusType, string> = {
  pending: 'Pending',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled'
};

export const OrderStatusColors: Record<OrderStatusType, string> = {
  pending: '#ff9800',
  processing: '#2196f3',
  shipped: '#9c27b0',
  delivered: '#4caf50',
  cancelled: '#f44336'
};