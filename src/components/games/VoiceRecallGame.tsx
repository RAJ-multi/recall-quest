import { useState, useEffect, useRef } from 'react';
import type { RecallChallengeCard, RecallAttempt, GameSessionSummary, SpeechErrorType } from '../../types/game.ts';
import { evaluateRecallAnswer } from '../../services/recallEvaluator.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';
import {
  isSpeechRecognitionSupported,
  getSpeechSupportDetails,
  startSpeechRecognitionSession,
} from '../../services/speechRecognitionService.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import {
  MicIcon,
  MicOffIcon,
  VolumeIcon,
  ClockIcon,
  CheckIcon,
  XIcon,
  SparklesIcon,
  ArrowRightIcon,
  ZapIcon,
  BrainIcon,
  AlertTriangleIcon,
  KeyboardIcon,
  RotateCcwIcon,
} from '../common/Icons.tsx';

interface VoiceRecallGameProps {
  deck: RecallChallengeCard[];
  memorizeSeconds: number;
  onSessionComplete: (summary: GameSessionSummary) => void;
  onCancel: () => void;
  onSwitchToCodeMode: () => void;
}

interface VoiceRecallCardViewProps {
  card: RecallChallengeCard;
  cardIndex: number;
  totalCards: number;
  memorizeSeconds: number;
  onCardAttempt: (attempt: RecallAttempt) => void;
  onSwitchToCodeMode: () => void;
}

type StepState = 'memorizing' | 'recalling' | 'evaluating';

function VoiceRecallCardView({
  card,
  cardIndex,
  totalCards,
  memorizeSeconds,
  onCardAttempt,
  onSwitchToCodeMode,
}: VoiceRecallCardViewProps) {
  const [step, setStep] = useState<StepState>('memorizing');
  const [secondsLeft, setSecondsLeft] = useState(memorizeSeconds);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<{ type: SpeechErrorType; message: string } | null>(null);
  const [attempt, setAttempt] = useState<RecallAttempt | null>(null);
  const [cardRecallStartTime, setCardRecallStartTime] = useState<number>(0);

  const stopSessionRef = useRef<(() => void) | null>(null);

  // Teardown speech recognition on unmount
  useEffect(() => {
    return () => {
      if (stopSessionRef.current) {
        stopSessionRef.current();
      }
    };
  }, []);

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

  // Synchronize speech recognition when entering recall step
  useEffect(() => {
    if (step !== 'recalling' || !isSpeechRecognitionSupported()) {
      return;
    }

    const stop = startSpeechRecognitionSession({
      onStart: () => {
        setIsListening(true);
      },
      onResult: (transcript, isFinal) => {
        if (isFinal) {
          setSpokenTranscript(transcript);
          setInterimTranscript('');
        } else {
          setInterimTranscript(transcript);
        }
      },
      onError: (type, message) => {
        setIsListening(false);
        setMicError({ type, message });
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    stopSessionRef.current = stop;

    return () => {
      stop();
    };
  }, [step]);

  const toggleListening = () => {
    if (isListening) {
      if (stopSessionRef.current) {
        stopSessionRef.current();
        stopSessionRef.current = null;
      }
      setIsListening(false);
    } else {
      setMicError(null);
      stopSessionRef.current = startSpeechRecognitionSession({
        onStart: () => setIsListening(true),
        onResult: (transcript, isFinal) => {
          if (isFinal) {
            setSpokenTranscript(transcript);
            setInterimTranscript('');
          } else {
            setInterimTranscript(transcript);
          }
        },
        onError: (type, message) => {
          setIsListening(false);
          setMicError({ type, message });
        },
        onEnd: () => setIsListening(false),
      });
    }
  };

  const handleSkipMemorize = () => {
    setStep('recalling');
    setCardRecallStartTime(Date.now());
  };

  const handleSubmitVoiceAnswer = (transcriptToSubmit?: string) => {
    if (stopSessionRef.current) {
      stopSessionRef.current();
      stopSessionRef.current = null;
    }
    setIsListening(false);
    const finalAnswer = transcriptToSubmit ?? (spokenTranscript || interimTranscript);

    const timeSpentMs = Math.max(500, Date.now() - (cardRecallStartTime || Date.now()));
    const evaluation = evaluateRecallAnswer(card.term, finalAnswer, 'voice');

    const resultAttempt: RecallAttempt = {
      cardId: card.id,
      card,
      expectedTerm: card.term,
      userResponse: finalAnswer,
      mode: 'voice',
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

  // Keyboard Enter on evaluation advances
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
  const activeTranscriptDisplay = spokenTranscript || interimTranscript;

  return (
    <Card variant="highlight" className="game-play-card">
      {/* Phase 1: Memorization */}
      {step === 'memorizing' && (
        <div className="game-phase game-phase--memorize">
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--memorize">
              <ClockIcon size={14} /> Memorize Concept
            </span>
            <span className="game-phase__timer-display">
              Prepare to speak in <strong>{secondsLeft}s</strong>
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
              <span>Ready to Speak Now</span>
              <MicIcon size={16} />
            </button>
            <span className="text-muted-tiny">
              Say the concept clearly aloud when the microphone activates.
            </span>
          </div>
        </div>
      )}

      {/* Phase 2: Spoken Recall */}
      {step === 'recalling' && (
        <div className="game-phase game-phase--recall">
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--recall">
              <MicIcon size={14} /> Voice Retrieval Active
            </span>
            <span className="text-muted-tiny">Your browser may send microphone audio to its speech recognition provider.</span>
          </div>

          <div className="game-phase__prompt">
            <span className="text-muted-label">Recall Prompt</span>
            <p className="game-phase__prompt-text">{card.prompt}</p>
          </div>

          {/* Microphone Listening State & Animated Audio Wave */}
          <div className="voice-recorder-widget">
            <div
              className={`voice-mic-circle ${isListening ? 'voice-mic-circle--active' : 'voice-mic-circle--idle'}`}
              onClick={toggleListening}
              role="button"
              tabIndex={0}
              aria-label={isListening ? 'Microphone listening. Tap to pause.' : 'Tap to start microphone'}
            >
              {isListening ? <MicIcon size={36} /> : <MicOffIcon size={36} />}
            </div>

            {isListening && (
              <div className="voice-audio-wave-anim" aria-hidden="true">
                <span className="wave-bar wave-bar--1" />
                <span className="wave-bar wave-bar--2" />
                <span className="wave-bar wave-bar--3" />
                <span className="wave-bar wave-bar--4" />
                <span className="wave-bar wave-bar--5" />
              </div>
            )}

            <p className="voice-recorder-status">
              {isListening ? 'Listening for speech...' : 'Microphone paused. Click to speak.'}
            </p>
          </div>

          {/* Recognized Transcript Display Box */}
          <div className="voice-transcript-box">
            <span className="text-muted-label">Live Recognized Speech:</span>
            <div className="voice-transcript-text">
              {activeTranscriptDisplay ? (
                <span className="text-glow">{activeTranscriptDisplay}</span>
              ) : (
                <span className="text-muted-italic">Say the concept into your microphone...</span>
              )}
            </div>
          </div>

          {/* Microphone Error Banner */}
          {micError && (
            <div className="voice-error-banner" role="alert">
              <AlertTriangleIcon size={18} />
              <div className="voice-error-text">
                <strong>{micError.message}</strong>
                {micError.type === 'not-allowed' && (
                  <span className="voice-error-sub">
                    Ensure your browser permission allows microphone access for this origin.
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={toggleListening}
              >
                <RotateCcwIcon size={14} /> Retry Mic
              </button>
            </div>
          )}

          <div className="game-phase__action-bar">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={!activeTranscriptDisplay}
              onClick={() => handleSubmitVoiceAnswer()}
            >
              <span>Verify Spoken Answer</span>
              <CheckIcon size={18} />
            </button>

            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={onSwitchToCodeMode}
            >
              <KeyboardIcon size={14} /> Switch to Typing Mode
            </button>

            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => handleSubmitVoiceAnswer('')}
            >
              Pass / Don&apos;t Remember
            </button>
          </div>
        </div>
      )}

      {/* Phase 3: Instant Evaluation */}
      {step === 'evaluating' && attempt && (
        <div className="game-phase game-phase--evaluating">
          <div className="game-phase__badge-strip">
            {attempt.evaluation.isExact ? (
              <Badge variant="emerald" icon={<CheckIcon size={14} />}>
                Exact Vocal Match (+{attempt.evaluation.xpAwarded} XP)
              </Badge>
            ) : attempt.evaluation.isCorrect ? (
              <Badge variant="amber" icon={<ZapIcon size={14} />}>
                Phonetic Recognition Match ({attempt.evaluation.accuracyPercentage}%) (+{attempt.evaluation.xpAwarded} XP)
              </Badge>
            ) : (
              <Badge variant="rose" icon={<XIcon size={14} />}>
                Retrieval Misaligned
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
              <span className="text-muted-label">Recognized Speech:</span>
              <p
                className={`game-eval-comparison__term ${
                  attempt.evaluation.isCorrect
                    ? 'game-eval-comparison__term--correct'
                    : 'game-eval-comparison__term--incorrect'
                }`}
              >
                {attempt.userResponse || <em className="text-muted">(No vocal input captured)</em>}
              </p>
            </div>
          </div>

          {/* Diff breakdown */}
          {!attempt.evaluation.isExact && (
            <div className="game-diff-breakdown">
              <span className="text-muted-label">Phonetic / Keyword Diff:</span>
              <div className="game-diff-chips">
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
                {cardIndex + 1 < totalCards ? 'Next Vocal Card' : 'View Session Results'}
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

export function VoiceRecallGame({
  deck,
  memorizeSeconds,
  onSessionComplete,
  onCancel,
  onSwitchToCodeMode,
}: VoiceRecallGameProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attempts, setAttempts] = useState<RecallAttempt[]>([]);
  const [sessionStartTime] = useState<number>(() => Date.now());

  const currentCard = deck[currentIndex];
  const speechSupport = getSpeechSupportDetails();

  const handleCardAttempt = (newAttempt: RecallAttempt) => {
    const nextAttempts = [...attempts, newAttempt];
    setAttempts(nextAttempts);

    if (currentIndex + 1 < deck.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      // Build summary
      const correctCount = nextAttempts.filter((a) => a.evaluation.isCorrect).length;
      const totalXp = nextAttempts.reduce((sum, a) => sum + a.evaluation.xpAwarded, 0);
      const accuracyPercentage = Math.round((correctCount / nextAttempts.length) * 100);
      const missedCards = nextAttempts.filter((a) => !a.evaluation.isExact).map((a) => a.card);

      const summary: GameSessionSummary = {
        sessionId: `session-voice-${Date.now()}`,
        mode: 'voice',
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

  // Check if browser does not support SpeechRecognition
  if (!speechSupport.supported) {
    return (
      <div className="game-stage-container">
        <Card variant="accent-border" className="game-unsupported-card">
          <div className="game-unsupported-content">
            <div className="game-unsupported-icon-wrap">
              <MicOffIcon size={36} />
            </div>
            <h2>Speech Recognition Not Supported In This Browser</h2>
            <p className="game-unsupported-text">
              {speechSupport.notice ??
                'Your current browser does not have speech recognition enabled. You can switch to Code Recall mode to practice with keyboard typing instead.'}
            </p>

            <div className="game-unsupported-actions">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={onSwitchToCodeMode}
              >
                <KeyboardIcon size={18} />
                <span>Switch to Code Recall (Keyboard Mode)</span>
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={onCancel}
              >
                Return to Arena Lobby
              </button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const progressPercent = Math.round(((currentIndex) / deck.length) * 100);

  return (
    <div className="game-stage-container">
      {/* Top Header */}
      <div className="game-stage-header">
        <div className="game-stage-header__meta">
          <Badge variant="violet" icon={<VolumeIcon size={14} />}>
            Voice Recall Arena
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
      <VoiceRecallCardView
        key={currentCard.id || currentIndex}
        card={currentCard}
        cardIndex={currentIndex}
        totalCards={deck.length}
        memorizeSeconds={memorizeSeconds}
        onCardAttempt={handleCardAttempt}
        onSwitchToCodeMode={onSwitchToCodeMode}
      />
    </div>
  );
}
