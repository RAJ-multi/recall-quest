import { useI18n } from '../../i18n/useI18n.ts';
import type { ExamItem } from '../../types/exam.ts';
import {
  calculateCountdown,
  calculateSyllabusCompletion,
} from '../../services/examStorage.ts';
import { formatExamDate } from '../../utils/dateUtils.ts';
import { getPriorityBadge, getCountdownBadge } from '../../utils/formatters.tsx';
import {
  CalendarIcon,
  ClockIcon,
  EditIcon,
  TrashIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ArrowRightIcon,
} from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';

interface ExamCardProps {
  exam: ExamItem;
  isSelected: boolean;
  onSelect: (examId: string) => void;
  onEdit: (exam: ExamItem) => void;
  onDelete: (examId: string) => void;
  currentTime?: Date;
}

export function ExamCard({
  exam,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  currentTime,
}: ExamCardProps) {
  const { t, language } = useI18n();
  const countdown = calculateCountdown(exam.examDate, exam.examTime, currentTime, t);
  const completionPercentage = calculateSyllabusCompletion(exam.topics);
  const completedTopicsCount = exam.topics.filter((t) => t.completed).length;
  const totalTopicsCount = exam.topics.length;
  const formattedDate = formatExamDate(exam.examDate, language);

  return (
    <article
      className={`exam-manage-card ${isSelected ? 'exam-manage-card--selected' : ''}`}
      aria-label={t('examCard.examTitle', { title: exam.title })}
    >
      <div className="exam-manage-card__top">
        <div className="exam-manage-card__title-area">
          <div className="exam-manage-card__meta-tags">
            <span className="exam-manage-card__subject">{exam.subject}</span>
            {exam.isSample && (
              <Badge variant="neutral" size="sm">{t('examCard.sample')}</Badge>
            )}
          </div>
          <h3 className="exam-manage-card__title">{exam.title}</h3>
        </div>

        <div className="exam-manage-card__status-badges">
          {getPriorityBadge(exam.priority, t)}
          {getCountdownBadge(countdown, t)}
        </div>
      </div>

      <div className="exam-manage-card__schedule-row">
        <div className="exam-manage-card__schedule-item">
          <CalendarIcon size={14} />
          <span>{formattedDate}</span>
        </div>
        {exam.examTime && (
          <div className="exam-manage-card__schedule-item">
            <ClockIcon size={14} />
            <span>{t('examCard.examtimeHrs', { examTime: exam.examTime })}</span>
          </div>
        )}
        <div className="exam-manage-card__schedule-item exam-manage-card__schedule-item--muted">
          <BookOpenIcon size={14} />
          <span>
            {totalTopicsCount} {totalTopicsCount === 1 ? 'topic' : 'topics'}
          </span>
        </div>
      </div>

      <div className="exam-manage-card__progress-section">
        <div className="exam-manage-card__progress-header">
          <span className="exam-manage-card__progress-label">{t('examCard.syllabusCompletion')}</span>
          <span className="exam-manage-card__progress-val">{t('examCard.completionpercentage', { completionPercentage })}</span>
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
          height={6}
        />
        <div className="exam-manage-card__progress-footer">
          <span>{t('examCard.completedtopicscountOfTotaltopicscountTopicsMastered', { completedTopicsCount, totalTopicsCount })}</span>
          {completedTopicsCount === totalTopicsCount && totalTopicsCount > 0 && (
            <span className="exam-manage-card__complete-tag">
              <CheckCircleIcon size={12} />{" " + t('examCard.complete')}</span>
          )}
        </div>
      </div>

      <div className="exam-manage-card__actions">
        <div className="exam-manage-card__btn-group">
          <button
            type="button"
            className="btn btn--ghost btn--sm exam-manage-card__icon-btn"
            onClick={() => onEdit(exam)}
            aria-label={t('examCard.editExamDetailsForTitle', { title: exam.title })}
            title={t('examCard.editExamDetails')}
          >
            <EditIcon size={15} />
            <span>{t('examCard.edit')}</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm exam-manage-card__delete-btn"
            onClick={() => onDelete(exam.id)}
            aria-label={t('examCard.deleteExamTitle', { title: exam.title })}
            title={t('examCard.deleteExam')}
          >
            <TrashIcon size={15} />
            <span>{t('examCard.delete')}</span>
          </button>
        </div>

        <button
          type="button"
          className={`btn btn--sm ${
            isSelected ? 'btn--primary' : 'btn--outline'
          } exam-manage-card__syllabus-btn`}
          onClick={() => onSelect(exam.id)}
          aria-label={t('examCard.manageSyllabusForTitle', { title: exam.title })}
        >
          <span>{isSelected ? t('examCard.viewingSyllabus') : t('examCard.manageSyllabus')}</span>
          <ArrowRightIcon size={13} />
        </button>
      </div>
    </article>
  );
}
