export type EducationLevel =
  | 'high_school'
  | 'undergraduate'
  | 'postgraduate'
  | 'professional'
  | 'other';

export type OnboardingStep =
  | 'welcome'
  | 'profile'
  | 'subjects'
  | 'goal'
  | 'recall_mode'
  | 'exam_setup'
  | 'completion';

export interface StudentProfile {
  displayName: string;
  educationLevel: EducationLevel;
  institution?: string;
  subjects: string[];
}

export interface OnboardingData {
  version: 1;
  completedAt: string | null;
  completedSteps: OnboardingStep[];
  skippedSteps: OnboardingStep[];
  studentProfile: StudentProfile | null;
}

export const DEFAULT_ONBOARDING_DATA: OnboardingData = {
  version: 1,
  completedAt: null,
  completedSteps: [],
  skippedSteps: [],
  studentProfile: null,
};
