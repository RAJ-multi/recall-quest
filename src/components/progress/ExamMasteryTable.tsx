import { useState } from 'react';
import type { ExamMasterySummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import {
  BookOpenIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  AlertTriangleIcon,
} from '../common/Icons.tsx';

interface ExamMasteryTableProps {
  examSummaries: ExamMasterySummary[];
  onPracticeTopic?: (examId: string, topicId: string) => void;
}

export function ExamMasteryTable({ examSummaries, onPracticeTopic }: ExamMasteryTableProps) {
  const [expandedExamId, setExpandedExamId] = useState<string | null>(
    examSummaries.length > 0 ? examSummaries[0].examId : null
  );

  const toggleExpand = (examId: string) => {
    setExpandedExamId((prev) => (prev === examId ? null : examId));
  };

  return (
    <Card
      title="Curriculum & Exam Mastery Breakdown"
      subtitle="Comparing manual checklist progress with verified Arena recall consolidation"
      icon={<BookOpenIcon size={20} />}
      variant="default"
      className="exam-mastery-card"
    >
      <div className="exam-mastery-list">
        {examSummaries.map((exam) => {
          const isExpanded = expandedExamId === exam.examId;

          return (
            <div
              key={exam.examId}
              className={`exam-mastery-item ${isExpanded ? 'exam-mastery-item--expanded' : ''}`}
            >
              {/* Header Row */}
              <div
                className="exam-mastery-item__header"
                onClick={() => toggleExpand(exam.examId)}
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
              >
                <div className="exam-mastery-item__info">
                  <div className="exam-mastery-item__subject-badge">
                    {exam.subject}
                  </div>
                  <div className="exam-mastery-item__title-group">
                    <h3 className="exam-mastery-item__title">{exam.examTitle}</h3>
                    <span className="exam-mastery-item__meta">
                      {exam.topicsAttemptedInArena} of {exam.totalSyllabusTopics} topics tested in Arena • {exam.totalSessions} sessions
                    </span>
                  </div>
                </div>

                <div className="exam-mastery-item__metrics">
                  {/* Checklist vs Mastery */}
                  <div className="exam-mastery-metric-block">
                    <span className="text-muted-label">Checklist Done</span>
                    <span className="exam-mastery-metric-val">{exam.syllabusChecklistCompletion}%</span>
                  </div>

                  <div className="exam-mastery-metric-block">
                    <span className="text-muted-label">Retrieval Mastery</span>
                    <span className="exam-mastery-metric-val text-emerald">
                      {exam.masteryPercentage}%
                    </span>
                  </div>

                  <div className="exam-mastery-metric-block">
                    <span className="text-muted-label">Accuracy</span>
                    <span className="exam-mastery-metric-val">
                      {exam.totalSessions > 0 ? `${exam.accuracyPercentage}%` : '—'}
                    </span>
                  </div>

                  <span className="exam-mastery-expand-icon">
                    {isExpanded ? <ChevronUpIcon size={18} /> : <ChevronDownIcon size={18} />}
                  </span>
                </div>
              </div>

              {/* Expandable Topic Level Breakdown */}
              {isExpanded && (
                <div className="exam-mastery-topics-panel">
                  <div className="exam-mastery-topics-header">
                    <span>Syllabus Topic</span>
                    <span>Checklist</span>
                    <span>Concepts Tested</span>
                    <span>Mastered (Tier 3)</span>
                    <span>Accuracy</span>
                    <span>Action</span>
                  </div>

                  <div className="exam-mastery-topics-list">
                    {exam.topicSummaries.map((topic) => (
                      <div
                        key={topic.topicId}
                        className={`exam-mastery-topic-row ${
                          topic.isWeakTopic ? 'exam-mastery-topic-row--weak' : ''
                        }`}
                      >
                        <div className="exam-mastery-topic-title-cell">
                          <span className="topic-name">{topic.topicTitle}</span>
                          {topic.isWeakTopic && (
                            <Badge variant="rose" size="sm" icon={<AlertTriangleIcon size={10} />}>
                              Weak Point
                            </Badge>
                          )}
                        </div>

                        <div>
                          {topic.isSyllabusChecklistCompleted ? (
                            <Badge variant="emerald" size="sm">
                              Checked
                            </Badge>
                          ) : (
                            <Badge variant="neutral" size="sm">
                              Pending
                            </Badge>
                          )}
                        </div>

                        <div>
                          <span className="topic-stat">{topic.totalConceptsTested} cards</span>
                        </div>

                        <div>
                          <span className="topic-stat text-emerald font-semibold">
                            {topic.masteredConceptsCount} mastered
                          </span>
                        </div>

                        <div>
                          <span className="topic-stat">
                            {topic.totalConceptsTested > 0 ? `${topic.accuracyPercentage}%` : '—'}
                          </span>
                        </div>

                        <div>
                          {onPracticeTopic && (
                            <button
                              type="button"
                              className="btn btn--outline btn--sm"
                              onClick={() => onPracticeTopic(exam.examId, topic.topicId)}
                            >
                              Practice
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
