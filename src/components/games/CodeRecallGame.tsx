import { useState, useEffect } from 'react';
import type { RecallChallengeCard, RecallAttempt, GameSessionSummary } from '../../types/game.ts';
import { evaluateRecallAnswer } from '../../services/recallEvaluator.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import {
  KeyboardIcon,
  ClockIcon,
  CheckIcon,
  XIcon,
  SparklesIcon,
  ArrowRightIcon,
  ZapIcon,
  BrainIcon,
} from '../common/Icons.tsx';

interface CodeRecallGameProps {
  deck: RecallChallengeCard[];
  memorizeSeconds: number;
  onSessionComplete: (summary: GameSessionSummary) => void;
  onCancel: () => void;
}

interface CodeRecallCardViewProps {
  card: RecallChallengeCard;
  cardIndex: number;
  totalCards: number;
  memorizeSeconds: number;
  onCardAttempt: (attempt: RecallAttempt) => void;
}

type StepState = 'memorizing' | 'recalling' | 'evaluating';

function CodeRecallCardView({
  card,
  cardIndex,
  totalCards,
  memorizeSeconds,
  onCardAttempt,
}: CodeRecallCardViewProps) {
  const [step, setStep] = useState<StepState>('memorizing');
  const [secondsLeft, setSecondsLeft] = useState(memorizeSeconds);
  const [userTyped, setUserTyped] = useState('');
  const [attempt, setAttempt] = useState<RecallAttempt | null>(null);
  const [cardRecallStartTime, setCardRecallStartTime] = useState<number>(0);

  // Memorization countdown timer
  useEffect(() => {
    if (step !== 'memorizing') return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setStep('recalling');
          setCardRecallStartTime(Date.now());
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [step]);

  const handleSkipMemorize = () => {
    setStep('recalling');
    setCardRecallStartTime(Date.now());
  };

  const handleSubmitRecall = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (step !== 'recalling') return;

    const timeSpentMs = Math.max(500, Date.now() - (cardRecallStartTime || Date.now()));
    const evaluation = evaluateRecallAnswer(card.term, userTyped, 'code');

    const resultAttempt: RecallAttempt = {
      cardId: card.id,
      card,
      expectedTerm: card.term,
      userResponse: userTyped,
      mode: 'code',
      evaluation,
      timeSpentMs,
      timestamp: new Date().toISOString(),
    };

    setAttempt(resultAttempt);
    setStep('evaluating');
    if (evaluation.isCorrect) {
      soundEffects.playSuccess();
    } else {
      soundEffects.playError();
    }
  };

  const handleAdvance = () => {
    if (attempt) {
      onCardAttempt(attempt);
    }
  };

  // Keyboard shortcut: Enter on evaluation advances
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && step === 'evaluating') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const memorizeRatio = (secondsLeft / memorizeSeconds) * 100;

  return (
    <Card variant="highlight" className="game-play-card">
      {/* Phase 1: Memorization */}
      {step === 'memorizing' && (
        <div className="game-phase game-phase--memorize">
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--memorize">
              <ClockIcon size={14} /> Memorize Phase
            </span>
            <span className="game-phase__timer-display">
              Hiding in <strong>{secondsLeft}s</strong>
            </span>
          </div>

          <div className="memorize-timer-bar">
            <div
              className="memorize-timer-bar__fill"
              style={{ width: `${memorizeRatio}%` }}
            />
          </div>

          <div className="game-phase__prompt">
            <span className="text-muted-label">Prompt</span>
            <p className="game-phase__prompt-text">{card.prompt}</p>
          </div>

          <div className="game-concept-reveal-box">
            <span className="game-concept-reveal-box__label">Target Concept:</span>
            <h2 className="game-concept-reveal-box__term">{card.term}</h2>
            {card.contextNotes && (
              <p className="game-concept-reveal-box__notes">
                <BrainIcon size={16} /> {card.contextNotes}
              </p>
            )}
          </div>

          <div className="game-phase__action-bar">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleSkipMemorize}
            >
              <span>Ready to Recall Now</span>
              <ArrowRightIcon size={16} />
            </button>
            <span className="text-muted-tiny">
              Tip: Commit the spelling and sequence to working memory before the timer expires.
            </span>
          </div>
        </div>
      )}

      {/* Phase 2: Recall by Typing */}
      {step === 'recalling' && (
        <form className="game-phase game-phase--recall" onSubmit={handleSubmitRecall}>
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--recall">
              <KeyboardIcon size={14} /> Active Recall Phase
            </span>
            <span className="text-muted-tiny">Answer concealed — type from memory</span>
          </div>

          <div className="game-phase__prompt">
            <span className="text-muted-label">Recall Prompt</span>
            <p className="game-phase__prompt-text">{card.prompt}</p>
          </div>

          <div className="game-concept-hidden-box">
            <div className="game-concept-hidden-box__lock">
              <BrainIcon size={24} />
              <span>Concept Concealed in Long-Term Buffer</span>
            </div>
          </div>

          <div className="game-input-group">
            <label htmlFor="code-recall-input" className="game-input-group__label">
              Type the exact target term or phrase:
            </label>
            <input
              id="code-recall-input"
              autoFocus
              type="text"
              autoComplete="off"
              autoCorrect="off"
              spellCheck="false"
              className="game-input-group__field"
              placeholder="Type here..."
              value={userTyped}
              onChange={(e) => setUserTyped(e.target.value)}
            />
          </div>

          <div className="game-phase__action-bar">
            <button
              type="submit"
              className="btn btn--primary btn--lg"
              disabled={userTyped.trim().length === 0}
            >
              <span>Verify Recall</span>
              <CheckIcon size={18} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => handleSubmitRecall()}
            >
              I Don&apos;t Remember (Give Up)
            </button>
          </div>
        </form>
      )}

      {/* Phase 3: Instant Evaluation & Diff */}
      {step === 'evaluating' && attempt && (
        <div className="game-phase game-phase--evaluating">
          <div className="game-phase__badge-strip">
            {attempt.evaluation.isExact ? (
              <Badge variant="emerald" icon={<CheckIcon size={14} />}>
                Exact Synaptic Retrieval (+{attempt.evaluation.xpAwarded} XP)
              </Badge>
            ) : attempt.evaluation.isCorrect ? (
              <Badge variant="amber" icon={<ZapIcon size={14} />}>
                Near-Miss / Partial Match ({attempt.evaluation.accuracyPercentage}%) (+{attempt.evaluation.xpAwarded} XP)
              </Badge>
            ) : (
              <Badge variant="rose" icon={<XIcon size={14} />}>
                Retrieval Lapsed (Expected Target Concealed)
              </Badge>
            )}
            <span className="text-muted-tiny">
              Time taken: {(attempt.timeSpentMs / 1000).toFixed(1)}s
            </span>
          </div>

          <div className="game-eval-comparison-panel">
            <div className="game-eval-comparison-col">
              <span className="text-muted-label">Expected Concept:</span>
              <p className="game-eval-comparison__term game-eval-comparison__term--expected">
                {attempt.expectedTerm}
              </p>
            </div>

            <div className="game-eval-comparison-col">
              <span className="text-muted-label">Your Typed Input:</span>
              <p
                className={`game-eval-comparison__term ${
                  attempt.evaluation.isCorrect
                    ? 'game-eval-comparison__term--correct'
                    : 'game-eval-comparison__term--incorrect'
                }`}
              >
                {attempt.userResponse || <em className="text-muted">(Blank attempt)</em>}
              </p>
            </div>
          </div>

          {/* Character & Word Diff Visualization */}
          {!attempt.evaluation.isExact && (
            <div className="game-diff-breakdown">
              <span className="text-muted-label">Precision Analysis:</span>
              <div className="game-diff-chips" aria-label="Visual character match breakdown">
                {attempt.evaluation.diffSegments.map((segment, idx) => (
                  <span
                    key={idx}
                    className={`game-diff-chip game-diff-chip--${segment.type}`}
                  >
                    {segment.value}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="game-eval-feedback-callout">
            <SparklesIcon size={18} />
            <p>{attempt.evaluation.feedbackMessage}</p>
          </div>

          <div className="game-phase__action-bar">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={handleAdvance}
              autoFocus
            >
              <span>
                {cardIndex + 1 < totalCards ? 'Next Recall Card' : 'View Session Results'}
              </span>
              <ArrowRightIcon size={18} />
            </button>
            <span className="text-muted-tiny">Press Enter to continue</span>
          </div>
        </div>
      )}
    </Card>
  );
}

export function CodeRecallGame({
  deck,
  memorizeSeconds,
  onSessionComplete,
  onCancel,
}: CodeRecallGameProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attempts, setAttempts] = useState<RecallAttempt[]>([]);
  const [sessionStartTime] = useState<number>(() => Date.now());

  const currentCard = deck[currentIndex];

  const handleCardAttempt = (newAttempt: RecallAttempt) => {
    const nextAttempts = [...attempts, newAttempt];
    setAttempts(nextAttempts);

    if (currentIndex + 1 < deck.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      // Finished session
      const correctCount = nextAttempts.filter((a) => a.evaluation.isCorrect).length;
      const totalXp = nextAttempts.reduce((sum, a) => sum + a.evaluation.xpAwarded, 0);
      const accuracyPercentage = Math.round((correctCount / nextAttempts.length) * 100);
      const missedCards = nextAttempts.filter((a) => !a.evaluation.isExact).map((a) => a.card);

      const summary: GameSessionSummary = {
        sessionId: `session-code-${Date.now()}`,
        mode: 'code',
        examId: currentCard.examId,
        examTitle: currentCard.examTitle,
        subject: currentCard.subject,
        topicId: currentCard.topicId,
        topicTitle: currentCard.topicTitle,
        startedAt: new Date(sessionStartTime).toISOString(),
        endedAt: new Date().toISOString(),
        totalCards: nextAttempts.length,
        correctCount,
        accuracyPercentage,
        totalXp,
        attempts: nextAttempts,
        missedCards,
      };

      onSessionComplete(summary);
    }
  };

  const progressPercent = Math.round(((currentIndex) / deck.length) * 100);

  return (
    <div className="game-stage-container">
      {/* Top Session Progress Bar & Meta */}
      <div className="game-stage-header">
        <div className="game-stage-header__meta">
          <Badge variant="violet" icon={<KeyboardIcon size={14} />}>
            Code Recall Arena
          </Badge>
          <span className="game-stage-header__exam-label">
            {currentCard.subject} • {currentCard.topicTitle}
          </span>
        </div>
        <div className="game-stage-header__actions">
          <span className="game-stage-header__counter">
            Card <strong>{currentIndex + 1}</strong> of {deck.length}
          </span>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={onCancel}
            aria-label="Exit current game session"
          >
            Exit Game
          </button>
        </div>
      </div>

      <div className="game-stage-progress">
        <ProgressBar value={progressPercent} height={6} variant="violet" />
      </div>

      {/* Render single card with key to guarantee fresh clean state */}
      <CodeRecallCardView
        key={currentCard.id || currentIndex}
        card={currentCard}
        cardIndex={currentIndex}
        totalCards={deck.length}
        memorizeSeconds={memorizeSeconds}
        onCardAttempt={handleCardAttempt}
      />
    </div>
  );
}
