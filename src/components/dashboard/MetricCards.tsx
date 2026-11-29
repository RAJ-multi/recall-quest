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
  const xpPercent = Math.round((user.currentXp / user.nextLevelXp) * 100);

  return (
    <section className="metric-grid" aria-label="Key Performance Indicators">
      {/* 1. Current Streak Card */}
      <article className="metric-card metric-card--streak">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--flame">
            <FlameIcon size={22} />
          </div>
          <Badge variant="amber" size="sm">
            {streak.xpMultiplier}
          </Badge>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">Current Streak</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value">{streak.currentDays}</span>
            <span className="metric-card__unit">Days</span>
          </div>

          <div className="streak-days-track" aria-label="Weekly streak days">
            {streak.daysActiveThisWeek.map((item) => (
              <div
                key={item.day}
                className={`streak-day-dot ${item.active ? 'streak-day-dot--active' : ''} ${item.isToday ? 'streak-day-dot--today' : ''}`}
                title={`${item.day}: ${item.active ? 'Completed' : 'Pending'}${item.isToday ? ' (Today)' : ''}`}
              >
                <span className="streak-day-dot__letter">{item.day[0]}</span>
              </div>
            ))}
          </div>

          <div className="metric-card__footer">
            <span>Personal Best: <strong>{streak.bestDays} days</strong></span>
          </div>
        </div>
      </article>

      {/* 2. XP & Level Card */}
      <article className="metric-card metric-card--xp">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--zap">
            <ZapIcon size={22} />
          </div>
          <Badge variant="violet" size="sm">
            +{user.weeklyXp} XP This Week
          </Badge>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">Level {user.level} Progression</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value">{user.currentXp.toLocaleString()}</span>
            <span className="metric-card__sub-value">/ {user.nextLevelXp.toLocaleString()} XP</span>
          </div>

          <ProgressBar
            value={xpPercent}
            variant="gradient"
            height={8}
            className="metric-card__progress"
          />

          <div className="metric-card__footer">
            <span>Tier: <strong>{user.title}</strong></span>
            <span className="text-violet">{user.nextLevelXp - user.currentXp} XP to Lvl {user.level + 1}</span>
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
          <span className="metric-card__label">Average Retention</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value">{metrics.retentionRate}%</span>
            <span className="metric-card__unit">Retrieval</span>
          </div>

          <ProgressBar
            value={metrics.retentionRate}
            variant="emerald"
            height={8}
            className="metric-card__progress"
          />

          <div className="metric-card__footer">
            <span>Reviewed today: <strong>{metrics.cardsReviewedToday} cards</strong></span>
          </div>
        </div>
      </article>

      {/* 4. Global Standing Card */}
      <article className="metric-card metric-card--rank">
        <div className="metric-card__header">
          <div className="metric-card__icon metric-card__icon--trophy">
            <TrophyIcon size={22} />
          </div>
          <span className="metric-card__pill">Season 1</span>
        </div>

        <div className="metric-card__body">
          <span className="metric-card__label">Global Standing</span>
          <div className="metric-card__value-group">
            <span className="metric-card__value text-gradient">{user.globalRank}</span>
          </div>

          <div className="metric-card__stat-line">
            <span>Focused Study Time</span>
            <strong>{metrics.totalStudyHours} hrs</strong>
          </div>

          <div className="metric-card__footer">
            <span>Mastery Tier</span>
            <span className="metric-card__link">
              {user.title}
            </span>
          </div>
        </div>
      </article>
    </section>
  );
}

