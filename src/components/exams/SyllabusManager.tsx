import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import type { ExamItem, SyllabusTopic } from '../../types/exam.ts';
import {
  calculateCountdown,
  calculateSyllabusCompletion,
  createNewTopic,
} from '../../services/examStorage.ts';
import { formatExamDate } from '../../utils/dateUtils.ts';
import { getCountdownBadge } from '../../utils/formatters.tsx';
import {
  PlusIcon,
  CheckSquareIcon,
  SquareIcon,
  TrashIcon,
  EditIcon,
  CloseIcon,
  BookOpenIcon,
  CheckCircleIcon,
  CalendarIcon,
} from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';

interface SyllabusManagerProps {
  exam: ExamItem;
  onUpdateExam: (updatedExam: ExamItem) => boolean;
  onClose?: () => void;
  currentTime?: Date;
}

export function SyllabusManager({
  exam,
  onUpdateExam,
  onClose,
  currentTime,
}: SyllabusManagerProps) {
  const { t, language } = useI18n();
  // New topic state
  const [newTitle, setNewTitle] = useState('');
  const [newCards, setNewCards] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [cardsError, setCardsError] = useState('');

  // Editing topic state
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');

  // Filter state
  const [filter, setFilter] = useState<'all' | 'remaining' | 'completed'>('all');

  const countdown = calculateCountdown(exam.examDate, exam.examTime, currentTime, t);
  const completionPercentage = calculateSyllabusCompletion(exam.topics);
  const completedTopicsCount = exam.topics.filter((t) => t.completed).length;
  const totalTopicsCount = exam.topics.length;

  // Add new topic
  const handleAddTopic = (e: FormEvent) => {
    e.preventDefault();
    let hasError = false;

    if (!newTitle.trim()) {
      setTitleError('Topic title cannot be empty.');
      hasError = true;
    } else {
      setTitleError('');
    }

    let cardsNum: number | undefined;
    if (newCards.trim().length > 0) {
      const parsed = Number(newCards.trim());
      if (isNaN(parsed) || !Number.isInteger(parsed) || parsed < 1 || parsed > 500) {
        setCardsError('Estimated flashcards must be an integer between 1 and 500.');
        hasError = true;
      } else {
        cardsNum = parsed;
        setCardsError('');
      }
    } else {
      setCardsError('');
    }

    if (hasError) return;

    // Reuse createNewTopic
    const newTopic = createNewTopic(newTitle, cardsNum, newNotes);

    const updatedTopics = [...exam.topics, newTopic];
    const saved = onUpdateExam({
      ...exam,
      topics: updatedTopics,
      isSample: false, // Promote customized sample to user record
      updatedAt: new Date().toISOString(),
    });

    if (!saved) return;

    setNewTitle('');
    setNewCards('');
    setNewNotes('');
    setShowExtraFields(false);
    setTitleError('');
    setCardsError('');
  };

  // Toggle topic completion
  const handleToggleTopic = (topicId: string) => {
    const now = new Date().toISOString();
    const updatedTopics = exam.topics.map((t) => {
      if (t.id === topicId) {
        const nextState = !t.completed;
        return {
          ...t,
          completed: nextState,
          completedAt: nextState ? now : undefined,
        };
      }
      return t;
    });

    onUpdateExam({
      ...exam,
      topics: updatedTopics,
      isSample: false, // Promote customized sample
      updatedAt: now,
    });
  };

  // Delete topic
  const handleDeleteTopic = (topicId: string) => {
    const updatedTopics = exam.topics.filter((t) => t.id !== topicId);
    onUpdateExam({
      ...exam,
      topics: updatedTopics,
      isSample: false, // Promote customized sample
      updatedAt: new Date().toISOString(),
    });
  };

  // Start editing a topic
  const handleStartEdit = (topic: SyllabusTopic) => {
    setEditingTopicId(topic.id);
    setEditTitle(topic.title);
    setEditNotes(topic.notes || '');
    setEditError('');
  };

  // Save topic edit
  const handleSaveEdit = (topicId: string) => {
    if (!editTitle.trim()) {
      setEditError('Topic title cannot be blank.');
      return;
    }

    const updatedTopics = exam.topics.map((t) => {
      if (t.id === topicId) {
        return {
          ...t,
          title: editTitle.trim(),
          notes: editNotes.trim() ? editNotes.trim() : undefined,
        };
      }
      return t;
    });

    const saved = onUpdateExam({
      ...exam,
      topics: updatedTopics,
      isSample: false, // Promote customized sample
      updatedAt: new Date().toISOString(),
    });
    if (!saved) return;
    setEditingTopicId(null);
    setEditError('');
  };

  // Keyboard navigation for inline topic edit
  const handleInlineKeyDown = (e: KeyboardEvent<HTMLInputElement>, topicId: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveEdit(topicId);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingTopicId(null);
      setEditError('');
    }
  };

  // Filter topics
  const filteredTopics = exam.topics.filter((topic) => {
    if (filter === 'remaining') return !topic.completed;
    if (filter === 'completed') return topic.completed;
    return true;
  });

  return (
    <section className="syllabus-manager" aria-label={t('syllabusManager.syllabusForTitle', { title: exam.title })}>
      {/* Top Header */}
      <div className="syllabus-manager__header">
        <div className="syllabus-manager__header-main">
          <div className="syllabus-manager__badges">
            <span className="exam-manage-card__subject">{exam.subject}</span>
            <Badge variant="violet" size="sm">
              <CalendarIcon size={12} />
              <span>{formatExamDate(exam.examDate, language)}</span>
            </Badge>
            {getCountdownBadge(countdown, t)}
          </div>
          <h2 className="syllabus-manager__title">{t('syllabusManager.titleSyllabus', { title: exam.title })}</h2>
          <p className="syllabus-manager__subtitle">{t('syllabusManager.trackIndividualChaptersConceptualModulesAnd')}</p>
        </div>

        {onClose && (
          <button
            type="button"
            className="syllabus-manager__close-btn"
            onClick={onClose}
            aria-label={t('syllabusManager.closeSyllabusInspector')}
          >
            <CloseIcon size={18} />
          </button>
        )}
      </div>

      {/* Progress Metric Bar */}
      <div className="syllabus-manager__stats-card">
        <div className="syllabus-manager__stats-row">
          <div>
            <span className="text-muted-label">{t('syllabusManager.readinessTarget')}</span>
            <div className="syllabus-manager__big-stat">
              <span className="syllabus-manager__stat-num">{t('syllabusManager.completionpercentage', { completionPercentage })}</span>
              <span className="syllabus-manager__stat-label">{t('syllabusManager.syllabusMastered')}</span>
            </div>
          </div>
          <div className="syllabus-manager__topics-count">
            <span className="syllabus-manager__count-badge">
              {t('syllabusManager.topicProgress', { completed: completedTopicsCount, total: totalTopicsCount })}
            </span>
            {totalTopicsCount > 0 && completedTopicsCount === totalTopicsCount && (
              <span className="syllabus-manager__mastery-stamp">
                <CheckCircleIcon size={14} />{" " + t('syllabusManager.100Prepared')}</span>
            )}
          </div>
        </div>

        <ProgressBar
          value={completionPercentage}
          variant={
            completionPercentage >= 80
              ? 'emerald'
              : completionPercentage >= 50
                ? 'gradient'
                : 'violet'
          }
          height={8}
        />
      </div>

      {/* Add Topic Form */}
      <form onSubmit={handleAddTopic} className="syllabus-manager__add-form" noValidate>
        <div className="syllabus-manager__input-row">
          <div className="syllabus-manager__input-field-wrap">
            <input
              type="text"
              id="new-topic-title-input"
              className={`form-input syllabus-manager__title-input ${
                titleError ? 'form-input--error' : ''
              }`}
              placeholder={t('syllabusManager.addNewTopicOrConceptE')}
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (titleError) setTitleError('');
              }}
              aria-label={t('syllabusManager.newTopicTitle')}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? 'topic-title-error' : undefined}
            />
            {titleError && (
              <span id="topic-title-error" className="form-error-msg" role="alert">
                {translateMessage(t, titleError)}
              </span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn--primary syllabus-manager__add-btn"
            aria-label={t('syllabusManager.addTopicToSyllabus')}
          >
            <PlusIcon size={16} />
            <span>{t('syllabusManager.addTopic')}</span>
          </button>
        </div>

        <div className="syllabus-manager__form-footer">
          <button
            type="button"
            className="btn btn--ghost btn--sm syllabus-manager__toggle-extra"
            onClick={() => setShowExtraFields(!showExtraFields)}
          >
            {showExtraFields ? t('syllabusManager.hideNotesCards') : t('syllabusManager.addStudyNotesCards')}
          </button>
        </div>

        {showExtraFields && (
          <div className="syllabus-manager__extra-fields">
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="topic-cards-input">{t('syllabusManager.estimatedFlashcards1500')}</label>
                <input
                  id="topic-cards-input"
                  type="number"
                  min="1"
                  max="500"
                  step="1"
                  className={`form-input ${cardsError ? 'form-input--error' : ''}`}
                  placeholder="e.g., 30"
                  value={newCards}
                  onChange={(e) => {
                    setNewCards(e.target.value);
                    if (cardsError) setCardsError('');
                  }}
                  aria-invalid={Boolean(cardsError)}
                  aria-describedby={cardsError ? 'topic-cards-error' : undefined}
                />
                {cardsError && (
                  <span id="topic-cards-error" className="form-error-msg" role="alert">
                    {translateMessage(t, cardsError)}
                  </span>
                )}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="topic-notes-input">{t('syllabusManager.keyConceptNotesHighYieldFocus')}</label>
                <input
                  id="topic-notes-input"
                  type="text"
                  className="form-input"
                  placeholder={t('syllabusManager.eGHighYieldFormulaDerive')}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Topics List & Filter Controls */}
      <div className="syllabus-manager__list-header">
        <div className="syllabus-manager__filter-tabs">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'filter-pill--active' : ''}`}
            onClick={() => setFilter('all')}
          >{t('syllabusManager.allTopicsTotaltopicscount', { totalTopicsCount })}</button>
          <button
            type="button"
            className={`filter-pill ${filter === 'remaining' ? 'filter-pill--active' : ''}`}
            onClick={() => setFilter('remaining')}
          >{t('syllabusManager.remainingValue', { value: totalTopicsCount - completedTopicsCount })}</button>
          <button
            type="button"
            className={`filter-pill ${filter === 'completed' ? 'filter-pill--active' : ''}`}
            onClick={() => setFilter('completed')}
          >{t('syllabusManager.completedCompletedtopicscount', { completedTopicsCount })}</button>
        </div>
      </div>

      {filteredTopics.length === 0 ? (
        <div className="syllabus-empty-state">
          <div className="syllabus-empty-state__icon">
            <BookOpenIcon size={28} />
          </div>
          <h3 className="syllabus-empty-state__title">
            {totalTopicsCount === 0
              ? t('syllabusManager.noSyllabusTopicsAddedYet')
              : filter === 'completed'
                ? t('syllabusManager.noTopicsMarkedCompletedYet')
                : t('syllabusManager.allTopicsAreCompleted')}
          </h3>
          <p className="syllabus-empty-state__desc">
            {totalTopicsCount === 0
              ? t('syllabusManager.breakDownThisExamIntoDigestible')
              : filter === 'completed'
                ? t('syllabusManager.clickTheCheckboxOnAnyTopic')
                : t('syllabusManager.greatJobYouHaveRevisedAll')}
          </p>
        </div>
      ) : (
        <ul className="syllabus-topic-list" aria-label={t('syllabusManager.syllabusTopics')}>
          {filteredTopics.map((topic) => {
            const isEditing = editingTopicId === topic.id;

            return (
              <li
                key={topic.id}
                className={`syllabus-topic-item ${
                  topic.completed ? 'syllabus-topic-item--completed' : ''
                }`}
              >
                {isEditing ? (
                  <div className="syllabus-topic-edit-wrap">
                    <input
                      type="text"
                      className={`form-input ${editError ? 'form-input--error' : ''}`}
                      value={editTitle}
                      onChange={(e) => {
                        setEditTitle(e.target.value);
                        if (editError) setEditError('');
                      }}
                      onKeyDown={(e) => handleInlineKeyDown(e, topic.id)}
                      placeholder={t('syllabusManager.topicTitle')}
                      aria-label={t('syllabusManager.editTopicTitle')}
                      aria-invalid={Boolean(editError)}
                      aria-describedby={editError ? `edit-error-${topic.id}` : undefined}
                      autoFocus
                    />
                    {editError && (
                      <span id={`edit-error-${topic.id}`} className="form-error-msg" role="alert">
                        {translateMessage(t, editError)}
                      </span>
                    )}
                    <input
                      type="text"
                      className="form-input form-input--sm"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      onKeyDown={(e) => handleInlineKeyDown(e, topic.id)}
                      placeholder={t('syllabusManager.optionalStudyNotes')}
                      aria-label={t('syllabusManager.editOptionalStudyNotes')}
                    />
                    <div className="syllabus-topic-edit-actions">
                      <span className="text-muted-tiny keyboard-hint-span">{t('syllabusManager.pressEnterToSaveEscTo')}</span>
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        onClick={() => {
                          setEditingTopicId(null);
                          setEditError('');
                        }}
                      >{t('syllabusManager.cancel')}</button>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => handleSaveEdit(topic.id)}
                      >{t('syllabusManager.save')}</button>
                    </div>
                  </div>
                ) : (
                  <div className="syllabus-topic-item__inner">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={topic.completed}
                      className="syllabus-topic-item__check-btn"
                      onClick={() => handleToggleTopic(topic.id)}
                      aria-label={
                        topic.completed
                          ? t('syllabusManager.markTitleAsIncomplete', { title: topic.title })
                          : t('syllabusManager.markTitleAsCompleted', { title: topic.title })
                      }
                    >
                      {topic.completed ? (
                        <span className="syllabus-topic-item__check-icon syllabus-topic-item__check-icon--checked">
                          <CheckSquareIcon size={20} />
                        </span>
                      ) : (
                        <span className="syllabus-topic-item__check-icon">
                          <SquareIcon size={20} />
                        </span>
                      )}
                    </button>

                    <div className="syllabus-topic-item__content">
                      <span className="syllabus-topic-item__title">
                        {topic.title}
                      </span>

                      {(topic.notes || topic.estimatedCards) && (
                        <div className="syllabus-topic-item__meta">
                          {topic.estimatedCards && (
                            <span className="syllabus-topic-item__cards-pill">{t('syllabusManager.estimatedcardsCards', { estimatedCards: topic.estimatedCards })}</span>
                          )}
                          {topic.notes && (
                            <span className="syllabus-topic-item__notes">
                              {topic.notes}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="syllabus-topic-item__actions">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm syllabus-topic-item__action-btn"
                        onClick={() => handleStartEdit(topic)}
                        aria-label={t('syllabusManager.editTopicTitle681c8', { title: topic.title })}
                        title={t('syllabusManager.editTopic')}
                      >
                        <EditIcon size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm syllabus-topic-item__action-btn syllabus-topic-item__delete-btn"
                        onClick={() => handleDeleteTopic(topic.id)}
                        aria-label={t('syllabusManager.deleteTopicTitle', { title: topic.title })}
                        title={t('syllabusManager.deleteTopic')}
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
