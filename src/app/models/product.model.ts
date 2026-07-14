// src/app/models/product.model.ts

export interface Review {
  id?: number;
  _id?: string;
  userId?: string;
  productId?: string;
  user?: string;
  userName?: string;
  rating: number;
  date?: string;
  comment: string;
  title?: string;
  isVerifiedPurchase?: boolean;
  helpfulCount?: number;
  createdAt?: Date;
  updatedAt?: Date;
}