import type { ExamItem } from '../../types/exam.ts';
import {
  calculateCountdown,
  calculateSyllabusCompletion,
  getExamTimestamp,
} from '../../services/examStorage.ts';
import { formatExamDate } from '../../utils/dateUtils.ts';
import { getPriorityBadge, getCountdownBadge } from '../../utils/formatters.tsx';
import { Card } from '../common/Card.tsx';
import { ExamsIcon, CalendarIcon, ArrowRightIcon, PlusIcon } from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';

interface UpcomingExamsCardProps {
  exams: ExamItem[];
  onNavigateToExam?: (examId: string) => void;
  onAddNewExam?: () => void;
  currentTime?: Date;
}

export function UpcomingExamsCard({
  exams,
  onNavigateToExam,
  onAddNewExam,
  currentTime,
}: UpcomingExamsCardProps) {
  // Exclude concluded exams and sort by actual examination date and time
  const upcomingItems = exams
    .map((exam) => ({
      exam,
      countdown: calculateCountdown(exam.examDate, exam.examTime, currentTime),
      timestamp: getExamTimestamp(exam),
      completionPercentage: calculateSyllabusCompletion(exam.topics),
    }))
    .filter((item) => !item.countdown.isPast)
    .sort((a, b) => a.timestamp - b.timestamp);

  const hasSampleData = upcomingItems.some((item) => item.exam.isSample);

  return (
    <Card
      title="Upcoming Exams"
      subtitle="Track examination readiness targets & dynamic countdowns"
      icon={<ExamsIcon size={20} />}
      headerAction={
        <Badge variant={hasSampleData ? 'neutral' : 'violet'} size="sm">
          {upcomingItems.length} {upcomingItems.length === 1 ? 'Exam' : 'Exams'} Upcoming
          {hasSampleData ? ' • Sample' : ''}
        </Badge>
      }
      className="upcoming-exams-card"
    >
      {upcomingItems.length === 0 ? (
        <div className="dashboard-exams-empty">
          <p className="dashboard-exams-empty__text">
            {exams.length > 0
              ? 'All scheduled examinations have concluded. Plan your next revision milestone.'
              : 'No exams scheduled. Add your first examination to activate countdowns and track revision.'}
          </p>
          {onAddNewExam && (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={onAddNewExam}
            >
              <PlusIcon size={14} />
              <span>Schedule Examination</span>
            </button>
          )}
        </div>
      ) : (
        <div className="exam-list">
          {upcomingItems.map(({ exam, countdown, completionPercentage }) => {
            const completedCount = exam.topics.filter((t) => t.completed).length;
            const totalCount = exam.topics.length;
            const formattedDate = formatExamDate(exam.examDate);

            return (
              <article key={exam.id} className="exam-item">
                <div className="exam-item__top">
                  <div className="exam-item__title-area">
                    <span className="exam-item__code">{exam.subject}</span>
                    <h3 className="exam-item__title">{exam.title}</h3>
                  </div>

                  <div className="exam-item__badges">
                    {getPriorityBadge(exam.priority)}
                    {getCountdownBadge(countdown)}
                  </div>
                </div>

                <div className="exam-item__meta">
                  <div className="exam-item__date">
                    <CalendarIcon size={14} />
                    <span>Target Date: {formattedDate}</span>
                  </div>
                  <div className="exam-item__cards-ratio">
                    <span>
                      {completedCount} of {totalCount} topics mastered
                    </span>
                  </div>
                </div>

                <div className="exam-item__progress-wrap">
                  <div className="exam-item__progress-labels">
                    <span className="exam-item__readiness-label">Syllabus Readiness</span>
                    <span className="exam-item__readiness-val">{completionPercentage}%</span>
                  </div>
                  <ProgressBar
                    value={completionPercentage}
                    variant={
                      completionPercentage >= 75
                        ? 'emerald'
                        : completionPercentage >= 50
                          ? 'amber'
                          : 'violet'
                    }
                    height={6}
                  />
                </div>

                <div className="exam-item__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm exam-item__review-btn"
                    onClick={() => onNavigateToExam?.(exam.id)}
                    aria-label={`Manage syllabus for ${exam.title}`}
                  >
                    <span>Manage Syllabus</span>
                    <ArrowRightIcon size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
}
