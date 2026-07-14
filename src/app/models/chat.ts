// src/app/models/chat.ts

/**
 * Chat Message Interface
 * Represents a single message in a chat conversation
 */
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
  // ✅ Add content alias for message (for compatibility)
  content?: string;
  // ✅ Add sender for compatibility with API responses
  sender?: 'customer' | 'store_owner' | 'admin';
  timestamp: Date;
  read: boolean;
  readAt?: Date;
  type?: 'text' | 'image' | 'file';
  attachmentUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Chat Conversation Interface
 * Represents a full chat conversation between a customer and a store
 */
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

/**
 * Chat Interface (API Response)
 * Represents a chat from the backend API
 */
export interface Chat {
  _id: string;
  id?: string;
  storeId: string | { _id: string; name: string };
  customerId: string | { _id: string; firstName: string; lastName: string; email: string };
  customerName?: string;
  customerEmail?: string;
  orderId?: string;
  lastMessage: string;
  lastMessageTime: Date;
  unreadCount: number;
  isActive: boolean;
  closedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Message Interface (API Response)
 * Represents a message from the backend API
 */
export interface Message {
  _id: string;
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
}

/**
 * Chat API Response Interfaces
 */
export interface ChatListResponse {
  success: boolean;
  chats: Chat[];
  message?: string;
}

export interface MessageListResponse {
  success: boolean;
  messages: Message[];
  chat?: Chat;
  message?: string;
}

export interface SendMessageResponse {
  success: boolean;
  data: Message;
  message?: string;
}

export interface ChatActionResponse {
  success: boolean;
  chat: Chat;
  message?: string;
}

export interface UnreadCountResponse {
  success: boolean;
  count: number;
  message?: string;
}

/**
 * Chat Request Payloads
 */
export interface StartChatPayload {
  storeId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  orderId?: string;
}

export interface SendMessagePayload {
  content: string;
  type?: 'text' | 'image' | 'file';
  attachmentUrl?: string;
}

/**
 * Chat State Interface (for NgRx or component state)
 */
export interface ChatState {
  conversations: ChatConversation[];
  selectedChatId: string | null;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  unreadCount: number;
}

/**
 * Initial Chat State
 */
export const initialChatState: ChatState = {
  conversations: [],
  selectedChatId: null,
  messages: [],
  loading: false,
  error: null,
  unreadCount: 0
};

/**
 * Chat Status Types
 */
export type ChatStatus = 'active' | 'closed' | 'pending';

/**
 * Chat Status Labels
 */
export const ChatStatusLabels: Record<ChatStatus, string> = {
  active: 'Active',
  closed: 'Closed',
  pending: 'Pending'
};

/**
 * Message Sender Types
 */
export type MessageSender = 'customer' | 'store_owner' | 'admin';

/**
 * Message Type
 */
export type MessageType = 'text' | 'image' | 'file';

/**
 * Helper Functions
 */

/**
 * Check if a chat is active
 */
export function isChatActive(chat: Chat | ChatConversation): boolean {
  return chat.isActive === true;
}

/**
 * Check if a chat has unread messages
 */
export function hasUnreadMessages(chat: Chat | ChatConversation): boolean {
  return (chat.unreadCount || 0) > 0;
}

/**
 * Get the display name for a chat
 */
export function getChatDisplayName(chat: Chat | ChatConversation): string {
  if ('customerName' in chat) {
    return chat.customerName || 'Customer';
  }
  if ('userName' in chat) {
    return chat.userName || 'Customer';
  }
  return 'Customer';
}

/**
 * Get the store name for a chat
 */
export function getChatStoreName(chat: Chat | ChatConversation): string {
  if ('storeName' in chat) {
    return chat.storeName || 'Store';
  }
  if (typeof chat.storeId === 'object' && chat.storeId !== null) {
    return chat.storeId.name || 'Store';
  }
  return 'Store';
}

/**
 * Format message timestamp
 */
export function formatMessageTime(date: Date | string): string {
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  if (diff < 172800000) return 'Yesterday';
  return d.toLocaleDateString();
}

/**
 * Get message sender label
 */
export function getMessageSenderLabel(sender: MessageSender): string {
  const labels: Record<MessageSender, string> = {
    customer: 'Customer',
    store_owner: 'Store Owner',
    admin: 'Admin'
  };
  return labels[sender] || sender;
}

/**
 * Check if a message is from the current user
 */
export function isMessageFromCurrentUser(
  message: ChatMessage | Message,
  currentUserId: string
): boolean {
  return message.senderId === currentUserId;
}

/**
 * Create a new message object
 */
export function createMessage(
  chatId: string,
  senderId: string,
  senderName: string,
  senderRole: MessageSender,
  receiverId: string,
  receiverName: string,
  content: string,
  type: MessageType = 'text'
): ChatMessage {
  return {
    _id: '',
    id: '',
    chatId,
    senderId,
    senderName,
    senderRole,
    receiverId,
    receiverName,
    message: content,
    timestamp: new Date(),
    read: false,
    type,
    attachmentUrl: '',
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

/**
 * Create a new conversation object
 */
export function createConversation(
  userId: string,
  userName: string,
  userRole: MessageSender,
  storeId: string,
  storeName: string
): ChatConversation {
  return {
    _id: '',
    id: '',
    userId,
    userName,
    userRole,
    storeId,
    storeName,
    lastMessage: '',
    lastMessageTime: new Date(),
    unreadCount: 0,
    isActive: true,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date()
  };
}