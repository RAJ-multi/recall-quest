import { useI18n } from '../../i18n/useI18n.ts';
import { translateMessage } from '../../i18n/translateMessage.ts';
import type { TFunction } from 'i18next';
import type { ChatMessage, ChatActionSuggestion } from '../../types/chat.ts';
import { BrainIcon, ArrowRightIcon } from '../common/Icons.tsx';

interface ChatMessageItemProps {
  message: ChatMessage;
  onActionClick: (action: ChatActionSuggestion) => void;
}

function actionLabel(t: TFunction, { actionType, label }: ChatActionSuggestion) {
  const review = actionType === 'start_srs_review' && /^Start Smart Review \((\d+) cards\)$/.exec(label);
  if (review) return t('chatActions.startSmartReviewCount', { count: Number(review[1]) });
  const syllabus = /^Review (.+) Syllabus$/.exec(label);
  if (syllabus) return t('chatActions.reviewSubjectSyllabus', { subject: syllabus[1] });
  const topics = /^Analyze Weak Topics \((\d+)\)$/.exec(label);
  if (topics) return t('chatActions.analyzeWeakTopicsCount', { count: Number(topics[1]) });
  const exam = actionType === 'view_exam' && /^Open (.+)$/.exec(label);
  if (exam) return t('chatActions.openExam', { title: exam[1] });
  return translateMessage(t, label);
}

export function ChatMessageItem({ message, onActionClick }: ChatMessageItemProps) {
  const { t, language } = useI18n();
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

  const formattedTime = new Date(message.timestamp).toLocaleTimeString(language, {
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

        <div className="chat-message-bubble" dir="auto">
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
                <span>{actionLabel(t, act)}</span>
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
