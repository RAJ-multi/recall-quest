import { useI18n } from '../../i18n/useI18n.ts';
import { translateMessage } from '../../i18n/translateMessage.ts';
import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { TrendingUpIcon, KeyboardIcon, VolumeIcon } from '../common/Icons.tsx';

interface PerformanceTrendCardProps {
  summary: OverallAnalyticsSummary;
}

export function PerformanceTrendCard({ summary }: PerformanceTrendCardProps) {
  const { t } = useI18n();
  const isZeroState = summary.trendPoints.length === 0;

  return (
    <Card
      title={t('performanceTrendCard.retrievalAccuracyProgression')}
      subtitle={t('performanceTrendCard.sessionBySessionPrecisionTrajectoryOver')}
      icon={<TrendingUpIcon size={20} />}
      headerAction={
        <Badge variant="violet" icon={<TrendingUpIcon size={12} />}>
          {translateMessage(t, summary.accuracyDelta)}
        </Badge>
      }
      variant="default"
      className="performance-trend-card"
    >
      {isZeroState ? (
        <div className="analytics-empty-inline">
          <p>{t('performanceTrendCard.noSessionDataRecordedYetComplete')}</p>
        </div>
      ) : (
        <div className="performance-trend-content">
          <div className="performance-trend-bars-wrap">
            {summary.trendPoints.slice(-12).map((point) => {
              const isHigh = point.accuracyPercentage >= 80;
              const isMid = point.accuracyPercentage >= 65 && point.accuracyPercentage < 80;

              return (
                <div key={point.sessionId} className="performance-trend-bar-col">
                  <div className="performance-trend-bar-track">
                    <div
                      className={`performance-trend-bar-fill ${
                        isHigh
                          ? 'performance-trend-bar-fill--high'
                          : isMid
                          ? 'performance-trend-bar-fill--mid'
                          : 'performance-trend-bar-fill--low'
                      }`}
                      style={{ height: `${point.accuracyPercentage}%` }}
                      title={t('performanceTrendCard.sessionSessionindexSubjectAccuracypercentageAccuracy', { sessionIndex: point.sessionIndex, subject: point.subject, accuracyPercentage: point.accuracyPercentage })}
                    />
                  </div>
                  <span className="performance-trend-bar-pct">{t('performanceTrendCard.accuracypercentage', { accuracyPercentage: point.accuracyPercentage })}</span>
                  <div className="performance-trend-bar-mode">
                    {point.mode === 'code' ? (
                      <span title={t('performanceTrendCard.codeRecall')}>
                        <KeyboardIcon size={12} />
                      </span>
                    ) : (
                      <span title={t('performanceTrendCard.voiceRecall')}>
                        <VolumeIcon size={12} />
                      </span>
                    )}
                  </div>
                  <span className="performance-trend-bar-lbl">#{point.sessionIndex}</span>
                </div>
              );
            })}
          </div>

          <div className="performance-trend-legend">
            <div className="performance-trend-legend__item">
              <span className="legend-dot legend-dot--emerald" />
              <span>{t('performanceTrendCard.highPrecision80')}</span>
            </div>
            <div className="performance-trend-legend__item">
              <span className="legend-dot legend-dot--amber" />
              <span>{t('performanceTrendCard.developing6579')}</span>
            </div>
            <div className="performance-trend-legend__item">
              <span className="legend-dot legend-dot--rose" />
              <span>{t('performanceTrendCard.friction65')}</span>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
