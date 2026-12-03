import { useI18n } from '../../i18n/useI18n.ts';
import { useState } from 'react';
import { SendIcon } from '../common/Icons.tsx';

interface ChatInputBarProps {
  onSendMessage: (text: string) => void;
  disabled?: boolean;
}

export function ChatInputBar({ onSendMessage, disabled = false }: ChatInputBarProps) {
  const { t } = useI18n();
  const [text, setText] = useState('');

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() || disabled) return;

    onSendMessage(text.trim());
    setText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form className="chat-input-bar" onSubmit={handleSubmit}>
      <textarea
        className="chat-input-textarea"
        rows={1}
        placeholder={t('chatInputBar.askAnythingAboutYourExamsWeak')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
      />
      <button
        type="submit"
        className="chat-input-send-btn"
        disabled={!text.trim() || disabled}
        aria-label={t('chatInputBar.sendMessage')}
      >
        <SendIcon size={16} />
      </button>
    </form>
  );
}
