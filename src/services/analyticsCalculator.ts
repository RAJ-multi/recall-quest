import type { GameSessionSummary, RecallAttempt } from '../types/game.ts';
import type { ExamItem } from '../types/exam.ts';
import type {
  ConceptMasteryRecord,
  ConceptMasteryTier,
  TopicMasterySummary,
  ExamMasterySummary,
  RealWeakTopic,
  WeeklyActivityDay,
  AccuracyTrendPoint,
  OverallAnalyticsSummary,
} from '../types/analytics.ts';
import { getTodayLocalDateString, addDaysLocalDate } from '../utils/dateUtils.ts';
import { getRecallCredit, getRecallGrade, getSessionRecallCredit } from './recallEvaluator.ts';

/**
 * Converts any date or ISO string to local calendar YYYY-MM-DD.
 */
export function getLocalCalendarDateStr(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (isNaN(d.getTime())) return getTodayLocalDateString();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a duration in seconds into a friendly string (e.g. "14 mins", "1.8 hrs").
 */
export function formatStudyDuration(seconds: number): string {
  if (seconds <= 0) return '0 mins';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} mins`;
  const hrs = (seconds / 3600).toFixed(1);
  return `${hrs.replace('.0', '')} hrs`;
}

/**
 * Computes individual concept mastery records from historical attempts.
 *
 * TIER LOGIC:
 * - Mastered (Tier 3): 3+ attempts, >= 85% all-time accuracy, last attempt was correct, and 2+ consecutive successes.
 * - Developing (Tier 2): 2+ attempts, >= 70% accuracy, last attempt was correct.
 * - In Review (Tier 1): Any concept that has been reviewed but not yet met Tier 2 or 3 criteria.
 */
export function calculateConceptMasteryMap(
  sessions: GameSessionSummary[]
): Map<string, ConceptMasteryRecord> {
  // Collect all attempts in chronological order (oldest to newest)
  const allAttemptsChronological: RecallAttempt[] = [];
  const sortedSessions = [...sessions].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  for (const session of sortedSessions) {
    if (session.attempts && session.attempts.length > 0) {
      allAttemptsChronological.push(...session.attempts);
    }
  }

  const map = new Map<string, ConceptMasteryRecord>();

  for (const attempt of allAttemptsChronological) {
    const card = attempt.card;
    const key = `${card.examId}::${card.topicId}::${attempt.expectedTerm.trim().toLowerCase()}`;
    const credit = getRecallCredit(attempt.evaluation);
    const isCorrect = credit === 1;
    const isExact = getRecallGrade(attempt.evaluation) === 'correct';

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        cardId: attempt.cardId,
        term: attempt.expectedTerm,
        examId: card.examId,
        examTitle: card.examTitle,
        subject: card.subject,
        topicId: card.topicId,
        topicTitle: card.topicTitle,
        totalAttempts: 1,
        correctAttempts: isCorrect ? 1 : 0,
        creditedAttempts: credit,
        exactAttempts: isExact ? 1 : 0,
        consecutiveSuccesses: isCorrect ? 1 : 0,
        lastAttemptCorrect: isCorrect,
        accuracyPercentage: credit * 100,
        firstPracticedAt: attempt.timestamp,
        lastPracticedAt: attempt.timestamp,
        tier: 'in_review',
      });
    } else {
      const nextTotal = existing.totalAttempts + 1;
      const nextCorrect = existing.correctAttempts + (isCorrect ? 1 : 0);
      const nextCredit = existing.creditedAttempts + credit;
      const nextExact = existing.exactAttempts + (isExact ? 1 : 0);
      const nextConsecutive = isCorrect ? existing.consecutiveSuccesses + 1 : 0;
      const nextAccuracy = Math.round((nextCredit / nextTotal) * 100);

      let nextTier: ConceptMasteryTier = 'in_review';
      if (nextTotal >= 3 && nextAccuracy >= 85 && isCorrect && nextConsecutive >= 2) {
        nextTier = 'mastered';
      } else if (nextTotal >= 2 && nextAccuracy >= 70 && isCorrect) {
        nextTier = 'developing';
      }

      map.set(key, {
        ...existing,
        totalAttempts: nextTotal,
        correctAttempts: nextCorrect,
        creditedAttempts: nextCredit,
        exactAttempts: nextExact,
        consecutiveSuccesses: nextConsecutive,
        lastAttemptCorrect: isCorrect,
        accuracyPercentage: nextAccuracy,
        lastPracticedAt: attempt.timestamp,
        tier: nextTier,
      });
    }
  }

  return map;
}

/**
 * Calculates current and best study streaks based on local calendar dates.
 */
export function calculateLocalStudyStreak(
  sessions: GameSessionSummary[],
  now: Date = new Date()
): {
  currentStreakDays: number;
  bestStreakDays: number;
  daysActiveThisWeek: WeeklyActivityDay[];
  weeklySessionsCount: number;
  weeklyCardsCount: number;
} {
  if (sessions.length === 0) {
    return {
      currentStreakDays: 0,
      bestStreakDays: 0,
      daysActiveThisWeek: buildEmptyWeek(now),
      weeklySessionsCount: 0,
      weeklyCardsCount: 0,
    };
  }

  // Group activity by local calendar date (YYYY-MM-DD)
  const dateActivityMap = new Map<
    string,
    { sessionsCount: number; cardsCount: number; secondsSpent: number }
  >();

  for (const session of sessions) {
    const localDate = getLocalCalendarDateStr(session.startedAt);
    const existing = dateActivityMap.get(localDate) ?? {
      sessionsCount: 0,
      cardsCount: 0,
      secondsSpent: 0,
    };

    const duration = Math.max(
      10,
      Math.round((new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000)
    );

    dateActivityMap.set(localDate, {
      sessionsCount: existing.sessionsCount + 1,
      cardsCount: existing.cardsCount + session.totalCards,
      secondsSpent: existing.secondsSpent + duration,
    });
  }

  const todayStr = getTodayLocalDateString(now);
  const yesterdayStr = addDaysLocalDate(-1, now);

  // Compute current streak
  let currentStreak = 0;
  let checkDate = now;

  if (dateActivityMap.has(todayStr)) {
    // Active today: count backward starting from today
    while (dateActivityMap.has(getLocalCalendarDateStr(checkDate))) {
      currentStreak++;
      checkDate = new Date(checkDate.getFullYear(), checkDate.getMonth(), checkDate.getDate() - 1);
    }
  } else if (dateActivityMap.has(yesterdayStr)) {
    // Not active today yet, but active yesterday: streak is intact
    checkDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    while (dateActivityMap.has(getLocalCalendarDateStr(checkDate))) {
      currentStreak++;
      checkDate = new Date(checkDate.getFullYear(), checkDate.getMonth(), checkDate.getDate() - 1);
    }
  } else {
    currentStreak = 0;
  }

  // Compute best streak across all chronological active days
  const allActiveDates = Array.from(dateActivityMap.keys()).sort();
  let bestStreak = 0;
  let runningStreak = 0;
  let previousDate: Date | null = null;

  for (const dateStr of allActiveDates) {
    const parts = dateStr.split('-').map(Number);
    const currentDate = new Date(parts[0], parts[1] - 1, parts[2]);

    if (!previousDate) {
      runningStreak = 1;
    } else {
      const diffMs = currentDate.getTime() - previousDate.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        runningStreak++;
      } else if (diffDays > 1) {
        runningStreak = 1;
      }
    }

    if (runningStreak > bestStreak) {
      bestStreak = runningStreak;
    }
    previousDate = currentDate;
  }

  // Build the 7-day Monday - Sunday activity strip for the current week
  const daysActiveThisWeek: WeeklyActivityDay[] = [];
  const currentDayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon...
  const distanceToMonday = (currentDayOfWeek + 6) % 7; // Days since Monday

  const mondayDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - distanceToMonday
  );

  let weeklySessionsCount = 0;
  let weeklyCardsCount = 0;

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(
      mondayDate.getFullYear(),
      mondayDate.getMonth(),
      mondayDate.getDate() + i
    );
    const dateStr = getLocalCalendarDateStr(dayDate);
    const activity = dateActivityMap.get(dateStr);
    const isToday = dateStr === todayStr;

    if (activity) {
      weeklySessionsCount += activity.sessionsCount;
      weeklyCardsCount += activity.cardsCount;
    }

    daysActiveThisWeek.push({
      dayName: dayNames[i],
      dateStr,
      sessionsCount: activity ? activity.sessionsCount : 0,
      cardsCount: activity ? activity.cardsCount : 0,
      minutesSpent: activity ? Math.round(activity.secondsSpent / 60) : 0,
      isActive: Boolean(activity && activity.sessionsCount > 0),
      isToday,
    });
  }

  return {
    currentStreakDays: currentStreak,
    bestStreakDays: Math.max(bestStreak, currentStreak),
    daysActiveThisWeek,
    weeklySessionsCount,
    weeklyCardsCount,
  };
}

function buildEmptyWeek(now: Date = new Date()): WeeklyActivityDay[] {
  const currentDayOfWeek = now.getDay();
  const distanceToMonday = (currentDayOfWeek + 6) % 7;
  const mondayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - distanceToMonday);
  const todayStr = getTodayLocalDateString(now);
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return dayNames.map((name, i) => {
    const dayDate = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() + i);
    const dateStr = getLocalCalendarDateStr(dayDate);
    return {
      dayName: name,
      dateStr,
      sessionsCount: 0,
      cardsCount: 0,
      minutesSpent: 0,
      isActive: false,
      isToday: dateStr === todayStr,
    };
  });
}

/**
 * Detects real weak topics by inspecting actual recall mistakes.
 */
export function detectRealWeakTopics(
  sessions: GameSessionSummary[],
  _exams?: ExamItem[]
): RealWeakTopic[] {
  if (sessions.length === 0) return [];

  // Group attempts by topic
  interface TopicAccumulator {
    examId: string;
    examTitle: string;
    subject: string;
    topicId: string;
    topicTitle: string;
    totalAttempts: number;
    creditedAttempts: number;
    partialAttempts: number;
    missedAttempts: number;
    missedConcepts: Set<string>;
    lastAttemptFailed: boolean;
    lastReviewedAt: string;
  }

  const topicMap = new Map<string, TopicAccumulator>();

  // Sort sessions chronologically
  const sortedSessions = [...sessions].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  for (const session of sortedSessions) {
    for (const attempt of session.attempts) {
      const topicId = attempt.card.topicId;
      const key = `${attempt.card.examId}::${topicId}`;
      const grade = getRecallGrade(attempt.evaluation);
      const isFailed = grade === 'missed';

      const existing = topicMap.get(key) ?? {
        examId: attempt.card.examId,
        examTitle: attempt.card.examTitle,
        subject: attempt.card.subject,
        topicId: attempt.card.topicId,
        topicTitle: attempt.card.topicTitle,
        totalAttempts: 0,
        creditedAttempts: 0,
        partialAttempts: 0,
        missedAttempts: 0,
        missedConcepts: new Set<string>(),
        lastAttemptFailed: false,
        lastReviewedAt: attempt.timestamp,
      };

      existing.totalAttempts += 1;
      existing.creditedAttempts += getRecallCredit(attempt.evaluation);
      if (grade === 'partial') existing.partialAttempts += 1;
      existing.lastAttemptFailed = isFailed;
      existing.lastReviewedAt = attempt.timestamp;

      if (isFailed) {
        existing.missedAttempts += 1;
        existing.missedConcepts.add(attempt.expectedTerm);
      }

      topicMap.set(key, existing);
    }
  }

  const weakTopics: RealWeakTopic[] = [];

  for (const [key, data] of topicMap.entries()) {
    const accuracy = Math.round((data.creditedAttempts / data.totalAttempts) * 100);

    // Topic is considered weak if:
    // 1. Accuracy is under 70%, OR
    // 2. The most recent attempt was a failure, OR
    // 3. At least 2 attempts were missed/partial
    const isWeak = accuracy < 70 || data.lastAttemptFailed || data.missedAttempts + data.partialAttempts >= 2;

    if (isWeak) {
      const isCritical = accuracy < 55 || data.missedAttempts >= 3 || (accuracy < 65 && data.lastAttemptFailed);
      const missedList = Array.from(data.missedConcepts).slice(0, 4);

      let reason = `Retrieval accuracy: ${accuracy}%. ${data.missedAttempts} missed and ${data.partialAttempts} partial.`;
      if (data.lastAttemptFailed) {
        reason += ' Most recent attempt was missed.';
      }

      weakTopics.push({
        id: `weak-${key}`,
        examId: data.examId,
        examTitle: data.examTitle,
        subject: data.subject,
        topicId: data.topicId,
        topicTitle: data.topicTitle,
        accuracyPercentage: accuracy,
        missedAttemptCount: data.missedAttempts,
        totalAttemptCount: data.totalAttempts,
        lastReviewedAt: data.lastReviewedAt,
        urgency: isCritical ? 'critical' : 'moderate',
        missedConcepts: missedList,
        failureReason: reason,
      });
    }
  }

  // Sort by urgency ('critical' first) then by accuracy ascending
  return weakTopics.sort((a, b) => {
    if (a.urgency !== b.urgency) {
      return a.urgency === 'critical' ? -1 : 1;
    }
    return a.accuracyPercentage - b.accuracyPercentage;
  });
}

/**
 * Computes performance progression across sessions over time.
 */
export function calculateAccuracyTrend(
  sessions: GameSessionSummary[]
): {
  delta: string;
  recentAccuracyAverage: number;
  trendPoints: AccuracyTrendPoint[];
} {
  if (sessions.length === 0) {
    return {
      delta: 'No session history',
      recentAccuracyAverage: 0,
      trendPoints: [],
    };
  }

  // Sort sessions oldest to newest
  const chronological = [...sessions].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  const trendPoints: AccuracyTrendPoint[] = chronological.map((s, index) => ({
    sessionId: s.sessionId,
    sessionIndex: index + 1,
    dateStr: getLocalCalendarDateStr(s.startedAt),
    mode: s.mode,
    subject: s.subject,
    accuracyPercentage: s.accuracyPercentage,
    totalCards: s.totalCards,
  }));

  if (chronological.length === 1) {
    return {
      delta: 'Initial baseline established',
      recentAccuracyAverage: chronological[0].accuracyPercentage,
      trendPoints,
    };
  }

  const recentSessions = chronological.slice(-5);
  const earlierSessions = chronological.slice(0, -5);

  const recentAvg = Math.round(
    recentSessions.reduce((sum, s) => sum + s.accuracyPercentage, 0) / recentSessions.length
  );

  if (earlierSessions.length === 0) {
    const firstHalf = chronological.slice(0, Math.floor(chronological.length / 2));
    const secondHalf = chronological.slice(Math.floor(chronological.length / 2));

    const avg1 = Math.round(firstHalf.reduce((sum, s) => sum + s.accuracyPercentage, 0) / firstHalf.length);
    const avg2 = Math.round(secondHalf.reduce((sum, s) => sum + s.accuracyPercentage, 0) / secondHalf.length);
    const diff = avg2 - avg1;

    return {
      delta: diff >= 0 ? `+${diff}% vs first half` : `${diff}% vs first half`,
      recentAccuracyAverage: avg2,
      trendPoints,
    };
  }

  const earlierAvg = Math.round(
    earlierSessions.reduce((sum, s) => sum + s.accuracyPercentage, 0) / earlierSessions.length
  );

  const diff = recentAvg - earlierAvg;
  return {
    delta: diff >= 0 ? `+${diff}% vs earlier sessions` : `${diff}% vs earlier sessions`,
    recentAccuracyAverage: recentAvg,
    trendPoints,
  };
}

/**
 * Master analytics calculation: builds the complete dashboard summary
 * from raw session history and active stored exams.
 */
export function computeOverallAnalytics(
  sessions: GameSessionSummary[],
  exams: ExamItem[]
): OverallAnalyticsSummary {
  const totalCompletedSessions = sessions.length;

  if (totalCompletedSessions === 0) {
    const streakInfo = calculateLocalStudyStreak([]);
    return {
      totalCompletedSessions: 0,
      totalConceptsReviewed: 0,
      uniqueConceptsEncountered: 0,
      overallAccuracyPercentage: 0,
      totalStudySeconds: 0,
      formattedStudyTime: '0 mins',
      currentStreakDays: 0,
      bestStreakDays: 0,
      daysActiveThisWeek: streakInfo.daysActiveThisWeek,
      weeklySessionsCount: 0,
      weeklyCardsCount: 0,
      conceptsInReviewCount: 0,
      conceptsDevelopingCount: 0,
      conceptsMasteredCount: 0,
      masteryRatePercentage: 0,
      accuracyDelta: 'No sessions yet',
      recentAccuracyAverage: 0,
      trendPoints: [],
      examSummaries: exams.map((exam) => ({
        examId: exam.id,
        examTitle: exam.title,
        subject: exam.subject,
        totalSyllabusTopics: exam.topics.length,
        topicsAttemptedInArena: 0,
        syllabusChecklistCompletion: Math.round(
          ((exam.topics.filter((t) => t.completed).length) / Math.max(1, exam.topics.length)) * 100
        ),
        masteryPercentage: 0,
        accuracyPercentage: 0,
        totalSessions: 0,
        topicSummaries: exam.topics.map((t) => ({
          topicId: t.id,
          topicTitle: t.title,
          examId: exam.id,
          examTitle: exam.title,
          subject: exam.subject,
          isSyllabusChecklistCompleted: t.completed,
          totalConceptsTested: 0,
          masteredConceptsCount: 0,
          developingConceptsCount: 0,
          inReviewConceptsCount: 0,
          accuracyPercentage: 0,
          isWeakTopic: false,
        })),
      })),
      weakTopics: [],
    };
  }

  // 1. Total Concepts & Time
  let totalCardsReviewed = 0;
  let totalCreditedAttempts = 0;
  let totalStudySeconds = 0;

  for (const s of sessions) {
    totalCardsReviewed += s.totalCards;
    totalCreditedAttempts += getSessionRecallCredit(s);
    const duration = Math.max(
      10,
      Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 1000)
    );
    totalStudySeconds += duration;
  }

  const overallAccuracyPercentage =
    totalCardsReviewed > 0 ? Math.round((totalCreditedAttempts / totalCardsReviewed) * 100) : 0;

  // 2. Concept Mastery Breakdown (Tiers 1, 2, 3)
  const conceptMap = calculateConceptMasteryMap(sessions);
  const uniqueConceptsEncountered = conceptMap.size;

  let conceptsInReviewCount = 0;
  let conceptsDevelopingCount = 0;
  let conceptsMasteredCount = 0;

  for (const record of conceptMap.values()) {
    if (record.tier === 'mastered') {
      conceptsMasteredCount++;
    } else if (record.tier === 'developing') {
      conceptsDevelopingCount++;
    } else {
      conceptsInReviewCount++;
    }
  }

  const masteryRatePercentage =
    uniqueConceptsEncountered > 0
      ? Math.round((conceptsMasteredCount / uniqueConceptsEncountered) * 100)
      : 0;

  // 3. Streak & Weekly Activity
  const streakInfo = calculateLocalStudyStreak(sessions);

  // 4. Trend Progression
  const trendInfo = calculateAccuracyTrend(sessions);

  // 5. Weak Topics Detection
  const weakTopics = detectRealWeakTopics(sessions, exams);
  const weakTopicIds = new Set(weakTopics.map((w) => w.topicId));

  // 6. Exam-Specific Mastery Breakdown
  const examSummaries: ExamMasterySummary[] = exams.map((exam) => {
    const examSessions = sessions.filter((s) => s.examId === exam.id);
    const examCardsTotal = examSessions.reduce((sum, s) => sum + s.totalCards, 0);
    const examCreditTotal = examSessions.reduce((sum, session) => sum + getSessionRecallCredit(session), 0);
    const examAccuracy = examCardsTotal > 0 ? Math.round((examCreditTotal / examCardsTotal) * 100) : 0;

    // Concepts belonging to this exam in the mastery map
    const examConcepts = Array.from(conceptMap.values()).filter((c) => c.examId === exam.id);
    const examMasteredCount = examConcepts.filter((c) => c.tier === 'mastered').length;
    const examMasteryRate =
      examConcepts.length > 0 ? Math.round((examMasteredCount / examConcepts.length) * 100) : 0;

    // Topic-level breakdown
    const topicSummaries: TopicMasterySummary[] = exam.topics.map((topic) => {
      const topicConcepts = Array.from(conceptMap.values()).filter(
        (c) => c.examId === exam.id && c.topicId === topic.id
      );

      const topicMastered = topicConcepts.filter((c) => c.tier === 'mastered').length;
      const topicDeveloping = topicConcepts.filter((c) => c.tier === 'developing').length;
      const topicInReview = topicConcepts.filter((c) => c.tier === 'in_review').length;

      const totalAttempts = topicConcepts.reduce((sum, c) => sum + c.totalAttempts, 0);
      const creditedAttempts = topicConcepts.reduce((sum, c) => sum + c.creditedAttempts, 0);
      const accuracy = totalAttempts > 0 ? Math.round((creditedAttempts / totalAttempts) * 100) : 0;

      const isWeak = weakTopicIds.has(topic.id);
      const weakObj = weakTopics.find((w) => w.topicId === topic.id);

      return {
        topicId: topic.id,
        topicTitle: topic.title,
        examId: exam.id,
        examTitle: exam.title,
        subject: exam.subject,
        isSyllabusChecklistCompleted: topic.completed,
        totalConceptsTested: topicConcepts.length,
        masteredConceptsCount: topicMastered,
        developingConceptsCount: topicDeveloping,
        inReviewConceptsCount: topicInReview,
        accuracyPercentage: accuracy,
        lastPracticedAt: topicConcepts.length > 0 ? topicConcepts[0].lastPracticedAt : undefined,
        isWeakTopic: isWeak,
        weakReason: weakObj?.failureReason,
      };
    });

    const topicsAttemptedCount = topicSummaries.filter((t) => t.totalConceptsTested > 0).length;

    const checklistCompletion = Math.round(
      (exam.topics.filter((t) => t.completed).length / Math.max(1, exam.topics.length)) * 100
    );

    return {
      examId: exam.id,
      examTitle: exam.title,
      subject: exam.subject,
      totalSyllabusTopics: exam.topics.length,
      topicsAttemptedInArena: topicsAttemptedCount,
      syllabusChecklistCompletion: checklistCompletion,
      masteryPercentage: examMasteryRate,
      accuracyPercentage: examAccuracy,
      totalSessions: examSessions.length,
      lastPracticedAt: examSessions.length > 0 ? examSessions[0].startedAt : undefined,
      topicSummaries,
    };
  });

  return {
    totalCompletedSessions,
    totalConceptsReviewed: totalCardsReviewed,
    uniqueConceptsEncountered,
    overallAccuracyPercentage,
    totalStudySeconds,
    formattedStudyTime: formatStudyDuration(totalStudySeconds),
    currentStreakDays: streakInfo.currentStreakDays,
    bestStreakDays: streakInfo.bestStreakDays,
    daysActiveThisWeek: streakInfo.daysActiveThisWeek,
    weeklySessionsCount: streakInfo.weeklySessionsCount,
    weeklyCardsCount: streakInfo.weeklyCardsCount,
    conceptsInReviewCount,
    conceptsDevelopingCount,
    conceptsMasteredCount,
    masteryRatePercentage,
    accuracyDelta: trendInfo.delta,
    recentAccuracyAverage: trendInfo.recentAccuracyAverage,
    trendPoints: trendInfo.trendPoints,
    examSummaries,
    weakTopics,
    lastSessionAt: sessions[0]?.startedAt,
  };
}
