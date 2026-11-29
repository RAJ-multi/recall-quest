import { SparklesIcon, BrainIcon, PlayIcon, TargetIcon } from '../common/Icons.tsx';
import { Badge } from '../common/Badge.tsx';

interface WelcomeHeroProps {
  onStartRecallClick: () => void;
  cardsDueCount: number;
  estimatedMinutes: number;
  streakDays: number;
  studentName?: string;
  activeDecksCount?: number;
  isGuest?: boolean;
}

export function WelcomeHero({
  onStartRecallClick,
  cardsDueCount,
  estimatedMinutes,
  streakDays,
  studentName,
  activeDecksCount = 0,
  isGuest = false,
}: WelcomeHeroProps) {
  const firstName =
    studentName && studentName.trim().length > 0
      ? studentName.trim().split(' ')[0]
      : null;

  return (
    <section className="welcome-hero" aria-label="Motivational Welcome">
      <div className="welcome-hero__content">
        <div className="welcome-hero__badge-row">
          <Badge variant="violet" icon={<SparklesIcon size={14} />}>
            High-Yield Spaced Repetition
          </Badge>
          <Badge variant="neutral">
            {isGuest ? 'Offline Guest Workspace' : 'Personal Study Workspace'}
          </Badge>
        </div>

        <h2 className="welcome-hero__heading">
          {firstName
            ? `Welcome back, ${firstName}. Precision memory, reinforced into intuition.`
            : 'Precision memory, reinforced into intuition.'}
        </h2>

        <p className="welcome-hero__message">
          Spaced retrieval locks in difficult pathways before stress compromises recall.
          You have <strong className="text-highlight">{cardsDueCount} high-priority cards</strong> scheduled
          today to safeguard your <strong className="text-highlight">{streakDays}-day streak</strong> and
          advance exam readiness.
        </p>

        <div className="welcome-hero__actions">
          <button
            type="button"
            className="btn btn--primary welcome-hero__cta"
            onClick={onStartRecallClick}
            aria-label="Start today's recall session"
          >
            <PlayIcon size={16} />
            <span>Start Today&apos;s Recall</span>
            <span className="btn__subtext">~{estimatedMinutes} mins</span>
          </button>

          <div className="welcome-hero__quick-meta">
            <span className="welcome-hero__stat-chip">
              <BrainIcon size={16} />
              <span>
                {activeDecksCount} {activeDecksCount === 1 ? 'active deck' : 'active decks'} queued
              </span>
            </span>
            <span className="welcome-hero__stat-chip">
              <TargetIcon size={16} />
              <span>90% accuracy target</span>
            </span>
          </div>
        </div>
      </div>

      <div className="welcome-hero__graphic" aria-hidden="true">
        <div className="neural-orb">
          <div className="neural-orb__ring neural-orb__ring--1" />
          <div className="neural-orb__ring neural-orb__ring--2" />
          <div className="neural-orb__core">
            <BrainIcon size={44} />
          </div>
        </div>
      </div>
    </section>
  );
}
