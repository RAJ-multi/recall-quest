import type {
  EducationLevel,
  OnboardingData,
  OnboardingStep,
  StudentProfile,
} from '../types/onboarding.ts';
import { DEFAULT_ONBOARDING_DATA } from '../types/onboarding.ts';
import { storageNamespace } from './storageNamespace.ts';
import { EXAM_STORAGE_KEY } from './examStorage.ts';
import { ANALYTICS_STORAGE_KEY } from './analyticsStorage.ts';
import { SRS_STORAGE_KEY } from './srsStorage.ts';

export const ONBOARDING_STORAGE_KEY = 'recall_quest_onboarding_v1';
export const ONBOARDING_CORRUPTED_BACKUP_KEY_PREFIX =
  'recall_quest_onboarding_corrupted_backup_';

const VALID_EDUCATION_LEVELS: EducationLevel[] = [
  'high_school',
  'undergraduate',
  'postgraduate',
  'professional',
  'other',
];

const VALID_STEPS: OnboardingStep[] = [
  'welcome',
  'profile',
  'subjects',
  'goal',
  'recall_mode',
  'exam_setup',
  'completion',
];

export function getEffectiveOnboardingKey(): string {
  return storageNamespace.resolveKey(ONBOARDING_STORAGE_KEY);
}

export interface LoadOnboardingResult {
  data: OnboardingData;
  wasCorrupted: boolean;
  canSafelyWrite: boolean;
  corruptedBackupKey?: string;
  error?: string;
}

function preserveCorruptOnboardingData(rawData: string): { key: string; succeeded: boolean } {
  const key = `${storageNamespace.backupPrefix(ONBOARDING_CORRUPTED_BACKUP_KEY_PREFIX)}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  try {
    localStorage.setItem(key, rawData);
    return { key, succeeded: true };
  } catch {
    return { key, succeeded: false };
  }
}

function sanitizeStudentProfile(raw: unknown): StudentProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const displayName = typeof p.displayName === 'string' ? p.displayName.trim() : '';
  const educationLevel: EducationLevel = VALID_EDUCATION_LEVELS.includes(
    p.educationLevel as EducationLevel
  )
    ? (p.educationLevel as EducationLevel)
    : 'undergraduate';
  const institution =
    typeof p.institution === 'string' && p.institution.trim().length > 0
      ? p.institution.trim()
      : undefined;
  const subjects = Array.isArray(p.subjects)
    ? p.subjects
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : [];

  return {
    displayName,
    educationLevel,
    institution,
    subjects,
  };
}

/**
 * Checks whether the active user namespace already contains prior user-created
 * learning data (non-sample exams, analytics sessions, or SRS records) without
 * triggering sample exam seeding.
 */
function hasExistingUserLearningData(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const rawExams = localStorage.getItem(storageNamespace.resolveKey(EXAM_STORAGE_KEY));
    if (rawExams) {
      const parsed = JSON.parse(rawExams);
      if (
        Array.isArray(parsed) &&
        parsed.some((item) => item && typeof item === 'object' && item.isSample !== true)
      ) {
        return true;
      }
    }
  } catch {
    // ignore malformed exam payload here
  }

  try {
    const rawAnalytics = localStorage.getItem(
      storageNamespace.resolveKey(ANALYTICS_STORAGE_KEY)
    );
    if (rawAnalytics) {
      const parsed = JSON.parse(rawAnalytics);
      if (Array.isArray(parsed) && parsed.length > 0) return true;
      if (parsed && Array.isArray(parsed.sessions) && parsed.sessions.length > 0) return true;
    }
  } catch {
    // ignore
  }

  try {
    const rawSrs = localStorage.getItem(storageNamespace.resolveKey(SRS_STORAGE_KEY));
    if (rawSrs) {
      const parsed = JSON.parse(rawSrs);
      if (parsed?.records && Object.keys(parsed.records).length > 0) return true;
      if (parsed && typeof parsed === 'object' && !parsed.records && Object.keys(parsed).length > 0) {
        return true;
      }
    }
  } catch {
    // ignore
  }

  return false;
}

/**
 * Loads onboarding state for the active user namespace.
 * If missing and the user already has prior learning data, auto-marks onboarding
 * as completed so existing users are never interrupted.
 */
export function loadOnboardingData(): LoadOnboardingResult {
  if (typeof window === 'undefined') {
    return {
      data: { ...DEFAULT_ONBOARDING_DATA },
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  }

  try {
    const key = getEffectiveOnboardingKey();
    const rawData = localStorage.getItem(key);

    if (rawData === null) {
      if (hasExistingUserLearningData()) {
        const existingUserState: OnboardingData = {
          version: 1,
          completedAt: new Date().toISOString(),
          completedSteps: [],
          skippedSteps: [],
          studentProfile: null,
        };
        saveOnboardingData(existingUserState);
        return {
          data: existingUserState,
          wasCorrupted: false,
          canSafelyWrite: true,
        };
      }

      return {
        data: { ...DEFAULT_ONBOARDING_DATA },
        wasCorrupted: false,
        canSafelyWrite: true,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      const backup = preserveCorruptOnboardingData(rawData);
      return {
        data: { ...DEFAULT_ONBOARDING_DATA },
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        error: 'Onboarding data was malformed JSON and has been backed up.',
      };
    }

    if (!parsed || typeof parsed !== 'object') {
      const backup = preserveCorruptOnboardingData(rawData);
      return {
        data: { ...DEFAULT_ONBOARDING_DATA },
        wasCorrupted: true,
        canSafelyWrite: backup.succeeded,
        corruptedBackupKey: backup.key,
        error: 'Onboarding payload was invalid and has been backed up.',
      };
    }

    const obj = parsed as Record<string, unknown>;
    const completedAt =
      typeof obj.completedAt === 'string' && obj.completedAt.trim().length > 0
        ? obj.completedAt
        : null;

    const completedSteps = Array.isArray(obj.completedSteps)
      ? obj.completedSteps.filter((s): s is OnboardingStep =>
          VALID_STEPS.includes(s as OnboardingStep)
        )
      : [];

    const skippedSteps = Array.isArray(obj.skippedSteps)
      ? obj.skippedSteps.filter((s): s is OnboardingStep =>
          VALID_STEPS.includes(s as OnboardingStep)
        )
      : [];

    const studentProfile = sanitizeStudentProfile(obj.studentProfile);

    return {
      data: {
        version: 1,
        completedAt,
        completedSteps,
        skippedSteps,
        studentProfile,
      },
      wasCorrupted: false,
      canSafelyWrite: true,
    };
  } catch (err) {
    console.error('[RecallQuest] Failed to load onboarding data:', err);
    return {
      data: { ...DEFAULT_ONBOARDING_DATA },
      wasCorrupted: false,
      canSafelyWrite: false,
      error: 'Browser storage is unavailable.',
    };
  }
}

export function saveOnboardingData(data: OnboardingData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = getEffectiveOnboardingKey();
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('[RecallQuest] Failed to save onboarding data:', err);
    return false;
  }
}

export function hasCompletedOnboarding(): boolean {
  return loadOnboardingData().data.completedAt !== null;
}

export function getStudentProfile(): StudentProfile | null {
  return loadOnboardingData().data.studentProfile;
}
