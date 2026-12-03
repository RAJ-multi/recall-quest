import { useI18n } from '../../i18n/useI18n.ts';
import { useEffect, useRef } from 'react';
import type { ChatMessage, ChatActionSuggestion } from '../../types/chat.ts';
import { ChatMessageItem } from './ChatMessageItem.tsx';
import { BrainIcon } from '../common/Icons.tsx';

interface ChatMessageAreaProps {
  messages: ChatMessage[];
  isThinking: boolean;
  onActionClick: (action: ChatActionSuggestion) => void;
}

export function ChatMessageArea({
  messages,
  isThinking,
  onActionClick,
}: ChatMessageAreaProps) {
  const { t } = useI18n();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  return (
    <div className="chat-message-area" role="log" aria-live="polite">
      {messages.length === 0 ? (
        <div className="chat-message-area__empty">
          <div className="chat-message-area__empty-icon">
            <BrainIcon size={36} />
          </div>
          <h3>{t('chatMessageArea.studyAssistant')}</h3>
          <p>{t('chatMessageArea.askAboutUpcomingExamCountdownsSpaced')}</p>
        </div>
      ) : (
        messages.map((msg) => (
          <ChatMessageItem
            key={msg.id}
            message={msg}
            onActionClick={onActionClick}
          />
        ))
      )}

      {isThinking && (
        <div className="chat-message-row chat-message-row--assistant">
          <div className="chat-message-avatar" aria-hidden="true">
            <BrainIcon size={16} />
          </div>
          <div className="chat-message-bubble chat-message-bubble--thinking">
            <div className="chat-typing-dots">
              <span />
              <span />
              <span />
            </div>
            <span className="chat-typing-label">{t('chatMessageArea.analyzingLearningPatterns')}</span>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
