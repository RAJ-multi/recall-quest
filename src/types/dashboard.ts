export type PriorityLevel = 'high' | 'medium' | 'normal';
export type UrgencyLevel = 'critical' | 'moderate' | 'low';
export type ActivityType = 'recall_session' | 'game' | 'streak_milestone' | 'deck_mastery';

export interface UserProfile {
  name: string;
  handle: string;
  avatarUrl?: string;
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  weeklyXp: number;
  globalRank: string;
}

export interface StreakInfo {
  currentDays: number;
  bestDays: number;
  xpMultiplier: string;
  daysActiveThisWeek: { day: string; active: boolean; isToday?: boolean }[];
}

export interface RecallQueueInfo {
  totalCardsDue: number;
  estimatedMinutes: number;
  accuracyTarget: number;
  decks: {
    id: string;
    name: string;
    dueCount: number;
    color: string;
  }[];
}

export interface WeakTopic {
  id: string;
  subject: string;
  title: string;
  masteryPercentage: number;
  urgency: UrgencyLevel;
  lastReviewed: string;
  missedCardCount: number;
}

export interface RecentActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  details: string;
  xpEarned: number;
  timeAgo: string;
  accuracy?: number;
}

export interface DashboardMetricSummary {
  totalStudyHours: number;
  retentionRate: number;
  retentionDelta: string;
  cardsReviewedToday: number;
}

export interface DashboardData {
  user: UserProfile;
  streak: StreakInfo;
  recallQueue: RecallQueueInfo;
  metrics: DashboardMetricSummary;
  weakTopics: WeakTopic[];
  recentActivity: RecentActivityItem[];
}

