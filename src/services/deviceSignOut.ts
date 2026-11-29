import type { SupabaseClient } from '@supabase/supabase-js';

export async function signOutOnDevice(auth: Pick<SupabaseClient['auth'], 'signOut' | 'getSession'>) {
  let revocationUnconfirmed = true;
  try {
    const { error } = await auth.signOut({ scope: 'local' });
    revocationUnconfirmed = Boolean(error);
  } catch {
    // Local removal can succeed before a remote revocation or subscriber fails.
  }
  try {
    const { data, error } = await auth.getSession();
    if (!error && !data.session) {
      return {
        signedOut: true,
        message: revocationUnconfirmed ? 'Signed out on this device. Server revocation could not be confirmed.' : null,
      };
    }
  } catch {
    // The client cannot confirm whether the local session was removed.
  }
  return { signedOut: false, message: 'Could not confirm sign-out on this device. Please retry.' };
}
