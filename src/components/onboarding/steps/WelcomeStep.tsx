import { useI18n } from '../../../i18n/useI18n.ts';
import { LogoIcon, BrainIcon, TargetIcon, SparklesIcon, ArrowRightIcon } from '../../common/Icons.tsx';
import { Badge } from '../../common/Badge.tsx';

interface WelcomeStepProps {
  userName?: string;
  isGuest?: boolean;
  onNext: () => void;
}

export function WelcomeStep({ userName, isGuest, onNext }: WelcomeStepProps) {
  const { t } = useI18n();
  const greeting = userName && userName.trim().length > 0 ? `, ${userName.split(' ')[0]}` : '';

  return (
    <div className="onboarding-step">
      <div className="onboarding-welcome__hero">
        <div className="onboarding-welcome__logo-wrap">
          <LogoIcon size={44} />
        </div>
        <Badge variant="violet" icon={<SparklesIcon size={13} />}>
          {isGuest ? t('welcomeStep.offlineGuestWorkspace') : t('welcomeStep.personalLearningEngine')}
        </Badge>
      </div>

      <h1 className="onboarding-step__title">{t('welcomeStep.welcomeToRecallQuestGreeting', { greeting })}</h1>
      <p className="onboarding-step__subtitle">{t('welcomeStep.masterHighStakesExamsThroughActive')}</p>

      <div className="onboarding-feature-grid">
        <div className="onboarding-feature-card">
          <div className="onboarding-feature-card__icon onboarding-feature-card__icon--violet">
            <BrainIcon size={20} />
          </div>
          <div>
            <h3>{t('welcomeStep.activeRecallArena')}</h3>
            <p>{t('welcomeStep.testYourMemoryWithTypedOr')}</p>
          </div>
        </div>

        <div className="onboarding-feature-card">
          <div className="onboarding-feature-card__icon onboarding-feature-card__icon--emerald">
            <TargetIcon size={20} />
          </div>
          <div>
            <h3>{t('welcomeStep.spacedRepetition')}</h3>
            <p>{t('welcomeStep.reviewWeakConceptsRightBeforeForgetting')}</p>
          </div>
        </div>

        <div className="onboarding-feature-card">
          <div className="onboarding-feature-card__icon onboarding-feature-card__icon--amber">
            <SparklesIcon size={20} />
          </div>
          <div>
            <h3>{t('welcomeStep.studyAssistant')}</h3>
            <p>{t('welcomeStep.getPersonalizedGuidanceGroundedInYour')}</p>
          </div>
        </div>
      </div>

      <div className="onboarding-step__actions onboarding-step__actions--end">
        <button type="button" className="btn btn--primary onboarding-btn-lg" onClick={onNext}>
          <span>{t('welcomeStep.getStarted')}</span>
          <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}
