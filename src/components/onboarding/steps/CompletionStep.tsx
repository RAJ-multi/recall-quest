import type { GameMode } from '../../../types/game.ts';
import type { StudentProfile } from '../../../types/onboarding.ts';
import { CheckCircleIcon, ArrowRightIcon, TrophyIcon } from '../../common/Icons.tsx';

interface CompletionStepProps {
  profile: StudentProfile | null;
  dailyGoalMinutes: number;
  preferredMode: GameMode;
  createdExamTitle: string | null;
  onFinish: () => void;
  onBack: () => void;
}

export function CompletionStep({
  profile,
  dailyGoalMinutes,
  preferredMode,
  createdExamTitle,
  onFinish,
  onBack,
}: CompletionStepProps) {
  const firstName =
    profile?.displayName && profile.displayName.trim().length > 0
      ? profile.displayName.split(' ')[0]
      : 'Scholar';

  return (
    <div className="onboarding-step onboarding-completion">
      <div className="onboarding-completion__icon-wrap">
        <TrophyIcon size={36} />
      </div>

      <h2 className="onboarding-step__title">You&apos;re all set, {firstName}!</h2>
      <p className="onboarding-step__subtitle">
        Your Recall Quest workspace is calibrated and ready. Here is a quick summary of your setup:
      </p>

      <div className="onboarding-summary-list">
        <div className="onboarding-summary-item">
          <CheckCircleIcon size={18} className="text-emerald" />
          <div>
            <strong>Daily Target:</strong> {dailyGoalMinutes} minutes / day
          </div>
        </div>

        <div className="onboarding-summary-item">
          <CheckCircleIcon size={18} className="text-emerald" />
          <div>
            <strong>Default Recall Mode:</strong>{' '}
            {preferredMode === 'voice' ? 'Voice Recall' : 'Type & Code Recall'}
          </div>
        </div>

        {profile && profile.subjects.length > 0 && (
          <div className="onboarding-summary-item">
            <CheckCircleIcon size={18} className="text-emerald" />
            <div>
              <strong>Focus Subjects:</strong> {profile.subjects.slice(0, 4).join(', ')}
              {profile.subjects.length > 4 ? ` +${profile.subjects.length - 4} more` : ''}
            </div>
          </div>
        )}

        <div className="onboarding-summary-item">
          <CheckCircleIcon size={18} className="text-emerald" />
          <div>
            <strong>Initial Exam:</strong>{' '}
            {createdExamTitle
              ? createdExamTitle
              : 'Ready to add your first exam from the dashboard'}
          </div>
        </div>
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          Back
        </button>
        <button
          type="button"
          className="btn btn--primary onboarding-btn-lg"
          onClick={onFinish}
        >
          <span>Enter Dashboard</span>
          <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}
