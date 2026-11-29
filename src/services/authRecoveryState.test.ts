import { createClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { inspectAuthCallback, passwordRecoveryRedirect, recoveryCallbackAccessToken } from './authCallbackUtils.ts';
import { canUseRecoverySession, recoveryEventAction, type RecoveryState } from './authRecoveryState.ts';

const pending: RecoveryState = { phase: 'pending' };
const active: RecoveryState = { phase: 'active', userId: 'account-a' };

afterEach(() => vi.unstubAllGlobals());

describe('recovery routing', () => {
  it('waits for the matching recovery event instead of accepting the stored session or a sign-in event', () => {
    expect(recoveryEventAction(pending, 'INITIAL_SESSION', 'account-a', true)).toBe('ignore');
    expect(recoveryEventAction(pending, 'SIGNED_IN', 'account-a', true)).toBe('ignore');
    expect(recoveryEventAction(pending, 'PASSWORD_RECOVERY', 'account-b', false)).toBe('ignore');
    expect(recoveryEventAction(pending, 'PASSWORD_RECOVERY', undefined, false)).toBe('ignore');
    expect(recoveryEventAction(pending, 'PASSWORD_RECOVERY', 'account-a', true)).toBe('enter-reset');
  });

  it('preserves the active form through normal events from the recovery session', () => {
    for (const event of ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED'] as const) {
      expect(recoveryEventAction(active, event, 'account-a', false)).toBe('ignore');
    }
  });

  it('invalidates the form when the recovery session changes account or signs out', () => {
    expect(recoveryEventAction(active, 'SIGNED_IN', 'account-b', false)).toBe('invalidate');
    expect(recoveryEventAction(active, 'SIGNED_OUT', undefined, false)).toBe('invalidate');
    expect(canUseRecoverySession(active, 'account-a')).toBe(true);
    expect(canUseRecoverySession(active, 'account-b')).toBe(false);
    expect(canUseRecoverySession(pending, 'account-a')).toBe(false);
  });

  it('keeps an invalid link on sign-in and allows ordinary events after leaving recovery', () => {
    expect(recoveryEventAction({ phase: 'blocked' }, 'SIGNED_IN', 'account-a', false)).toBe('ignore');
    expect(recoveryEventAction({ phase: 'normal' }, 'SIGNED_IN', 'account-a', false)).toBe('normal');
    expect(recoveryEventAction({ phase: 'normal' }, 'PASSWORD_RECOVERY', 'account-a', false)).toBe('ignore');
  });

  it('routes a valid callback using the installed SDK after it clears the fragment', async () => {
    const location = new URL(passwordRecoveryRedirect('http://localhost:5173'));
    location.hash = 'access_token=fixture&refresh_token=fixture&expires_in=3600&token_type=bearer&type=recovery';
    vi.stubGlobal('window', { location });
    vi.stubGlobal('document', {});
    const user = { id: 'account-a', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-11-29' };
    const fetch = vi.fn(async () => Response.json(user));
    const client = createClient('https://supabase.example.test', 'fixture', {
      global: { fetch },
      auth: { skipAutoInitialize: true, persistSession: false, autoRefreshToken: false },
    });

    expect(inspectAuthCallback(location.search, location.hash).kind).toBe('recovery');
    const expectedToken = recoveryCallbackAccessToken(location.search, location.hash);
    let action: ReturnType<typeof recoveryEventAction> = 'ignore';
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event !== 'PASSWORD_RECOVERY') return;
      action = recoveryEventAction(pending, event, session?.user?.id, session?.access_token === expectedToken);
    });
    try {
      expect((await client.auth.initialize()).error).toBeNull();
      expect(location.hash).toBe('');
      await vi.waitFor(() => expect(action).toBe('enter-reset'));
      expect(fetch).toHaveBeenCalledOnce();
    } finally {
      subscription.unsubscribe();
    }
  });
});
