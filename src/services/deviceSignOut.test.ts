import { AuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { signOutOnDevice } from './deviceSignOut.ts';

const offline = new AuthRetryableFetchError('Network unavailable', 0);

describe('device sign-out', () => {
  it('removes only the current device session', async () => {
    const auth = {
      signOut: vi.fn().mockResolvedValue({ error: null }),
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    };
    expect(await signOutOnDevice(auth)).toEqual({ signedOut: true, message: null });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(auth.getSession).toHaveBeenCalledOnce();
  });

  it('recognizes local success after network failure when the session is absent', async () => {
    const auth = {
      signOut: vi.fn().mockResolvedValue({ error: offline }),
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    };
    expect(await signOutOnDevice(auth)).toEqual({
      signedOut: true,
      message: 'Signed out on this device. Server revocation could not be confirmed.',
    });
  });

  it('reports failure when the session is still present', async () => {
    const auth = {
      signOut: vi.fn().mockRejectedValue(offline),
      getSession: vi.fn().mockResolvedValue({ data: { session: { user: {} } as Session }, error: null }),
    };
    expect(await signOutOnDevice(auth)).toEqual({
      signedOut: false,
      message: 'Could not confirm sign-out on this device. Please retry.',
    });
  });

  it('requires an empty device session even if the SDK reports sign-out success', async () => {
    const auth = {
      signOut: vi.fn().mockResolvedValue({ error: null }),
      getSession: vi.fn().mockResolvedValue({ data: { session: { user: {} } as Session }, error: null }),
    };
    expect(await signOutOnDevice(auth)).toEqual({
      signedOut: false,
      message: 'Could not confirm sign-out on this device. Please retry.',
    });
  });
});
