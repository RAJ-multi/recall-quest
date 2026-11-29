import { lazy, Suspense, useState } from 'react';
import type { GameSessionSummary, RecallChallengeCard } from '../../types/game.ts';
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

interface GameSessionSummaryViewProps {
  summary: GameSessionSummary;
  onReplayMissed: (missedCards: RecallChallengeCard[]) => void;
  onStartNewSession: () => void;
  onReturnToLobby: () => void;
}

export function GameSessionSummaryView({
  summary,
  onReplayMissed,
  onStartNewSession,
  onReturnToLobby,
}: GameSessionSummaryViewProps) {
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);

  const durationSec = Math.max(
    1,
    Math.round((new Date(summary.endedAt).getTime() - new Date(summary.startedAt).getTime()) / 1000)
  );

  const toggleExpand = (cardId: string) => {
    setExpandedCardId((prev) => (prev === cardId ? null : cardId));
  };

  const hasMissedCards = summary.missedCards && summary.missedCards.length > 0;

  return (
    <div className="game-summary-view">
      {/* Top Victory / Completion Banner */}
      <Card variant="highlight" className="game-summary-hero">
        <div className="game-summary-hero__inner">
          <div className="game-summary-hero__badge-row">
            <Badge variant="violet" icon={<TrophyIcon size={14} />}>
              Session Completed
            </Badge>
            <Badge variant="neutral" icon={summary.mode === 'code' ? <KeyboardIcon size={14} /> : <VolumeIcon size={14} />}>
              {summary.mode === 'code' ? 'Code Recall Mode' : 'Voice Recall Mode'}
            </Badge>
          </div>

          <h2 className="game-summary-hero__title">
            {summary.accuracyPercentage >= 90
              ? 'Phenomenal Retrieval Session!'
              : summary.accuracyPercentage >= 70
              ? 'Solid Memory Consolidation!'
              : 'Targeted Practice Complete!'}
          </h2>
          <p className="game-summary-hero__desc">
            Practiced {summary.totalCards} concepts from <strong>{summary.examTitle}</strong> ({summary.subject}).
          </p>

          {/* Quick Metrics Bar */}
          <div className="game-summary-stats-grid">
            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val text-violet">{summary.accuracyPercentage}%</span>
              <span className="game-summary-stat-lbl">Accuracy</span>
              <ProgressBar value={summary.accuracyPercentage} height={4} variant={summary.accuracyPercentage >= 80 ? 'emerald' : 'violet'} />
            </div>

            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val text-amber">+{summary.totalXp} XP</span>
              <span className="game-summary-stat-lbl">Quest Experience</span>
              <span className="text-muted-tiny">Added to Level 14</span>
            </div>

            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val text-emerald">
                {summary.correctCount} / {summary.totalCards}
              </span>
              <span className="game-summary-stat-lbl">Mastered Concepts</span>
              <span className="text-muted-tiny">
                {summary.totalCards - summary.correctCount} missed
              </span>
            </div>

            <div className="game-summary-stat-card">
              <span className="game-summary-stat-val">{durationSec}s</span>
              <span className="game-summary-stat-lbl">Total Time</span>
              <span className="text-muted-tiny">~{(durationSec / summary.totalCards).toFixed(1)}s / card</span>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="game-summary-action-row">
            {hasMissedCards && (
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => onReplayMissed(summary.missedCards)}
              >
                <RotateCcwIcon size={18} />
                <span>Replay {summary.missedCards.length} Missed Concepts</span>
              </button>
            )}

            <button
              type="button"
              className={hasMissedCards ? 'btn btn--outline' : 'btn btn--primary btn--lg'}
              onClick={onStartNewSession}
            >
              <span>Play Another Deck</span>
              <ArrowRightIcon size={18} />
            </button>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={onReturnToLobby}
            >
              Return to Arena Lobby
            </button>
          </div>
        </div>
      </Card>

      {/* Embedded session memory coach. Its AI SDK code loads only with the session summary. */}
      <Suspense fallback={<div className="ai-coach-loading" role="status">Loading session coach…</div>}>
        <AiCoachPanel key={summary.sessionId} summary={summary} />
      </Suspense>

      {/* Detailed Card Breakdown List */}
      <Card
        title="Card-by-Card Recall Breakdown"
        subtitle="Review what was presented versus your submitted retrieval"
        icon={<CheckCircleIcon size={20} />}
        variant="default"
        className="game-summary-breakdown-card"
      >
        <ul className="game-summary-attempt-list">
          {summary.attempts.map((attempt, idx) => {
            const isExpanded = expandedCardId === attempt.cardId;
            const evalRes = attempt.evaluation;

            return (
              <li
                key={attempt.cardId || idx}
                className={`game-summary-attempt-item ${
                  evalRes.isExact
                    ? 'game-summary-attempt-item--exact'
                    : evalRes.isCorrect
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
                    {evalRes.isExact ? (
                      <CheckIcon size={16} />
                    ) : evalRes.isCorrect ? (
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
                    {evalRes.isExact ? (
                      <Badge variant="emerald" size="sm">Exact 100%</Badge>
                    ) : evalRes.isCorrect ? (
                      <Badge variant="amber" size="sm">Partial {evalRes.accuracyPercentage}%</Badge>
                    ) : (
                      <Badge variant="rose" size="sm">Missed</Badge>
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
                        <span className="text-muted-label">Target Answer:</span>
                        <p className="text-emerald font-semibold">{attempt.expectedTerm}</p>
                      </div>

                      <div>
                        <span className="text-muted-label">Your Retrieval ({attempt.mode === 'code' ? 'Typed' : 'Spoken'}):</span>
                        <p className={evalRes.isCorrect ? 'text-amber' : 'text-rose'}>
                          {attempt.userResponse || <em className="text-muted">(Blank attempt)</em>}
                        </p>
                      </div>
                    </div>

                    {!evalRes.isExact && evalRes.diffSegments.length > 0 && (
                      <div className="game-summary-attempt-diff">
                        <span className="text-muted-label">Precision Analysis:</span>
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
                      <span className="text-muted-tiny">
                        • Time: {(attempt.timeSpentMs / 1000).toFixed(1)}s • XP: +{evalRes.xpAwarded}
                      </span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
