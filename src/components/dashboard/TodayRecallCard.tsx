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
      title="Today's Spaced Recall"
      subtitle="Priority concepts scheduled for optimal synaptic consolidation"
      icon={<BrainIcon size={22} />}
      headerAction={
        srsSummary ? (
          <Badge
            variant={srsSummary.overdueCount > 0 ? 'rose' : totalDueCount > 0 ? 'amber' : 'emerald'}
            icon={<SparklesIcon size={12} />}
          >
            {srsSummary.overdueCount > 0
              ? `${srsSummary.overdueCount} Overdue`
              : totalDueCount > 0
              ? `${totalDueCount} Due Today`
              : 'Queue Clear'}
          </Badge>
        ) : (
          <Badge variant="violet" icon={<SparklesIcon size={12} />}>
            Memory Queue Primed
          </Badge>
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
                  ? 'No Concepts Scheduled Yet'
                  : totalDueCount === 0
                  ? 'Zero Overdue Concepts'
                  : 'Concepts Due For Recall'}
              </span>
              <span className="today-recall-card__count-desc">
                {srsSummary
                  ? !hasTrackedConcepts
                    ? 'Add an exam syllabus and complete your first recall sprint to activate spaced repetition.'
                    : srsSummary.overdueCount > 0
                    ? `Includes ${srsSummary.overdueCount} overdue and ${srsSummary.dueTodayCount} due today`
                    : totalDueCount > 0
                    ? `Scheduled for today across ${srsSummary.examBreakdown.length} course decks`
                    : `All caught up! ${srsSummary.upcomingCount} concepts scheduled in the next 7 days.`
                  : `Across ${queue?.decks.length ?? 0} active syllabus decks`}
              </span>
            </div>
          </div>

          <div className="today-recall-card__meta-bar">
            <div className="today-recall-card__meta-item">
              <ClockIcon size={16} />
              <span>Est. time: <strong>{estimatedMins} mins</strong></span>
            </div>
            <div className="today-recall-card__meta-item">
              <TargetIcon size={16} />
              <span>Target: <strong>85%+ accuracy</strong></span>
            </div>
          </div>

          <div className="today-recall-card__cta-wrap">
            <button
              type="button"
              className="btn btn--primary btn--lg today-recall-card__start-btn"
              onClick={handleStartSession}
              aria-label="Start today's spaced recall session"
            >
              <PlayIcon size={20} />
              <span>{hasDueCards ? `Review All Due (${totalDueCount})` : 'Practice in Arena'}</span>
              <span className="kbd-shortcut-hint">Space</span>
            </button>

            {sessionTriggered && (
              <div className="today-recall-card__feedback" role="status" aria-live="polite">
                <CheckCircleIcon size={16} />
                <span>Spaced review engine loaded!</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Queued syllabus decks */}
        <div className="today-recall-card__decks-panel">
          <div className="today-recall-card__decks-header">
            <span className="text-muted-label">Active Queued Decks</span>
            <span className="text-muted-label">Due Status</span>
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
                      {examTotalDue > 0 ? `${examTotalDue} due` : 'Clear'}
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
                  <span className="today-recall-card__deck-badge">
                    {deck.dueCount} due
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="today-recall-card__deck-empty">
              <span className="text-muted-tiny">No course decks due right now.</span>
            </div>
          )}

          <div className="today-recall-card__sprint-tip">
            <span className="text-muted-tiny">
              Tip: Reviewing items shortly before memory trace decay maximizes long-term neural consolidation (SM-2 Spaced Retrieval).
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
