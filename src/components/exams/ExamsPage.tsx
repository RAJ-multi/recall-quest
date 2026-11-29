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
    let nextExamLabel = 'None scheduled';
    const upcomingExams = exams
      .map((e) => ({
        exam: e,
        countdown: calculateCountdown(e.examDate, e.examTime, currentTime),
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
  }, [exams, currentTime]);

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
              <ExamsIcon size={13} />
              Syllabus Tracking & Milestones
            </span>
            {hasSampleExams && (
              <span className="sample-data-notice-pill">
                Sample Data Active
              </span>
            )}
          </div>
          <h1 className="exams-page-header__title">My Exams & Syllabi</h1>
          <p className="exams-page-header__subtitle">
            Break syllabi into high-yield checkpoints, monitor dynamic countdowns,
            and reinforce concepts before exam day.
          </p>
        </div>

        <div className="exams-page-header__actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={handleOpenAddModal}
            aria-label="Add new examination"
          >
            <PlusIcon size={18} />
            <span>Add Examination</span>
          </button>
        </div>
      </div>

      {/* Aggregate Metric Chips */}
      <section className="exams-summary-strip" aria-label="Exams Overview Statistics">
        <div className="exams-summary-chip">
          <div className="exams-summary-chip__icon exams-summary-chip__icon--violet">
            <ExamsIcon size={18} />
          </div>
          <div className="exams-summary-chip__data">
            <span className="exams-summary-chip__val">{stats.totalExams}</span>
            <span className="exams-summary-chip__label">Active Exams</span>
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
            <span className="exams-summary-chip__label">Topics Mastered</span>
          </div>
        </div>

        <div className="exams-summary-chip">
          <div className="exams-summary-chip__icon exams-summary-chip__icon--cyan">
            <SparklesIcon size={18} />
          </div>
          <div className="exams-summary-chip__data">
            <span className="exams-summary-chip__val">{stats.averageCompletion}%</span>
            <span className="exams-summary-chip__label">Avg Readiness</span>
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
            <span className="exams-summary-chip__label">Nearest Milestone</span>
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
            placeholder="Filter by exam title or subject code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search examinations"
          />
          {searchQuery && (
            <button
              type="button"
              className="exams-toolbar__clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search query"
            >
              &times;
            </button>
          )}
        </div>

        <div className="exams-toolbar__priority-tabs" role="group" aria-label="Filter by priority">
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'all' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('all')}
          >
            All ({exams.length})
          </button>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'high' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('high')}
          >
            High Priority
          </button>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'medium' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('medium')}
          >
            Moderate
          </button>
          <button
            type="button"
            className={`filter-pill ${priorityFilter === 'normal' ? 'filter-pill--active' : ''}`}
            onClick={() => setPriorityFilter('normal')}
          >
            Normal
          </button>
        </div>

        {hasSampleExams && (
          <div className="exams-toolbar__sample-actions">
            <button
              type="button"
              className="btn btn--outline btn--sm text-rose"
              onClick={() => setIsClearSampleConfirmOpen(true)}
              title="Back up and remove legacy sample data"
            >
              <TrashIcon size={13} />
              <span>Clear Sample Data</span>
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
          <h2 className="exams-zero-state__title">No examinations scheduled yet</h2>
          <p className="exams-zero-state__desc">
            Add your upcoming midterms, finals, or certification exams to activate
            automated dynamic countdowns, syllabus checklists, and spaced recall tracking.
          </p>
          <div className="exams-zero-state__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleOpenAddModal}
            >
              <PlusIcon size={16} />
              <span>Schedule Your First Exam</span>
            </button>
          </div>
        </div>
      ) : filteredExams.length === 0 ? (
        /* Empty State 2: Filters returned 0 results */
        <div className="exams-zero-state">
          <div className="exams-zero-state__icon">
            <SearchIcon size={36} />
          </div>
          <h2 className="exams-zero-state__title">No matching examinations found</h2>
          <p className="exams-zero-state__desc">
            No exams match your current search query "{searchQuery}" or selected priority filter.
          </p>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => {
              setSearchQuery('');
              setPriorityFilter('all');
            }}
          >
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="exams-master-detail-layout">
          {/* Left Column: Exam Cards */}
          <div className="exams-list-column">
            <div className="exams-list-column__header">
              <span className="text-muted-label">
                Scheduled Exams ({filteredExams.length})
              </span>
              <span className="text-muted-tiny">
                Select an exam to manage syllabus
              </span>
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
                <h3>Select an examination</h3>
                <p>
                  Click <strong>Manage Syllabus</strong> on any exam card to view,
                  add, edit and check off individual revision topics.
                </p>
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
        title="Delete Examination"
        description="Are you sure you want to delete this examination? All associated syllabus topics, checklists and readiness records for this exam will be removed."
        confirmLabel="Delete Exam"
        variant="danger"
      />

      {/* Clear Sample Data Confirmation Modal */}
      <ConfirmModal
        isOpen={isClearSampleConfirmOpen}
        onClose={() => setIsClearSampleConfirmOpen(false)}
        onConfirm={onClearSampleData}
        title="Clear Sample Data"
        description="This will remove only uncustomized sample syllabi. Any examinations you have created or customized will be permanently preserved."
        confirmLabel="Clear Sample Syllabi"
        variant="warning"
      />
    </div>
  );
}
