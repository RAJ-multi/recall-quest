import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useState } from 'react';
import { useAuth } from '../../context/useAuth.ts';
import { LockIcon, CheckCircleIcon, AlertTriangleIcon } from '../common/Icons.tsx';

export function ResetPasswordView() {
  const { t } = useI18n();
  const { updateUserPassword, notice, error, clearNotice, clearError } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
    clearNotice();

    if (newPassword.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match. Please re-enter.');
      return;
    }

    setIsSubmitting(true);
    const res = await updateUserPassword(newPassword);
    setIsSubmitting(false);

    if (!res.success && res.error) {
      setLocalError(res.error);
    }
  };

  return (
    <div className="auth-page-layout">
      <div className="auth-card-container">
        <div className="auth-brand-header">
          <div className="auth-brand-logo">
            <LockIcon size={32} />
          </div>
          <h1 className="auth-brand-title">{t('resetPasswordView.createNewPassword')}</h1>
          <p className="auth-brand-tagline">{t('resetPasswordView.enterYourNewSecurePasswordTo')}</p>
        </div>

        {(localError || error) && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertTriangleIcon size={18} />
            <span>{translateMessage(t, localError || error)}</span>
          </div>
        )}

        {notice && (
          <div className="auth-alert auth-alert--success" role="status">
            <CheckCircleIcon size={18} />
            <span>{translateMessage(t, notice)}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label className="auth-field__label" htmlFor="new-password">{t('resetPasswordView.newPassword')}</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              disabled={isSubmitting}
              className="input auth-input"
              placeholder={t('resetPasswordView.minimum8Characters')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label className="auth-field__label" htmlFor="confirm-password">{t('resetPasswordView.confirmNewPassword')}</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              disabled={isSubmitting}
              className="input auth-input"
              placeholder={t('resetPasswordView.reTypeYourPassword')}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn--primary auth-submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? t('resetPasswordView.updatingPassword') : t('resetPasswordView.saveNewPasswordContinue')}
          </button>
        </form>
      </div>
    </div>
  );
}
