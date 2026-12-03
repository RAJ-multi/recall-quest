import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useMemo } from 'react';
import type { ConceptScheduleRecord } from '../../types/srs.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import {
  CalendarCheckIcon,
  SearchIcon,
  AlertTriangleIcon,
  ClockIcon,
  CheckCircleIcon,
  ZapIcon,
} from '../common/Icons.tsx';
import { formatExamDate, getTodayLocalDateString } from '../../utils/dateUtils.ts';
import { calculateLocalDayDiff } from '../../services/srsScheduler.ts';

interface UpcomingScheduleViewProps {
  records: ConceptScheduleRecord[];
  onReviewConcept?: (examId: string, topicId: string) => void;
}

type StatusFilter = 'all' | 'overdue' | 'due_today' | 'upcoming';

export function UpcomingScheduleView({ records, onReviewConcept }: UpcomingScheduleViewProps) {
  const { t, language } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const todayStr = useMemo(() => getTodayLocalDateString(), []);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      // Search text filter
      if (searchQuery.trim().length > 0) {
        const query = searchQuery.toLowerCase();
        const matchesTerm = r.term.toLowerCase().includes(query);
        const matchesTopic = r.topicTitle.toLowerCase().includes(query);
        const matchesSubject = r.subject.toLowerCase().includes(query);
        if (!matchesTerm && !matchesTopic && !matchesSubject) return false;
      }

      // Status filter
      if (statusFilter === 'overdue') {
        return r.nextReviewDate < todayStr;
      }
      if (statusFilter === 'due_today') {
        return r.nextReviewDate === todayStr;
      }
      if (statusFilter === 'upcoming') {
        return r.nextReviewDate > todayStr;
      }

      return true;
    });
  }, [records, searchQuery, statusFilter, todayStr]);

  if (records.length === 0) {
    return (
      <Card
        title={t('upcomingScheduleView.spacedRepetitionSchedule')}
        subtitle={t('upcomingScheduleView.individualConceptReviewTimeline')}
        icon={<CalendarCheckIcon size={20} />}
        variant="default"
      >
        <div className="analytics-empty-inline">
          <p>{t('upcomingScheduleView.noConceptsCurrentlyTrackedInSpaced')}</p>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title={t('upcomingScheduleView.spacedRepetitionSchedule')}
      subtitle={t('upcomingScheduleView.transparentSm2IntervalsAndUpcoming')}
      icon={<CalendarCheckIcon size={20} />}
      headerAction={
        <div className="srs-schedule-filter-group">
          <div className="srs-schedule-search-wrap">
            <SearchIcon size={14} />
            <input
              type="text"
              placeholder={t('upcomingScheduleView.searchConceptsOrSubjects')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="srs-schedule-search-input"
            />
          </div>
        </div>
      }
      variant="default"
      className="srs-schedule-card"
    >
      <div className="srs-schedule-content">
        {/* Filter Pills */}
        <div className="srs-schedule-pills">
          <button
            type="button"
            className={`session-filter-pill ${statusFilter === 'all' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >{t('upcomingScheduleView.allTrackedLength', { length: records.length })}</button>
          <button
            type="button"
            className={`session-filter-pill ${statusFilter === 'overdue' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setStatusFilter('overdue')}
          >{t('upcomingScheduleView.overdue')}</button>
          <button
            type="button"
            className={`session-filter-pill ${statusFilter === 'due_today' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setStatusFilter('due_today')}
          >{t('upcomingScheduleView.dueToday')}</button>
          <button
            type="button"
            className={`session-filter-pill ${statusFilter === 'upcoming' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setStatusFilter('upcoming')}
          >{t('upcomingScheduleView.futureReviews')}</button>
        </div>

        {/* Schedule Table */}
        <div className="srs-schedule-table-wrap">
          <div className="srs-schedule-table-header">
            <span>{t('upcomingScheduleView.targetConcept')}</span>
            <span>{t('upcomingScheduleView.courseTopic')}</span>
            <span>{t('upcomingScheduleView.intervalEase')}</span>
            <span>{t('upcomingScheduleView.nextReview')}</span>
            <span>{t('upcomingScheduleView.action')}</span>
          </div>

          <div className="srs-schedule-table-body">
            {filteredRecords.map((r) => {
              const dayDiff = calculateLocalDayDiff(r.nextReviewDate, todayStr);
              const isOverdue = dayDiff < 0;
              const isToday = dayDiff === 0;

              let statusBadge = (
                <Badge variant="neutral" size="sm">{t('upcomingScheduleView.inDaydiffDays', { dayDiff })}</Badge>
              );

              if (isOverdue) {
                statusBadge = (
                  <Badge variant="rose" size="sm" icon={<AlertTriangleIcon size={10} />}>{t('upcomingScheduleView.overdueByValueD', { value: Math.abs(dayDiff) })}</Badge>
                );
              } else if (isToday) {
                statusBadge = (
                  <Badge variant="amber" size="sm" icon={<ClockIcon size={10} />}>{t('upcomingScheduleView.dueToday')}</Badge>
                );
              }

              return (
                <div key={r.conceptKey} className="srs-schedule-row">
                  <div className="srs-schedule-term-col">
                    <span className="srs-schedule-term font-semibold">{r.term}</span>
                    <div className="srs-schedule-state-tag">
                      {r.state === 'review' && (
                        <span className="srs-state-chip srs-state-chip--review">
                          <CheckCircleIcon size={10} />{" " + t('upcomingScheduleView.reviewRepetitionnumberReps', { repetitionNumber: r.repetitionNumber })}</span>
                      )}
                      {r.state === 'learning' && (
                        <span className="srs-state-chip srs-state-chip--learning">
                          <ZapIcon size={10} />{" " + t('upcomingScheduleView.learning')}</span>
                      )}
                      {r.state === 'relearning' && (
                        <span className="srs-state-chip srs-state-chip--relearning">
                          <AlertTriangleIcon size={10} />{" " + t('upcomingScheduleView.relearningLapsecountLapses', { lapseCount: r.lapseCount })}</span>
                      )}
                    </div>
                  </div>

                  <div className="srs-schedule-course-col">
                    <span className="srs-schedule-subj">{r.subject}</span>
                    <span className="srs-schedule-topic text-muted-tiny">{r.topicTitle}</span>
                  </div>

                  <div className="srs-schedule-metrics-col">
                    <span className="srs-schedule-interval">
                      {new Intl.NumberFormat(language, { style: 'unit', unit: 'day' }).format(r.intervalDays)}
                    </span>
                    <span className="srs-schedule-ease text-muted-tiny">{t('upcomingScheduleView.easeValueX', { value: new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(r.easeFactor) })}</span>
                  </div>

                  <div className="srs-schedule-date-col">
                    {statusBadge}
                    <span className="srs-schedule-date-str text-muted-tiny">{formatExamDate(r.nextReviewDate, language)}</span>
                  </div>

                  <div className="srs-schedule-action-col">
                    {onReviewConcept && (
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        onClick={() => onReviewConcept(r.examId, r.topicId)}
                      >{t('upcomingScheduleView.review')}</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}
