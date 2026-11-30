import type { RecallAttempt, RecallChallengeCard, EvaluationResult } from '../types/game.ts';
import type { ConceptScheduleRecord, SrsGrade, SrsQueueSummary, SrsDeckOptions } from '../types/srs.ts';
import { loadSrsRecords, saveSrsRecords } from './srsStorage.ts';
import { loadSessionHistory } from './analyticsStorage.ts';
import {
  getTodayLocalDateString,
  addDaysLocalDate,
  parseLocalDate,
} from '../utils/dateUtils.ts';

/**
 * Builds the canonical unique concept key.
 */
export function getConceptKey(examId: string, topicId: string, term: string): string {
  return `${examId.trim()}::${topicId.trim()}::${term.trim().toLowerCase()}`;
}

/**
 * Maps a recall evaluation and time taken into an SM-2 Grade (0 to 5).
 */
export function calculateSrsGrade(evaluation: EvaluationResult, timeSpentMs: number): SrsGrade {
  if ('grade' in evaluation) {
    if (evaluation.grade === 'correct') return timeSpentMs <= 8000 ? 5 : 4;
    if (evaluation.grade === 'partial') return 3;
    return evaluation.reason === 'blank' ? 0 : 1;
  }

  // Keep existing grades when rebuilding a schedule from older sessions.
  if (!evaluation.isCorrect) {
    if (!evaluation.normalizedActual || evaluation.normalizedActual.trim().length === 0) {
      return 0; // Blank or gave up
    }
    if (evaluation.accuracyPercentage < 55) {
      return 1; // Wrong concept
    }
    return 2; // Near miss / severe hesitation (55 - 74%)
  }

  // Correct responses
  if (evaluation.isExact) {
    // Under 8 seconds is considered rapid, effortless retrieval
    return timeSpentMs <= 8000 ? 5 : 4;
  }

  if (evaluation.accuracyPercentage >= 85) {
    return 4; // High accuracy with minor typo or phonetic variance
  }

  return 3; // Pass with difficulty / partial match (75 - 84%)
}

/**
 * Computes calendar day difference between two YYYY-MM-DD strings in local time.
 */
export function calculateLocalDayDiff(dateStrA: string, dateStrB: string): number {
  const dateA = parseLocalDate(dateStrA);
  const dateB = parseLocalDate(dateStrB);
  if (!dateA || !dateB) return 0;
  const msDiff = dateA.getTime() - dateB.getTime();
  return Math.round(msDiff / (1000 * 60 * 60 * 24));
}

/**
 * Pure scheduling calculation: takes the current schedule of a concept,
 * the newly recorded attempt, and returns the updated schedule record.
 */
export function calculateNextSchedule(
  current: ConceptScheduleRecord | undefined,
  card: RecallChallengeCard,
  attempt: RecallAttempt,
  now: Date = new Date()
): ConceptScheduleRecord {
  const todayStr = getTodayLocalDateString(now);
  const grade = calculateSrsGrade(attempt.evaluation, attempt.timeSpentMs);
  const conceptKey = getConceptKey(card.examId, card.topicId, attempt.expectedTerm);

  // Default values for a brand new concept
  const baseEase = current?.easeFactor ?? 2.5;
  const baseRepetition = current?.repetitionNumber ?? 0;
  const baseInterval = current?.intervalDays ?? 0;
  const baseLapseCount = current?.lapseCount ?? 0;
  const baseTotalReviews = (current?.totalReviews ?? 0) + 1;
  const isPassed = grade >= 3;
  const baseSuccessfulReviews = (current?.successfulReviews ?? 0) + (isPassed ? 1 : 0);

  // Anti-cheating / same-session deduplication safeguard:
  // If this concept was already reviewed on the exact same calendar day,
  // we do NOT multiply intervals again today.
  const isReviewedToday = current?.lastReviewDate === todayStr;

  if (isReviewedToday && current) {
    return {
      ...current,
      totalReviews: baseTotalReviews,
      successfulReviews: baseSuccessfulReviews,
      lastAccuracyPercentage: attempt.evaluation.accuracyPercentage,
      lastRecallMode: attempt.mode,
      updatedAt: now.toISOString(),
    };
  }

  // Calculate overdue delay if reviewing after the scheduled date
  let overdueDays = 0;
  if (current && current.nextReviewDate) {
    overdueDays = Math.max(0, calculateLocalDayDiff(todayStr, current.nextReviewDate));
  }

  let nextInterval = 1;
  let nextRepetition = baseRepetition;
  let nextEase = baseEase;
  let nextLapse = baseLapseCount;
  let nextState = current?.state ?? 'new';

  if (isPassed) {
    if (baseRepetition === 0) {
      nextInterval = 1;
      nextRepetition = 1;
      nextState = 'learning';
    } else if (baseRepetition === 1) {
      nextInterval = 3;
      nextRepetition = 2;
      nextState = 'review';
    } else if (baseRepetition === 2) {
      nextInterval = 6;
      nextRepetition = 3;
      nextState = 'review';
    } else {
      // Overdue credit: reward student if they remembered despite a delayed review
      const effectivePrev = baseInterval + Math.floor(overdueDays * 0.5);
      nextInterval = Math.max(1, Math.round(effectivePrev * baseEase));
      nextRepetition += 1;
      nextState = 'review';
    }

    // SM-2 Ease Factor formula
    const easeDelta = 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02);
    nextEase = Math.max(1.3, Number((baseEase + easeDelta).toFixed(2)));
  } else {
    // Retrieval failure: streak resets, review scheduled for tomorrow
    nextInterval = 1;
    nextRepetition = 0;
    nextLapse += 1;
    nextEase = Math.max(1.3, Number((baseEase - 0.2).toFixed(2)));
    nextState = 'relearning';
  }

  const nextReviewDate = addDaysLocalDate(nextInterval, now);

  return {
    conceptKey,
    cardId: card.id,
    examId: card.examId,
    examTitle: card.examTitle,
    subject: card.subject,
    topicId: card.topicId,
    topicTitle: card.topicTitle,
    prompt: card.prompt,
    term: attempt.expectedTerm,
    contextNotes: card.contextNotes,
    state: nextState,
    repetitionNumber: nextRepetition,
    intervalDays: nextInterval,
    easeFactor: nextEase,
    lastReviewDate: todayStr,
    nextReviewDate,
    lapseCount: nextLapse,
    totalReviews: baseTotalReviews,
    successfulReviews: baseSuccessfulReviews,
    lastAccuracyPercentage: attempt.evaluation.accuracyPercentage,
    lastRecallMode: attempt.mode,
    updatedAt: now.toISOString(),
  };
}

/**
 * Hydrates the SRS schedule from past session history if the SRS storage is empty.
 * Guarantees existing users from Milestones 1-4 immediately see real scheduled reviews!
 */
export function hydrateSrsFromHistoryIfEmpty(excludedSessionId?: string): Record<string, ConceptScheduleRecord> {
  const current = loadSrsRecords();
  if (Object.keys(current.records).length > 0) {
    return current.records;
  }

  const history = loadSessionHistory();
  if (history.sessions.length === 0) {
    return {};
  }

  // Sort sessions chronologically (oldest to newest)
  const sortedSessions = [...history.sessions].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  const updatedRecords: Record<string, ConceptScheduleRecord> = {};

  for (const session of sortedSessions) {
    if (session.sessionId === excludedSessionId) continue;
    const sessionDate = new Date(session.startedAt);
    for (const attempt of session.attempts) {
      const key = getConceptKey(attempt.card.examId, attempt.card.topicId, attempt.expectedTerm);
      const existing = updatedRecords[key];
      const updated = calculateNextSchedule(existing, attempt.card, attempt, sessionDate);
      updatedRecords[key] = updated;
    }
  }

  if (!excludedSessionId) saveSrsRecords(updatedRecords);
  return updatedRecords;
}

/**
 * Processes completed recall attempts from a game session and saves updated schedules.
 */
export function recordSessionSrsAttempts(attempts: RecallAttempt[], sessionId: string): boolean {
  if (!attempts || attempts.length === 0) return true;

  const currentRecords = hydrateSrsFromHistoryIfEmpty(sessionId);
  const now = new Date();

  for (const attempt of attempts) {
    const key = getConceptKey(attempt.card.examId, attempt.card.topicId, attempt.expectedTerm);
    const existing = currentRecords[key];
    const updated = calculateNextSchedule(existing, attempt.card, attempt, now);
    currentRecords[key] = updated;
  }

  return saveSrsRecords(currentRecords);
}

/**
 * Evaluates the current schedule and compiles the full SRS queue summary.
 */
export function getSrsQueueSummary(now: Date = new Date()): SrsQueueSummary {
  const recordsMap = hydrateSrsFromHistoryIfEmpty();
  const todayStr = getTodayLocalDateString(now);
  const sevenDaysLaterStr = addDaysLocalDate(7, now);

  const allCards = Object.values(recordsMap);
  const overdueCards: ConceptScheduleRecord[] = [];
  const dueCards: ConceptScheduleRecord[] = [];
  const upcomingCards: ConceptScheduleRecord[] = [];

  const examMap = new Map<
    string,
    {
      examId: string;
      examTitle: string;
      subject: string;
      dueCount: number;
      overdueCount: number;
      upcomingCount: number;
      totalConcepts: number;
    }
  >();

  for (const record of allCards) {
    // Exam breakdown accumulator
    const examEntry = examMap.get(record.examId) ?? {
      examId: record.examId,
      examTitle: record.examTitle,
      subject: record.subject,
      dueCount: 0,
      overdueCount: 0,
      upcomingCount: 0,
      totalConcepts: 0,
    };
    examEntry.totalConcepts += 1;

    if (record.nextReviewDate < todayStr) {
      overdueCards.push(record);
      examEntry.overdueCount += 1;
    } else if (record.nextReviewDate === todayStr) {
      dueCards.push(record);
      examEntry.dueCount += 1;
    } else if (record.nextReviewDate <= sevenDaysLaterStr) {
      upcomingCards.push(record);
      examEntry.upcomingCount += 1;
    }

    examMap.set(record.examId, examEntry);
  }

  // Sort overdue cards by most overdue first
  overdueCards.sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));

  // Sort due cards by urgency (lapses first)
  dueCards.sort((a, b) => b.lapseCount - a.lapseCount);

  // Sort upcoming cards by nextReviewDate ascending
  upcomingCards.sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));

  return {
    dueTodayCount: dueCards.length,
    overdueCount: overdueCards.length,
    upcomingCount: upcomingCards.length,
    totalTrackedConcepts: allCards.length,
    dueCards,
    overdueCards,
    upcomingCards,
    allCards,
    examBreakdown: Array.from(examMap.values()),
  };
}

/**
 * Builds a RecallChallengeCard deck tailored for a Spaced Review session.
 */
export function buildSrsChallengeDeck(options: SrsDeckOptions, now: Date = new Date()): RecallChallengeCard[] {
  const summary = getSrsQueueSummary(now);
  let targetRecords: ConceptScheduleRecord[] = [];

  if (options.filterType === 'overdue_only') {
    targetRecords = [...summary.overdueCards];
  } else if (options.filterType === 'exam_due' && options.examId) {
    targetRecords = [...summary.overdueCards, ...summary.dueCards].filter(
      (r) => r.examId === options.examId
    );
  } else if (options.filterType === 'topic_due' && options.topicId) {
    targetRecords = [...summary.overdueCards, ...summary.dueCards].filter(
      (r) => r.topicId === options.topicId
    );
  } else {
    // 'all_due': Overdue cards first, followed by cards due today
    targetRecords = [...summary.overdueCards, ...summary.dueCards];
  }

  if (options.limit && options.limit > 0) {
    targetRecords = targetRecords.slice(0, options.limit);
  }

  return targetRecords.map((record) => ({
    id: record.cardId,
    examId: record.examId,
    examTitle: record.examTitle,
    subject: record.subject,
    topicId: record.topicId,
    topicTitle: record.topicTitle,
    prompt: record.prompt,
    term: record.term,
    contextNotes: record.contextNotes,
  }));
}
