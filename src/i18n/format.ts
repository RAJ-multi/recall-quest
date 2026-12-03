export function formatSeconds(seconds: number, language: string) {
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: 'second',
    unitDisplay: 'narrow',
  }).format(seconds);
}
