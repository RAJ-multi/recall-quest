import type { OverallAnalyticsSummary } from '../../types/analytics.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import { AwardIcon, SparklesIcon, BrainIcon, ZapIcon, CheckCircleIcon } from '../common/Icons.tsx';

interface MasteryTierCardProps {
  summary: OverallAnalyticsSummary;
}

export function MasteryTierCard({ summary }: MasteryTierCardProps) {
  return (
    <Card
      title="Concept Mastery Architecture"
      subtitle="Multi-session retrieval consolidation based on repeated recall"
      icon={<AwardIcon size={20} />}
      headerAction={
        <Badge variant="emerald" icon={<SparklesIcon size={12} />}>
          {summary.masteryRatePercentage}% Consolidated
        </Badge>
      }
      variant="highlight"
      className="mastery-tier-card"
    >
      <div className="mastery-tier-content">
        {/* Overall Mastery Rate Progress */}
        <div className="mastery-tier-progress-section">
          <div className="mastery-tier-progress-header">
            <span className="text-muted-label">Long-Term Retention Rate</span>
            <span className="mastery-tier-progress-val">
              {summary.conceptsMasteredCount} of {summary.uniqueConceptsEncountered} concepts consolidated
            </span>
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
              <span className="mastery-tier-col__badge">Tier 1</span>
              <BrainIcon size={16} />
            </div>
            <div className="mastery-tier-col__count">
              {summary.conceptsInReviewCount}
            </div>
            <span className="mastery-tier-col__label">In Early Review</span>
            <p className="mastery-tier-col__desc">
              1 attempt recorded or accuracy &lt; 70%. Concepts are in working memory but lack retrieval depth.
            </p>
          </div>

          {/* Tier 2: Developing */}
          <div className="mastery-tier-col mastery-tier-col--developing">
            <div className="mastery-tier-col__top">
              <span className="mastery-tier-col__badge">Tier 2</span>
              <ZapIcon size={16} />
            </div>
            <div className="mastery-tier-col__count">
              {summary.conceptsDevelopingCount}
            </div>
            <span className="mastery-tier-col__label">Developing Retrieval</span>
            <p className="mastery-tier-col__desc">
              2+ successful retrievals with &ge; 70% accuracy. Active memory traces established across sessions.
            </p>
          </div>

          {/* Tier 3: Consolidated Mastery */}
          <div className="mastery-tier-col mastery-tier-col--mastered">
            <div className="mastery-tier-col__top">
              <span className="mastery-tier-col__badge">Tier 3</span>
              <CheckCircleIcon size={16} />
            </div>
            <div className="mastery-tier-col__count">
              {summary.conceptsMasteredCount}
            </div>
            <span className="mastery-tier-col__label">Long-Term Mastery</span>
            <p className="mastery-tier-col__desc">
              3+ successful recalls with &ge; 85% all-time accuracy and zero recent lapses. Synaptic consolidation verified.
            </p>
          </div>
        </div>

        {/* Educational Policy Notice */}
        <div className="mastery-tier-policy-note">
          <SparklesIcon size={16} />
          <span>
            <strong>Recall Quest Strict Mastery Policy:</strong> Concepts are never marked mastered from a single correct attempt. Only repeated, unassisted retrieval across multiple sessions graduates a concept to Tier 3.
          </span>
        </div>
      </div>
    </Card>
  );
}
