import { useI18n } from '../../i18n/useI18n.ts';
import type { ReactNode } from 'react';
import { GlassSelection } from '../common/GlassSelection.tsx';
import {
  LogoIcon,
  DashboardIcon,
  ExamsIcon,
  GamesIcon,
  ProgressIcon,
  SettingsIcon,
  CloseIcon,
  ZapIcon,
} from '../common/Icons.tsx';

export type NavTabId = 'dashboard' | 'exams' | 'games' | 'progress' | 'settings';

interface SidebarProps {
  currentTab: NavTabId;
  liquidGlass: boolean;
  onSelectTab: (tab: NavTabId) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  userLevel: number;
  userTitle: string;
  currentXp: number;
  nextLevelXp: number;
  activeExamsCount?: number;
}

interface NavItem {
  id: NavTabId;
  label: string;
  icon: ReactNode;
  badge?: string;
  badgeVariant?: 'violet' | 'emerald' | 'amber';
}

export function Sidebar({
  currentTab,
  liquidGlass,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  userLevel,
  userTitle,
  currentXp,
  nextLevelXp,
  activeExamsCount = 0,
}: SidebarProps) {
  const { t, language } = useI18n();
  const xpPercent =
    nextLevelXp > 0 ? Math.min(100, Math.max(0, Math.round((currentXp / nextLevelXp) * 100))) : 0;
  const xpLeft = Math.max(0, nextLevelXp - currentXp);
  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: t('sidebar.dashboard'),
      icon: <DashboardIcon size={18} />,
    },
    {
      id: 'exams',
      label: t('sidebar.myExams'),
      icon: <ExamsIcon size={18} />,
      badge: activeExamsCount > 0 ? t('sidebar.activeExamCount', { count: activeExamsCount }) : undefined,
      badgeVariant: 'amber',
    },
    {
      id: 'games',
      label: t('sidebar.memoryGames'),
      icon: <GamesIcon size={18} />,
      badge: t('sidebar.arena'),
      badgeVariant: 'violet',
    },
    {
      id: 'progress',
      label: t('sidebar.progressMastery'),
      icon: <ProgressIcon size={18} />,
    },
    {
      id: 'settings',
      label: t('sidebar.settings'),
      icon: <SettingsIcon size={18} />,
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpenMobile ? 'sidebar--open' : ''}`}
        aria-label={t('sidebar.sidebarNavigation')}
      >
        {/* Brand header */}
        <div className="sidebar__brand">
          <div className="sidebar__brand-identity">
            <LogoIcon size={32} />
            <div className="sidebar__brand-text">
              <span className="sidebar__brand-title">RECALL QUEST</span>
              <span className="sidebar__brand-subtitle">{t('sidebar.masteryEngine')}</span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar__close-btn"
            onClick={onCloseMobile}
            aria-label={t('sidebar.closeNavigationSidebar')}
          >
            <CloseIcon size={20} />
          </button>
        </div>

        {/* Navigation list */}
        <nav className="sidebar__nav" aria-label={t('sidebar.mainMenu')}>
          <ul className="sidebar__nav-list">
            {liquidGlass && <GlassSelection as="li" selection={currentTab} />}
            {navItems.map((item) => {
              const isActive = currentTab === item.id;
              return (
                <li key={item.id} className="sidebar__nav-item">
                  <button
                    type="button"
                    className={`sidebar__nav-link ${isActive ? 'sidebar__nav-link--active' : ''}`}
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="sidebar__nav-icon">{item.icon}</span>
                    <span className="sidebar__nav-label">{item.label}</span>
                    {item.badge && (
                      <span className={`sidebar__badge sidebar__badge--${item.badgeVariant ?? 'violet'}`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Quest Status Mini-Widget in sidebar footer */}
        <div className="sidebar__footer">
          <div className="sidebar__quest-card">
            <div className="sidebar__quest-header">
              <div className="sidebar__quest-icon">
                <ZapIcon size={16} />
              </div>
              <div className="sidebar__quest-meta">
                <span className="sidebar__quest-title">{t('sidebar.season1Novum')}</span>
                <span className="sidebar__quest-rank">{t('sidebar.lvlUserlevelUsertitle', { userLevel, userTitle })}</span>
              </div>
            </div>
            <div className="sidebar__quest-bar">
              <div className="sidebar__quest-bar-fill" style={{ width: `${xpPercent}%` }} />
            </div>
            <div className="sidebar__quest-footer">
              <span>{t('sidebar.nextLevelLvValue', { value: userLevel + 1 })}</span>
              <span className="text-violet">{t('sidebar.valueXpLeft', { value: xpLeft.toLocaleString(language) })}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

