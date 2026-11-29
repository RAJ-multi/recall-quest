import { useState } from 'react';
import { ArrowRightIcon, ClockIcon } from '../../common/Icons.tsx';

interface GoalStepProps {
  initialGoalMinutes: number;
  onContinue: (minutes: number) => void;
  onBack: () => void;
  onSkip: () => void;
}

const GOAL_OPTIONS = [
  { minutes: 15, label: '15 mins / day', desc: 'Light & consistent daily habit' },
  { minutes: 30, label: '30 mins / day', desc: 'Balanced exam preparation' },
  { minutes: 45, label: '45 mins / day', desc: 'Deep active recall focus' },
  { minutes: 60, label: '60 mins / day', desc: 'Intensive mastery sprint' },
];

export function GoalStep({
  initialGoalMinutes,
  onContinue,
  onBack,
  onSkip,
}: GoalStepProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<number>(initialGoalMinutes || 30);

  return (
    <div className="onboarding-step">
      <h2 className="onboarding-step__title">Set your daily study goal</h2>
      <p className="onboarding-step__subtitle">
        Short, consistent recall sessions outperform cramming. This syncs directly with your Settings.
      </p>

      <div className="onboarding-option-grid onboarding-option-grid--2col">
        {GOAL_OPTIONS.map((opt) => {
          const isActive = selectedMinutes === opt.minutes;
          return (
            <button
              key={opt.minutes}
              type="button"
              className={`onboarding-choice-card ${
                isActive ? 'onboarding-choice-card--active' : ''
              }`}
              onClick={() => setSelectedMinutes(opt.minutes)}
              aria-pressed={isActive}
            >
              <div className="onboarding-choice-card__header">
                <ClockIcon size={18} />
                <span className="onboarding-choice-card__title">{opt.label}</span>
              </div>
              <span className="onboarding-choice-card__desc">{opt.desc}</span>
            </button>
          );
        })}
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          Back
        </button>
        <div className="onboarding-step__actions-right">
          <button type="button" className="btn btn--ghost" onClick={onSkip}>
            Skip
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onContinue(selectedMinutes)}
          >
            <span>Continue</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
