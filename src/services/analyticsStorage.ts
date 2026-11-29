import type { GameSessionSummary } from '../types/game.ts';
import type { StoredAnalyticsData } from '../types/analytics.ts';
import { storageNamespace } from './storageNamespace.ts';

export const ANALYTICS_STORAGE_KEY = 'recall_quest_analytics_v1';
export const ANALYTICS_CORRUPTED_BACKUP_KEY_PREFIX = 'recall_quest_analytics_corrupted_backup_';

export function getEffectiveAnalyticsKey(): string {
  return storageNamespace.resolveKey(ANALYTICS_STORAGE_KEY);
}

export interface LoadSessionHistoryResult {
  sessions: GameSessionSummary[];
  wasCorrupted: boolean;
  canSafelyWrite: boolean;
  corruptedBackupKey?: string;
  error?: string;
}

/**
 * Validates whether an unknown parsed object matches the GameSessionSummary interface.
 */
function isValidSessionSummary(item: unknown): item is GameSessionSummary {
  if (!item || typeof item !== 'object') return false;
  const s = item as Record<string, unknown>;
  return (
    typeof s.sessionId === 'string' &&
    (s.mode === 'code' || s.mode === 'voice') &&
    typeof s.examId === 'string' &&
    typeof s.startedAt === 'string' &&
    typeof s.endedAt === 'string' &&
    typeof s.totalCards === 'number' &&
    typeof s.correctCount === 'number' &&
    typeof s.accuracyPercentage === 'number' &&
    Array.isArray(s.attempts)
  );
}

/**
 * Preserves a copy of corrupt raw data before performing any state changes.
 */
function preserveCorruptAnalyticsData(rawData: string): { key: string; succeeded: boolean } {
  const key = `${storageNamespace.backupPrefix(ANALYTICS_CORRUPTED_BACKUP_KEY_PREFIX)}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  try {
    localStorage.setItem(key, rawData);
    return { key, succeeded: true };
  } catch {
    return { key, succeeded: false };
  }
}

/**
 * Loads all completed game sessions from localStorage.
 * Distinguishes missing data (fresh install) from corrupt data.
 */
export function loadSessionHistory(): LoadSessionHistoryResult {
  if (typeof window === 'undefined') {
    return { sessions: [], wasCorrupted: false, canSafelyWrite: true };
  }

  try {
    const key = getEffectiveAnalyticsKey();
    const rawData = localStorage.getItem(key);
    if (!rawData) {
      return { sessions: [], wasCorrupted: false, canSafelyWrite: true };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      const backup = preserveCorruptAnalyticsData(rawData);
      return {
        sessions: [],
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
      };
    }

    // Support either an array of sessions or an envelope object { version, sessions }
    let rawSessions: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawSessions = parsed;
    } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as StoredAnalyticsData).sessions)) {
      rawSessions = (parsed as StoredAnalyticsData).sessions;
    } else {
      const backup = preserveCorruptAnalyticsData(rawData);
      return {
        sessions: [],
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
      };
    }

    const sanitized = rawSessions.filter(isValidSessionSummary);
    const hadCorruptedItems = sanitized.length < rawSessions.length;

    if (hadCorruptedItems) {
      const backup = preserveCorruptAnalyticsData(rawData);
      return {
        sessions: sanitized,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
      };
    }

    return {
      sessions: sanitized,
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  } catch (err) {
    console.error('[RecallQuest] Failed to load analytics history:', err);
    return {
      sessions: [],
      wasCorrupted: false,
      canSafelyWrite: true,
      error: 'Browser storage is unavailable. Analytics will not persist.',
    };
  }
}

/**
 * Saves the updated list of game sessions to localStorage.
 */
export function saveSessionHistory(sessions: GameSessionSummary[]): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const payload: StoredAnalyticsData = {
      version: 1,
      sessions,
      updatedAt: new Date().toISOString(),
    };
    const key = getEffectiveAnalyticsKey();
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to save session history:', err);
    return false;
  }
}

/**
 * Appends a newly completed game session to the persistent store.
 * Returns true if persisted successfully.
 */
export function saveCompletedSession(summary: GameSessionSummary): boolean {
  const current = loadSessionHistory();
  if (!current.canSafelyWrite) {
    console.warn('[RecallQuest] Analytics write aborted to protect unrecoverable backup.');
    return false;
  }

  // Prepend new session (chronologically newest first)
  const updatedSessions = [summary, ...current.sessions];
  return saveSessionHistory(updatedSessions);
}

/**
 * Clears session history (useful for reset or testing).
 */
export function clearAnalyticsHistory(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = getEffectiveAnalyticsKey();
    localStorage.removeItem(key);
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to clear analytics history:', err);
    return false;
  }
}

