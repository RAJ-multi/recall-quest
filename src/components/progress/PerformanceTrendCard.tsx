import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { TrendingUpIcon, KeyboardIcon, VolumeIcon } from '../common/Icons.tsx';

interface PerformanceTrendCardProps {
  summary: OverallAnalyticsSummary;
}

export function PerformanceTrendCard({ summary }: PerformanceTrendCardProps) {
  const isZeroState = summary.trendPoints.length === 0;

  return (
    <Card
      title="Retrieval Accuracy Progression"
      subtitle="Session-by-session precision trajectory over time"
      icon={<TrendingUpIcon size={20} />}
      headerAction={
        <Badge variant="violet" icon={<TrendingUpIcon size={12} />}>
          {summary.accuracyDelta}
        </Badge>
      }
      variant="default"
      className="performance-trend-card"
    >
      {isZeroState ? (
        <div className="analytics-empty-inline">
          <p>No session data recorded yet. Complete sessions in Code or Voice Recall to map your trajectory.</p>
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
                      title={`Session #${point.sessionIndex} (${point.subject}): ${point.accuracyPercentage}% accuracy`}
                    />
                  </div>
                  <span className="performance-trend-bar-pct">{point.accuracyPercentage}%</span>
                  <div className="performance-trend-bar-mode">
                    {point.mode === 'code' ? (
                      <span title="Code Recall">
                        <KeyboardIcon size={12} />
                      </span>
                    ) : (
                      <span title="Voice Recall">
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
              <span>High Precision (&ge; 80%)</span>
            </div>
            <div className="performance-trend-legend__item">
              <span className="legend-dot legend-dot--amber" />
              <span>Developing (65–79%)</span>
            </div>
            <div className="performance-trend-legend__item">
              <span className="legend-dot legend-dot--rose" />
              <span>Friction (&lt; 65%)</span>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
