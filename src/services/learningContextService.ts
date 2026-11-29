import type { ExamItem } from '../types/exam.ts';
import type { SrsQueueSummary } from '../types/srs.ts';
import type { AppSettings } from '../types/settings.ts';
import { loadSessionHistory } from './analyticsStorage.ts';
import { computeOverallAnalytics } from './analyticsCalculator.ts';
import { calculateCountdown } from './examStorage.ts';
import { getStudentProfile } from './onboardingStorage.ts';

export interface StudentLearningContext {
  studentName: string;
  studentLevel: number;
  streakDays: number;

  // Exams
  totalExams: number;
  activeExams: {
    id: string;
    title: string;
    subject: string;
    examDate: string;
    countdownLabel: string;
    isUrgent: boolean;
    topicsCount: number;
    completedTopicsCount: number;
  }[];
  mostUrgentExam?: {
    id: string;
    title: string;
    subject: string;
    countdownLabel: string;
  };

  // Spaced Repetition Queue
  srs: {
    dueTodayCount: number;
    overdueCount: number;
    upcomingCount: number;
    totalTrackedConcepts: number;
    hasOverdue: boolean;
    overdueTerms: string[];
    courseBreakdown: {
      examTitle: string;
      dueTotal: number;
    }[];
  };

  // Analytics & Mastery
  analytics: {
    totalSessions: number;
    overallAccuracy: number;
    weakTopics: {
      examTitle: string;
      topicTitle: string;
      accuracy: number;
      reason: string;
    }[];
    masteredConceptsCount: number;
    developingConceptsCount: number;
    inReviewConceptsCount: number;
  };

  // Preferences
  settings: {
    preferredMode: 'code' | 'voice';
    dailyGoalMinutes: number;
    sprintDurationMinutes: number;
    soundEnabled: boolean;
  };
}

/**
 * Aggregates all live student learning data into a coherent, read-only snapshot.
 */
export function compileStudentLearningContext(
  exams: ExamItem[],
  srsSummary: SrsQueueSummary,
  settings: AppSettings
): StudentLearningContext {
  // Read analytics sessions
  const { sessions } = loadSessionHistory();
  const analyticsSummary = computeOverallAnalytics(sessions, exams);

  // Map active exams with countdowns
  const activeExams = exams.map((exam) => {
    const countdown = calculateCountdown(exam.examDate, exam.examTime);
    const completedTopics = exam.topics.filter((t) => t.completed).length;
    return {
      id: exam.id,
      title: exam.title,
      subject: exam.subject,
      examDate: exam.examDate,
      countdownLabel: countdown.label,
      isUrgent: countdown.urgency === 'urgent' || countdown.urgency === 'warning',
      topicsCount: exam.topics.length,
      completedTopicsCount: completedTopics,
    };
  });

  const mostUrgent = activeExams.find((e) => e.isUrgent) ?? activeExams[0];

  // Extract overdue terms (limit to top 5)
  const overdueTerms = srsSummary.overdueCards.slice(0, 5).map((c) => c.term);

  // Course breakdown
  const courseBreakdown = srsSummary.examBreakdown.map((e) => ({
    examTitle: e.examTitle,
    dueTotal: e.dueCount + e.overdueCount,
  }));

  // Map weak topics (limit to top 4)
  const weakTopics = analyticsSummary.weakTopics.slice(0, 4).map((w) => ({
    examTitle: w.examTitle,
    topicTitle: w.topicTitle,
    accuracy: Math.round(w.accuracyPercentage),
    reason: w.failureReason,
  }));

  const studentProfile = getStudentProfile();

  return {
    studentName: studentProfile?.displayName || 'Scholar',
    studentLevel: 4,
    streakDays: analyticsSummary.currentStreakDays,
    totalExams: exams.length,
    activeExams,
    mostUrgentExam: mostUrgent
      ? {
          id: mostUrgent.id,
          title: mostUrgent.title,
          subject: mostUrgent.subject,
          countdownLabel: mostUrgent.countdownLabel,
        }
      : undefined,
    srs: {
      dueTodayCount: srsSummary.dueTodayCount,
      overdueCount: srsSummary.overdueCount,
      upcomingCount: srsSummary.upcomingCount,
      totalTrackedConcepts: srsSummary.totalTrackedConcepts,
      hasOverdue: srsSummary.overdueCount > 0,
      overdueTerms,
      courseBreakdown,
    },
    analytics: {
      totalSessions: analyticsSummary.totalCompletedSessions,
      overallAccuracy: Math.round(analyticsSummary.overallAccuracyPercentage),
      weakTopics,
      masteredConceptsCount: analyticsSummary.conceptsMasteredCount,
      developingConceptsCount: analyticsSummary.conceptsDevelopingCount,
      inReviewConceptsCount: analyticsSummary.conceptsInReviewCount,
    },
    settings: {
      preferredMode: settings.defaultGameMode,
      dailyGoalMinutes: settings.dailyGoalMinutes,
      sprintDurationMinutes: settings.defaultSprintDurationMinutes,
      soundEnabled: settings.soundEffectsEnabled,
    },
  };
}
