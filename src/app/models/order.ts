// src/app/models/order.ts
export interface Order {
_id: string;
  id: string;
  orderNumber: string;
  date: Date;
  createdAt?: string | number | Date;
  updatedAt?: string | number | Date;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  shippingFee: number;
  grandTotal: number;
  shippingAddress: ShippingAddress;
  paymentMethod: string;
  userId?: string;
  storeId?: string;
  tracking?: TrackingInfo[];
  ratings?: ProductRating[];
}

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  subtotal: number;
  rating?: number;
  ratingComment?: string;
  isRated?: boolean;
}

export interface ProductRating {
  productId: number;
  rating: number;
  comment: string;
  date: Date;
}

export interface ShippingAddress {
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  province: string;
  zipCode: string;
  phone: string;
  email: string;
}

export interface TrackingInfo {
  note: string;
  timestamp: Date;
  date: Date;
  status: string;
  description: string;
  location?: string;
}

export type OrderStatus = 
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export const OrderStatusLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled'
};

export const OrderStatusColors: Record<OrderStatus, string> = {
  pending: '#f39c12',
  confirmed: '#3498db',
  processing: '#9b59b6',
  shipped: '#2ecc71',
  delivered: '#27ae60',
  cancelled: '#e74c3c'
};

export const OrderStatusIcons: Record<OrderStatus, string> = {
  pending: 'pending',
  confirmed: 'check_circle',
  processing: 'settings',
  shipped: 'local_shipping',
  delivered: 'home',
  cancelled: 'cancel'
};