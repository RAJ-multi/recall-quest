import { formatSeconds } from '../../i18n/format.ts';
import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState, type ReactNode } from 'react';
import type { AppSettings, AppTheme, AccentColor, LayoutDensity } from '../../types/settings.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
import { GlassSelection } from '../common/GlassSelection.tsx';
import { LanguagePicker } from '../common/LanguagePicker.tsx';
import {
  SettingsIcon,
  SparklesIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  VolumeIcon,
  TargetIcon,
  BookOpenIcon,
} from '../common/Icons.tsx';
import {
  downloadExportJson,
  clearAnalyticsDataOnly,
  clearSrsDataOnly,
  resetAllAppData,
} from '../../services/dataTransferService.ts';
import { clearAllChats } from '../../services/chatStorage.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';

interface SettingsPageProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onDataReset?: () => void;
}

function SegmentedControl({ label, selection, glass, children }: {
  label: string;
  selection: string | number;
  glass: boolean;
  children: ReactNode;
}) {
  return (
    <div className="settings-segmented-control" role="group" aria-label={label}>
      {glass && <GlassSelection selection={selection} />}
      {children}
    </div>
  );
}

export function SettingsPage({ settings, onUpdateSettings, onDataReset }: SettingsPageProps) {
  const { t, language } = useI18n();
  // Confirmation state for data actions
  const [confirmAction, setConfirmAction] = useState<
    'clear_analytics' | 'clear_srs' | 'clear_chats' | 'reset_all' | null
  >(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [resetError, setResetError] = useState<string | null>(null);

  const handleFieldChange = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    soundEffects.playClick();
    onUpdateSettings({
      ...settings,
      [key]: value,
    });
  };

  const handleExport = () => {
    soundEffects.playSuccess();
    const ok = downloadExportJson();
    if (ok) {
      setSuccessBanner('Study data backup exported successfully.');
      setTimeout(() => setSuccessBanner(null), 4000);
    }
  };

  const handleExecuteReset = () => {
    setResetError(null);
    setSuccessBanner(null);
    const fail = () => setResetError('Browser storage could not finish this action. Please retry.');
    if (confirmAction === 'clear_analytics') {
      if (!clearAnalyticsDataOnly()) return fail();
      soundEffects.playSuccess();
      setSuccessBanner('Analytics and recall session history cleared.');
      if (onDataReset) onDataReset();
    } else if (confirmAction === 'clear_srs') {
      if (!clearSrsDataOnly()) return fail();
      soundEffects.playSuccess();
      setSuccessBanner('Spaced repetition schedules and review intervals reset.');
      if (onDataReset) onDataReset();
    } else if (confirmAction === 'clear_chats') {
      if (!clearAllChats()) return fail();
      soundEffects.playSuccess();
      setSuccessBanner('Study Assistant conversation history cleared.');
      if (onDataReset) onDataReset();
    } else if (confirmAction === 'reset_all') {
      if (!resetAllAppData()) return fail();
      // Reload page immediately to restore pristine fresh app
      window.location.reload();
      return;
    }
    setConfirmAction(null);
    setTimeout(() => setSuccessBanner(null), 4000);
  };

  return (
    <div className="settings-page-layout">
      {/* Header */}
      <div className="settings-page-header">
        <div className="settings-page-header__meta">
          <Badge variant="violet" icon={<SettingsIcon size={14} />}>{t('settingsPage.preferencesControls')}</Badge>
          <h1 className="settings-page-title">{t('settingsPage.settingsPersonalization')}</h1>
          <p className="settings-page-subtitle">{t('settingsPage.configureAppearanceStudyPaceAccessibilityOptions')}</p>
        </div>
      </div>

      {/* Success Banner */}
      {successBanner && (
        <div className="settings-alert settings-alert--success" role="status">
          <CheckCircleIcon size={18} />
          <span>{translateMessage(t, successBanner)}</span>
        </div>
      )}

      {/* 1. APPEARANCE SECTION */}
      <Card
        title={t('settingsPage.appearance')}
        subtitle={t('settingsPage.customizeThemeAccentHuesAndLayout')}
        icon={<SparklesIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Theme Selector */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.colorTheme')}</span>
              <span className="settings-item__desc">{t('settingsPage.chooseBetweenMidnightDarkDaylightHigh')}</span>
            </div>
            <SegmentedControl label={t('settingsPage.colorTheme')} selection={settings.theme} glass={settings.liquidGlass}>
              {(['dark', 'light', 'system'] as AppTheme[]).map((themeOpt) => (
                <button
                  key={themeOpt}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.theme === themeOpt ? 'settings-segmented-btn--active' : ''
                  }`}
                  aria-pressed={settings.theme === themeOpt}
                  onClick={() => handleFieldChange('theme', themeOpt)}
                >
                  {t('settingsPage.theme.' + themeOpt)}
                </button>
              ))}
            </SegmentedControl>
          </div>

          {/* Accent Color Palette */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.accentColor')}</span>
              <span className="settings-item__desc">{t('settingsPage.curatedPaletteTailoredForRecallQuest')}</span>
            </div>
            <div className="settings-accent-palette">
              {(
                [
                  { id: 'violet', label: t('settingsPage.electricViolet'), hex: '#8B5CF6' },
                  { id: 'emerald', label: t('settingsPage.cyberEmerald'), hex: '#10B981' },
                  { id: 'cyan', label: t('settingsPage.neonCyan'), hex: '#06B6D4' },
                  { id: 'amber', label: t('settingsPage.solarAmber'), hex: '#F59E0B' },
                  { id: 'rose', label: t('settingsPage.crimsonRose'), hex: '#F43F5E' },
                ] as { id: AccentColor; label: string; hex: string }[]
              ).map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  className={`settings-accent-swatch ${
                    settings.accentColor === acc.id ? 'settings-accent-swatch--active' : ''
                  }`}
                  style={{ backgroundColor: acc.hex }}
                  onClick={() => handleFieldChange('accentColor', acc.id)}
                  title={acc.label}
                  aria-label={t('settingsPage.selectLabelAccentColor', { label: acc.label })}
                >
                  {settings.accentColor === acc.id && (
                    <CheckCircleIcon size={14} className="settings-accent-swatch__check" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Layout Density */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.layoutDensity')}</span>
              <span className="settings-item__desc">{t('settingsPage.adjustPaddingAndRowHeightFor')}</span>
            </div>
            <SegmentedControl label={t('settingsPage.layoutDensity')} selection={settings.density} glass={settings.liquidGlass}>
              {(['comfortable', 'compact'] as LayoutDensity[]).map((dOpt) => (
                <button
                  key={dOpt}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.density === dOpt ? 'settings-segmented-btn--active' : ''
                  }`}
                  aria-pressed={settings.density === dOpt}
                  onClick={() => handleFieldChange('density', dOpt)}
                >
                  {t('settingsPage.density.' + dOpt)}
                </button>
              ))}
            </SegmentedControl>
          </div>
          <div className="settings-item">
            <div className="settings-item__info">
              <label className="settings-item__label" htmlFor="liquid-glass">{t('settingsPage.liquidGlass')}</label>
              <span className="settings-item__desc" id="liquid-glass-description">{t('settingsPage.givePanelsAndControlsAFrosted')}</span>
            </div>
            <button
              id="liquid-glass"
              type="button"
              role="switch"
              aria-checked={settings.liquidGlass}
              aria-describedby="liquid-glass-description"
              className={`settings-toggle ${settings.liquidGlass ? 'settings-toggle--checked' : ''}`}
              onClick={() => handleFieldChange('liquidGlass', !settings.liquidGlass)}
            >
              <span className="settings-toggle__thumb" />
            </button>
          </div>
        </div>
      </Card>

      <Card title={t('settingsPage.languageAndRegion')} subtitle={t('settingsPage.languageDescription')}>
        <LanguagePicker
          value={settings.language}
          onChange={(language) => handleFieldChange('language', language)}
        />
      </Card>

      {/* 2. STUDY PREFERENCES */}
      <Card
        title={t('settingsPage.studyPreferences')}
        subtitle={t('settingsPage.defaultStudyGameModesCountdownTimers')}
        icon={<TargetIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Default Game Mode */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.defaultRecallMode')}</span>
              <span className="settings-item__desc">{t('settingsPage.preferredInputMethodWhenStartingRecall')}</span>
            </div>
            <SegmentedControl label={t('settingsPage.defaultRecallMode')} selection={settings.defaultGameMode} glass={settings.liquidGlass}>
              <button
                type="button"
                className={`settings-segmented-btn ${
                  settings.defaultGameMode === 'code' ? 'settings-segmented-btn--active' : ''
                }`}
                aria-pressed={settings.defaultGameMode === 'code'}
                onClick={() => handleFieldChange('defaultGameMode', 'code')}
              >{t('settingsPage.codeTyping')}</button>
              <button
                type="button"
                className={`settings-segmented-btn ${
                  settings.defaultGameMode === 'voice' ? 'settings-segmented-btn--active' : ''
                }`}
                aria-pressed={settings.defaultGameMode === 'voice'}
                onClick={() => handleFieldChange('defaultGameMode', 'voice')}
              >{t('settingsPage.voiceSpeech')}</button>
            </SegmentedControl>
          </div>

          {/* Memorization Timer */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.memorizationDuration')}</span>
              <span className="settings-item__desc">{t('settingsPage.cardPreviewCountdownBeforeConceptsAre')}</span>
            </div>
            <SegmentedControl label={t('settingsPage.memorizationDuration')} selection={settings.defaultMemorizeSeconds} glass={settings.liquidGlass}>
              {[3, 5, 8, 10, 15].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.defaultMemorizeSeconds === sec ? 'settings-segmented-btn--active' : ''
                  }`}
                  aria-pressed={settings.defaultMemorizeSeconds === sec}
                  onClick={() => handleFieldChange('defaultMemorizeSeconds', sec)}
                >
                  {formatSeconds(sec, language)}
                </button>
              ))}
            </SegmentedControl>
          </div>

          {/* Daily Study Goal */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.dailyStudyTarget')}</span>
              <span className="settings-item__desc">{t('settingsPage.activeStudyTimeObjectivePerDay')}</span>
            </div>
            <SegmentedControl label={t('settingsPage.dailyStudyTarget')} selection={settings.dailyGoalMinutes} glass={settings.liquidGlass}>
              {[15, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.dailyGoalMinutes === mins ? 'settings-segmented-btn--active' : ''
                  }`}
                  aria-pressed={settings.dailyGoalMinutes === mins}
                  onClick={() => handleFieldChange('dailyGoalMinutes', mins)}
                >{t('settingsPage.minsMin', { mins })}</button>
              ))}
            </SegmentedControl>
          </div>

          {/* Study Sprint Duration */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.sprintBlockLength')}</span>
              <span className="settings-item__desc">{t('settingsPage.recommendedFocusIntervalLengthForDeep')}</span>
            </div>
            <SegmentedControl label={t('settingsPage.sprintBlockLength')} selection={settings.defaultSprintDurationMinutes} glass={settings.liquidGlass}>
              {[10, 15, 25, 30].map((sprint) => (
                <button
                  key={sprint}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.defaultSprintDurationMinutes === sprint
                      ? 'settings-segmented-btn--active'
                      : ''
                  }`}
                  aria-pressed={settings.defaultSprintDurationMinutes === sprint}
                  onClick={() => handleFieldChange('defaultSprintDurationMinutes', sprint)}
                >{t('settingsPage.sprintMin', { sprint })}</button>
              ))}
            </SegmentedControl>
          </div>
        </div>
      </Card>

      {/* 3. AUDIO & ACCESSIBILITY */}
      <Card
        title={t('settingsPage.audioAccessibility')}
        subtitle={t('settingsPage.auditoryCuesMotionSensitivityAndVerified')}
        icon={<VolumeIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Sound Effects Toggle */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.soundEffects')}</span>
              <span className="settings-item__desc">{t('settingsPage.playSubtleAuditoryChimesForCorrect')}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={t('settingsPage.soundEffects')}
              aria-checked={settings.soundEffectsEnabled}
              className={`settings-toggle ${
                settings.soundEffectsEnabled ? 'settings-toggle--checked' : ''
              }`}
              onClick={() => {
                const nextVal = !settings.soundEffectsEnabled;
                handleFieldChange('soundEffectsEnabled', nextVal);
                if (nextVal) soundEffects.playSuccess();
              }}
            >
              <span className="settings-toggle__thumb" />
            </button>
          </div>

          {/* Reduced Motion Toggle */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.reducedMotion')}</span>
              <span className="settings-item__desc">{t('settingsPage.disablesAnimatedTransitionsAndDecorativePulse')}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={t('settingsPage.reducedMotion')}
              aria-checked={settings.reducedMotion}
              className={`settings-toggle ${
                settings.reducedMotion ? 'settings-toggle--checked' : ''
              }`}
              onClick={() => handleFieldChange('reducedMotion', !settings.reducedMotion)}
            >
              <span className="settings-toggle__thumb" />
            </button>
          </div>

          {/* Active Keyboard Shortcuts Documentation */}
          <div className="settings-item settings-item--full">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.verifiedKeyboardShortcuts')}</span>
              <span className="settings-item__desc">{t('settingsPage.accelerateReviewSessionsWithoutReachingFor')}</span>
            </div>
            <div className="settings-shortcuts-grid">
              <div className="settings-shortcut-row">
                <span className="settings-shortcut-action">{t('settingsPage.advanceSubmitRecallAnswer')}</span>
                <kbd className="settings-kbd">Enter</kbd>
              </div>
              <div className="settings-shortcut-row">
                <span className="settings-shortcut-action">{t('settingsPage.skipCardMemorizationTimer')}</span>
                <kbd className="settings-kbd">Space</kbd>
              </div>
              <div className="settings-shortcut-row">
                <span className="settings-shortcut-action">{t('settingsPage.closeNavigationMenuModal')}</span>
                <kbd className="settings-kbd">Escape</kbd>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 4. DATA & PRIVACY */}
      <Card
        title={t('settingsPage.dataStorage')}
        subtitle={t('settingsPage.manageTheStudyRecordsSavedIn')}
        icon={<BookOpenIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Export Action */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.exportStudyData')}</span>
              <span className="settings-item__desc">{t('settingsPage.downloadACompleteOfflineJsonBackup')}</span>
            </div>
            <button
              type="button"
              className="btn btn--secondary settings-action-btn"
              onClick={handleExport}
            >{t('settingsPage.downloadJsonBackup')}</button>
          </div>

          {/* Clear Analytics Only */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.clearAnalyticsHistory')}</span>
              <span className="settings-item__desc">{t('settingsPage.deletesCompletedGameSessionLogsAnd')}</span>
            </div>
            <button
              type="button"
              className="btn btn--outline-danger settings-action-btn"
              onClick={() => setConfirmAction('clear_analytics')}
            >{t('settingsPage.clearAnalytics')}</button>
          </div>

          {/* Clear SRS Only */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.resetSpacedRepetition')}</span>
              <span className="settings-item__desc">{t('settingsPage.resetsRepetitionIntervalsAndEaseFactors')}</span>
            </div>
            <button
              type="button"
              className="btn btn--outline-danger settings-action-btn"
              onClick={() => setConfirmAction('clear_srs')}
            >{t('settingsPage.resetSrsSchedule')}</button>
          </div>

          {/* Clear AI Chats Only */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">{t('settingsPage.clearStudyAssistantConversations')}</span>
              <span className="settings-item__desc">{t('settingsPage.deletesAllChatHistoryWithThe')}</span>
            </div>
            <button
              type="button"
              className="btn btn--outline-danger settings-action-btn"
              onClick={() => setConfirmAction('clear_chats')}
            >{t('settingsPage.clearChatHistory')}</button>
          </div>

          {/* Reset All App Data */}
          <div className="settings-item settings-item--danger-box">
            <div className="settings-item__info">
              <span className="settings-item__label settings-item__label--danger">{t('settingsPage.resetAllApplicationData')}</span>
              <span className="settings-item__desc">{t('settingsPage.deletesThisProfileSStudyRecords')}</span>
            </div>
            <button
              type="button"
              className="btn btn--danger settings-action-btn"
              onClick={() => setConfirmAction('reset_all')}
            >{t('settingsPage.resetEverything')}</button>
          </div>
        </div>
      </Card>

      {/* 5. ABOUT SECTION */}
      <Card title={t('settingsPage.aboutRecallQuest')} icon={<SparklesIcon size={20} />}>
        <div className="settings-about-box">
          <div className="settings-about-header">
            <div>
              <h2 className="settings-about-title">Recall Quest</h2>
              <span className="settings-about-version">{t('settingsPage.version000Milestone6')}</span>
            </div>
            <Badge variant="emerald" icon={<CheckCircleIcon size={12} />}>{t('settingsPage.browserBasedStudyTools')}</Badge>
          </div>

          <p className="settings-about-text">{t('settingsPage.recallQuestIsAnOfflineFirst')}</p>

          <div className="settings-about-features">
            <div className="settings-about-feature-item">
              <strong>{t('settingsPage.milestone12')}</strong>{" " + t('settingsPage.dynamicExaminationSyllabusBuilderWithLocal')}</div>
            <div className="settings-about-feature-item">
              <strong>{t('settingsPage.milestone3')}</strong>{" " + t('settingsPage.codeVoiceRecallArenaPoweredBy')}</div>
            <div className="settings-about-feature-item">
              <strong>{t('settingsPage.milestone4')}</strong>{" " + t('settingsPage.progressMasteryAnalyticsTrackingConceptMastery')}</div>
            <div className="settings-about-feature-item">
              <strong>{t('settingsPage.milestone5')}</strong>{" " + t('settingsPage.deterministicSm2SpacedRepetitionScheduling')}</div>
            <div className="settings-about-feature-item">
              <strong>{t('settingsPage.milestone6')}</strong>{" " + t('settingsPage.themePersonalizerAccessibilityControlsAndJson')}</div>
            <div className="settings-about-feature-item">
              <strong>{t('settingsPage.milestone7')}</strong>{" " + t('settingsPage.studyAssistantWithContextualRecallCoaching')}</div>
          </div>
        </div>
      </Card>

      {/* Destructive Action Modal */}
      {confirmAction && (
        <div className="settings-modal-backdrop" onClick={() => { setConfirmAction(null); setResetError(null); }}>
          <div
            className="settings-modal"
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="settings-dialog-title"
          >
            <div className="settings-modal__icon">
              <AlertTriangleIcon size={28} />
            </div>
            <h2 id="settings-dialog-title" className="settings-modal__title">
              {confirmAction === 'clear_analytics' && t('settingsPage.clearAnalyticsHistory909ea')}
              {confirmAction === 'clear_srs' && t('settingsPage.resetSpacedRepetitionSchedules')}
              {confirmAction === 'clear_chats' && t('settingsPage.clearStudyAssistantConversations615f0')}
              {confirmAction === 'reset_all' && t('settingsPage.completelyResetAllData')}
            </h2>
            <p className="settings-modal__desc">
              {confirmAction === 'clear_analytics' &&
                t('settingsPage.thisWillRemoveAllSessionRecords')}
              {confirmAction === 'clear_srs' &&
                t('settingsPage.thisWillResetAllConceptReview')}
              {confirmAction === 'clear_chats' &&
                t('settingsPage.thisClearsActiveConversationHistoryPreviously')}
              {confirmAction === 'reset_all' &&
                t('settingsPage.deleteThisProfileSExamsPractice')}
            </p>
            {resetError && <p role="alert">{translateMessage(t, resetError)}</p>}
            <div className="settings-modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setConfirmAction(null)}
              >{t('settingsPage.cancel')}</button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleExecuteReset}
              >
                {confirmAction === 'reset_all' ? t('settingsPage.yesResetEverything') : t('settingsPage.confirmAction')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
