// src/app/services/chat.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { ChatMessage, ChatConversation } from '../models/chat';
import { AuthService } from '../auth/auth.service';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private apiUrl = environment.apiUrl + '/chats';
  
  // ✅ Subjects for real-time updates
  private newMessageSubject = new BehaviorSubject<ChatMessage | null>(null);
  newMessage$ = this.newMessageSubject.asObservable();
  
  private chatUpdateSubject = new BehaviorSubject<ChatConversation | null>(null);
  chatUpdate$ = this.chatUpdateSubject.asObservable();
  
  // ✅ Local cache
  private conversations: ChatConversation[] = [];
  private conversationsSubject = new BehaviorSubject<ChatConversation[]>([]);

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {
    console.log('📦 ChatService initialized');
    this.loadConversations();
    this.createDemoConversations();
  }

  private loadConversations(): void {
    const saved = localStorage.getItem('chat_conversations');
    if (saved) {
      try {
        this.conversations = JSON.parse(saved);
        this.conversationsSubject.next(this.conversations);
      } catch (e) {
        console.error('Error loading conversations:', e);
      }
    }
  }

  private saveConversations(): void {
    localStorage.setItem('chat_conversations', JSON.stringify(this.conversations));
    this.conversationsSubject.next(this.conversations);
  }

  private createDemoConversations(): void {
    if (this.conversations.length === 0) {
      const now = new Date();
      const demoConversations: ChatConversation[] = [
        {
          _id: 'conv-001',
          id: 'conv-001',
          userId: 'customer-001',
          userName: 'Customer User',
          userRole: 'customer',
          storeId: 'store-001',
          storeName: "Carmie's Store",
          lastMessage: 'Hello! I\'m interested in the product.',
          lastMessageTime: new Date(now.getTime() - 3600000),
          unreadCount: 2,
          isActive: true,
          messages: [
            {
              _id: 'msg-001',
              id: 'msg-001',
              chatId: 'conv-001',
              senderId: 'customer-001',
              senderName: 'Customer User',
              senderRole: 'customer',
              receiverId: 'store-001',
              receiverName: "Carmie's Store",
              message: 'Hello! I\'m interested in the product.',
              content: 'Hello! I\'m interested in the product.',
              sender: 'customer',
              timestamp: new Date(now.getTime() - 7200000),
              read: true,
              createdAt: new Date(now.getTime() - 7200000),
              updatedAt: new Date(now.getTime() - 7200000)
            },
            {
              _id: 'msg-002',
              id: 'msg-002',
              chatId: 'conv-001',
              senderId: 'store-001',
              senderName: "Carmie's Store",
              senderRole: 'store_owner',
              receiverId: 'customer-001',
              receiverName: 'Customer User',
              message: 'Hi! Thank you for your interest. Which product are you looking at?',
              content: 'Hi! Thank you for your interest. Which product are you looking at?',
              sender: 'store_owner',
              timestamp: new Date(now.getTime() - 3600000),
              read: false,
              createdAt: new Date(now.getTime() - 3600000),
              updatedAt: new Date(now.getTime() - 3600000)
            },
            {
              _id: 'msg-003',
              id: 'msg-003',
              chatId: 'conv-001',
              senderId: 'customer-001',
              senderName: 'Customer User',
              senderRole: 'customer',
              receiverId: 'store-001',
              receiverName: "Carmie's Store",
              message: 'The iPhone 15. Is it still available?',
              content: 'The iPhone 15. Is it still available?',
              sender: 'customer',
              timestamp: new Date(now.getTime() - 1800000),
              read: false,
              createdAt: new Date(now.getTime() - 1800000),
              updatedAt: new Date(now.getTime() - 1800000)
            }
          ],
          createdAt: new Date(now.getTime() - 86400000),
          updatedAt: new Date(now.getTime() - 1800000)
        }
      ];

      this.conversations = demoConversations;
      this.saveConversations();
    }
  }

  // ✅ Get conversations
  getConversations(): Observable<ChatConversation[]> {
    console.log('📦 getConversations called');
    
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser || !currentUser.id) {
      return of([]);
    }

    let userConversations = this.conversations;
    
    if (currentUser.role === 'customer') {
      userConversations = this.conversations.filter(c => c.userId === currentUser.id);
    } else if (currentUser.role === 'store_owner') {
      userConversations = this.conversations.filter(c => c.storeId === 'store-001');
    }

    userConversations.sort((a, b) => {
      const timeA = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0;
      const timeB = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0;
      return timeB - timeA;
    });

    return of(userConversations);
  }

  // ✅ Get chats for store owner
  getStoreChats(): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get<any>(`${this.apiUrl}/store/chats`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Chats loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading chats:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Get chats for customer
  getCustomerChats(): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get<any>(`${this.apiUrl}/customer/chats`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Customer chats loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading customer chats:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Get messages for a chat
  getChatMessages(chatId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get<any>(`${this.apiUrl}/${chatId}/messages`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Messages loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading messages:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Get conversation messages (local)
  getConversationMessages(conversationId: string): Observable<ChatMessage[]> {
    const conversation = this.conversations.find(c => c._id === conversationId || c.id === conversationId);
    if (!conversation) {
      return of([]);
    }

    const currentUser = this.authService.getCurrentUser();
    if (currentUser && currentUser.id) {
      conversation.messages.forEach(msg => {
        if (msg.receiverId === currentUser.id) {
          msg.read = true;
        }
      });
      conversation.unreadCount = 0;
      this.saveConversations();
    }

    return of(conversation.messages);
  }

  // ✅ Send message (local)
  sendMessageLocal(conversationId: string, message: string): Observable<ChatMessage> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser || !currentUser.id) {
      return throwError(() => new Error('User not logged in'));
    }

    let conversation = this.conversations.find(c => c._id === conversationId || c.id === conversationId);
    
    if (!conversation) {
      const newConversation: ChatConversation = {
        _id: 'conv-' + Date.now().toString().slice(-6),
        id: 'conv-' + Date.now().toString().slice(-6),
        userId: currentUser.id,
        userName: currentUser.firstName + ' ' + currentUser.lastName,
        userRole: currentUser.role as any,
        storeId: 'store-001',
        storeName: "Carmie's Store",
        lastMessage: message,
        lastMessageTime: new Date(),
        unreadCount: 0,
        isActive: true,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
      this.conversations.push(newConversation);
      conversation = newConversation;
    }

    let receiverId = '';
    let receiverName = '';
    if (currentUser.role === 'customer') {
      receiverId = 'store-001';
      receiverName = "Carmie's Store";
    } else if (currentUser.role === 'store_owner') {
      receiverId = 'customer-001';
      receiverName = 'Customer User';
    }

    const newMessage: ChatMessage = {
      _id: 'msg-' + Date.now().toString().slice(-6),
      id: 'msg-' + Date.now().toString().slice(-6),
      chatId: conversation._id || conversation.id || '',
      senderId: currentUser.id,
      senderName: currentUser.firstName + ' ' + currentUser.lastName,
      senderRole: currentUser.role as any,
      receiverId: receiverId,
      receiverName: receiverName,
      message: message,
      content: message,
      sender: currentUser.role as any,
      timestamp: new Date(),
      read: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    conversation.messages.push(newMessage);
    conversation.lastMessage = message;
    conversation.lastMessageTime = new Date();
    conversation.updatedAt = new Date();
    conversation.unreadCount += 1;

    this.saveConversations();
    this.newMessageSubject.next(newMessage);
    return of(newMessage);
  }

  // ✅ Send message (API)
  sendMessage(chatId: string, content: string, type: string = 'text', attachmentUrl: string = ''): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const payload = { content, type, attachmentUrl };
    
    return this.http.post<any>(`${this.apiUrl}/${chatId}/messages`, payload, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Message sent:', response);
        if (response.success && response.data) {
          // ✅ Convert API response to ChatMessage format
          const messageData = response.data;
          const chatMessage: ChatMessage = {
            _id: messageData._id || messageData.id,
            id: messageData.id || messageData._id,
            chatId: messageData.chatId || chatId,
            senderId: messageData.senderId || '',
            senderName: messageData.senderName || '',
            senderRole: messageData.senderRole || 'customer',
            receiverId: messageData.receiverId || '',
            receiverName: messageData.receiverName || '',
            message: messageData.content || messageData.message || content,
            content: messageData.content || messageData.message || content,
            sender: messageData.sender || 'customer',
            timestamp: messageData.timestamp || new Date(),
            read: messageData.read || false,
            type: messageData.type || 'text',
            attachmentUrl: messageData.attachmentUrl || '',
            createdAt: messageData.createdAt || new Date(),
            updatedAt: messageData.updatedAt || new Date()
          };
          this.newMessageSubject.next(chatMessage);
        }
      }),
      catchError((error) => {
        console.error('❌ Error sending message:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Start new chat
  startConversation(storeId: string, storeName: string, customerId?: string, customerName?: string, customerEmail?: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const currentUser = this.authService.getCurrentUser();
    const payload = {
      storeId: storeId,
      customerId: customerId || currentUser?.id,
      customerName: customerName || `${currentUser?.firstName} ${currentUser?.lastName}`,
      customerEmail: customerEmail || currentUser?.email
    };
    
    console.log('📤 Starting chat with payload:', payload);
    
    return this.http.post<any>(`${this.apiUrl}/start`, payload, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Chat started:', response);
        if (response.success && response.chat) {
          this.chatUpdateSubject.next(response.chat);
        }
      }),
      catchError((error) => {
        console.error('❌ Error starting chat:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Close chat
  closeChat(chatId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.put<any>(`${this.apiUrl}/${chatId}/close`, {}, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Chat closed:', response);
        if (response.success && response.chat) {
          this.chatUpdateSubject.next(response.chat);
        }
      }),
      catchError((error) => {
        console.error('❌ Error closing chat:', error);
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
    
    return this.http.get<any>(`${this.apiUrl}/unread/count`, { headers }).pipe(
      tap((response: any) => {
        console.log('✅ Unread count:', response);
      }),
      catchError((error) => {
        console.error('❌ Error fetching unread count:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Get local unread count
  getLocalUnreadCount(): Observable<number> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser || !currentUser.id) {
      return of(0);
    }

    const totalUnread = this.conversations.reduce((sum, conv) => {
      return sum + conv.unreadCount;
    }, 0);

    return of(totalUnread);
  }

  // ✅ Mark as read
  markAsRead(conversationId: string): void {
    const conversation = this.conversations.find(c => c._id === conversationId || c.id === conversationId);
    if (conversation) {
      conversation.unreadCount = 0;
      const currentUser = this.authService.getCurrentUser();
      if (currentUser && currentUser.id) {
        conversation.messages.forEach(msg => {
          if (msg.receiverId === currentUser.id) {
            msg.read = true;
          }
        });
      }
      this.saveConversations();
    }
  }
}