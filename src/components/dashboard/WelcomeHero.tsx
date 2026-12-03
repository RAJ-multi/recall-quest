import { useI18n } from '../../i18n/useI18n.ts';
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
  const { t } = useI18n();
  const firstName =
    studentName && studentName.trim().length > 0
      ? studentName.trim().split(' ')[0]
      : null;

  return (
    <section className="welcome-hero" aria-label={t('welcomeHero.motivationalWelcome')}>
      <div className="welcome-hero__content">
        <div className="welcome-hero__badge-row">
          <Badge variant="violet" icon={<SparklesIcon size={14} />}>{t('welcomeHero.highYieldSpacedRepetition')}</Badge>
          <Badge variant="neutral">
            {isGuest ? t('welcomeHero.offlineGuestWorkspace') : t('welcomeHero.personalStudyWorkspace')}
          </Badge>
        </div>

        <h2 className="welcome-hero__heading">
          {firstName
            ? t('welcomeHero.welcomeBackFirstnamePrecisionMemoryReinforced', { firstName })
            : t('welcomeHero.precisionMemoryReinforcedIntoIntuition')}
        </h2>

        <p className="welcome-hero__message">{t('welcomeHero.spacedRetrievalLocksInDifficultPathways') + " "}<strong className="text-highlight">{t('welcomeHero.cardsduecountHighPriorityCards', { cardsDueCount })}</strong>{" " + t('welcomeHero.scheduledTodayToSafeguardYour') + " "}<strong className="text-highlight">{t('welcomeHero.streakdaysDayStreak', { streakDays })}</strong>{" " + t('welcomeHero.andAdvanceExamReadiness')}</p>

        <div className="welcome-hero__actions">
          <button
            type="button"
            className="btn btn--primary welcome-hero__cta"
            onClick={onStartRecallClick}
            aria-label={t('welcomeHero.startTodaySRecallSession')}
          >
            <PlayIcon size={16} />
            <span>{t('welcomeHero.startTodaySRecall')}</span>
            <span className="btn__subtext">{t('welcomeHero.estimatedminutesMins', { estimatedMinutes })}</span>
          </button>

          <div className="welcome-hero__quick-meta">
            <span className="welcome-hero__stat-chip">
              <BrainIcon size={16} />
              <span>
                {activeDecksCount} {activeDecksCount === 1 ? t('welcomeHero.activeDeck') : t('welcomeHero.activeDecks')}{" " + t('welcomeHero.queued')}</span>
            </span>
            <span className="welcome-hero__stat-chip">
              <TargetIcon size={16} />
              <span>{t('welcomeHero.90AccuracyTarget')}</span>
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
