import { formatSeconds } from '../../i18n/format.ts';
import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useEffect, useRef } from 'react';
import type { RecallChallengeCard, RecallAttempt, GameSessionSummary, SpeechErrorType } from '../../types/game.ts';
import { evaluateRecallAnswer, getConcealedRecallPrompt, getRecallGrade, summarizeRecallAttempts } from '../../services/recallEvaluator.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';
import {
  isSpeechRecognitionSupported,
  getSpeechSupportDetails,
  startSpeechRecognitionSession,
} from '../../services/speechRecognitionService.ts';
import { MemorizationContent, RecallIntegrityNotice } from './RecallIntegrity.tsx';
import { useRecallIntegrity } from '../../utils/useRecallIntegrity.ts';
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
  const { t, language } = useI18n();
  const { reportBlocked, showNotice } = useRecallIntegrity();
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

  const grade = attempt && getRecallGrade(attempt.evaluation);
  const memorizeRatio = (secondsLeft / memorizeSeconds) * 100;
  const activeTranscriptDisplay = spokenTranscript || interimTranscript;

  return (
    <Card variant="highlight" className="game-play-card">
      {/* Phase 1: Memorization */}
      {step === 'memorizing' && (
        <div className="game-phase game-phase--memorize">
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--memorize">
              <ClockIcon size={14} />{" " + t('voiceRecallGame.memorizeConcept')}</span>
            <span className="game-phase__timer-display">{t('voiceRecallGame.prepareToSpeakIn') + " "}<strong>{formatSeconds(secondsLeft, language)}</strong>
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
              <span className="text-muted-label">{t('voiceRecallGame.prompt')}</span>
              <p className="game-phase__prompt-text">{card.prompt}</p>
            </div>

            <div className="game-concept-reveal-box">
              <span className="game-concept-reveal-box__label">{t('voiceRecallGame.targetConcept')}</span>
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
              <span>{t('voiceRecallGame.readyToSpeakNow')}</span>
              <MicIcon size={16} />
            </button>
            <span className="text-muted-tiny">{t('voiceRecallGame.sayTheConceptClearlyAloudWhen')}</span>
          </div>
        </div>
      )}

      {/* Phase 2: Spoken Recall */}
      {step === 'recalling' && (
        <div className="game-phase game-phase--recall">
          <div className="game-phase__badge-strip">
            <span className="game-phase__badge game-phase__badge--recall">
              <MicIcon size={14} />{" " + t('voiceRecallGame.voiceRetrievalActive')}</span>
            <span className="text-muted-tiny">{t('voiceRecallGame.yourBrowserMaySendMicrophoneAudio')}</span>
          </div>

          <div className="game-phase__prompt">
            <span className="text-muted-label">{t('voiceRecallGame.recallPrompt')}</span>
            <p className="game-phase__prompt-text">{getConcealedRecallPrompt(card)}</p>
          </div>

          {/* Microphone Listening State & Animated Audio Wave */}
          <div className="voice-recorder-widget">
            <div
              className={`voice-mic-circle ${isListening ? 'voice-mic-circle--active' : 'voice-mic-circle--idle'}`}
              onClick={toggleListening}
              role="button"
              tabIndex={0}
              aria-label={isListening ? t('voiceRecallGame.microphoneListeningTapToPause') : t('voiceRecallGame.tapToStartMicrophone')}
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
              {isListening ? t('voiceRecallGame.listeningForSpeech') : t('voiceRecallGame.microphonePausedClickToSpeak')}
            </p>
          </div>

          {/* Recognized Transcript Display Box */}
          <div className="voice-transcript-box">
            <span className="text-muted-label">{t('voiceRecallGame.liveRecognizedSpeech')}</span>
            <div className="voice-transcript-text">
              {activeTranscriptDisplay ? (
                <span className="text-glow">{activeTranscriptDisplay}</span>
              ) : (
                <span className="text-muted-italic">{t('voiceRecallGame.sayTheConceptIntoYourMicrophone')}</span>
              )}
            </div>
          </div>

          {/* Microphone Error Banner */}
          {micError && (
            <div className="voice-error-banner" role="alert">
              <AlertTriangleIcon size={18} />
              <div className="voice-error-text">
                <strong>{translateMessage(t, micError.message)}</strong>
                {micError.type === 'not-allowed' && (
                  <span className="voice-error-sub">{t('voiceRecallGame.ensureYourBrowserPermissionAllowsMicrophone')}</span>
                )}
              </div>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={toggleListening}
              >
                <RotateCcwIcon size={14} />{" " + t('voiceRecallGame.retryMic')}</button>
            </div>
          )}

          <div className="game-phase__action-bar">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={!activeTranscriptDisplay}
              onClick={() => handleSubmitVoiceAnswer()}
            >
              <span>{t('voiceRecallGame.verifySpokenAnswer')}</span>
              <CheckIcon size={18} />
            </button>

            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={onSwitchToCodeMode}
            >
              <KeyboardIcon size={14} />{" " + t('voiceRecallGame.switchToTypingMode')}</button>

            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => handleSubmitVoiceAnswer('')}
            >{t('voiceRecallGame.passDonTRemember')}</button>
          </div>
        </div>
      )}

      {step !== 'evaluating' && <RecallIntegrityNotice visible={showNotice} />}

      {/* Phase 3: Instant Evaluation */}
      {step === 'evaluating' && attempt && (
        <div className="game-phase game-phase--evaluating">
          <div className="game-phase__badge-strip">
            {grade === 'correct' ? (
              <Badge variant="emerald" icon={<CheckIcon size={14} />}>{t('voiceRecallGame.exactVocalMatchXpawardedXp', { xpAwarded: attempt.evaluation.xpAwarded })}</Badge>
            ) : grade === 'partial' ? (
              <Badge variant="amber" icon={<ZapIcon size={14} />}>{t('voiceRecallGame.partialMatchAccuracypercentageCreditXpawardedXp', { accuracyPercentage: attempt.evaluation.accuracyPercentage, xpAwarded: attempt.evaluation.xpAwarded })}</Badge>
            ) : (
              <Badge variant="rose" icon={<XIcon size={14} />}>{t('voiceRecallGame.retrievalMisaligned')}</Badge>
            )}
            <span className="text-muted-tiny">{t('voiceRecallGame.timeTakenValueS', { value: new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(attempt.timeSpentMs / 1000) })}</span>
          </div>

          <div className="game-eval-comparison-panel">
            <div className="game-eval-comparison-col">
              <span className="text-muted-label">{t('voiceRecallGame.expectedConcept')}</span>
              <p className="game-eval-comparison__term game-eval-comparison__term--expected">
                {attempt.expectedTerm}
              </p>
            </div>

            <div className="game-eval-comparison-col">
              <span className="text-muted-label">{t('voiceRecallGame.recognizedSpeech')}</span>
              <p
                className={`game-eval-comparison__term ${
                  grade !== 'missed'
                    ? 'game-eval-comparison__term--correct'
                    : 'game-eval-comparison__term--incorrect'
                }`}
              >
                {attempt.userResponse || <em className="text-muted">{t('voiceRecallGame.noVocalInputCaptured')}</em>}
              </p>
            </div>
          </div>

          {/* Diff breakdown */}
          {grade !== 'correct' && (
            <div className="game-diff-breakdown">
              <span className="text-muted-label">{t('voiceRecallGame.phoneticKeywordDiff')}</span>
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
                {cardIndex + 1 < totalCards ? t('voiceRecallGame.nextVocalCard') : t('voiceRecallGame.viewSessionResults')}
              </span>
              <ArrowRightIcon size={18} />
            </button>
            <span className="text-muted-tiny">{t('voiceRecallGame.pressEnterToContinue')}</span>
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
  const { t } = useI18n();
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
        ...summarizeRecallAttempts(nextAttempts),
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
            <h2>{t('voiceRecallGame.speechRecognitionNotSupportedInThis')}</h2>
            <p className="game-unsupported-text">
              {speechSupport.notice ??
                t('voiceRecallGame.yourCurrentBrowserDoesNotHave')}
            </p>

            <div className="game-unsupported-actions">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={onSwitchToCodeMode}
              >
                <KeyboardIcon size={18} />
                <span>{t('voiceRecallGame.switchToCodeRecallKeyboardMode')}</span>
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={onCancel}
              >{t('voiceRecallGame.returnToArenaLobby')}</button>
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
          <Badge variant="violet" icon={<VolumeIcon size={14} />}>{t('voiceRecallGame.voiceRecallArena')}</Badge>
          <span className="game-stage-header__exam-label">{t('voiceRecallGame.recallSession')}</span>
        </div>
        <div className="game-stage-header__actions">
          <span className="game-stage-header__counter">{t('voiceRecallGame.card') + " "}<strong>{currentIndex + 1}</strong>{" " + t('voiceRecallGame.ofLength', { length: deck.length })}</span>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={onCancel}
            aria-label={t('voiceRecallGame.exitCurrentGameSession')}
          >{t('voiceRecallGame.exitGame')}</button>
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
