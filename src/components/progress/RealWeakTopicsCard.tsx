import { useI18n } from '../../i18n/useI18n.ts';
import type { RealWeakTopic } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { AlertTriangleIcon, ArrowRightIcon, CheckCircleIcon } from '../common/Icons.tsx';

interface RealWeakTopicsCardProps {
  weakTopics: RealWeakTopic[];
  onPracticeTopic: (examId: string, topicId: string) => void;
}

export function RealWeakTopicsCard({ weakTopics, onPracticeTopic }: RealWeakTopicsCardProps) {
  const { t } = useI18n();
  if (weakTopics.length === 0) {
    return (
      <Card
        title={t('realWeakTopicsCard.weakTopicsRetentionGaps')}
        subtitle={t('realWeakTopicsCard.algorithmicDetectionOfConceptsRequiringImmediate')}
        icon={<AlertTriangleIcon size={20} />}
        variant="default"
        className="real-weak-topics-card"
      >
        <div className="real-weak-empty-state">
          <div className="real-weak-empty-icon-wrap">
            <CheckCircleIcon size={32} />
          </div>
          <h3>{t('realWeakTopicsCard.zeroHighFrictionTopicsDetected')}</h3>
          <p>{t('realWeakTopicsCard.allConceptsTestedInYourRecent')}</p>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title={t('realWeakTopicsCard.weakTopicsRetentionGaps')}
      subtitle={t('realWeakTopicsCard.algorithmicDetectionOfConceptsRequiringImmediate')}
      icon={<AlertTriangleIcon size={20} />}
      headerAction={
        <Badge variant="rose" icon={<AlertTriangleIcon size={12} />}>{t('realWeakTopicsCard.lengthTopicsNeedFocus', { length: weakTopics.length })}</Badge>
      }
      variant="highlight"
      className="real-weak-topics-card"
    >
      <div className="real-weak-topics-list">
        {weakTopics.map((topic) => (
          <div
            key={topic.id}
            className={`real-weak-topic-card ${
              topic.urgency === 'critical'
                ? 'real-weak-topic-card--critical'
                : 'real-weak-topic-card--moderate'
            }`}
          >
            <div className="real-weak-topic-card__header">
              <div className="real-weak-topic-card__meta">
                <span className="real-weak-topic-card__subject">{topic.subject}</span>
                <span className="real-weak-topic-card__exam">• {topic.examTitle}</span>
              </div>
              <Badge variant={topic.urgency === 'critical' ? 'rose' : 'amber'} size="sm">
                {topic.urgency === 'critical' ? t('realWeakTopicsCard.criticalUrgency') : t('realWeakTopicsCard.moderatePriority')}
              </Badge>
            </div>

            <h3 className="real-weak-topic-card__title">{topic.topicTitle}</h3>

            <p className="real-weak-topic-card__reason">{topic.failureReason}</p>

            {topic.missedConcepts.length > 0 && (
              <div className="real-weak-topic-card__missed-section">
                <span className="text-muted-label">{t('realWeakTopicsCard.conceptsWithLapsedRecall')}</span>
                <div className="real-weak-missed-chips">
                  {topic.missedConcepts.map((concept, idx) => (
                    <span key={idx} className="real-weak-missed-chip">
                      {concept}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="real-weak-topic-card__footer">
              <div className="real-weak-topic-card__stats">
                <span className="real-weak-stat">{t('realWeakTopicsCard.accuracy') + " "}<strong className={topic.accuracyPercentage < 50 ? 'text-rose' : 'text-amber'}>{t('realWeakTopicsCard.accuracypercentage', { accuracyPercentage: topic.accuracyPercentage })}</strong>
                </span>
                <span className="real-weak-stat">{t('realWeakTopicsCard.misses') + " "}<strong>{t('realWeakTopicsCard.missedattemptcountOfTotalattemptcount', { missedAttemptCount: topic.missedAttemptCount, totalAttemptCount: topic.totalAttemptCount })}</strong>
                </span>
              </div>

              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onPracticeTopic(topic.examId, topic.topicId)}
              >
                <span>{t('realWeakTopicsCard.practiceInArena')}</span>
                <ArrowRightIcon size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
