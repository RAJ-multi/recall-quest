import { formatSeconds } from '../../i18n/format.ts';
import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useEffect } from 'react';
import type { RecallChallengeCard, RecallAttempt, GameSessionSummary } from '../../types/game.ts';
import { evaluateRecallAnswer, getConcealedRecallPrompt, getRecallGrade, summarizeRecallAttempts } from '../../services/recallEvaluator.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';
import { MemorizationContent, RecallIntegrityNotice, RecallAnswerInput } from './RecallIntegrity.tsx';
import { useRecallIntegrity } from '../../utils/useRecallIntegrity.ts';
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
  showXp?: boolean;
  onSessionComplete: (summary: GameSessionSummary) => void;
  onCancel: () => void;
}

interface CodeRecallCardViewProps {
  card: RecallChallengeCard;
  cardIndex: number;
  totalCards: number;
  memorizeSeconds: number;
  showXp: boolean;
  onCardAttempt: (attempt: RecallAttempt) => void;
}

type StepState = 'memorizing' | 'recalling' | 'evaluating';

function CodeRecallCardView({
  card,
  cardIndex,
  totalCards,
  memorizeSeconds,
  showXp,
  onCardAttempt,
}: CodeRecallCardViewProps) {
  const { t, language } = useI18n();
  const { reportBlocked, showNotice } = useRecallIntegrity();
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

  const handleSubmitRecall = (response: string) => {
    if (step !== 'recalling') return;

    const timeSpentMs = Math.max(500, Date.now() - (cardRecallStartTime || Date.now()));
    const evaluation = evaluateRecallAnswer(card.term, response, 'code');

    const resultAttempt: RecallAttempt = {
      cardId: card.id,
      card,
      expectedTerm: card.term,
      userResponse: response,
      mode: 'code',
      evaluation,
      timeSpentMs,
      timestamp: new Date().toISOString(),
    };

    setAttempt(resultAttempt);
    setStep('evaluating');
    if (evaluation.grade !== 'missed') {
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

  const grade = attempt && getRecallGrade(attempt.evaluation);
  const memorizeRatio = (secondsLeft / memorizeSeconds) * 100;

  return (
    <Card variant="highlight" className="game-play-card">
      {/* Phase 1: Memorization */}
      {step === 'memorizing' && (
        <div className="game-phase game-phase--memorize">
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--memorize">
              <ClockIcon size={14} />{" " + t('codeRecallGame.memorizePhase')}</span>
            <span className="game-phase__timer-display">{t('codeRecallGame.hidingIn') + " "}<strong>{formatSeconds(secondsLeft, language)}</strong>
            </span>
          </div>

          <div className="memorize-timer-bar">
            <div
              className="memorize-timer-bar__fill"
              style={{ width: `${memorizeRatio}%` }}
            />
          </div>

          <MemorizationContent onBlocked={reportBlocked}>
            <div className="game-phase__prompt">
              <span className="text-muted-label">{t('codeRecallGame.prompt')}</span>
              <p className="game-phase__prompt-text">{card.prompt}</p>
            </div>

            <div className="game-concept-reveal-box">
              <span className="game-concept-reveal-box__label">{t('codeRecallGame.targetConcept')}</span>
              <h2 className="game-concept-reveal-box__term">{card.term}</h2>
              {card.contextNotes && (
                <p className="game-concept-reveal-box__notes">
                  <BrainIcon size={16} /> {card.contextNotes}
                </p>
              )}
            </div>
          </MemorizationContent>

          <div className="game-phase__action-bar">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleSkipMemorize}
            >
              <span>{t('codeRecallGame.readyToRecallNow')}</span>
              <ArrowRightIcon size={16} />
            </button>
            <span className="text-muted-tiny">{t('codeRecallGame.tipCommitTheSpellingAndSequence')}</span>
          </div>
        </div>
      )}

      {/* Phase 2: Recall by Typing */}
      {step === 'recalling' && (
        <form className="game-phase game-phase--recall" onSubmit={(event) => {
          event.preventDefault();
          handleSubmitRecall(userTyped);
        }}>
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--recall">
              <KeyboardIcon size={14} />{" " + t('codeRecallGame.activeRecallPhase')}</span>
            <span className="text-muted-tiny">{t('codeRecallGame.answerConcealedTypeFromMemory')}</span>
          </div>

          <div className="game-phase__prompt">
            <span className="text-muted-label">{t('codeRecallGame.recallPrompt')}</span>
            <p className="game-phase__prompt-text">{getConcealedRecallPrompt(card)}</p>
          </div>

          <div className="game-concept-hidden-box">
            <div className="game-concept-hidden-box__lock">
              <BrainIcon size={24} />
              <span>{t('codeRecallGame.conceptConcealedInLongTermBuffer')}</span>
            </div>
          </div>

          <div className="game-input-group">
            <label htmlFor="code-recall-input" className="game-input-group__label">{t('codeRecallGame.typeTheExactTargetTermOr')}</label>
            <RecallAnswerInput
              id="code-recall-input"
              autoFocus
              type="text"
              autoComplete="off"
              autoCorrect="off"
              spellCheck="false"
              className="game-input-group__field"
              placeholder={t('codeRecallGame.typeHere')}
              value={userTyped}
              onValueChange={setUserTyped}
              onBlocked={reportBlocked}
            />
          </div>

          <div className="game-phase__action-bar">
            <button
              type="submit"
              className="btn btn--primary btn--lg"
              disabled={userTyped.trim().length === 0}
            >
              <span>{t('codeRecallGame.verifyRecall')}</span>
              <CheckIcon size={18} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => handleSubmitRecall('')}
            >{t('codeRecallGame.iDonTRememberGiveUp')}</button>
          </div>
        </form>
      )}

      {step !== 'evaluating' && <RecallIntegrityNotice visible={showNotice} />}

      {/* Phase 3: Instant Evaluation & Diff */}
      {step === 'evaluating' && attempt && (
        <div className="game-phase game-phase--evaluating">
          <div className="game-phase__badge-strip">
            {grade === 'correct' ? (
              <Badge variant="emerald" icon={<CheckIcon size={14} />}>{t('codeRecallGame.exactSynapticRetrieval')}{showXp && t('codeRecallGame.xpawardedXp', { xpAwarded: attempt.evaluation.xpAwarded })}
              </Badge>
            ) : grade === 'partial' ? (
              <Badge variant="amber" icon={<ZapIcon size={14} />}>{t('codeRecallGame.partialMatchAccuracypercentageCredit', { accuracyPercentage: attempt.evaluation.accuracyPercentage })}{showXp && t('codeRecallGame.xpawardedXp', { xpAwarded: attempt.evaluation.xpAwarded })}
              </Badge>
            ) : (
              <Badge variant="rose" icon={<XIcon size={14} />}>{t('codeRecallGame.missed')}</Badge>
            )}
            <span className="text-muted-tiny">{t('codeRecallGame.timeTakenValueS', { value: new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(attempt.timeSpentMs / 1000) })}</span>
          </div>

          <div className="game-eval-comparison-panel">
            <div className="game-eval-comparison-col">
              <span className="text-muted-label">{t('codeRecallGame.expectedConcept')}</span>
              <p className="game-eval-comparison__term game-eval-comparison__term--expected">
                {attempt.expectedTerm}
              </p>
            </div>

            <div className="game-eval-comparison-col">
              <span className="text-muted-label">{t('codeRecallGame.yourTypedInput')}</span>
              <p
                className={`game-eval-comparison__term ${
                  grade !== 'missed'
                    ? 'game-eval-comparison__term--correct'
                    : 'game-eval-comparison__term--incorrect'
                }`}
              >
                {attempt.userResponse || <em className="text-muted">{t('codeRecallGame.blankAttempt')}</em>}
              </p>
            </div>
          </div>

          {/* Character & Word Diff Visualization */}
          {grade !== 'correct' && (
            <div className="game-diff-breakdown">
              <span className="text-muted-label">{t('codeRecallGame.precisionAnalysis')}</span>
              <div className="game-diff-chips" aria-label={t('codeRecallGame.visualCharacterMatchBreakdown')}>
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
            <p>{translateMessage(t, attempt.evaluation.feedbackMessage)}</p>
          </div>

          <div className="game-phase__action-bar">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={handleAdvance}
              autoFocus
            >
              <span>
                {cardIndex + 1 < totalCards ? t('codeRecallGame.nextRecallCard') : t('codeRecallGame.viewSessionResults')}
              </span>
              <ArrowRightIcon size={18} />
            </button>
            <span className="text-muted-tiny">{t('codeRecallGame.pressEnterToContinue')}</span>
          </div>
        </div>
      )}
    </Card>
  );
}

export function CodeRecallGame({
  deck,
  memorizeSeconds,
  showXp = true,
  onSessionComplete,
  onCancel,
}: CodeRecallGameProps) {
  const { t } = useI18n();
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
        ...summarizeRecallAttempts(nextAttempts),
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
          <Badge variant="violet" icon={<KeyboardIcon size={14} />}>{t('codeRecallGame.codeRecallArena')}</Badge>
          <span className="game-stage-header__exam-label">{t('codeRecallGame.recallSession')}</span>
        </div>
        <div className="game-stage-header__actions">
          <span className="game-stage-header__counter">{t('codeRecallGame.card') + " "}<strong>{currentIndex + 1}</strong>{" " + t('codeRecallGame.ofLength', { length: deck.length })}</span>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={onCancel}
            aria-label={t('codeRecallGame.exitCurrentGameSession')}
          >{t('codeRecallGame.exitGame')}</button>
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
        showXp={showXp}
        onCardAttempt={handleCardAttempt}
      />
    </div>
  );
}
