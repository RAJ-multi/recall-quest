import { useI18n } from '../../i18n/useI18n.ts';
import type { WeakTopic } from '../../types/dashboard.ts';
import { Card } from '../common/Card.tsx';
import { AlertTriangleIcon, TargetIcon, ArrowRightIcon, CheckCircleIcon } from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';

interface WeakTopicsCardProps {
  topics: WeakTopic[];
}

export function WeakTopicsCard({ topics }: WeakTopicsCardProps) {
  const { t } = useI18n();
  return (
    <Card
      title={t('weakTopicsCard.weakTopicsRetentionGaps')}
      subtitle={t('weakTopicsCard.conceptsWhereRecentRetrievalConfidenceFell')}
      icon={<AlertTriangleIcon size={20} />}
      headerAction={
        topics.length > 0 ? (
          <Badge variant="amber" size="sm">
            {topics.length} {topics.length === 1 ? t('weakTopicsCard.topic') : t('weakTopicsCard.topics')}{" " + t('weakTopicsCard.flagged')}</Badge>
        ) : (
          <Badge variant="neutral" size="sm">{t('weakTopicsCard.noGapsYet')}</Badge>
        )
      }
      className="weak-topics-card"
    >
      {topics.length === 0 ? (
        <div className="dashboard-empty-state">
          <div className="dashboard-empty-state__icon">
            <CheckCircleIcon size={24} />
          </div>
          <p className="dashboard-empty-state__title">{t('weakTopicsCard.noRetentionGapsDetectedYet')}</p>
          <p className="dashboard-empty-state__desc">{t('weakTopicsCard.completeAMemoryArenaSprintOn')}</p>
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
                      {isCritical ? t('weakTopicsCard.highForgettingRisk') : t('weakTopicsCard.needsReinforcement')}
                    </Badge>
                  </div>
                  <span className="weak-topic-item__last-seen">{t('weakTopicsCard.reviewedLastreviewed', { lastReviewed: topic.lastReviewed })}</span>
                </div>

                <h3 className="weak-topic-item__title">{topic.title}</h3>

                <div className="weak-topic-item__metrics">
                  <div className="weak-topic-item__metric-row">
                    <span className="weak-topic-item__metric-label">{t('weakTopicsCard.retentionScore')}</span>
                    <span className={`weak-topic-item__metric-val ${isCritical ? 'text-rose' : 'text-amber'}`}>{t('weakTopicsCard.masterypercentage', { masteryPercentage: topic.masteryPercentage })}</span>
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
                    <span>{t('weakTopicsCard.missedcardcountMissedInRecentRuns', { missedCardCount: topic.missedCardCount })}</span>
                  </span>

                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => {}}
                    aria-label={t('weakTopicsCard.drillWeakConceptTitle', { title: topic.title })}
                  >
                    <span>{t('weakTopicsCard.drillConcept')}</span>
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
