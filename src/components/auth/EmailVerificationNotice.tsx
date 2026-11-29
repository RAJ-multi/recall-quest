import { useState, useEffect } from 'react';
import { useAuth } from '../../context/useAuth.ts';
import { MailIcon, AlertTriangleIcon, CheckCircleIcon } from '../common/Icons.tsx';

const RESEND_COOLDOWN_SECONDS = 60;

export function EmailVerificationNotice() {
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
        <h1 className="auth-brand-title">Confirm Your Email</h1>
        {error && <p role="alert">{error}</p>}
        <p className="auth-verify-text">
          {notice ||
            (targetEmail
              ? `We sent a verification link to ${targetEmail}. Please click the link to confirm your account and begin your quest.`
              : 'We sent a verification link to your email address. Please click the link to confirm your account and begin your quest.')}
        </p>

        {resendError && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertTriangleIcon size={16} />
            <span>{resendError}</span>
          </div>
        )}

        {resendState === 'sent' && !resendError && (
          <div className="auth-alert auth-alert--success" role="status">
            <CheckCircleIcon size={16} />
            <span>Verification email resent! Check your inbox.</span>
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
              ? 'Sending...'
              : cooldownSeconds > 0
              ? `Resend in ${cooldownSeconds}s`
              : 'Resend Verification Email'}
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={continueAsGuest}
          >
            Explore as Guest in the Meantime
          </button>
          <button
            type="button"
            className="auth-link-btn"
            onClick={signOut}
          >
            ← Return to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
