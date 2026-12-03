import { useI18n } from '../../i18n/useI18n.ts';
import { useState } from 'react';
import type { RecallQueueInfo } from '../../types/dashboard.ts';
import type { SrsQueueSummary, SrsDeckOptions } from '../../types/srs.ts';
import { Card } from '../common/Card.tsx';
import { PlayIcon, BrainIcon, ClockIcon, TargetIcon, SparklesIcon, CheckCircleIcon } from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';

interface TodayRecallCardProps {
  queue?: RecallQueueInfo;
  srsSummary?: SrsQueueSummary;
  onStartRecall?: (options?: SrsDeckOptions) => void;
}

export function TodayRecallCard({ queue, srsSummary, onStartRecall }: TodayRecallCardProps) {
  const { t } = useI18n();
  const [sessionTriggered, setSessionTriggered] = useState(false);

  // If live Spaced Repetition summary is available, derive genuine live metrics
  const totalDueCount = srsSummary
    ? srsSummary.dueTodayCount + srsSummary.overdueCount
    : queue?.totalCardsDue ?? 0;

  const estimatedMins = totalDueCount > 0 ? Math.max(1, Math.round((totalDueCount * 20) / 60)) : 0;

  const hasDueCards = totalDueCount > 0;
  const hasTrackedConcepts = (srsSummary?.totalTrackedConcepts ?? 0) > 0;

  const handleStartSession = () => {
    if (onStartRecall) {
      onStartRecall(hasDueCards ? { filterType: 'all_due' } : undefined);
      return;
    }
    setSessionTriggered(true);
    setTimeout(() => {
      setSessionTriggered(false);
    }, 4000);
  };

  return (
    <Card
      title={t('todayRecallCard.todaySSpacedRecall')}
      subtitle={t('todayRecallCard.priorityConceptsScheduledForOptimalSynaptic')}
      icon={<BrainIcon size={22} />}
      headerAction={
        srsSummary ? (
          <Badge
            variant={srsSummary.overdueCount > 0 ? 'rose' : totalDueCount > 0 ? 'amber' : 'emerald'}
            icon={<SparklesIcon size={12} />}
          >
            {srsSummary.overdueCount > 0
              ? t('todayRecallCard.overduecountOverdue', { overdueCount: srsSummary.overdueCount })
              : totalDueCount > 0
              ? t('todayRecallCard.totalduecountDueToday', { totalDueCount })
              : t('todayRecallCard.queueClear')}
          </Badge>
        ) : (
          <Badge variant="violet" icon={<SparklesIcon size={12} />}>{t('todayRecallCard.memoryQueuePrimed')}</Badge>
        )
      }
      variant="highlight"
      className="today-recall-card"
    >
      <div className="today-recall-card__inner">
        {/* Left Column: Big metrics & Prominent CTA */}
        <div className="today-recall-card__hero">
          <div className="today-recall-card__count-group">
            <span
              className={`today-recall-card__big-num ${
                srsSummary && srsSummary.overdueCount > 0
                  ? 'text-rose'
                  : totalDueCount > 0
                  ? 'text-amber'
                  : 'text-emerald'
              }`}
            >
              {totalDueCount}
            </span>
            <div className="today-recall-card__count-labels">
              <span className="today-recall-card__count-title">
                {!hasTrackedConcepts
                  ? t('todayRecallCard.noConceptsScheduledYet')
                  : totalDueCount === 0
                  ? t('todayRecallCard.zeroOverdueConcepts')
                  : t('todayRecallCard.conceptsDueForRecall')}
              </span>
              <span className="today-recall-card__count-desc">
                {srsSummary
                  ? !hasTrackedConcepts
                    ? t('todayRecallCard.addAnExamSyllabusAndComplete')
                    : srsSummary.overdueCount > 0
                    ? t('todayRecallCard.includesOverduecountOverdueAndDuetodaycountDue', { overdueCount: srsSummary.overdueCount, dueTodayCount: srsSummary.dueTodayCount })
                    : totalDueCount > 0
                    ? t('todayRecallCard.scheduledForTodayAcrossLengthCourse', { length: srsSummary.examBreakdown.length })
                    : t('todayRecallCard.allCaughtUpUpcomingcountConceptsScheduled', { upcomingCount: srsSummary.upcomingCount })
                  : t('todayRecallCard.acrossValueActiveSyllabusDecks', { value: queue?.decks.length ?? 0 })}
              </span>
            </div>
          </div>

          <div className="today-recall-card__meta-bar">
            <div className="today-recall-card__meta-item">
              <ClockIcon size={16} />
              <span>{t('todayRecallCard.estTime') + " "}<strong>{t('todayRecallCard.estimatedminsMins', { estimatedMins })}</strong></span>
            </div>
            <div className="today-recall-card__meta-item">
              <TargetIcon size={16} />
              <span>{t('todayRecallCard.target') + " "}<strong>{t('todayRecallCard.85Accuracy')}</strong></span>
            </div>
          </div>

          <div className="today-recall-card__cta-wrap">
            <button
              type="button"
              className="btn btn--primary btn--lg today-recall-card__start-btn"
              onClick={handleStartSession}
              aria-label={t('todayRecallCard.startTodaySSpacedRecallSession')}
            >
              <PlayIcon size={20} />
              <span>{hasDueCards ? t('todayRecallCard.reviewAllDueTotalduecount', { totalDueCount }) : t('todayRecallCard.practiceInArena')}</span>
              <span className="kbd-shortcut-hint">Space</span>
            </button>

            {sessionTriggered && (
              <div className="today-recall-card__feedback" role="status" aria-live="polite">
                <CheckCircleIcon size={16} />
                <span>{t('todayRecallCard.spacedReviewEngineLoaded')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Queued syllabus decks */}
        <div className="today-recall-card__decks-panel">
          <div className="today-recall-card__decks-header">
            <span className="text-muted-label">{t('todayRecallCard.activeQueuedDecks')}</span>
            <span className="text-muted-label">{t('todayRecallCard.dueStatus')}</span>
          </div>

          {srsSummary && srsSummary.examBreakdown.length > 0 ? (
            <ul className="today-recall-card__deck-list">
              {srsSummary.examBreakdown.map((exam) => {
                const examTotalDue = exam.dueCount + exam.overdueCount;
                return (
                  <li key={exam.examId} className="today-recall-card__deck-item">
                    <div className="today-recall-card__deck-title-group">
                      <span
                        className="today-recall-card__deck-dot"
                        style={{
                          backgroundColor:
                            exam.overdueCount > 0
                              ? '#f43f5e'
                              : examTotalDue > 0
                              ? '#f59e0b'
                              : '#10b981',
                        }}
                        aria-hidden="true"
                      />
                      <span className="today-recall-card__deck-name">
                        {exam.subject} • {exam.examTitle}
                      </span>
                    </div>
                    <span
                      className={`today-recall-card__deck-badge ${
                        examTotalDue > 0 ? 'text-amber' : 'text-emerald'
                      }`}
                    >
                      {examTotalDue > 0 ? t('todayRecallCard.examtotaldueDue', { examTotalDue }) : t('todayRecallCard.clear')}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : queue && queue.decks.length > 0 ? (
            <ul className="today-recall-card__deck-list">
              {queue.decks.map((deck) => (
                <li key={deck.id} className="today-recall-card__deck-item">
                  <div className="today-recall-card__deck-title-group">
                    <span
                      className="today-recall-card__deck-dot"
                      style={{ backgroundColor: deck.color }}
                      aria-hidden="true"
                    />
                    <span className="today-recall-card__deck-name">{deck.name}</span>
                  </div>
                  <span className="today-recall-card__deck-badge">{t('todayRecallCard.duecountDue', { dueCount: deck.dueCount })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="today-recall-card__deck-empty">
              <span className="text-muted-tiny">{t('todayRecallCard.noCourseDecksDueRightNow')}</span>
            </div>
          )}

          <div className="today-recall-card__sprint-tip">
            <span className="text-muted-tiny">{t('todayRecallCard.tipReviewingItemsShortlyBeforeMemory')}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
