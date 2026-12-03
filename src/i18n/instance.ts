import { createInstance } from 'i18next';
import { DEFAULT_LANGUAGE, isLanguage, languageDirection, type Language } from './languages.ts';
import english from './locales/en.json';

const namespace = 'translation';
const catalogs = import.meta.glob<{ default: Record<string, string> }>([
  './locales/*.json',
  '!./locales/en.json',
]);

export const i18n = createInstance();
void i18n.init({
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  load: 'currentOnly',
  initAsync: false,
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  resources: { en: { translation: english } },
  interpolation: { escapeValue: false, skipOnVariables: true },
});

const formats = new Map<Language, {
  number: Intl.NumberFormat;
  percent: Intl.NumberFormat;
  signedPercent: Intl.NumberFormat;
}>();

function getFormats(language: Language) {
  let format = formats.get(language);
  if (!format) {
    format = {
      number: new Intl.NumberFormat(language),
      percent: new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }),
      signedPercent: new Intl.NumberFormat(language, { style: 'percent', signDisplay: 'always' }),
    };
    formats.set(language, format);
  }
  return format;
}

i18n.services.formatter?.add('display', (value: unknown, language) => {
  const locale = isLanguage(language) ? language : DEFAULT_LANGUAGE;
  if (typeof value === 'number') return getFormats(locale).number.format(value);
  const text = String(value ?? '');
  return text && languageDirection(locale) === 'rtl' ? `\u2068${text}\u2069` : text;
});
i18n.services.formatter?.add('percent', (value: number, language) =>
  getFormats(isLanguage(language) ? language : DEFAULT_LANGUAGE).percent.format(value / 100));
i18n.services.formatter?.add('signedPercent', (value: number, language) =>
  getFormats(isLanguage(language) ? language : DEFAULT_LANGUAGE).signedPercent.format(value / 100));

export function isLocaleLoaded(language: Language) {
  return i18n.hasResourceBundle(language, namespace);
}

export async function loadLocale(language: Language) {
  if (isLocaleLoaded(language)) return;
  const load = catalogs[`./locales/${language}.json`];
  if (!load) return;
  const { default: messages } = await load();
  i18n.addResourceBundle(language, namespace, messages);
}
