import { useState } from 'react';
import type { GameSessionSummary, GameMode } from '../../types/game.ts';
import { getRecallGrade } from '../../services/recallEvaluator.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import {
  HistoryIcon,
  KeyboardIcon,
  VolumeIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CheckIcon,
  XIcon,
  ZapIcon,
} from '../common/Icons.tsx';

interface SessionHistoryTableProps {
  sessions: GameSessionSummary[];
}

export function SessionHistoryTable({ sessions }: SessionHistoryTableProps) {
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const filteredSessions = sessions.filter((s) => {
    if (modeFilter === 'all') return true;
    return s.mode === modeFilter;
  });

  const toggleExpand = (sessionId: string) => {
    setExpandedSessionId((prev) => (prev === sessionId ? null : sessionId));
  };

  if (sessions.length === 0) {
    return (
      <Card
        title="Session History Log"
        subtitle="Chronological audit of every completed recall sprint"
        icon={<HistoryIcon size={20} />}
        variant="default"
        className="session-history-card"
      >
        <div className="analytics-empty-inline">
          <p>No completed recall sessions recorded yet. Launch a session in the Arena to start logging history.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Session History Log"
      subtitle="Chronological audit of every completed recall sprint"
      icon={<HistoryIcon size={20} />}
      headerAction={
        <div className="session-history-filter-pills" role="group" aria-label="Filter by Mode">
          <button
            type="button"
            className={`session-filter-pill ${modeFilter === 'all' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setModeFilter('all')}
          >
            All ({sessions.length})
          </button>
          <button
            type="button"
            className={`session-filter-pill ${modeFilter === 'code' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setModeFilter('code')}
          >
            Code Recall
          </button>
          <button
            type="button"
            className={`session-filter-pill ${modeFilter === 'voice' ? 'session-filter-pill--active' : ''}`}
            onClick={() => setModeFilter('voice')}
          >
            Voice Recall
          </button>
        </div>
      }
      variant="default"
      className="session-history-card"
    >
      <div className="session-history-table-wrap">
        <div className="session-history-list">
          {filteredSessions.map((session) => {
            const isExpanded = expandedSessionId === session.sessionId;
            const durationSec = Math.max(
              1,
              Math.round(
                (new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000
              )
            );
            const dateStr = new Date(session.startedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={session.sessionId}
                className={`session-history-row ${
                  isExpanded ? 'session-history-row--expanded' : ''
                }`}
              >
                <div
                  className="session-history-row__summary"
                  onClick={() => toggleExpand(session.sessionId)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                >
                  <div className="session-history-row__main">
                    <div className="session-history-row__mode-badge">
                      {session.mode === 'code' ? (
                        <span title="Code Recall">
                          <KeyboardIcon size={16} />
                        </span>
                      ) : (
                        <span title="Voice Recall">
                          <VolumeIcon size={16} />
                        </span>
                      )}
                    </div>
                    <div className="session-history-row__text">
                      <span className="session-history-row__title">
                        {session.subject} • {session.topicTitle ?? session.examTitle}
                      </span>
                      <span className="session-history-row__date">{dateStr}</span>
                    </div>
                  </div>

                  <div className="session-history-row__stats">
                    <span className="session-history-row__stat">
                      <strong>{session.totalCards}</strong> cards
                    </span>

                    <span
                      className={`session-history-row__stat font-semibold ${
                        session.accuracyPercentage >= 80
                          ? 'text-emerald'
                          : session.accuracyPercentage >= 65
                          ? 'text-amber'
                          : 'text-rose'
                      }`}
                    >
                      {session.accuracyPercentage}%
                    </span>

                    <span className="session-history-row__stat text-muted">
                      {durationSec}s
                    </span>

                    <span className="session-history-row__arrow">
                      {isExpanded ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
                    </span>
                  </div>
                </div>

                {/* Expanded Attempt Breakdown */}
                {isExpanded && (
                  <div className="session-history-row__details">
                    <div className="session-history-attempts-header">
                      <span>Target Concept</span>
                      <span>Your Response</span>
                      <span>Status</span>
                      <span>Diff / Precision</span>
                    </div>

                    <div className="session-history-attempts-list">
                      {session.attempts.map((attempt, idx) => (
                        <div key={idx} className="session-history-attempt-item">
                          <span className="attempt-expected font-semibold">
                            {attempt.expectedTerm}
                          </span>
                          <span className="attempt-user">
                            {attempt.userResponse || <em className="text-muted">(Blank)</em>}
                          </span>
                          <span className="attempt-badge">
                            {getRecallGrade(attempt.evaluation) === 'correct' ? (
                              <Badge variant="emerald" size="sm" icon={<CheckIcon size={10} />}>
                                Exact
                              </Badge>
                            ) : getRecallGrade(attempt.evaluation) === 'partial' ? (
                              <Badge variant="amber" size="sm" icon={<ZapIcon size={10} />}>
                                Partial
                              </Badge>
                            ) : (
                              <Badge variant="rose" size="sm" icon={<XIcon size={10} />}>
                                Missed
                              </Badge>
                            )}
                          </span>
                          <div className="attempt-diff-chips">
                            {attempt.evaluation.diffSegments.map((segment, segIdx) => (
                              <span
                                key={segIdx}
                                className={`attempt-diff-chip attempt-diff-chip--${segment.type}`}
                              >
                                {segment.value}
                              </span>
                            ))}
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
      </div>
    </Card>
  );
}
