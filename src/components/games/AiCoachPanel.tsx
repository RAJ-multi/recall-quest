import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameSessionSummary, MemoryCoachResponse } from '../../types/game.ts';
import {
  HeuristicRuleBasedCoach,
  memoryCoachService,
  type MemoryCoachProgress,
} from '../../services/memoryCoachService.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import {
  BrainIcon,
  SparklesIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  CpuIcon,
  BookOpenIcon,
} from '../common/Icons.tsx';

interface AiCoachPanelProps {
  summary: GameSessionSummary;
}

const heuristicCoach = new HeuristicRuleBasedCoach();

function progressMessage(status: MemoryCoachProgress): string {
  switch (status.phase) {
    case 'preparing':
      return 'Preparing the on-device model…';
    case 'downloading':
      return `Downloading the on-device model (${Math.round(status.progress * 100)}%)…`;
    case 'generating':
      if (status.preparation === 'still-pending') {
        return 'The on-device model is still preparing. Firebase can use cloud fallback for this analysis.';
      }
      if (status.preparation === 'failed') {
        return 'On-device setup failed. Firebase can use cloud fallback for this analysis.';
      }
      return 'Analyzing this session…';
  }
}

export function AiCoachPanel({ summary }: AiCoachPanelProps) {
  const consentId = useId();
  const activeRequest = useRef<AbortController | null>(null);
  const [result, setResult] = useState<MemoryCoachResponse | null>(null);
  const [progress, setProgress] = useState<MemoryCoachProgress | null>(null);
  const [cloudConsent, setCloudConsent] = useState(false);
  const fallback = useMemo(() => heuristicCoach.analyzeSession(summary), [summary]);
  const response = result ?? fallback;
  const loading = progress !== null;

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

  const { insight, provider, statusMessage } = response;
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
      title="Cognitive Memory Coach"
      subtitle="Session retrieval feedback and mnemonic strategies"
      icon={<BrainIcon size={22} />}
      headerAction={
        <Badge variant={isFirebase ? 'emerald' : 'violet'} icon={<CpuIcon size={12} />}>
          {isFirebase ? 'Firebase AI Logic' : 'Rule-Based Fallback'}
        </Badge>
      }
      variant="highlight"
      className="ai-coach-panel"
    >
      <div className="ai-coach-transparency-banner" role="status" aria-live="polite">
        <SparklesIcon size={16} />
        <div>
          <span className="ai-coach-transparency-title">Analysis source: {inferenceLabel}</span>
          <p className="ai-coach-transparency-desc">{statusMessage}</p>
        </div>
      </div>

      <div className="ai-coach-controls" role="group" aria-label="Memory coach analysis options">
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={() => void runAnalysis('on-device')}
          disabled={loading}
        >
          Analyze on this device only
        </button>

        <div className="ai-coach-consent">
          <label className="ai-coach-consent__label" htmlFor={consentId}>
            <input
              id={consentId}
              type="checkbox"
              checked={cloudConsent}
              onChange={(event) => setCloudConsent(event.currentTarget.checked)}
              disabled={loading}
            />
            <span>
              I agree that this analysis may send this session’s exam/subject/topic, practice mode,
              card prompts, expected answers, my responses, result counts and accuracy to Google’s
              Gemini cloud if on-device inference is unavailable. This consent applies to this
              analysis only.
            </span>
          </label>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => void runAnalysis('hybrid')}
            disabled={loading || !cloudConsent}
          >
            Analyze with on-device preference and cloud fallback
          </button>
        </div>
      </div>

      {progress && (
        <div className="ai-coach-controls">
          <p className="ai-coach-progress" role="status">{progressMessage(progress)}</p>
          <button type="button" className="btn btn--outline btn--sm" onClick={cancelAnalysis}>
            Cancel AI analysis
          </button>
        </div>
      )}

      <div className="ai-coach-section">
        <h3 className="ai-coach-section__title">
          <CheckCircleIcon size={16} /> Retrieval Diagnosis
        </h3>
        <p className="ai-coach-diagnosis-text">{insight.patternSummary}</p>
      </div>

      {insight.recurringMistakes.length > 0 && (
        <div className="ai-coach-section">
          <h3 className="ai-coach-section__title">
            <AlertTriangleIcon size={16} /> Identified Retrieval Friction Points
          </h3>
          <ul className="ai-coach-mistakes-list">
            {insight.recurringMistakes.map((mistake, idx) => (
              <li key={`${idx}-${mistake}`} className="ai-coach-mistake-item">
                <span className="ai-coach-mistake-bullet" />
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {insight.suggestedTechniques.length > 0 && (
        <div className="ai-coach-section">
          <h3 className="ai-coach-section__title">
            <BookOpenIcon size={16} /> Recommended Mnemonic Techniques
          </h3>
          <div className="ai-coach-techniques-grid">
            {insight.suggestedTechniques.map((tech, idx) => (
              <div key={`${tech.technique}-${idx}`} className="ai-coach-technique-card">
                <div className="ai-coach-technique-card__top">
                  <span className="ai-coach-technique-card__name">{tech.name}</span>
                  <Badge variant="amber" size="sm">
                    {tech.technique.toUpperCase()}
                  </Badge>
                </div>
                <p className="ai-coach-technique-card__desc">{tech.description}</p>
                <div className="ai-coach-technique-card__example">
                  <span className="text-muted-tiny">Suggested Application:</span>
                  <p>{tech.appliedExample}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {insight.recommendedNextStep && (
        <div className="ai-coach-next-step-box">
          <span className="text-muted-label">Recommended Training Action</span>
          <p className="ai-coach-next-step-text">{insight.recommendedNextStep}</p>
        </div>
      )}
    </Card>
  );
}
