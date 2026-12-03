import { useI18n } from '../../i18n/useI18n.ts';
import type { UserProfile, StreakInfo, DashboardMetricSummary } from '../../types/dashboard.ts';
import { FlameIcon, ZapIcon, TrophyIcon, TargetIcon } from '../common/Icons.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import { Badge } from '../common/Badge.tsx';

interface MetricCardsProps {
  user: UserProfile;
  streak: StreakInfo;
  metrics: DashboardMetricSummary;
}

export function MetricCards({ user, streak, metrics }: MetricCardsProps) {
  const { t, language } = useI18n();
  const xpPercent = Math.round((user.currentXp / user.nextLevelXp) * 100);

  return (
    <section className="metric-grid" aria-label={t('metricCards.keyPerformanceIndicators')}>
      {/* 1. Current Streak Card */}
      <article className="metric-card metric-card--streak">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--flame">
            <FlameIcon size={22} />
          </div>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">{t('metricCards.currentStreak')}</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value">{new Intl.NumberFormat(language).format(streak.currentDays)}</span>
            <span className="metric-card__unit">{t('metricCards.days')}</span>
          </div>

          <div className="streak-days-track" aria-label={t('metricCards.weeklyStreakDays')}>
            {streak.daysActiveThisWeek.map((item) => (
              <div
                key={item.day}
                className={`streak-day-dot ${item.active ? 'streak-day-dot--active' : ''} ${item.isToday ? 'streak-day-dot--today' : ''}`}
                title={t(item.active ? "metricCards.dayCompleted" : "metricCards.dayPending", { day: item.day }) + (item.isToday ? " " + t('metricCards.dayToday') : "")}
              >
                <span className="streak-day-dot__letter">{item.day[0]}</span>
              </div>
            ))}
          </div>

          <div className="metric-card__footer">
            <span>{t('metricCards.personalBest') + " "}<strong>{t('metricCards.bestdaysDays', { bestDays: streak.bestDays })}</strong></span>
          </div>
        </div>
      </article>

      {/* 2. XP & Level Card */}
      <article className="metric-card metric-card--xp">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--zap">
            <ZapIcon size={22} />
          </div>
          <Badge variant="violet" size="sm">{t('metricCards.weeklyxpXpThisWeek', { weeklyXp: user.weeklyXp })}</Badge>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">{t('metricCards.levelLevelProgression', { level: user.level })}</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value">{user.currentXp.toLocaleString(language)}</span>
            <span className="metric-card__sub-value">/ {user.nextLevelXp.toLocaleString(language)} XP</span>
          </div>

          <ProgressBar
            value={xpPercent}
            variant="gradient"
            height={8}
            className="metric-card__progress"
          />

          <div className="metric-card__footer">
            <span>{t('metricCards.tier') + " "}<strong>{user.title}</strong></span>
            <span className="text-violet">{t('metricCards.valueXpToLvlValue1', { value: user.nextLevelXp - user.currentXp, value1: user.level + 1 })}</span>
          </div>
        </div>
      </article>

      {/* 3. Retention Rate Card */}
      <article className="metric-card metric-card--retention">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--target">
            <TargetIcon size={22} />
          </div>
          <Badge variant="emerald" size="sm">
            {metrics.retentionDelta}
          </Badge>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">{t('metricCards.averageRetention')}</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value">{t('metricCards.retentionrate', { retentionRate: metrics.retentionRate })}</span>
            <span className="metric-card__unit">{t('metricCards.retrieval')}</span>
          </div>

          <ProgressBar
            value={metrics.retentionRate}
            variant="emerald"
            height={8}
            className="metric-card__progress"
          />

          <div className="metric-card__footer">
            <span>{t('metricCards.reviewedToday') + " "}<strong>{t('metricCards.cardsreviewedtodayCards', { cardsReviewedToday: metrics.cardsReviewedToday })}</strong></span>
          </div>
        </div>
      </article>

      {/* 4. Global Standing Card */}
      <article className="metric-card metric-card--rank">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--trophy">
            <TrophyIcon size={22} />
          </div>
          <span className="metric-card__pill">{t('metricCards.season1')}</span>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">{t('metricCards.globalStanding')}</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value text-gradient">{user.globalRank}</span>
          </div>

          <div className="metric-card__stat-line">
            <span>{t('metricCards.focusedStudyTime')}</span>
            <strong>{t('metricCards.totalstudyhoursHrs', { totalStudyHours: metrics.totalStudyHours })}</strong>
          </div>

          <div className="metric-card__footer">
            <span>{t('metricCards.masteryTier')}</span>
            <span className="metric-card__link">
              {user.title}
            </span>
          </div>
        </div>
      </article>
    </section>
  );
}

