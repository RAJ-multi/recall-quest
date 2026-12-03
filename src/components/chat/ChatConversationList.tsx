import { useI18n } from '../../i18n/useI18n.ts';
import type { ChatConversation } from '../../types/chat.ts';
import {
  PlusIcon,
  MessageSquareIcon,
  TrashIcon,
} from '../common/Icons.tsx';

interface ChatConversationListProps {
  conversations: ChatConversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string, e: React.MouseEvent) => void;
}

export function ChatConversationList({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
}: ChatConversationListProps) {
  const { t } = useI18n();
  return (
    <aside className="chat-sidebar" aria-label={t('chatConversationList.conversationHistory')}>
      <div className="chat-sidebar__top">
        <button
          type="button"
          className="btn btn--primary chat-sidebar__new-btn"
          onClick={onNewConversation}
        >
          <PlusIcon size={16} />
          <span>{t('chatConversationList.newChat')}</span>
        </button>
      </div>

      <div className="chat-sidebar__list" role="list">
        {conversations.length === 0 ? (
          <div className="chat-sidebar__empty">
            <MessageSquareIcon size={24} className="text-muted" />
            <p>{t('chatConversationList.noPreviousConversations')}</p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                role="listitem"
                className={`chat-sidebar-item ${isActive ? 'chat-sidebar-item--active' : ''}`}
                onClick={() => onSelectConversation(conv.id)}
              >
                <div className="chat-sidebar-item__main">
                  <MessageSquareIcon size={16} className="chat-sidebar-item__icon" />
                  <div className="chat-sidebar-item__text-wrap">
                    <span className="chat-sidebar-item__title" title={conv.title}>
                      {conv.title}
                    </span>
                    <span className="chat-sidebar-item__preview">
                      {conv.lastMessagePreview || t('chatConversationList.emptySession')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="chat-sidebar-item__delete-btn"
                  onClick={(e) => onDeleteConversation(conv.id, e)}
                  aria-label={t('chatConversationList.deleteConversationTitle', { title: conv.title })}
                  title={t('chatConversationList.deleteChat')}
                >
                  <TrashIcon size={14} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
