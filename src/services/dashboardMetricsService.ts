import type { DashboardData, RecentActivityItem, WeakTopic } from '../types/dashboard.ts';
import type { ExamItem } from '../types/exam.ts';
import type { GameSessionSummary } from '../types/game.ts';
import type { SrsQueueSummary } from '../types/srs.ts';
import type { UserAuthProfile } from '../types/auth.ts';
import type { StudentProfile } from '../types/onboarding.ts';
import type { AchievementId } from '../types/profile.ts';
import { loadSessionHistory } from './analyticsStorage.ts';
import { computeOverallAnalytics } from './analyticsCalculator.ts';
import { getTodayLocalDateString } from '../utils/dateUtils.ts';
import type { TFunction } from 'i18next';
import type { Language } from '../i18n/languages.ts';
import { translateMessage } from '../i18n/translateMessage.ts';
import { parseLocalDate } from '../utils/dateUtils.ts';

function getSessionXp(session: GameSessionSummary): number {
  if (Number.isFinite(session.totalXp)) return session.totalXp;
  return session.attempts.reduce((sum, { evaluation }) => sum + (evaluation.xpAwarded || 0), 0);
}

function formatRelativeTime(isoDate: string, language: Language): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' });
  if (Number.isNaN(diffMs) || diffMs < 0) return format.format(0, 'second');
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return format.format(0, 'second');
  if (mins < 60) return format.format(-mins, 'minute');
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return format.format(-hrs, 'hour');
  return format.format(-Math.floor(hrs / 24), 'day');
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
  studentProfile: StudentProfile | null,
  t: TFunction,
  language: Language,
): DashboardData & { totalXp: number; earnedAchievements: AchievementId[] } {
  const { sessions } = loadSessionHistory();
  const analytics = computeOverallAnalytics(sessions, exams);

  const totalXp = sessions.reduce((sum, session) => sum + getSessionXp(session), 0);
  const xpPerLevel = 500;
  const level = Math.floor(totalXp / xpPerLevel) + 1;
  const currentXp = totalXp % xpPerLevel;
  const nextLevelXp = xpPerLevel;
  const earnedAchievements: AchievementId[] = [];
  if (sessions.length > 0) earnedAchievements.push('firstRecall');
  if (analytics.bestStreakDays >= 7) earnedAchievements.push('weekStreak');
  if (level >= 5) earnedAchievements.push('levelFive');

  const oneWeekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyXp = sessions
    .filter((s) => new Date(s.endedAt).getTime() >= oneWeekAgoMs)
    .reduce((sum, session) => sum + getSessionXp(session), 0);

  const todayStr = getTodayLocalDateString();
  const todayDayEntry = analytics.daysActiveThisWeek.find((d) => d.dateStr === todayStr);
  const cardsReviewedToday = todayDayEntry?.cardsCount ?? 0;

  const displayName =
    studentProfile?.displayName?.trim() ||
    (!authUser?.isGuest && authUser?.fullName?.trim()) ||
    translateMessage(t, authUser?.isGuest ? 'Guest Scholar' : 'Scholar');

  const handle = authUser?.email
    ? `@${authUser.email.split('@')[0]}`
    : authUser?.isGuest
    ? '@guest'
    : '@scholar';

  const weakTopics: WeakTopic[] = analytics.weakTopics.slice(0, 4).map((w) => ({
    id: w.id,
    subject: w.subject,
    title: w.topicTitle,
    masteryPercentage: Math.round(w.accuracyPercentage),
    urgency: w.urgency,
    lastReviewed: formatRelativeTime(w.lastReviewedAt, language),
    missedCardCount: w.missedAttemptCount,
  }));

  const recentActivity: RecentActivityItem[] = [...sessions]
    .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())
    .slice(0, 5)
    .map((s) => ({
      id: s.sessionId,
      type: s.mode === 'voice' ? 'recall_session' : 'game',
      title: t(s.mode === 'voice' ? 'dashboard.voiceSession' : 'dashboard.codeSession', { exam: s.examTitle }),
      details: t('dashboard.reviewedCards', {
        count: s.totalCards,
        accuracy: Math.round(s.accuracyPercentage),
      }),
      xpEarned: getSessionXp(s),
      timeAgo: formatRelativeTime(s.endedAt, language),
      accuracy: Math.round(s.accuracyPercentage),
    }));

  const totalDue = srsSummary.dueTodayCount + srsSummary.overdueCount;
  const totalStudyHours =
    analytics.totalStudySeconds > 0
      ? Number((analytics.totalStudySeconds / 3600).toFixed(1))
      : 0;

  return {
    totalXp,
    earnedAchievements,
    user: {
      name: displayName,
      handle,
      avatarUrl: authUser?.avatarUrl,
      level,
      title: translateMessage(t, getLevelTitle(level, authUser?.isGuest)),
      currentXp,
      nextLevelXp,
      weeklyXp,
      globalRank: authUser?.isGuest
        ? translateMessage(t, 'Offline Guest')
        : sessions.length > 0
        ? t('dashboard.level', { level })
        : translateMessage(t, 'New Scholar'),
    },
    streak: {
      currentDays: analytics.currentStreakDays,
      bestDays: analytics.bestStreakDays,
      daysActiveThisWeek: analytics.daysActiveThisWeek.map((d) => ({
        day: parseLocalDate(d.dateStr)?.toLocaleDateString(language, { weekday: 'short' }) ?? d.dayName,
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
        translateMessage(t, sessions.length > 0 ? analytics.accuracyDelta : 'No sessions yet'),
      cardsReviewedToday,
    },
    weakTopics,
    recentActivity,
  };
}
