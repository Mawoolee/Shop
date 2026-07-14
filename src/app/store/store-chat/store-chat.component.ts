// src/app/store/store-chat/store-chat.component.ts

import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { Router } from '@angular/router';
import { ChatService } from '../../services/chat.service';
import { AuthService } from '../../auth/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';

// ✅ Define local interfaces
interface Chat {
  _id: string;
  customerName?: string;
  customerEmail?: string;
  unreadCount?: number;
  isActive?: boolean;
  lastMessage?: string;
  lastMessageTime?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

interface Message {
  _id?: string;
  id?: string;
  chatId: string;
  sender: 'customer' | 'store_owner';
  senderId: string;
  content: string;
  type: 'text' | 'image' | 'file';
  attachmentUrl?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  timestamp?: Date;
}

interface ChatMessage {
  _id?: string;
  id?: string;
  chatId: string;
  sender?: 'customer' | 'store_owner';
  senderId?: string;
  content?: string;
  type?: 'text' | 'image' | 'file';
  attachmentUrl?: string;
  isRead?: boolean;
  readAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  timestamp?: Date;
}

@Component({
  selector: 'app-store-chat',
  // ✅ Remove standalone: true
  // standalone: true, // <-- REMOVE THIS LINE
  // ✅ Remove imports array
  // imports: [CommonModule, FormsModule, MatIconModule, MatButtonModule], // <-- REMOVE THIS LINE
  templateUrl: './store-chat.component.html',
  styleUrls: ['./store-chat.component.css']
})
export class StoreChatComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messageContainer') messageContainer!: ElementRef;
  @ViewChild('messageInput') messageInput!: ElementRef;

  chats: Chat[] = [];
  selectedChat: Chat | null = null;
  messages: Message[] = [];
  loading: boolean = false;
  sending: boolean = false;
  newMessage: string = '';
  selectedChatId: string | null = null;

  private subscriptions: Subscription[] = [];
  private messageIds = new Set<string>(); // ✅ Track message IDs to prevent duplicates

  constructor(
    private chatService: ChatService,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadChats();
    
    // ✅ Subscribe to new messages - with deduplication
    this.subscriptions.push(
      this.chatService.newMessage$.subscribe((message: ChatMessage | null) => {
        if (!message || this.selectedChatId !== message.chatId) {
          return;
        }

        // ✅ Check for duplicates using message ID
        const messageKey = message._id || message['id'] || message['timestamp']?.toString();
        if (messageKey && !this.messageIds.has(messageKey)) {
          const normalizedMessage: Message = {
            _id: message._id,
            id: message.id,
            chatId: message.chatId,
            sender: message.sender ?? 'customer',
            senderId: message.senderId ?? 'unknown',
            content: message.content ?? '',
            type: message.type ?? 'text',
            attachmentUrl: message.attachmentUrl,
            isRead: message.isRead ?? false,
            readAt: message.readAt,
            createdAt: message.createdAt ? new Date(message.createdAt) : new Date(),
            updatedAt: message.updatedAt ? new Date(message.updatedAt) : new Date(),
            timestamp: message.timestamp ?? new Date()
          };
          this.messageIds.add(messageKey);
          this.messages.push(normalizedMessage);
          this.scrollToBottom();
        } else {
          console.log('⚠️ Duplicate message detected, skipping:', messageKey);
        }
      })
    );
    
    // ✅ Subscribe to chat updates
    this.subscriptions.push(
      this.chatService.chatUpdate$.subscribe(chat => {
        if (chat) {
          const index = this.chats.findIndex(c => c._id === chat._id);
          if (index !== -1) {
            this.chats[index] = chat as Chat;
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

  loadChats(): void {
    this.loading = true;
    this.chatService.getStoreChats().subscribe({
      next: (response: any) => {
        this.chats = response.chats || [];
        this.loading = false;
        console.log('✅ Chats loaded:', this.chats);
      },
      error: (error) => {
        console.error('❌ Error loading chats:', error);
        this.loading = false;
        this.snackBar.open('Error loading chats', 'Close', { duration: 3000 });
      }
    });
  }

  selectChat(chat: Chat): void {
    this.selectedChat = chat;
    this.selectedChatId = chat._id;
    this.messageIds.clear(); // ✅ Clear message IDs when switching chats
    this.loadMessages(chat._id);
  }

  loadMessages(chatId: string): void {
    this.loading = true;
    this.messages = [];
    this.messageIds.clear(); // ✅ Clear message IDs when loading new messages
    
    this.chatService.getChatMessages(chatId).subscribe({
      next: (response: any) => {
        // ✅ Add all message IDs to the set
        if (response.messages) {
          response.messages.forEach((msg: Message) => {
            const key = msg._id || msg['id'] || msg['timestamp']?.toString();
            if (key) {
              this.messageIds.add(key);
            }
          });
        }
        this.messages = response.messages || [];
        this.loading = false;
        this.scrollToBottom();
        
        if (response.chat) {
          const index = this.chats.findIndex(c => c._id === chatId);
          if (index !== -1) {
            this.chats[index].unreadCount = 0;
          }
        }
      },
      error: (error) => {
        console.error('❌ Error loading messages:', error);
        this.loading = false;
        this.snackBar.open('Error loading messages', 'Close', { duration: 3000 });
      }
    });
  }

  // ✅ FIXED: Send message with duplicate prevention
  sendMessage(): void {
    // ✅ Prevent sending empty messages
    if (!this.newMessage.trim() || !this.selectedChatId || this.sending) {
      return;
    }

    this.sending = true;
    const content = this.newMessage.trim();
    this.newMessage = '';

    // ✅ Create temp message with unique ID
    const tempId = 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    const tempMessage: Message = {
      _id: tempId,
      chatId: this.selectedChatId,
      sender: 'store_owner',
      senderId: 'current_user',
      content: content,
      type: 'text',
      attachmentUrl: '',
      isRead: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      timestamp: new Date()
    };
    
    // ✅ Add temp message with unique ID
    this.messageIds.add(tempId);
    this.messages.push(tempMessage);
    this.scrollToBottom();

    this.chatService.sendMessage(this.selectedChatId, content).subscribe({
      next: (response: any) => {
        this.sending = false;
        if (response && response.success) {
          // ✅ Replace temp message with real one
          const index = this.messages.findIndex(m => m._id === tempId);
          if (index !== -1 && response.data) {
            const realMessage = response.data;
            // ✅ Update message IDs
            this.messageIds.delete(tempId);
            const realKey = realMessage._id || realMessage.id || realMessage.timestamp?.toString();
            if (realKey) {
              this.messageIds.add(realKey);
            }
            this.messages[index] = realMessage;
          }
          
          // ✅ Update chat list
          const chatIndex = this.chats.findIndex(c => c._id === this.selectedChatId);
          if (chatIndex !== -1) {
            this.chats[chatIndex].lastMessage = content;
            this.chats[chatIndex].lastMessageTime = new Date();
          }
        } else {
          // ✅ Remove temp message on error
          this.messages = this.messages.filter(m => m._id !== tempId);
          this.messageIds.delete(tempId);
          this.snackBar.open('Failed to send message', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.sending = false;
        console.error('❌ Error sending message:', error);
        // ✅ Remove temp message on error
        this.messages = this.messages.filter(m => m._id !== tempId);
        this.messageIds.delete(tempId);
        this.snackBar.open('Error sending message', 'Close', { duration: 3000 });
      }
    });
  }

  closeChat(): void {
    if (!this.selectedChat) return;
    
    if (confirm(`Are you sure you want to close this chat with ${this.selectedChat.customerName || 'customer'}?`)) {
      this.chatService.closeChat(this.selectedChat._id).subscribe({
        next: (response: any) => {
          if (response.success) {
            this.snackBar.open('Chat closed successfully', 'Close', { duration: 3000 });
            const index = this.chats.findIndex(c => c._id === this.selectedChat?._id);
            if (index !== -1) {
              this.chats[index].isActive = false;
            }
            this.selectedChat = null;
            this.selectedChatId = null;
            this.messages = [];
            this.messageIds.clear();
          }
        },
        error: (error) => {
          console.error('❌ Error closing chat:', error);
          this.snackBar.open('Error closing chat', 'Close', { duration: 3000 });
        }
      });
    }
  }

  getInitials(name: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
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

  getStatusClass(chat: Chat): string {
    if (!chat.isActive) return 'closed';
    if ((chat.unreadCount ?? 0) > 0) return 'unread';
    return 'active';
  }

  getStatusLabel(chat: Chat): string {
    if (!chat.isActive) return 'Closed';
    if ((chat.unreadCount ?? 0) > 0) return `${chat.unreadCount} unread`;
    return 'Active';
  }

  isOwnMessage(message: Message): boolean {
    return message.sender === 'store_owner';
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

  refreshChats(): void {
    this.loadChats();
  }

  refreshMessages(): void {
    if (this.selectedChatId) {
      this.loadMessages(this.selectedChatId);
    }
  }

  goBack(): void {
    this.router.navigate(['/store-dashboard']);
  }
}