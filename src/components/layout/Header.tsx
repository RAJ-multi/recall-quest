import { useEffect, useRef, useState } from 'react';
import type { UserProfile } from '../../types/dashboard.ts';
import { MenuIcon, BellIcon, TrophyIcon, ZapIcon, LogOutIcon } from '../common/Icons.tsx';

interface HeaderProps {
  user: UserProfile;
  onOpenMobileNav: () => void;
  onSignOut?: () => void;
  isGuest?: boolean;
  avatarUrl?: string;
}

export function Header({ user, onOpenMobileNav, onSignOut, isGuest, avatarUrl }: HeaderProps) {
  const xpPercent = Math.round((user.currentXp / user.nextLevelXp) * 100);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const notificationsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationsPanelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (isNotificationsOpen) notificationsPanelRef.current?.focus();
  }, [isNotificationsOpen]);

  useEffect(() => {
    if (!isNotificationsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !notificationsRef.current?.contains(event.target)) {
        setIsNotificationsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNotificationsOpen(false);
        notificationsButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotificationsOpen]);

  return (
    <header className="dashboard-header">
      <div className="dashboard-header__left">
        <button
          type="button"
          className="dashboard-header__menu-btn"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
        >
          <MenuIcon size={24} />
        </button>

        <div className="dashboard-header__greeting">
          <div className="dashboard-header__greeting-row">
            <h1 className="dashboard-header__title">
              Welcome back, <span className="text-gradient">{user.name}</span>
            </h1>
          </div>
          <p className="dashboard-header__subtitle">
            Spaced recall primed for peak retention • Next review milestone in 2 hours
          </p>
        </div>
      </div>

      <div className="dashboard-header__right">
        {/* Level & XP Progression Widget */}
        <div className="level-indicator" title={`Level ${user.level} (${user.currentXp} / ${user.nextLevelXp} XP)`}>
          <div className="level-indicator__badge">
            <TrophyIcon size={16} />
            <span className="level-indicator__level-num">LVL {user.level}</span>
          </div>
          <div className="level-indicator__info">
            <div className="level-indicator__meta">
              <span className="level-indicator__role">{user.title}</span>
              <span className="level-indicator__xp">
                <ZapIcon size={12} />
                {user.currentXp.toLocaleString()} / {user.nextLevelXp.toLocaleString()} XP
              </span>
            </div>
            <div className="level-indicator__bar">
              <div
                className="level-indicator__bar-fill"
                style={{ width: `${xpPercent}%` }}
                role="progressbar"
                aria-valuenow={user.currentXp}
                aria-valuemin={0}
                aria-valuemax={user.nextLevelXp}
                aria-label={`Level progression: ${xpPercent}%`}
              />
            </div>
          </div>
        </div>

        {/* Notification Bell and Empty State */}
        <div className="dashboard-notifications" ref={notificationsRef}>
          <button
            type="button"
            className="dashboard-header__action-btn"
            ref={notificationsButtonRef}
            aria-label="Notifications"
            aria-haspopup="dialog"
            aria-expanded={isNotificationsOpen}
            aria-controls="dashboard-notifications-panel"
            onClick={() => setIsNotificationsOpen((open) => !open)}
          >
            <BellIcon size={18} />
          </button>

          {isNotificationsOpen && (
            <section
              id="dashboard-notifications-panel"
              className="dashboard-notifications__panel"
              role="dialog"
              tabIndex={-1}
              ref={notificationsPanelRef}
              aria-labelledby="dashboard-notifications-title"
              aria-describedby="dashboard-notifications-description"
            >
              <div className="dashboard-notifications__empty-icon" aria-hidden="true">
                <BellIcon size={22} />
              </div>
              <h2 id="dashboard-notifications-title">You&apos;re all caught up!</h2>
              <p id="dashboard-notifications-description">No new notifications right now.</p>
            </section>
          )}
        </div>

        {/* Profile Badge & Logout */}
        <div className="user-profile-badge">
          <div className="user-profile-badge__avatar" aria-hidden="true">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className="user-profile-badge__avatar-img"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            ) : (
              <span>{user.name.split(' ').map((n) => n[0]).join('')}</span>
            )}
            <span className="user-profile-badge__status-dot" />
          </div>
          <div className="user-profile-badge__details">
            <span className="user-profile-badge__name">{user.name}</span>
            <span className="user-profile-badge__rank">{isGuest ? 'Guest Mode' : user.globalRank}</span>
          </div>

          {onSignOut && (
            <button
              type="button"
              className="user-profile-logout-btn"
              onClick={onSignOut}
              title={isGuest ? 'Exit Guest Mode' : 'Sign Out'}
              aria-label={isGuest ? 'Exit Guest Mode' : 'Sign Out'}
            >
              <LogOutIcon size={16} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

