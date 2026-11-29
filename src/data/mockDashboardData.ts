import type { DashboardData } from '../types/dashboard.ts';

/**
 * SAMPLE / MOCK DATA FOR RECALL QUEST PROTOTYPE
 *
 * NOTE: This is local illustrative mock data to support the initial frontend
 * dashboard implementation. No live backend, database, or API connections exist yet.
 */
export const MOCK_DASHBOARD_DATA: DashboardData = {
  user: {
    name: 'Alex Vance',
    handle: '@avance_quest',
    level: 14,
    title: 'Cognitive Vanguard',
    currentXp: 4850,
    nextLevelXp: 6000,
    weeklyXp: 980,
    globalRank: 'Top 4%',
  },

  streak: {
    currentDays: 12,
    bestDays: 24,
    xpMultiplier: '1.4x Active',
    daysActiveThisWeek: [
      { day: 'Mon', active: true },
      { day: 'Tue', active: true },
      { day: 'Wed', active: true },
      { day: 'Thu', active: true },
      { day: 'Fri', active: true },
      { day: 'Sat', active: true },
      { day: 'Sun', active: true, isToday: true },
    ],
  },

  recallQueue: {
    totalCardsDue: 42,
    estimatedMinutes: 14,
    accuracyTarget: 90,
    decks: [
      { id: 'deck-1', name: 'Synaptic Plasticity & Memory Models', dueCount: 18, color: '#8b5cf6' },
      { id: 'deck-2', name: 'Microeconomic Market Equilibrium', dueCount: 14, color: '#06b6d4' },
      { id: 'deck-3', name: 'Distributed Systems & Paxos Consensus', dueCount: 10, color: '#ec4899' },
    ],
  },

  metrics: {
    totalStudyHours: 38.5,
    retentionRate: 88,
    retentionDelta: '+4.2% this week',
    cardsReviewedToday: 26,
  },

  weakTopics: [
    {
      id: 'weak-1',
      subject: 'NEURO-402',
      title: 'Long-Term Potentiation (NMDA & AMPA Receptor Trafficking)',
      masteryPercentage: 44,
      urgency: 'critical',
      lastReviewed: '3 days ago',
      missedCardCount: 7,
    },
    {
      id: 'weak-2',
      subject: 'ECON-310',
      title: 'Cournot vs. Bertrand Oligopoly Reaction Functions',
      masteryPercentage: 52,
      urgency: 'critical',
      lastReviewed: 'Yesterday',
      missedCardCount: 5,
    },
    {
      id: 'weak-3',
      subject: 'CS-489',
      title: 'Raft Log Replication Edge Cases & Split-Brain Recovery',
      masteryPercentage: 58,
      urgency: 'moderate',
      lastReviewed: '4 days ago',
      missedCardCount: 4,
    },
    {
      id: 'weak-4',
      subject: 'NEURO-402',
      title: 'Action Potential Phase Dynamics & Refractory States',
      masteryPercentage: 66,
      urgency: 'moderate',
      lastReviewed: '2 days ago',
      missedCardCount: 3,
    },
  ],

  recentActivity: [
    {
      id: 'act-1',
      type: 'recall_session',
      title: 'Completed Spaced Review • Synaptic Dynamics',
      details: '28 cards reviewed • 92% retrieval score',
      xpEarned: 65,
      timeAgo: '25m ago',
      accuracy: 92,
    },
    {
      id: 'act-2',
      type: 'streak_milestone',
      title: '12-Day Streak Anchor Achieved',
      details: 'Streak multiplier upgraded to 1.4x bonus XP',
      xpEarned: 120,
      timeAgo: '4h ago',
    },
    {
      id: 'act-3',
      type: 'game',
      title: 'Speed Recall Arena: Microeconomics',
      details: 'Cleared Stage 4 with Gold Precision badge',
      xpEarned: 95,
      timeAgo: 'Yesterday',
      accuracy: 88,
    },
    {
      id: 'act-4',
      type: 'deck_mastery',
      title: 'Mastery Tier Reached: Cellular Neuroanatomy',
      details: '100% cards graduated to long-term memory interval',
      xpEarned: 150,
      timeAgo: '2 days ago',
    },
  ],
};

