import type { TFunction } from 'i18next';
import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameSessionSummary, GradedRecallResult, MemoryCoachLesson, MemoryCoachResponse } from '../../types/game.ts';
import {
  HeuristicRuleBasedCoach,
  memoryCoachService,
  type MemoryCoachProgress,
} from '../../services/memoryCoachService.ts';
import { buildRuleBasedLesson } from '../../services/memoryCoachLessons.ts';
import { evaluateRecallAnswer, getConcealedRecallPrompt, getRecallGrade } from '../../services/recallEvaluator.ts';
import { useRecallIntegrity } from '../../utils/useRecallIntegrity.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { MemorizationContent, RecallAnswerInput, RecallIntegrityNotice } from './RecallIntegrity.tsx';
import {
  BrainIcon,
  SparklesIcon,
  CheckCircleIcon,
  CpuIcon,
  BookOpenIcon,
} from '../common/Icons.tsx';

interface AiCoachPanelProps {
  summary: GameSessionSummary;
  onPracticeChange: (practicing: boolean) => void;
}

const heuristicCoach = new HeuristicRuleBasedCoach();

function progressMessage(status: MemoryCoachProgress, t: TFunction): string {
  switch (status.phase) {
    case 'preparing':
      return translateMessage(t, 'Preparing the on-device model…');
    case 'downloading':
      return t('aiCoachPanel.downloadingModel', { progress: Math.round(status.progress * 100) });
    case 'generating':
      if (status.preparation === 'still-pending') {
        return translateMessage(t, 'The on-device model is still preparing. Firebase can use cloud fallback for this analysis.');
      }
      if (status.preparation === 'failed') {
        return translateMessage(t, 'On-device setup failed. Firebase can use cloud fallback for this analysis.');
      }
      return translateMessage(t, 'Analyzing this session…');
  }
}

function CoachChallenge({
  lesson,
  index,
  total,
  onNext,
  onExit,
}: {
  lesson: MemoryCoachLesson;
  index: number;
  total: number;
  onNext: () => void;
  onExit: () => void;
}) {
  const { t } = useI18n();
  const { reportBlocked, showNotice } = useRecallIntegrity();
  const inputId = useId();
  const studyButton = useRef<HTMLButtonElement>(null);
  const answerField = useRef<HTMLInputElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const [studying, setStudying] = useState(lesson.challenge.kind === 'retry');
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<GradedRecallResult | null>(null);
  const { expectedTerm } = lesson.attempt;

  useLayoutEffect(() => {
    if (evaluation) nextButton.current?.focus();
    else if (studying) studyButton.current?.focus();
    else answerField.current?.focus();
  }, [studying, evaluation]);

  const correction = evaluation && evaluation.grade !== 'correct'
    ? buildRuleBasedLesson({ ...lesson.attempt, userResponse: answer, evaluation }, index)
    : null;

  return (
    <section className="ai-coach-section" aria-label={t('aiCoachPanel.coachPractice')}>
      <h3 className="ai-coach-section__title">
        {lesson.challenge.kind === 'retry' ? t('aiCoachPanel.studyHideRetry') : t('aiCoachPanel.followUpQuestion')}{" " + t('aiCoachPanel.valueOfTotal', { value: index + 1, total })}</h3>
      <span className="text-muted-tiny">
        {lesson.challenge.kind === 'retry' ? t('aiCoachPanel.ruleBasedRetry')
          : lesson.challenge.source === 'ai' ? t('aiCoachPanel.aiGeneratedQuestion') : t('aiCoachPanel.ruleBasedQuestion')}
      </span>
      {studying ? (
        <div className="ai-coach-technique-card">
          <MemorizationContent onBlocked={reportBlocked}>
            <p>{lesson.attempt.card.prompt}</p>
            <p className="font-semibold">{expectedTerm}</p>
          </MemorizationContent>
          <button ref={studyButton} type="button" className="btn btn--primary btn--sm" onClick={() => setStudying(false)}>{t('aiCoachPanel.hideAnswerAndTry')}</button>
        </div>
      ) : (
        <form className="game-input-group" onSubmit={(event) => {
          event.preventDefault();
          if (!evaluation && answer.trim()) setEvaluation(evaluateRecallAnswer(expectedTerm, answer, 'code'));
        }}>
          <label htmlFor={inputId} className="game-input-group__label">
            {getConcealedRecallPrompt({ prompt: lesson.challenge.question, term: expectedTerm })}
          </label>
          <RecallAnswerInput
            inputRef={answerField}
            id={inputId}
            className="game-input-group__field"
            autoComplete="off"
            spellCheck={false}
            value={answer}
            readOnly={!!evaluation}
            onValueChange={setAnswer}
            onBlocked={reportBlocked}
          />
          {evaluation ? (
            <>
              <div className="ai-coach-technique-card" role="status">
                <Badge variant={evaluation.grade === 'correct' ? 'emerald' : evaluation.grade === 'partial' ? 'amber' : 'rose'}>
                  {evaluation.grade === 'correct' ? t('aiCoachPanel.correctOnThisAttempt') : evaluation.grade === 'partial' ? t('aiCoachPanel.partialCredit') : t('aiCoachPanel.missed')}
                </Badge>
                <p>{t('aiCoachPanel.expectedAnswer') + " "}<strong>{expectedTerm}</strong></p>
                <p>{translateMessage(t, correction?.explanation ?? evaluation.feedbackMessage)}</p>
                {correction?.example && <p>{correction.example}</p>}
              </div>
              <button ref={nextButton} type="button" className="btn btn--primary btn--sm" onClick={onNext}>
                {index + 1 < total ? t('aiCoachPanel.nextPracticeCard') : t('aiCoachPanel.seeRevisionPlan')}
              </button>
            </>
          ) : (
            <button type="submit" className="btn btn--primary btn--sm" disabled={!answer.trim()}>{t('aiCoachPanel.checkAnswer')}</button>
          )}
        </form>
      )}
      <div className="ai-coach-controls">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onExit}>{t('aiCoachPanel.backToCoachReview')}</button>
      </div>
      {!evaluation && <RecallIntegrityNotice visible={showNotice} />}
    </section>
  );
}

export function AiCoachPanel({ summary, onPracticeChange }: AiCoachPanelProps) {
  const { t } = useI18n();
  const consentId = useId();
  const activeRequest = useRef<AbortController | null>(null);
  const [result, setResult] = useState<MemoryCoachResponse | null>(null);
  const [progress, setProgress] = useState<MemoryCoachProgress | null>(null);
  const [cloudConsent, setCloudConsent] = useState(false);
  const [practiceIndex, setPracticeIndex] = useState<number | null>(null);
  const revisionHeading = useRef<HTMLHeadingElement>(null);
  const practiceButton = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<'revision' | 'practice' | null>(null);
  const fallback = useMemo(() => heuristicCoach.analyzeSession(summary), [summary]);
  const response = result ?? fallback;
  const loading = progress !== null;
  const practiceLesson = practiceIndex === null ? undefined : response.lessons[practiceIndex];

  useLayoutEffect(() => {
    if (practiceIndex !== null) return;
    if (pendingFocus.current === 'revision') revisionHeading.current?.focus();
    if (pendingFocus.current === 'practice') practiceButton.current?.focus();
    pendingFocus.current = null;
  }, [practiceIndex]);

  function finishPractice(destination: 'revision' | 'practice') {
    pendingFocus.current = destination;
    setPracticeIndex(null);
    onPracticeChange(false);
  }

  useLayoutEffect(() => () => {
    const request = activeRequest.current;
    activeRequest.current = null;
    request?.abort();
  }, []);

  const runAnalysis = async (mode: 'hybrid' | 'on-device') => {
    if (activeRequest.current || (mode === 'hybrid' && !cloudConsent)) return;

    const request = new AbortController();
    activeRequest.current = request;
    setCloudConsent(false);
    setResult(null);
    setProgress({ phase: 'preparing' });

    try {
      const analysis = await memoryCoachService.analyzeSession(summary, {
        mode,
        cloudConsent: mode === 'hybrid' && cloudConsent,
        signal: request.signal,
        onProgress: (status) => {
          if (activeRequest.current === request) setProgress(status);
        },
      });
      if (activeRequest.current === request) setResult(analysis);
    } catch {
      if (activeRequest.current === request) {
        setResult({ ...fallback, statusMessage: 'Analysis failed. Showing the rule-based analysis.' });
      }
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setProgress(null);
      }
    }
  };

  const cancelAnalysis = () => {
    const request = activeRequest.current;
    if (!request) return;
    activeRequest.current = null;
    request.abort();
    setProgress(null);
    setResult({ ...fallback, statusMessage: 'Analysis canceled. Showing the rule-based analysis.' });
  };

  const { lessons, provider, statusMessage } = response;
  const isFirebase = provider === 'firebase-ai-logic';
  const inferenceLabel = response.inferenceSource === 'on_device'
    ? 'On-device (Firebase reported)'
    : response.inferenceSource === 'in_cloud'
      ? 'Cloud (Firebase reported)'
      : isFirebase
        ? 'Inference source unavailable'
        : 'Deterministic fallback';

  return (
    <Card
      title={t('aiCoachPanel.cognitiveMemoryCoach')}
      subtitle={t('aiCoachPanel.reviewMistakesPracticeACorrectionAnd')}
      icon={<BrainIcon size={22} />}
      headerAction={
        <Badge variant={isFirebase ? 'emerald' : 'violet'} icon={<CpuIcon size={12} />}>
          {isFirebase ? t('aiCoachPanel.firebaseAiLogic') : t('aiCoachPanel.ruleBasedFallback')}
        </Badge>
      }
      variant="highlight"
      className="ai-coach-panel"
    >
      <div className="ai-coach-transparency-banner" role="status" aria-live="polite">
        <SparklesIcon size={16} />
        <div>
          <span className="ai-coach-transparency-title">{t('aiCoachPanel.analysisSourceInferencelabel', { inferenceLabel })}</span>
          <p className="ai-coach-transparency-desc">{translateMessage(t, statusMessage)}</p>
        </div>
      </div>

      {practiceLesson && practiceIndex !== null ? (
        <CoachChallenge
          key={practiceLesson.attemptRef}
          lesson={practiceLesson}
          index={practiceIndex}
          total={lessons.length}
          onExit={() => finishPractice('practice')}
          onNext={() => practiceIndex + 1 < lessons.length
            ? setPracticeIndex(practiceIndex + 1)
            : finishPractice('revision')}
        />
      ) : (
        <>
          {lessons.length > 0 && (
            <div className="ai-coach-controls" role="group" aria-label={t('aiCoachPanel.memoryCoachAnalysisOptions')}>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => void runAnalysis('on-device')}
                disabled={loading}
              >{t('aiCoachPanel.analyzeOnThisDeviceOnly')}</button>

              <div className="ai-coach-consent">
                <label className="ai-coach-consent__label" htmlFor={consentId}>
                  <input
                    id={consentId}
                    type="checkbox"
                    checked={cloudConsent}
                    onChange={(event) => setCloudConsent(event.currentTarget.checked)}
                    disabled={loading}
                  />
                  <span>{t('aiCoachPanel.iAgreeThatThisAnalysisMay')}</span>
                </label>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => void runAnalysis('hybrid')}
                  disabled={loading || !cloudConsent}
                >{t('aiCoachPanel.analyzeWithOnDevicePreferenceAnd')}</button>
              </div>
            </div>
          )}

          {progress && (
            <div className="ai-coach-controls">
              <p className="ai-coach-progress" role="status">{progressMessage(progress, t)}</p>
              <button type="button" className="btn btn--outline btn--sm" onClick={cancelAnalysis}>{t('aiCoachPanel.cancelAiAnalysis')}</button>
            </div>
          )}

          {lessons.length ? (
            <>
              <section className="ai-coach-section">
                <h3 className="ai-coach-section__title"><CheckCircleIcon size={16} />{" " + t('aiCoachPanel.reviewYourMistakes')}</h3>
                {lessons.map(({ attemptRef, attempt, explanation, example, mnemonic, source }) => {
                  const partial = getRecallGrade(attempt.evaluation) === 'partial';
                  return (
                    <article className="ai-coach-technique-card" key={attemptRef}>
                      <div className="ai-coach-technique-card__top">
                        <Badge variant={partial ? 'amber' : 'rose'} size="sm">{partial ? t('aiCoachPanel.partial') : t('aiCoachPanel.missed')}</Badge>
                        <span className="text-muted-tiny">{
                          source === 'ai' ? t('aiCoachPanel.aiTeaching') : source === 'mixed' ? t('aiCoachPanel.aiAndRuleBasedTeaching') : t('aiCoachPanel.ruleBasedTeaching')
                        }</span>
                      </div>
                      <p>{attempt.card.prompt}</p>
                      <div className="game-summary-attempt-detail-grid">
                        <div>
                          <span className="text-muted-label">{t('aiCoachPanel.yourAnswer')}</span>
                          <p>{attempt.userResponse.trim() || t('aiCoachPanel.noAnswerSubmitted')}</p>
                        </div>
                        <div>
                          <span className="text-muted-label">{t('aiCoachPanel.expectedAnswer')}</span>
                          <p className="text-emerald font-semibold">{attempt.expectedTerm}</p>
                        </div>
                      </div>
                      <p className="ai-coach-technique-card__desc">{translateMessage(t, explanation)}</p>
                      {example && <p><strong>{t('aiCoachPanel.example') + " "}</strong>{translateMessage(t, example)}</p>}
                      {mnemonic && (
                        <div className="ai-coach-technique-card__example">
                          <span className="text-muted-tiny">{t('aiCoachPanel.memoryCue')}</span>
                          <p>{translateMessage(t, mnemonic)}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
                <div className="ai-coach-controls">
                  <button
                    ref={practiceButton}
                    type="button"
                    className="btn btn--primary btn--sm"
                    disabled={loading}
                    onClick={() => {
                      setPracticeIndex(0);
                      onPracticeChange(true);
                    }}
                  >{t('aiCoachPanel.tryAFollowUp')}</button>
                </div>
              </section>
              <section className="ai-coach-next-step-box">
                <h3 ref={revisionHeading} tabIndex={-1} className="ai-coach-section__title"><BookOpenIcon size={16} />{" " + t('aiCoachPanel.revisionPlan')}</h3>
                <ul className="ai-coach-mistakes-list">
                  {lessons.map(({ attemptRef, attempt, revisionReason }) => (
                    <li key={attemptRef} className="ai-coach-mistake-item">
                      <span><strong>{attempt.expectedTerm}</strong> · {translateMessage(t, revisionReason)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <p>{summary.attempts.length
              ? t('aiCoachPanel.allAnswersWereCorrectInThis')
              : t('aiCoachPanel.completeAPracticeSessionToGet')}</p>
          )}
        </>
      )}
    </Card>
  );
}
