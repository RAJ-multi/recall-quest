import type { AuthChangeEvent } from '@supabase/supabase-js';

export type RecoveryState =
  | { phase: 'normal' | 'pending' | 'blocked' }
  | { phase: 'active'; userId: string };

export function recoveryEventAction(
  state: RecoveryState,
  event: AuthChangeEvent,
  userId: string | undefined,
  matchesCallback: boolean
): 'normal' | 'ignore' | 'enter-reset' | 'invalidate' {
  if (state.phase === 'pending') {
    return event === 'PASSWORD_RECOVERY' && userId && matchesCallback ? 'enter-reset' : 'ignore';
  }
  if (state.phase === 'active') {
    return event === 'SIGNED_OUT' || (userId && userId !== state.userId) ? 'invalidate' : 'ignore';
  }
  // Supabase also broadcasts auth events from other tabs. Only this tab's own
  // validated recovery callback can start a reset.
  if (state.phase === 'blocked' || event === 'PASSWORD_RECOVERY') return 'ignore';
  return 'normal';
}

export function canUseRecoverySession(state: RecoveryState, userId: string | undefined): boolean {
  return state.phase === 'active' && state.userId === userId;
}
