// src/app/app.component.ts
import { Component, OnInit } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { AuthService } from './auth/auth.service';
import { ChatService } from './chat/chat.service';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  title = 'online-selling-app';
  isLoggedIn: boolean = false;
  unreadCount: number = 0;
  private currentUrl: string = '';

  constructor(
    public authService: AuthService,
    private router: Router,
    private chatService: ChatService
  ) {
    console.log('🚀 AppComponent constructor');
    
    this.authService.isLoggedIn$.subscribe({
      next: (status) => {
        console.log('🔐 Login status changed in AppComponent:', status);
        this.isLoggedIn = status;
        if (status) {
          this.loadUnreadCount();
        }
      }
    });

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.currentUrl = event.url;
      console.log('📍 Current URL:', this.currentUrl);
    });
  }

  ngOnInit(): void {
    console.log('🔄 AppComponent ngOnInit - checking current user');
    
    // ✅ Check if user is already logged in
    this.isLoggedIn = this.authService.isLoggedIn();
    console.log('🔐 isLoggedIn on init:', this.isLoggedIn);
    
    // ✅ Force check after a short delay
    setTimeout(() => {
      this.isLoggedIn = this.authService.isLoggedIn();
      console.log('🔐 isLoggedIn after delay:', this.isLoggedIn);
    }, 500);
    
    // Periodically check unread count
    setInterval(() => {
      if (this.isLoggedIn) {
        this.loadUnreadCount();
      }
    }, 10000);
  }

  loadUnreadCount(): void {
    this.chatService.getUnreadCount().subscribe({
      next: (count) => {
        this.unreadCount = count;
      },
      error: (error) => {
        console.error('Error loading unread count:', error);
      }
    });
  }

  logout(): void {
    this.authService.logout();
  }

  isAuthPage(): boolean {
    return this.currentUrl === '/login' || 
           this.currentUrl === '/register' ||
           this.currentUrl.startsWith('/login') ||
           this.currentUrl.startsWith('/register');
  }

  isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  isStoreOwner(): boolean {
    return this.authService.isStoreOwner();
  }

  isCustomer(): boolean {
    return this.authService.isCustomer();
  }

  getCurrentUser(): any {
    return this.authService.getCurrentUser();
  }
}
