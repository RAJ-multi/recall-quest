import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { loadLanguagePreference } from '../services/settingsStorage.ts';
import { DEFAULT_LANGUAGE, languageDirection } from './languages.ts';
import { LocaleContext } from './localeContext.ts';
import { i18n, isLocaleLoaded, loadLocale } from './instance.ts';

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(loadLanguagePreference);
  const [loaded, setLoaded] = useState(DEFAULT_LANGUAGE);
  const language = isLocaleLoaded(preference) ? preference : loaded;

  useEffect(() => {
    let current = true;
    void loadLocale(preference).then(() => {
      if (current) setLoaded(isLocaleLoaded(preference) ? preference : DEFAULT_LANGUAGE);
    }).catch((error: unknown) => {
      console.error('[RecallQuest] Could not load locale:', error);
      if (current) setLoaded(DEFAULT_LANGUAGE);
    });
    return () => { current = false; };
  }, [preference]);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = languageDirection(language);
    document.title = i18n.getFixedT(language)('app.documentTitle');
  }, [language]);

  return (
    <LocaleContext.Provider value={{ language, preference, setPreference }}>
      {children}
    </LocaleContext.Provider>
  );
}
