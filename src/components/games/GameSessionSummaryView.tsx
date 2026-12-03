import { formatSeconds } from '../../i18n/format.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { lazy, Suspense, useState } from 'react';
import type { GameSessionSummary, RecallChallengeCard } from '../../types/game.ts';
import { getRecallGrade, getReviewAttempts } from '../../services/recallEvaluator.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import {
  TrophyIcon,
  ZapIcon,
  CheckCircleIcon,
  RotateCcwIcon,
  ArrowRightIcon,
  KeyboardIcon,
  VolumeIcon,
  CheckIcon,
  XIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '../../components/common/Icons.tsx';

const AiCoachPanel = lazy(() => import('./AiCoachPanel.tsx').then((module) => ({
  default: module.AiCoachPanel,
})));

type GameSessionSummaryViewProps = {
  summary: GameSessionSummary;
  storageWarning: string | null;
  onReplayReview: (cards: RecallChallengeCard[]) => void;
  onStartNewSession: () => void;
  onReturnToLobby: () => void;
} & ({ isDemo: true; level?: never } | { isDemo?: false; level: number });

export function GameSessionSummaryView(props: GameSessionSummaryViewProps) {
  return <SessionSummary key={props.summary.sessionId} {...props} />;
}

function SessionSummary({
  summary,
  level,
  isDemo = false,
  storageWarning,
  onReplayReview,
  onStartNewSession,
  onReturnToLobby,
}: GameSessionSummaryViewProps) {
  const { t, language } = useI18n();
  const [practicing, setPracticing] = useState(false);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);

  const durationSec = Math.max(
    1,
    Math.round((new Date(summary.endedAt).getTime() - new Date(summary.startedAt).getTime()) / 1000)
  );

  const toggleExpand = (cardId: string) => {
    setExpandedCardId((prev) => (prev === cardId ? null : cardId));
  };

  const reviewCards = getReviewAttempts(summary.attempts).map(({ card }) => card);
  const missedCount = summary.totalCards - summary.correctCount - (summary.partialCount ?? 0);

  return (
    <div className="game-summary-view">
      {/* Top Victory / Completion Banner */}
      {!practicing && <Card variant="highlight" className="game-summary-hero">
        <div className="game-summary-hero__inner">
          <div className="game-summary-hero__badge-row">
            <Badge variant="violet" icon={<TrophyIcon size={14} />}>{t('gameSessionSummaryView.sessionCompleted')}</Badge>
            <Badge variant="neutral" icon={summary.mode === 'code' ? <KeyboardIcon size={14} /> : <VolumeIcon size={14} />}>
              {summary.mode === 'code' ? t('gameSessionSummaryView.codeRecallMode') : t('gameSessionSummaryView.voiceRecallMode')}
            </Badge>
          </div>

          <h2 className="game-summary-hero__title">
            {summary.accuracyPercentage >= 90
              ? t('gameSessionSummaryView.phenomenalRetrievalSession')
              : summary.accuracyPercentage >= 70
              ? t('gameSessionSummaryView.solidMemoryConsolidation')
              : t('gameSessionSummaryView.targetedPracticeComplete')}
          </h2>
          <p className="game-summary-hero__desc">{t('gameSessionSummaryView.practicedTotalcardsConceptsFrom', { totalCards: summary.totalCards }) + " "}<strong>{summary.examTitle}</strong> ({summary.subject}).
          </p>

          {/* Quick Metrics Bar */}
          <div className={`game-summary-stats-grid${isDemo ? ' game-summary-stats-grid--demo' : ''}`}>
            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val text-violet">{t('gameSessionSummaryView.accuracypercentage', { accuracyPercentage: summary.accuracyPercentage })}</span>
              <span className="game-summary-stat-lbl">{t('gameSessionSummaryView.accuracy')}</span>
              <ProgressBar value={summary.accuracyPercentage} height={4} variant={summary.accuracyPercentage >= 80 ? 'emerald' : 'violet'} />
            </div>

            {!isDemo && (
              <div className="game-summary-stat-card">
                <span className="game-summary-stat-val text-amber">{t('gameSessionSummaryView.totalxpXp', { totalXp: summary.totalXp })}</span>
                <span className="game-summary-stat-lbl">{t('gameSessionSummaryView.questExperience')}</span>
                <span className="text-muted-tiny">{t('gameSessionSummaryView.levelLevel', { level })}</span>
              </div>
            )}

            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val text-emerald">
                {summary.correctCount} / {summary.totalCards}
              </span>
              <span className="game-summary-stat-lbl">{t('gameSessionSummaryView.correctAnswers')}</span>
              <span className="text-muted-tiny">
                {summary.partialCount !== undefined && t('gameSessionSummaryView.partialcountPartial', { partialCount: summary.partialCount })}{t('gameSessionSummaryView.missedcountMissed', { missedCount })}</span>
            </div>

            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val">{formatSeconds(durationSec, language)}</span>
              <span className="game-summary-stat-lbl">{t('gameSessionSummaryView.totalTime')}</span>
              <span className="text-muted-tiny">{t('gameSessionSummaryView.valueSCard', { value: new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(durationSec / summary.totalCards) })}</span>
            </div>
          </div>

          {storageWarning && <p role="alert">{storageWarning}</p>}

          {/* Primary Action Buttons */}
          <div className="game-summary-action-row">
            {reviewCards.length > 0 && (
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => onReplayReview(reviewCards)}
              >
                <RotateCcwIcon size={18} />
                <span>{t('gameSessionSummaryView.replayLengthToReview', { length: reviewCards.length })}</span>
              </button>
            )}

            <button
              type="button"
              className={reviewCards.length ? 'btn btn--outline' : 'btn btn--primary btn--lg'}
              onClick={onStartNewSession}
            >
              <span>{isDemo ? t('gameSessionSummaryView.restartSampleDeck') : t('gameSessionSummaryView.playAnotherDeck')}</span>
              <ArrowRightIcon size={18} />
            </button>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={onReturnToLobby}
            >
              {isDemo ? t('gameSessionSummaryView.exitDemo') : t('gameSessionSummaryView.returnToArenaLobby')}
            </button>
          </div>
        </div>
      </Card>}

      {/* Embedded session memory coach. Its AI SDK code loads only with the session summary. */}
      <Suspense fallback={<div className="ai-coach-loading" role="status">{t('gameSessionSummaryView.loadingSessionCoach')}</div>}>
        <AiCoachPanel summary={summary} onPracticeChange={setPracticing} />
      </Suspense>

      {/* Detailed Card Breakdown List */}
      {!practicing && <Card
        title={t('gameSessionSummaryView.cardByCardRecallBreakdown')}
        subtitle={t('gameSessionSummaryView.reviewWhatWasPresentedVersusYour')}
        icon={<CheckCircleIcon size={20} />}
        variant="default"
        className="game-summary-breakdown-card"
      >
        <ul className="game-summary-attempt-list">
          {summary.attempts.map((attempt, idx) => {
            const isExpanded = expandedCardId === attempt.cardId;
            const evalRes = attempt.evaluation;
            const grade = getRecallGrade(evalRes);

            return (
              <li
                key={attempt.cardId || idx}
                className={`game-summary-attempt-item ${
                  grade === 'correct'
                    ? 'game-summary-attempt-item--exact'
                    : grade === 'partial'
                    ? 'game-summary-attempt-item--partial'
                    : 'game-summary-attempt-item--incorrect'
                }`}
              >
                <div
                  className="game-summary-attempt-item__header"
                  onClick={() => toggleExpand(attempt.cardId)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                >
                  <div className="game-summary-attempt-item__status-icon">
                    {grade === 'correct' ? (
                      <CheckIcon size={16} />
                    ) : grade === 'partial' ? (
                      <ZapIcon size={16} />
                    ) : (
                      <XIcon size={16} />
                    )}
                  </div>

                  <div className="game-summary-attempt-item__term-group">
                    <span className="game-summary-attempt-item__term">{attempt.expectedTerm}</span>
                    <span className="game-summary-attempt-item__prompt">{attempt.card.prompt}</span>
                  </div>

                  <div className="game-summary-attempt-item__badges">
                    {grade === 'correct' ? (
                      <Badge variant="emerald" size="sm">{t('gameSessionSummaryView.exact100')}</Badge>
                    ) : grade === 'partial' ? (
                      <Badge variant="amber" size="sm">{t('gameSessionSummaryView.partial')}{'grade' in evalRes ? t('gameSessionSummaryView.50Credit') : ''}</Badge>
                    ) : (
                      <Badge variant="rose" size="sm">{t('gameSessionSummaryView.missed')}</Badge>
                    )}
                    <span className="game-summary-attempt-item__expand-arrow">
                      {isExpanded ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
                    </span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="game-summary-attempt-item__body">
                    <div className="game-summary-attempt-detail-grid">
                      <div>
                        <span className="text-muted-label">{t('gameSessionSummaryView.targetAnswer')}</span>
                        <p className="text-emerald font-semibold">{attempt.expectedTerm}</p>
                      </div>

                      <div>
                        <span className="text-muted-label">{t('gameSessionSummaryView.yourRetrieval')}{attempt.mode === 'code' ? t('gameSessionSummaryView.typed') : t('gameSessionSummaryView.spoken')}):</span>
                        <p className={grade === 'correct' ? 'text-emerald' : grade === 'partial' ? 'text-amber' : 'text-rose'}>
                          {attempt.userResponse || <em className="text-muted">{t('gameSessionSummaryView.blankAttempt')}</em>}
                        </p>
                      </div>
                    </div>

                    {grade !== 'correct' && evalRes.diffSegments.length > 0 && (
                      <div className="game-summary-attempt-diff">
                        <span className="text-muted-label">{t('gameSessionSummaryView.precisionAnalysis')}</span>
                        <div className="game-diff-chips">
                          {evalRes.diffSegments.map((segment, segIdx) => (
                            <span
                              key={segIdx}
                              className={`game-diff-chip game-diff-chip--${segment.type}`}
                            >
                              {segment.value}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="game-summary-attempt-feedback">
                      <span className="text-muted-tiny">{evalRes.feedbackMessage}</span>
                      <span className="text-muted-tiny">{t('gameSessionSummaryView.timeValueS', { value: new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(attempt.timeSpentMs / 1000) })}{!isDemo && t('gameSessionSummaryView.xpXpawarded', { xpAwarded: evalRes.xpAwarded })}
                      </span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>}
    </div>
  );
}
