import type { WeakTopic } from '../../types/dashboard.ts';
import { Card } from '../common/Card.tsx';
import { AlertTriangleIcon, TargetIcon, ArrowRightIcon, CheckCircleIcon } from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';

interface WeakTopicsCardProps {
  topics: WeakTopic[];
}

export function WeakTopicsCard({ topics }: WeakTopicsCardProps) {
  return (
    <Card
      title="Weak Topics & Retention Gaps"
      subtitle="Concepts where recent retrieval confidence fell below target thresholds"
      icon={<AlertTriangleIcon size={20} />}
      headerAction={
        topics.length > 0 ? (
          <Badge variant="amber" size="sm">
            {topics.length} {topics.length === 1 ? 'Topic' : 'Topics'} Flagged
          </Badge>
        ) : (
          <Badge variant="neutral" size="sm">
            No Gaps Yet
          </Badge>
        )
      }
      className="weak-topics-card"
    >
      {topics.length === 0 ? (
        <div className="dashboard-empty-state">
          <div className="dashboard-empty-state__icon">
            <CheckCircleIcon size={24} />
          </div>
          <p className="dashboard-empty-state__title">No retention gaps detected yet</p>
          <p className="dashboard-empty-state__desc">
            Complete a Memory Arena sprint on your syllabus topics to surface concepts that need extra reinforcement.
          </p>
        </div>
      ) : (
        <div className="weak-topics-list">
          {topics.map((topic) => {
            const isCritical = topic.urgency === 'critical';

            return (
              <article key={topic.id} className="weak-topic-item">
                <div className="weak-topic-item__header">
                  <div className="weak-topic-item__tags">
                    <span className="weak-topic-item__subject">{topic.subject}</span>
                    <Badge variant={isCritical ? 'rose' : 'amber'} size="sm">
                      {isCritical ? 'High Forgetting Risk' : 'Needs Reinforcement'}
                    </Badge>
                  </div>
                  <span className="weak-topic-item__last-seen">
                    Reviewed: {topic.lastReviewed}
                  </span>
                </div>

                <h3 className="weak-topic-item__title">{topic.title}</h3>

                <div className="weak-topic-item__metrics">
                  <div className="weak-topic-item__metric-row">
                    <span className="weak-topic-item__metric-label">Retention Score</span>
                    <span className={`weak-topic-item__metric-val ${isCritical ? 'text-rose' : 'text-amber'}`}>
                      {topic.masteryPercentage}%
                    </span>
                  </div>
                  <ProgressBar
                    value={topic.masteryPercentage}
                    variant={isCritical ? 'amber' : 'violet'}
                    height={6}
                  />
                </div>

                <div className="weak-topic-item__footer">
                  <span className="weak-topic-item__missed-count">
                    <TargetIcon size={14} />
                    <span>{topic.missedCardCount} missed in recent runs</span>
                  </span>

                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => {}}
                    aria-label={`Drill weak concept: ${topic.title}`}
                  >
                    <span>Drill Concept</span>
                    <ArrowRightIcon size={12} />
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
