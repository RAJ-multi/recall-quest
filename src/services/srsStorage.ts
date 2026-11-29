import type { ConceptScheduleRecord } from '../types/srs.ts';
import { storageNamespace } from './storageNamespace.ts';

export const SRS_STORAGE_KEY = 'recall_quest_srs_v1';
export const SRS_CORRUPTED_BACKUP_KEY_PREFIX = 'recall_quest_srs_corrupted_backup_';

export function getEffectiveSrsKey(): string {
  return storageNamespace.resolveKey(SRS_STORAGE_KEY);
}

export interface LoadSrsResult {
  records: Record<string, ConceptScheduleRecord>;
  wasCorrupted: boolean;
  canSafelyWrite: boolean;
  corruptedBackupKey?: string;
  error?: string;
}

interface StoredSrsPayload {
  version: number;
  records: Record<string, ConceptScheduleRecord>;
  updatedAt: string;
}

function isValidScheduleRecord(val: unknown): val is ConceptScheduleRecord {
  if (!val || typeof val !== 'object') return false;
  const r = val as Record<string, unknown>;
  return (
    typeof r.conceptKey === 'string' &&
    typeof r.cardId === 'string' &&
    typeof r.examId === 'string' &&
    typeof r.topicId === 'string' &&
    typeof r.term === 'string' &&
    typeof r.intervalDays === 'number' &&
    typeof r.easeFactor === 'number' &&
    typeof r.nextReviewDate === 'string'
  );
}

function preserveCorruptSrsData(rawData: string): { key: string; succeeded: boolean } {
  const key = `${storageNamespace.backupPrefix(SRS_CORRUPTED_BACKUP_KEY_PREFIX)}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  try {
    localStorage.setItem(key, rawData);
    return { key, succeeded: true };
  } catch {
    return { key, succeeded: false };
  }
}

/**
 * Loads all spaced repetition schedule records from browser storage.
 */
export function loadSrsRecords(): LoadSrsResult {
  if (typeof window === 'undefined') {
    return { records: {}, wasCorrupted: false, canSafelyWrite: true };
  }

  try {
    const key = getEffectiveSrsKey();
    const rawData = localStorage.getItem(key);
    if (!rawData) {
      return { records: {}, wasCorrupted: false, canSafelyWrite: true };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      const backup = preserveCorruptSrsData(rawData);
      return {
        records: {},
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
      };
    }

    let rawRecords: Record<string, unknown> = {};
    if (parsed && typeof parsed === 'object') {
      if ('records' in parsed && typeof (parsed as StoredSrsPayload).records === 'object') {
        rawRecords = (parsed as StoredSrsPayload).records as Record<string, unknown>;
      } else {
        rawRecords = parsed as Record<string, unknown>;
      }
    } else {
      const backup = preserveCorruptSrsData(rawData);
      return {
        records: {},
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
      };
    }

    const sanitized: Record<string, ConceptScheduleRecord> = {};
    let hadCorruptedItems = false;

    for (const [key, val] of Object.entries(rawRecords)) {
      if (isValidScheduleRecord(val)) {
        sanitized[key] = val;
      } else {
        hadCorruptedItems = true;
      }
    }

    if (hadCorruptedItems) {
      const backup = preserveCorruptSrsData(rawData);
      return {
        records: sanitized,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
      };
    }

    return {
      records: sanitized,
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  } catch (err) {
    console.error('[RecallQuest] Failed to load SRS schedule:', err);
    return {
      records: {},
      wasCorrupted: false,
      canSafelyWrite: true,
      error: 'Browser storage unavailable for spaced repetition schedule.',
    };
  }
}

/**
 * Persists the entire spaced repetition schedule map to storage.
 */
export function saveSrsRecords(records: Record<string, ConceptScheduleRecord>): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const payload: StoredSrsPayload = {
      version: 1,
      records,
      updatedAt: new Date().toISOString(),
    };
    const key = getEffectiveSrsKey();
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to save SRS schedule to localStorage:', err);
    return false;
  }
}

/**
 * Clears the SRS schedule storage (for resetting data).
 */
export function clearSrsRecords(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = getEffectiveSrsKey();
    localStorage.removeItem(key);
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to clear SRS records:', err);
    return false;
  }
}
