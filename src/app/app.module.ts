// src/app/app.module.ts

import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientModule } from '@angular/common/http';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

// ✅ NgRx
import { StoreModule } from '@ngrx/store';
import { EffectsModule } from '@ngrx/effects';
import { StoreDevtoolsModule } from '@ngrx/store-devtools';
import { reducers, metaReducers } from './store';
import { AuthEffects } from './store/effects/auth.effects';
import { ProductEffects } from './store/effects/product.effects';

// ✅ Material Modules
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialogModule } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatBadgeModule } from '@angular/material/badge';
import { CommonModule } from '@angular/common';
import { MaterialModule } from './shared/material.module';

// ✅ Import AppRoutingModule
import { AppRoutingModule } from './app-routing.module';

// ✅ Import Components
import { AppComponent } from './app.component';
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
import { StoreChatComponent } from './store/store-chat/store-chat.component';
import { ForgotPasswordComponent } from './auth/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';

// Chat module
import { ChatModule } from './chat/chat.module';

// ✅ Standalone Component - Import this, don't declare it
import { StoreMapComponent } from './store/store-map/store-map.component';

import { environment } from '../environments/environment';

@NgModule({
  declarations: [
    // ✅ Non-standalone components
    AppComponent,
    HomeComponent,
    ProductListComponent,
    ProductDetailComponent,
    CartListComponent,
    CheckoutComponent,
    OrdersListComponent,
    OrderTrackerComponent,
    WishlistPageComponent,
    LoginComponent,
    RegisterComponent,
    AdminDashboardComponent,
    StoreDashboardComponent,
    StoreChatComponent,
    ForgotPasswordComponent,  // ✅ Add this
    ResetPasswordComponent     // ✅ Add this
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    AppRoutingModule,
    CommonModule,
    MaterialModule,
    ChatModule,
    // ✅ NgRx Store - THIS IS WHAT YOU'RE MISSING
    StoreModule.forRoot(reducers, { metaReducers }),
    EffectsModule.forRoot([AuthEffects, ProductEffects]),
    StoreDevtoolsModule.instrument({
      maxAge: 25,
      logOnly: environment.production,
      autoPause: true
    }),
    
    // ✅ Material Modules
    MatToolbarModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatDialogModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatBadgeModule,
    
    // ✅ Standalone component - import it
    StoreMapComponent
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }