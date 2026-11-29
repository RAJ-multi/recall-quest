export type MessageSender = 'user' | 'assistant' | 'system';

export type ActionSuggestionType =
  | 'navigate_tab'
  | 'start_srs_review'
  | 'start_practice'
  | 'view_exam'
  | 'quick_prompt';

export interface ChatActionSuggestion {
  label: string;
  actionType: ActionSuggestionType;
  targetId?: string; // e.g. tab name 'exams', 'progress', examId, topicId, or prompt text
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  sender: MessageSender;
  content: string;
  timestamp: string; // ISO-8601
  suggestedActions?: ChatActionSuggestion[];
  status?: 'sending' | 'delivered' | 'error';
}

export interface ChatConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview: string;
  messageCount: number;
  pinned?: boolean;
}

export interface StoredChatData {
  version: 1;
  conversations: Record<string, ChatConversation>;
  messages: Record<string, ChatMessage[]>; // Keyed by conversationId
  activeConversationId: string | null;
  updatedAt: string;
}

export const DEFAULT_CHAT_DATA: StoredChatData = {
  version: 1,
  conversations: {},
  messages: {},
  activeConversationId: null,
  updatedAt: new Date(0).toISOString(),
};
