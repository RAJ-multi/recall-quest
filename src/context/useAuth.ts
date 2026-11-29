/**
 * useAuth hook — extracted to its own file so AuthContext.tsx only exports
 * components, satisfying react/only-export-components for fast refresh.
 */
import { useContext } from 'react';
import { AuthContext } from './authContextDef.ts';
import type { AuthContextValue } from '../types/auth.ts';

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
