import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/useAuth.ts';
import { LanguagePicker } from '../common/LanguagePicker.tsx';
import { loadAppSettings, saveAppSettings } from '../../services/settingsStorage.ts';
import { isRateLimitError } from '../../services/authCallbackUtils.ts';
import {
  LogoIcon,
  SparklesIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ZapIcon,
} from '../common/Icons.tsx';

type AuthView = 'login' | 'register' | 'forgot_password';

export function AuthPage({ onTryDemo }: { onTryDemo: () => void }) {
  const { t, preference, setPreference } = useI18n();
  const {
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    resendVerificationEmail,
    continueAsGuest,
    pendingVerificationEmail,
    isSupabaseConfigured,
    error,
    notice,
    clearError,
    clearNotice,
  } = useAuth();

  const [view, setView] = useState<AuthView>('login');

  // Form inputs
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resetCooldown, setResetCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldown]);

  const activeError = formError || error;
  const isUnconfirmedEmailError = Boolean(
    activeError && activeError.toLowerCase().includes('email not confirmed')
  );
  const resendTargetEmail = (email.trim() || pendingVerificationEmail || '').trim();

  const handleResendFromLogin = async () => {
    if (!resendTargetEmail || isResending || resendCooldown > 0) return;
    setIsResending(true);
    setFormError(null);
    clearError();
    const res = await resendVerificationEmail(resendTargetEmail);
    setIsResending(false);
    if (res.success) {
      setResendCooldown(60);
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const switchView = (nextView: AuthView) => {
    setView(nextView);
    setFormError(null);
    clearError();
    clearNotice();
    // Reset per-view cooldowns so a navigating user isn't stuck
    if (nextView !== 'forgot_password') setResetCooldown(0);
  };

  const validateEmail = (val: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  };

  /**
   * Matches Supabase standard password policy:
   * Minimum 8 characters.
   */
  const validatePassword = (val: string): string | null => {
    if (val.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    return null;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!validateEmail(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setFormError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    const res = await signInWithEmail(email, password);
    setIsSubmitting(false);

    if (!res.success && res.error) {
      setFormError(res.error);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError('Please enter your full name or scholar handle.');
      return;
    }
    if (!validateEmail(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    const passErr = validatePassword(password);
    if (passErr) {
      setFormError(passErr);
      return;
    }

    setIsSubmitting(true);
    const res = await signUpWithEmail(email, password, fullName);
    setIsSubmitting(false);

    if (!res.success && res.error) {
      setFormError(res.error);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!validateEmail(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    if (resetCooldown > 0) return;

    setIsSubmitting(true);
    const res = await sendPasswordReset(email);
    setIsSubmitting(false);

    if (!res.success && res.error) {
      if (isRateLimitError(res.error)) {
        setFormError(
          "You've sent too many password reset requests. Supabase limits auth emails to 2 per hour on the free plan. Please wait a few minutes before trying again."
        );
        setResetCooldown(120);
      } else {
        setFormError(res.error);
        setResetCooldown(30);
      }
    } else if (res.success) {
      // Apply a short cooldown after a successful send to prevent duplicate requests
      setResetCooldown(60);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setIsSubmitting(true);
    const res = await signInWithGoogle();
    setIsSubmitting(false);
    if (!res.success && res.error) {
      setFormError(res.error);
    }
  };

  return (
    <div className="auth-page-layout">
      {/* Background radial effects */}
      <div className="auth-bg-glow auth-bg-glow--left" />
      <div className="auth-bg-glow auth-bg-glow--right" />

      <div className="auth-card-container">
        {/* Brand Header */}
        <div className="auth-brand-header">
          <div className="auth-brand-logo">
            <LogoIcon size={36} />
          </div>
          <h1 className="auth-brand-title">RECALL QUEST</h1>
          <p className="auth-brand-tagline">{t('authPage.masteryEngineCognitiveScienceSpacedRepetition')}</p>
          <button type="button" className="btn btn--primary auth-interactive-demo-btn" onClick={onTryDemo}>{t('authPage.tryInteractiveDemo')}</button>
        </div>

        {/* Global Error or Notice Alerts */}
        {activeError && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertTriangleIcon size={18} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
              <span>{translateMessage(t, activeError)}</span>
              {isUnconfirmedEmailError && resendTargetEmail && (
                <div>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={handleResendFromLogin}
                    disabled={isResending || resendCooldown > 0}
                  >
                    {isResending
                      ? t('authPage.sending')
                      : resendCooldown > 0
                      ? t('authPage.resendAvailableInResendcooldownS', { resendCooldown })
                      : t('authPage.resendVerificationEmail')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {notice && (
          <div className="auth-alert auth-alert--success" role="status">
            <CheckCircleIcon size={18} />
            <span>{translateMessage(t, notice)}</span>
          </div>
        )}

        {/* Supabase Unconfigured Friendly Help Notice */}
        {!isSupabaseConfigured && (
          <div className="auth-demo-banner">
            <div className="auth-demo-banner__header">
              <SparklesIcon size={16} className="text-violet" />
              <strong>{t('authPage.localPrototypeDemoModeAvailable')}</strong>
            </div>
            <p>{t('authPage.supabasePublicKeysAreNotYet') + " "}<code>{t('authPage.env')}</code>{t('authPage.youCanStartImmediatelyIn') + " "}<strong>{t('authPage.guestMode')}</strong>{" " + t('authPage.orConfigureTheSupabaseUrlAnd')}</p>
            <button
              type="button"
              className="btn btn--secondary auth-guest-btn"
              onClick={continueAsGuest}
            >
              <span>{t('authPage.continueInGuestMode')}</span>
              <ZapIcon size={14} />
            </button>
          </div>
        )}

        {/* VIEW 1: LOGIN */}
        {view === 'login' && (
          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <div className="auth-view-header">
              <h2 className="auth-view-title">{t('authPage.welcomeBack')}</h2>
              <p className="auth-view-subtitle">{t('authPage.enterYourCredentialsToAccessYour')}</p>
            </div>

            {/* Google OAuth Button */}
            <button
              type="button"
              className="auth-google-btn"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting || !isSupabaseConfigured}
            >
              <svg className="auth-google-icon" viewBox="0 0 24 24" width="18" height="18">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{t('authPage.continueWithGoogle')}</span>
            </button>

            <div className="auth-divider">
              <span>{t('authPage.orSignInWithEmail')}</span>
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="login-email">{t('authPage.emailAddress')}</label>
              <input
                id="login-email"
                type="email"
                className="input auth-input"
                placeholder="scholar@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-field">
              <div className="auth-field__row">
                <label className="auth-field__label" htmlFor="login-password">{t('authPage.password')}</label>
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => switchView('forgot_password')}
                >{t('authPage.forgotPassword')}</button>
              </div>
              <input
                id="login-password"
                type="password"
                className="input auth-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary auth-submit-btn"
              disabled={isSubmitting || !isSupabaseConfigured}
            >
              {isSubmitting ? t('authPage.signingIn') : t('authPage.signInToQuest')}
            </button>

            <div className="auth-footer-switch">
              <span>{t('authPage.donTHaveAnAccount')}</span>
              <button
                type="button"
                className="auth-link-bold"
                onClick={() => switchView('register')}
              >{t('authPage.createAccount')}</button>
            </div>
          </form>
        )}

        {/* VIEW 2: REGISTER */}
        {view === 'register' && (
          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <div className="auth-view-header">
              <h2 className="auth-view-title">{t('authPage.beginYourQuest')}</h2>
              <p className="auth-view-subtitle">{t('authPage.createAPersonalizedProfileToSynchronize')}</p>
            </div>

            <button
              type="button"
              className="auth-google-btn"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting || !isSupabaseConfigured}
            >
              <svg className="auth-google-icon" viewBox="0 0 24 24" width="18" height="18">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{t('authPage.signUpWithGoogle')}</span>
            </button>

            <div className="auth-divider">
              <span>{t('authPage.orRegisterWithEmail')}</span>
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="register-name">{t('authPage.fullNameScholarAlias')}</label>
              <input
                id="register-name"
                type="text"
                className="input auth-input"
                placeholder={t('authPage.elenaRostova')}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="register-email">{t('authPage.emailAddress')}</label>
              <input
                id="register-email"
                type="email"
                className="input auth-input"
                placeholder="scholar@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="register-password">{t('authPage.password')}</label>
              <input
                id="register-password"
                type="password"
                className="input auth-input"
                placeholder={t('authPage.minimum8Characters')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary auth-submit-btn"
              disabled={isSubmitting || !isSupabaseConfigured}
            >
              {isSubmitting ? t('authPage.creatingAccount') : t('authPage.registerAccount')}
            </button>

            <div className="auth-footer-switch">
              <span>{t('authPage.alreadyRegistered')}</span>
              <button
                type="button"
                className="auth-link-bold"
                onClick={() => switchView('login')}
              >{t('authPage.signIn')}</button>
            </div>
          </form>
        )}

        {/* VIEW 3: FORGOT PASSWORD */}
        {view === 'forgot_password' && (
          <form className="auth-form" onSubmit={handleForgotPassword} noValidate>
            <div className="auth-view-header">
              <h2 className="auth-view-title">{t('authPage.resetPassword')}</h2>
              <p className="auth-view-subtitle">{t('authPage.enterYourRegisteredEmailAndWe')}</p>
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="forgot-email">{t('authPage.accountEmail')}</label>
              <input
                id="forgot-email"
                type="email"
                className="input auth-input"
                placeholder="scholar@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary auth-submit-btn"
              disabled={isSubmitting || resetCooldown > 0 || !isSupabaseConfigured}
            >
              {isSubmitting
                ? t('authPage.sendingLink')
                : resetCooldown > 0
                  ? t('authPage.tryAgainInResetcooldownS', { resetCooldown })
                  : t('authPage.sendRecoveryLink')}
            </button>

            <div className="auth-footer-switch">
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => switchView('login')}
              >{t('authPage.returnToSignIn')}</button>
            </div>
          </form>
        )}

        {/* Guest Mode Shortcut */}
        <div className="auth-guest-shortcut">
          <button
            type="button"
            className="auth-guest-link"
            onClick={continueAsGuest}
          >{t('authPage.exploreAsGuestWithoutAnAccount')}</button>
        </div>
        <LanguagePicker
          value={preference}
          onChange={(language) => {
            saveAppSettings({ ...loadAppSettings().settings, language });
            setPreference(language);
          }}
        />
      </div>
    </div>
  );
}
