import { useI18n } from '../../i18n/useI18n.ts';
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
  const { t } = useI18n();
  const totalDue = summary.dueTodayCount + summary.overdueCount;
  const isAllCaughtUp = totalDue === 0;

  return (
    <Card
      title={t('smartReviewCard.intelligentSpacedReview')}
      subtitle={t('smartReviewCard.automatedRetentionSchedulingBasedOnYour')}
      icon={<ClockIcon size={22} />}
      headerAction={
        <Badge
          variant={summary.overdueCount > 0 ? 'rose' : totalDue > 0 ? 'amber' : 'emerald'}
          icon={<SparklesIcon size={12} />}
        >
          {summary.overdueCount > 0
            ? t('smartReviewCard.overduecountOverdue', { overdueCount: summary.overdueCount })
            : totalDue > 0
            ? t('smartReviewCard.totaldueDueToday', { totalDue })
            : t('smartReviewCard.queueClear')}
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
                {isAllCaughtUp ? t('smartReviewCard.conceptsDueForReview') : t('smartReviewCard.conceptsRequiringRetrieval')}
              </span>
              <span className="smart-review-stat-desc">
                {isAllCaughtUp
                  ? t('smartReviewCard.upcomingcountScheduledWithinTheNext7', { upcomingCount: summary.upcomingCount })
                  : t('smartReviewCard.calculatedFromYourHistoricalForgettingCurve', { totalTrackedConcepts: summary.totalTrackedConcepts })}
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
                  <span>{t('smartReviewCard.reviewAllDueTotaldue', { totalDue })}</span>
                  <ArrowRightIcon size={16} />
                </button>

                {summary.overdueCount > 0 && (
                  <button
                    type="button"
                    className="btn btn--outline btn--sm text-rose"
                    onClick={() => onStartReview('overdue_only')}
                  >
                    <AlertTriangleIcon size={14} />
                    <span>{t('smartReviewCard.focusOverdueOverduecount', { overdueCount: summary.overdueCount })}</span>
                  </button>
                )}
              </>
            ) : (
              <div className="smart-review-caught-up-banner">
                <CheckCircleIcon size={20} />
                <span>{t('smartReviewCard.memoryBuffersConsolidatedNoConceptsDue')}</span>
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
              <span className="smart-review-tier-label">{t('smartReviewCard.overdue')}</span>
              <AlertTriangleIcon size={14} />
            </div>
            <span className="smart-review-tier-num">{summary.overdueCount}</span>
            <span className="text-muted-tiny">{t('smartReviewCard.lapsedBeyondScheduledReviewDate')}</span>
          </div>

          <div
            className={`smart-review-tier-card ${
              summary.dueTodayCount > 0 ? 'smart-review-tier-card--amber' : ''
            }`}
          >
            <div className="smart-review-tier-top">
              <span className="smart-review-tier-label">{t('smartReviewCard.dueToday')}</span>
              <ClockIcon size={14} />
            </div>
            <span className="smart-review-tier-num">{summary.dueTodayCount}</span>
            <span className="text-muted-tiny">{t('smartReviewCard.optimalIntervalReachedToday')}</span>
          </div>

          <div className="smart-review-tier-card smart-review-tier-card--cyan">
            <div className="smart-review-tier-top">
              <span className="smart-review-tier-label">{t('smartReviewCard.next7Days')}</span>
              <CalendarCheckIcon size={14} />
            </div>
            <span className="smart-review-tier-num">{summary.upcomingCount}</span>
            <span className="text-muted-tiny">{t('smartReviewCard.upcomingScheduledRepetitions')}</span>
          </div>
        </div>

        {/* Course-Specific Breakdown List */}
        {summary.examBreakdown.length > 0 && (
          <div className="smart-review-courses-section">
            <span className="text-muted-label">{t('smartReviewCard.dueByCourseSyllabus')}</span>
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
                          <strong className={exam.overdueCount > 0 ? 'text-rose' : 'text-amber'}>{t('smartReviewCard.examtotaldueDue', { examTotalDue })}</strong>
                        ) : (
                          <span className="text-muted">{t('smartReviewCard.clear')}</span>
                        )}
                      </span>

                      {examTotalDue > 0 && (
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => onStartReview('exam_due', exam.examId)}
                        >{t('smartReviewCard.reviewDeck')}</button>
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
