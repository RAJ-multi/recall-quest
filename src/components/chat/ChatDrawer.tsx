import { useState, useRef } from 'react';
import type {
  ChatConversation,
  ChatMessage,
  ChatActionSuggestion,
} from '../../types/chat.ts';
import { ChatConversationList } from './ChatConversationList.tsx';
import { ChatMessageArea } from './ChatMessageArea.tsx';
import { ChatInputBar } from './ChatInputBar.tsx';
import {
  BrainIcon,
  CloseIcon,
  SparklesIcon,
  MessageSquareIcon,
} from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';
import { useFocusTrap } from '../../utils/useFocusTrap.ts';

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: ChatConversation[];
  activeConversation: ChatConversation | null;
  messages: ChatMessage[];
  isThinking: boolean;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string, e: React.MouseEvent) => void;
  onSendMessage: (text: string) => void;
  onActionClick: (action: ChatActionSuggestion) => void;
  streakDays: number;
}

export function ChatDrawer({
  isOpen,
  onClose,
  conversations,
  activeConversation,
  messages,
  isThinking,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onSendMessage,
  onActionClick,
  streakDays,
}: ChatDrawerProps) {
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useFocusTrap(containerRef, {
    isOpen,
    onClose,
  });

  if (!isOpen) return null;

  return (
    <div className="chat-drawer-backdrop" onClick={onClose} role="presentation">
      <div
        ref={containerRef}
        className="chat-drawer-container"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="AI Study Intelligence Chatbot"
      >
        {/* Drawer Header */}
        <header className="chat-drawer-header">
          <div className="chat-drawer-header__identity">
            <button
              type="button"
              className="chat-drawer-history-toggle"
              onClick={() => setIsSidebarOpenMobile((prev) => !prev)}
              aria-label="Toggle chat history list"
            >
              <MessageSquareIcon size={18} />
            </button>
            <div className="chat-drawer-header__title-group">
              <div className="chat-drawer-header__title-row">
                <BrainIcon size={20} className="text-violet" />
                <h2 className="chat-drawer-header__title">
                  {activeConversation ? activeConversation.title : 'Study Assistant'}
                </h2>
              </div>
              <span className="chat-drawer-header__subtitle">
                Context-Aware Cognitive Memory Coach
              </span>
            </div>
          </div>

          <div className="chat-drawer-header__actions">
            <Badge variant="violet" icon={<SparklesIcon size={12} />}>
              {streakDays}d Streak
            </Badge>
            <button
              type="button"
              className="chat-drawer-close-btn"
              onClick={onClose}
              aria-label="Close study assistant"
            >
              <CloseIcon size={20} />
            </button>
          </div>
        </header>

        {/* Drawer Body: Sidebar + Main Chat Area */}
        <div className="chat-drawer-body">
          <div
            className={`chat-drawer-sidebar-wrap ${
              isSidebarOpenMobile ? 'chat-drawer-sidebar-wrap--open' : ''
            }`}
          >
            <ChatConversationList
              conversations={conversations}
              activeConversationId={activeConversation?.id ?? null}
              onSelectConversation={(id) => {
                onSelectConversation(id);
                setIsSidebarOpenMobile(false);
              }}
              onNewConversation={() => {
                onNewConversation();
                setIsSidebarOpenMobile(false);
              }}
              onDeleteConversation={onDeleteConversation}
            />
          </div>

          <main className="chat-drawer-chat-area">
            <ChatMessageArea
              messages={messages}
              isThinking={isThinking}
              onActionClick={onActionClick}
            />

            <footer className="chat-drawer-footer">
              <ChatInputBar
                onSendMessage={onSendMessage}
                disabled={isThinking}
              />
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}
