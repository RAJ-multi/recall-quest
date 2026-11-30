import { LogoIcon, BrainIcon, TargetIcon, SparklesIcon, ArrowRightIcon } from '../../common/Icons.tsx';
import { Badge } from '../../common/Badge.tsx';

interface WelcomeStepProps {
  userName?: string;
  isGuest?: boolean;
  onNext: () => void;
}

export function WelcomeStep({ userName, isGuest, onNext }: WelcomeStepProps) {
  const greeting = userName && userName.trim().length > 0 ? `, ${userName.split(' ')[0]}` : '';

  return (
    <div className="onboarding-step">
      <div className="onboarding-welcome__hero">
        <div className="onboarding-welcome__logo-wrap">
          <LogoIcon size={44} />
        </div>
        <Badge variant="violet" icon={<SparklesIcon size={13} />}>
          {isGuest ? 'Offline Guest Workspace' : 'Personal Learning Engine'}
        </Badge>
      </div>

      <h1 className="onboarding-step__title">
        Welcome to Recall Quest{greeting}
      </h1>
      <p className="onboarding-step__subtitle">
        Master high-stakes exams through active retrieval, adaptive spaced repetition, and focused recall sprints. Let&apos;s tailor your workspace in under a minute.
      </p>

      <div className="onboarding-feature-grid">
        <div className="onboarding-feature-card">
          <div className="onboarding-feature-card__icon onboarding-feature-card__icon--violet">
            <BrainIcon size={20} />
          </div>
          <div>
            <h3>Active Recall Arena</h3>
            <p>Test your memory with typed or voice-driven retrieval sprints.</p>
          </div>
        </div>

        <div className="onboarding-feature-card">
          <div className="onboarding-feature-card__icon onboarding-feature-card__icon--emerald">
            <TargetIcon size={20} />
          </div>
          <div>
            <h3>Spaced Repetition</h3>
            <p>Review weak concepts right before forgetting curves drop.</p>
          </div>
        </div>

        <div className="onboarding-feature-card">
          <div className="onboarding-feature-card__icon onboarding-feature-card__icon--amber">
            <SparklesIcon size={20} />
          </div>
          <div>
            <h3>Study Assistant</h3>
            <p>Get personalized guidance grounded in your real exam readiness.</p>
          </div>
        </div>
      </div>

      <div className="onboarding-step__actions onboarding-step__actions--end">
        <button type="button" className="btn btn--primary onboarding-btn-lg" onClick={onNext}>
          <span>Get Started</span>
          <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}
