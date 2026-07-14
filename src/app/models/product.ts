// src/app/models/product.ts
export interface Product {
  storeName: any;
  _id: string;
  storeId: any;
  id: number;
  name: string;
  price: number;
  imageUrl: string;
  image?: string; // Optional for compatibility
  description?: string;
  category?: string;
  inStock?: number;
  stock?: number; // Optional for compatibility
  rating?: number;
  quantity?: number;
  reviews?: Review[];
}

export interface Review {
  userId: any;
userName: any;
  title: string;
  id: number;
  user: string;
  rating: number;
  date: string;
  comment: string;
}

export interface Category {
  id: number;
  name: string;
  icon?: string;
  count?: number;
}