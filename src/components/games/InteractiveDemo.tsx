import { useI18n } from '../../i18n/useI18n.ts';
import { useEffect, useRef, useState } from 'react';
import type { GameSessionSummary, RecallChallengeCard } from '../../types/game.ts';
import { CodeRecallGame } from './CodeRecallGame.tsx';
import { GameSessionSummaryView } from './GameSessionSummaryView.tsx';

const sampleDeck: RecallChallengeCard[] = [
  {
    id: 'demo-inequality',
    examId: 'interactive-demo',
    examTitle: 'Sample Study Deck',
    subject: 'Math fundamentals',
    topicId: 'sample-math',
    topicTitle: 'Math fundamentals',
    prompt: 'Write the inequality using x for values of at least 5.',
    term: 'x ≥ 5',
    contextNotes: 'The line below the greater-than sign includes the boundary value of 5.',
  },
  {
    id: 'demo-hypotenuse',
    examId: 'interactive-demo',
    examTitle: 'Sample Study Deck',
    subject: 'Math fundamentals',
    topicId: 'sample-math',
    topicTitle: 'Math fundamentals',
    prompt: 'In a right triangle, what is the side opposite the 90-degree angle called?',
    term: 'hypotenuse',
    contextNotes: 'It is the longest side of a right triangle.',
  },
];

export function InteractiveDemo({ onExit }: { onExit: () => void }) {
  const { t } = useI18n();
  const [deck, setDeck] = useState(sampleDeck);
  const [summary, setSummary] = useState<GameSessionSummary | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, [summary]);

  function startSession(cards: RecallChallengeCard[]) {
    setDeck(cards);
    setSummary(null);
  }

  return (
    <main className="interactive-demo">
      <header>
        <h1 ref={heading} tabIndex={-1}>{t('interactiveDemo.sampleStudyDeck')}</h1>
        <p className="text-muted">{t('interactiveDemo.mathFundamentalsDemoResultsStayOut')}</p>
      </header>
      {summary ? (
        <GameSessionSummaryView
          isDemo
          summary={summary}
          storageWarning={null}
          onReplayReview={startSession}
          onStartNewSession={() => startSession(sampleDeck)}
          onReturnToLobby={onExit}
        />
      ) : (
        <CodeRecallGame
          deck={deck}
          memorizeSeconds={8}
          showXp={false}
          onSessionComplete={setSummary}
          onCancel={onExit}
        />
      )}
    </main>
  );
}
