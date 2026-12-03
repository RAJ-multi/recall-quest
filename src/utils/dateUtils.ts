/**
 * Timezone-safe local calendar date utilities.
 * Avoids any UTC conversions for YYYY-MM-DD strings.
 */

/**
 * Returns today's date formatted as YYYY-MM-DD in the user's local timezone.
 */
export function getTodayLocalDateString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds integer calendar days to a local date and returns YYYY-MM-DD.
 */
export function addDaysLocalDate(days: number, fromDate: Date = new Date()): string {
  const target = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + days);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD into a local Date instance without UTC conversion.
 * If timeStr is provided (HH:mm), sets local hours/minutes.
 * If timeStr is omitted and defaultToEndOfDay is true, sets to 23:59:59.999.
 */
export function parseLocalDate(
  dateStr: string,
  timeStr?: string,
  defaultToEndOfDay: boolean = false
): Date | null {
  if (typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  let hours = defaultToEndOfDay ? 23 : 0;
  let mins = defaultToEndOfDay ? 59 : 0;
  let secs = defaultToEndOfDay ? 59 : 0;
  let ms = defaultToEndOfDay ? 999 : 0;

  if (timeStr && timeStr.trim().length > 0) {
    const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!timeMatch) return null;
    hours = Number(timeMatch[1]);
    mins = Number(timeMatch[2]);
    secs = 0;
    ms = 0;
  }

  // setFullYear avoids Date's special 1900 offset for constructor years 0–99.
  const d = new Date(0);
  d.setFullYear(year, month - 1, day);
  d.setHours(hours, mins, secs, ms);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) return null;
  return d;
}

/**
 * Formats YYYY-MM-DD into readable local date e.g. "Nov 20, 2026".
 * Immune to negative/positive UTC offsets.
 */
export function formatExamDate(dateStr: string, language = 'en'): string {
  if (!dateStr) return '';
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  return date.toLocaleDateString(language, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Returns exact local millisecond timestamp for sorting exams accurately.
 */
export function getExamTimestamp(exam: { examDate: string; examTime?: string }): number {
  const parsed = parseLocalDate(exam.examDate, exam.examTime, false);
  return parsed ? parsed.getTime() : 0;
}

