import { formatExamDate, parseLocalDate } from '../../utils/dateUtils.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { CalendarCheckIcon, FlameIcon } from '../common/Icons.tsx';

interface ActivityCalendarCardProps {
  summary: OverallAnalyticsSummary;
}

export function ActivityCalendarCard({ summary }: ActivityCalendarCardProps) {
  const { t, language } = useI18n();
  const activeDaysCount = summary.daysActiveThisWeek.filter((d) => d.isActive).length;

  return (
    <Card
      title={t('activityCalendarCard.weeklyStudyActivity')}
      subtitle={t('activityCalendarCard.calendarTrackingOfActualCompletedRecall')}
      icon={<CalendarCheckIcon size={20} />}
      headerAction={
        <Badge variant={summary.currentStreakDays > 0 ? 'amber' : 'neutral'} icon={<FlameIcon size={12} />}>{t('activityCalendarCard.currentstreakdaysDayStreakActive', { currentStreakDays: summary.currentStreakDays })}</Badge>
      }
      variant="default"
      className="activity-calendar-card"
    >
      <div className="activity-calendar-content">
        {/* 7-Day Strip */}
        <div className="activity-calendar-days-strip" role="group" aria-label={t('activityCalendarCard.7DayActivityCalendar')}>
          {summary.daysActiveThisWeek.map((day) => (
            <div
              key={day.dateStr}
              className={`activity-calendar-day-col ${
                day.isActive ? 'activity-calendar-day-col--active' : ''
              } ${day.isToday ? 'activity-calendar-day-col--today' : ''}`}
            >
              <span className="activity-calendar-day-name">{parseLocalDate(day.dateStr)?.toLocaleDateString(language, { weekday: 'short' }) ?? day.dayName}</span>
              <div className="activity-calendar-dot-wrap">
                <div
                  className={`activity-calendar-dot ${
                    day.isActive ? 'activity-calendar-dot--active' : 'activity-calendar-dot--idle'
                  }`}
                  title={t('activityCalendarCard.datestrSessionscountSessionsCardscountCards', { dateStr: formatExamDate(day.dateStr, language), sessionsCount: day.sessionsCount, cardsCount: day.cardsCount })}
                />
              </div>
              <div className="activity-calendar-day-stats">
                {day.isActive ? (
                  <>
                    <span className="activity-calendar-day-cards">{t('activityCalendarCard.cardCountShort', { count: day.cardsCount })}</span>
                    <span className="activity-calendar-day-mins">{new Intl.NumberFormat(language, { style: 'unit', unit: 'minute', unitDisplay: 'narrow' }).format(day.minutesSpent)}</span>
                  </>
                ) : (
                  <span className="activity-calendar-day-idle">—</span>
                )}
              </div>
              {day.isToday && <span className="activity-calendar-today-badge">{t('activityCalendarCard.today')}</span>}
            </div>
          ))}
        </div>

        {/* Weekly Summary Strip */}
        <div className="activity-calendar-footer">
          <div className="activity-calendar-footer__stat">
            <span className="text-muted-label">{t('activityCalendarCard.activeDays')}</span>
            <span className="activity-calendar-footer__val">{t('activityCalendarCard.activedayscountOf7Days', { activeDaysCount })}</span>
          </div>

          <div className="activity-calendar-footer__stat">
            <span className="text-muted-label">{t('activityCalendarCard.weeklyCardsReviewed')}</span>
            <span className="activity-calendar-footer__val">{t('activityCalendarCard.weeklycardscountConcepts', { weeklyCardsCount: summary.weeklyCardsCount })}</span>
          </div>

          <div className="activity-calendar-footer__stat">
            <span className="text-muted-label">{t('activityCalendarCard.weeklySessions')}</span>
            <span className="activity-calendar-footer__val">{t('activityCalendarCard.weeklysessionscountSprints', { weeklySessionsCount: summary.weeklySessionsCount })}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
