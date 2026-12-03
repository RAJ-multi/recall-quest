import { useI18n } from '../../i18n/useI18n.ts';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { UserProfile } from '../../types/dashboard.ts';
import type { UserAuthProfile } from '../../types/auth.ts';
import type { AchievementId, ProfileCustomization } from '../../types/profile.ts';
import { getAccountAvatar } from '../../services/profileStorage.ts';
import { MenuIcon, BellIcon, TrophyIcon, ZapIcon, LogOutIcon } from '../common/Icons.tsx';
import { ProfileAvatar } from '../profile/ProfileAvatar.tsx';
import '../profile/profileAvatar.css';

const ProfileEditor = lazy(() => import('../profile/ProfileEditor.tsx'));

interface HeaderProps {
  user: UserProfile;
  onOpenMobileNav: () => void;
  onSignOut?: () => void;
  account: UserAuthProfile | null;
  profile: ProfileCustomization;
  totalXp: number;
  achievements: AchievementId[];
  reducedMotion: boolean;
  onSaveProfile: (profile: ProfileCustomization) => boolean;
}

export function Header({
  user, onOpenMobileNav, onSignOut, account, profile, totalXp, achievements, reducedMotion, onSaveProfile,
}: HeaderProps) {
  const { t, language } = useI18n();
  const isGuest = account?.isGuest;
  const accountPicture = getAccountAvatar(account?.avatarUrl);
  const avatar = profile.picture === undefined ? accountPicture : profile.picture ?? undefined;
  const profileId = useId();
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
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
          aria-label={t('header.openNavigationMenu')}
        >
          <MenuIcon size={24} />
        </button>

        <div className="dashboard-header__greeting">
          <div className="dashboard-header__greeting-row">
            <h1 className="dashboard-header__title">{t('header.welcomeBack') + " "}<bdi className="text-gradient">{user.name}</bdi>
            </h1>
          </div>
          <p className="dashboard-header__subtitle">{t('header.spacedRecallPrimedForPeakRetention')}</p>
        </div>
      </div>

      <div className="dashboard-header__right">
        {/* Level & XP Progression Widget */}
        <div className="level-indicator" title={t('header.levelLevelCurrentxpNextlevelxpXp', { level: user.level, currentXp: user.currentXp, nextLevelXp: user.nextLevelXp })}>
          <div className="level-indicator__badge">
            <TrophyIcon size={16} />
            <span className="level-indicator__level-num">{t('header.lvlLevel', { level: user.level })}</span>
          </div>
          <div className="level-indicator__info">
            <div className="level-indicator__meta">
              <span className="level-indicator__role">{user.title}</span>
              <span className="level-indicator__xp">
                <ZapIcon size={12} />{t('header.valueValue1Xp', { value: user.currentXp.toLocaleString(language), value1: user.nextLevelXp.toLocaleString(language) })}</span>
            </div>
            <div className="level-indicator__bar">
              <div
                className="level-indicator__bar-fill"
                style={{ width: `${xpPercent}%` }}
                role="progressbar"
                aria-valuenow={user.currentXp}
                aria-valuemin={0}
                aria-valuemax={user.nextLevelXp}
                aria-label={t('header.levelProgressionXppercent', { xpPercent })}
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
            aria-label={t('header.notifications')}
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
              <h2 id="dashboard-notifications-title">{t('header.youReAllCaughtUp')}</h2>
              <p id="dashboard-notifications-description">{t('header.noNewNotificationsRightNow')}</p>
            </section>
          )}
        </div>

        {/* Profile Badge & Logout */}
        <div className="user-profile-badge">
          <button
            ref={profileTriggerRef}
            className="profile-trigger"
            type="button"
            aria-label={t('profile.open')}
            aria-haspopup="dialog"
            aria-expanded={isProfileOpen}
            aria-controls={isProfileOpen ? profileId : undefined}
            onClick={() => {
              setIsNotificationsOpen(false);
              setIsProfileOpen(true);
            }}
          >
            <ProfileAvatar name={user.name} picture={avatar} color={profile.color} showStatus />
            <span className="user-profile-badge__details">
              <bdi className="user-profile-badge__name">{user.name}</bdi>
              <span className="user-profile-badge__rank">{isGuest ? t('header.guestMode') : user.globalRank}</span>
            </span>
          </button>

          {onSignOut && (
            <button
              type="button"
              className="user-profile-logout-btn"
              onClick={onSignOut}
              title={isGuest ? t('header.exitGuestMode') : t('header.signOut')}
              aria-label={isGuest ? t('header.exitGuestMode') : t('header.signOut')}
            >
              <LogOutIcon size={16} />
            </button>
          )}
          {isProfileOpen && (
            <Suspense fallback={null}>
              <ProfileEditor
                id={profileId}
                triggerRef={profileTriggerRef}
                user={user}
                account={account}
                accountPicture={accountPicture}
                profile={profile}
                totalXp={totalXp}
                achievements={achievements}
                reducedMotion={reducedMotion}
                onSave={onSaveProfile}
                onClose={() => setIsProfileOpen(false)}
              />
            </Suspense>
          )}
        </div>
      </div>
    </header>
  );
}

