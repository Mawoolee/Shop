import { Product } from "./product";

// src/app/models/user.ts
export interface User {
  [x: string]: any;
_id: string;
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'store_owner' | 'customer';
  phone?: string;
  address?: string;
  city?: string;
  province?: string;
  zipCode?: string;
  createdAt: Date;
  isActive: boolean;
  storeId?: string;
  storeName?: string;        // ✅ Add this
  storeDescription?: string; // ✅ Add this
}

export interface Store {
_id: any;
  id: string;
  name: string;
  description: string;
  logo: string;
  banner: string;
  ownerId: string;
  address: string;
  city: string;
  province: string;
  isActive: boolean;
  isApproved: boolean;
  createdAt: Date;
  products: Product[];
  latitude?: number;
  longitude?: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  isActive: boolean;
  createdAt: Date;
}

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
  role: 'customer' | 'store_owner' | 'admin';
  phone?: string;
  address?: string;
  city?: string;
  province?: string;
  zipCode?: string;
  storeName?: string;
  storeDescription?: string;
}