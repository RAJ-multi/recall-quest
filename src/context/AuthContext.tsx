import { signOutOnDevice } from '../services/deviceSignOut.ts';
import { useState, useEffect, useMemo, useCallback, useRef, type ReactNode } from 'react';
import { isAuthSessionMissingError, type User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, initialAuthCallback } from '../services/supabaseClient.ts';
import { storageNamespace } from '../services/storageNamespace.ts';
import {
  cleanAuthCallbackUrl,
  INVALID_RECOVERY_LINK,
  isRateLimitError,
  passwordRecoveryRedirect,
  recoveryCallbackAccessToken,
} from '../services/authCallbackUtils.ts';
import { canUseRecoverySession, recoveryEventAction, type RecoveryState } from '../services/authRecoveryState.ts';
import type { UserAuthProfile, AuthStatus, AuthContextValue } from '../types/auth.ts';
import { AuthContext } from './authContextDef.ts';

const GUEST_FLAG_STORAGE_KEY = 'recall_quest_auth_guest_active';
const RECOVERY_SESSION_LOST = 'Your password reset session has ended. Request a new link using Forgot password.';

function mapSupabaseUser(sbUser: User): UserAuthProfile {
  const meta = sbUser.user_metadata || {};
  return {
    id: sbUser.id,
    email: sbUser.email || '',
    fullName: meta.full_name || meta.name || meta.user_name || sbUser.email?.split('@')[0] || 'Scholar',
    avatarUrl: meta.avatar_url || meta.picture || undefined,
    createdAt: sbUser.created_at,
    isEmailVerified: Boolean(sbUser.email_confirmed_at),
    isGuest: false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserAuthProfile | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const authTransition = useRef(0);
  const recovery = useRef<RecoveryState>({
    phase: initialAuthCallback.kind === 'normal' ? 'normal' : 'pending',
  });

  const setGuestSession = () => {
    authTransition.current++;
    storageNamespace.setActiveUser(null, true);
    localStorage.setItem(GUEST_FLAG_STORAGE_KEY, 'true');
    setUser({
      id: 'guest',
      email: 'guest@recallquest.local',
      fullName: 'Guest Scholar',
      isEmailVerified: true,
      isGuest: true,
    });
    setStatus('authenticated');
  };

  const rejectRecovery = useCallback((message: string) => {
    authTransition.current++;
    recovery.current = { phase: 'blocked' };
    cleanAuthCallbackUrl();
    storageNamespace.setActiveUser(null, true);
    setPendingVerificationEmail(null);
    setNotice(null);
    setError(message);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  // Initialize session on mount
  useEffect(() => {
    let mounted = true;
    let recoveryEventTimer: ReturnType<typeof setTimeout> | undefined;
    let recoveryToken = initialAuthCallback.kind === 'recovery'
      ? recoveryCallbackAccessToken(window.location.search, window.location.hash)
      : null;
    const auth = supabase?.auth;

    function failRecovery(message: string) {
      clearTimeout(recoveryEventTimer);
      recoveryToken = null;
      rejectRecovery(message);
    }

    async function initAuth() {
      // Check if user previously elected to continue as guest
      const wasGuest = localStorage.getItem(GUEST_FLAG_STORAGE_KEY) === 'true';

      if (!isSupabaseConfigured || !auth) {
        if (mounted) {
          if (recovery.current.phase === 'pending') {
            failRecovery(initialAuthCallback.error ?? 'Password reset is currently unavailable. Please try again later.');
          } else if (wasGuest) {
            setGuestSession();
          } else {
            setStatus('unauthenticated');
          }
        }
        return;
      }

      try {
        if (initialAuthCallback.kind === 'invalid-recovery') {
          failRecovery(initialAuthCallback.error ?? INVALID_RECOVERY_LINK);
          await auth.initialize();
          return;
        }

        if (initialAuthCallback.kind === 'recovery') {
          const { error: initializationError } = await auth.initialize();
          if (!mounted || recovery.current.phase !== 'pending') return;
          if (initializationError) {
            failRecovery(INVALID_RECOVERY_LINK);
          } else {
            // The SDK emits PASSWORD_RECOVERY asynchronously after successful initialization.
            recoveryEventTimer = setTimeout(() => {
              if (mounted && recovery.current.phase === 'pending') failRecovery(INVALID_RECOVERY_LINK);
            }, 5_000);
          }
          return;
        }

        const { data: { session }, error: sessionError } = await auth.getSession();

        if (!mounted) return;
        if (sessionError) setError('Your session could not be restored. Please sign in again.');

        const callbackError = initialAuthCallback.error;
        if (callbackError) {
          cleanAuthCallbackUrl();
          setError(callbackError);
          if (!session?.user) {
            storageNamespace.setActiveUser(null, true);
            setUser(null);
            setStatus('unauthenticated');
            return;
          }
        }

        if (session?.user) {
          const mapped = mapSupabaseUser(session.user);
          storageNamespace.setActiveUser(mapped.id, false);
          localStorage.removeItem(GUEST_FLAG_STORAGE_KEY);
          setPendingVerificationEmail(null);
          setUser(mapped);
          setStatus('authenticated');
          cleanAuthCallbackUrl();
        } else if (wasGuest) {
          setGuestSession();
        } else {
          storageNamespace.setActiveUser(null, true);
          setUser(null);
          setStatus('unauthenticated');
        }
      } catch {
        if (mounted) {
          if (recovery.current.phase === 'pending') failRecovery(INVALID_RECOVERY_LINK);
          else if (recovery.current.phase === 'normal') setStatus('unauthenticated');
        }
      }
    }

    const subscription = auth?.onAuthStateChange((event, session) => {
      if (!mounted) return;

      const userId = session?.user?.id;
      const matchesCallback = recoveryToken !== null && session?.access_token === recoveryToken;
      const action = recoveryEventAction(recovery.current, event, userId, matchesCallback);
      if (action === 'enter-reset' && userId) {
        authTransition.current++;
        recovery.current = { phase: 'active', userId };
        recoveryToken = null;
        clearTimeout(recoveryEventTimer);
        cleanAuthCallbackUrl();
        setError(null);
        setStatus('reset_password');
      } else if (action === 'invalidate') {
        failRecovery(RECOVERY_SESSION_LOST);
      }
      if (action !== 'normal') return;

      if (event === 'SIGNED_IN' && session?.user) {
        authTransition.current++;
        const mapped = mapSupabaseUser(session.user);
        storageNamespace.setActiveUser(mapped.id, false);
        localStorage.removeItem(GUEST_FLAG_STORAGE_KEY);
        setPendingVerificationEmail(null);
        setUser(mapped);
        setStatus('authenticated');
        setError(null);
        cleanAuthCallbackUrl();
      } else if (event === 'SIGNED_OUT') {
        storageNamespace.setActiveUser(null, true);
        setPendingVerificationEmail(null);
        setUser(null);
        setStatus('unauthenticated');
      }
    }).data.subscription;

    void initAuth();

    return () => {
      mounted = false;
      recoveryToken = null;
      clearTimeout(recoveryEventTimer);
      subscription?.unsubscribe();
    };
  }, [rejectRecovery]);

  const signInWithEmail = async (email: string, password: string) => {
    authTransition.current++;
    recovery.current = { phase: 'normal' };
    setError(null);
    if (!supabase) {
      return { success: false, error: 'Supabase is not configured yet. You can continue in Guest Mode.' };
    }

    setStatus('loading');
    try {
      const { data, error: sbError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (sbError) {
        if (sbError.message.toLowerCase().includes('email not confirmed')) {
          setPendingVerificationEmail(email.trim());
        }
        setStatus('unauthenticated');
        setError(sbError.message);
        return { success: false, error: sbError.message };
      }

      if (data.user) {
        const mapped = mapSupabaseUser(data.user);
        storageNamespace.setActiveUser(mapped.id, false);
        localStorage.removeItem(GUEST_FLAG_STORAGE_KEY);
        setPendingVerificationEmail(null);
        setUser(mapped);
        setStatus('authenticated');
        return { success: true };
      }

      setStatus('unauthenticated');
      return { success: false, error: 'No user returned from authentication.' };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      setStatus('unauthenticated');
      setError(msg);
      return { success: false, error: msg };
    }
  };

  const signUpWithEmail = async (email: string, password: string, fullName: string) => {
    authTransition.current++;
    recovery.current = { phase: 'normal' };
    setError(null);
    if (!supabase) {
      return { success: false, error: 'Supabase is not configured yet. You can continue in Guest Mode.' };
    }

    setStatus('loading');
    try {
      const trimmedEmail = email.trim();
      const { data, error: sbError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (sbError) {
        setStatus('unauthenticated');
        setError(sbError.message);
        return { success: false, error: sbError.message };
      }

      // Check if session was created immediately (email confirmation disabled) or awaiting verification
      if (data.session && data.user) {
        const mapped = mapSupabaseUser(data.user);
        storageNamespace.setActiveUser(mapped.id, false);
        localStorage.removeItem(GUEST_FLAG_STORAGE_KEY);
        setPendingVerificationEmail(null);
        setUser(mapped);
        setStatus('authenticated');
        return { success: true, needsEmailVerification: false };
      }

      // Email confirmation required
      setPendingVerificationEmail(trimmedEmail);
      setStatus('awaiting_email');
      setNotice(`A verification link was sent to ${trimmedEmail}. Please check your inbox to confirm your account.`);
      return { success: true, needsEmailVerification: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setStatus('unauthenticated');
      setError(msg);
      return { success: false, error: msg };
    }
  };

  const signInWithGoogle = async () => {
    authTransition.current++;
    setError(null);
    if (!supabase) {
      return { success: false, error: 'Supabase is not configured yet. You can continue in Guest Mode.' };
    }

    try {
      const { error: sbError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (sbError) {
        setError(sbError.message);
        return { success: false, error: sbError.message };
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google OAuth failed.';
      setError(msg);
      return { success: false, error: msg };
    }
  };

  const sendPasswordReset = async (email: string) => {
    setError(null);
    if (!supabase) {
      return { success: false, error: 'Supabase is not configured yet.' };
    }

    try {
      const { error: sbError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: passwordRecoveryRedirect(window.location.origin),
      });

      if (sbError) {
        const message = isRateLimitError(sbError.message)
          ? 'Too many password reset requests. Please try again later.'
          : 'Could not send the password reset email. Please try again.';
        setError(message);
        return { success: false, error: message };
      }

      setNotice(`Password reset link sent to ${email}. Check your email to proceed.`);
      return { success: true };
    } catch {
      const msg = 'Could not send the password reset email. Please try again.';
      setError(msg);
      return { success: false, error: msg };
    }
  };

  const updateUserPassword = useCallback(async (newPassword: string) => {
    setError(null);
    const reset = recovery.current;
    if (!supabase || reset.phase !== 'active') {
      return { success: false, error: RECOVERY_SESSION_LOST };
    }
    if (newPassword.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters long.' };
    }

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (recovery.current !== reset) return { success: false, error: RECOVERY_SESSION_LOST };
      if (sessionError || !canUseRecoverySession(reset, session?.user?.id)) {
        rejectRecovery(RECOVERY_SESSION_LOST);
        return { success: false, error: RECOVERY_SESSION_LOST };
      }

      const { data, error: sbError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (recovery.current !== reset) return { success: false, error: RECOVERY_SESSION_LOST };
      if (sbError) {
        if (isAuthSessionMissingError(sbError) || sbError.status === 401 ||
          sbError.code === 'session_expired' || sbError.code === 'session_not_found' ||
          sbError.code === 'reauthentication_needed') {
          rejectRecovery(RECOVERY_SESSION_LOST);
          return { success: false, error: RECOVERY_SESSION_LOST };
        }
        const message = sbError.code === 'same_password'
          ? 'Choose a password different from your current password.'
          : sbError.code === 'weak_password'
            ? 'Choose a stronger password that meets the account password policy.'
            : 'Could not update your password. Please try again.';
        setError(message);
        return { success: false, error: message };
      }
      if (!data.user || !canUseRecoverySession(reset, data.user.id)) {
        rejectRecovery(RECOVERY_SESSION_LOST);
        return { success: false, error: RECOVERY_SESSION_LOST };
      }

      const mapped = mapSupabaseUser(data.user);
      storageNamespace.setActiveUser(mapped.id, false);
      localStorage.removeItem(GUEST_FLAG_STORAGE_KEY);
      recovery.current = { phase: 'normal' };
      setPendingVerificationEmail(null);
      setUser(mapped);
      setNotice('Your password was updated successfully!');
      setStatus('authenticated');
      return { success: true };
    } catch {
      const msg = 'Could not update your password. Please try again.';
      if (recovery.current === reset) setError(msg);
      return { success: false, error: msg };
    }
  }, [rejectRecovery]);

  const signOut = useCallback(async () => {
    const transition = ++authTransition.current;
    setError(null);
    if (supabase) {
      // Guest mode can coexist with an SDK session after a rejected recovery callback.
      const outcome = await signOutOnDevice(supabase.auth);
      // SIGNED_OUT may already have opened the sign-in screen while revocation was pending.
      if (transition !== authTransition.current) return;
      if (outcome.message) setError(outcome.message);
      if (!outcome.signedOut) return;
    }
    try {
      localStorage.removeItem(GUEST_FLAG_STORAGE_KEY);
    } catch {
      setError('Could not clear the guest preference on this device.');
      if (user?.isGuest) return;
    }
    storageNamespace.setActiveUser(null, true);
    setPendingVerificationEmail(null);
    setNotice(null);
    setUser(null);
    setStatus('unauthenticated');
  }, [user?.isGuest]);

  const continueAsGuest = () => {
    recovery.current = { phase: 'normal' };
    setError(null);
    setGuestSession();
  };

  const resendVerificationEmail = useCallback(async (email: string) => {
    if (!supabase) return { success: false, error: 'Supabase not configured' };
    const targetEmail = (email || pendingVerificationEmail || '').trim();
    if (!targetEmail) {
      return { success: false, error: 'No email address available for verification.' };
    }
    try {
      const { error: sbError } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (sbError) return { success: false, error: sbError.message };
      setPendingVerificationEmail(targetEmail);
      setNotice(`Verification email resent to ${targetEmail}. Please check your inbox.`);
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Resend failed';
      return { success: false, error: msg };
    }
  }, [pendingVerificationEmail]);

  const value: AuthContextValue = useMemo(() => ({
    status,
    user,
    pendingVerificationEmail,
    isSupabaseConfigured,
    error,
    notice,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    updateUserPassword,
    signOut,
    continueAsGuest,
    resendVerificationEmail,
  }), [status, user, pendingVerificationEmail, error, notice, updateUserPassword, signOut, resendVerificationEmail]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
