import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { CalendarCheckIcon, FlameIcon } from '../common/Icons.tsx';

interface ActivityCalendarCardProps {
  summary: OverallAnalyticsSummary;
}

export function ActivityCalendarCard({ summary }: ActivityCalendarCardProps) {
  const activeDaysCount = summary.daysActiveThisWeek.filter((d) => d.isActive).length;

  return (
    <Card
      title="Weekly Study Activity"
      subtitle="Calendar tracking of actual completed recall sessions this week"
      icon={<CalendarCheckIcon size={20} />}
      headerAction={
        <Badge variant={summary.currentStreakDays > 0 ? 'amber' : 'neutral'} icon={<FlameIcon size={12} />}>
          {summary.currentStreakDays} Day Streak Active
        </Badge>
      }
      variant="default"
      className="activity-calendar-card"
    >
      <div className="activity-calendar-content">
        {/* 7-Day Strip */}
        <div className="activity-calendar-days-strip" role="group" aria-label="7-Day Activity Calendar">
          {summary.daysActiveThisWeek.map((day) => (
            <div
              key={day.dateStr}
              className={`activity-calendar-day-col ${
                day.isActive ? 'activity-calendar-day-col--active' : ''
              } ${day.isToday ? 'activity-calendar-day-col--today' : ''}`}
            >
              <span className="activity-calendar-day-name">{day.dayName}</span>
              <div className="activity-calendar-dot-wrap">
                <div
                  className={`activity-calendar-dot ${
                    day.isActive ? 'activity-calendar-dot--active' : 'activity-calendar-dot--idle'
                  }`}
                  title={`${day.dateStr}: ${day.sessionsCount} sessions, ${day.cardsCount} cards`}
                />
              </div>
              <div className="activity-calendar-day-stats">
                {day.isActive ? (
                  <>
                    <span className="activity-calendar-day-cards">{day.cardsCount}c</span>
                    <span className="activity-calendar-day-mins">{day.minutesSpent}m</span>
                  </>
                ) : (
                  <span className="activity-calendar-day-idle">—</span>
                )}
              </div>
              {day.isToday && <span className="activity-calendar-today-badge">Today</span>}
            </div>
          ))}
        </div>

        {/* Weekly Summary Strip */}
        <div className="activity-calendar-footer">
          <div className="activity-calendar-footer__stat">
            <span className="text-muted-label">Active Days</span>
            <span className="activity-calendar-footer__val">{activeDaysCount} of 7 days</span>
          </div>

          <div className="activity-calendar-footer__stat">
            <span className="text-muted-label">Weekly Cards Reviewed</span>
            <span className="activity-calendar-footer__val">{summary.weeklyCardsCount} concepts</span>
          </div>

          <div className="activity-calendar-footer__stat">
            <span className="text-muted-label">Weekly Sessions</span>
            <span className="activity-calendar-footer__val">{summary.weeklySessionsCount} sprints</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
