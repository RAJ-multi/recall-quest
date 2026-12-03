import { useI18n } from '../../i18n/useI18n.ts';
import { useState } from 'react';
import type {
  EducationLevel,
  OnboardingData,
  OnboardingStep,
  StudentProfile,
} from '../../types/onboarding.ts';
import type { ExamFormData } from '../../types/exam.ts';
import type { GameMode } from '../../types/game.ts';
import { useAuth } from '../../context/useAuth.ts';
import { loadOnboardingData, saveOnboardingData } from '../../services/onboardingStorage.ts';
import { loadAppSettings, saveAppSettings } from '../../services/settingsStorage.ts';
import { createNewExam, saveStoredExams } from '../../services/examStorage.ts';
import { storageNamespace } from '../../services/storageNamespace.ts';
import { EXAM_STORAGE_KEY } from '../../services/examStorage.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';
import { WelcomeStep } from './steps/WelcomeStep.tsx';
import { ProfileStep } from './steps/ProfileStep.tsx';
import { SubjectsStep } from './steps/SubjectsStep.tsx';
import { GoalStep } from './steps/GoalStep.tsx';
import { RecallModeStep } from './steps/RecallModeStep.tsx';
import { ExamSetupStep } from './steps/ExamSetupStep.tsx';
import { CompletionStep } from './steps/CompletionStep.tsx';

const STEP_ORDER: OnboardingStep[] = [
  'welcome',
  'profile',
  'subjects',
  'goal',
  'recall_mode',
  'exam_setup',
  'completion',
];

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [stepIndex, setStepIndex] = useState(0);
  const [onboardingState, setOnboardingState] = useState<OnboardingData>(
    () => loadOnboardingData().data
  );
  const [settingsSnapshot, setSettingsSnapshot] = useState(
    () => loadAppSettings().settings
  );
  const [createdExamTitle, setCreatedExamTitle] = useState<string | null>(null);

  const currentStep = STEP_ORDER[stepIndex];
  const progressPercent = Math.round(((stepIndex + 1) / STEP_ORDER.length) * 100);

  const persistProgress = (
    nextData: OnboardingData,
    nextIndex?: number
  ) => {
    setOnboardingState(nextData);
    saveOnboardingData(nextData);
    if (typeof nextIndex === 'number') {
      setStepIndex(nextIndex);
    }
  };

  const markStepDone = (step: OnboardingStep, wasSkipped: boolean, updates?: Partial<OnboardingData>) => {
    soundEffects.playClick();
    const completedSteps = wasSkipped
      ? onboardingState.completedSteps
      : Array.from(new Set([...onboardingState.completedSteps, step]));
    const skippedSteps = wasSkipped
      ? Array.from(new Set([...onboardingState.skippedSteps, step]))
      : onboardingState.skippedSteps.filter((s) => s !== step);

    const nextData: OnboardingData = {
      ...onboardingState,
      ...updates,
      completedSteps,
      skippedSteps,
    };

    const nextIdx = Math.min(stepIndex + 1, STEP_ORDER.length - 1);
    persistProgress(nextData, nextIdx);
  };

  const handleBack = () => {
    soundEffects.playClick();
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleProfileContinue = (values: {
    displayName: string;
    educationLevel: EducationLevel;
    institution?: string;
  }) => {
    const nextProfile: StudentProfile = {
      displayName: values.displayName,
      educationLevel: values.educationLevel,
      institution: values.institution,
      subjects: onboardingState.studentProfile?.subjects ?? [],
    };
    markStepDone('profile', false, { studentProfile: nextProfile });
  };

  const handleSubjectsContinue = (subjects: string[]) => {
    const existing = onboardingState.studentProfile;
    const nextProfile: StudentProfile = {
      displayName: existing?.displayName || user?.fullName || 'Scholar',
      educationLevel: existing?.educationLevel ?? 'undergraduate',
      institution: existing?.institution,
      subjects,
    };
    markStepDone('subjects', false, { studentProfile: nextProfile });
  };

  const handleGoalContinue = (minutes: number) => {
    const currentSettings = loadAppSettings().settings;
    const updated = { ...currentSettings, dailyGoalMinutes: minutes };
    saveAppSettings(updated);
    setSettingsSnapshot(updated);
    markStepDone('goal', false);
  };

  const handleModeContinue = (mode: GameMode) => {
    const currentSettings = loadAppSettings().settings;
    const updated = { ...currentSettings, defaultGameMode: mode };
    saveAppSettings(updated);
    setSettingsSnapshot(updated);
    markStepDone('recall_mode', false);
  };

  const handleCreateExam = (formData: ExamFormData) => {
    const newExam = createNewExam(formData);
    // Read raw storage directly to avoid auto-seeding samples if empty
    let existingExams = [];
    try {
      const raw = localStorage.getItem(storageNamespace.resolveKey(EXAM_STORAGE_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) existingExams = parsed;
      }
    } catch {
      existingExams = [];
    }
    saveStoredExams([...existingExams, newExam]);
    setCreatedExamTitle(newExam.title);
    markStepDone('exam_setup', false);
  };

  const handleFinish = () => {
    soundEffects.playClick();
    const finalData: OnboardingData = {
      ...onboardingState,
      completedSteps: Array.from(new Set([...onboardingState.completedSteps, 'completion'])),
      completedAt: new Date().toISOString(),
    };
    persistProgress(finalData);
    onComplete();
  };

  return (
    <div className="onboarding-shell" role="region" aria-label={t('onboardingFlow.studentOnboarding')}>
      <div className="onboarding-container">
        <header className="onboarding-header">
          <div className="onboarding-progress-meta">
            <span>{t('onboardingFlow.stepValueOfLength', { value: stepIndex + 1, length: STEP_ORDER.length })}</span>
            <span>{t('onboardingFlow.progresspercent', { progressPercent })}</span>
          </div>
          <div className="onboarding-progress-track" aria-hidden="true">
            <div
              className="onboarding-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </header>

        <main className="onboarding-card">
          {currentStep === 'welcome' && (
            <WelcomeStep
              userName={user?.fullName}
              isGuest={user?.isGuest}
              onNext={() => markStepDone('welcome', false)}
            />
          )}

          {currentStep === 'profile' && (
            <ProfileStep
              initialDisplayName={
                onboardingState.studentProfile?.displayName ||
                (user && !user.isGuest ? user.fullName : '')
              }
              initialEducationLevel={
                onboardingState.studentProfile?.educationLevel ?? 'undergraduate'
              }
              initialInstitution={onboardingState.studentProfile?.institution ?? ''}
              onContinue={handleProfileContinue}
              onBack={handleBack}
              onSkip={() => markStepDone('profile', true)}
            />
          )}

          {currentStep === 'subjects' && (
            <SubjectsStep
              initialSubjects={onboardingState.studentProfile?.subjects ?? []}
              onContinue={handleSubjectsContinue}
              onBack={handleBack}
              onSkip={() => markStepDone('subjects', true)}
            />
          )}

          {currentStep === 'goal' && (
            <GoalStep
              initialGoalMinutes={settingsSnapshot.dailyGoalMinutes}
              onContinue={handleGoalContinue}
              onBack={handleBack}
              onSkip={() => markStepDone('goal', true)}
            />
          )}

          {currentStep === 'recall_mode' && (
            <RecallModeStep
              initialMode={settingsSnapshot.defaultGameMode}
              onContinue={handleModeContinue}
              onBack={handleBack}
              onSkip={() => markStepDone('recall_mode', true)}
            />
          )}

          {currentStep === 'exam_setup' && (
            <ExamSetupStep
              defaultSubject={onboardingState.studentProfile?.subjects?.[0]}
              onCreateExam={handleCreateExam}
              onBack={handleBack}
              onSkip={() => markStepDone('exam_setup', true)}
            />
          )}

          {currentStep === 'completion' && (
            <CompletionStep
              profile={onboardingState.studentProfile}
              dailyGoalMinutes={settingsSnapshot.dailyGoalMinutes}
              preferredMode={settingsSnapshot.defaultGameMode}
              createdExamTitle={createdExamTitle}
              onFinish={handleFinish}
              onBack={handleBack}
            />
          )}
        </main>
      </div>
    </div>
  );
}
