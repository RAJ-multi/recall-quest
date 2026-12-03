import { translateMessage } from './i18n/translateMessage.ts';
import { useI18n } from './i18n/useI18n.ts';
import { useState, useEffect } from 'react';
import type { NavTabId } from './components/layout/Sidebar.tsx';
import type { ExamItem, ExamFormData } from './types/exam.ts';
import type { RecallChallengeCard } from './types/game.ts';
import type { SrsDeckOptions } from './types/srs.ts';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { Header } from './components/layout/Header.tsx';
import { WelcomeHero } from './components/dashboard/WelcomeHero.tsx';
import { MetricCards } from './components/dashboard/MetricCards.tsx';
import { TodayRecallCard } from './components/dashboard/TodayRecallCard.tsx';
import { UpcomingExamsCard } from './components/dashboard/UpcomingExamsCard.tsx';
import { WeakTopicsCard } from './components/dashboard/WeakTopicsCard.tsx';
import { RecentActivityCard } from './components/dashboard/RecentActivityCard.tsx';
import { ExamsPage } from './components/exams/ExamsPage.tsx';
import { MemoryGamesArena } from './components/games/MemoryGamesArena.tsx';
import { ProgressPage } from './components/progress/ProgressPage.tsx';
import { SettingsPage } from './components/settings/SettingsPage.tsx';
import { StudyCoachAssistant } from './components/chat/StudyCoachAssistant.tsx';
import { InteractiveDemo } from './components/games/InteractiveDemo.tsx';
import { AuthPage } from './components/auth/AuthPage.tsx';
import { ResetPasswordView } from './components/auth/ResetPasswordView.tsx';
import { EmailVerificationNotice } from './components/auth/EmailVerificationNotice.tsx';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { useAuth } from './context/useAuth.ts';
import {
  hasCompletedOnboarding,
  getStudentProfile,
} from './services/onboardingStorage.ts';
import {
  loadStoredExams,
  saveStoredExams,
  createNewExam,
  clearSampleExamsOnly,
} from './services/examStorage.ts';
import { getEffectiveSettingsKey, loadAppSettings, saveAppSettings } from './services/settingsStorage.ts';
import { LocaleProvider } from './i18n/LocaleProvider.tsx';
import { applyThemeToDocument } from './services/themeService.ts';
import { soundEffects } from './services/soundEffectsService.ts';
import type { AppSettings } from './types/settings.ts';
import { getSrsQueueSummary, buildSrsChallengeDeck } from './services/srsScheduler.ts';
import { useCurrentTime } from './utils/useCurrentTime.ts';
import { useGlassHighlights } from './utils/useGlassHighlights.ts';
import { buildLiveDashboardData } from './services/dashboardMetricsService.ts';
import { getEffectiveProfileKey, loadProfileCustomization, saveProfileCustomization } from './services/profileStorage.ts';
import type { ProfileCustomization } from './types/profile.ts';
import { SparklesIcon, ArrowRightIcon, AlertTriangleIcon, CloseIcon, BrainIcon } from './components/common/Icons.tsx';
import './App.css';
import './liquidGlass.css';

/**
 * Inner authenticated application content.
 * Subscribes to storage namespace switches to re-hydrate state on user change.
 */
function AuthenticatedApp() {
  const { t, language, setPreference } = useI18n();
  const { user, signOut, error } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTabId>('dashboard');
  const [, setSessionRevision] = useState(0);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [profileKey] = useState(getEffectiveProfileKey);
  const [profile, setProfile] = useState(() => loadProfileCustomization(profileKey));

  // Periodic timestamp hook
  const currentTime = useCurrentTime(60000);

  // Re-hydrate state whenever user namespace changes
  const [storageResult] = useState(() => loadStoredExams());
  const [exams, setExams] = useState<ExamItem[]>(() => storageResult.exams);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(() =>
    storageResult.exams.length > 0 ? storageResult.exams[0].id : null
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [customArenaDeck, setCustomArenaDeck] = useState<RecallChallengeCard[] | undefined>(undefined);

  // Centralized Application Settings
  const [settings, setSettings] = useState<AppSettings>(() => {
    return loadAppSettings().settings;
  });
  const shellRef = useGlassHighlights(settings.liquidGlass, settings.reducedMotion);

  // Storage error and corruption warning banners
  const [storageError, setStorageError] = useState<string | null>(
    () => storageResult.loadError ?? null
  );
  const [corruptedStorageNotice, setCorruptedStorageNotice] = useState<string | null>(() => {
    if (storageResult.wasCorrupted) {
      return storageResult.canSafelyWrite
        ? 'Some stored examination records were invalid. A copy of the original data was preserved before loading the recoverable exams.'
        : 'Some stored examination records were invalid and the original data could not be backed up. Editing is disabled to protect the stored records.';
    }
    return null;
  });

  // Apply theme, accent, and reduced-motion changes to DOM root immediately
  useEffect(() => {
    soundEffects.setEnabled(settings.soundEffectsEnabled);
    const cleanup = applyThemeToDocument(
      settings.theme,
      settings.accentColor,
      settings.density,
      settings.reducedMotion
    );
    return cleanup;
  }, [settings.theme, settings.accentColor, settings.density, settings.reducedMotion, settings.soundEffectsEnabled]);

  const handleUpdateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    saveAppSettings(newSettings);
    if (newSettings.language !== settings.language) setPreference(newSettings.language);
  };

  const srsSummary = getSrsQueueSummary();
  const studentProfile = getStudentProfile();
  const data = buildLiveDashboardData(exams, srsSummary, user, studentProfile, t, language);
  const userProfile = profile.displayName ? { ...data.user, name: profile.displayName } : data.user;

  const handleSaveProfile = (updated: ProfileCustomization) => {
    if (!saveProfileCustomization(updated, profileKey)) return false;
    setProfile(updated);
    return true;
  };

  const persistExamList = (updatedList: ExamItem[], failureMessage: string): boolean => {
    if (!storageResult.canSafelyWrite) {
      setStorageError('Changes are disabled because the original stored exam data could not be backed up.');
      return false;
    }
    if (!saveStoredExams(updatedList)) {
      setStorageError(failureMessage);
      return false;
    }
    setExams(updatedList);
    setStorageError(null);
    return true;
  };

  // Handle escape key to close mobile nav
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileNavOpen) {
        setIsMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileNavOpen]);

  // Exam state actions with persistence error checking
  const handleSaveExam = (formData: ExamFormData, editingExamId?: string): boolean => {
    const now = new Date().toISOString();
    let updatedList: ExamItem[];

    if (editingExamId) {
      updatedList = exams.map((exam) => {
        if (exam.id === editingExamId) {
          return {
            ...exam,
            title: formData.title,
            subject: formData.subject,
            examDate: formData.examDate,
            examTime: formData.examTime,
            priority: formData.priority,
            isSample: false,
            updatedAt: now,
          };
        }
        return exam;
      });
    } else {
      const newExam = createNewExam(formData);
      updatedList = [newExam, ...exams];
    }

    if (!persistExamList(updatedList, 'Unable to save changes to browser storage. No changes were applied.')) return false;
    if (!editingExamId) setSelectedExamId(updatedList[0].id);
    return true;
  };

  const handleDeleteExam = (examId: string): boolean => {
    const updatedList = exams.filter((e) => e.id !== examId);
    if (!persistExamList(updatedList, 'Unable to delete the examination from browser storage. No changes were applied.')) return false;

    if (selectedExamId === examId) {
      setSelectedExamId(updatedList.length > 0 ? updatedList[0].id : null);
    }
    return true;
  };

  const handleUpdateExam = (updatedExam: ExamItem): boolean => {
    const promotedExam: ExamItem = {
      ...updatedExam,
      isSample: false,
    };
    const updatedList = exams.map((e) => (e.id === promotedExam.id ? promotedExam : e));
    return persistExamList(updatedList, 'Unable to save syllabus changes to browser storage. No changes were applied.');
  };

  const handleClearSampleData = (): boolean => {
    const userExamsOnly = clearSampleExamsOnly(exams);
    if (!persistExamList(userExamsOnly, 'Unable to remove sample data from browser storage. No changes were applied.')) return false;

    if (selectedExamId && !userExamsOnly.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(userExamsOnly.length > 0 ? userExamsOnly[0].id : null);
    }
    return true;
  };

  const scrollToRecall = () => {
    const el = document.querySelector('.today-recall-card');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const btn = el.querySelector('button');
      btn?.focus();
    }
  };

  const handleNavigateToExam = (examId: string) => {
    setSelectedExamId(examId);
    setActiveTab('exams');
  };

  const handleLaunchPracticeFromAnalytics = (examId: string, topicId: string) => {
    setCustomArenaDeck(undefined);
    setSelectedExamId(examId);
    setSelectedTopicId(topicId);
    setActiveTab('games');
  };

  const handleStartSrsReview = (options?: SrsDeckOptions) => {
    const deck = buildSrsChallengeDeck(options ?? { filterType: 'all_due' });
    if (deck.length === 0) {
      setCustomArenaDeck(undefined);
      setActiveTab('games');
      return;
    }
    setCustomArenaDeck(deck);
    setActiveTab('games');
  };

  return (
    <div ref={shellRef} className="app-shell" data-liquid-glass={settings.liquidGlass || undefined}>
      {/* Responsive Left Navigation Sidebar */}
      <Sidebar
        currentTab={activeTab}
        liquidGlass={settings.liquidGlass}
        onSelectTab={setActiveTab}
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
        userLevel={userProfile.level}
        userTitle={userProfile.title}
        currentXp={userProfile.currentXp}
        nextLevelXp={userProfile.nextLevelXp}
        activeExamsCount={exams.length}
      />

      {/* Main App Container */}
      <div className="app-main">
        {/* Top Header */}
        <Header
          user={userProfile}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onSignOut={signOut}
          account={user}
          profile={profile}
          totalXp={data.totalXp}
          achievements={data.earnedAchievements}
          reducedMotion={settings.reducedMotion}
          onSaveProfile={handleSaveProfile}
        />

        {/* Global Storage Notices & Error Alerts */}
        {storageError && (
          <div role="alert" className="storage-alert-banner storage-alert-banner--error">
            <div className="storage-alert-banner__content">
              <AlertTriangleIcon size={18} />
              <span>{translateMessage(t, storageError)}</span>
            </div>
            <button
              type="button"
              className="storage-alert-banner__close"
              onClick={() => setStorageError(null)}
              aria-label={t('app.dismissStorageWarning')}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        )}

        {error && <div role="alert" className="storage-alert-banner">{translateMessage(t, error)}</div>}

        {corruptedStorageNotice && (
          <div role="status" className="storage-alert-banner storage-alert-banner--warning">
            <div className="storage-alert-banner__content">
              <AlertTriangleIcon size={18} />
              <span>{translateMessage(t, corruptedStorageNotice)}</span>
            </div>
            <button
              type="button"
              className="storage-alert-banner__close"
              onClick={() => setCorruptedStorageNotice(null)}
              aria-label={t('app.dismissDataIntegrityNotice')}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        )}

        {/* Dynamic Content Area */}
        <main id="main-content" className="app-content" tabIndex={-1}>
          {activeTab === 'dashboard' && (
            <div className="dashboard-layout">
              {/* 1. Motivational Welcome Section */}
              <WelcomeHero
                onStartRecallClick={scrollToRecall}
                cardsDueCount={srsSummary.dueTodayCount + srsSummary.overdueCount}
                estimatedMinutes={data.recallQueue.estimatedMinutes}
                streakDays={data.streak.currentDays}
                studentName={profile.displayName || studentProfile?.displayName || (user && !user.isGuest ? user.fullName : undefined)}
                activeDecksCount={exams.length}
                isGuest={user?.isGuest}
              />

              {/* 2. XP, Streak, Level & Global Standing Cards */}
              <MetricCards
                user={userProfile}
                streak={data.streak}
                metrics={data.metrics}
              />

              {/* 3. Core Dashboard Grid */}
              <div className="dashboard-grid">
                <div className="dashboard-grid__col dashboard-grid__col--main">
                  <TodayRecallCard
                    queue={data.recallQueue}
                    srsSummary={srsSummary}
                    onStartRecall={handleStartSrsReview}
                  />

                  <UpcomingExamsCard
                    exams={exams}
                    onNavigateToExam={handleNavigateToExam}
                    onAddNewExam={() => setActiveTab('exams')}
                    currentTime={currentTime}
                  />
                </div>

                <div className="dashboard-grid__col dashboard-grid__col--side">
                  <WeakTopicsCard topics={data.weakTopics} />
                  <RecentActivityCard activities={data.recentActivity} />
                </div>
              </div>

              {/* Footer */}
              <footer className="dashboard-footer" role="contentinfo">
                <div className="dashboard-footer__inner">
                  <span className="dashboard-footer__badge">
                    <SparklesIcon size={14} />
                    {user?.isGuest ? t('app.guestSession') : t('app.cloudSessionActive')}
                  </span>
                  <p className="dashboard-footer__note">{t('app.recallQuestV030Multi')}</p>
                </div>
              </footer>
            </div>
          )}

          {activeTab === 'exams' && (
            <ExamsPage
              exams={exams}
              onSaveExam={handleSaveExam}
              onDeleteExam={handleDeleteExam}
              onUpdateExam={handleUpdateExam}
              onClearSampleData={handleClearSampleData}
              selectedExamId={selectedExamId}
              onSelectExamId={setSelectedExamId}
              currentTime={currentTime}
            />
          )}

          {activeTab === 'games' && (
            <MemoryGamesArena
              exams={exams}
              liquidGlass={settings.liquidGlass}
              onSelectTab={setActiveTab}
              preselectedExamId={selectedExamId}
              preselectedTopicId={selectedTopicId}
              preselectedMode={settings.defaultGameMode}
              defaultMemorizeSeconds={settings.defaultMemorizeSeconds}
              initialCustomDeck={customArenaDeck}
              level={userProfile.level}
              onSessionSaved={() => setSessionRevision((revision) => revision + 1)}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressPage
              exams={exams}
              onSelectTab={setActiveTab}
              onPracticeTopic={handleLaunchPracticeFromAnalytics}
              onStartSrsReview={handleStartSrsReview}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onDataReset={() => {
                setExams(loadStoredExams().exams);
              }}
            />
          )}

          {activeTab !== 'dashboard' && activeTab !== 'exams' && activeTab !== 'games' && activeTab !== 'progress' && activeTab !== 'settings' && (
            <div className="tab-placeholder-view">
              <div className="tab-placeholder-view__card">
                <div className="tab-placeholder-view__icon-wrap">
                  <SparklesIcon size={32} />
                </div>
                <h2>{t('app.moduleScheduled')}</h2>
                <p>{t('app.theCoreDashboardMyExamsMemory')}</p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setActiveTab('dashboard')}
                >
                  <span>{t('app.returnToDashboard')}</span>
                  <ArrowRightIcon size={16} />
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Globally Persistent AI Study Coach Floating Assistant */}
      <StudyCoachAssistant
        exams={exams}
        srsSummary={srsSummary}
        settings={settings}
        onNavigateTab={setActiveTab}
        onStartSrsReview={handleStartSrsReview}
        onSelectExam={(examId) => {
          setSelectedExamId(examId);
          setActiveTab('exams');
        }}
      />

    </div>
  );
}

/**
 * Root Application Router & Authentication Gate.
 * Explicitly guards against rendering previous user data during session transitions.
 */
function AppRoot() {
  const { t } = useI18n();
  const { status, user } = useAuth();

  if (status === 'loading') {
    return (
      <div className="auth-loading-screen" role="status" aria-live="polite">
        <BrainIcon size={36} className="text-violet" style={{ marginBottom: '16px', opacity: 0.8 }} />
        <div className="auth-loading-spinner" aria-hidden="true" />
        <h2 className="auth-loading-title">{t('app.initializingRecallQuest')}</h2>
        <p className="auth-loading-desc">{t('app.synchronizingSecureStorageNamespace')}</p>
      </div>
    );
  }

  if (status === 'reset_password') {
    return <ResetPasswordView />;
  }

  if (status === 'awaiting_email') {
    return <EmailVerificationNotice />;
  }

  if (status === 'unauthenticated') {
    return <GuestEntry />;
  }

  return <StudyWorkspace key={user?.isGuest ? 'guest' : `account:${user?.id}`} />;
}

function GuestEntry() {
  const [showDemo, setShowDemo] = useState(false);
  return showDemo
    ? <InteractiveDemo onExit={() => setShowDemo(false)} />
    : <AuthPage onTryDemo={() => setShowDemo(true)} />;
}

function StudyWorkspace() {
  const [, setOnboardingRevision] = useState(0);
  if (!hasCompletedOnboarding()) {
    return (
      <OnboardingFlow
        onComplete={() => setOnboardingRevision((rev) => rev + 1)}
      />
    );
  }

  return <AuthenticatedApp />;
}

export function App() {
  return (
    <AuthProvider>
      <LocalizedApp />
    </AuthProvider>
  );
}

function LocalizedApp() {
  useAuth();
  return (
    <LocaleProvider key={getEffectiveSettingsKey()}>
      <AppRoot />
    </LocaleProvider>
  );
}

export default App;
