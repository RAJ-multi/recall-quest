import { translateMessage } from '../../../i18n/translateMessage.ts';
import { useI18n } from '../../../i18n/useI18n.ts';
import { useState } from 'react';
import type { EducationLevel } from '../../../types/onboarding.ts';
import { ArrowRightIcon } from '../../common/Icons.tsx';

interface ProfileStepProps {
  initialDisplayName: string;
  initialEducationLevel: EducationLevel;
  initialInstitution: string;
  onContinue: (values: {
    displayName: string;
    educationLevel: EducationLevel;
    institution?: string;
  }) => void;
  onBack: () => void;
  onSkip: () => void;
}

const EDUCATION_OPTIONS: { value: EducationLevel; label: string; desc: string }[] = [
  { value: 'high_school', label: 'High School', desc: 'AP, IB, A-Levels, SAT/ACT' },
  { value: 'undergraduate', label: 'Undergraduate', desc: 'Bachelor’s degree & coursework' },
  { value: 'postgraduate', label: 'Postgraduate', desc: 'Master’s, PhD, Medical, Law' },
  { value: 'professional', label: 'Professional', desc: 'Certifications, licensing & career' },
  { value: 'other', label: 'Independent Learner', desc: 'Self-directed study & mastery' },
];

export function ProfileStep({
  initialDisplayName,
  initialEducationLevel,
  initialInstitution,
  onContinue,
  onBack,
  onSkip,
}: ProfileStepProps) {
  const { t } = useI18n();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(initialEducationLevel);
  const [institution, setInstitution] = useState(initialInstitution);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue({
      displayName: displayName.trim() || 'Scholar',
      educationLevel,
      institution: institution.trim() || undefined,
    });
  };

  return (
    <form className="onboarding-step" onSubmit={handleSubmit}>
      <h2 className="onboarding-step__title">{t('profileStep.tellUsAboutYourself')}</h2>
      <p className="onboarding-step__subtitle">{t('profileStep.thisHelpsRecallQuestPersonalizeYour')}</p>

      <div className="onboarding-form-group">
        <label htmlFor="onboarding-name" className="onboarding-label">{t('profileStep.preferredName')}</label>
        <input
          id="onboarding-name"
          type="text"
          className="onboarding-input"
          placeholder={t('profileStep.eGAlex')}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={48}
        />
      </div>

      <div className="onboarding-form-group">
        <span className="onboarding-label">{t('profileStep.educationLevel')}</span>
        <div className="onboarding-option-grid">
          {EDUCATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`onboarding-choice-card ${
                educationLevel === opt.value ? 'onboarding-choice-card--active' : ''
              }`}
              onClick={() => setEducationLevel(opt.value)}
              aria-pressed={educationLevel === opt.value}
            >
              <span className="onboarding-choice-card__title">{translateMessage(t, opt.label)}</span>
              <span className="onboarding-choice-card__desc">{translateMessage(t, opt.desc)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="onboarding-form-group">
        <label htmlFor="onboarding-institution" className="onboarding-label">{t('profileStep.schoolUniversityOrTrack') + " "}<span className="onboarding-optional">{t('profileStep.optional')}</span>
        </label>
        <input
          id="onboarding-institution"
          type="text"
          className="onboarding-input"
          placeholder={t('profileStep.eGUniversityOfMelbourneAws')}
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          maxLength={80}
        />
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('profileStep.back')}</button>
        <div className="onboarding-step__actions-right">
          <button type="button" className="btn btn--ghost" onClick={onSkip}>{t('profileStep.skip')}</button>
          <button type="submit" className="btn btn--primary">
            <span>{t('profileStep.continue')}</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
