import type { SrsQueueSummary } from '../../types/srs.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import {
  ClockIcon,
  SparklesIcon,
  PlayIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
} from '../common/Icons.tsx';

interface SmartReviewCardProps {
  summary: SrsQueueSummary;
  onStartReview: (filterType: 'all_due' | 'overdue_only' | 'exam_due', examId?: string) => void;
  variant?: 'highlight' | 'default';
  className?: string;
}

export function SmartReviewCard({
  summary,
  onStartReview,
  variant = 'highlight',
  className = '',
}: SmartReviewCardProps) {
  const totalDue = summary.dueTodayCount + summary.overdueCount;
  const isAllCaughtUp = totalDue === 0;

  return (
    <Card
      title="Intelligent Spaced Review"
      subtitle="Automated retention scheduling based on your actual retrieval latency"
      icon={<ClockIcon size={22} />}
      headerAction={
        <Badge
          variant={summary.overdueCount > 0 ? 'rose' : totalDue > 0 ? 'amber' : 'emerald'}
          icon={<SparklesIcon size={12} />}
        >
          {summary.overdueCount > 0
            ? `${summary.overdueCount} Overdue`
            : totalDue > 0
            ? `${totalDue} Due Today`
            : 'Queue Clear'}
        </Badge>
      }
      variant={variant}
      className={`smart-review-card ${className}`.trim()}
    >
      <div className="smart-review-content">
        {/* Main Stat & Quick Actions */}
        <div className="smart-review-hero">
          <div className="smart-review-stat-col">
            <span
              className={`smart-review-big-num ${
                summary.overdueCount > 0
                  ? 'text-rose'
                  : totalDue > 0
                  ? 'text-amber'
                  : 'text-emerald'
              }`}
            >
              {totalDue}
            </span>
            <div className="smart-review-stat-labels">
              <span className="smart-review-stat-title">
                {isAllCaughtUp ? 'Concepts Due for Review' : 'Concepts Requiring Retrieval'}
              </span>
              <span className="smart-review-stat-desc">
                {isAllCaughtUp
                  ? `${summary.upcomingCount} scheduled within the next 7 days`
                  : `Calculated from your historical forgetting curve across ${summary.totalTrackedConcepts} tracked concepts`}
              </span>
            </div>
          </div>

          <div className="smart-review-action-group">
            {!isAllCaughtUp ? (
              <>
                <button
                  type="button"
                  className="btn btn--primary btn--lg smart-review-cta-btn"
                  onClick={() => onStartReview('all_due')}
                >
                  <PlayIcon size={18} />
                  <span>Review All Due ({totalDue})</span>
                  <ArrowRightIcon size={16} />
                </button>

                {summary.overdueCount > 0 && (
                  <button
                    type="button"
                    className="btn btn--outline btn--sm text-rose"
                    onClick={() => onStartReview('overdue_only')}
                  >
                    <AlertTriangleIcon size={14} />
                    <span>Focus Overdue ({summary.overdueCount})</span>
                  </button>
                )}
              </>
            ) : (
              <div className="smart-review-caught-up-banner">
                <CheckCircleIcon size={20} />
                <span>Memory buffers consolidated. No concepts due right now!</span>
              </div>
            )}
          </div>
        </div>

        {/* 3-Tier Queue Metric Badges */}
        <div className="smart-review-tiers-grid">
          <div
            className={`smart-review-tier-card ${
              summary.overdueCount > 0 ? 'smart-review-tier-card--rose' : ''
            }`}
          >
            <div className="smart-review-tier-top">
              <span className="smart-review-tier-label">Overdue</span>
              <AlertTriangleIcon size={14} />
            </div>
            <span className="smart-review-tier-num">{summary.overdueCount}</span>
            <span className="text-muted-tiny">Lapsed beyond scheduled review date</span>
          </div>

          <div
            className={`smart-review-tier-card ${
              summary.dueTodayCount > 0 ? 'smart-review-tier-card--amber' : ''
            }`}
          >
            <div className="smart-review-tier-top">
              <span className="smart-review-tier-label">Due Today</span>
              <ClockIcon size={14} />
            </div>
            <span className="smart-review-tier-num">{summary.dueTodayCount}</span>
            <span className="text-muted-tiny">Optimal interval reached today</span>
          </div>

          <div className="smart-review-tier-card smart-review-tier-card--cyan">
            <div className="smart-review-tier-top">
              <span className="smart-review-tier-label">Next 7 Days</span>
              <CalendarCheckIcon size={14} />
            </div>
            <span className="smart-review-tier-num">{summary.upcomingCount}</span>
            <span className="text-muted-tiny">Upcoming scheduled repetitions</span>
          </div>
        </div>

        {/* Course-Specific Breakdown List */}
        {summary.examBreakdown.length > 0 && (
          <div className="smart-review-courses-section">
            <span className="text-muted-label">Due By Course Syllabus</span>
            <div className="smart-review-courses-list">
              {summary.examBreakdown.map((exam) => {
                const examTotalDue = exam.dueCount + exam.overdueCount;
                return (
                  <div key={exam.examId} className="smart-review-course-item">
                    <div className="smart-review-course-info">
                      <span className="smart-review-course-subj">{exam.subject}</span>
                      <span className="smart-review-course-name">{exam.examTitle}</span>
                    </div>

                    <div className="smart-review-course-actions">
                      <span className="smart-review-course-due-tag">
                        {examTotalDue > 0 ? (
                          <strong className={exam.overdueCount > 0 ? 'text-rose' : 'text-amber'}>
                            {examTotalDue} due
                          </strong>
                        ) : (
                          <span className="text-muted">Clear</span>
                        )}
                      </span>

                      {examTotalDue > 0 && (
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => onStartReview('exam_due', exam.examId)}
                        >
                          Review Deck
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
