import type { ChatMessage, ChatActionSuggestion } from '../../types/chat.ts';
import { BrainIcon, ArrowRightIcon } from '../common/Icons.tsx';

interface ChatMessageItemProps {
  message: ChatMessage;
  onActionClick: (action: ChatActionSuggestion) => void;
}

export function ChatMessageItem({ message, onActionClick }: ChatMessageItemProps) {
  const isAssistant = message.sender === 'assistant';

  // Format markdown paragraphs cleanly
  const formatContent = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('### ')) {
        return (
          <h4 key={idx} className="chat-msg-heading">
            {line.replace('### ', '')}
          </h4>
        );
      }
      if (line.startsWith('- ')) {
        return (
          <li key={idx} className="chat-msg-bullet">
            {line.replace('- ', '')}
          </li>
        );
      }
      if (line.trim().length === 0) {
        return <div key={idx} className="chat-msg-spacer" />;
      }
      return (
        <p key={idx} className="chat-msg-paragraph">
          {line}
        </p>
      );
    });
  };

  const formattedTime = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className={`chat-message-row ${isAssistant ? 'chat-message-row--assistant' : 'chat-message-row--user'}`}>
      {isAssistant && (
        <div className="chat-message-avatar" aria-hidden="true">
          <BrainIcon size={16} />
        </div>
      )}

      <div className="chat-message-bubble">
        <div className="chat-message-text">{formatContent(message.content)}</div>

        {/* Suggestion action pills */}
        {message.suggestedActions && message.suggestedActions.length > 0 && (
          <div className="chat-message-actions">
            {message.suggestedActions.map((act, i) => (
              <button
                key={i}
                type="button"
                className="chat-action-pill"
                onClick={() => onActionClick(act)}
              >
                <span>{act.label}</span>
                <ArrowRightIcon size={12} />
              </button>
            ))}
          </div>
        )}

        <span className="chat-message-time">{formattedTime}</span>
      </div>
    </div>
  );
}
