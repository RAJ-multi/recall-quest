import type { GameMode } from './game.ts';

export type SrsCardState = 'new' | 'learning' | 'review' | 'relearning';

export type SrsGrade = 0 | 1 | 2 | 3 | 4 | 5;

export interface ConceptScheduleRecord {
  conceptKey: string;           // "examId::topicId::term"
  cardId: string;               // e.g. "topic-n1-primary"
  examId: string;
  examTitle: string;
  subject: string;
  topicId: string;
  topicTitle: string;
  prompt: string;
  term: string;
  contextNotes?: string;

  // Scheduling State (SM-2 parameters)
  state: SrsCardState;
  repetitionNumber: number;     // Successful consecutive review sessions
  intervalDays: number;         // Current interval in calendar days
  easeFactor: number;           // Multiplier (default 2.5, minimum 1.3)
  lastReviewDate?: string;      // YYYY-MM-DD (local calendar date)
  nextReviewDate: string;       // YYYY-MM-DD (local calendar date)
  lapseCount: number;           // Number of times recall failed after graduating

  // Historical Metrics
  totalReviews: number;
  successfulReviews: number;
  lastAccuracyPercentage: number;
  lastRecallMode: GameMode;
  updatedAt: string;            // ISO-8601
}

export interface SrsQueueSummary {
  dueTodayCount: number;
  overdueCount: number;
  upcomingCount: number;        // Due within next 7 days
  totalTrackedConcepts: number;
  dueCards: ConceptScheduleRecord[];
  overdueCards: ConceptScheduleRecord[];
  upcomingCards: ConceptScheduleRecord[];
  allCards: ConceptScheduleRecord[];
  examBreakdown: {
    examId: string;
    examTitle: string;
    subject: string;
    dueCount: number;
    overdueCount: number;
    upcomingCount: number;
    totalConcepts: number;
  }[];
}

export interface SrsDeckOptions {
  filterType: 'all_due' | 'overdue_only' | 'exam_due' | 'topic_due';
  examId?: string;
  topicId?: string;
  limit?: number;
}
