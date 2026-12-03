import { expect, it } from 'vitest';
import { i18n, loadLocale } from './instance.ts';
import { LANGUAGES } from './languages.ts';
import english from './locales/en.json';

const pluralKeys = ['countdown.daysLeft', 'dashboard.reviewedCards', 'upcomingExamsCard.upcomingExamCount'];
const suffix = /_(zero|one|two|few|many|other)$/;
const placeholders = (text: string) => [...new Set(text.match(/\{\{[^}]+\}\}/g))].sort();

it('provides a complete catalog and locale-appropriate plural forms for every language', async () => {
  const base = Object.entries(english).filter(([key]) => !suffix.test(key));
  for (const { code } of LANGUAGES) {
    await loadLocale(code);
    const catalog = i18n.getResourceBundle(code, 'translation') as Record<string, string>;
    const categories = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
    const problems: string[] = [];

    for (const [key, text] of base) {
      if (!catalog[key]?.trim()) problems.push(key);
      else if (String(placeholders(catalog[key])) !== String(placeholders(text))) problems.push(`${key} (interpolation)`);
    }
    for (const key of pluralKeys) {
      const text = english[`${key}_other` as keyof typeof english];
      for (const category of categories) {
        const variant = `${key}_${category}`;
        if (!catalog[variant]?.trim()) problems.push(variant);
        else if (String(placeholders(catalog[variant])) !== String(placeholders(text))) problems.push(`${variant} (interpolation)`);
      }
    }
    expect(problems, code).toEqual([]);
  }
});

it('falls back to English for a missing localized key', async () => {
  await loadLocale('ar');
  i18n.addResourceBundle('en', 'fallback-test', { notice: 'An English fallback' });
  try {
    expect(i18n.getFixedT('ar', 'fallback-test')('notice')).toBe('An English fallback');
  } finally {
    i18n.removeResourceBundle('en', 'fallback-test');
  }
});

it('formats numeric interpolation using the selected locale', async () => {
  await loadLocale('de');
  const formatted = i18n.getFixedT('de')('dashboard.reviewedCards', { count: 1234, accuracy: 75.25 });
  expect(formatted).toContain(new Intl.NumberFormat('de').format(1234));
  expect(formatted).toContain(new Intl.NumberFormat('de', { style: 'percent', maximumFractionDigits: 2 }).format(0.7525));
});
