// src/app/chat/chat-detail/chat-detail.component.ts
import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';

import { ChatService } from '../../services/chat.service';
import { AuthService } from '../../auth/auth.service';
import { ChatMessage, ChatConversation } from '../../models/chat';

@Component({
  selector: 'app-chat-detail',
  templateUrl: './chat-detail.component.html',
  styleUrls: ['./chat-detail.component.css']
})
export class ChatDetailComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messageContainer') messageContainer!: ElementRef;
  @ViewChild('messageInput') messageInput!: ElementRef;

  conversation: ChatConversation | null = null;
  messages: ChatMessage[] = [];
  loading: boolean = true;
  sending: boolean = false;
  newMessage: string = '';
  chatId: string = '';
  error: string | null = null;
  storeName: string = 'Store'; // ✅ Store name to display
  
  private subscriptions: Subscription[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private chatService: ChatService,
    private authService: AuthService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.chatId = params['id'];
      console.log('📦 Chat ID from route:', this.chatId);
      if (this.chatId) {
        this.loadConversation();
      } else {
        this.router.navigate(['/chat']);
      }
    });

    this.subscriptions.push(
      this.chatService.newMessage$.subscribe(message => {
        if (message && this.chatId) {
          console.log('📩 New message received:', message);
          const exists = this.messages.some(m => m._id === message._id || m.id === message.id);
          if (!exists) {
            this.messages.push(message);
            this.scrollToBottom();
          }
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  loadConversation(): void {
    this.loading = true;
    
    this.chatService.getChatMessages(this.chatId).subscribe({
      next: (response: any) => {
        console.log('✅ Chat loaded:', response);
        if (response && response.success) {
          this.messages = response.messages || [];
          this.conversation = response.chat;
          
          // ✅ Debug: Log each message with sender info
          this.messages.forEach(msg => {
            console.log('📩 Message:', {
              sender: msg.sender,
              senderId: msg.senderId,
              content: msg.content || msg.message,
              isOwn: this.isOwnMessage(msg)
            });
          });
          
          this.loading = false;
          this.scrollToBottom();
          this.chatService.markAsRead(this.chatId);
        } else {
          console.error('❌ Failed to load chat');
          this.loading = false;
          this.snackBar.open('Failed to load chat', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        console.error('❌ Error loading chat:', error);
        this.loading = false;
        this.snackBar.open('Error loading chat', 'Close', { duration: 3000 });
      }
    });
  }

  loadLocalConversation(): void {
    console.log('📦 Loading local conversation...');
    this.chatService.getConversations(this.chatId).subscribe({
      next: (messages) => {
        console.log('✅ Local messages loaded:', messages);
        if (messages && messages.length > 0) {
          this.messages = messages;
          this.loading = false;
          this.scrollToBottom();
        }
      },
      error: (error) => {
        console.error('❌ Error loading local messages:', error);
        this.loading = false;
      }
    });
  }

  sendMessage(): void {
    if (!this.newMessage.trim() || this.sending || !this.chatId) {
      return;
    }

    this.sending = true;
    const content = this.newMessage.trim();
    this.newMessage = '';

    const currentUser = this.authService.getCurrentUser();
    const senderName = currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'You';

    // ✅ Add temp message
    const tempId = 'temp_' + Date.now();
    const tempMessage: ChatMessage = {
      _id: tempId,
      id: tempId,
      chatId: this.chatId,
      senderId: currentUser?.id || '',
      senderName: senderName,
      senderRole: currentUser?.role === 'store_owner' ? 'store_owner' : 'customer',
      receiverId: '',
      receiverName: '',
      message: content,
      timestamp: new Date(),
      read: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      // removed unknown properties 'content' and 'sender' to match ChatMessage
    };
    
    this.messages.push(tempMessage);
    this.scrollToBottom();

    this.chatService.sendMessage(this.chatId, content).subscribe({
      next: (response: any) => {
        this.sending = false;
        console.log('✅ Message sent response:', response);
        if (response && response.success) {
          const index = this.messages.findIndex(m => m._id === tempMessage._id);
          if (index !== -1 && response.data) {
            this.messages[index] = response.data;
          }
        } else {
          this.messages = this.messages.filter(m => m._id !== tempMessage._id);
          this.snackBar.open('Failed to send message', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.sending = false;
        console.error('❌ Error sending message:', error);
        this.messages = this.messages.filter(m => m._id !== tempMessage._id);
        this.snackBar.open(error.error?.message || 'Error sending message', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ FIXED: Determine if message is from current user
  isOwnMessage(message: any): boolean {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser || !currentUser.id) {
      return false;
    }
    
    // ✅ Check both sender and senderId
    const senderId = message.senderId || message.sender?._id || message._id;
    return senderId === currentUser.id;
  }

  // ✅ FIXED: Get sender name based on user role
  getSenderName(message: ChatMessage): string {
    const currentUser = this.authService.getCurrentUser();
    const isStoreOwner = currentUser?.role === 'store_owner';
    
    // ✅ If it's the current user's message
    if (this.isOwnMessage(message)) {
      return 'You';
    }
    
    // ✅ For customer: show store name
    if (!isStoreOwner) {
      return this.storeName || 'Store';
    }
    
    // ✅ For store owner: show customer name
    return message.senderName || 'Customer';
  }

  // ✅ FIXED: Get sender role for display
  getSenderRole(message: ChatMessage): string {
    if (this.isOwnMessage(message)) {
      return 'You';
    }
    
    const currentUser = this.authService.getCurrentUser();
    const isStoreOwner = currentUser?.role === 'store_owner';
    
    // ✅ Customer sees "Store" for the other person
    if (!isStoreOwner) {
      return 'Store';
    }
    
    // ✅ Store owner sees "Customer" for the other person
    return message.senderRole === 'store_owner' ? 'Store' : 'Customer';
  }

  // ✅ FIXED: Get message content safely
  getMessageContent(message: ChatMessage): string {
    return message.message || 'No content';
  }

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

  scrollToBottom(): void {
    try {
      if (this.messageContainer) {
        this.messageContainer.nativeElement.scrollTop = this.messageContainer.nativeElement.scrollHeight;
      }
    } catch (err) {
      console.log('Scroll error:', err);
    }
  }

  handleKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  goBack(): void {
    this.router.navigate(['/chat']);
  }

  // ✅ FIXED: Get conversation title based on user role
  getConversationTitle(): string {
    if (!this.conversation) return 'Chat';
    const currentUser = this.authService.getCurrentUser();
    const isStoreOwner = currentUser?.role === 'store_owner';
    
    // ✅ Customer sees store name
    if (!isStoreOwner) {
      return this.storeName || 'Store';
    }
    
    // ✅ Store owner sees customer name
    return this.conversation.userName || 'Customer';
  }

  refresh(): void {
    this.loadConversation();
  }

  refreshMessages(): void {
    if (this.chatId) {
      this.loadConversation();
    }
  }
}