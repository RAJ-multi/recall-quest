import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanAuthCallbackUrl, inspectAuthCallback, passwordRecoveryRedirect } from './authCallbackUtils.ts';

const recoveryFragment = '#access_token=fixture&refresh_token=fixture&expires_in=3600&token_type=bearer&type=recovery';

afterEach(() => vi.unstubAllGlobals());

describe('Supabase recovery callback', () => {
  it('sends a redirect with a query marker and leaves the fragment to Supabase', () => {
    const url = new URL(passwordRecoveryRedirect('http://localhost:5173'));
    expect(url.href).toBe('http://localhost:5173/?auth_flow=recovery');
    expect(inspectAuthCallback(url.search, recoveryFragment)).toEqual({ kind: 'recovery', error: null });
    expect(inspectAuthCallback('', recoveryFragment).kind).toBe('recovery');
  });

  it.each([
    ['', '#type=recovery' + recoveryFragment],
    ['', '#type=recovery'],
    ['?auth_flow=recovery', ''],
    ['?auth_flow=recovery', '#access_token=fixture&type=recovery'],
    ['?auth_flow=recovery&type=signup', recoveryFragment],
  ])('recognizes incomplete or conflicting callback data', (search, hash) => {
    const callback = inspectAuthCallback(search, hash);
    expect(callback).toMatchObject({ kind: 'invalid-recovery', error: expect.stringContaining('Forgot password') });
  });

  it('recognizes Supabase expiration errors in either URL position and omits raw details', () => {
    const errorParams = 'error=access_denied&error_code=otp_expired&error_description=fixture';
    for (const [search, hash] of [['?auth_flow=recovery', '#' + errorParams], ['?auth_flow=recovery&' + errorParams, '']]) {
      const callback = inspectAuthCallback(search, hash);
      expect(callback.kind).toBe('invalid-recovery');
      expect(callback.error).toContain('expired or already been used');
      expect(callback.error).not.toContain('fixture');
    }
  });

  it('keeps OAuth and email confirmation callbacks on the normal auth path', () => {
    expect(inspectAuthCallback('?code=fixture', '').kind).toBe('normal');
    expect(inspectAuthCallback('', recoveryFragment.replace('type=recovery', 'type=signup')).kind).toBe('normal');
  });

  it('scrubs both legacy and current callback URLs while keeping unrelated query params', () => {
    for (const hash of [recoveryFragment, '#type=recovery' + recoveryFragment]) {
      const history = { state: { current: true }, replaceState: vi.fn() };
      vi.stubGlobal('window', {
        history,
        location: { href: 'http://localhost:5173/?auth_flow=recovery&keep=1' + hash },
      });
      cleanAuthCallbackUrl();
      expect(history.replaceState).toHaveBeenCalledWith(history.state, '', 'http://localhost:5173/?keep=1');
    }
  });
});
