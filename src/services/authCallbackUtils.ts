/**
 * Utilities for parsing Supabase auth redirect callbacks (PKCE `?code=`,
 * implicit `#access_token=`, and `#error=` / `?error=` payloads) and safely
 * scrubbing sensitive tokens or error parameters from the browser URL.
 */

/**
 * Returns true when the error message indicates Supabase's email send rate limit
 * was exceeded (HTTP 429 `over_email_send_rate_limit`).
 */
export function isRateLimitError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('rate limit') ||
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('too many') ||
    lower.includes('email rate')
  );
}

const AUTH_CALLBACK_KEYS = [
  'code',
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'provider_token',
  'provider_refresh_token',
  'type',
  'error',
  'error_code',
  'error_description',
];

export const INVALID_RECOVERY_LINK =
  'This password reset link is invalid or has already been used. Request a new link using Forgot password.';

const RECOVERY_MARKER = 'auth_flow';

export function passwordRecoveryRedirect(origin: string): string {
  const url = new URL('/', origin);
  url.searchParams.set(RECOVERY_MARKER, 'recovery');
  return url.toString();
}

function collectParams(search: string, hash: string): URLSearchParams {
  const combined = new URLSearchParams();
  const cleanSearch = search.startsWith('?') ? search.slice(1) : search;
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;

  if (cleanHash) {
    new URLSearchParams(cleanHash).forEach((v, k) => combined.set(k, v));
  }
  if (cleanSearch) {
    new URLSearchParams(cleanSearch).forEach((v, k) => combined.set(k, v));
  }
  return combined;
}

export interface AuthCallback {
  kind: 'normal' | 'recovery' | 'invalid-recovery';
  error: string | null;
}

/** Classify the callback before the Supabase client can remove its fragment. */
export function inspectAuthCallback(search: string, hash: string): AuthCallback {
  const params = collectParams(search, hash);
  const errorCode = params.get('error_code');
  const description = params.get('error_description');
  const hasError = Boolean(params.get('error') || errorCode || description);
  const expired = errorCode === 'otp_expired' || description?.toLowerCase().includes('expired');
  const recovery = new URLSearchParams(search).get(RECOVERY_MARKER) === 'recovery' ||
    params.get('type') === 'recovery' || hash.startsWith('#type=recovery#');

  if (recovery) {
    const hasSessionPayload = params.get('type') === 'recovery' &&
      ['access_token', 'refresh_token', 'expires_in', 'token_type'].every((key) => Boolean(params.get(key)));
    if (!hasError && hasSessionPayload && !hash.startsWith('#type=recovery#')) {
      return { kind: 'recovery', error: null };
    }
    return {
      kind: 'invalid-recovery',
      error: expired
        ? 'This password reset link has expired or already been used. Request a new link using Forgot password.'
        : INVALID_RECOVERY_LINK,
    };
  }

  return {
    kind: 'normal',
    error: !hasError ? null : expired
      ? 'Your verification or recovery link has expired. Please request a new link.'
      : description?.trim() || 'The verification link is invalid or has already been used. Please sign in or request a new link.',
  };
}

export function recoveryCallbackAccessToken(search: string, hash: string): string | null {
  return collectParams(search, hash).get('access_token');
}

/** Remove callback credentials and the recovery marker once the SDK has consumed the URL. */
export function cleanAuthCallbackUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const before = url.href;
  const fragment = new URLSearchParams(url.hash.slice(1));
  if (url.hash.startsWith('#type=recovery#') || AUTH_CALLBACK_KEYS.some((key) => fragment.has(key))) {
    url.hash = '';
  }
  for (const key of AUTH_CALLBACK_KEYS) url.searchParams.delete(key);
  if (url.searchParams.get(RECOVERY_MARKER) === 'recovery') url.searchParams.delete(RECOVERY_MARKER);
  if (url.href !== before) window.history.replaceState(window.history.state, '', url.href);
}
