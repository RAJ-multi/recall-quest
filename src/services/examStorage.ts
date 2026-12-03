import type { TFunction } from 'i18next';
import { translateMessage } from '../i18n/translateMessage.ts';
import type {
  ExamItem,
  ExamFormData,
  SyllabusTopic,
  ExamCountdown,
  CountdownUrgency,
} from '../types/exam.ts';
import {
  parseLocalDate,
  addDaysLocalDate,
  getExamTimestamp,
} from '../utils/dateUtils.ts';
import { storageNamespace } from './storageNamespace.ts';

export const EXAM_STORAGE_KEY = 'recall_quest_exams_v2';
export const CORRUPTED_BACKUP_KEY_PREFIX = 'recall_quest_exams_corrupted_backup_';

export function getEffectiveExamKey(): string {
  return storageNamespace.resolveKey(EXAM_STORAGE_KEY);
}

export interface LoadStoredExamsResult {
  exams: ExamItem[];
  wasCorrupted: boolean;
  canSafelyWrite: boolean;
  corruptedBackupKey?: string;
  corruptedBackupSucceeded?: boolean;
  loadError?: string;
}

/**
 * Calculates current countdown details between now and the target exam date/time.
 * Timezone-safe: evaluates YYYY-MM-DD in local calendar time.
 * If examTime is omitted, the exam remains active throughout the examination date (until 23:59:59).
 */
export function calculateCountdown(
  examDate: string,
  examTime?: string,
  nowInput?: Date,
  t?: TFunction
): ExamCountdown {
  if (!examDate || typeof examDate !== 'string') {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      isPast: false,
      isToday: false,
      label: t ? translateMessage(t, 'No date set') : 'No date set',
      urgency: 'normal',
    };
  }

  const now = nowInput ?? new Date();
  const target = parseLocalDate(examDate, examTime, !examTime?.trim());
  if (!target) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      isPast: false,
      isToday: false,
      label: t ? translateMessage(t, 'Invalid date') : 'Invalid date',
      urgency: 'normal',
    };
  }

  const hasSpecificTime = Boolean(examTime && examTime.trim().length > 0);
  const diffMs = target.getTime() - now.getTime();
  const isPast = diffMs < 0;

  // Calendar day diff using local calendar midnight starts
  const targetDayStart = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 0, 0, 0, 0).getTime();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
  const calendarDayDiff = Math.round((targetDayStart - todayStart) / (1000 * 60 * 60 * 24));

  if (isPast) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      isPast: true,
      isToday: false,
      label: t ? translateMessage(t, 'Exam concluded') : 'Exam concluded',
      urgency: 'past',
    };
  }

  // Active today
  if (calendarDayDiff === 0) {
    if (!hasSpecificTime) {
      return {
        days: 0,
        hours: Math.max(0, Math.floor(diffMs / (1000 * 60 * 60))),
        minutes: Math.max(0, Math.floor(diffMs / (1000 * 60))),
        isPast: false,
        isToday: true,
        label: t ? translateMessage(t, 'Exam today') : 'Exam today',
        urgency: 'urgent',
      };
    }

    if (diffMs < 60 * 60 * 1000) {
      const minutesLeft = Math.max(1, Math.round(diffMs / (1000 * 60)));
      return {
        days: 0,
        hours: 0,
        minutes: minutesLeft,
        isPast: false,
        isToday: true,
        label: minutesLeft <= 1
          ? (t ? translateMessage(t, 'Exam today (<1m left)') : 'Exam today (<1m left)')
          : (t ? t('countdown.examMinutesLeft', { count: minutesLeft }) : `Exam today (${minutesLeft}m left)`),
        urgency: 'urgent',
      };
    }

    const hoursLeft = Math.floor(diffMs / (1000 * 60 * 60));
    return {
      days: 0,
      hours: hoursLeft,
      minutes: Math.floor(diffMs / (1000 * 60)),
      isPast: false,
      isToday: true,
      label: t ? t('countdown.examHoursLeft', { count: hoursLeft }) : `Exam today (${hoursLeft}h left)`,
      urgency: 'urgent',
    };
  }

  if (calendarDayDiff === 1) {
    return {
      days: 1,
      hours: Math.floor(diffMs / (1000 * 60 * 60)),
      minutes: 0,
      isPast: false,
      isToday: false,
      label: t ? translateMessage(t, 'Tomorrow') : 'Tomorrow',
      urgency: 'urgent',
    };
  }

  let urgency: CountdownUrgency = 'normal';
  if (calendarDayDiff <= 3) {
    urgency = 'urgent';
  } else if (calendarDayDiff <= 10) {
    urgency = 'warning';
  }

  return {
    days: calendarDayDiff,
    hours: Math.floor(diffMs / (1000 * 60 * 60)),
    minutes: 0,
    isPast: false,
    isToday: false,
    label: t ? t('countdown.daysLeft', { count: calendarDayDiff }) : `${calendarDayDiff} days left`,
    urgency,
  };
}

/**
 * Calculates completion percentage (0 - 100) based on syllabus topics.
 */
export function calculateSyllabusCompletion(topics: SyllabusTopic[]): number {
  if (!topics || topics.length === 0) return 0;
  const completedCount = topics.filter((t) => t.completed).length;
  return Math.round((completedCount / topics.length) * 100);
}

/**
 * Initial sample exams seeded on first launch.
 * Dates are calculated in local calendar time.
 */
export function getInitialSampleExams(now: Date = new Date()): ExamItem[] {
  const nowIso = now.toISOString();

  return [
    {
      id: 'exam-sample-neuro',
      title: 'Neurobiology & Cognitive Systems',
      subject: 'NEURO-402',
      examDate: addDaysLocalDate(4, now),
      examTime: '09:00',
      priority: 'high',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      topics: [
        {
          id: 'topic-n1',
          title: 'Long-Term Potentiation (NMDA & AMPA Receptor Trafficking)',
          completed: false,
          estimatedCards: 32,
          notes: 'High-yield for finals. Focus on calcium influx mechanisms.',
          createdAt: nowIso,
        },
        {
          id: 'topic-n2',
          title: 'Action Potential Phase Dynamics & Refractory States',
          completed: true,
          estimatedCards: 28,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-n3',
          title: 'Synaptic Plasticity & Spike-Timing Dependent Plasticity',
          completed: true,
          estimatedCards: 35,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-n4',
          title: 'Hippocampal Circuitry & Memory Consolidation',
          completed: true,
          estimatedCards: 45,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-n5',
          title: 'Neurotransmitter Reuptake & Vesicle Fusion',
          completed: true,
          estimatedCards: 24,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-n6',
          title: 'Cerebellar Motor Learning & Purkinje Cells',
          completed: false,
          estimatedCards: 26,
          notes: 'Review climbing fibers vs mossy fibers diagram.',
          createdAt: nowIso,
        },
      ],
    },
    {
      id: 'exam-sample-econ',
      title: 'Advanced Microeconomic Theory',
      subject: 'ECON-310',
      examDate: addDaysLocalDate(10, now),
      examTime: '14:00',
      priority: 'medium',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      topics: [
        {
          id: 'topic-e1',
          title: 'Cournot vs. Bertrand Oligopoly Reaction Functions',
          completed: false,
          estimatedCards: 30,
          notes: 'Derive best-response curves mathematically.',
          createdAt: nowIso,
        },
        {
          id: 'topic-e2',
          title: 'Stackelberg Leadership & First-Mover Advantage',
          completed: true,
          estimatedCards: 25,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-e3',
          title: 'General Equilibrium & Edgeworth Box Efficiency',
          completed: true,
          estimatedCards: 35,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-e4',
          title: 'Adverse Selection & Signaling (Spence Job-Market Model)',
          completed: false,
          estimatedCards: 28,
          createdAt: nowIso,
        },
        {
          id: 'topic-e5',
          title: 'Expected Utility Theory & Arrow-Pratt Risk Aversion',
          completed: true,
          estimatedCards: 22,
          completedAt: nowIso,
          createdAt: nowIso,
        },
      ],
    },
    {
      id: 'exam-sample-cs',
      title: 'Cloud Architecture & Distributed Systems',
      subject: 'CS-489',
      examDate: addDaysLocalDate(19, now),
      examTime: '10:30',
      priority: 'normal',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      topics: [
        {
          id: 'topic-c1',
          title: 'Raft Log Replication Edge Cases & Split-Brain Recovery',
          completed: false,
          estimatedCards: 40,
          notes: 'Pay close attention to leader election corner cases.',
          createdAt: nowIso,
        },
        {
          id: 'topic-c2',
          title: 'Paxos Single-Decree vs Multi-Paxos Phases',
          completed: false,
          estimatedCards: 45,
          createdAt: nowIso,
        },
        {
          id: 'topic-c3',
          title: 'CAP Theorem & Tunable Consistency in Dynamo',
          completed: true,
          estimatedCards: 35,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-c4',
          title: 'Vector Clocks & Lamport Logical Timestamps',
          completed: true,
          estimatedCards: 30,
          completedAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: 'topic-c5',
          title: 'Byzantine Fault Tolerance (PBFT Protocol)',
          completed: false,
          estimatedCards: 50,
          createdAt: nowIso,
        },
      ],
    },
  ];
}

/**
 * Safely validates and sanitizes an unknown item into an ExamItem.
 */
function sanitizeExamItem(item: unknown): ExamItem | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;

  if (
    typeof raw.id !== 'string' ||
    typeof raw.title !== 'string' ||
    typeof raw.subject !== 'string' ||
    !raw.title.trim() ||
    !raw.subject.trim()
  ) {
    return null;
  }

  const priority: 'high' | 'medium' | 'normal' =
    raw.priority === 'high' || raw.priority === 'medium' || raw.priority === 'normal'
      ? raw.priority
      : 'normal';

  // Ensure examDate is valid format YYYY-MM-DD
  const examDate = typeof raw.examDate === 'string' ? raw.examDate.trim() : '';
  if (!parseLocalDate(examDate)) return null;

  const examTime = typeof raw.examTime === 'string' && raw.examTime.trim() ? raw.examTime.trim() : undefined;
  if (examTime && !parseLocalDate(examDate, examTime)) return null;

  const topics: SyllabusTopic[] = Array.isArray(raw.topics)
    ? raw.topics
        .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
        .map((t) => ({
          id: typeof t.id === 'string' && t.id ? t.id : `topic-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          title: typeof t.title === 'string' && t.title.trim() ? t.title.trim() : 'Untitled Topic',
          completed: Boolean(t.completed),
          estimatedCards:
            typeof t.estimatedCards === 'number' &&
            Number.isInteger(t.estimatedCards) &&
            t.estimatedCards >= 1 &&
            t.estimatedCards <= 500
              ? t.estimatedCards
              : undefined,
          notes: typeof t.notes === 'string' && t.notes.trim() ? t.notes.trim() : undefined,
          completedAt: typeof t.completedAt === 'string' ? t.completedAt : undefined,
          createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
        }))
    : [];

  return {
    id: raw.id,
    title: raw.title.trim(),
    subject: raw.subject.trim(),
    examDate,
    examTime,
    priority,
    topics,
    isSample: Boolean(raw.isSample),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * Loads stored exams from localStorage with versioned key.
 * Distinguishes missing storage from malformed/corrupted data.
 * When corrupted, preserves a backup and does NOT overwrite with sample data.
 */
export function loadStoredExams(): LoadStoredExamsResult {
  try {
    const key = getEffectiveExamKey();
    const rawData = localStorage.getItem(key);

    // 1. Missing storage: clean first launch (no automatic sample seeding)
    if (rawData === null) {
      return {
        exams: [],
        wasCorrupted: false,
        canSafelyWrite: true,
      };
    }

    const preserveCorruptData = (data: string): { key: string; succeeded: boolean } => {
      const key = `${storageNamespace.backupPrefix(CORRUPTED_BACKUP_KEY_PREFIX)}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      try {
        localStorage.setItem(key, data);
        return { key, succeeded: true };
      } catch {
        return { key, succeeded: false };
      }
    };

    // 2. Data exists: parse JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      // JSON is corrupted/unparseable. Preserve raw backup!
      const backup = preserveCorruptData(rawData);
      return {
        exams: [],
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        corruptedBackupSucceeded: backup.succeeded,
      };
    }

    // 3. Parsed but not an array
    if (!Array.isArray(parsed)) {
      const backup = preserveCorruptData(rawData);
      return {
        exams: [],
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        corruptedBackupSucceeded: backup.succeeded,
      };
    }

    // 4. Sanitize array items
    const sanitized = parsed.map(sanitizeExamItem).filter((item): item is ExamItem => item !== null);
    const hadCorruptedItems =
      sanitized.length < parsed.length || JSON.stringify(sanitized) !== JSON.stringify(parsed);

    if (hadCorruptedItems) {
      const backup = preserveCorruptData(rawData);
      return {
        exams: sanitized,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        corruptedBackupSucceeded: backup.succeeded,
      };
    }

    return {
      exams: sanitized,
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  } catch (err) {
    console.error('[RecallQuest] Failed to load localStorage exams:', err);
    return {
      exams: [],
      wasCorrupted: false,
      canSafelyWrite: true,
      loadError: 'Browser storage is unavailable. Exam changes cannot be persisted in this browser session.',
    };
  }
}

/**
 * Persists exams to localStorage.
 * Returns true on success, false on quota exceeded or storage failure.
 */
export function saveStoredExams(exams: ExamItem[]): boolean {
  try {
    const key = getEffectiveExamKey();
    localStorage.setItem(key, JSON.stringify(exams));
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to save exams to localStorage:', err);
    return false;
  }
}

/**
 * Merges missing sample exams into an existing exams list.
 * Rules:
 * - Never replaces or deletes existing user-created or customized exams.
 * - If a sample with the same id or subject already exists, preserves the existing record.
 * - Only adds canonical samples that are completely missing.
 */
export function mergeSampleExams(existingExams: ExamItem[]): ExamItem[] {
  const canonicalSamples = getInitialSampleExams();
  const existingIds = new Set(existingExams.map((e) => e.id));
  const existingSubjects = new Set(existingExams.map((e) => e.subject.toUpperCase()));

  const toAdd = canonicalSamples.filter(
    (sample) => !existingIds.has(sample.id) && !existingSubjects.has(sample.subject.toUpperCase())
  );

  return [...existingExams, ...toAdd];
}

export const DEMO_CLEANUP_BACKUP_KEY_PREFIX = 'recall_quest_demo_cleanup_backup_';

/**
 * Clears only uncustomized sample exams (`isSample === true`), preserving all
 * user-owned and customized exams. Backs up the pre-cleanup payload first.
 */
export function clearSampleExamsOnly(existingExams: ExamItem[]): ExamItem[] {
  const hasSamples = existingExams.some((exam) => exam.isSample === true);
  if (hasSamples && typeof window !== 'undefined') {
    try {
      const backupKey = `${storageNamespace.backupPrefix(DEMO_CLEANUP_BACKUP_KEY_PREFIX)}${Date.now()}`;
      localStorage.setItem(backupKey, JSON.stringify(existingExams));
    } catch {
      // Best-effort backup; do not block user-initiated cleanup
    }
  }
  return existingExams.filter((exam) => exam.isSample !== true);
}

/**
 * Helper to create a new exam item.
 */
export function createNewExam(data: ExamFormData): ExamItem {
  const now = new Date().toISOString();
  return {
    id: `exam-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: data.title.trim(),
    subject: data.subject.trim(),
    examDate: data.examDate,
    examTime: data.examTime && data.examTime.trim() ? data.examTime.trim() : undefined,
    priority: data.priority,
    topics: [],
    isSample: false,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Helper to create a new syllabus topic item.
 */
export function createNewTopic(
  title: string,
  estimatedCards?: number,
  notes?: string
): SyllabusTopic {
  const now = new Date().toISOString();
  return {
    id: `topic-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: title.trim(),
    completed: false,
    estimatedCards:
      estimatedCards &&
      Number.isInteger(estimatedCards) &&
      estimatedCards >= 1 &&
      estimatedCards <= 500
        ? estimatedCards
        : undefined,
    notes: notes && notes.trim().length > 0 ? notes.trim() : undefined,
    createdAt: now,
  };
}

export { getExamTimestamp };
