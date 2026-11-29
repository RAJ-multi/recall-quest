import { useState } from 'react';
import type { GameMode } from '../../../types/game.ts';
import { ArrowRightIcon, KeyboardIcon, MicIcon } from '../../common/Icons.tsx';

interface RecallModeStepProps {
  initialMode: GameMode;
  onContinue: (mode: GameMode) => void;
  onBack: () => void;
  onSkip: () => void;
}

export function RecallModeStep({
  initialMode,
  onContinue,
  onBack,
  onSkip,
}: RecallModeStepProps) {
  const [mode, setMode] = useState<GameMode>(initialMode);

  return (
    <div className="onboarding-step">
      <h2 className="onboarding-step__title">Choose your preferred recall mode</h2>
      <p className="onboarding-step__subtitle">
        Pick your default Memory Arena experience. You can switch modes anytime before a sprint.
      </p>

      <div className="onboarding-option-grid onboarding-option-grid--2col">
        <button
          type="button"
          className={`onboarding-choice-card onboarding-choice-card--tall ${
            mode === 'code' ? 'onboarding-choice-card--active' : ''
          }`}
          onClick={() => setMode('code')}
          aria-pressed={mode === 'code'}
        >
          <div className="onboarding-choice-card__header">
            <KeyboardIcon size={20} />
            <span className="onboarding-choice-card__title">Type &amp; Code Recall</span>
          </div>
          <span className="onboarding-choice-card__desc">
            Best for quiet study spaces, technical definitions, formulas, and precise syntax.
          </span>
        </button>

        <button
          type="button"
          className={`onboarding-choice-card onboarding-choice-card--tall ${
            mode === 'voice' ? 'onboarding-choice-card--active' : ''
          }`}
          onClick={() => setMode('voice')}
          aria-pressed={mode === 'voice'}
        >
          <div className="onboarding-choice-card__header">
            <MicIcon size={20} />
            <span className="onboarding-choice-card__title">Voice Recall</span>
          </div>
          <span className="onboarding-choice-card__desc">
            Explain concepts out loud using speech recognition to simulate oral exams and Feynman recall.
          </span>
        </button>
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
            onClick={() => onContinue(mode)}
          >
            <span>Continue</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
