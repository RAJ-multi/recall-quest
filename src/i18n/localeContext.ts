import { createContext } from 'react';
import { DEFAULT_LANGUAGE, type Language } from './languages.ts';

export const LocaleContext = createContext({
  language: DEFAULT_LANGUAGE as Language,
  preference: DEFAULT_LANGUAGE as Language,
  setPreference: (_language: Language) => {},
});
