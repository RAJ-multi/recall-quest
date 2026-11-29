import { useState } from 'react';
import { useAuth } from '../../context/useAuth.ts';
import { LockIcon, CheckCircleIcon, AlertTriangleIcon } from '../common/Icons.tsx';

export function ResetPasswordView() {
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
          <h1 className="auth-brand-title">Create New Password</h1>
          <p className="auth-brand-tagline">Enter your new secure password to restore full account access.</p>
        </div>

        {(localError || error) && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertTriangleIcon size={18} />
            <span>{localError || error}</span>
          </div>
        )}

        {notice && (
          <div className="auth-alert auth-alert--success" role="status">
            <CheckCircleIcon size={18} />
            <span>{notice}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label className="auth-field__label" htmlFor="new-password">New Password</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              disabled={isSubmitting}
              className="input auth-input"
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label className="auth-field__label" htmlFor="confirm-password">Confirm New Password</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              disabled={isSubmitting}
              className="input auth-input"
              placeholder="Re-type your password"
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
            {isSubmitting ? 'Updating Password...' : 'Save New Password & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
