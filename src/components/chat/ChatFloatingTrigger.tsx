import { useI18n } from '../../i18n/useI18n.ts';
import { SparklesIcon, BrainIcon, CloseIcon } from '../common/Icons.tsx';

interface ChatFloatingTriggerProps {
  isOpen: boolean;
  onToggle: () => void;
  dueCardsCount?: number;
}

export function ChatFloatingTrigger({
  isOpen,
  onToggle,
  dueCardsCount = 0,
}: ChatFloatingTriggerProps) {
  const { t } = useI18n();
  return (
    <div className="chat-floating-wrap">
      <button
        type="button"
        className={`chat-floating-btn ${isOpen ? 'chat-floating-btn--active' : ''}`}
        onClick={onToggle}
        aria-label={isOpen ? t('chatFloatingTrigger.closeStudyAssistant') : t('chatFloatingTrigger.openStudyAssistant')}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <CloseIcon size={24} className="chat-floating-icon" />
        ) : (
          <>
            <BrainIcon size={26} className="chat-floating-icon" />
            {dueCardsCount > 0 && (
              <span
                className="chat-floating-badge"
                title={t('chatFloatingTrigger.duecardscountConceptsDueForRecall', { dueCardsCount })}
              >
                {dueCardsCount > 99 ? '99+' : dueCardsCount}
              </span>
            )}
          </>
        )}
      </button>

      {!isOpen && (
        <div className="chat-floating-tooltip">
          <SparklesIcon size={14} className="text-violet" />
          <span>{t('chatFloatingTrigger.studyAssistant')}</span>
        </div>
      )}
    </div>
  );
}
