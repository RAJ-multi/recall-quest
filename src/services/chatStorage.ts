import type {
  StoredChatData,
  ChatConversation,
  ChatMessage,
} from '../types/chat.ts';
import { DEFAULT_CHAT_DATA } from '../types/chat.ts';
import { storageNamespace } from './storageNamespace.ts';

export const CHATS_STORAGE_KEY = 'recall_quest_chats_v1';
export const CHATS_CORRUPTED_BACKUP_KEY_PREFIX = 'recall_quest_chats_corrupted_backup_';

export function getEffectiveChatKey(): string {
  return storageNamespace.resolveKey(CHATS_STORAGE_KEY);
}

export interface LoadChatResult {
  data: StoredChatData;
  wasCorrupted: boolean;
  canSafelyWrite: boolean;
  corruptedBackupKey?: string;
  error?: string;
}

function preserveCorruptChatData(rawData: string): { key: string; succeeded: boolean } {
  const key = `${storageNamespace.backupPrefix(CHATS_CORRUPTED_BACKUP_KEY_PREFIX)}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  try {
    localStorage.setItem(key, rawData);
    return { key, succeeded: true };
  } catch {
    return { key, succeeded: false };
  }
}

function isValidChatPayload(val: unknown): val is StoredChatData {
  if (!val || typeof val !== 'object') return false;
  const d = val as Record<string, unknown>;
  return (
    typeof d.version === 'number' &&
    typeof d.conversations === 'object' &&
    d.conversations !== null &&
    typeof d.messages === 'object' &&
    d.messages !== null
  );
}

/**
 * Loads all chat conversations and messages from localStorage.
 */
export function loadStoredChats(): LoadChatResult {
  if (typeof window === 'undefined') {
    return { data: DEFAULT_CHAT_DATA, wasCorrupted: false, canSafelyWrite: true };
  }

  try {
    const key = getEffectiveChatKey();
    const rawData = localStorage.getItem(key);
    if (!rawData) {
      return { data: DEFAULT_CHAT_DATA, wasCorrupted: false, canSafelyWrite: true };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      const backup = preserveCorruptChatData(rawData);
      return {
        data: DEFAULT_CHAT_DATA,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        error: 'Chat storage contained malformed JSON. Default state loaded and backup preserved.',
      };
    }

    if (!isValidChatPayload(parsed)) {
      const backup = preserveCorruptChatData(rawData);
      return {
        data: DEFAULT_CHAT_DATA,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        error: 'Chat storage payload was invalid schema. Restored default state.',
      };
    }

    return {
      data: parsed as StoredChatData,
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  } catch (err) {
    console.error('[RecallQuest] Unexpected error loading chats:', err);
    return {
      data: DEFAULT_CHAT_DATA,
      wasCorrupted: false,
      canSafelyWrite: true,
      error: 'An unexpected error occurred while reading chat storage.',
    };
  }
}

/**
 * Persists chat conversations and messages to localStorage.
 */
export function saveStoredChats(data: StoredChatData): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const payload: StoredChatData = {
      ...data,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    const key = getEffectiveChatKey();
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to persist chat storage:', err);
    return false;
  }
}

/**
 * Helper to create a new conversation record.
 */
export function createNewConversation(
  title: string = 'New Study Session'
): ChatConversation {
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    createdAt: now,
    updatedAt: now,
    lastMessagePreview: '',
    messageCount: 0,
    pinned: false,
  };
}

/**
 * Appends a message to a conversation and updates the conversation summary.
 */
export function appendChatMessage(
  current: StoredChatData,
  message: ChatMessage
): StoredChatData {
  const convId = message.conversationId;
  const existingConv = current.conversations[convId];
  if (!existingConv) return current;

  const existingMsgs = current.messages[convId] ?? [];
  const updatedMsgs = [...existingMsgs, message];

  // Auto-generate a descriptive title from first user message if title is still default
  let title = existingConv.title;
  if (
    message.sender === 'user' &&
    (title === 'New Study Session' || title === 'Study Assistant')
  ) {
    title = message.content.slice(0, 32).trim() + (message.content.length > 32 ? '...' : '');
  }

  const updatedConv: ChatConversation = {
    ...existingConv,
    title,
    lastMessagePreview: message.content.slice(0, 60),
    messageCount: updatedMsgs.length,
    updatedAt: message.timestamp,
  };

  const nextData: StoredChatData = {
    ...current,
    conversations: {
      ...current.conversations,
      [convId]: updatedConv,
    },
    messages: {
      ...current.messages,
      [convId]: updatedMsgs,
    },
    activeConversationId: convId,
    updatedAt: new Date().toISOString(),
  };

  saveStoredChats(nextData);
  return nextData;
}

/**
 * Deletes a single conversation and its associated messages.
 */
export function deleteConversation(
  current: StoredChatData,
  conversationId: string
): StoredChatData {
  const nextConversations = { ...current.conversations };
  const nextMessages = { ...current.messages };

  delete nextConversations[conversationId];
  delete nextMessages[conversationId];

  let nextActiveId = current.activeConversationId;
  if (nextActiveId === conversationId) {
    const remainingIds = Object.keys(nextConversations);
    nextActiveId = remainingIds.length > 0 ? remainingIds[0] : null;
  }

  const nextData: StoredChatData = {
    ...current,
    conversations: nextConversations,
    messages: nextMessages,
    activeConversationId: nextActiveId,
    updatedAt: new Date().toISOString(),
  };

  saveStoredChats(nextData);
  return nextData;
}

/**
 * Clears all chat history completely.
 */
export const CHAT_HISTORY_CLEARED = 'recall-quest:chat-history-cleared';

export function clearAllChats(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = getEffectiveChatKey();
    localStorage.removeItem(key);
    window.dispatchEvent(new Event(CHAT_HISTORY_CLEARED));
    return true;
  } catch {
    return false;
  }
}

/** A delayed reply belongs only to the conversation and storage owner that requested it. */
export function persistChatReply(ownerKey: string, signal: AbortSignal, reply: ChatMessage) {
  if (signal.aborted || getEffectiveChatKey() !== ownerKey) return null;
  const { data, canSafelyWrite } = loadStoredChats();
  if (!canSafelyWrite || !Object.hasOwn(data.conversations, reply.conversationId)) return null;
  return appendChatMessage(data, reply);
}
