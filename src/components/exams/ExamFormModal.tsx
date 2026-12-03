import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useRef } from 'react';
import type { FormEvent } from 'react';
import type { ExamItem, ExamFormData, PriorityLevel } from '../../types/exam.ts';
import { addDaysLocalDate, parseLocalDate } from '../../utils/dateUtils.ts';
import { useFocusTrap } from '../../utils/useFocusTrap.ts';
import { CloseIcon, CalendarIcon, ClockIcon } from '../common/Icons.tsx';

interface ExamFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ExamFormData, editingExamId?: string) => boolean;
  examToEdit?: ExamItem | null;
}

interface ExamFormInnerProps {
  examToEdit?: ExamItem | null;
  onClose: () => void;
  onSubmit: (data: ExamFormData, editingExamId?: string) => boolean;
}

function ExamFormInner({ examToEdit, onClose, onSubmit }: ExamFormInnerProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState(() => examToEdit?.title ?? '');
  const [subject, setSubject] = useState(() => examToEdit?.subject ?? '');
  const [examDate, setExamDate] = useState(() => examToEdit?.examDate ?? addDaysLocalDate(7));
  const [examTime, setExamTime] = useState(() => examToEdit?.examTime ?? '');
  const [priority, setPriority] = useState<PriorityLevel>(() => examToEdit?.priority ?? 'medium');

  const [errors, setErrors] = useState<{
    title?: string;
    subject?: string;
    examDate?: string;
    examTime?: string;
  }>({});
  const [submitError, setSubmitError] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useFocusTrap(containerRef, {
    isOpen: true,
    onClose,
    initialFocusRef: titleInputRef,
  });

  const validate = (): boolean => {
    const newErrors: { title?: string; subject?: string; examDate?: string; examTime?: string } = {};

    if (!title.trim()) {
      newErrors.title = 'Exam title is required (e.g., Final Examination).';
    } else if (title.trim().length < 2) {
      newErrors.title = 'Title must be at least 2 characters.';
    }

    if (!subject.trim()) {
      newErrors.subject = 'Subject or Course Code is required (e.g., BIO-101).';
    }

    if (!examDate) {
      newErrors.examDate = 'Examination date is required.';
    } else if (!parseLocalDate(examDate)) {
      newErrors.examDate = 'Please provide a valid date in YYYY-MM-DD format.';
    }

    if (examTime && examTime.trim().length > 0) {
      const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!timeRegex.test(examTime.trim())) {
        newErrors.examTime = 'Please provide a valid 24-hour time format (HH:MM).';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const saved = onSubmit(
      {
        title: title.trim(),
        subject: subject.trim().toUpperCase(),
        examDate,
        examTime: examTime.trim() ? examTime.trim() : undefined,
        priority,
      },
      examToEdit ? examToEdit.id : undefined
    );
    if (saved) onClose();
    else setSubmitError('Unable to save this examination. Resolve the browser storage issue and try again.');
  };

  return (
    <div
      ref={containerRef}
      className="modal-container"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-modal-title"
      aria-describedby="exam-modal-desc"
    >
      <div className="modal-header">
        <div>
          <h2 id="exam-modal-title" className="modal-title">
            {examToEdit ? t('examFormModal.editExamination') : t('examFormModal.scheduleNewExamination')}
          </h2>
          <p id="exam-modal-desc" className="modal-subtitle">
            {examToEdit
              ? t('examFormModal.updateExaminationDateCourseCodeOr')
              : t('examFormModal.defineYourExaminationMilestoneToActivate')}
          </p>
        </div>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label={t('examFormModal.closeDialog')}
        >
          <CloseIcon size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="modal-form" noValidate>
        {submitError && <p className="form-error-msg" role="alert">{translateMessage(t, submitError)}</p>}
        {/* Exam Title */}
        <div className="form-group">
          <label htmlFor="exam-title-input" className="form-label">{t('examFormModal.examinationTitle') + " "}<span className="form-required">*</span>
          </label>
          <input
            id="exam-title-input"
            ref={titleInputRef}
            type="text"
            className={`form-input ${errors.title ? 'form-input--error' : ''}`}
            placeholder={t('examFormModal.eGCognitiveSystemsMemoryFinal')}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
            }}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'exam-title-error' : undefined}
          />
          {errors.title && (
            <span id="exam-title-error" className="form-error-msg" role="alert">
              {translateMessage(t, errors.title)}
            </span>
          )}
        </div>

        {/* Subject & Priority Grid */}
        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="exam-subject-input" className="form-label">{t('examFormModal.subjectCourseCode') + " "}<span className="form-required">*</span>
            </label>
            <input
              id="exam-subject-input"
              type="text"
              className={`form-input ${errors.subject ? 'form-input--error' : ''}`}
              placeholder={t('examFormModal.eGNeuro402')}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
              }}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'exam-subject-error' : undefined}
            />
            {errors.subject && (
              <span id="exam-subject-error" className="form-error-msg" role="alert">
                {translateMessage(t, errors.subject)}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="exam-priority-select" className="form-label">{t('examFormModal.studyPriority') + " "}<span className="form-required">*</span>
            </label>
            <select
              id="exam-priority-select"
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
            >
              <option value="high">{t('examFormModal.highPriorityUrgentFocus')}</option>
              <option value="medium">{t('examFormModal.mediumPriorityStandardPace')}</option>
              <option value="normal">{t('examFormModal.normalSecondaryGoal')}</option>
            </select>
          </div>
        </div>

        {/* Date & Time Grid */}
        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="exam-date-input" className="form-label">
              <CalendarIcon size={14} />
              <span>{t('examFormModal.examinationDate')}</span> <span className="form-required">*</span>
            </label>
            <input
              id="exam-date-input"
              type="date"
              className={`form-input ${errors.examDate ? 'form-input--error' : ''}`}
              value={examDate}
              onChange={(e) => {
                setExamDate(e.target.value);
                if (errors.examDate) setErrors((prev) => ({ ...prev, examDate: undefined }));
              }}
              aria-invalid={Boolean(errors.examDate)}
              aria-describedby={errors.examDate ? 'exam-date-error' : undefined}
            />
            {errors.examDate && (
              <span id="exam-date-error" className="form-error-msg" role="alert">
                {translateMessage(t, errors.examDate)}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="exam-time-input" className="form-label">
              <ClockIcon size={14} />
              <span>{t('examFormModal.optionalExamTime24h')}</span>
            </label>
            <input
              id="exam-time-input"
              type="time"
              className={`form-input ${errors.examTime ? 'form-input--error' : ''}`}
              value={examTime}
              onChange={(e) => {
                setExamTime(e.target.value);
                if (errors.examTime) setErrors((prev) => ({ ...prev, examTime: undefined }));
              }}
              aria-invalid={Boolean(errors.examTime)}
              aria-describedby={errors.examTime ? 'exam-time-error' : undefined}
            />
            {errors.examTime && (
              <span id="exam-time-error" className="form-error-msg" role="alert">
                {translateMessage(t, errors.examTime)}
              </span>
            )}
          </div>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn--outline"
            onClick={onClose}
          >{t('examFormModal.cancel')}</button>
          <button
            type="submit"
            className="btn btn--primary"
          >
            {examToEdit ? t('examFormModal.saveChanges') : t('examFormModal.createExamination')}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ExamFormModal({
  isOpen,
  onClose,
  onSubmit,
  examToEdit,
}: ExamFormModalProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <ExamFormInner
        key={examToEdit?.id ?? 'new-exam'}
        examToEdit={examToEdit}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </div>
  );
}
