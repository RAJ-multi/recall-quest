import { useI18n } from '../../../i18n/useI18n.ts';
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
  const { t } = useI18n();
  const [mode, setMode] = useState<GameMode>(initialMode);

  return (
    <div className="onboarding-step">
      <h2 className="onboarding-step__title">{t('recallModeStep.chooseYourPreferredRecallMode')}</h2>
      <p className="onboarding-step__subtitle">{t('recallModeStep.pickYourDefaultMemoryArenaExperience')}</p>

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
            <span className="onboarding-choice-card__title">{t('recallModeStep.typeCodeRecall')}</span>
          </div>
          <span className="onboarding-choice-card__desc">{t('recallModeStep.bestForQuietStudySpacesTechnical')}</span>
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
            <span className="onboarding-choice-card__title">{t('recallModeStep.voiceRecall')}</span>
          </div>
          <span className="onboarding-choice-card__desc">{t('recallModeStep.explainConceptsOutLoudUsingSpeech')}</span>
        </button>
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('recallModeStep.back')}</button>
        <div className="onboarding-step__actions-right">
          <button type="button" className="btn btn--ghost" onClick={onSkip}>{t('recallModeStep.skip')}</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onContinue(mode)}
          >
            <span>{t('recallModeStep.continue')}</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
