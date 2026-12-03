import { EXAM_STORAGE_KEY, CORRUPTED_BACKUP_KEY_PREFIX, DEMO_CLEANUP_BACKUP_KEY_PREFIX } from './examStorage.ts';
import { ANALYTICS_STORAGE_KEY, ANALYTICS_CORRUPTED_BACKUP_KEY_PREFIX } from './analyticsStorage.ts';
import { SRS_STORAGE_KEY, SRS_CORRUPTED_BACKUP_KEY_PREFIX } from './srsStorage.ts';
import { SETTINGS_STORAGE_KEY, SETTINGS_CORRUPTED_BACKUP_KEY_PREFIX } from './settingsStorage.ts';
import { CHATS_STORAGE_KEY, CHATS_CORRUPTED_BACKUP_KEY_PREFIX, clearAllChats } from './chatStorage.ts';
import { ONBOARDING_STORAGE_KEY, ONBOARDING_CORRUPTED_BACKUP_KEY_PREFIX } from './onboardingStorage.ts';
import { storageNamespace } from './storageNamespace.ts';
import { getTodayLocalDateString } from '../utils/dateUtils.ts';
import { getEffectiveProfileKey } from './profileStorage.ts';

// Retain reset support for account-owned backups created before imports were suspended.
const MIGRATION_BACKUP_PREFIX = 'recall_quest_migration_backup_';

export interface ExportDataPayload {
  exportedAt: string;
  app: 'Recall Quest';
  version: string;
  stores: {
    exams: unknown | null;
    analytics: unknown | null;
    spacedRepetition: unknown | null;
    settings: unknown | null;
    chatHistory: unknown | null;
    onboarding: unknown | null;
  };
}

/**
 * Gathers all local storage partitions for the active user namespace into a single structured JSON payload.
 */
export function compileExportData(): ExportDataPayload {
  const readKey = (baseKey: string) => {
    try {
      const raw = localStorage.getItem(storageNamespace.resolveKey(baseKey));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  return {
    exportedAt: new Date().toISOString(),
    app: 'Recall Quest',
    version: '0.0.0',
    stores: {
      exams: readKey(EXAM_STORAGE_KEY),
      analytics: readKey(ANALYTICS_STORAGE_KEY),
      spacedRepetition: readKey(SRS_STORAGE_KEY),
      settings: readKey(SETTINGS_STORAGE_KEY),
      chatHistory: readKey(CHATS_STORAGE_KEY),
      onboarding: readKey(ONBOARDING_STORAGE_KEY),
    },
  };
}

/**
 * Triggers a real browser file download containing the serialized export JSON.
 */
export function downloadExportJson(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const data = compileExportData();
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const todayStr = getTodayLocalDateString();
    const link = document.createElement('a');
    link.href = url;
    link.download = `recall-quest-backup-${todayStr}.json`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch (err) {
    console.error('[RecallQuest] Export failed:', err);
    return false;
  }
}

/**
 * Resets only analytics history without touching exams, SRS schedules, or settings.
 */
export function clearAnalyticsDataOnly(): boolean {
  try {
    localStorage.removeItem(storageNamespace.resolveKey(ANALYTICS_STORAGE_KEY));
    return true;
  } catch {
    return false;
  }
}

/**
 * Resets only spaced repetition schedules without touching exams, analytics, or settings.
 */
export function clearSrsDataOnly(): boolean {
  try {
    localStorage.removeItem(storageNamespace.resolveKey(SRS_STORAGE_KEY));
    return true;
  } catch {
    return false;
  }
}

/**
 * Completely resets all app data partitions for the active user namespace.
 */
export function resetAllAppData(): boolean {
  try {
    localStorage.removeItem(storageNamespace.resolveKey(EXAM_STORAGE_KEY));
    localStorage.removeItem(storageNamespace.resolveKey(ANALYTICS_STORAGE_KEY));
    localStorage.removeItem(storageNamespace.resolveKey(SRS_STORAGE_KEY));
    localStorage.removeItem(storageNamespace.resolveKey(SETTINGS_STORAGE_KEY));
    if (!clearAllChats()) return false;
    localStorage.removeItem(storageNamespace.resolveKey(ONBOARDING_STORAGE_KEY));
    localStorage.removeItem(getEffectiveProfileKey());
    const ownedPrefixes = [
      CORRUPTED_BACKUP_KEY_PREFIX,
      ANALYTICS_CORRUPTED_BACKUP_KEY_PREFIX,
      SRS_CORRUPTED_BACKUP_KEY_PREFIX,
      SETTINGS_CORRUPTED_BACKUP_KEY_PREFIX,
      CHATS_CORRUPTED_BACKUP_KEY_PREFIX,
      ONBOARDING_CORRUPTED_BACKUP_KEY_PREFIX,
      DEMO_CLEANUP_BACKUP_KEY_PREFIX,
      MIGRATION_BACKUP_PREFIX,
    ].map(prefix => storageNamespace.backupPrefix(prefix));
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (key && ownedPrefixes.some(prefix => key.startsWith(prefix))) localStorage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}
