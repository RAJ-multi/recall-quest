import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import {
  TrophyIcon,
  BrainIcon,
  FlameIcon,
  ClockIcon,
  TargetIcon,
  TrendingUpIcon,
} from '../common/Icons.tsx';

interface AnalyticsOverviewCardsProps {
  summary: OverallAnalyticsSummary;
}

export function AnalyticsOverviewCards({ summary }: AnalyticsOverviewCardsProps) {
  const isZeroState = summary.totalCompletedSessions === 0;

  return (
    <div className="analytics-kpi-grid">
      {/* 1. Completed Sessions */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">Sessions Completed</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--violet">
            <TrophyIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value">
            {summary.totalCompletedSessions}
          </span>
          <span className="analytics-kpi-card__subtext">
            {isZeroState ? 'No sessions' : `${summary.weeklySessionsCount} this week`}
          </span>
        </div>
      </div>

      {/* 2. Concepts Reviewed */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">Concepts Reviewed</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--cyan">
            <BrainIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value">
            {summary.totalConceptsReviewed}
          </span>
          <span className="analytics-kpi-card__subtext">
            {isZeroState ? '0 unique' : `${summary.uniqueConceptsEncountered} unique concepts`}
          </span>
        </div>
      </div>

      {/* 3. Overall Accuracy */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">Retrieval Accuracy</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--emerald">
            <TargetIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value text-emerald">
            {isZeroState ? '—' : `${summary.overallAccuracyPercentage}%`}
          </span>
          <span className="analytics-kpi-card__subtext analytics-kpi-card__subtext--trend">
            <TrendingUpIcon size={12} />
            <span>{summary.accuracyDelta}</span>
          </span>
        </div>
      </div>

      {/* 4. Active Streak */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">Study Streak</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--amber">
            <FlameIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value text-amber">
            {summary.currentStreakDays} {summary.currentStreakDays === 1 ? 'day' : 'days'}
          </span>
          <span className="analytics-kpi-card__subtext">
            Best: {summary.bestStreakDays} {summary.bestStreakDays === 1 ? 'day' : 'days'}
          </span>
        </div>
      </div>

      {/* 5. Total Study Time */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">Total Practice Time</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--neutral">
            <ClockIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value">
            {summary.formattedStudyTime}
          </span>
          <span className="analytics-kpi-card__subtext">
            Active retention focus
          </span>
        </div>
      </div>
    </div>
  );
}

