import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { LocaleContext } from './localeContext.ts';
import { i18n } from './instance.ts';

export function useI18n() {
  const locale = useContext(LocaleContext);
  const { t } = useTranslation(undefined, { i18n, lng: locale.language, useSuspense: false });
  return { ...locale, t };
}
