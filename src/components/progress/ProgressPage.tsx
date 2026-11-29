import { useState, useMemo } from 'react';
import type { NavTabId } from '../layout/Sidebar.tsx';
import type { ExamItem } from '../../types/exam.ts';
import { loadSessionHistory, clearAnalyticsHistory } from '../../services/analyticsStorage.ts';
import { clearSrsRecords } from '../../services/srsStorage.ts';
import { computeOverallAnalytics } from '../../services/analyticsCalculator.ts';
import { getSrsQueueSummary } from '../../services/srsScheduler.ts';
import type { SrsDeckOptions } from '../../types/srs.ts';
import { AnalyticsOverviewCards } from './AnalyticsOverviewCards.tsx';
import { MasteryTierCard } from './MasteryTierCard.tsx';
import { ActivityCalendarCard } from './ActivityCalendarCard.tsx';
import { PerformanceTrendCard } from './PerformanceTrendCard.tsx';
import { ExamMasteryTable } from './ExamMasteryTable.tsx';
import { RealWeakTopicsCard } from './RealWeakTopicsCard.tsx';
import { SessionHistoryTable } from './SessionHistoryTable.tsx';
import { SmartReviewCard } from '../srs/SmartReviewCard.tsx';
import { UpcomingScheduleView } from '../srs/UpcomingScheduleView.tsx';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { ConfirmModal } from '../common/ConfirmModal.tsx';
import {
  BarChartIcon,
  GamesIcon,
  BookOpenIcon,
  AlertTriangleIcon,
  HistoryIcon,
  RotateCcwIcon,
  ArrowRightIcon,
  ClockIcon,
} from '../common/Icons.tsx';

interface ProgressPageProps {
  exams: ExamItem[];
  onSelectTab: (tab: NavTabId) => void;
  onPracticeTopic: (examId: string, topicId: string) => void;
  onStartSrsReview?: (options: SrsDeckOptions) => void;
}

type SubTabId = 'overview' | 'spaced-review' | 'exams' | 'weak-topics' | 'history';

export function ProgressPage({
  exams,
  onSelectTab,
  onPracticeTopic,
  onStartSrsReview,
}: ProgressPageProps) {
  const [subTab, setSubTab] = useState<SubTabId>('overview');
  const [sessionHistoryResult, setSessionHistoryResult] = useState(() => loadSessionHistory());
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const sessions = sessionHistoryResult.sessions;

  // Compute analytics dynamically from real sessions and current stored exams
  const summary = useMemo(() => {
    return computeOverallAnalytics(sessions, exams);
  }, [sessions, exams]);

  // Derive live spaced repetition schedule and due queue
  const srsSummary = getSrsQueueSummary();

  const isZeroState = sessions.length === 0;

  const handleClearHistory = () => {
    clearAnalyticsHistory();
    clearSrsRecords();
    setSessionHistoryResult(loadSessionHistory());
    setIsResetConfirmOpen(false);
  };

  const handleStartReview = (
    filterType: 'all_due' | 'overdue_only' | 'exam_due',
    examId?: string
  ) => {
    if (onStartSrsReview) {
      onStartSrsReview({ filterType, examId });
    } else {
      onSelectTab('games');
    }
  };

  return (
    <div className="progress-page-layout">
      {/* Header & Meta */}
      <div className="progress-page-header">
        <div className="progress-page-header__meta">
          <Badge variant="violet" icon={<BarChartIcon size={14} />}>
            Milestone 4 Active
          </Badge>
          <h1 className="progress-page-header__title">Progress & Mastery Analytics</h1>
          <p className="progress-page-header__subtitle">
            Authentic, session-derived retention metrics. Tracks 3-tier concept consolidation, calendar study streaks, and real memory friction points.
          </p>
        </div>

        {sessions.length > 0 && (
          <div className="progress-page-header__actions">
            <button
              type="button"
              className="btn btn--outline btn--sm text-rose"
              onClick={() => setIsResetConfirmOpen(true)}
            >
              <RotateCcwIcon size={14} />
              <span>Reset Analytics Data</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="progress-subtabs" role="tablist" aria-label="Analytics Sections">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'overview'}
          className={`progress-subtab-btn ${subTab === 'overview' ? 'progress-subtab-btn--active' : ''}`}
          onClick={() => setSubTab('overview')}
        >
          <BarChartIcon size={16} />
          <span>Overview</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'spaced-review'}
          className={`progress-subtab-btn ${subTab === 'spaced-review' ? 'progress-subtab-btn--active' : ''}`}
          onClick={() => setSubTab('spaced-review')}
        >
          <ClockIcon size={16} />
          <span>Spaced Review ({srsSummary.dueTodayCount + srsSummary.overdueCount} due)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'exams'}
          className={`progress-subtab-btn ${subTab === 'exams' ? 'progress-subtab-btn--active' : ''}`}
          onClick={() => setSubTab('exams')}
        >
          <BookOpenIcon size={16} />
          <span>Exam Breakdown ({exams.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'weak-topics'}
          className={`progress-subtab-btn ${subTab === 'weak-topics' ? 'progress-subtab-btn--active' : ''}`}
          onClick={() => setSubTab('weak-topics')}
        >
          <AlertTriangleIcon size={16} />
          <span>Weak Topics ({summary.weakTopics.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'history'}
          className={`progress-subtab-btn ${subTab === 'history' ? 'progress-subtab-btn--active' : ''}`}
          onClick={() => setSubTab('history')}
        >
          <HistoryIcon size={16} />
          <span>Session Log ({sessions.length})</span>
        </button>
      </div>

      {/* Zero State Alert Banner if no recall sessions have been completed yet */}
      {isZeroState && (
        <Card variant="accent-border" className="progress-zero-card">
          <div className="progress-zero-card__inner">
            <div className="progress-zero-card__icon-wrap">
              <GamesIcon size={32} />
            </div>
            <div className="progress-zero-card__text">
              <h3>No Recall Sessions Recorded Yet</h3>
              <p>
                Recall Quest calculates mastery strictly from authentic recall attempts in the Arena.
                No fake statistics or artificial numbers are displayed. Launch your first Code Recall or Voice Recall session to unlock real-time analytics!
              </p>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--lg progress-zero-card__cta"
              onClick={() => onSelectTab('games')}
            >
              <GamesIcon size={18} />
              <span>Launch First Recall Session</span>
              <ArrowRightIcon size={16} />
            </button>
          </div>
        </Card>
      )}

      {/* Overview Tab Content */}
      {subTab === 'overview' && (
        <div className="progress-tab-pane">
          {/* Spaced Review Quick Card */}
          <SmartReviewCard
            summary={srsSummary}
            onStartReview={handleStartReview}
          />

          {/* KPI Cards */}
          <AnalyticsOverviewCards summary={summary} />

          {/* 2-Column Grid: Mastery Architecture & Weekly Activity */}
          <div className="progress-overview-grid">
            <div className="progress-overview-col progress-overview-col--main">
              <MasteryTierCard summary={summary} />
              <PerformanceTrendCard summary={summary} />
            </div>

            <div className="progress-overview-col progress-overview-col--side">
              <ActivityCalendarCard summary={summary} />
              <RealWeakTopicsCard
                weakTopics={summary.weakTopics.slice(0, 3)}
                onPracticeTopic={onPracticeTopic}
              />
            </div>
          </div>
        </div>
      )}

      {/* Spaced Review Tab Content */}
      {subTab === 'spaced-review' && (
        <div className="progress-tab-pane">
          <SmartReviewCard
            summary={srsSummary}
            onStartReview={handleStartReview}
          />

          <UpcomingScheduleView
            records={srsSummary.allCards}
            onReviewConcept={onPracticeTopic}
          />
        </div>
      )}

      {/* Exam Breakdown Tab Content */}
      {subTab === 'exams' && (
        <div className="progress-tab-pane">
          <ExamMasteryTable
            examSummaries={summary.examSummaries}
            onPracticeTopic={onPracticeTopic}
          />
        </div>
      )}

      {/* Weak Topics Tab Content */}
      {subTab === 'weak-topics' && (
        <div className="progress-tab-pane">
          <RealWeakTopicsCard
            weakTopics={summary.weakTopics}
            onPracticeTopic={onPracticeTopic}
          />
        </div>
      )}

      {/* History Log Tab Content */}
      {subTab === 'history' && (
        <div className="progress-tab-pane">
          <SessionHistoryTable sessions={sessions} />
        </div>
      )}

      {/* Reset Confirmation Modal */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="Reset Analytics Data"
        description="Are you sure you want to clear your local completed recall session history? This will reset all mastery records, streaks, and analytics back to zero. Your exam and syllabus data will NOT be affected."
        confirmLabel="Reset All Analytics"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleClearHistory}
        onClose={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
