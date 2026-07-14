// src/app/models/review.model.ts

export interface Review {
  _id?: string;
  productId: string;
  userId: string;
  orderId?: string;
  rating: number;
  comment: string;
  title?: string;
  userName: string;
  isVerifiedPurchase: boolean;
  helpfulCount: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewResponse {
  success: boolean;
  reviews: Review[];
  totalReviews: number;
  averageRating: number;
}