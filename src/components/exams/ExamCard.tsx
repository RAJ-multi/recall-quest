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
  const countdown = calculateCountdown(exam.examDate, exam.examTime, currentTime);
  const completionPercentage = calculateSyllabusCompletion(exam.topics);
  const completedTopicsCount = exam.topics.filter((t) => t.completed).length;
  const totalTopicsCount = exam.topics.length;
  const formattedDate = formatExamDate(exam.examDate);

  return (
    <article
      className={`exam-manage-card ${isSelected ? 'exam-manage-card--selected' : ''}`}
      aria-label={`Exam: ${exam.title}`}
    >
      <div className="exam-manage-card__top">
        <div className="exam-manage-card__title-area">
          <div className="exam-manage-card__meta-tags">
            <span className="exam-manage-card__subject">{exam.subject}</span>
            {exam.isSample && (
              <Badge variant="neutral" size="sm">
                Sample
              </Badge>
            )}
          </div>
          <h3 className="exam-manage-card__title">{exam.title}</h3>
        </div>

        <div className="exam-manage-card__status-badges">
          {getPriorityBadge(exam.priority)}
          {getCountdownBadge(countdown)}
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
            <span>{exam.examTime} hrs</span>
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
          <span className="exam-manage-card__progress-label">Syllabus Completion</span>
          <span className="exam-manage-card__progress-val">{completionPercentage}%</span>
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
          <span>
            {completedTopicsCount} of {totalTopicsCount} topics mastered
          </span>
          {completedTopicsCount === totalTopicsCount && totalTopicsCount > 0 && (
            <span className="exam-manage-card__complete-tag">
              <CheckCircleIcon size={12} /> Complete
            </span>
          )}
        </div>
      </div>

      <div className="exam-manage-card__actions">
        <div className="exam-manage-card__btn-group">
          <button
            type="button"
            className="btn btn--ghost btn--sm exam-manage-card__icon-btn"
            onClick={() => onEdit(exam)}
            aria-label={`Edit exam details for ${exam.title}`}
            title="Edit exam details"
          >
            <EditIcon size={15} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm exam-manage-card__delete-btn"
            onClick={() => onDelete(exam.id)}
            aria-label={`Delete exam ${exam.title}`}
            title="Delete exam"
          >
            <TrashIcon size={15} />
            <span>Delete</span>
          </button>
        </div>

        <button
          type="button"
          className={`btn btn--sm ${
            isSelected ? 'btn--primary' : 'btn--outline'
          } exam-manage-card__syllabus-btn`}
          onClick={() => onSelect(exam.id)}
          aria-label={`Manage syllabus for ${exam.title}`}
        >
          <span>{isSelected ? 'Viewing Syllabus' : 'Manage Syllabus'}</span>
          <ArrowRightIcon size={13} />
        </button>
      </div>
    </article>
  );
}
