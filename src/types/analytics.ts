import type { GameMode, GameSessionSummary } from './game.ts';

export type ConceptMasteryTier = 'in_review' | 'developing' | 'mastered';

export interface ConceptMasteryRecord {
  cardId: string;
  term: string;
  examId: string;
  examTitle: string;
  subject: string;
  topicId: string;
  topicTitle: string;
  totalAttempts: number;
  correctAttempts: number;
  creditedAttempts: number;
  exactAttempts: number;
  consecutiveSuccesses: number;
  lastAttemptCorrect: boolean;
  accuracyPercentage: number;
  firstPracticedAt: string;
  lastPracticedAt: string;
  tier: ConceptMasteryTier;
}

export interface TopicMasterySummary {
  topicId: string;
  topicTitle: string;
  examId: string;
  examTitle: string;
  subject: string;
  isSyllabusChecklistCompleted: boolean;
  totalConceptsTested: number;
  masteredConceptsCount: number;
  developingConceptsCount: number;
  inReviewConceptsCount: number;
  accuracyPercentage: number;
  lastPracticedAt?: string;
  isWeakTopic: boolean;
  weakReason?: string;
}

export interface ExamMasterySummary {
  examId: string;
  examTitle: string;
  subject: string;
  totalSyllabusTopics: number;
  topicsAttemptedInArena: number;
  syllabusChecklistCompletion: number; // 0 - 100 from manual checkboxes
  masteryPercentage: number; // 0 - 100 based on Tier 3 mastered concepts
  accuracyPercentage: number;
  totalSessions: number;
  lastPracticedAt?: string;
  topicSummaries: TopicMasterySummary[];
}

export interface RealWeakTopic {
  id: string;
  examId: string;
  examTitle: string;
  subject: string;
  topicId: string;
  topicTitle: string;
  accuracyPercentage: number;
  missedAttemptCount: number;
  totalAttemptCount: number;
  lastReviewedAt: string;
  urgency: 'critical' | 'moderate';
  missedConcepts: string[];
  failureReason: string;
}

export interface WeeklyActivityDay {
  dayName: string; // 'Mon', 'Tue', etc.
  dateStr: string; // YYYY-MM-DD
  sessionsCount: number;
  cardsCount: number;
  minutesSpent: number;
  isActive: boolean;
  isToday: boolean;
}

export interface AccuracyTrendPoint {
  sessionId: string;
  sessionIndex: number;
  dateStr: string;
  mode: GameMode;
  subject: string;
  accuracyPercentage: number;
  totalCards: number;
}

export interface OverallAnalyticsSummary {
  totalCompletedSessions: number;
  totalConceptsReviewed: number; // Total cards answered across all sessions
  uniqueConceptsEncountered: number; // Distinct terms tested
  overallAccuracyPercentage: number;
  totalStudySeconds: number;
  formattedStudyTime: string;

  // Streak information derived from actual local calendar practice days
  currentStreakDays: number;
  bestStreakDays: number;
  daysActiveThisWeek: WeeklyActivityDay[];
  weeklySessionsCount: number;
  weeklyCardsCount: number;

  // 3-Tier Concept Mastery distribution
  conceptsInReviewCount: number;
  conceptsDevelopingCount: number;
  conceptsMasteredCount: number;
  masteryRatePercentage: number; // mastered / unique

  // Trend & progression
  accuracyDelta: string; // e.g. "+5.2% vs previous sessions"
  recentAccuracyAverage: number;
  trendPoints: AccuracyTrendPoint[];

  // Exam & topic deep dive
  examSummaries: ExamMasterySummary[];
  weakTopics: RealWeakTopic[];

  // Most recent session timestamp
  lastSessionAt?: string;
}

export interface StoredAnalyticsData {
  version: number;
  sessions: GameSessionSummary[];
  updatedAt: string;
}
