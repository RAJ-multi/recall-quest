import { useI18n } from '../../../i18n/useI18n.ts';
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
  const { t } = useI18n();
  const firstName =
    profile?.displayName && profile.displayName.trim().length > 0
      ? profile.displayName.split(' ')[0]
      : 'Scholar';

  return (
    <div className="onboarding-step onboarding-completion">
      <div className="onboarding-completion__icon-wrap">
        <TrophyIcon size={36} />
      </div>

      <h2 className="onboarding-step__title">{t('completionStep.youReAllSetFirstname', { firstName })}</h2>
      <p className="onboarding-step__subtitle">{t('completionStep.yourRecallQuestWorkspaceIsCalibrated')}</p>

      <div className="onboarding-summary-list">
        <div className="onboarding-summary-item">
          <CheckCircleIcon size={18} className="text-emerald" />
          <div>
            <strong>{t('completionStep.dailyTarget')}</strong>{" " + t('completionStep.dailygoalminutesMinutesDay', { dailyGoalMinutes })}</div>
        </div>

        <div className="onboarding-summary-item">
          <CheckCircleIcon size={18} className="text-emerald" />
          <div>
            <strong>{t('completionStep.defaultRecallMode')}</strong>{' '}
            {preferredMode === 'voice' ? t('completionStep.voiceRecall') : t('completionStep.typeCodeRecall')}
          </div>
        </div>

        {profile && profile.subjects.length > 0 && (
          <div className="onboarding-summary-item">
            <CheckCircleIcon size={18} className="text-emerald" />
            <div>
              <strong>{t('completionStep.focusSubjects')}</strong> {profile.subjects.slice(0, 4).join(', ')}
              {profile.subjects.length > 4 ? t('completionStep.valueMore', { value: profile.subjects.length - 4 }) : ''}
            </div>
          </div>
        )}

        <div className="onboarding-summary-item">
          <CheckCircleIcon size={18} className="text-emerald" />
          <div>
            <strong>{t('completionStep.initialExam')}</strong>{' '}
            {createdExamTitle
              ? createdExamTitle
              : t('completionStep.readyToAddYourFirstExam')}
          </div>
        </div>
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('completionStep.back')}</button>
        <button
          type="button"
          className="btn btn--primary onboarding-btn-lg"
          onClick={onFinish}
        >
          <span>{t('completionStep.enterDashboard')}</span>
          <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}
