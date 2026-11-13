// Arabic month/day names with Latin digits, matching the numbers used everywhere else in the app.
const LOCALE = 'ar-EG-u-nu-latn';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local calendar date as YYYY-MM-DD (not UTC, so a late-night workout keeps its day). */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDate(date: string): Date {
  return new Date(`${date}T12:00:00`);
}

/** "الجمعة، 13 نوفمبر" style label for a YYYY-MM-DD date. */
export function formatDateAr(date: string, withYear = false): string {
  try {
    return toDate(date).toLocaleDateString(LOCALE, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(withYear ? { year: 'numeric' } : {}),
    });
  } catch {
    return date;
  }
}

/** "نوفمبر 2026" for a YYYY-MM-DD date. */
export function monthAr(date: string): string {
  try {
    return toDate(date).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' });
  } catch {
    return date.slice(0, 7);
  }
}

/** "13 نوفمبر" (chart axes, tables). */
export function shortDateAr(date: string): string {
  try {
    return toDate(date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' });
  } catch {
    return date.slice(5);
  }
}

/** "نوفمبر" for a YYYY-MM month. */
export function monthNameAr(month: string): string {
  try {
    return toDate(`${month}-01`).toLocaleDateString(LOCALE, { month: 'long' });
  } catch {
    return month.slice(5);
  }
}

/** "النهاردة" / "امبارح" / full date. */
export function relativeDateAr(date: string): string {
  const today = new Date();
  if (date === localDate(today)) return 'النهاردة';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date === localDate(yesterday)) return 'امبارح';
  return formatDateAr(date, date.slice(0, 4) !== String(today.getFullYear()));
}

/** Workout length: "58 دقيقة", "1 س 05 د". */
export function durationAr(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} دقيقة`;
  return `${Math.floor(totalMinutes / 60)} س ${pad(totalMinutes % 60)} د`;
}
