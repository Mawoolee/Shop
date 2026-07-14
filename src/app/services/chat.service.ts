// src/app/services/chat.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, tap, switchMap, map } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../environments/environment';

// ✅ Define interfaces locally
export interface ChatMessage {
  _id?: string;
  id?: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'store_owner' | 'admin';
  receiverId: string;
  receiverName: string;
  message: string;
  timestamp: Date;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
  content?: string; // ✅ Add for compatibility
  sender?: 'customer' | 'store_owner' | 'admin'; // ✅ Add for compatibility
}

export interface ChatConversation {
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
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private apiUrl = environment.apiUrl + '/chats';  // Not '/chat'
  
  // ✅ Subjects for real-time updates
  private newMessageSubject = new BehaviorSubject<any>(null);
  public newMessage$ = this.newMessageSubject.asObservable();
  
  private chatUpdateSubject = new BehaviorSubject<any>(null);
  chatUpdate$ = this.chatUpdateSubject.asObservable();
  
  // ✅ Local cache (for demo only)
  private conversations: ChatConversation[] = [];

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {
    console.log('📦 ChatService initialized');
    this.loadConversations();
    
    // ✅ Check if we should clear demo data
    this.clearDemoDataIfNeeded();
  }

  private loadConversations(): void {
    const saved = localStorage.getItem('chat_conversations');
    if (saved) {
      try {
        this.conversations = JSON.parse(saved);
        console.log('📦 Loaded conversations from localStorage:', this.conversations.length);
      } catch (e) {
        console.error('Error loading conversations:', e);
        this.conversations = [];
      }
    } else {
      console.log('📦 No conversations found in localStorage');
      this.conversations = [];
    }
  }

  // ✅ Clear demo data if it contains demo users
  private clearDemoDataIfNeeded(): void {
    // Check if conversations contain demo data
    const hasDemoData = this.conversations.some(c => 
      c.userId === 'customer-001' || 
      c.userName === 'Customer User' ||
      c.userId === 'store-001'
    );
    
    if (hasDemoData) {
      console.log('🗑️ Clearing demo conversations data...');
      this.conversations = [];
      this.saveConversations();
      console.log('✅ Demo conversations cleared');
    }
  }

  private saveConversations(): void {
    localStorage.setItem('chat_conversations', JSON.stringify(this.conversations));
    console.log('💾 Conversations saved to localStorage:', this.conversations.length);
  }

  // ✅ Get conversations based on role
  getConversations(endpoint: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('📦 Fetching conversations from:', `${this.apiUrl}/${endpoint}`);
    
    // ✅ Try API first
    return this.http.get(`${this.apiUrl}/${endpoint}`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Conversations loaded from API:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading conversations from API:', error);
        // ✅ Fallback to local
        console.log('📦 Using local conversations as fallback');
        const currentUser = this.authService.getCurrentUser();
        let filteredConversations = this.conversations;
        
        if (currentUser) {
          if (currentUser.role === 'customer') {
            filteredConversations = this.conversations.filter(c => c.userId === currentUser.id);
          } else if (currentUser.role === 'store_owner') {
            const storeData = localStorage.getItem('store');
            let storeId = '';
            if (storeData) {
              try {
                const store = JSON.parse(storeData);
                storeId = store._id || store.id;
              } catch (e) {
                console.error('Error parsing store:', e);
              }
            }
            filteredConversations = this.conversations.filter(c => c.storeId === storeId);
          }
        }
        
        return of({ success: true, conversations: filteredConversations });
      })
    );
  }

  // ✅ Get chats for store owner
  getStoreChats(): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('📦 Fetching store chats from:', `${this.apiUrl}/store/chats`);
    
    return this.http.get(`${this.apiUrl}/store/chats`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Store chats loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading store chats:', error);
        // ✅ Fallback to getConversations with 'store/chats'
        return this.getConversations('store/chats');
      })
    );
  }

  // ✅ Get chats for customer
  getCustomerChats(): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('📦 Fetching customer chats from:', `${this.apiUrl}/customer/chats`);
    
    return this.http.get(`${this.apiUrl}/customer/chats`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Customer chats loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading customer chats:', error);
        // ✅ Fallback to getConversations with 'customer/chats'
        return this.getConversations('customer/chats');
      })
    );
  }

  // ✅ Get messages for a chat
  getChatMessages(chatId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    console.log('📦 Fetching messages for chat:', chatId);
    console.log('📡 API URL:', `${this.apiUrl}/${chatId}/messages`);
    
    return this.http.get(`${this.apiUrl}/${chatId}/messages`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Messages loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading messages:', error);
        // ✅ Fallback to local
        const conversation = this.conversations.find(c => c._id === chatId || c.id === chatId);
        if (conversation) {
          console.log('📦 Using local messages as fallback');
          return of({ 
            success: true, 
            messages: conversation.messages,
            chat: conversation
          });
        }
        return throwError(() => error);
      })
    );
  }

  // ✅ Send message
  sendMessage(chatId: string, content: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    console.log('📤 Sending message to chat:', chatId);
    console.log('📤 Content:', content);
    
    return this.http.post(`${this.apiUrl}/${chatId}/messages`, { content }, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Message sent:', response);
        if (response && response.success) {
          this.newMessageSubject.next(response.data);
        }
      }),
      catchError((error) => {
        console.error('❌ Error sending message:', error);
        // ✅ Fallback to local
        const currentUser = this.authService.getCurrentUser();
        if (currentUser && currentUser.id) {
          // ✅ Find conversation
          let conversation = this.conversations.find(c => c._id === chatId || c.id === chatId);
          
          if (!conversation) {
            // ✅ Create new conversation
            const storeData = localStorage.getItem('store');
            let storeId = 'store-001';
            let storeName = "Carmie's Store";
            
            if (storeData) {
              try {
                const store = JSON.parse(storeData);
                storeId = store._id || store.id || 'store-001';
                storeName = store.name || "Carmie's Store";
              } catch (e) {
                console.error('Error parsing store:', e);
              }
            }
            
            conversation = {
              _id: chatId || 'conv-' + Date.now().toString().slice(-6),
              id: chatId || 'conv-' + Date.now().toString().slice(-6),
              userId: currentUser.id,
              userName: `${currentUser.firstName} ${currentUser.lastName}`,
              userRole: currentUser.role as any,
              storeId: storeId,
              storeName: storeName,
              lastMessage: content,
              lastMessageTime: new Date(),
              unreadCount: 0,
              isActive: true,
              messages: [],
              createdAt: new Date(),
              updatedAt: new Date()
            };
            this.conversations.push(conversation);
          }
          
          // ✅ Add message locally
          const newMessage = {
            _id: 'msg-' + Date.now().toString().slice(-6),
            id: 'msg-' + Date.now().toString().slice(-6),
            chatId: conversation._id,
            senderId: currentUser.id,
            senderName: `${currentUser.firstName} ${currentUser.lastName}`,
            senderRole: currentUser.role as any,
            receiverId: currentUser.role === 'customer' ? conversation.storeId : conversation.userId,
            receiverName: currentUser.role === 'customer' ? conversation.storeName : conversation.userName,
            message: content,
            content: content, // ✅ Add for compatibility
            sender: currentUser.role as any, // ✅ Add for compatibility
            timestamp: new Date(),
            read: false,
            createdAt: new Date(),
            updatedAt: new Date()
          };
          
          conversation.messages.push(newMessage);
          conversation.lastMessage = content;
          conversation.lastMessageTime = new Date();
          conversation.updatedAt = new Date();
          conversation.unreadCount += 1;
          
          this.saveConversations();
          this.newMessageSubject.next(newMessage);
          
          return of({ success: true, data: newMessage });
        }
        return throwError(() => error);
      })
    );
  }

  // ✅ Start a new chat
  startChat(storeId: string, customerId?: string, customerName?: string, customerEmail?: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const currentUser = this.authService.getCurrentUser();
    
    const payload = {
      storeId: storeId,
      customerId: customerId || currentUser?.id,
      customerName: customerName || (currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : ''),
      customerEmail: customerEmail || currentUser?.email
    };
    
    console.log('📤 Starting chat with payload:', payload);
    
    return this.http.post(`${this.apiUrl}/start`, payload, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Chat started:', response);
      }),
      catchError((error) => {
        console.error('❌ Error starting chat:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Mark messages as read
  markAsRead(chatId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    return this.http.put(`${this.apiUrl}/${chatId}/read`, {}, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Messages marked as read:', response);
      }),
      catchError((error) => {
        console.error('❌ Error marking messages as read:', error);
        // ✅ Fallback to local
        const conversation = this.conversations.find(c => c._id === chatId || c.id === chatId);
        if (conversation) {
          conversation.unreadCount = 0;
          conversation.messages.forEach(msg => {
            msg.read = true;
          });
          this.saveConversations();
          return of({ success: true });
        }
        return throwError(() => error);
      })
    );
  }

  // ✅ Get unread count
  getUnreadCount(): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get(`${this.apiUrl}/unread/count`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Unread count:', response);
      }),
      catchError((error) => {
        console.error('❌ Error getting unread count:', error);
        // ✅ Fallback to local
        const currentUser = this.authService.getCurrentUser();
        if (currentUser && currentUser.id) {
          const totalUnread = this.conversations.reduce((sum, conv) => {
            return sum + conv.unreadCount;
          }, 0);
          return of({ success: true, count: totalUnread });
        }
        return of({ success: true, count: 0 });
      })
    );
  }

  // ✅ Close chat
  closeChat(chatId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.put(`${this.apiUrl}/${chatId}/close`, {}, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Chat closed:', response);
        if (response && response.success) {
          this.chatUpdateSubject.next(response.chat);
        }
      }),
      catchError((error) => {
        console.error('❌ Error closing chat:', error);
        // ✅ Fallback to local
        const conversation = this.conversations.find(c => c._id === chatId || c.id === chatId);
        if (conversation) {
          conversation.isActive = false;
          this.saveConversations();
          this.chatUpdateSubject.next(conversation);
          return of({ success: true, chat: conversation });
        }
        return throwError(() => error);
      })
    );
  }

  // ✅ Helper: Get local conversations
  getLocalConversations(): ChatConversation[] {
    return this.conversations;
  }
}