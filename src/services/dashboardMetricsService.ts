import type { DashboardData, RecentActivityItem, WeakTopic } from '../types/dashboard.ts';
import type { ExamItem } from '../types/exam.ts';
import type { SrsQueueSummary } from '../types/srs.ts';
import type { UserAuthProfile } from '../types/auth.ts';
import type { StudentProfile } from '../types/onboarding.ts';
import { loadSessionHistory } from './analyticsStorage.ts';
import { computeOverallAnalytics } from './analyticsCalculator.ts';
import { getTodayLocalDateString } from '../utils/dateUtils.ts';

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

function getLevelTitle(level: number, isGuest?: boolean): string {
  if (isGuest) return 'Guest Scholar';
  if (level >= 10) return 'Cognitive Vanguard';
  if (level >= 5) return 'Recall Specialist';
  if (level >= 2) return 'Active Apprentice';
  return 'Novice Scholar';
}

/**
 * Derives live dashboard metrics, progression, streak, weak topics, and recent
 * activity exclusively from real stored user data (no prototype/mock records).
 */
export function buildLiveDashboardData(
  exams: ExamItem[],
  srsSummary: SrsQueueSummary,
  authUser: UserAuthProfile | null,
  studentProfile: StudentProfile | null
): DashboardData {
  const { sessions } = loadSessionHistory();
  const analytics = computeOverallAnalytics(sessions, exams);

  // XP & Level derived deterministically from real completed sessions/cards
  // 10 XP per reviewed card + 25 XP completion bonus per session
  const totalXp = sessions.reduce(
    (acc, s) => acc + s.correctCount * 15 + (s.totalCards - s.correctCount) * 5 + 25,
    0
  );
  const xpPerLevel = 500;
  const level = Math.floor(totalXp / xpPerLevel) + 1;
  const currentXp = totalXp % xpPerLevel;
  const nextLevelXp = xpPerLevel;

  const oneWeekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyXp = sessions
    .filter((s) => new Date(s.endedAt).getTime() >= oneWeekAgoMs)
    .reduce((acc, s) => acc + s.correctCount * 15 + (s.totalCards - s.correctCount) * 5 + 25, 0);

  const todayStr = getTodayLocalDateString();
  const todayDayEntry = analytics.daysActiveThisWeek.find((d) => d.dateStr === todayStr);
  const cardsReviewedToday = todayDayEntry?.cardsCount ?? 0;

  const displayName =
    studentProfile?.displayName?.trim() ||
    authUser?.fullName?.trim() ||
    'Scholar';

  const handle = authUser?.email
    ? `@${authUser.email.split('@')[0]}`
    : authUser?.isGuest
    ? '@guest'
    : '@scholar';

  const multiplierValue =
    analytics.currentStreakDays >= 7
      ? '1.4x Active'
      : analytics.currentStreakDays >= 3
      ? '1.2x Active'
      : '1.0x Base';

  const weakTopics: WeakTopic[] = analytics.weakTopics.slice(0, 4).map((w) => ({
    id: w.id,
    subject: w.subject,
    title: w.topicTitle,
    masteryPercentage: Math.round(w.accuracyPercentage),
    urgency: w.urgency,
    lastReviewed: formatRelativeTime(w.lastReviewedAt),
    missedCardCount: w.missedAttemptCount,
  }));

  const recentActivity: RecentActivityItem[] = [...sessions]
    .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())
    .slice(0, 5)
    .map((s) => ({
      id: s.sessionId,
      type: s.mode === 'voice' ? 'recall_session' : 'game',
      title: `${s.mode === 'voice' ? 'Voice Recall' : 'Code/Type Sprint'} • ${s.examTitle}`,
      details: `${s.totalCards} cards reviewed • ${Math.round(s.accuracyPercentage)}% retrieval score`,
      xpEarned: s.correctCount * 15 + (s.totalCards - s.correctCount) * 5 + 25,
      timeAgo: formatRelativeTime(s.endedAt),
      accuracy: Math.round(s.accuracyPercentage),
    }));

  const totalDue = srsSummary.dueTodayCount + srsSummary.overdueCount;
  const totalStudyHours =
    analytics.totalStudySeconds > 0
      ? Number((analytics.totalStudySeconds / 3600).toFixed(1))
      : 0;

  return {
    user: {
      name: displayName,
      handle,
      avatarUrl: authUser?.avatarUrl,
      level,
      title: getLevelTitle(level, authUser?.isGuest),
      currentXp,
      nextLevelXp,
      weeklyXp,
      globalRank: authUser?.isGuest
        ? 'Offline Guest'
        : sessions.length > 0
        ? `Lvl ${level}`
        : 'New Scholar',
    },
    streak: {
      currentDays: analytics.currentStreakDays,
      bestDays: analytics.bestStreakDays,
      xpMultiplier: multiplierValue,
      daysActiveThisWeek: analytics.daysActiveThisWeek.map((d) => ({
        day: d.dayName,
        active: d.isActive,
        isToday: d.isToday,
      })),
    },
    recallQueue: {
      totalCardsDue: totalDue,
      estimatedMinutes: totalDue > 0 ? Math.max(1, Math.round((totalDue * 20) / 60)) : 0,
      accuracyTarget: 90,
      decks: srsSummary.examBreakdown.map((e) => ({
        id: e.examId,
        name: `${e.subject} • ${e.examTitle}`,
        dueCount: e.dueCount + e.overdueCount,
        color: e.overdueCount > 0 ? '#f43f5e' : '#8b5cf6',
      })),
    },
    metrics: {
      totalStudyHours,
      retentionRate: Math.round(analytics.overallAccuracyPercentage),
      retentionDelta:
        sessions.length > 0 ? analytics.accuracyDelta : 'No sessions yet',
      cardsReviewedToday,
    },
    weakTopics,
    recentActivity,
  };
}
