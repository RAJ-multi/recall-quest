import { useI18n } from '../../i18n/useI18n.ts';
import { translateMessage } from '../../i18n/translateMessage.ts';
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
  const { t } = useI18n();
  const isZeroState = summary.totalCompletedSessions === 0;

  return (
    <div className="analytics-kpi-grid">
      {/* 1. Completed Sessions */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">{t('analyticsOverviewCards.sessionsCompleted')}</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--violet">
            <TrophyIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value">
            {summary.totalCompletedSessions}
          </span>
          <span className="analytics-kpi-card__subtext">
            {isZeroState ? t('analyticsOverviewCards.noSessions') : t('analyticsOverviewCards.weeklysessionscountThisWeek', { weeklySessionsCount: summary.weeklySessionsCount })}
          </span>
        </div>
      </div>

      {/* 2. Concepts Reviewed */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">{t('analyticsOverviewCards.conceptsReviewed')}</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--cyan">
            <BrainIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value">
            {summary.totalConceptsReviewed}
          </span>
          <span className="analytics-kpi-card__subtext">
            {isZeroState ? t('analyticsOverviewCards.0Unique') : t('analyticsOverviewCards.uniqueconceptsencounteredUniqueConcepts', { uniqueConceptsEncountered: summary.uniqueConceptsEncountered })}
          </span>
        </div>
      </div>

      {/* 3. Overall Accuracy */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">{t('analyticsOverviewCards.retrievalAccuracy')}</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--emerald">
            <TargetIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value text-emerald">
            {isZeroState ? '—' : t('analyticsOverviewCards.overallaccuracypercentage', { overallAccuracyPercentage: summary.overallAccuracyPercentage })}
          </span>
          <span className="analytics-kpi-card__subtext analytics-kpi-card__subtext--trend">
            <TrendingUpIcon size={12} />
            <span>{translateMessage(t, summary.accuracyDelta)}</span>
          </span>
        </div>
      </div>

      {/* 4. Active Streak */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">{t('analyticsOverviewCards.studyStreak')}</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--amber">
            <FlameIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value text-amber">
            {summary.currentStreakDays} {summary.currentStreakDays === 1 ? 'day' : 'days'}
          </span>
          <span className="analytics-kpi-card__subtext">{t('analyticsOverviewCards.bestBeststreakdays', { bestStreakDays: summary.bestStreakDays }) + " "}{summary.bestStreakDays === 1 ? 'day' : 'days'}
          </span>
        </div>
      </div>

      {/* 5. Total Study Time */}
      <div className="analytics-kpi-card">
        <div className="analytics-kpi-card__header">
          <span className="analytics-kpi-card__label">{t('analyticsOverviewCards.totalPracticeTime')}</span>
          <div className="analytics-kpi-card__icon-wrap analytics-kpi-card__icon-wrap--neutral">
            <ClockIcon size={18} />
          </div>
        </div>
        <div className="analytics-kpi-card__value-row">
          <span className="analytics-kpi-card__value">
            {summary.formattedStudyTime}
          </span>
          <span className="analytics-kpi-card__subtext">{t('analyticsOverviewCards.activeRetentionFocus')}</span>
        </div>
      </div>
    </div>
  );
}

