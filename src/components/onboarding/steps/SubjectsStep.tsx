import { useI18n } from '../../../i18n/useI18n.ts';
import { translateMessage } from '../../../i18n/translateMessage.ts';
import { useState } from 'react';
import { ArrowRightIcon, PlusIcon, XIcon } from '../../common/Icons.tsx';

interface SubjectsStepProps {
  initialSubjects: string[];
  onContinue: (subjects: string[]) => void;
  onBack: () => void;
  onSkip: () => void;
}

const SUGGESTED_SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'Biology',
  'Medicine',
  'Chemistry',
  'Physics',
  'Law',
  'Economics',
  'Psychology',
  'Languages',
  'History',
  'Engineering',
];

export function SubjectsStep({
  initialSubjects,
  onContinue,
  onBack,
  onSkip,
}: SubjectsStepProps) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<string[]>(initialSubjects);
  const [customInput, setCustomInput] = useState('');

  const toggleSubject = (subject: string) => {
    setSelected((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );
  };

  const handleAddCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (!selected.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSelected((prev) => [...prev, trimmed]);
    }
    setCustomInput('');
  };

  const customTags = selected.filter((s) => !SUGGESTED_SUBJECTS.includes(s));

  return (
    <div className="onboarding-step">
      <h2 className="onboarding-step__title">{t('subjectsStep.whatAreYouStudying')}</h2>
      <p className="onboarding-step__subtitle">{t('subjectsStep.pickYourFocusSubjectsOrAdd')}</p>

      <div className="onboarding-chip-grid" role="group" aria-label={t('subjectsStep.suggestedStudySubjects')}>
        {SUGGESTED_SUBJECTS.map((subject) => {
          const isActive = selected.includes(subject);
          return (
            <button
              key={subject}
              type="button"
              className={`onboarding-chip ${isActive ? 'onboarding-chip--active' : ''}`}
              onClick={() => toggleSubject(subject)}
              aria-pressed={isActive}
            >
              {translateMessage(t, subject)}
            </button>
          );
        })}
        {customTags.map((subject) => (
          <button
            key={subject}
            type="button"
            className="onboarding-chip onboarding-chip--active"
            onClick={() => toggleSubject(subject)}
            aria-label={t('subjectsStep.removeSubject', { subject })}
          >
            <span>{subject}</span>
            <XIcon size={13} />
          </button>
        ))}
      </div>

      <div className="onboarding-form-group">
        <label htmlFor="onboarding-custom-subject" className="onboarding-label">{t('subjectsStep.addAnotherSubject')}</label>
        <div className="onboarding-inline-add">
          <input
            id="onboarding-custom-subject"
            type="text"
            className="onboarding-input"
            placeholder={t('subjectsStep.eGNeuroanatomyConstitutionalLaw')}
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            maxLength={40}
          />
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleAddCustom}
            disabled={!customInput.trim()}
          >
            <PlusIcon size={16} />
            <span>{t('subjectsStep.add')}</span>
          </button>
        </div>
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('subjectsStep.back')}</button>
        <div className="onboarding-step__actions-right">
          <button type="button" className="btn btn--ghost" onClick={onSkip}>{t('subjectsStep.skip')}</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onContinue(selected)}
          >
            <span>{t('subjectsStep.continue')}</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
