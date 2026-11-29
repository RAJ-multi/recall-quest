import { useState } from 'react';
import type { AppSettings, AppTheme, AccentColor, LayoutDensity } from '../../types/settings.ts';
import { Card } from '../common/Card.tsx';
import { Badge } from '../common/Badge.tsx';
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

export function SettingsPage({ settings, onUpdateSettings, onDataReset }: SettingsPageProps) {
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
      setSuccessBanner('AI Study Coach conversation history cleared.');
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
          <Badge variant="violet" icon={<SettingsIcon size={14} />}>
            Preferences & Controls
          </Badge>
          <h1 className="settings-page-title">Settings & Personalization</h1>
          <p className="settings-page-subtitle">
            Configure appearance, study pace, accessibility options, and manage local data.
          </p>
        </div>
      </div>

      {/* Success Banner */}
      {successBanner && (
        <div className="settings-alert settings-alert--success" role="status">
          <CheckCircleIcon size={18} />
          <span>{successBanner}</span>
        </div>
      )}

      {/* 1. APPEARANCE SECTION */}
      <Card
        title="Appearance"
        subtitle="Customize theme, accent hues, and layout density for your optimal focus environment."
        icon={<SparklesIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Theme Selector */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Color Theme</span>
              <span className="settings-item__desc">
                Choose between midnight dark, daylight high-contrast, or match your operating system.
              </span>
            </div>
            <div className="settings-segmented-control">
              {(['dark', 'light', 'system'] as AppTheme[]).map((themeOpt) => (
                <button
                  key={themeOpt}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.theme === themeOpt ? 'settings-segmented-btn--active' : ''
                  }`}
                  onClick={() => handleFieldChange('theme', themeOpt)}
                >
                  {themeOpt.charAt(0).toUpperCase() + themeOpt.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Accent Color Palette */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Accent Color</span>
              <span className="settings-item__desc">
                Curated palette tailored for Recall Quest's dark and light aesthetic.
              </span>
            </div>
            <div className="settings-accent-palette">
              {(
                [
                  { id: 'violet', label: 'Electric Violet', hex: '#8B5CF6' },
                  { id: 'emerald', label: 'Cyber Emerald', hex: '#10B981' },
                  { id: 'cyan', label: 'Neon Cyan', hex: '#06B6D4' },
                  { id: 'amber', label: 'Solar Amber', hex: '#F59E0B' },
                  { id: 'rose', label: 'Crimson Rose', hex: '#F43F5E' },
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
                  aria-label={`Select ${acc.label} accent color`}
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
              <span className="settings-item__label">Layout Density</span>
              <span className="settings-item__desc">
                Adjust padding and row height for higher information density or comfortable breathing room.
              </span>
            </div>
            <div className="settings-segmented-control">
              {(['comfortable', 'compact'] as LayoutDensity[]).map((dOpt) => (
                <button
                  key={dOpt}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.density === dOpt ? 'settings-segmented-btn--active' : ''
                  }`}
                  onClick={() => handleFieldChange('density', dOpt)}
                >
                  {dOpt.charAt(0).toUpperCase() + dOpt.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* 2. STUDY PREFERENCES */}
      <Card
        title="Study Preferences"
        subtitle="Default study game modes, countdown timers, and daily review targets."
        icon={<TargetIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Default Game Mode */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Default Recall Mode</span>
              <span className="settings-item__desc">
                Preferred input method when starting recall sessions from the dashboard or arena.
              </span>
            </div>
            <div className="settings-segmented-control">
              <button
                type="button"
                className={`settings-segmented-btn ${
                  settings.defaultGameMode === 'code' ? 'settings-segmented-btn--active' : ''
                }`}
                onClick={() => handleFieldChange('defaultGameMode', 'code')}
              >
                Code (Typing)
              </button>
              <button
                type="button"
                className={`settings-segmented-btn ${
                  settings.defaultGameMode === 'voice' ? 'settings-segmented-btn--active' : ''
                }`}
                onClick={() => handleFieldChange('defaultGameMode', 'voice')}
              >
                Voice (Speech)
              </button>
            </div>
          </div>

          {/* Memorization Timer */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Memorization Duration</span>
              <span className="settings-item__desc">
                Card preview countdown before concepts are hidden for recall retrieval.
              </span>
            </div>
            <div className="settings-segmented-control">
              {[3, 5, 8, 10, 15].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.defaultMemorizeSeconds === sec ? 'settings-segmented-btn--active' : ''
                  }`}
                  onClick={() => handleFieldChange('defaultMemorizeSeconds', sec)}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          {/* Daily Study Goal */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Daily Study Target</span>
              <span className="settings-item__desc">
                Active study time objective per day tracked in your progress dashboard.
              </span>
            </div>
            <div className="settings-segmented-control">
              {[15, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.dailyGoalMinutes === mins ? 'settings-segmented-btn--active' : ''
                  }`}
                  onClick={() => handleFieldChange('dailyGoalMinutes', mins)}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          {/* Study Sprint Duration */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Sprint Block Length</span>
              <span className="settings-item__desc">
                Recommended focus interval length for deep-work review sprints.
              </span>
            </div>
            <div className="settings-segmented-control">
              {[10, 15, 25, 30].map((sprint) => (
                <button
                  key={sprint}
                  type="button"
                  className={`settings-segmented-btn ${
                    settings.defaultSprintDurationMinutes === sprint
                      ? 'settings-segmented-btn--active'
                      : ''
                  }`}
                  onClick={() => handleFieldChange('defaultSprintDurationMinutes', sprint)}
                >
                  {sprint} min
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* 3. AUDIO & ACCESSIBILITY */}
      <Card
        title="Audio & Accessibility"
        subtitle="Auditory cues, motion sensitivity, and verified keyboard shortcuts."
        icon={<VolumeIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Sound Effects Toggle */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Sound Effects</span>
              <span className="settings-item__desc">
                Play subtle auditory chimes for correct answers, errors, and session milestones.
              </span>
            </div>
            <button
              type="button"
              role="switch"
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
              <span className="settings-item__label">Reduced Motion</span>
              <span className="settings-item__desc">
                Disables animated transitions and decorative pulse effects for motion sensitivity.
              </span>
            </div>
            <button
              type="button"
              role="switch"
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
              <span className="settings-item__label">Verified Keyboard Shortcuts</span>
              <span className="settings-item__desc">
                Accelerate review sessions without reaching for your mouse.
              </span>
            </div>
            <div className="settings-shortcuts-grid">
              <div className="settings-shortcut-row">
                <span className="settings-shortcut-action">Advance / Submit Recall Answer</span>
                <kbd className="settings-kbd">Enter</kbd>
              </div>
              <div className="settings-shortcut-row">
                <span className="settings-shortcut-action">Skip Card Memorization Timer</span>
                <kbd className="settings-kbd">Space</kbd>
              </div>
              <div className="settings-shortcut-row">
                <span className="settings-shortcut-action">Close Navigation Menu / Modal</span>
                <kbd className="settings-kbd">Escape</kbd>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 4. DATA & PRIVACY */}
      <Card
        title="Data & Storage"
        subtitle="Manage the study records saved in this browser."
        icon={<BookOpenIcon size={20} />}
      >
        <div className="settings-grid">
          {/* Export Action */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Export Study Data</span>
              <span className="settings-item__desc">
                Download a complete, offline JSON backup containing your exams, syllabi, recall history, and spaced repetition schedules.
              </span>
            </div>
            <button
              type="button"
              className="btn btn--secondary settings-action-btn"
              onClick={handleExport}
            >
              Download JSON Backup
            </button>
          </div>

          {/* Clear Analytics Only */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Clear Analytics History</span>
              <span className="settings-item__desc">
                Deletes completed game session logs and accuracy trends while keeping exams and SRS review dates intact.
              </span>
            </div>
            <button
              type="button"
              className="btn btn--outline-danger settings-action-btn"
              onClick={() => setConfirmAction('clear_analytics')}
            >
              Clear Analytics
            </button>
          </div>

          {/* Clear SRS Only */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Reset Spaced Repetition</span>
              <span className="settings-item__desc">
                Resets repetition intervals and ease factors back to new without touching syllabus topics.
              </span>
            </div>
            <button
              type="button"
              className="btn btn--outline-danger settings-action-btn"
              onClick={() => setConfirmAction('clear_srs')}
            >
              Reset SRS Schedule
            </button>
          </div>

          {/* Clear AI Chats Only */}
          <div className="settings-item">
            <div className="settings-item__info">
              <span className="settings-item__label">Clear AI Coach Conversations</span>
              <span className="settings-item__desc">
                Deletes all chat history with the AI Study Coach while keeping your exams, analytics, and SRS schedules intact.
              </span>
            </div>
            <button
              type="button"
              className="btn btn--outline-danger settings-action-btn"
              onClick={() => setConfirmAction('clear_chats')}
            >
              Clear Chat History
            </button>
          </div>

          {/* Reset All App Data */}
          <div className="settings-item settings-item--danger-box">
            <div className="settings-item__info">
              <span className="settings-item__label settings-item__label--danger">
                Reset All Application Data
              </span>
              <span className="settings-item__desc">
                Deletes this profile’s study records and identifiable backups from this browser. This action is irreversible.
              </span>
            </div>
            <button
              type="button"
              className="btn btn--danger settings-action-btn"
              onClick={() => setConfirmAction('reset_all')}
            >
              Reset Everything
            </button>
          </div>
        </div>
      </Card>

      {/* 5. ABOUT SECTION */}
      <Card title="About Recall Quest" icon={<SparklesIcon size={20} />}>
        <div className="settings-about-box">
          <div className="settings-about-header">
            <div>
              <h2 className="settings-about-title">Recall Quest</h2>
              <span className="settings-about-version">Version 0.0.0 (Milestone 6)</span>
            </div>
            <Badge variant="emerald" icon={<CheckCircleIcon size={12} />}>
              Browser-based study tools
            </Badge>
          </div>

          <p className="settings-about-text">
            Recall Quest is an offline-first active recall and spaced repetition learning arena.
            Study records are stored in this browser. With your permission for a single Memory Coach analysis, Firebase may send session content to Gemini in the cloud. Voice Recall uses browser speech recognition, which may process audio remotely.
          </p>

          <div className="settings-about-features">
            <div className="settings-about-feature-item">
              <strong>Milestone 1–2:</strong> Dynamic Examination & Syllabus Builder with local date countdowns.
            </div>
            <div className="settings-about-feature-item">
              <strong>Milestone 3:</strong> Code & Voice Recall Arena powered by Web Speech API.
            </div>
            <div className="settings-about-feature-item">
              <strong>Milestone 4:</strong> Progress & Mastery Analytics tracking concept mastery.
            </div>
            <div className="settings-about-feature-item">
              <strong>Milestone 5:</strong> Deterministic SM-2 Spaced Repetition scheduling engine.
            </div>
            <div className="settings-about-feature-item">
              <strong>Milestone 6:</strong> Theme personalizer, accessibility controls, and JSON data transfer.
            </div>
            <div className="settings-about-feature-item">
              <strong>Milestone 7:</strong> Persistent AI Study Intelligence Assistant with contextual recall coaching.
            </div>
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
              {confirmAction === 'clear_analytics' && 'Clear Analytics History?'}
              {confirmAction === 'clear_srs' && 'Reset Spaced Repetition Schedules?'}
              {confirmAction === 'clear_chats' && 'Clear AI Coach Conversations?'}
              {confirmAction === 'reset_all' && 'Completely Reset All Data?'}
            </h2>
            <p className="settings-modal__desc">
              {confirmAction === 'clear_analytics' &&
                'This will remove all session records, accuracy percentages, and study streaks. Your exams, topics, and SRS review dates will NOT be affected.'}
              {confirmAction === 'clear_srs' &&
                'This will reset all concept review intervals, ease factors, and lapse records. Your exams and session analytics will NOT be affected.'}
              {confirmAction === 'clear_chats' &&
                'This clears active conversation history. Previously created backups are managed separately. Your exams, analytics, and review schedules will NOT be affected.'}
              {confirmAction === 'reset_all' &&
                'Delete this profile’s exams, practice history, schedules, chats, settings, onboarding and owned backups. Older backups without an identifiable owner are retained. Clearing site data in browser settings removes them for every profile and signs you out.'}
            </p>
            {resetError && <p role="alert">{resetError}</p>}
            <div className="settings-modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleExecuteReset}
              >
                {confirmAction === 'reset_all' ? 'Yes, Reset Everything' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
