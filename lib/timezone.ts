import { Temporal } from 'temporal-polyfill';

/**
 * Default timezone for existing installations that previously used a fixed
 * UTC+7 assumption. New branches store an explicit validated IANA timezone.
 */
export const DEFAULT_TIMEZONE = 'Asia/Jakarta';

// IANA identifiers are slash-separated names (e.g. Asia/Jakarta, UTC,
// America/New_York). Fixed offsets such as "+07:00" are intentionally rejected.
const IANA_TIMEZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEY_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidTimeZone(value: string): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
    return false;
  }
  if (!IANA_TIMEZONE_PATTERN.test(value)) return false;
  try {
    const resolved = new Intl.DateTimeFormat('en-US', {
      timeZone: value,
    }).resolvedOptions().timeZone;
    return typeof resolved === 'string' && resolved.length > 0;
  } catch {
    return false;
  }
}

/**
 * Validates and canonicalizes an IANA timezone (for example
 * "asia/jakarta" -> "Asia/Jakarta"). Returns null when the value is not a
 * valid IANA identifier accepted by Intl.
 */
export function normalizeTimeZone(value: string): string | null {
  if (!isValidTimeZone(value)) return null;
  return new Intl.DateTimeFormat('en-US', { timeZone: value }).resolvedOptions()
    .timeZone;
}

export function isValidDateKey(dateKey: string): boolean {
  if (typeof dateKey !== 'string' || !DATE_KEY_PATTERN.test(dateKey)) return false;
  try {
    return Temporal.PlainDate.from(dateKey).toString() === dateKey;
  } catch {
    return false;
  }
}

export function isValidTimeKey(timeKey: string): boolean {
  if (typeof timeKey !== 'string' || !TIME_KEY_PATTERN.test(timeKey)) return false;
  try {
    return (
      Temporal.PlainTime.from(timeKey).toString({ smallestUnit: 'minute' }) ===
      timeKey
    );
  } catch {
    return false;
  }
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  return Temporal.PlainDate.from(dateKey).add({ days }).toString();
}

/**
 * Returns the local weekday for a calendar date in the branch timezone.
 * Sunday = 0, Monday = 1, ... Saturday = 6 (matches schedule storage).
 * A calendar date's weekday does not depend on the timezone itself.
 */
export function getLocalWeekday(dateKey: string): number {
  return Temporal.PlainDate.from(dateKey).dayOfWeek % 7;
}

export function getLocalDateKey(date: Date, timeZone: string): string {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .toString();
}

export function getLocalTimeKey(date: Date, timeZone: string): string {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime())
    .toZonedDateTimeISO(timeZone)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });
}

export function getLocalDateTimeParts(
  date: Date,
  timeZone: string,
): { date: string; time: string } {
  return {
    date: getLocalDateKey(date, timeZone),
    time: getLocalTimeKey(date, timeZone),
  };
}

/**
 * Returns the absolute UTC instants for local midnight at the start of
 * `dateKey` and local midnight of the following calendar day in `timeZone`.
 * DST transition days naturally produce 23-hour or 25-hour durations.
 */
export function getDayBounds(
  dateKey: string,
  timeZone: string,
): { start: Date; end: Date } {
  if (!isValidDateKey(dateKey)) {
    throw new RangeError(`Tanggal tidak valid: ${dateKey}`);
  }
  if (!isValidTimeZone(timeZone)) {
    throw new RangeError(`Zona waktu tidak valid: ${timeZone}`);
  }
  const date = Temporal.PlainDate.from(dateKey);
  const start = date.toZonedDateTime(timeZone);
  const end = date.add({ days: 1 }).toZonedDateTime(timeZone);
  return {
    start: new Date(start.epochMilliseconds),
    end: new Date(end.epochMilliseconds),
  };
}

/**
 * Resolves a branch-local wall-clock date/time to an absolute UTC instant.
 *
 * DST behavior:
 * - Ambiguous local times (fall-back overlap): deterministically resolves to
 *   the earlier occurrence (for example 01:30 at -04:00 in America/New_York).
 * - Nonexistent local times (spring-forward gap): rejected with RangeError.
 *   Slot generation skips these slots; booking creation rejects them.
 */
export function resolveLocalDateTime(
  dateKey: string,
  timeKey: string,
  timeZone: string,
): Date {
  if (!isValidDateKey(dateKey)) {
    throw new RangeError(`Tanggal tidak valid: ${dateKey}`);
  }
  if (!isValidTimeKey(timeKey)) {
    throw new RangeError(`Waktu tidak valid: ${timeKey}`);
  }
  if (!isValidTimeZone(timeZone)) {
    throw new RangeError(`Zona waktu tidak valid: ${timeZone}`);
  }
  const plain = Temporal.PlainDateTime.from(`${dateKey}T${timeKey}`);
  try {
    const exact = plain.toZonedDateTime(timeZone, { disambiguation: 'reject' });
    return new Date(exact.epochMilliseconds);
  } catch {
    // Either ambiguous (overlap) or nonexistent (gap).
  }
  const earlier = plain.toZonedDateTime(timeZone, { disambiguation: 'earlier' });
  if (!earlier.toPlainDateTime().equals(plain)) {
    // A nonexistent local time was shifted to a different wall-clock time.
    throw new RangeError(
      `Waktu lokal tidak ada di zona waktu ${timeZone}: ${dateKey} ${timeKey}`,
    );
  }
  return new Date(earlier.epochMilliseconds);
}

export function tryResolveLocalDateTime(
  dateKey: string,
  timeKey: string,
  timeZone: string,
): Date | null {
  try {
    return resolveLocalDateTime(dateKey, timeKey, timeZone);
  } catch {
    return null;
  }
}

export function formatInTimeZone(
  date: Date,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
}
