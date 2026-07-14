// src/app/chat/chat-list/chat-list.component.ts

import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ChatService } from '../../services/chat.service';
import { AuthService } from '../../auth/auth.service';

// ✅ Define local interface
interface ChatConversation {
  _id: string;
  id: string;
  userId: string;
  userName: string;
  userRole: 'customer' | 'store_owner' | 'admin';
  storeId: string;
  storeName: string;
  lastMessage: string;
  lastMessageTime: Date;
  unreadCount: number;
  isActive: boolean;
  messages: any[];
  createdAt: Date;
  updatedAt: Date;
}

@Component({
  selector: 'app-chat-list',
  templateUrl: './chat-list.component.html',
  styleUrls: ['./chat-list.component.css']
})
export class ChatListComponent implements OnInit {
  conversations: ChatConversation[] = [];
  loading: boolean = true;
  error: string | null = null;

  constructor(
    private chatService: ChatService,
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadConversations();
  }

  loadConversations(): void {
    this.loading = true;
    this.error = null;
    
    console.log('📦 Loading conversations...');
    
    // ✅ Check if user is logged in
    if (!this.authService.isLoggedIn()) {
      this.error = 'Please login to view your conversations.';
      this.loading = false;
      return;
    }
    
    const currentUser = this.authService.getCurrentUser();
    console.log('👤 Current user:', currentUser);
    
    if (!currentUser) {
      this.error = 'User not found. Please login again.';
      this.loading = false;
      return;
    }
    
    // ✅ For customers, use getCustomerChats
    if (currentUser.role === 'customer') {
      this.chatService.getCustomerChats().subscribe({
        next: (response: any) => {
          console.log('✅ Customer chats loaded:', response);
          if (response && response.success) {
            this.conversations = this.convertToConversations(response.chats || []);
          } else {
            this.loadLocalConversations();
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('❌ Error loading customer chats:', error);
          this.loadLocalConversations();
          this.loading = false;
        }
      });
    } else {
      // ✅ For store owners, use getStoreChats
      this.chatService.getStoreChats().subscribe({
        next: (response: any) => {
          console.log('✅ Store chats loaded:', response);
          if (response && response.success) {
            this.conversations = this.convertToConversations(response.chats || []);
          } else {
            this.loadLocalConversations();
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('❌ Error loading store chats:', error);
          this.loadLocalConversations();
          this.loading = false;
        }
      });
    }
  }

  // ✅ Load local conversations with filtering
  loadLocalConversations(): void {
    console.log('📦 Loading local conversations...');
    
    const currentUser = this.authService.getCurrentUser();
    const endpoint = currentUser?.role === 'customer' ? 'customer/chats' : 'store/chats';
    
    this.chatService.getConversations(endpoint).subscribe({
      next: (response: any) => {
        console.log('✅ Local conversations loaded:', response);
        if (response && response.success) {
          this.conversations = response.conversations || [];
        } else {
          this.conversations = [];
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('❌ Error loading local conversations:', error);
        this.conversations = [];
        this.loading = false;
      }
    });
  }

  // ✅ Convert API response to ChatConversation format
  private convertToConversations(chats: any[]): ChatConversation[] {
    return chats.map(chat => ({
      _id: chat._id || chat.id,
      id: chat.id || chat._id,
      userId: chat.customerId?._id || chat.customerId || chat.userId || '',
      userName: chat.customerName || chat.customerId?.firstName + ' ' + chat.customerId?.lastName || 'Customer',
      userRole: 'customer',
      storeId: chat.storeId?._id || chat.storeId || '',
      storeName: chat.storeId?.name || 'Store',
      lastMessage: chat.lastMessage || 'No messages yet',
      lastMessageTime: chat.lastMessageTime || chat.updatedAt || new Date(),
      unreadCount: chat.unreadCount || 0,
      isActive: chat.isActive !== undefined ? chat.isActive : true,
      messages: [],
      createdAt: chat.createdAt || new Date(),
      updatedAt: chat.updatedAt || new Date()
    }));
  }

  // ✅ GO BACK - Navigate to previous page
  goBack(): void {
    this.router.navigate(['/']);
  }

  // ✅ OPEN CHAT - Navigate to chat detail
  openChat(conversationId: string | undefined): void {
    if (!conversationId) {
      console.error('❌ No conversation ID provided');
      return;
    }
    console.log('🔍 Opening chat:', conversationId);
    this.router.navigate(['/chat', conversationId]);
  }

  // ✅ Get initials from name
  getInitials(name: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  // ✅ Format time
  formatTime(date: Date | string | undefined): string {
    if (!date) return '';
    const d = new Date(date);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    if (diff < 172800000) return 'Yesterday';
    return d.toLocaleDateString();
  }

  // ✅ Get status class for conversation
  getStatusClass(conversation: ChatConversation): string {
    if (!conversation.isActive) return 'closed';
    if (conversation.unreadCount > 0) return 'unread';
    return 'active';
  }

  // ✅ GET STATUS LABEL - Display status text
  getStatusLabel(conversation: ChatConversation): string {
    if (!conversation.isActive) return 'Closed';
    if (conversation.unreadCount > 0) return `${conversation.unreadCount} unread`;
    return 'Active';
  }

  // ✅ Refresh conversations
  refresh(): void {
    this.loadConversations();
  }
}