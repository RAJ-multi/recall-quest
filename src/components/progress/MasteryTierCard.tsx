import { useI18n } from '../../i18n/useI18n.ts';
import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import { AwardIcon, SparklesIcon, BrainIcon, ZapIcon, CheckCircleIcon } from '../common/Icons.tsx';

interface MasteryTierCardProps {
  summary: OverallAnalyticsSummary;
}

export function MasteryTierCard({ summary }: MasteryTierCardProps) {
  const { t } = useI18n();
  return (
    <Card
      title={t('masteryTierCard.conceptMasteryArchitecture')}
      subtitle={t('masteryTierCard.multiSessionRetrievalConsolidationBasedOn')}
      icon={<AwardIcon size={20} />}
      headerAction={
        <Badge variant="emerald" icon={<SparklesIcon size={12} />}>{t('masteryTierCard.masteryratepercentageConsolidated', { masteryRatePercentage: summary.masteryRatePercentage })}</Badge>
      }
      variant="highlight"
      className="mastery-tier-card"
    >
      <div className="mastery-tier-content">
        {/* Overall Mastery Rate Progress */}
        <div className="mastery-tier-progress-section">
          <div className="mastery-tier-progress-header">
            <span className="text-muted-label">{t('masteryTierCard.longTermRetentionRate')}</span>
            <span className="mastery-tier-progress-val">{t('masteryTierCard.conceptsmasteredcountOfUniqueconceptsencounteredConceptsConsolidated', { conceptsMasteredCount: summary.conceptsMasteredCount, uniqueConceptsEncountered: summary.uniqueConceptsEncountered })}</span>
          </div>
          <ProgressBar
            value={summary.masteryRatePercentage}
            height={8}
            variant="emerald"
            showLabel={false}
          />
        </div>

        {/* 3 Tiered Cards */}
        <div className="mastery-tier-columns">
          {/* Tier 1: In Review */}
          <div className="mastery-tier-col mastery-tier-col--review">
            <div className="mastery-tier-col__top">
              <span className="mastery-tier-col__badge">{t('masteryTierCard.tier1')}</span>
              <BrainIcon size={16} />
            </div>
            <div className="mastery-tier-col__count">
              {summary.conceptsInReviewCount}
            </div>
            <span className="mastery-tier-col__label">{t('masteryTierCard.inEarlyReview')}</span>
            <p className="mastery-tier-col__desc">{t('masteryTierCard.1AttemptRecordedOrAccuracy70')}</p>
          </div>

          {/* Tier 2: Developing */}
          <div className="mastery-tier-col mastery-tier-col--developing">
            <div className="mastery-tier-col__top">
              <span className="mastery-tier-col__badge">{t('masteryTierCard.tier2')}</span>
              <ZapIcon size={16} />
            </div>
            <div className="mastery-tier-col__count">
              {summary.conceptsDevelopingCount}
            </div>
            <span className="mastery-tier-col__label">{t('masteryTierCard.developingRetrieval')}</span>
            <p className="mastery-tier-col__desc">{t('masteryTierCard.2SuccessfulRetrievalsWith70Accuracy')}</p>
          </div>

          {/* Tier 3: Consolidated Mastery */}
          <div className="mastery-tier-col mastery-tier-col--mastered">
            <div className="mastery-tier-col__top">
              <span className="mastery-tier-col__badge">{t('masteryTierCard.tier3')}</span>
              <CheckCircleIcon size={16} />
            </div>
            <div className="mastery-tier-col__count">
              {summary.conceptsMasteredCount}
            </div>
            <span className="mastery-tier-col__label">{t('masteryTierCard.longTermMastery')}</span>
            <p className="mastery-tier-col__desc">{t('masteryTierCard.3SuccessfulRecallsWith85All')}</p>
          </div>
        </div>

        {/* Educational Policy Notice */}
        <div className="mastery-tier-policy-note">
          <SparklesIcon size={16} />
          <span>
            <strong>{t('masteryTierCard.recallQuestStrictMasteryPolicy')}</strong>{" " + t('masteryTierCard.conceptsAreNeverMarkedMasteredFrom')}</span>
        </div>
      </div>
    </Card>
  );
}
