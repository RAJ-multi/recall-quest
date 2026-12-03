import type { AppSettings, AppTheme, AccentColor, LayoutDensity } from '../types/settings.ts';
import { DEFAULT_APP_SETTINGS } from '../types/settings.ts';
import type { GameMode } from '../types/game.ts';
import { storageNamespace } from './storageNamespace.ts';
import { isLanguage } from '../i18n/languages.ts';
import type { Language } from '../i18n/languages.ts';

export const SETTINGS_STORAGE_KEY = 'recall_quest_settings_v1';
export const SETTINGS_CORRUPTED_BACKUP_KEY_PREFIX = 'recall_quest_settings_corrupted_backup_';

export function getEffectiveSettingsKey(): string {
  return storageNamespace.resolveKey(SETTINGS_STORAGE_KEY);
}

export function loadLanguagePreference(): Language {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(getEffectiveSettingsKey()) ?? 'null');
    if (isValidSettings(data) && isLanguage(data.language)) return data.language;
  } catch {
    // Loading the full settings record handles storage errors and recovery.
  }
  return DEFAULT_APP_SETTINGS.language;
}

export interface LoadSettingsResult {
  settings: AppSettings;
  wasCorrupted: boolean;
  canSafelyWrite: boolean;
  corruptedBackupKey?: string;
  error?: string;
}

const VALID_THEMES: AppTheme[] = ['dark', 'light', 'system'];
const VALID_ACCENTS: AccentColor[] = ['violet', 'emerald', 'amber', 'rose', 'cyan'];
const VALID_DENSITIES: LayoutDensity[] = ['comfortable', 'compact'];
const VALID_MODES: GameMode[] = ['code', 'voice'];

function isValidSettings(val: unknown): val is Partial<AppSettings> {
  return typeof val === 'object' && val !== null;
}

function preserveCorruptSettingsData(rawData: string): { key: string; succeeded: boolean } {
  const key = `${storageNamespace.backupPrefix(SETTINGS_CORRUPTED_BACKUP_KEY_PREFIX)}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  try {
    localStorage.setItem(key, rawData);
    return { key, succeeded: true };
  } catch {
    return { key, succeeded: false };
  }
}

/**
 * Loads user settings from localStorage with fallback defaults.
 * Preserves a copy if malformed or corrupt.
 */
export function loadAppSettings(): LoadSettingsResult {
  if (typeof window === 'undefined') {
    return { settings: DEFAULT_APP_SETTINGS, wasCorrupted: false, canSafelyWrite: true };
  }

  try {
    const key = getEffectiveSettingsKey();
    const rawData = localStorage.getItem(key);
    if (!rawData) {
      return { settings: DEFAULT_APP_SETTINGS, wasCorrupted: false, canSafelyWrite: true };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      const backup = preserveCorruptSettingsData(rawData);
      return {
        settings: DEFAULT_APP_SETTINGS,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        error: 'Settings data was malformed JSON. Defaults were loaded and original data was preserved.',
      };
    }

    if (!isValidSettings(parsed)) {
      const backup = preserveCorruptSettingsData(rawData);
      return {
        settings: DEFAULT_APP_SETTINGS,
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        error: 'Settings payload was invalid. Restored default settings.',
      };
    }

    // Sanitize and validate every field individually to merge safely with defaults
    const theme: AppTheme = VALID_THEMES.includes((parsed as AppSettings).theme)
      ? (parsed as AppSettings).theme
      : DEFAULT_APP_SETTINGS.theme;

    const accentColor: AccentColor = VALID_ACCENTS.includes((parsed as AppSettings).accentColor)
      ? (parsed as AppSettings).accentColor
      : DEFAULT_APP_SETTINGS.accentColor;

    const density: LayoutDensity = VALID_DENSITIES.includes((parsed as AppSettings).density)
      ? (parsed as AppSettings).density
      : DEFAULT_APP_SETTINGS.density;

    const defaultGameMode: GameMode = VALID_MODES.includes((parsed as AppSettings).defaultGameMode)
      ? (parsed as AppSettings).defaultGameMode
      : DEFAULT_APP_SETTINGS.defaultGameMode;

    const defaultSprintDurationMinutes =
      typeof (parsed as AppSettings).defaultSprintDurationMinutes === 'number' &&
      (parsed as AppSettings).defaultSprintDurationMinutes > 0
        ? (parsed as AppSettings).defaultSprintDurationMinutes
        : DEFAULT_APP_SETTINGS.defaultSprintDurationMinutes;

    const dailyGoalMinutes =
      typeof (parsed as AppSettings).dailyGoalMinutes === 'number' &&
      (parsed as AppSettings).dailyGoalMinutes > 0
        ? (parsed as AppSettings).dailyGoalMinutes
        : DEFAULT_APP_SETTINGS.dailyGoalMinutes;

    const defaultMemorizeSeconds =
      typeof (parsed as AppSettings).defaultMemorizeSeconds === 'number' &&
      (parsed as AppSettings).defaultMemorizeSeconds > 0
        ? (parsed as AppSettings).defaultMemorizeSeconds
        : DEFAULT_APP_SETTINGS.defaultMemorizeSeconds;

    const soundEffectsEnabled =
      typeof (parsed as AppSettings).soundEffectsEnabled === 'boolean'
        ? (parsed as AppSettings).soundEffectsEnabled
        : DEFAULT_APP_SETTINGS.soundEffectsEnabled;

    const reducedMotion =
      typeof (parsed as AppSettings).reducedMotion === 'boolean'
        ? (parsed as AppSettings).reducedMotion
        : DEFAULT_APP_SETTINGS.reducedMotion;

    const settings: AppSettings = {
      version: 1,
      language: isLanguage(parsed.language) ? parsed.language : DEFAULT_APP_SETTINGS.language,
      theme,
      accentColor,
      density,
      liquidGlass: typeof parsed.liquidGlass === 'boolean' ? parsed.liquidGlass : DEFAULT_APP_SETTINGS.liquidGlass,
      defaultGameMode,
      defaultSprintDurationMinutes,
      dailyGoalMinutes,
      defaultMemorizeSeconds,
      soundEffectsEnabled,
      reducedMotion,
      updatedAt: typeof (parsed as AppSettings).updatedAt === 'string'
        ? (parsed as AppSettings).updatedAt
        : new Date().toISOString(),
    };

    return {
      settings,
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  } catch (err) {
    console.error('[RecallQuest] Unexpected error loading settings:', err);
    return {
      settings: DEFAULT_APP_SETTINGS,
      wasCorrupted: false,
      canSafelyWrite: true,
      error: 'An unexpected error occurred while reading settings.',
    };
  }
}

/**
 * Persists app settings to localStorage.
 * Returns true if successful, false if quota exceeded or storage failure.
 */
export function saveAppSettings(settings: AppSettings): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const payload: AppSettings = {
      ...settings,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    const key = getEffectiveSettingsKey();
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to persist settings to localStorage:', err);
    return false;
  }
}
