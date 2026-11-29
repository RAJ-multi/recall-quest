/**
 * authContextDef.ts — context object definition in a non-JSX file.
 * Separated so react/only-export-components applies cleanly.
 */
import { createContext } from 'react';
import type { AuthContextValue } from '../types/auth.ts';

export const AuthContext = createContext<AuthContextValue | null>(null);
