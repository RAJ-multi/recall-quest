import { useState, useMemo } from 'react';
import type { NavTabId } from '../layout/Sidebar.tsx';
import type { ExamItem } from '../../types/exam.ts';
import type { GameMode, RecallChallengeCard, GameSessionSummary } from '../../types/game.ts';
import { generateChallengeDeck } from '../../services/recallChallengeService.ts';
import { isSpeechRecognitionSupported } from '../../services/speechRecognitionService.ts';
import { saveCompletedSession } from '../../services/analyticsStorage.ts';
import {
  recordSessionSrsAttempts,
  getSrsQueueSummary,
  buildSrsChallengeDeck,
} from '../../services/srsScheduler.ts';
import { CodeRecallGame } from './CodeRecallGame.tsx';
import { VoiceRecallGame } from './VoiceRecallGame.tsx';
import { GameSessionSummaryView } from './GameSessionSummaryView.tsx';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import {
  GamesIcon,
  KeyboardIcon,
  MicIcon,
  PlayIcon,
  SparklesIcon,
  BookOpenIcon,
  ClockIcon,
  TargetIcon,
  PlusIcon,
  ArrowRightIcon,
} from '../common/Icons.tsx';

interface MemoryGamesArenaProps {
  exams: ExamItem[];
  onSelectTab: (tab: NavTabId) => void;
  preselectedExamId?: string | null;
  preselectedTopicId?: string | null;
  preselectedMode?: GameMode;
  defaultMemorizeSeconds?: number;
  initialCustomDeck?: RecallChallengeCard[];
  onSessionSaved?: (summary: GameSessionSummary) => void;
  level: number;
}

export function MemoryGamesArena({
  exams,
  onSelectTab,
  preselectedExamId,
  preselectedTopicId,
  preselectedMode,
  defaultMemorizeSeconds = 5,
  initialCustomDeck,
  onSessionSaved,
  level,
}: MemoryGamesArenaProps) {
  const [selectedMode, setSelectedMode] = useState<GameMode>(preselectedMode ?? 'code');
  const [selectedExamId, setSelectedExamId] = useState<string>(() => {
    if (preselectedExamId && exams.some((e) => e.id === preselectedExamId)) {
      return preselectedExamId;
    }
    return exams.length > 0 ? exams[0].id : '';
  });
  const [selectedTopicId, setSelectedTopicId] = useState<string>(preselectedTopicId ?? 'all');
  const [memorizeSeconds, setMemorizeSeconds] = useState<number>(defaultMemorizeSeconds);
  const [cardCount, setCardCount] = useState<number>(5);

  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'summary'>(() => {
    return initialCustomDeck && initialCustomDeck.length > 0 ? 'playing' : 'lobby';
  });
  const [activeDeck, setActiveDeck] = useState<RecallChallengeCard[]>(() => {
    return initialCustomDeck && initialCustomDeck.length > 0 ? initialCustomDeck : [];
  });
  const [currentSummary, setCurrentSummary] = useState<GameSessionSummary | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const isSpeechSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const srsSummary = getSrsQueueSummary();

  // Current selected exam object
  const currentExam = useMemo(() => {
    return exams.find((e) => e.id === selectedExamId) ?? exams[0] ?? null;
  }, [exams, selectedExamId]);

  // Handle launching a new game session
  const handleLaunchGame = (customDeck?: RecallChallengeCard[]) => {
    if (!currentExam) return;

    const deck =
      customDeck && customDeck.length > 0
        ? customDeck
        : generateChallengeDeck(exams, currentExam.id, selectedTopicId, cardCount);

    if (deck.length === 0) {
      alert('Selected topic has no available concept cards. Please select another topic or exam.');
      return;
    }

    setActiveDeck(deck);
    setGameState('playing');
  };

  const handleSessionComplete = (summary: GameSessionSummary) => {
    const saved = saveCompletedSession(summary);
    if (saved) {
      const scheduleSaved = recordSessionSrsAttempts(summary.attempts, summary.sessionId);
      setStorageWarning(scheduleSaved ? null : 'Results and XP were saved, but the review schedule could not be updated.');
      onSessionSaved?.(summary);
    } else {
      setStorageWarning('Results, XP and review schedule changes could not be saved.');
    }
    setCurrentSummary(summary);
    setGameState('summary');
  };

  // If currently active in a game session
  if (gameState === 'playing' && activeDeck.length > 0) {
    if (selectedMode === 'code') {
      return (
        <CodeRecallGame
          deck={activeDeck}
          memorizeSeconds={memorizeSeconds}
          onSessionComplete={handleSessionComplete}
          onCancel={() => setGameState('lobby')}
        />
      );
    }

    return (
      <VoiceRecallGame
        deck={activeDeck}
        memorizeSeconds={memorizeSeconds}
        onSessionComplete={handleSessionComplete}
        onCancel={() => setGameState('lobby')}
        onSwitchToCodeMode={() => setSelectedMode('code')}
      />
    );
  }

  // If in summary state
  if (gameState === 'summary' && currentSummary) {
    return (
      <GameSessionSummaryView
        summary={currentSummary}
        level={level}
        storageWarning={storageWarning}
        onReplayReview={handleLaunchGame}
        onStartNewSession={() => setGameState('lobby')}
        onReturnToLobby={() => setGameState('lobby')}
      />
    );
  }

  // Empty state: No exams available
  if (exams.length === 0) {
    return (
      <div className="arena-empty-state">
        <Card variant="accent-border" className="arena-empty-card">
          <div className="arena-empty-content">
            <div className="arena-empty-icon-wrap">
              <GamesIcon size={36} />
            </div>
            <h2>No Examination Syllabi Available</h2>
            <p>
              The Memory Games Arena trains your memory using real curriculum topics from your exams.
              Create an exam in My Exams, then add a topic to its syllabus to unlock your first session.
            </p>
            <div className="arena-empty-actions">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => onSelectTab('exams')}
              >
                <PlusIcon size={18} />
                <span>Go to My Exams & Syllabi</span>
              </button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="arena-layout">
      {/* Hero Header */}
      <div className="arena-hero">
        <div className="arena-hero__meta">
          <Badge variant="violet" icon={<SparklesIcon size={14} />}>
            Arena & Spaced Repetition Active
          </Badge>
          <h1 className="arena-hero__title">Memory Games Arena</h1>
          <p className="arena-hero__subtitle">
            Gamified multi-sensory recall engine. Train your synaptic retrieval through timed keyboard reproduction, spoken speech recognition, and SM-2 spaced repetition.
          </p>
        </div>
      </div>

      {/* Smart Review Quick Queue Banner if items are due */}
      {srsSummary.dueTodayCount + srsSummary.overdueCount > 0 && (
        <div className="arena-srs-banner">
          <div className="arena-srs-banner__info">
            <span className="arena-srs-banner__badge">
              <ClockIcon size={14} /> Spaced Review Queue
            </span>
            <span className="arena-srs-banner__title">
              {srsSummary.overdueCount > 0
                ? `${srsSummary.overdueCount} overdue & ${srsSummary.dueTodayCount} due today`
                : `${srsSummary.dueTodayCount} concepts due for recall today`}
            </span>
            <span className="arena-srs-banner__desc">
              Review before forgetting curves decay to reinforce long-term consolidation.
            </span>
          </div>

          <button
            type="button"
            className="btn btn--primary arena-srs-banner__cta"
            onClick={() => handleLaunchGame(buildSrsChallengeDeck({ filterType: 'all_due' }))}
          >
            <PlayIcon size={18} />
            <span>Launch Spaced Review ({srsSummary.dueTodayCount + srsSummary.overdueCount})</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      )}

      {/* Mode Selection Cards */}
      <div className="arena-mode-grid" role="radiogroup" aria-label="Select Game Mode">
        {/* Card 1: Code Recall */}
        <div
          className={`arena-mode-card ${selectedMode === 'code' ? 'arena-mode-card--active' : ''}`}
          onClick={() => setSelectedMode('code')}
          role="radio"
          aria-checked={selectedMode === 'code'}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') setSelectedMode('code');
          }}
        >
          <div className="arena-mode-card__top">
            <div className="arena-mode-card__icon-badge arena-mode-card__icon-badge--violet">
              <KeyboardIcon size={24} />
            </div>
            <Badge variant={selectedMode === 'code' ? 'emerald' : 'neutral'} size="sm">
              {selectedMode === 'code' ? 'Selected' : 'Keyboard'}
            </Badge>
          </div>
          <h2 className="arena-mode-card__title">Code Recall</h2>
          <p className="arena-mode-card__desc">
            Visual flash memorization followed by blind keyboard reproduction. Trains exact spelling, precision terminology, and character recall under pressure.
          </p>
          <div className="arena-mode-card__features">
            <span className="arena-mode-card__pill">• 3s-8s Timed Flash</span>
            <span className="arena-mode-card__pill">• Answer Comparison</span>
          </div>
        </div>

        {/* Card 2: Voice Recall */}
        <div
          className={`arena-mode-card ${selectedMode === 'voice' ? 'arena-mode-card--active' : ''}`}
          onClick={() => setSelectedMode('voice')}
          role="radio"
          aria-checked={selectedMode === 'voice'}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') setSelectedMode('voice');
          }}
        >
          <div className="arena-mode-card__top">
            <div className="arena-mode-card__icon-badge arena-mode-card__icon-badge--amber">
              <MicIcon size={24} />
            </div>
            <Badge
              variant={isSpeechSupported ? (selectedMode === 'voice' ? 'emerald' : 'amber') : 'rose'}
              size="sm"
            >
              {isSpeechSupported ? (selectedMode === 'voice' ? 'Selected' : 'Voice Input') : 'Unsupported Browser'}
            </Badge>
          </div>
          <h2 className="arena-mode-card__title">Voice Recall</h2>
          <p className="arena-mode-card__desc">
            Speak the concept out loud using browser speech recognition. Your browser may send audio to its speech provider. Choose Code Recall to type instead.
          </p>
          <div className="arena-mode-card__features">
            <span className="arena-mode-card__pill">• Web Speech API</span>
            <span className="arena-mode-card__pill">• Live Waveform</span>
            <span className="arena-mode-card__pill">• Transcript Review</span>
          </div>
        </div>
      </div>

      {/* Session Configuration Card */}
      <Card
        title="Session Configuration"
        subtitle="Select the syllabus target and fine-tune your retrieval difficulty"
        icon={<TargetIcon size={20} />}
        variant="highlight"
        className="arena-config-card"
      >
        <div className="arena-config-grid">
          {/* Select Exam */}
          <div className="arena-config-group">
            <label htmlFor="arena-select-exam" className="arena-config-label">
              <BookOpenIcon size={16} /> Target Examination:
            </label>
            <select
              id="arena-select-exam"
              className="arena-config-select"
              value={selectedExamId}
              onChange={(e) => {
                setSelectedExamId(e.target.value);
                setSelectedTopicId('all');
              }}
            >
              {exams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.subject} — {exam.title} ({exam.topics.length} topics)
                </option>
              ))}
            </select>
          </div>

          {/* Select Syllabus Topic */}
          <div className="arena-config-group">
            <label htmlFor="arena-select-topic" className="arena-config-label">
              <SparklesIcon size={16} /> Syllabus Topic:
            </label>
            <select
              id="arena-select-topic"
              className="arena-config-select"
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              disabled={!currentExam || currentExam.topics.length === 0}
            >
              <option value="all">
                All Topics ({currentExam?.topics.length ?? 0} syllabus concepts)
              </option>
              {currentExam?.topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </div>

          {/* Memorization Timer Window */}
          <div className="arena-config-group">
            <label className="arena-config-label">
              <ClockIcon size={16} /> Memorization Window:
            </label>
            <div className="arena-timer-button-group" role="group" aria-label="Memorization Duration">
              {[
                { sec: 3, label: '3s (Blitz)' },
                { sec: 5, label: '5s (Standard)' },
                { sec: 8, label: '8s (Deep)' },
              ].map(({ sec, label }) => (
                <button
                  key={sec}
                  type="button"
                  className={`arena-timer-btn ${memorizeSeconds === sec ? 'arena-timer-btn--active' : ''}`}
                  onClick={() => setMemorizeSeconds(sec)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Card Count */}
          <div className="arena-config-group">
            <label className="arena-config-label">
              <TargetIcon size={16} /> Sprint Length:
            </label>
            <div className="arena-timer-button-group" role="group" aria-label="Sprint Card Count">
              {[
                { count: 5, label: '5 Concepts' },
                { count: 10, label: '10 Concepts' },
              ].map(({ count, label }) => (
                <button
                  key={count}
                  type="button"
                  className={`arena-timer-btn ${cardCount === count ? 'arena-timer-btn--active' : ''}`}
                  onClick={() => setCardCount(count)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Launch CTA */}
        <div className="arena-config-footer">
          <button
            type="button"
            className="btn btn--primary btn--lg arena-launch-btn"
            onClick={() => handleLaunchGame()}
            disabled={!currentExam || currentExam.topics.length === 0}
          >
            <PlayIcon size={20} />
            <span>Launch {selectedMode === 'code' ? 'Code Recall' : 'Voice Recall'} Session</span>
            <ArrowRightIcon size={18} />
          </button>

          <span className="arena-config-disclaimer">
            XP and accuracy metrics will feed into your weekly streak and AI Cognitive Memory Coach.
          </span>
        </div>
      </Card>
    </div>
  );
}
