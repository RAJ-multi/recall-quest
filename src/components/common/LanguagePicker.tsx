import { useId } from 'react';
import { LANGUAGES, isLanguage, languageDirection, type Language } from '../../i18n/languages.ts';
import { useI18n } from '../../i18n/useI18n.ts';

export function LanguagePicker({ value, onChange }: {
  value: Language;
  onChange: (language: Language) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div className="language-picker">
      <label className="settings-item__label" htmlFor={id}>{t('languagePicker.interfaceLanguage')}</label>
      <select
        className="form-select"
        id={id}
        value={value}
        lang={value}
        dir={languageDirection(value)}
        onChange={(event) => {
          const language = event.currentTarget.value;
          if (isLanguage(language)) onChange(language);
        }}
      >
        {LANGUAGES.map(({ code, name }) => (
          <option key={code} value={code} lang={code} dir={languageDirection(code)}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
