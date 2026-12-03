import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/useAuth.ts';
import { MailIcon, AlertTriangleIcon, CheckCircleIcon } from '../common/Icons.tsx';

const RESEND_COOLDOWN_SECONDS = 60;

export function EmailVerificationNotice() {
  const { t } = useI18n();
  const {
    notice,
    error,
    continueAsGuest,
    signOut,
    resendVerificationEmail,
    pendingVerificationEmail,
    user,
  } = useAuth();
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resendError, setResendError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const targetEmail = (pendingVerificationEmail || user?.email || '').trim();

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const handleResend = async () => {
    if (!targetEmail || resendState === 'sending' || cooldownSeconds > 0) return;
    setResendState('sending');
    setResendError(null);
    const res = await resendVerificationEmail(targetEmail);
    if (res.success) {
      setResendState('sent');
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
    } else {
      setResendState('error');
      setResendError(res.error || 'Could not resend verification email.');
    }
  };

  return (
    <div className="auth-page-layout">
      <div className="auth-card-container auth-card-container--centered">
        <div className="auth-verify-icon">
          <MailIcon size={44} />
        </div>
        <h1 className="auth-brand-title">{t('emailVerificationNotice.confirmYourEmail')}</h1>
        {error && <p role="alert">{translateMessage(t, error)}</p>}
        <p className="auth-verify-text">
          {notice ||
            (targetEmail
              ? t('emailVerificationNotice.weSentAVerificationLinkTo', { targetEmail })
              : t('emailVerificationNotice.weSentAVerificationLinkToce26a'))}
        </p>

        {resendError && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertTriangleIcon size={16} />
            <span>{translateMessage(t, resendError)}</span>
          </div>
        )}

        {resendState === 'sent' && !resendError && (
          <div className="auth-alert auth-alert--success" role="status">
            <CheckCircleIcon size={16} />
            <span>{t('emailVerificationNotice.verificationEmailResentCheckYourInbox')}</span>
          </div>
        )}

        <div className="auth-verify-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleResend}
            disabled={!targetEmail || resendState === 'sending' || cooldownSeconds > 0}
          >
            {resendState === 'sending'
              ? t('emailVerificationNotice.sending')
              : cooldownSeconds > 0
              ? t('emailVerificationNotice.resendInCooldownsecondsS', { cooldownSeconds })
              : t('emailVerificationNotice.resendVerificationEmail')}
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={continueAsGuest}
          >{t('emailVerificationNotice.exploreAsGuestInTheMeantime')}</button>
          <button
            type="button"
            className="auth-link-btn"
            onClick={signOut}
          >{t('emailVerificationNotice.returnToSignIn')}</button>
        </div>
      </div>
    </div>
  );
}
