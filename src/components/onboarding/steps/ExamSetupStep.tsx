import { translateMessage } from '../../../i18n/translateMessage.ts';
import { useI18n } from '../../../i18n/useI18n.ts';
import { useState } from 'react';
import type { ExamFormData, PriorityLevel } from '../../../types/exam.ts';
import { getTodayLocalDateString } from '../../../utils/dateUtils.ts';
import { ArrowRightIcon, ExamsIcon } from '../../common/Icons.tsx';

interface ExamSetupStepProps {
  defaultSubject?: string;
  onCreateExam: (formData: ExamFormData) => void;
  onBack: () => void;
  onSkip: () => void;
}

export function ExamSetupStep({
  defaultSubject,
  onCreateExam,
  onBack,
  onSkip,
}: ExamSetupStepProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(defaultSubject ?? '');
  const [examDate, setExamDate] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('high');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim() || !examDate) {
      setError('Please fill in the exam title, subject, and target date, or skip for now.');
      return;
    }
    setError(null);
    onCreateExam({
      title: title.trim(),
      subject: subject.trim(),
      examDate,
      priority,
    });
  };

  return (
    <form className="onboarding-step" onSubmit={handleSubmit}>
      <div className="onboarding-step__badge-line">
        <ExamsIcon size={18} className="text-violet" />
        <span>{t('examSetupStep.optionalFirstExam')}</span>
      </div>
      <h2 className="onboarding-step__title">{t('examSetupStep.addYourUpcomingExam')}</h2>
      <p className="onboarding-step__subtitle">{t('examSetupStep.scheduleYourFirstExamToActivate')}</p>

      {error && (
        <div className="onboarding-error-banner" role="alert">
          {translateMessage(t, error)}
        </div>
      )}

      <div className="onboarding-form-group">
        <label htmlFor="onboarding-exam-title" className="onboarding-label">{t('examSetupStep.examTitle')}</label>
        <input
          id="onboarding-exam-title"
          type="text"
          className="onboarding-input"
          placeholder={t('examSetupStep.eGDataStructuresMidterm')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
        />
      </div>

      <div className="onboarding-form-row">
        <div className="onboarding-form-group">
          <label htmlFor="onboarding-exam-subject" className="onboarding-label">{t('examSetupStep.subject')}</label>
          <input
            id="onboarding-exam-subject"
            type="text"
            className="onboarding-input"
            placeholder={t('examSetupStep.eGComputerScience')}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={48}
          />
        </div>

        <div className="onboarding-form-group">
          <label htmlFor="onboarding-exam-date" className="onboarding-label">{t('examSetupStep.examDate')}</label>
          <input
            id="onboarding-exam-date"
            type="date"
            className="onboarding-input"
            min={getTodayLocalDateString()}
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
          />
        </div>
      </div>

      <div className="onboarding-form-group">
        <span className="onboarding-label">{t('examSetupStep.priority')}</span>
        <div className="onboarding-priority-row">
          {(['high', 'medium', 'normal'] as PriorityLevel[]).map((level) => (
            <button
              key={level}
              type="button"
              className={`onboarding-chip ${priority === level ? 'onboarding-chip--active' : ''}`}
              onClick={() => setPriority(level)}
              aria-pressed={priority === level}
            >
              {t('examSetupStep.priority.' + level)}
            </button>
          ))}
        </div>
      </div>

      <div className="onboarding-step__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('examSetupStep.back')}</button>
        <div className="onboarding-step__actions-right">
          <button type="button" className="btn btn--ghost" onClick={onSkip}>{t('examSetupStep.skipForNow')}</button>
          <button type="submit" className="btn btn--primary">
            <span>{t('examSetupStep.saveExamContinue')}</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
