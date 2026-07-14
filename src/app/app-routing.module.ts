// src/app/app-routing.module.ts
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { ProductListComponent } from './product/product-list/product-list.component';
import { ProductDetailComponent } from './product/product-detail/product-detail.component';
import { CartListComponent } from './cart/cart-list/cart-list.component';
import { CheckoutComponent } from './checkout/checkout.component';
import { OrdersListComponent } from './order/orders-list/orders-list.component';
import { OrderTrackerComponent } from './order/order-tracker/order-tracker.component';
import { WishlistPageComponent } from './wishlist/wishlist-page/wishlist-page.component';
import { LoginComponent } from './auth/login/login.component';
import { RegisterComponent } from './auth/register/register.component';
import { AdminDashboardComponent } from './admin/admin-dashboard/admin-dashboard.component';
import { StoreDashboardComponent } from './store/store-dashboard/store-dashboard.component';
import { ChatListComponent } from './chat/chat-list/chat-list.component';
import { ChatDetailComponent } from './chat/chat-detail/chat-detail.component';
import { AuthGuard } from './guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';
import { StoreChatComponent } from './store/store-chat/store-chat.component';
import { ForgotPasswordComponent } from './auth/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';

const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'products', component: ProductListComponent },
  { path: 'products/:id', component: ProductDetailComponent },
  { path: 'cart', component: CartListComponent, canActivate: [AuthGuard] },
  { path: 'checkout', component: CheckoutComponent, canActivate: [AuthGuard] },
  { path: 'orders', component: OrdersListComponent, canActivate: [AuthGuard] },
  { path: 'orders/:id', component: OrderTrackerComponent, canActivate: [AuthGuard] },
  { path: 'wishlist', component: WishlistPageComponent, canActivate: [AuthGuard] },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'admin', component: AdminDashboardComponent, canActivate: [AdminGuard] },
  { path: 'store-dashboard', component: StoreDashboardComponent, canActivate: [AuthGuard] },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },  // ✅ Add this
  { path: 'reset-password/:token', component: ResetPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent }, // For query param
  // ✅ Chat routes
  { path: 'chat', component: ChatListComponent, canActivate: [AuthGuard] },
  { path: 'chat/:id', component: ChatDetailComponent, canActivate: [AuthGuard] },
  { path: 'store/chat', component: StoreChatComponent },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }