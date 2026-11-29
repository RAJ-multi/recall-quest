import { createClient } from '@supabase/supabase-js';
import { inspectAuthCallback } from './authCallbackUtils.ts';

// Retrieve Vite public client variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.trim().length > 0 &&
  supabaseAnonKey.trim().length > 0 &&
  !supabaseUrl.includes('your-project-id')
);

const browserLocation = typeof window === 'undefined' ? null : window.location;
export const initialAuthCallback = inspectAuthCallback(browserLocation?.search ?? '', browserLocation?.hash ?? '');

/**
 * Supabase client instance.
 * If credentials are not yet configured in .env, creates a dummy safe client or null
 * to allow local offline demo mode to function cleanly without crashing.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Let the provider listen for PASSWORD_RECOVERY before the SDK consumes the callback.
        skipAutoInitialize: initialAuthCallback.kind !== 'normal',
        storage: typeof window === 'undefined' ? undefined : window.localStorage,
      },
    })
  : null;
