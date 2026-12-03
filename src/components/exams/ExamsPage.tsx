import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useMemo } from 'react';
import type { ExamItem, ExamFormData, PriorityLevel } from '../../types/exam.ts';
import {
  calculateCountdown,
  getExamTimestamp,
} from '../../services/examStorage.ts';
import { ExamCard } from './ExamCard.tsx';
import { ExamFormModal } from './ExamFormModal.tsx';
import { SyllabusManager } from './SyllabusManager.tsx';
import { ConfirmModal } from '../common/ConfirmModal.tsx';
import {
  PlusIcon,
  SearchIcon,
  TrashIcon,
  ExamsIcon,
  BookOpenIcon,
  ClockIcon,
  SparklesIcon,
} from '../common/Icons.tsx';

interface ExamsPageProps {
  exams: ExamItem[];
  onSaveExam: (data: ExamFormData, editingExamId?: string) => boolean;
  onDeleteExam: (examId: string) => boolean;
  onUpdateExam: (updatedExam: ExamItem) => boolean;
  onClearSampleData: () => boolean;
  selectedExamId: string | null;
  onSelectExamId: (id: string | null) => void;
  currentTime?: Date;
}

export function ExamsPage({
  exams,
  onSaveExam,
  onDeleteExam,
  onUpdateExam,
  onClearSampleData,
  selectedExamId,
  onSelectExamId,
  currentTime,
}: ExamsPageProps) {
  const { t } = useI18n();
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [examToEdit, setExamToEdit] = useState<ExamItem | null>(null);

  // Confirmation modal states
  const [examIdToDelete, setExamIdToDelete] = useState<string | null>(null);
  const [isClearSampleConfirmOpen, setIsClearSampleConfirmOpen] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | PriorityLevel>('all');

  // Derive only the explicitly selected exam. A null id closes the inspector.
  const selectedExam = useMemo(() => {
    return selectedExamId ? exams.find((e) => e.id === selectedExamId) ?? null : null;
  }, [exams, selectedExamId]);

  // Check if uncustomized sample exams exist
  const hasSampleExams = useMemo(() => {
    return exams.some((e) => e.isSample);
  }, [exams]);

  // Overall Statistics with timestamp-accurate tie breaking
  const stats = useMemo(() => {
    const totalExams = exams.length;
    let totalTopics = 0;
    let completedTopics = 0;

    exams.forEach((exam) => {
      totalTopics += exam.topics.length;
      completedTopics += exam.topics.filter((t) => t.completed).length;
    });

    const averageCompletion =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    // Find nearest upcoming exam sorted by actual timestamp
    let nextExamLabel = t('examsPage.noneScheduled');
    const upcomingExams = exams
      .map((e) => ({
        exam: e,
        countdown: calculateCountdown(e.examDate, e.examTime, currentTime, t),
        timestamp: getExamTimestamp(e),
      }))
      .filter((item) => !item.countdown.isPast)
      .sort((a, b) => a.timestamp - b.timestamp);

    if (upcomingExams.length > 0) {
      const nearest = upcomingExams[0];
      nextExamLabel = `${nearest.exam.subject} (${nearest.countdown.label})`;
    }

    return {
      totalExams,
      totalTopics,
      completedTopics,
      averageCompletion,
      nextExamLabel,
    };
  }, [exams, currentTime, t]);

  // Filtered and sorted exam list.
  // Primary sort: soonest exam first (ascending timestamp).
  // Tie-breaker: newer createdAt first, then stable alphabetical by id.
  const filteredExams = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = exams.filter((exam) => {
      const matchesSearch =
        query === '' ||
        exam.title.toLowerCase().includes(query) ||
        exam.subject.toLowerCase().includes(query);

      const matchesPriority =
        priorityFilter === 'all' || exam.priority === priorityFilter;

      return matchesSearch && matchesPriority;
    });

    return filtered.slice().sort((a, b) => {
      const tsA = getExamTimestamp(a);
      const tsB = getExamTimestamp(b);
      if (tsA !== tsB) return tsA - tsB;
      // Tie-breaker 1: newer createdAt first
      const createdA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const createdB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (createdA !== createdB) return createdB - createdA;
      // Tie-breaker 2: stable alphabetical by id
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }, [exams, searchQuery, priorityFilter]);

  const handleOpenAddModal = () => {
    setExamToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (exam: ExamItem) => {
    setExamToEdit(exam);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = (): boolean => {
    if (examIdToDelete) {
      if (!onDeleteExam(examIdToDelete)) return false;
      setExamIdToDelete(null);
      return true;
    }
    return false;
  };

  return (
    <div className="exams-page-layout">
      {/* Page Header */}
      <div className="exams-page-header">
        <div className="exams-page-header__left">
          <div className="exams-page-header__badge-row">
            <span className="dashboard-footer__badge">
              <ExamsIcon size={13} />{t('examsPage.syllabusTrackingMilestones')}</span>
            {hasSampleExams && (
              <span className="sample-data-notice-pill">{t('examsPage.sampleDataActive')}</span>
            )}
          </div>
          <h1 className="exams-page-header__title">{t('examsPage.myExamsSyllabi')}</h1>
          <p className="exams-page-header__subtitle">{t('examsPage.breakSyllabiIntoHighYieldCheckpoints')}</p>
        </div>

        <div className="exams-page-header__actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={handleOpenAddModal}
            aria-label={t('examsPage.addNewExamination')}
          >
            <PlusIcon size={18} />
            <span>{t('examsPage.addExamination')}</span>
          </button>
        </div>
      </div>

      {/* Aggregate Metric Chips */}
      <section className="exams-summary-strip" aria-label={t('examsPage.examsOverviewStatistics')}>
        <div className="exams-summary-chip">
          <div className="exams-summary-chip__icon exams-summary-chip__icon--violet">
            <ExamsIcon size={18} />
          </div>
          <div className="exams-summary-chip__data">
            <span className="exams-summary-chip__val">{stats.totalExams}</span>
            <span className="exams-summary-chip__label">{t('examsPage.activeExams')}</span>
          </div>
        </div>

        <div className="exams-summary-chip">
          <div className="exams-summary-chip__icon exams-summary-chip__icon--emerald">
            <BookOpenIcon size={18} />
          </div>
          <div className="exams-summary-chip__data">
            <span className="exams-summary-chip__val">
              {stats.completedTopics} / {stats.totalTopics}
            </span>
            <span className="exams-summary-chip__label">{t('examsPage.topicsMastered')}</span>
          </div>
        </div>

        <div className="exams-summary-chip">
          <div className="exams-summary-chip__icon exams-summary-chip__icon--cyan">
            <SparklesIcon size={18} />
          </div>
          <div className="exams-summary-chip__data">
            <span className="exams-summary-chip__val">{t('examsPage.averagecompletion', { averageCompletion: stats.averageCompletion })}</span>
            <span className="exams-summary-chip__label">{t('examsPage.avgReadiness')}</span>
          </div>
        </div>

        <div className="exams-summary-chip">
          <div className="exams-summary-chip__icon exams-summary-chip__icon--amber">
            <ClockIcon size={18} />
          </div>
          <div className="exams-summary-chip__data">
            <span className="exams-summary-chip__val exams-summary-chip__val--sm">
              {stats.nextExamLabel}
            </span>
            <span className="exams-summary-chip__label">{t('examsPage.nearestMilestone')}</span>
          </div>
        </div>
      </section>

      {/* Action, Filter & Search Toolbar */}
      <div className="exams-toolbar">
        <div className="exams-toolbar__search">
          <SearchIcon size={16} />
          <input
            type="text"
            className="exams-toolbar__search-input"
            placeholder={t('examsPage.filterByExamTitleOrSubject')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={t('examsPage.searchExaminations')}
          />
          {searchQuery && (
            <button
              type="button"
              className="exams-toolbar__clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label={t('examsPage.clearSearchQuery')}
            >
              &times;
            </button>
          )}
        </div>

        <div className="exams-toolbar__priority-tabs" role="group" aria-label={t('examsPage.filterByPriority')}>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'all' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('all')}
          >{t('examsPage.allLength', { length: exams.length })}</button>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'high' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('high')}
          >{t('examsPage.highPriority')}</button>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'medium' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('medium')}
          >{t('examsPage.moderate')}</button>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'normal' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('normal')}
          >{t('examsPage.normal')}</button>
        </div>

        {hasSampleExams && (
          <div className="exams-toolbar__sample-actions">
            <button
              type="button"
              className="btn btn--outline btn--sm text-rose"
              onClick={() => setIsClearSampleConfirmOpen(true)}
              title={t('examsPage.backUpAndRemoveLegacySample')}
            >
              <TrashIcon size={13} />
              <span>{t('examsPage.clearSampleData')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content: Two Columns (Exam Cards List + Focused Syllabus Inspector) */}
      {exams.length === 0 ? (
        /* Empty State 1: No exams at all */
        <div className="exams-zero-state">
          <div className="exams-zero-state__icon">
            <ExamsIcon size={42} />
          </div>
          <h2 className="exams-zero-state__title">{t('examsPage.noExaminationsScheduledYet')}</h2>
          <p className="exams-zero-state__desc">{t('examsPage.addYourUpcomingMidtermsFinalsOr')}</p>
          <div className="exams-zero-state__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleOpenAddModal}
            >
              <PlusIcon size={16} />
              <span>{t('examsPage.scheduleYourFirstExam')}</span>
            </button>
          </div>
        </div>
      ) : filteredExams.length === 0 ? (
        /* Empty State 2: Filters returned 0 results */
        <div className="exams-zero-state">
          <div className="exams-zero-state__icon">
            <SearchIcon size={36} />
          </div>
          <h2 className="exams-zero-state__title">{t('examsPage.noMatchingExaminationsFound')}</h2>
          <p className="exams-zero-state__desc">{t('examsPage.noExamsMatchYourCurrentSearch', { searchQuery })}</p>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => {
              setSearchQuery('');
              setPriorityFilter('all');
            }}
          >
            <span>{t('examsPage.resetFilters')}</span>
          </button>
        </div>
      ) : (
        <div className="exams-master-detail-layout">
          {/* Left Column: Exam Cards */}
          <div className="exams-list-column">
            <div className="exams-list-column__header">
              <span className="text-muted-label">{t('examsPage.scheduledExamsLength', { length: filteredExams.length })}</span>
              <span className="text-muted-tiny">{t('examsPage.selectAnExamToManageSyllabus')}</span>
            </div>

            <div className="exams-cards-grid">
              {filteredExams.map((exam) => (
                <ExamCard
                  key={exam.id}
                  exam={exam}
                  isSelected={selectedExam?.id === exam.id}
                  onSelect={(id) => onSelectExamId(id)}
                  onEdit={(e) => handleOpenEditModal(e)}
                  onDelete={(id) => setExamIdToDelete(id)}
                  currentTime={currentTime}
                />
              ))}
            </div>
          </div>

          {/* Right Column: Syllabus Inspector */}
          <div className="exams-syllabus-column">
            {selectedExam ? (
              <SyllabusManager
                key={selectedExam.id}
                exam={selectedExam}
                onUpdateExam={onUpdateExam}
                onClose={() => onSelectExamId(null)}
                currentTime={currentTime}
              />
            ) : (
              <div className="syllabus-selection-placeholder">
                <div className="syllabus-selection-placeholder__icon">
                  <BookOpenIcon size={36} />
                </div>
                <h3>{t('examsPage.selectAnExamination')}</h3>
                <p>{t('examsPage.click') + " "}<strong>{t('examsPage.manageSyllabus')}</strong>{" " + t('examsPage.onAnyExamCardToView')}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Exam Modal */}
      <ExamFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setExamToEdit(null);
        }}
        onSubmit={onSaveExam}
        examToEdit={examToEdit}
      />

      {/* Delete Exam Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(examIdToDelete)}
        onClose={() => setExamIdToDelete(null)}
        onConfirm={handleConfirmDelete}
        title={t('examsPage.deleteExamination')}
        description={t('examsPage.areYouSureYouWantTo')}
        confirmLabel={t('examsPage.deleteExam')}
        variant="danger"
      />

      {/* Clear Sample Data Confirmation Modal */}
      <ConfirmModal
        isOpen={isClearSampleConfirmOpen}
        onClose={() => setIsClearSampleConfirmOpen(false)}
        onConfirm={onClearSampleData}
        title={t('examsPage.clearSampleData')}
        description={t('examsPage.thisWillRemoveOnlyUncustomizedSample')}
        confirmLabel={t('examsPage.clearSampleSyllabi')}
        variant="warning"
      />
    </div>
  );
}
