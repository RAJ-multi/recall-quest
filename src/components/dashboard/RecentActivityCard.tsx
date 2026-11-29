import type { RecentActivityItem } from '../../types/dashboard.ts';
import { Card } from '../common/Card.tsx';
import {
  ClockIcon,
  BrainIcon,
  FlameIcon,
  GamesIcon,
  CheckCircleIcon,
  ZapIcon,
} from '../common/Icons.tsx';

interface RecentActivityCardProps {
  activities: RecentActivityItem[];
}

export function RecentActivityCard({ activities }: RecentActivityCardProps) {
  const getActivityIcon = (type: RecentActivityItem['type']) => {
    switch (type) {
      case 'recall_session':
        return <BrainIcon size={16} />;
      case 'streak_milestone':
        return <FlameIcon size={16} />;
      case 'game':
        return <GamesIcon size={16} />;
      case 'deck_mastery':
        return <CheckCircleIcon size={16} />;
    }
  };

  const getActivityTypeClass = (type: RecentActivityItem['type']) => {
    switch (type) {
      case 'recall_session':
        return 'activity-node--violet';
      case 'streak_milestone':
        return 'activity-node--amber';
      case 'game':
        return 'activity-node--cyan';
      case 'deck_mastery':
        return 'activity-node--emerald';
    }
  };

  return (
    <Card
      title="Recent Memory Activity"
      subtitle="Your latest study milestones, arena games and XP earnings"
      icon={<ClockIcon size={20} />}
      className="recent-activity-card"
    >
      {activities.length === 0 ? (
        <div className="dashboard-empty-state">
          <div className="dashboard-empty-state__icon">
            <ClockIcon size={24} />
          </div>
          <p className="dashboard-empty-state__title">No study activity recorded yet</p>
          <p className="dashboard-empty-state__desc">
            Add an examination and complete a recall session to start building your learning timeline and XP history.
          </p>
        </div>
      ) : (
        <div className="activity-timeline">
          {activities.map((item) => (
            <article key={item.id} className="activity-item">
              <div className={`activity-item__node ${getActivityTypeClass(item.type)}`} aria-hidden="true">
                {getActivityIcon(item.type)}
              </div>

              <div className="activity-item__content">
                <div className="activity-item__top-row">
                  <h3 className="activity-item__title">{item.title}</h3>
                  <span className="activity-item__time">{item.timeAgo}</span>
                </div>

                <p className="activity-item__details">{item.details}</p>

                <div className="activity-item__meta-row">
                  <span className="activity-item__xp-badge">
                    <ZapIcon size={12} />
                    +{item.xpEarned} XP
                  </span>
                  {item.accuracy !== undefined && (
                    <span className="activity-item__acc-badge">
                      {item.accuracy}% Accuracy
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </Card>
  );
}
