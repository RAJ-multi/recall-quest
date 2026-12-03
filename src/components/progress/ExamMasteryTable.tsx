import { useI18n } from '../../i18n/useI18n.ts';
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
  const { t } = useI18n();
  const [expandedExamId, setExpandedExamId] = useState<string | null>(
    examSummaries.length > 0 ? examSummaries[0].examId : null
  );

  const toggleExpand = (examId: string) => {
    setExpandedExamId((prev) => (prev === examId ? null : examId));
  };

  return (
    <Card
      title={t('examMasteryTable.curriculumExamMasteryBreakdown')}
      subtitle={t('examMasteryTable.comparingManualChecklistProgressWithVerified')}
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
                    <span className="exam-mastery-item__meta">{t('examMasteryTable.topicsattemptedinarenaOfTotalsyllabustopicsTopicsTestedIn', { topicsAttemptedInArena: exam.topicsAttemptedInArena, totalSyllabusTopics: exam.totalSyllabusTopics, totalSessions: exam.totalSessions })}</span>
                  </div>
                </div>

                <div className="exam-mastery-item__metrics">
                  {/* Checklist vs Mastery */}
                  <div className="exam-mastery-metric-block">
                    <span className="text-muted-label">{t('examMasteryTable.checklistDone')}</span>
                    <span className="exam-mastery-metric-val">{t('examMasteryTable.syllabuschecklistcompletion', { syllabusChecklistCompletion: exam.syllabusChecklistCompletion })}</span>
                  </div>

                  <div className="exam-mastery-metric-block">
                    <span className="text-muted-label">{t('examMasteryTable.retrievalMastery')}</span>
                    <span className="exam-mastery-metric-val text-emerald">{t('examMasteryTable.masterypercentage', { masteryPercentage: exam.masteryPercentage })}</span>
                  </div>

                  <div className="exam-mastery-metric-block">
                    <span className="text-muted-label">{t('examMasteryTable.accuracy')}</span>
                    <span className="exam-mastery-metric-val">
                      {exam.totalSessions > 0 ? t('examMasteryTable.accuracypercentage', { accuracyPercentage: exam.accuracyPercentage }) : '—'}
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
                    <span>{t('examMasteryTable.syllabusTopic')}</span>
                    <span>{t('examMasteryTable.checklist')}</span>
                    <span>{t('examMasteryTable.conceptsTested')}</span>
                    <span>{t('examMasteryTable.masteredTier3')}</span>
                    <span>{t('examMasteryTable.accuracy')}</span>
                    <span>{t('examMasteryTable.action')}</span>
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
                            <Badge variant="rose" size="sm" icon={<AlertTriangleIcon size={10} />}>{t('examMasteryTable.weakPoint')}</Badge>
                          )}
                        </div>

                        <div>
                          {topic.isSyllabusChecklistCompleted ? (
                            <Badge variant="emerald" size="sm">{t('examMasteryTable.checked')}</Badge>
                          ) : (
                            <Badge variant="neutral" size="sm">{t('examMasteryTable.pending')}</Badge>
                          )}
                        </div>

                        <div>
                          <span className="topic-stat">{t('examMasteryTable.totalconceptstestedCards', { totalConceptsTested: topic.totalConceptsTested })}</span>
                        </div>

                        <div>
                          <span className="topic-stat text-emerald font-semibold">{t('examMasteryTable.masteredconceptscountMastered', { masteredConceptsCount: topic.masteredConceptsCount })}</span>
                        </div>

                        <div>
                          <span className="topic-stat">
                            {topic.totalConceptsTested > 0 ? t('examMasteryTable.accuracypercentage', { accuracyPercentage: topic.accuracyPercentage }) : '—'}
                          </span>
                        </div>

                        <div>
                          {onPracticeTopic && (
                            <button
                              type="button"
                              className="btn btn--outline btn--sm"
                              onClick={() => onPracticeTopic(exam.examId, topic.topicId)}
                            >{t('examMasteryTable.practice')}</button>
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
